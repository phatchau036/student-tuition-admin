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
import { createLogger } from "@/lib/logger";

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
      sql: "SELECT id, name, status FROM students WHERE id = ?",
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
    const month = effDate.slice(0, 7);
    const nowTimestamp = new Date().toISOString().replace("T", " ").slice(0, 19);

    // 2. Cập nhật bảng students
    await db.execute({
      sql: `UPDATE students 
            SET status = ?, 
                status_date = ?, 
                expected_return_date = ?, 
                status_note = ?
            WHERE id = ?`,
      args: [
        toStatus,
        effDate,
        action_type === "reserve" ? return_date || null : null,
        reason || "",
        student_id,
      ],
    });

    // 3. Ghi log vào student_status_logs
    const logId = `log-${Date.now()}`;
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
    else if (action_type === "resume") msg = `Học sinh ${currentStudent.name} đã TRỞ LẠI HỌC TIẾP!`;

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
