/**
 * tuition-override.service.ts - Tang nghiep vu & truy cap du lieu cho endpoint tuong ung.
 *
 * Toan bo truy van SQL cua endpoint nam tai day. Cac file route handler
 * chi con lop chuyen tiep mong (nhan Request -> goi handler -> tra Response).
 *
 * Tu dong tach tu route handler trong Giai doan 2.
 */
import { NextResponse } from "next/server";
import { getDb, initDb } from "@/lib/db";
import { assertEntityInAdminScope, requireAdminPermission } from "@/lib/authHelper";
import { createLogger } from "@/lib/logger";

const log = createLogger("api/tuition-override");

// GET /api/tuition-override?student_id=...&month=... Lấy tùy chỉnh học phí theo tháng
export async function handleTuitionOverrideGet(req: Request) {
  try {
    await initDb();
    const authCheck = await requireAdminPermission(req, "tuition.view");
    if (!authCheck.authorized) {
      return authCheck.errorResponse!;
    }
    const { searchParams } = new URL(req.url);
    const studentId = searchParams.get("student_id") || "";
    const month = searchParams.get("month") || "";
    if (!studentId || !month) {
      return NextResponse.json(
        { success: false, message: "Thiếu thông tin học sinh hoặc tháng!" },
        { status: 400 }
      );
    }

    const scopeCheck = await assertEntityInAdminScope("students", studentId, authCheck.admin!);
    if (!scopeCheck.ok) {
      return scopeCheck.errorResponse;
    }

    const db = getDb();
    const [res, paidRes] = await Promise.all([
      db.execute({
        sql: `SELECT id, student_id, month, amount, note, items_json, updated_at
              FROM student_monthly_tuitions
              WHERE student_id = ? AND month = ?
              LIMIT 1`,
        args: [studentId, month],
      }),
      db.execute({
        sql: `SELECT id FROM student_payments
              WHERE student_id = ? AND status = 'paid' AND start_period <= ? AND end_period >= ?
              LIMIT 1`,
        args: [studentId, month, month],
      }),
    ]);
    const row = res.rows[0];
    return NextResponse.json({
      success: true,
      is_paid_month: paidRes.rows.length > 0,
      data: row
        ? {
            id: String(row.id),
            student_id: String(row.student_id),
            month: String(row.month),
            amount: Number(row.amount),
            note: String(row.note || ""),
            items_json: String(row.items_json || "[]"),
          }
        : null,
    });
  } catch (error: unknown) {
    log.error("Monthly Tuition GET Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Internal Server Error" },
      { status: 500 }
    );
  }
}

// POST/PUT to set or delete an override
export async function handleTuitionOverridePost(req: Request) {
  try {
    await initDb();
    const authCheck = await requireAdminPermission(req, "tuition.override");
    if (!authCheck.authorized) {
      return authCheck.errorResponse!;
    }
    const db = getDb();
    const body = await req.json();

    const { student_id, month, amount, note, items_json, action } = body;

    if (!student_id || !month || !/^\d{4}-\d{2}$/.test(String(month))) {
      return NextResponse.json(
        {
          success: false,
          message: "Thiếu thông tin học sinh hoặc định dạng tháng (YYYY-MM) không hợp lệ!",
        },
        { status: 400 }
      );
    }

    const scopeCheck = await assertEntityInAdminScope(
      "students",
      String(student_id),
      authCheck.admin!
    );
    if (!scopeCheck.ok) {
      return scopeCheck.errorResponse;
    }

    // Action to reset/remove override back to standard
    if (action === "reset") {
      await db.execute({
        sql: "DELETE FROM student_monthly_tuitions WHERE student_id = ? AND month = ?",
        args: [student_id, month],
      });

      return NextResponse.json({
        success: true,
        message: `Đã khôi phục học phí về chuẩn cho tháng ${month}`,
      });
    }

    if (
      amount === undefined ||
      amount === null ||
      amount === "" ||
      !Number.isFinite(Number(amount)) ||
      Number(amount) < 0
    ) {
      return NextResponse.json(
        { success: false, message: "Số tiền học phí không hợp lệ!" },
        { status: 400 }
      );
    }

    const id = `override-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const parsedAmount = Math.max(0, Math.round(Number(amount)));
    const itemsJsonStr =
      typeof items_json === "string" ? items_json : JSON.stringify(items_json || []);

    // Upsert into student_monthly_tuitions
    await db.execute({
      sql: `INSERT INTO student_monthly_tuitions (id, student_id, month, amount, note, items_json, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
            ON CONFLICT(student_id, month) DO UPDATE SET
              amount = excluded.amount,
              note = excluded.note,
              items_json = excluded.items_json,
              updated_at = CURRENT_TIMESTAMP`,
      args: [id, student_id, month, parsedAmount, note || "", itemsJsonStr],
    });

    return NextResponse.json({
      success: true,
      message: `Đã cập nhật học phí tùy chỉnh tháng ${month} thành công!`,
    });
  } catch (error: unknown) {
    log.error("Monthly Tuition POST Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Internal Server Error" },
      { status: 500 }
    );
  }
}
