/**
 * parent.service.ts - Tang nghiep vu & truy cap du lieu cho endpoint tuong ung.
 *
 * Toan bo truy van SQL cua endpoint nam tai day. Cac file route handler
 * chi con lop chuyen tiep mong (nhan Request -> goi handler -> tra Response).
 *
 * Tu dong tach tu route handler trong Giai doan 2.
 */
import { NextResponse } from "next/server";
import { getDb, initDb } from "@/lib/db";
import {
  calculateStudentTuition,
  getPackageCycleMonths,
  getPreviousMonthStr,
  resolveStudentTeachers,
} from "@/lib/tuition";
import { syncPendingMakeupsToWallet } from "@/lib/wallet";
import { getParentFromRequest, resolveSchoolIdByHost } from "@/lib/authHelper";
import { createParentToken } from "@/lib/sessionToken";
import { createLogger } from "@/lib/logger";
import { getSchoolSettings, resolveEffectiveBaseTuition } from "@/server/settings/schoolSettings";
import { getVietnamNowParts } from "@/lib/sepayWebhookParser";
import { parseZaloChatIdInput } from "@/lib/zaloBotPayload";

const log = createLogger("api/parent");

export async function handleParentPost(req: Request) {
  try {
    await initDb();
    const db = getDb();
    const body = await req.json();
    const { action, phone } = body;

    // 0. Đăng xuất khỏi Cổng Phụ Huynh
    if (action === "logout") {
      const response = NextResponse.json({
        success: true,
        message: "Đã đăng xuất khỏi Cổng Phụ Huynh!",
      });
      response.cookies.set("parent_session_token", "", {
        httpOnly: true,
        path: "/",
        maxAge: 0,
        expires: new Date(0),
      });
      return response;
    }

    // 1. Phụ huynh / Học sinh đăng nhập bằng Số điện thoại HOẶC Mã học viên (HS01, HS02...)
    if (action === "login") {
      const inputIdentifier = String(phone || "").trim();
      if (!inputIdentifier) {
        return NextResponse.json(
          { success: false, message: "Vui lòng nhập Số điện thoại hoặc Mã học viên!" },
          { status: 400 }
        );
      }

      const cleanPhone = inputIdentifier.replace(/\D/g, "");
      const normPhone =
        cleanPhone.startsWith("84") && cleanPhone.length >= 10
          ? "0" + cleanPhone.slice(2)
          : cleanPhone;
      const altPhone = normPhone.startsWith("0") ? "84" + normPhone.slice(1) : normPhone;
      const isStudentCodeCandidate = /^HS[-_]?\d+/i.test(inputIdentifier) || cleanPhone.length < 8;

      // Cô lập tên miền (Domain Isolation): không fallback chéo sang school-default
      const rawHost = req.headers.get("x-forwarded-host") || req.headers.get("host") || "";
      const domainSchoolId = await resolveSchoolIdByHost(rawHost);

      let sql = "";
      let args: (string | number | null)[] = [];

      if (isStudentCodeCandidate && cleanPhone.length < 8) {
        // Tìm chính xác theo Mã Học Viên (student_code)
        sql = `
          SELECT s.*, 
                 COALESCE(sc.name, (SELECT name FROM schools LIMIT 1), 'Trung Tâm Đào Tạo') as school_name,
                 COALESCE(sc.address, (SELECT address FROM schools LIMIT 1), '') as school_address,
                 COALESCE(sc.phone, (SELECT phone FROM schools LIMIT 1), '') as school_phone,
                 l.level_name, l.surcharge_amount as level_surcharge, l.surcharge_type as level_surcharge_type,
                 tc.name as teacher_name, tc.phone as teacher_phone, tc.color as teacher_color,
                 c.name as class_name, c.room as class_room, c.teacher_assignments_json as class_teacher_assignments_json,
                 sub.name as subject_name,
                 pkg.name as tuition_package_name, pkg.amount as tuition_package_amount,
                 pkg.cycle_unit as tuition_package_cycle_unit, pkg.cycle_value as tuition_package_cycle_value
          FROM students s
          LEFT JOIN schools sc ON s.school_id = sc.id
          LEFT JOIN level_surcharges l ON s.level_id = l.id
          LEFT JOIN teachers tc ON s.teacher_id = tc.id
          LEFT JOIN classes c ON s.class_id = c.id
          LEFT JOIN subjects sub ON s.subject_id = sub.id
          LEFT JOIN tuition_packages pkg ON s.tuition_package_id = pkg.id
          WHERE (UPPER(s.student_code) = UPPER(?) OR s.id = ?)
            ${domainSchoolId ? "AND s.school_id = ?" : ""}
          ORDER BY s.created_at DESC
        `;
        args = domainSchoolId
          ? [inputIdentifier, inputIdentifier, domainSchoolId]
          : [inputIdentifier, inputIdentifier];
      } else {
        // Tìm chính xác theo Số Điện Thoại chuẩn hóa HOẶC Mã Học Viên (tránh khớp chuỗi con LIKE)
        sql = `
          SELECT s.*, 
                 COALESCE(sc.name, (SELECT name FROM schools LIMIT 1), 'Trung Tâm Đào Tạo') as school_name,
                 COALESCE(sc.address, (SELECT address FROM schools LIMIT 1), '') as school_address,
                 COALESCE(sc.phone, (SELECT phone FROM schools LIMIT 1), '') as school_phone,
                 l.level_name, l.surcharge_amount as level_surcharge, l.surcharge_type as level_surcharge_type,
                 tc.name as teacher_name, tc.phone as teacher_phone, tc.color as teacher_color,
                 c.name as class_name, c.room as class_room, c.teacher_assignments_json as class_teacher_assignments_json,
                 sub.name as subject_name,
                 pkg.name as tuition_package_name, pkg.amount as tuition_package_amount,
                 pkg.cycle_unit as tuition_package_cycle_unit, pkg.cycle_value as tuition_package_cycle_value
          FROM students s
          LEFT JOIN schools sc ON s.school_id = sc.id
          LEFT JOIN level_surcharges l ON s.level_id = l.id
          LEFT JOIN teachers tc ON s.teacher_id = tc.id
          LEFT JOIN classes c ON s.class_id = c.id
          LEFT JOIN subjects sub ON s.subject_id = sub.id
          LEFT JOIN tuition_packages pkg ON s.tuition_package_id = pkg.id
          WHERE ((replace(replace(replace(replace(s.phone, ' ', ''), '.', ''), '-', ''), '+', '') IN (?, ?) AND ? != '')
             OR UPPER(s.student_code) = UPPER(?))
             ${domainSchoolId ? "AND s.school_id = ?" : ""}
          ORDER BY s.created_at DESC
        `;
        args = domainSchoolId
          ? [normPhone, altPhone, normPhone, inputIdentifier, domainSchoolId]
          : [normPhone, altPhone, normPhone, inputIdentifier];
      }

      // Find students matching this phone or student_code
      const studentsRes = await db.execute({
        sql,
        args,
      });

      if (studentsRes.rows.length === 0) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Không tìm thấy học sinh nào với số điện thoại hoặc mã học viên này! Vui lòng kiểm tra lại.",
          },
          { status: 404 }
        );
      }

      // Cấu hình theo cơ sở (nguồn sự thật: bảng `schools`) + định dạng tháng toàn hệ thống.
      const globalRes = await db.execute(
        "SELECT key, value FROM settings WHERE key = 'month_format'"
      );
      let monthFormat = "vietnamese";
      for (const row of globalRes.rows) {
        if (row.key === "month_format") monthFormat = String(row.value) || "vietnamese";
      }

      // Cơ sở của học sinh đầu tiên trong kết quả (mọi học sinh cùng 1 cơ sở khi truy cập bằng domain).
      // Nếu không xác định được, dùng cơ sở mặc định.
      const resolvedSchoolId = String(
        studentsRes.rows[0]?.school_id || domainSchoolId || "school-default"
      );
      const schoolCfg = await getSchoolSettings(resolvedSchoolId);
      const sepayBankName = schoolCfg.sepay_bank_name;
      const sepayAccountNumber = schoolCfg.sepay_account_number;
      const sepayPrefix = schoolCfg.sepay_prefix;
      const reconciliationMode = schoolCfg.reconciliation_mode;
      const zaloBotName = schoolCfg.zalo_bot_name;
      const isBotConfigured = Boolean(schoolCfg.zalo_bot_token);

      // Trung tâm chỉ bật hiển thị QR chuyển khoản khi có đầy đủ cấu hình SePay tự đối soát
      const isSepayConfigured = Boolean(sepayBankName && sepayAccountNumber);

      // Tháng hiện tại theo giờ Việt Nam
      const currentMonth = getVietnamNowParts().currentMonth;

      // ⭐ VÍ GIỜ HỌC: Sổ cái ví giờ của các học sinh đăng nhập lần này
      const allStudentIds = studentsRes.rows.map((r) => String(r.id));
      const walletMap: Record<string, number> = {};
      const scheduledMakeupMap: Record<string, number> = {};
      const walletLedgerMap: Record<
        string,
        Array<{ type: string; minutes: number; note: string; created_at: string }>
      > = {};
      if (allStudentIds.length > 0) {
        // Tự động đồng bộ các buổi báo nghỉ chưa được ghi nhận vào sổ cái ví giờ
        await syncPendingMakeupsToWallet(allStudentIds);

        const placeholders = allStudentIds.map(() => "?").join(",");
        const walletRes = await db.execute({
          sql: `SELECT student_id, COALESCE(SUM(minutes), 0) as balance FROM hour_ledger
                WHERE student_id IN (${placeholders}) AND type != 'GRANT' AND COALESCE(ref_type, '') != 'payment_revoke'
                GROUP BY student_id`,
          args: allStudentIds,
        });
        for (const row of walletRes.rows) {
          walletMap[String(row.student_id)] = Number(row.balance || 0);
        }

        const schedRes = await db.execute({
          sql: `SELECT student_id, COALESCE(SUM(planned_minutes), 0) as scheduled FROM lessons WHERE student_id IN (${placeholders}) AND kind = 'makeup' AND status = 'scheduled' GROUP BY student_id`,
          args: allStudentIds,
        });
        for (const row of schedRes.rows) {
          scheduledMakeupMap[String(row.student_id)] = Number(row.scheduled || 0);
        }

        const ledgerRes = await db.execute({
          sql: `SELECT student_id, type, minutes, note, created_at FROM hour_ledger
                WHERE student_id IN (${placeholders})
                  AND type != 'GRANT'
                  AND COALESCE(ref_type, '') != 'payment_revoke'
                  AND minutes != 0
                ORDER BY created_at DESC LIMIT ?`,
          args: [...allStudentIds, Math.min(300, allStudentIds.length * 30)],
        });
        for (const row of ledgerRes.rows) {
          const sid = String(row.student_id);
          if (!walletLedgerMap[sid]) walletLedgerMap[sid] = [];
          if (walletLedgerMap[sid].length >= 30) continue;
          walletLedgerMap[sid].push({
            type: String(row.type),
            minutes: Number(row.minutes),
            note: String(row.note || ""),
            created_at: String(row.created_at || ""),
          });
        }
      }

      const distinctSchoolIds = Array.from(
        new Set(studentsRes.rows.map((r) => String(r.school_id || resolvedSchoolId)))
      );
      const schoolCfgMap = new Map<string, Awaited<ReturnType<typeof getSchoolSettings>>>();
      const baseTuitionMap = new Map<string, number>();
      await Promise.all(
        distinctSchoolIds.map(async (scId) => {
          const [cfg, effBase] = await Promise.all([
            scId === resolvedSchoolId ? Promise.resolve(schoolCfg) : getSchoolSettings(scId),
            resolveEffectiveBaseTuition(scId),
          ]);
          schoolCfgMap.set(scId, cfg);
          baseTuitionMap.set(scId, effBase);
        })
      );
      const teachersBySchoolMap = new Map<
        string,
        Array<{ id: string; name: string; phone: string }>
      >();
      const classesBySchoolMap = new Map<
        string,
        Record<
          string,
          { id: string; name?: string; teacher_id?: string; teacher_assignments_json?: string }
        >
      >();
      if (distinctSchoolIds.length > 0) {
        const scPlaceholders = distinctSchoolIds.map(() => "?").join(",");
        const [tcRes, clsRes] = await Promise.all([
          db.execute({
            sql: `SELECT id, name, phone, school_id FROM teachers WHERE is_active = 1 AND school_id IN (${scPlaceholders})`,
            args: distinctSchoolIds,
          }),
          db.execute({
            sql: `SELECT id, name, teacher_id, teacher_assignments_json, school_id FROM classes WHERE school_id IN (${scPlaceholders})`,
            args: distinctSchoolIds,
          }),
        ]);
        for (const t of tcRes.rows) {
          const sid = String(t.school_id || resolvedSchoolId);
          const list = teachersBySchoolMap.get(sid) || [];
          list.push({ id: String(t.id), name: String(t.name), phone: String(t.phone || "") });
          teachersBySchoolMap.set(sid, list);
        }
        for (const c of clsRes.rows) {
          const sid = String(c.school_id || resolvedSchoolId);
          const map = classesBySchoolMap.get(sid) || {};
          const cid = String(c.id);
          map[cid] = {
            id: cid,
            name: c.name ? String(c.name) : undefined,
            teacher_id: c.teacher_id ? String(c.teacher_id) : undefined,
            teacher_assignments_json: c.teacher_assignments_json
              ? String(c.teacher_assignments_json)
              : undefined,
          };
          classesBySchoolMap.set(sid, map);
        }
      }

      const studentsData = [];

      for (const st of studentsRes.rows) {
        const studentId = String(st.id);
        const stSchoolId = String(st.school_id || resolvedSchoolId);
        const stSchoolCfg = schoolCfgMap.get(stSchoolId) || schoolCfg;
        const schoolTeachers = teachersBySchoolMap.get(stSchoolId) || [];
        const schoolClassesById = classesBySchoolMap.get(stSchoolId) || {};
        const teacherResolved = resolveStudentTeachers(
          {
            teacher_id: st.teacher_id ? String(st.teacher_id) : undefined,
            teacher_name: st.teacher_name ? String(st.teacher_name) : undefined,
            class_id: st.class_id ? String(st.class_id) : undefined,
            class_teacher_assignments_json: st.class_teacher_assignments_json
              ? String(st.class_teacher_assignments_json)
              : undefined,
            study_time_detail: String(st.study_time_detail || ""),
            schedule_details_json: String(st.schedule_details_json || "[]"),
            registered_days: String(st.registered_days || ""),
          },
          schoolTeachers,
          schoolClassesById
        );
        const resolvedTeacherName =
          teacherResolved.teacherDisplay && teacherResolved.teacherDisplay !== "Chưa gán GV"
            ? teacherResolved.teacherDisplay
            : st.teacher_name
              ? String(st.teacher_name)
              : "Chưa phân công";
        const primaryTeacherObj = teacherResolved.primaryTeacherId
          ? schoolTeachers.find((t) => t.id === teacherResolved.primaryTeacherId)
          : undefined;
        const resolvedTeacherPhone =
          primaryTeacherObj?.phone || (st.teacher_phone ? String(st.teacher_phone) : "");

        // Fetch makeups for this student
        const makeupsRes = await db.execute({
          sql: "SELECT * FROM makeup_classes WHERE student_id = ? ORDER BY absence_date DESC, created_at DESC",
          args: [studentId],
        });

        // Fetch monthly override
        const overrideRes = await db.execute({
          sql: "SELECT * FROM student_monthly_tuitions WHERE student_id = ? AND month = ?",
          args: [studentId, currentMonth],
        });

        // Lấy lịch sử buổi học, điểm danh & nhận xét của thầy cô (30 buổi gần nhất)
        const lessonsHistoryRes = await db.execute({
          sql: `
            SELECT l.*, tc.name as teacher_name, c.name as class_name, sub.name as subject_name
            FROM lessons l
            LEFT JOIN teachers tc ON l.teacher_id = tc.id
            LEFT JOIN classes c ON l.class_id = c.id
            LEFT JOIN subjects sub ON l.subject_id = sub.id
            WHERE l.student_id = ? AND l.status IN ('attended', 'absent_excused', 'absent_unexcused')
            ORDER BY l.date DESC, l.start_time DESC
            LIMIT 30
          `,
          args: [studentId],
        });

        const hasPkg =
          Boolean(st.tuition_package_id) &&
          st.tuition_package_amount !== null &&
          st.tuition_package_amount !== undefined &&
          Number(st.tuition_package_amount) >= 0;
        const pkgAmount = hasPkg ? Number(st.tuition_package_amount) : 0;
        const pkgCycleMonths = hasPkg
          ? getPackageCycleMonths(
              st.tuition_package_cycle_unit ? String(st.tuition_package_cycle_unit) : "month",
              Number(st.tuition_package_cycle_value || 1)
            )
          : 1;
        const effectiveBaseTuition = baseTuitionMap.get(stSchoolId) ?? stSchoolCfg.base_tuition;
        const breakdown = calculateStudentTuition({
          packageAmount: hasPkg ? pkgAmount : null,
          packageName: st.tuition_package_name ? String(st.tuition_package_name) : null,
          baseTuition: effectiveBaseTuition,
          levelSurcharge: Number(st.level_surcharge || 0),
          levelSurchargeType: (st.level_surcharge_type as "fixed" | "percent") || "fixed",
          levelName: st.level_name ? String(st.level_name) : null,
          isDiscountEnabled: Number(st.is_discount_enabled || 0),
          discountPercent: Number(st.discount_percent || 0),
        });
        const stdTuition = breakdown.finalTuition;
        const monthlyStdTuition =
          pkgCycleMonths > 1 ? Math.round(stdTuition / pkgCycleMonths) : stdTuition;

        const override = overrideRes.rows.length > 0 ? overrideRes.rows[0] : null;
        const currentTuition = override ? Number(override.amount) : stdTuition;

        // Check if student has paid for current month
        const curPaymentRes = await db.execute({
          sql: `SELECT * FROM student_payments WHERE student_id = ? AND ? >= start_period AND ? <= end_period AND status = 'paid'`,
          args: [studentId, currentMonth, currentMonth],
        });
        const isPaidThisMonth = curPaymentRes.rows.length > 0;
        const currentPaymentRecord = isPaidThisMonth ? curPaymentRes.rows[0] : null;

        // Check historical unpaid months & overdue debt
        const stStatus = String(st.status || "studying");
        const rawEnrollmentStart =
          (st.start_date ? String(st.start_date).slice(0, 7) : "") ||
          (st.created_at ? String(st.created_at).slice(0, 7) : "");
        const hasExplicitEnrollmentStart = Boolean(rawEnrollmentStart);
        const stStart = rawEnrollmentStart || currentMonth;
        let unpaidCount =
          isPaidThisMonth || stStatus !== "studying" || currentMonth < stStart ? 0 : 1;
        let pastDebt = 0;
        let cursor = getPreviousMonthStr(currentMonth);
        let lookback = 0;

        while (stStatus === "studying" && cursor && lookback < 6) {
          if (stStart && cursor < stStart) break;

          const pastPayCheck = await db.execute({
            sql: `SELECT * FROM student_payments WHERE student_id = ? AND ? >= start_period AND ? <= end_period AND status = 'paid'`,
            args: [studentId, cursor, cursor],
          });

          if (pastPayCheck.rows.length === 0) {
            unpaidCount += 1;
            const pastOvr = await db.execute({
              sql: "SELECT amount FROM student_monthly_tuitions WHERE student_id = ? AND month = ?",
              args: [studentId, cursor],
            });
            pastDebt +=
              pastOvr.rows.length > 0 ? Number(pastOvr.rows[0].amount) : monthlyStdTuition;
          } else if (!hasExplicitEnrollmentStart) {
            break;
          }

          cursor = getPreviousMonthStr(cursor);
          lookback++;
        }

        const isOverdue = isPaidThisMonth ? pastDebt > 0 : unpaidCount > 1;
        const totalDue = isPaidThisMonth ? pastDebt : currentTuition + pastDebt;

        studentsData.push({
          id: studentId,
          school_id: String(st.school_id || ""),
          student_code: st.student_code
            ? String(st.student_code)
            : `HS${studentId.slice(-4).toUpperCase()}`,
          name: String(st.name),
          phone: String(st.phone),
          zalo_link: String(st.zalo_link || ""),
          zalo_chat_id: st.zalo_chat_id ? String(st.zalo_chat_id) : undefined,
          school_name: String(st.school_name || "Trung Tâm Đào Tạo"),
          school_address: String(st.school_address || ""),
          school_phone: String(st.school_phone || ""),
          class_name: st.class_name ? String(st.class_name) : "",
          class_room: st.class_room ? String(st.class_room) : "",
          subject_name: st.subject_name ? String(st.subject_name) : "",
          level_name: String(st.level_name || "Chưa phân loại"),
          teacher_name: resolvedTeacherName,
          teacher_phone: resolvedTeacherPhone,
          teacher_color: String(st.teacher_color || "indigo"),
          bank_info: {
            bank_name: stSchoolCfg.sepay_bank_name,
            account_number: stSchoolCfg.sepay_account_number,
            prefix: stSchoolCfg.sepay_prefix,
            is_configured: Boolean(stSchoolCfg.sepay_bank_name && stSchoolCfg.sepay_account_number),
            reconciliation_mode: stSchoolCfg.reconciliation_mode,
          },
          zalo_bot: {
            name: stSchoolCfg.zalo_bot_name,
            is_configured: Boolean(stSchoolCfg.zalo_bot_token),
          },
          duration_mode: String(st.duration_mode || "by_hours"),
          sessions_per_week:
            st.sessions_per_week === null || st.sessions_per_week === undefined
              ? 3
              : Number(st.sessions_per_week),
          hours_per_week:
            st.hours_per_week === null || st.hours_per_week === undefined
              ? 3
              : Number(st.hours_per_week),
          registered_days: String(st.registered_days || ""),
          study_time_detail: String(st.study_time_detail || ""),
          schedule_details_json: String(st.schedule_details_json || "[]"),
          schedule_preset_name: String(st.schedule_preset_name || ""),
          tuition_package_name: st.tuition_package_name
            ? String(st.tuition_package_name)
            : undefined,
          is_discount_enabled: Number(st.is_discount_enabled || 0),
          discount_percent: Number(st.discount_percent || 0),
          discount_reason: String(st.discount_reason || ""),
          current_month: currentMonth,
          current_tuition: currentTuition,
          standard_tuition: stdTuition,
          tuition_formula_text: breakdown.formulaText,
          tuition_base_amount: breakdown.baseAmount,
          level_surcharge: breakdown.levelSurcharge,
          tuition_discount_amount: breakdown.discountAmount,
          is_paid: isPaidThisMonth,
          is_overdue: isOverdue,
          unpaid_months_count: unpaidCount,
          previous_debt_amount: pastDebt,
          total_tuition_due: totalDue,
          is_override: Boolean(override),
          override_note: override ? String(override.note || "") : "",
          override_items_json: override?.items_json ? String(override.items_json) : "[]",
          // ⭐ VÍ GIỜ HỌC: số dư ví giờ từ sổ cái hour_ledger
          balance_minutes: walletMap[studentId] || 0,
          available_minutes: (walletMap[studentId] || 0) - (scheduledMakeupMap[studentId] || 0),
          wallet_ledger: (walletLedgerMap[studentId] || []).map((l) => ({
            type: String(l.type),
            minutes: Number(l.minutes),
            note: String(l.note || ""),
            created_at: String(l.created_at || ""),
          })),
          makeups: makeupsRes.rows.map((m) => ({
            id: String(m.id),
            absence_date: String(m.absence_date),
            absence_reason: String(m.absence_reason || ""),
            absence_minutes: m.absence_minutes ? Number(m.absence_minutes) : undefined,
            makeup_minutes: m.makeup_minutes ? Number(m.makeup_minutes) : undefined,
            status: String(m.status),
            makeup_date: m.makeup_date ? String(m.makeup_date) : undefined,
            makeup_time: m.makeup_time ? String(m.makeup_time) : undefined,
            note: m.note ? String(m.note) : undefined,
          })),
          lesson_history: lessonsHistoryRes.rows.map((r) => ({
            id: String(r.id),
            date: String(r.date),
            start_time: String(r.start_time),
            actual_minutes: Number(r.actual_minutes || r.planned_minutes || 90),
            status: String(r.status),
            teacher_name: r.teacher_name ? String(r.teacher_name) : "Thầy Cô trung tâm",
            class_name: r.class_name ? String(r.class_name) : "",
            subject_name: r.subject_name ? String(r.subject_name) : "",
            teacher_notes: String(r.teacher_notes || ""),
            homework: String(r.homework || ""),
            rating: Number(r.rating || 5),
          })),
          current_payment_record: currentPaymentRecord,
        });
      }

      const parentToken = createParentToken({
        identifier: inputIdentifier,
        schoolId: resolvedSchoolId,
        studentIds: allStudentIds,
      });

      const response = NextResponse.json({
        success: true,
        token: parentToken,
        data: {
          students: studentsData,
          month_format: monthFormat,
          bank_info: {
            bank_name: sepayBankName,
            account_number: sepayAccountNumber,
            prefix: sepayPrefix,
            is_configured: isSepayConfigured,
            reconciliation_mode: reconciliationMode,
          },
          zalo_bot: {
            name: zaloBotName,
            is_configured: isBotConfigured,
          },
        },
      });

      response.cookies.set("parent_session_token", parentToken, {
        httpOnly: true,
        secure: false,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      });

      return response;
    }

    // 2. Cập nhật Zalo Chat ID cho học sinh từ Cổng Phụ Huynh (bắt buộc phiên hợp lệ & đúng con của phụ huynh)
    if (action === "update_student_zalo_chat_id") {
      const parent = await getParentFromRequest(req);
      if (!parent) {
        return NextResponse.json(
          {
            success: false,
            message: "Phiên đăng nhập Cổng Phụ Huynh không hợp lệ hoặc đã hết hạn!",
          },
          { status: 401 }
        );
      }

      const { student_id, zalo_chat_id } = body;
      if (!student_id) {
        return NextResponse.json(
          { success: false, message: "Thiếu mã học sinh!" },
          { status: 400 }
        );
      }

      if (!parent.student_ids.includes(String(student_id))) {
        return NextResponse.json(
          { success: false, message: "Không có quyền cập nhật hồ sơ của học sinh khác!" },
          { status: 403 }
        );
      }

      const parsedChatId = parseZaloChatIdInput(zalo_chat_id);
      if (!parsedChatId.ok) {
        return NextResponse.json(
          { success: false, message: parsedChatId.error || "Mã Zalo Chat ID không hợp lệ!" },
          { status: 400 }
        );
      }
      const val = parsedChatId.chatId;
      await db.execute({
        sql: "UPDATE students SET zalo_chat_id = ? WHERE id = ?",
        args: [val, student_id],
      });
      return NextResponse.json({
        success: true,
        message: val ? "Kết nối Zalo thành công!" : "Đã hủy kết nối Zalo!",
        zalo_chat_id: val,
      });
    }

    // 3. Phụ huynh xác nhận đã chuyển khoản / nộp học phí
    if (action === "confirm_payment") {
      // BẢO MẬT: Phụ huynh KHÔNG được tự đánh dấu đã nộp học phí.
      // Việc ghi nhận thanh toán chỉ do Quản trị cơ sở thực hiện (thủ công hoặc qua SePay webhook).
      return NextResponse.json(
        {
          success: false,
          message:
            "Cổng phụ huynh không thể tự xác nhận thanh toán. Vui lòng chuyển khoản theo thông tin VietQR hoặc liên hệ trung tâm để được ghi nhận học phí.",
        },
        { status: 403 }
      );
    }

    return NextResponse.json(
      { success: false, message: "Hành động không hợp lệ!" },
      { status: 400 }
    );
  } catch (error: unknown) {
    log.error("Parent API Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Internal Server Error" },
      { status: 500 }
    );
  }
}
