/**
 * students-id.service.ts - Tang nghiep vu & truy cap du lieu cho endpoint tuong ung.
 *
 * Toan bo truy van SQL cua endpoint nam tai day. Cac file route handler
 * chi con lop chuyen tiep mong (nhan Request -> goi handler -> tra Response).
 *
 * Tu dong tach tu route handler trong Giai doan 2.
 */
import { NextResponse } from "next/server";
import { getDb, initDb } from "@/lib/db";
import { assertEntityInAdminScope, requireAdminPermission } from "@/lib/authHelper";
import { validateStudentCatalogScope } from "@/server/db/migrate-school-catalog";
import { normalizeDayOfWeek, resolveFormScheduleEntries } from "@/lib/scheduleDetailParser";
import { parseZaloChatIdInput } from "@/lib/zaloBotPayload";
import { createLogger } from "@/lib/logger";

const log = createLogger("api/students/id");

export async function handleStudentsIdPut(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await initDb();
    const authCheck = await requireAdminPermission(req, "students.edit");
    if (!authCheck.authorized) {
      return authCheck.errorResponse!;
    }
    const db = getDb();
    const { id } = await params;
    const scopeCheck = await assertEntityInAdminScope("students", id, authCheck.admin!);
    if (!scopeCheck.ok) return scopeCheck.errorResponse;
    const body = await req.json();

    const {
      name,
      phone,
      zalo_link,
      zalo_chat_id,
      level_id,
      subject_id,
      class_id,
      time_slot_id,
      teacher_id,
      tuition_package_id,
      start_date,
      duration_mode,
      sessions_per_week,
      hours_per_week,
      registered_days,
      study_time_detail,
      schedule_details_json,
      schedule_preset_name,
      is_discount_enabled,
      discount_percent,
      discount_reason,
    } = body;

    if (!name || !String(name).trim() || !level_id || !String(level_id).trim()) {
      return NextResponse.json(
        { success: false, message: "Vui lòng điền đầy đủ họ tên và trình độ (Level) học sinh!" },
        { status: 400 }
      );
    }

    const admin = authCheck.admin!;
    const canManageTuition =
      admin.is_owner === 1 ||
      admin.permissions.includes("*") ||
      admin.permissions.includes("tuition.override");

    const cleanPhoneDigits = phone ? String(phone).replace(/\D/g, "") : "";
    const formattedZalo =
      zalo_link && zalo_link.trim() !== ""
        ? zalo_link.startsWith("http")
          ? zalo_link
          : cleanPhoneDigits
            ? `https://zalo.me/${cleanPhoneDigits}`
            : ""
        : cleanPhoneDigits
          ? `https://zalo.me/${cleanPhoneDigits}`
          : "";

    let finalTuitionPkgId = tuition_package_id || null;
    let finalIsDiscountEnabled = is_discount_enabled ? 1 : 0;
    let finalDiscountPercent = Math.min(100, Math.max(0, Number(discount_percent) || 0));
    let finalDiscountReason = discount_reason ? String(discount_reason).trim() : "";

    const parsedChatId = zalo_chat_id !== undefined ? parseZaloChatIdInput(zalo_chat_id) : null;
    if (parsedChatId && !parsedChatId.ok) {
      return NextResponse.json(
        { success: false, message: parsedChatId.error || "Mã Zalo Chat ID không hợp lệ!" },
        { status: 400 }
      );
    }

    const existingRes = await db.execute({
      sql: "SELECT school_id, zalo_chat_id, level_id, subject_id, class_id, teacher_id, tuition_package_id, registered_days, study_time_detail, schedule_details_json, is_discount_enabled, discount_percent, discount_reason FROM students WHERE id = ? LIMIT 1",
      args: [id],
    });
    const cur = existingRes.rows[0];
    let scheduleChanged = false;
    if (cur) {
      if (!canManageTuition || tuition_package_id === undefined) {
        finalTuitionPkgId = cur.tuition_package_id ? String(cur.tuition_package_id) : null;
      }
      if (!canManageTuition || is_discount_enabled === undefined) {
        finalIsDiscountEnabled = Number(cur.is_discount_enabled || 0);
        finalDiscountPercent = Number(cur.discount_percent || 0);
        finalDiscountReason = cur.discount_reason ? String(cur.discount_reason) : "";
      }

      const studentSchoolId = cur.school_id ? String(cur.school_id) : "school-default";
      const nextLevelId = level_id ? String(level_id).trim() : "";
      const prevLevelId = cur.level_id ? String(cur.level_id).trim() : "";
      const nextSubjectId = subject_id ? String(subject_id).trim() : null;
      const prevSubjectId = cur.subject_id ? String(cur.subject_id).trim() : null;
      const nextPkgId = finalTuitionPkgId ? String(finalTuitionPkgId).trim() : null;
      const prevPkgId = cur.tuition_package_id ? String(cur.tuition_package_id).trim() : null;
      const nextClassId = class_id ? String(class_id).trim() : null;
      const prevClassId = cur.class_id ? String(cur.class_id).trim() : null;
      const nextTeacherId = teacher_id ? String(teacher_id).trim() : null;
      const prevTeacherId = cur.teacher_id ? String(cur.teacher_id).trim() : null;

      scheduleChanged =
        String(registered_days || "") !== String(cur.registered_days || "") ||
        String(study_time_detail || "") !== String(cur.study_time_detail || "") ||
        String(schedule_details_json || "[]") !== String(cur.schedule_details_json || "[]");

      const catalogError = await validateStudentCatalogScope(db, studentSchoolId, {
        levelId: nextLevelId && nextLevelId !== prevLevelId ? nextLevelId : undefined,
        subjectId: nextSubjectId && nextSubjectId !== prevSubjectId ? nextSubjectId : undefined,
        tuitionPackageId: nextPkgId && nextPkgId !== prevPkgId ? nextPkgId : undefined,
        classId: nextClassId && nextClassId !== prevClassId ? nextClassId : undefined,
        teacherId: nextTeacherId && nextTeacherId !== prevTeacherId ? nextTeacherId : undefined,
        scheduleDetailsJson: scheduleChanged ? String(schedule_details_json || "[]") : undefined,
      });
      if (catalogError) {
        return NextResponse.json({ success: false, message: catalogError }, { status: 400 });
      }
    }

    const parsedSessions =
      sessions_per_week === undefined ||
      sessions_per_week === null ||
      sessions_per_week === "" ||
      Number.isNaN(Number(sessions_per_week))
        ? 3
        : Math.max(0, Number(sessions_per_week));
    const parsedHours =
      hours_per_week === undefined ||
      hours_per_week === null ||
      hours_per_week === "" ||
      Number.isNaN(Number(hours_per_week))
        ? 3
        : Math.max(0, Number(hours_per_week));

    const finalZaloChatId = parsedChatId
      ? parsedChatId.chatId
      : cur?.zalo_chat_id
        ? String(cur.zalo_chat_id).trim()
        : null;

    await db.execute({
      sql: `UPDATE students 
            SET name = ?, phone = ?, zalo_link = ?, zalo_chat_id = ?, level_id = ?, subject_id = ?, class_id = ?, time_slot_id = ?, teacher_id = ?, tuition_package_id = ?,
                start_date = ?, duration_mode = ?, sessions_per_week = ?, hours_per_week = ?, registered_days = ?, study_time_detail = ?, schedule_details_json = ?, schedule_preset_name = ?,
                is_discount_enabled = ?, discount_percent = ?, discount_reason = ?
            WHERE id = ?`,
      args: [
        String(name).trim(),
        phone ? String(phone).trim() : "",
        formattedZalo,
        finalZaloChatId,
        String(level_id).trim(),
        subject_id || null,
        class_id || null,
        time_slot_id || "",
        teacher_id || null,
        finalTuitionPkgId,
        start_date ? String(start_date).trim() : null,
        duration_mode || "by_hours",
        parsedSessions,
        parsedHours,
        registered_days || "",
        study_time_detail || "",
        schedule_details_json || "[]",
        schedule_preset_name !== undefined ? String(schedule_preset_name).trim() : "",
        finalIsDiscountEnabled,
        finalDiscountPercent,
        finalDiscountReason,
        id,
      ],
    });

    if (scheduleChanged) {
      await db.execute({
        sql: "DELETE FROM student_plans WHERE student_id = ?",
        args: [id],
      });
    }

    return NextResponse.json({
      success: true,
      message: "Cập nhật thông tin học sinh thành công!",
    });
  } catch (error: unknown) {
    log.error("Student PUT Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Internal Server Error" },
      { status: 500 }
    );
  }
}

// Chuẩn hóa giá trị giờ: "18h", "18:00", "18h30", "18 giờ 30" -> "18:00" / "18:30"
function normalizeTimeValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  const text = String(value).trim();
  if (!text) return "";
  const match = text.match(/(\d{1,2})\s*(?::|h|giờ)\s*(\d{1,2})?/i);
  if (!match) return "";
  const hour = parseInt(match[1], 10);
  const minute = match[2] ? parseInt(match[2], 10) : 0;
  if (isNaN(hour) || hour < 0 || hour > 24) return "";
  return `${String(hour).padStart(2, "0")}:${String(isNaN(minute) ? 0 : minute).padStart(2, "0")}`;
}

// Chuẩn hóa tên thứ theo quy ước toàn hệ thống ("C7" / "S7" -> Thứ 7, "CN" / "Chủ Nhật" -> Chủ Nhật)
function normalizeDayValue(value: unknown): string {
  const canonical = normalizeDayOfWeek(String(value || ""));
  if (!canonical) return "";
  if (canonical === "Chủ Nhật") return "cn";
  const match = canonical.match(/([2-7])$/);
  return match ? `t${match[1]}` : canonical.toLowerCase();
}

function timeValueToMinutes(value: string): number {
  const [hour, minute] = value.split(":").map(Number);
  return (hour || 0) * 60 + (minute || 0);
}

interface ScheduleItemLike {
  day?: string;
  start_time?: string;
  end_time?: string;
  hours?: number | string;
  [key: string]: unknown;
}

/**
 * PATCH /api/students/[id]
 * action = "remove_slot": gỡ học viên khỏi một ca học cụ thể (Thứ + Giờ).
 * - Cập nhật schedule_details_json, registered_days, study_time_detail, sessions_per_week, hours_per_week.
 * - Nếu không còn ca học nào, tự động gỡ học viên khỏi lớp (class_id = NULL).
 */
export async function handleStudentsIdPatch(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await initDb();
    const authCheck = await requireAdminPermission(req, "students.edit");
    if (!authCheck.authorized) {
      return authCheck.errorResponse!;
    }
    const db = getDb();
    const { id } = await params;
    const scopeCheck = await assertEntityInAdminScope("students", id, authCheck.admin!);
    if (!scopeCheck.ok) return scopeCheck.errorResponse;
    const body = await req.json();

    if (body?.action !== "remove_slot") {
      return NextResponse.json(
        { success: false, message: "Hành động không hợp lệ!" },
        { status: 400 }
      );
    }

    const studentRes = await db.execute({
      sql: "SELECT id, name, class_id, registered_days, study_time_detail, schedule_details_json FROM students WHERE id = ?",
      args: [id],
    });
    if (studentRes.rows.length === 0) {
      return NextResponse.json(
        { success: false, message: "Không tìm thấy học viên!" },
        { status: 404 }
      );
    }

    const studentRow = studentRes.rows[0];
    const targetDay = normalizeDayValue(body.day);
    const targetStart = normalizeTimeValue(body.start_time);
    const slotStart = normalizeTimeValue(body.slot_hour);

    if (!targetDay) {
      return NextResponse.json(
        { success: false, message: "Thiếu thông tin Thứ cần gỡ khỏi ca học!" },
        { status: 400 }
      );
    }

    let items: ScheduleItemLike[] = [];
    try {
      const parsed: unknown = JSON.parse(String(studentRow.schedule_details_json || "[]"));
      if (Array.isArray(parsed)) {
        items = parsed.filter(
          (item): item is ScheduleItemLike => Boolean(item) && typeof item === "object"
        );
      }
    } catch (err) {
      log.debug("Bỏ qua lỗi không ảnh hưởng luồng chính (route)", { error: err });
    }

    if (items.length === 0) {
      const fallbackDays = String(studentRow.registered_days || "")
        .split(/[,|;]+/)
        .map((d) => d.trim())
        .filter(Boolean);
      const resolved = resolveFormScheduleEntries({
        sessionTimeStr: String(studentRow.study_time_detail || ""),
        fallbackDays,
      });
      items = resolved.entries.map((e, idx) => ({
        id: String(idx + 1),
        day: e.day,
        start_time: e.startTime,
        end_time: e.endTime,
        hours: e.hours,
      }));
    }

    if (items.length === 0) {
      return NextResponse.json(
        { success: false, message: "Học viên chưa có lịch học chi tiết để gỡ khỏi ca!" },
        { status: 400 }
      );
    }

    let removeIndex = -1;
    const sameDayIndexes: number[] = [];

    items.forEach((item, idx) => {
      if (normalizeDayValue(item.day) !== targetDay) return;
      sameDayIndexes.push(idx);
      if (removeIndex !== -1) return;

      const itemStart = normalizeTimeValue(item.start_time);
      if (targetStart && itemStart === targetStart) {
        removeIndex = idx;
      } else if (!targetStart && slotStart && itemStart === slotStart) {
        removeIndex = idx;
      }
    });

    // Fallback 1: khớp theo giờ của khung ca (tránh lệch phút/định dạng)
    if (removeIndex === -1 && slotStart) {
      for (const idx of sameDayIndexes) {
        const itemStart = normalizeTimeValue(items[idx].start_time);
        if (itemStart && itemStart.slice(0, 2) === slotStart.slice(0, 2)) {
          removeIndex = idx;
          break;
        }
      }
    }

    // Fallback 2: ngày đó chỉ có duy nhất 1 ca học
    if (removeIndex === -1 && sameDayIndexes.length === 1) {
      removeIndex = sameDayIndexes[0];
    }

    if (removeIndex === -1) {
      return NextResponse.json(
        { success: false, message: "Không tìm thấy ca học tương ứng để gỡ khỏi lịch!" },
        { status: 400 }
      );
    }

    const removedItem = items[removeIndex];
    const removeStart = normalizeTimeValue(removedItem.start_time) || targetStart || slotStart;

    // Gỡ tất cả bản ghi trùng đúng Thứ + giờ bắt đầu (tránh trường hợp dữ liệu bị nhân đôi
    // khiến học viên vẫn còn hiển thị trong ca sau khi xóa)
    const remaining = items.filter((item, idx) => {
      if (idx === removeIndex) return false;
      if (!removeStart) return true;
      return !(
        normalizeDayValue(item.day) === targetDay &&
        normalizeTimeValue(item.start_time) === removeStart
      );
    });

    const dayList: string[] = [];
    let totalHours = 0;

    for (const item of remaining) {
      const day = String(item.day || "").trim();
      if (day && !dayList.includes(day)) dayList.push(day);

      let hours = Number(item.hours);
      if (!hours || isNaN(hours)) {
        const start = normalizeTimeValue(item.start_time);
        const end = normalizeTimeValue(item.end_time);
        hours =
          start && end
            ? Math.max(0, (timeValueToMinutes(end) - timeValueToMinutes(start)) / 60)
            : 1;
      }
      totalHours += hours;
    }
    totalHours = Math.round(totalHours * 10) / 10;

    const uniqueRanges: string[] = [];
    for (const item of remaining) {
      const start = normalizeTimeValue(item.start_time);
      const end = normalizeTimeValue(item.end_time);
      if (!start || !end) continue;
      const range = `${start} - ${end}`;
      if (!uniqueRanges.includes(range)) uniqueRanges.push(range);
    }

    let studyTimeDetail = "";
    if (remaining.length > 0) {
      if (uniqueRanges.length === 1) {
        studyTimeDetail = uniqueRanges[0];
      } else {
        studyTimeDetail = remaining
          .map((item) => {
            const start = normalizeTimeValue(item.start_time);
            const end = normalizeTimeValue(item.end_time);
            const day = String(item.day || "").trim();
            return `${day}: ${start}${end ? ` - ${end}` : ""}`.trim();
          })
          .filter(Boolean)
          .join(" | ");
      }
    }

    // Không còn ca học nào => gỡ học viên khỏi lớp và xóa kiểu lịch để không tự gợi ý lại
    const nextClassId =
      remaining.length > 0 && studentRow.class_id ? String(studentRow.class_id) : null;

    await db.execute({
      sql: `UPDATE students
            SET schedule_details_json = ?, registered_days = ?, study_time_detail = ?,
                sessions_per_week = ?, hours_per_week = ?, class_id = ?,
                schedule_preset_name = ''
            WHERE id = ?`,
      args: [
        JSON.stringify(remaining),
        dayList.join(", "),
        studyTimeDetail,
        remaining.length,
        totalHours,
        nextClassId,
        id,
      ],
    });
    await db.execute({
      sql: "DELETE FROM student_plans WHERE student_id = ?",
      args: [id],
    });

    const removedStart = normalizeTimeValue(removedItem.start_time) || slotStart;
    const removedEnd = normalizeTimeValue(removedItem.end_time);
    const rangeText = removedStart ? `${removedStart}${removedEnd ? ` - ${removedEnd}` : ""}` : "";
    const studentName = String(studentRow.name || "học viên");
    const removedFromClass = remaining.length === 0 && Boolean(studentRow.class_id);

    return NextResponse.json({
      success: true,
      message:
        remaining.length === 0
          ? `Đã gỡ ${studentName} khỏi ca ${body.day}${rangeText ? ` (${rangeText})` : ""}${
              removedFromClass ? " và gỡ khỏi lớp vì không còn ca học nào" : ""
            }.`
          : `Đã gỡ ${studentName} khỏi ca ${body.day}${rangeText ? ` (${rangeText})` : ""}.`,
      data: {
        remaining_sessions: remaining.length,
        remaining_days: dayList,
        study_time_detail: studyTimeDetail,
        class_id: nextClassId,
      },
    });
  } catch (error: unknown) {
    log.error("Student PATCH Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Internal Server Error" },
      { status: 500 }
    );
  }
}

export async function handleStudentsIdDelete(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await initDb();
    const authCheck = await requireAdminPermission(req, "students.delete");
    if (!authCheck.authorized) {
      return authCheck.errorResponse!;
    }
    const db = getDb();
    const { id } = await params;
    const scopeCheck = await assertEntityInAdminScope("students", id, authCheck.admin!);
    if (!scopeCheck.ok) return scopeCheck.errorResponse;

    // Xóa toàn bộ dữ liệu phụ thuộc của học sinh để không để lại bản ghi mồ côi
    await db.execute({
      sql: "DELETE FROM student_monthly_tuitions WHERE student_id = ?",
      args: [id],
    });
    await db.execute({ sql: "DELETE FROM makeup_classes WHERE student_id = ?", args: [id] });
    await db.execute({ sql: "DELETE FROM student_payments WHERE student_id = ?", args: [id] });
    await db.execute({ sql: "DELETE FROM student_status_logs WHERE student_id = ?", args: [id] });
    await db.execute({ sql: "DELETE FROM lessons WHERE student_id = ?", args: [id] });
    await db.execute({ sql: "DELETE FROM hour_ledger WHERE student_id = ?", args: [id] });
    await db.execute({ sql: "DELETE FROM billing_cycles WHERE student_id = ?", args: [id] });
    await db.execute({ sql: "DELETE FROM student_plans WHERE student_id = ?", args: [id] });
    await db.execute({ sql: "DELETE FROM tuition_reminders WHERE student_id = ?", args: [id] });

    // Delete student
    await db.execute({
      sql: "DELETE FROM students WHERE id = ?",
      args: [id],
    });

    return NextResponse.json({
      success: true,
      message: "Đã xóa học sinh khỏi danh sách!",
    });
  } catch (error: unknown) {
    log.error("Student DELETE Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Internal Server Error" },
      { status: 500 }
    );
  }
}
