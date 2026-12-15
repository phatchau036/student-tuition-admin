/**
 * students-bulk-action.service.ts - Tang nghiep vu & truy cap du lieu cho endpoint tuong ung.
 *
 * Toan bo truy van SQL cua endpoint nam tai day. Cac file route handler
 * chi con lop chuyen tiep mong (nhan Request -> goi handler -> tra Response).
 *
 * Tu dong tach tu route handler trong Giai doan 2.
 */
import { NextResponse } from "next/server";
import { getDb, initDb } from "@/lib/db";
import { assertEntityInAdminScope, getAdminFromRequest } from "@/lib/authHelper";
import { getTodayDateStr } from "@/lib/tuition";
import { StudentStatus } from "@/lib/types";
import { createLogger } from "@/lib/logger";

const log = createLogger("api/students/bulk-action");

// POST /api/students/bulk-action - Thao tác hàng loạt trên nhiều học sinh (Xóa, Bảo lưu, Nghỉ học, Học tiếp)
export async function handleStudentsBulkActionPost(req: Request) {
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

    const db = getDb();
    const body = await req.json();

    const {
      action, // 'delete' | 'reserve' | 'drop' | 'resume'
      student_ids, // string[]
      effective_date, // YYYY-MM-DD
      return_date, // YYYY-MM-DD (dành cho bảo lưu)
      reason, // Lý do
    } = body;

    if (!Array.isArray(student_ids) || student_ids.length === 0) {
      return NextResponse.json(
        { success: false, message: "Vui lòng chọn ít nhất 1 học sinh để thực hiện!" },
        { status: 400 }
      );
    }

    // Kiểm tra quyền theo từng loại thao tác
    const isOwnerOrWildcard = admin.is_owner === 1 || admin.permissions.includes("*");
    const requiredPerm = action === "delete" ? "students.delete" : "students.status";
    const canRun = isOwnerOrWildcard || admin.permissions.includes(requiredPerm);
    if (!canRun) {
      return NextResponse.json(
        {
          success: false,
          message: `Tài khoản không có quyền thực hiện thao tác hàng loạt (${requiredPerm})!`,
        },
        { status: 403 }
      );
    }

    // Xác minh toàn bộ student_ids đều thuộc phạm vi tổ chức của admin trước khi thực hiện
    for (const id of student_ids) {
      const scopeCheck = await assertEntityInAdminScope("students", String(id), admin);
      if (!scopeCheck.ok) return scopeCheck.errorResponse;
    }

    const count = student_ids.length;

    // 1. THAO TÁC XÓA HÀNG LOẠT
    if (action === "delete") {
      for (const id of student_ids) {
        await db.execute({
          sql: "DELETE FROM student_monthly_tuitions WHERE student_id = ?",
          args: [id],
        });
        await db.execute({ sql: "DELETE FROM makeup_classes WHERE student_id = ?", args: [id] });
        await db.execute({ sql: "DELETE FROM student_payments WHERE student_id = ?", args: [id] });
        await db.execute({
          sql: "DELETE FROM student_status_logs WHERE student_id = ?",
          args: [id],
        });
        await db.execute({ sql: "DELETE FROM lessons WHERE student_id = ?", args: [id] });
        await db.execute({ sql: "DELETE FROM hour_ledger WHERE student_id = ?", args: [id] });
        await db.execute({ sql: "DELETE FROM billing_cycles WHERE student_id = ?", args: [id] });
        await db.execute({ sql: "DELETE FROM student_plans WHERE student_id = ?", args: [id] });
        await db.execute({ sql: "DELETE FROM tuition_reminders WHERE student_id = ?", args: [id] });
        await db.execute({ sql: "DELETE FROM students WHERE id = ?", args: [id] });
      }

      return NextResponse.json({
        success: true,
        message: `Đã xóa thành công ${count} học sinh khỏi hệ thống!`,
        count,
      });
    }

    // 2. THAO TÁC ĐỔI TRẠNG THÁI HÀNG LOẠT (Bảo lưu / Nghỉ học / Học tiếp)
    if (action === "reserve" || action === "drop" || action === "resume") {
      let toStatus: StudentStatus = "studying";
      if (action === "reserve") toStatus = "reserved";
      else if (action === "drop") toStatus = "dropped";
      else if (action === "resume") toStatus = "studying";

      const effDate = effective_date || getTodayDateStr();
      const retDate = action === "reserve" ? return_date || null : null;
      if (action === "reserve" && retDate && String(retDate) < String(effDate)) {
        return NextResponse.json(
          {
            success: false,
            message: "Ngày dự kiến học lại không được nhỏ hơn ngày bắt đầu bảo lưu!",
          },
          { status: 400 }
        );
      }
      const month = effDate.slice(0, 7);
      const nowTimestamp = new Intl.DateTimeFormat("sv-SE", {
        timeZone: "Asia/Ho_Chi_Minh",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      })
        .format(new Date())
        .replace("T", " ")
        .slice(0, 19);

      for (const id of student_ids) {
        const stRes = await db.execute({
          sql: "SELECT status FROM students WHERE id = ?",
          args: [id],
        });
        const fromStatus =
          stRes.rows.length > 0
            ? (String(stRes.rows[0].status || "studying") as StudentStatus)
            : "studying";

        await db.execute({
          sql: `UPDATE students 
                SET status = ?, 
                    status_date = ?, 
                    expected_return_date = ?, 
                    status_note = ?
                WHERE id = ?`,
          args: [toStatus, effDate, retDate, reason || "", id],
        });

        const logId = `log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
        await db.execute({
          sql: `INSERT INTO student_status_logs 
                (id, student_id, action_type, from_status, to_status, effective_date, return_date, reason, logged_at, month)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [
            logId,
            id,
            action,
            fromStatus,
            toStatus,
            effDate,
            retDate,
            reason || "",
            nowTimestamp,
            month,
          ],
        });
      }

      let label = "học tiếp";
      if (action === "reserve") label = "bảo lưu";
      else if (action === "drop") label = "nghỉ học";

      return NextResponse.json({
        success: true,
        message: `Đã chuyển ${count} học sinh sang trạng thái ${label.toUpperCase()} thành công!`,
        count,
        to_status: toStatus,
      });
    }

    return NextResponse.json(
      { success: false, message: "Hành động không hợp lệ!" },
      { status: 400 }
    );
  } catch (error: unknown) {
    log.error("Bulk Action API Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Internal Server Error" },
      { status: 500 }
    );
  }
}
