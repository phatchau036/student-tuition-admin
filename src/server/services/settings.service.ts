/**
 * settings.service.ts - Tang nghiep vu & truy cap du lieu cho endpoint tuong ung.
 *
 * Toan bo truy van SQL cua endpoint nam tai day. Cac file route handler
 * chi con lop chuyen tiep mong (nhan Request -> goi handler -> tra Response).
 *
 * Tu dong tach tu route handler trong Giai doan 2.
 */
import { NextResponse } from "next/server";
import { getDb, initDb } from "@/lib/db";
import {
  getAdminFromRequest,
  getAllowedSchoolIdsForAdmin,
  resolveSchoolScopeForAdmin,
} from "@/lib/authHelper";
import { SchedulePreset, DbRow } from "@/lib/types";
import { syncLegacyDefaultSchoolSettings } from "@/server/settings/schoolSettings";
import { replaceSchoolCatalogsTx } from "@/server/settings/schoolCatalogSync";
import { syncRunningPollerConfig } from "@/server/services/zalo-bot-poller.service";
import { parseZaloChatIdInput } from "@/lib/zaloBotPayload";
import { createLogger } from "@/lib/logger";

const log = createLogger("api/settings");

export async function handleSettingsGet(req: Request) {
  try {
    await initDb();
    const admin = await getAdminFromRequest(req);
    if (!admin) {
      return NextResponse.json(
        {
          success: false,
          message: "Phiên đăng nhập không hợp lệ hoặc đã hết hạn! Vui lòng đăng nhập lại.",
        },
        { status: 401 }
      );
    }
    const isOwnerOrWildcard = admin.is_owner === 1 || admin.permissions.includes("*");
    const canViewTuition =
      isOwnerOrWildcard ||
      admin.permissions.includes("tuition.view") ||
      admin.permissions.includes("settings.manage");
    const canManageSettings = isOwnerOrWildcard || admin.permissions.includes("settings.manage");

    const db = getDb();
    const schoolId = await resolveSchoolScopeForAdmin(req, admin);

    // 1. Get Settings
    const settingsRes = await db.execute("SELECT key, value FROM settings");
    const settingsMap: Record<string, string> = {};
    for (const row of settingsRes.rows) {
      settingsMap[String(row.key)] = String(row.value);
    }

    // Lấy thông tin cấu hình riêng biệt của cơ sở (Multi-Tenant School Settings)
    let schoolRow: DbRow | null = null;
    try {
      const schoolRes = await db.execute({
        sql: "SELECT * FROM schools WHERE id = ? LIMIT 1",
        args: [schoolId],
      });
      if (schoolRes.rows.length > 0) {
        schoolRow = schoolRes.rows[0] as DbRow;
      }
    } catch (err) {
      log.debug("Bỏ qua lỗi không ảnh hưởng luồng chính (route)", { error: err });
    }

    const isDefaultSchool = schoolId === "school-default" || !schoolId;
    const readScopedSetting = (key: string): string | undefined => {
      if (!isDefaultSchool && schoolId) {
        const scopedVal = settingsMap[`school:${schoolId}:${key}`];
        if (scopedVal !== undefined) return scopedVal;
      }
      return settingsMap[key];
    };
    const readSchoolStr = (col: unknown, legacyKey: string, fallback = ""): string => {
      if (col !== null && col !== undefined) return String(col);
      return isDefaultSchool ? (settingsMap[legacyKey] ?? fallback) : fallback;
    };

    const hasExplicitBaseTuition =
      schoolRow?.base_tuition !== null &&
      schoolRow?.base_tuition !== undefined &&
      Number(schoolRow.base_tuition) > 0;
    let baseTuition = hasExplicitBaseTuition ? Number(schoolRow?.base_tuition) : 0;
    if (baseTuition <= 0 && isDefaultSchool && !schoolRow) {
      baseTuition = Number(settingsMap["base_tuition"] || 0);
    }
    if (baseTuition <= 0) {
      const defaultPkgRes = await db.execute({
        sql: "SELECT amount FROM tuition_packages WHERE school_id = ? AND COALESCE(is_active, 1) = 1 AND cycle_unit = 'month' AND cycle_value = 1 LIMIT 1",
        args: [schoolId],
      });
      baseTuition = defaultPkgRes.rows.length > 0 ? Number(defaultPkgRes.rows[0].amount) : 1000000;
    }

    const durationMode =
      (readScopedSetting("duration_mode") as "by_hours" | "by_sessions") || "by_hours";
    const appLanguage = (readScopedSetting("app_language") as "vi" | "en" | "zh" | "ja") || "vi";
    const monthFormat =
      (readScopedSetting("month_format") as
        "vietnamese" | "english" | "chinese" | "japanese" | "number") || "vietnamese";
    const defaultHours = Number(readScopedSetting("default_hours_per_week") || 3);
    const defaultSessions = Number(readScopedSetting("default_sessions_per_week") || 3);
    const defaultStudyTime = readScopedSetting("default_study_time") || "18:00 - 19:00";
    const readSchoolNum = (col: unknown, legacyKey: string, fallback: number) => {
      if (col !== null && col !== undefined && col !== "" && Number(col) > 0) return Number(col);
      if (isDefaultSchool && !schoolRow && Number(settingsMap[legacyKey] || 0) > 0)
        return Number(settingsMap[legacyKey]);
      return fallback;
    };
    const readSchoolBool = (col: unknown, legacyKey: string) => {
      if (col !== null && col !== undefined && col !== "") return Number(col) !== 0;
      return isDefaultSchool ? settingsMap[legacyKey] !== "0" : true;
    };
    const maxStudentsPerSlot = readSchoolNum(
      schoolRow?.max_students_per_slot,
      "max_students_per_slot",
      10
    );
    const crowdedThresholdPercent = readSchoolNum(
      schoolRow?.crowded_threshold_percent,
      "crowded_threshold_percent",
      80
    );
    const capacityMode =
      (readScopedSetting("capacity_mode") as "by_slot" | "by_teacher") || "by_slot";
    const reconciliationMode =
      (readSchoolStr(schoolRow?.reconciliation_mode, "reconciliation_mode", "manual") as
        "manual" | "auto") || "manual";
    const defaultMinutesPerSession = readSchoolNum(
      schoolRow?.default_minutes_per_session,
      "default_minutes_per_session",
      90
    );
    const zaloReminderMode =
      (readScopedSetting("zalo_reminder_mode") as "manual" | "bot") || "manual";

    // Zalo Bot Settings theo từng trường (giữ nguyên chuỗi rỗng "" khi Admin xóa cấu hình)
    const zaloBotToken = readSchoolStr(schoolRow?.zalo_bot_token, "zalo_bot_token", "");
    const zaloBotName = readSchoolStr(schoolRow?.zalo_bot_name, "zalo_bot_name", "");
    const zaloAdminChatId = readSchoolStr(schoolRow?.zalo_admin_chat_id, "zalo_admin_chat_id", "");

    const zaloNotifyPayment = readSchoolBool(schoolRow?.zalo_notify_payment, "zalo_notify_payment");
    const zaloNotifyStudentAbsence = readSchoolBool(
      schoolRow?.zalo_notify_student_absence,
      "zalo_notify_student_absence"
    );
    const zaloNotifyTeacherLeave = readSchoolBool(
      schoolRow?.zalo_notify_teacher_leave,
      "zalo_notify_teacher_leave"
    );
    const zaloNotifyParentFeedback = readSchoolBool(
      schoolRow?.zalo_notify_parent_feedback,
      "zalo_notify_parent_feedback"
    );
    const zaloOaSecretKey = readScopedSetting("zalo_oa_secret_key") || "";
    const zaloAccessToken = readScopedSetting("zalo_access_token") || "";
    const zaloTemplateId = readScopedSetting("zalo_template_id") || "";

    // SePay Webhook Settings theo từng trường
    const sepayApiKey = readSchoolStr(schoolRow?.sepay_api_key, "sepay_api_key", "");
    const sepayAccountNumber = readSchoolStr(
      schoolRow?.sepay_account_number,
      "sepay_account_number",
      ""
    );
    const sepayBankName = readSchoolStr(schoolRow?.sepay_bank_name, "sepay_bank_name", "");
    const sepayPrefix = readSchoolStr(schoolRow?.sepay_prefix, "sepay_prefix", "HP") || "HP";

    // Schedule Presets (Kiểu lịch học cơ sở)
    let schedulePresets: SchedulePreset[] = [
      {
        id: "preset-even",
        name: "Thứ chẵn (2-4-6)",
        days: ["Thứ 2", "Thứ 4", "Thứ 6"],
        hours_per_session: 1.5,
        default_start_time: "18:00",
        is_default: true,
      },
      {
        id: "preset-odd",
        name: "Thứ lẻ (3-5-7)",
        days: ["Thứ 3", "Thứ 5", "Thứ 7"],
        hours_per_session: 1.5,
        default_start_time: "18:00",
        is_default: false,
      },
      {
        id: "preset-weekend",
        name: "Cuối tuần (T7-CN)",
        days: ["Thứ 7", "Chủ Nhật"],
        hours_per_session: 2.0,
        default_start_time: "09:00",
        is_default: false,
      },
    ];
    const rawPresets =
      schoolRow?.schedule_presets || (isDefaultSchool ? settingsMap["schedule_presets"] : "");
    if (rawPresets) {
      try {
        const parsed = JSON.parse(rawPresets);
        if (Array.isArray(parsed) && parsed.length > 0) {
          schedulePresets = parsed;
        }
      } catch (err) {
        log.debug("Bỏ qua lỗi không ảnh hưởng luồng chính (route)", { error: err });
      }
    }

    // 2. Get Time Slots for this school (Cô lập tuyệt đối theo school_id)
    const timeSlotsRes = await db.execute({
      sql: "SELECT * FROM time_slots WHERE school_id = ? ORDER BY id ASC",
      args: [schoolId],
    });
    const timeSlots = timeSlotsRes.rows.map((row) => ({
      id: String(row.id),
      name: String(row.name),
      from_day: String(row.from_day || "Thứ 2"),
      to_day: String(row.to_day || "Thứ 7"),
      days: String(row.days),
      start_time: String(row.start_time),
      end_time: String(row.end_time),
      max_students: Number(row.max_students || maxStudentsPerSlot),
      is_active: Number(row.is_active),
    }));

    // 3. Get Level Surcharges for this school (Cô lập tuyệt đối theo school_id)
    const levelRes = await db.execute({
      sql: "SELECT * FROM level_surcharges WHERE school_id = ? ORDER BY sort_order ASC, level_name ASC",
      args: [schoolId],
    });
    const levelSurcharges = levelRes.rows.map((row) => ({
      id: String(row.id),
      level_name: String(row.level_name),
      surcharge_amount: canViewTuition ? Number(row.surcharge_amount) : 0,
      surcharge_type: String(row.surcharge_type || "fixed") as "fixed" | "percent",
      sort_order: Number(row.sort_order),
    }));

    // 4. Get Discount Presets for this school (Cô lập tuyệt đối theo school_id)
    const discountRes = await db.execute({
      sql: "SELECT * FROM discount_presets WHERE school_id = ? ORDER BY percentage ASC",
      args: [schoolId],
    });
    const discountPresets = discountRes.rows.map((row) => ({
      id: String(row.id),
      percentage: canViewTuition ? Number(row.percentage) : 0,
      label: String(row.label),
    }));

    // 4.1 Get Tuition Packages for this school (Cô lập tuyệt đối theo school_id)
    const packagesRes = await db.execute({
      sql: "SELECT * FROM tuition_packages WHERE school_id = ? ORDER BY cycle_value ASC, amount ASC",
      args: [schoolId],
    });
    const tuitionPackages = packagesRes.rows.map((row) => ({
      id: String(row.id),
      school_id: String(row.school_id || schoolId),
      name: String(row.name),
      amount: canViewTuition ? Number(row.amount) : 0,
      original_amount: canViewTuition ? Number(row.original_amount || row.amount) : 0,
      cycle_unit: String(row.cycle_unit) as "month" | "week",
      cycle_value: Number(row.cycle_value),
      discount_type: (row.discount_type as "none" | "percent" | "amount") || "none",
      discount_value: canViewTuition ? Number(row.discount_value || 0) : 0,
      benefits: String(row.benefits || ""),
      is_active: Number(row.is_active),
      created_at: String(row.created_at || ""),
    }));

    // 4.2 Get Subjects for this school (Cô lập tuyệt đối theo school_id)
    const subjectsRes = await db.execute({
      sql: "SELECT * FROM subjects WHERE school_id = ? ORDER BY created_at ASC",
      args: [schoolId],
    });
    const subjects = subjectsRes.rows.map((row) => ({
      id: String(row.id),
      school_id: String(row.school_id || schoolId),
      name: String(row.name),
      description: String(row.description || ""),
      color: String(row.color || "indigo"),
      is_active: Number(row.is_active),
      created_at: String(row.created_at || ""),
    }));

    // 5. Get Schools (chỉ trong phạm vi tổ chức của admin) and specific current school
    const allowedSchoolIds = await getAllowedSchoolIdsForAdmin(admin);
    const scopedIds = allowedSchoolIds.length > 0 ? allowedSchoolIds : [admin.school_id];
    const schoolPlaceholders = scopedIds.map(() => "?").join(", ");
    const schoolsRes = await db.execute({
      sql: `SELECT * FROM schools WHERE id IN (${schoolPlaceholders}) ORDER BY created_at ASC`,
      args: scopedIds,
    });
    const schools = schoolsRes.rows.map((s) => ({
      id: String(s.id),
      name: String(s.name),
      code: String(s.code),
      address: String(s.address || ""),
      phone: String(s.phone || ""),
      map_embed_url: String(s.map_embed_url || ""),
    }));

    const matchedSchool = schools.find((s) => s.id === schoolId) || schools[0] || null;

    return NextResponse.json({
      success: true,
      data: {
        schools: schools,
        current_school: matchedSchool,
        base_tuition: canViewTuition ? baseTuition : 0,
        duration_mode: durationMode,
        app_language: appLanguage,
        month_format: monthFormat,
        default_hours_per_week: defaultHours,
        default_sessions_per_week: defaultSessions,
        default_study_time: defaultStudyTime,
        max_students_per_slot: maxStudentsPerSlot,
        crowded_threshold_percent: crowdedThresholdPercent,
        capacity_mode: capacityMode,
        reconciliation_mode: reconciliationMode,
        default_minutes_per_session: defaultMinutesPerSession,
        zalo_reminder_mode: zaloReminderMode,
        zalo_bot_token: canManageSettings ? zaloBotToken : "",
        zalo_bot_name: zaloBotName,
        zalo_admin_chat_id: canManageSettings ? zaloAdminChatId : "",
        zalo_notify_payment: zaloNotifyPayment ? 1 : 0,
        zalo_notify_student_absence: zaloNotifyStudentAbsence ? 1 : 0,
        zalo_notify_teacher_leave: zaloNotifyTeacherLeave ? 1 : 0,
        zalo_notify_parent_feedback: zaloNotifyParentFeedback ? 1 : 0,
        zalo_oa_secret_key: canManageSettings ? zaloOaSecretKey : "",
        zalo_access_token: canManageSettings ? zaloAccessToken : "",
        zalo_template_id: canManageSettings ? zaloTemplateId : "",
        sepay_api_key: canManageSettings ? sepayApiKey : "",
        sepay_account_number: sepayAccountNumber,
        sepay_bank_name: sepayBankName,
        sepay_prefix: sepayPrefix,
        time_slots: timeSlots,
        level_surcharges: levelSurcharges,
        discount_presets: discountPresets,
        tuition_packages: tuitionPackages,
        subjects: subjects,
        schedule_presets: schedulePresets,
      },
    });
  } catch (error: unknown) {
    log.error("Settings GET Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Internal Server Error" },
      { status: 500 }
    );
  }
}

export async function handleSettingsPost(req: Request) {
  try {
    await initDb();
    const admin = await getAdminFromRequest(req);
    if (!admin) {
      return NextResponse.json(
        { success: false, message: "Phiên đăng nhập không hợp lệ hoặc đã hết hạn!" },
        { status: 401 }
      );
    }
    const body = await req.json();
    const isOwnerOrWildcard = admin.is_owner === 1 || admin.permissions.includes("*");
    const canManageSettings = isOwnerOrWildcard || admin.permissions.includes("settings.manage");
    // Mọi nhân viên được phép tự đổi ngôn ngữ/định dạng tháng; các cấu hình khác cần settings.manage
    const bodyKeys = Object.keys(body || {});
    const isLanguagePreferenceOnly = bodyKeys.every((key) =>
      ["app_language", "month_format", "school_id"].includes(key)
    );
    if (!canManageSettings && !isLanguagePreferenceOnly) {
      return NextResponse.json(
        {
          success: false,
          message: "Tài khoản không có quyền thay đổi cấu hình cơ sở (settings.manage)!",
        },
        { status: 403 }
      );
    }
    const db = getDb();
    // Phạm vi cơ sở đáng tin cậy: body.school_id chỉ được chấp nhận trong cùng tổ chức.
    const schoolId = await resolveSchoolScopeForAdmin(req, admin, body.school_id);

    const {
      base_tuition,
      duration_mode,
      app_language,
      month_format,
      default_hours_per_week,
      default_sessions_per_week,
      default_study_time,
      max_students_per_slot,
      crowded_threshold_percent,
      capacity_mode,
      reconciliation_mode,
      default_minutes_per_session,
      zalo_reminder_mode,
      zalo_bot_token,
      zalo_bot_name,
      zalo_admin_chat_id,
      zalo_notify_payment,
      zalo_notify_student_absence,
      zalo_notify_teacher_leave,
      zalo_notify_parent_feedback,
      zalo_oa_secret_key,
      zalo_access_token,
      zalo_template_id,
      sepay_api_key,
      sepay_account_number,
      sepay_bank_name,
      sepay_prefix,
      time_slots,
      level_surcharges,
      discount_presets,
      schedule_presets,
    } = body;

    if (zalo_admin_chat_id !== undefined) {
      const parsedAdminChat = parseZaloChatIdInput(zalo_admin_chat_id);
      if (!parsedAdminChat.ok) {
        return NextResponse.json(
          { success: false, message: parsedAdminChat.error || "Zalo Chat ID không hợp lệ!" },
          { status: 400 }
        );
      }
    }

    if (Array.isArray(time_slots)) {
      const invalidSlot = time_slots.find(
        (s: { start_time?: string; end_time?: string; is_active?: number }) =>
          Number(s?.is_active ?? 1) === 1 &&
          s?.start_time &&
          s?.end_time &&
          String(s.start_time) >= String(s.end_time)
      );
      if (invalidSlot) {
        return NextResponse.json(
          {
            success: false,
            message: `Khung giờ mở cửa "${invalidSlot.name || ""}" không hợp lệ: Giờ mở phải nhỏ hơn giờ đóng!`,
          },
          { status: 400 }
        );
      }
    }

    // 1. Cập nhật cấu hình vào bảng settings (cô lập theo cơ sở với non-default school)
    const isDefaultSchool = !schoolId || schoolId === "school-default";
    const generalKeysToUpdate: DbRow = {
      duration_mode: duration_mode !== undefined ? String(duration_mode) : undefined,
      app_language: app_language !== undefined ? String(app_language) : undefined,
      month_format: month_format !== undefined ? String(month_format) : undefined,
      default_hours_per_week:
        default_hours_per_week !== undefined ? String(default_hours_per_week) : undefined,
      default_sessions_per_week:
        default_sessions_per_week !== undefined ? String(default_sessions_per_week) : undefined,
      default_study_time: default_study_time !== undefined ? String(default_study_time) : undefined,
      capacity_mode: capacity_mode !== undefined ? String(capacity_mode) : undefined,
      reconciliation_mode:
        reconciliation_mode !== undefined && isDefaultSchool
          ? String(reconciliation_mode)
          : undefined,
      zalo_reminder_mode: zalo_reminder_mode !== undefined ? String(zalo_reminder_mode) : undefined,
      zalo_oa_secret_key: zalo_oa_secret_key !== undefined ? String(zalo_oa_secret_key) : undefined,
      zalo_access_token: zalo_access_token !== undefined ? String(zalo_access_token) : undefined,
      zalo_template_id: zalo_template_id !== undefined ? String(zalo_template_id) : undefined,
    };

    for (const [key, val] of Object.entries(generalKeysToUpdate)) {
      if (val !== undefined) {
        const targetKey = isDefaultSchool ? key : `school:${schoolId}:${key}`;
        await db.execute({
          sql: "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = ?",
          args: [targetKey, val, val],
        });
      }
    }

    const jsonSchedulePresets =
      schedule_presets !== undefined
        ? JSON.stringify(
            Array.isArray(schedule_presets)
              ? schedule_presets.map((p: SchedulePreset, idx: number) => ({
                  id: String(p.id || `preset-${Date.now()}-${idx}`),
                  name: String(p.name || `Kiểu lịch ${idx + 1}`).trim(),
                  days: Array.isArray(p.days)
                    ? p.days.map((d: string) => String(d).trim()).filter(Boolean)
                    : ["Thứ 2", "Thứ 4", "Thứ 6"],
                  hours_per_session:
                    Number(p.hours_per_session) > 0 ? Number(p.hours_per_session) : 1.5,
                  default_start_time: p.default_start_time
                    ? String(p.default_start_time).trim()
                    : "18:00",
                  is_default: Boolean(p.is_default),
                }))
              : []
          )
        : undefined;

    // Cập nhật cấu hình riêng biệt của cơ sở vào bảng schools
    if (schoolId) {
      try {
        await db.execute({
          sql: `UPDATE schools 
                SET sepay_bank_name = COALESCE(?, sepay_bank_name),
                    sepay_account_number = COALESCE(?, sepay_account_number),
                    sepay_api_key = COALESCE(?, sepay_api_key),
                    sepay_prefix = COALESCE(?, sepay_prefix),
                    reconciliation_mode = COALESCE(?, reconciliation_mode),
                    base_tuition = COALESCE(?, base_tuition),
                    schedule_presets = COALESCE(?, schedule_presets),
                    zalo_bot_token = COALESCE(?, zalo_bot_token),
                    zalo_bot_name = COALESCE(?, zalo_bot_name),
                    zalo_admin_chat_id = COALESCE(?, zalo_admin_chat_id),
                    default_minutes_per_session = COALESCE(?, default_minutes_per_session),
                    crowded_threshold_percent = COALESCE(?, crowded_threshold_percent),
                    max_students_per_slot = COALESCE(?, max_students_per_slot),
                    zalo_notify_payment = COALESCE(?, zalo_notify_payment),
                    zalo_notify_student_absence = COALESCE(?, zalo_notify_student_absence),
                    zalo_notify_teacher_leave = COALESCE(?, zalo_notify_teacher_leave),
                    zalo_notify_parent_feedback = COALESCE(?, zalo_notify_parent_feedback)
                WHERE id = ?`,
          args: [
            sepay_bank_name !== undefined ? String(sepay_bank_name).trim() : null,
            sepay_account_number !== undefined
              ? String(sepay_account_number)
                  .replace(/[\s.-]+/g, "")
                  .trim()
              : null,
            sepay_api_key !== undefined ? String(sepay_api_key).trim() : null,
            sepay_prefix !== undefined ? String(sepay_prefix).trim().toUpperCase() || "HP" : null,
            reconciliation_mode !== undefined
              ? String(reconciliation_mode) === "auto"
                ? "auto"
                : "manual"
              : null,
            base_tuition !== undefined ? Number(base_tuition) || 0 : null,
            jsonSchedulePresets !== undefined ? jsonSchedulePresets : null,
            zalo_bot_token !== undefined ? String(zalo_bot_token).trim() : null,
            zalo_bot_name !== undefined ? String(zalo_bot_name).trim() : null,
            zalo_admin_chat_id !== undefined
              ? (parseZaloChatIdInput(zalo_admin_chat_id).chatId ?? "")
              : null,
            default_minutes_per_session !== undefined
              ? Math.max(15, Math.round(Number(default_minutes_per_session) || 90))
              : null,
            crowded_threshold_percent !== undefined
              ? Math.min(100, Math.max(10, Math.round(Number(crowded_threshold_percent) || 80)))
              : null,
            max_students_per_slot !== undefined
              ? Math.max(1, Math.round(Number(max_students_per_slot) || 10))
              : null,
            zalo_notify_payment !== undefined ? (zalo_notify_payment ? 1 : 0) : null,
            zalo_notify_student_absence !== undefined
              ? zalo_notify_student_absence
                ? 1
                : 0
              : null,
            zalo_notify_teacher_leave !== undefined ? (zalo_notify_teacher_leave ? 1 : 0) : null,
            zalo_notify_parent_feedback !== undefined
              ? zalo_notify_parent_feedback
                ? 1
                : 0
              : null,
            schoolId,
          ],
        });
      } catch (scErr) {
        log.error("Failed to update school-specific settings:", { error: scErr });
      }
    }

    // Đồng bộ tương thích ngược: với cơ sở mặc định, sao chép cấu hình sang bảng settings
    // để các module cũ (wallet, báo cáo) vẫn đọc được cùng một giá trị duy nhất.
    if (schoolId) {
      await syncLegacyDefaultSchoolSettings(schoolId);
      if (zalo_admin_chat_id !== undefined || zalo_bot_token !== undefined) {
        syncRunningPollerConfig(schoolId, {
          ...(zalo_admin_chat_id !== undefined
            ? { adminChatId: String(zalo_admin_chat_id).trim() }
            : {}),
          ...(zalo_bot_token !== undefined ? { botToken: String(zalo_bot_token).trim() } : {}),
        });
      }
    }

    // 2-4. Lưu danh mục Time Slots, Level Surcharges, Discount Presets nguyên tử trong transaction
    if (schoolId) {
      await replaceSchoolCatalogsTx(db, schoolId, {
        time_slots: Array.isArray(time_slots) ? time_slots : undefined,
        level_surcharges: Array.isArray(level_surcharges) ? level_surcharges : undefined,
        discount_presets: Array.isArray(discount_presets) ? discount_presets : undefined,
      });
    }

    return NextResponse.json({
      success: true,
      message: "Cài đặt hệ thống đã được cập nhật thành công!",
    });
  } catch (error: unknown) {
    log.error("Settings POST Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Internal Server Error" },
      { status: 500 }
    );
  }
}
