/**
 * students-status.service.ts - Tang nghiep vu & truy cap du lieu cho endpoint tuong ung.
 *
 * Toan bo truy van SQL cua endpoint nam tai day. Cac file route handler
 * chi con lop chuyen tiep mong (nhan Request -> goi handler -> tra Response).
 *
 * Tu dong tach tu route handler trong Giai doan 2.
 */
import { NextResponse } from "next/server";
import { getDb, initDb } from "@/lib/db";
import { StudentStatus } from "@/lib/types";
import { assertEntityInAdminScope, requireAdminPermission } from "@/lib/authHelper";
import { getTodayDateStr } from "@/lib/tuition";
import {
  checkClassCapacityForSchedule,
  extractPerSessionClassOverrides,
} from "@/lib/shiftDetection";
import { createLogger } from "@/lib/logger";

function getVietnamDateTimeStr(): string {
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(new Date());
  return parts.replace("T", " ").slice(0, 19);
}

const log = createLogger("api/students/status");

// POST /api/students/status - Thay đổi trạng thái học sinh (bảo lưu, nghỉ, học tiếp)
export async function handleStudentsStatusPost(req: Request) {
  try {
    await initDb();
    const authCheck = await requireAdminPermission(req, "students.status");
    if (!authCheck.authorized) {
      return authCheck.errorResponse!;
    }
    const db = getDb();
    const body = await req.json();

    const {
      student_id,
      action_type, // 'reserve' | 'drop' | 'resume'
      effective_date, // YYYY-MM-DD
      return_date, // YYYY-MM-DD (nếu bảo lưu)
      reason, // Lý do
    } = body;

    if (!student_id || !action_type) {
      return NextResponse.json(
        { success: false, message: "Thiếu thông tin chuyển trạng thái!" },
        { status: 400 }
      );
    }

    if (!["reserve", "drop", "resume"].includes(String(action_type))) {
      return NextResponse.json(
        { success: false, message: "Loại trạng thái chuyển đổi không hợp lệ!" },
        { status: 400 }
      );
    }

    const scopeCheck = await assertEntityInAdminScope(
      "students",
      String(student_id),
      authCheck.admin!
    );
    if (!scopeCheck.ok) return scopeCheck.errorResponse;

    // 1. Lấy thông tin học sinh hiện tại
    const stRes = await db.execute({
      sql: "SELECT id, school_id, name, status, class_id, sessions_per_week, hours_per_week, registered_days, study_time_detail, schedule_details_json FROM students WHERE id = ?",
      args: [student_id],
    });

    if (stRes.rows.length === 0) {
      return NextResponse.json(
        { success: false, message: "Học sinh không tồn tại!" },
        { status: 404 }
      );
    }

    const currentStudent = stRes.rows[0];
    const fromStatus: StudentStatus = String(currentStudent.status || "studying") as StudentStatus;
    let toStatus: StudentStatus = "studying";

    if (action_type === "reserve") toStatus = "reserved";
    else if (action_type === "drop") toStatus = "dropped";
    else if (action_type === "resume") toStatus = "studying";

    const effDate = effective_date || getTodayDateStr();
    if (action_type === "reserve" && return_date && String(return_date) < String(effDate)) {
      return NextResponse.json(
        {
          success: false,
          message: "Ngày dự kiến học lại không được nhỏ hơn ngày bắt đầu bảo lưu!",
        },
        { status: 400 }
      );
    }

    // Nếu kích hoạt học lại cho học sinh đang nghỉ/bảo lưu mà lớp cũ (hoặc lớp ghi đè theo buổi) đã đầy ca -> tự gỡ class_id
    let detachedFullClassWarning = "";
    let shouldDetachFullClass = false;
    const curClassId = currentStudent.class_id ? String(currentStudent.class_id) : "";
    const curOverrides = extractPerSessionClassOverrides(
      String(currentStudent.schedule_details_json || "[]"),
      curClassId
    );
    const hasAnyClass = Boolean(curClassId) || Object.keys(curOverrides).length > 0;
    if (action_type === "resume" && fromStatus !== "studying" && hasAnyClass) {
      const stSchoolId = String(currentStudent.school_id || "school-default");
      const [clsRes, peersRes] = await Promise.all([
        db.execute({
          sql: "SELECT id, name, max_students FROM classes WHERE COALESCE(NULLIF(school_id, ''), 'school-default') = ?",
          args: [stSchoolId],
        }),
        db.execute({
          sql: "SELECT id, name, class_id, status, sessions_per_week, hours_per_week, registered_days, study_time_detail, schedule_details_json FROM students WHERE COALESCE(NULLIF(school_id, ''), 'school-default') = ? AND status = 'studying'",
          args: [stSchoolId],
        }),
      ]);
      if (clsRes.rows.length > 0) {
        const regDays = String(currentStudent.registered_days || "")
          .split(/[,|;]+/)
          .map((d) => d.trim())
          .filter(Boolean);
        const capCheck = checkClassCapacityForSchedule({
          selectedClassId: curClassId,
          sessionClassOverrides: curOverrides,
          selectedDays: regDays,
          sessionTimeStr: String(currentStudent.study_time_detail || ""),
          classes: clsRes.rows.map((c) => ({
            id: String(c.id),
            name: String(c.name),
            max_students: Number(c.max_students || 10),
          })),
          allStudents: peersRes.rows.map((r) => ({
            id: String(r.id),
            name: String(r.name),
            class_id: String(r.class_id || ""),
            status: String(r.status || "studying"),
            sessions_per_week: Number(r.sessions_per_week ?? 2),
            hours_per_week: Number(r.hours_per_week ?? 3),
            registered_days: String(r.registered_days || ""),
            study_time_detail: String(r.study_time_detail || ""),
            schedule_details_json: String(r.schedule_details_json || "[]"),
          })),
          excludeStudentId: String(student_id),
        });
        if (capCheck.isBlockingOverCapacity) {
          shouldDetachFullClass = true;
          const mainClsName = clsRes.rows.find((c) => String(c.id) === curClassId)?.name || "cũ";
          detachedFullClassWarning = ` (Ca cũ ở lớp ${String(mainClsName)} đã đầy nên hệ thống tạm gỡ gán lớp để bạn xếp ca mới)`;
        }
      }
    }

    const month = effDate.slice(0, 7);
    const nowTimestamp = getVietnamDateTimeStr();

    // 2. Cập nhật bảng students
    await db.execute({
      sql: `UPDATE students 
            SET status = ?, 
                status_date = ?, 
                expected_return_date = ?, 
                status_note = ?,
                class_id = CASE WHEN ? = 1 THEN NULL ELSE class_id END
            WHERE id = ?`,
      args: [
        toStatus,
        effDate,
        action_type === "reserve" ? return_date || null : null,
        reason || "",
        shouldDetachFullClass ? 1 : 0,
        student_id,
      ],
    });

    // 3. Ghi log vào student_status_logs
    const logId = `log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    await db.execute({
      sql: `INSERT INTO student_status_logs 
            (id, student_id, action_type, from_status, to_status, effective_date, return_date, reason, logged_at, month)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        logId,
        student_id,
        action_type,
        fromStatus,
        toStatus,
        effDate,
        return_date || null,
        reason || "",
        nowTimestamp,
        month,
      ],
    });

    let msg = "Cập nhật trạng thái thành công!";
    if (action_type === "reserve")
      msg = `Đã chuyển học sinh ${currentStudent.name} sang trạng thái BẢO LƯU!`;
    else if (action_type === "drop")
      msg = `Đã chuyển học sinh ${currentStudent.name} sang trạng thái NGHỈ HỌC!`;
    else if (action_type === "resume")
      msg = `Học sinh ${currentStudent.name} đã TRỞ LẠI HỌC TIẾP!${detachedFullClassWarning}`;

    return NextResponse.json({
      success: true,
      message: msg,
      data: {
        student_id,
        status: toStatus,
        status_date: effDate,
        expected_return_date: return_date || null,
      },
    });
  } catch (error: unknown) {
    log.error("Student Status Update Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Internal Server Error" },
      { status: 500 }
    );
  }
}
