/**
 * status-logs.service.ts - Tang nghiep vu & truy cap du lieu cho endpoint tuong ung.
 *
 * Toan bo truy van SQL cua endpoint nam tai day. Cac file route handler
 * chi con lop chuyen tiep mong (nhan Request -> goi handler -> tra Response).
 *
 * Tu dong tach tu route handler trong Giai doan 2.
 */
import { NextResponse } from "next/server";
import { getDb, initDb } from "@/lib/db";
import {
  assertEntityInAdminScope,
  requireAdminPermission,
  resolveSchoolScopeForAdmin,
} from "@/lib/authHelper";
import { getTodayDateStr } from "@/lib/tuition";
import { createLogger } from "@/lib/logger";

const log = createLogger("api/status-logs");

// GET /api/status-logs - Lấy lịch sử log tổng bảo lưu, nghỉ học và trở lại học
export async function handleStatusLogsGet(req: Request) {
  const auth = await requireAdminPermission(req, "students.view");
  if (!auth.authorized) return auth.errorResponse!;
  let month = "";
  let student_id = "";
  let type = "";
  try {
    const url = new URL(req.url);
    month = url.searchParams.get("month") || "";
    student_id = url.searchParams.get("student_id") || "";
    type = url.searchParams.get("type") || "";
  } catch (err) {
    log.debug("Bỏ qua lỗi không ảnh hưởng luồng chính (route)", { error: err });
  }

  try {
    await initDb();
    const db = getDb();
    const schoolId = await resolveSchoolScopeForAdmin(req, auth.admin!);

    // 0. Lấy lịch sử buổi học & nhận xét của học sinh nếu type === 'lessons'
    if (type === "lessons" && student_id) {
      const scopeCheck = await assertEntityInAdminScope("students", student_id, auth.admin!);
      if (!scopeCheck.ok) return scopeCheck.errorResponse;

      const lessonsRes = await db.execute({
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
        args: [student_id],
      });
      return NextResponse.json({ success: true, data: lessonsRes.rows });
    }

    if (student_id) {
      const scopeCheck = await assertEntityInAdminScope("students", student_id, auth.admin!);
      if (!scopeCheck.ok) return scopeCheck.errorResponse;
    }

    // 1. Tự động đồng bộ: Nếu học sinh có status = 'reserved' hoặc 'dropped' mà chưa có log trong student_status_logs
    const unloggedStudentsRes = await db.execute({
      sql: `
        SELECT s.id, s.name, s.status, s.status_date, s.expected_return_date, s.status_note
        FROM students s
        WHERE s.school_id = ? AND s.status IN ('reserved', 'dropped')
        AND s.id NOT IN (SELECT DISTINCT student_id FROM student_status_logs)
      `,
      args: [schoolId],
    });

    for (const st of unloggedStudentsRes.rows) {
      const actType = st.status === "reserved" ? "reserve" : "drop";
      const effDate = st.status_date ? String(st.status_date) : getTodayDateStr();
      const logMonth = effDate.slice(0, 7);
      const logId = `log-sync-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
      await db.execute({
        sql: `INSERT INTO student_status_logs (id, student_id, action_type, from_status, to_status, effective_date, return_date, reason, logged_at, month)
              VALUES (?, ?, ?, 'studying', ?, ?, ?, ?, datetime('now', 'localtime'), ?)`,
        args: [
          logId,
          st.id,
          actType,
          st.status,
          effDate,
          st.expected_return_date || null,
          st.status_note || "Đồng bộ từ hồ sơ học viên",
          logMonth,
        ],
      });
    }

    // 2. Lấy danh sách log biến động
    let sql = `
      SELECT l.*, s.name as student_name, s.phone as student_phone, s.school_id, s.status as current_status
      FROM student_status_logs l
      JOIN students s ON l.student_id = s.id
      WHERE s.school_id = ?
    `;
    const args: (string | number | null)[] = [schoolId];

    if (student_id) {
      sql += " AND l.student_id = ?";
      args.push(student_id);
    }

    if (month) {
      sql += " AND l.month = ?";
      args.push(month);
    }

    sql += " ORDER BY l.logged_at DESC";

    const res = await db.execute({ sql, args });

    const logs = res.rows.map((row) => ({
      id: String(row.id),
      student_id: String(row.student_id),
      student_name: String(row.student_name || ""),
      student_phone: String(row.student_phone || ""),
      current_status: String(row.current_status || "studying"),
      action_type: String(row.action_type) as "reserve" | "drop" | "resume",
      from_status: String(row.from_status),
      to_status: String(row.to_status),
      effective_date: String(row.effective_date),
      return_date: row.return_date ? String(row.return_date) : undefined,
      reason: String(row.reason || ""),
      logged_at: String(row.logged_at || ""),
      month: String(row.month || ""),
    }));

    // 3. Lấy số lượng và danh sách học sinh hiện đang Bảo lưu & Nghỉ học thời gian thực
    const currentStatusRes = await db.execute({
      sql: `
        SELECT id, name, phone, status, status_date, expected_return_date, status_note
        FROM students
        WHERE school_id = ? AND status IN ('reserved', 'dropped')
        ORDER BY status_date DESC
      `,
      args: [schoolId],
    });

    const activeReserved = currentStatusRes.rows
      .filter((r) => r.status === "reserved")
      .map((r) => ({
        id: String(r.id),
        name: String(r.name),
        phone: String(r.phone),
        status_date: r.status_date ? String(r.status_date) : "",
        expected_return_date: r.expected_return_date ? String(r.expected_return_date) : "",
        status_note: String(r.status_note || ""),
      }));

    const activeDropped = currentStatusRes.rows
      .filter((r) => r.status === "dropped")
      .map((r) => ({
        id: String(r.id),
        name: String(r.name),
        phone: String(r.phone),
        status_date: r.status_date ? String(r.status_date) : "",
        status_note: String(r.status_note || ""),
      }));

    return NextResponse.json({
      success: true,
      data: logs,
      summary: {
        active_reserved_count: activeReserved.length,
        active_dropped_count: activeDropped.length,
        active_reserved: activeReserved,
        active_dropped: activeDropped,
      },
    });
  } catch (error: unknown) {
    log.error("Status Logs Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Internal Server Error" },
      { status: 500 }
    );
  }
}
