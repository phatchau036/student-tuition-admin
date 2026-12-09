/**
 * reconciliation-summary.service.ts - Tang nghiep vu & truy cap du lieu cho endpoint tuong ung.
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
  computeEndMonth,
  countCoveredMonths,
  getNextMonthStr,
  getPackageCycleMonths,
} from "@/lib/tuition";
import { revokePaidMonth } from "@/server/services/payments.service";
import { grantHoursForPeriodUtil } from "@/lib/wallet";
import { getVietnamNowParts } from "@/lib/sepayWebhookParser";
import { requireAdminPermission, resolveSchoolScopeForAdmin } from "@/lib/authHelper";
import { getSchoolSettings } from "@/server/settings/schoolSettings";
import { createLogger } from "@/lib/logger";

const log = createLogger("api/reconciliation/summary");

export async function handleReconciliationSummaryGet(req: Request) {
  try {
    await initDb();
    const authCheck = await requireAdminPermission(req, "revenue.reports");
    if (!authCheck.authorized) {
      return authCheck.errorResponse!;
    }

    const url = new URL(req.url);
    const month = url.searchParams.get("month") || getVietnamNowParts().currentMonth;

    const db = getDb();
    const schoolId = await resolveSchoolScopeForAdmin(
      req,
      authCheck.admin!,
      url.searchParams.get("school_id")
    );

    // 1. Get Base Tuition theo cơ sở (Nếu <= 0 thì tự động lấy từ gói tháng 1m hoặc 1.000.000đ)
    const schoolSettings = await getSchoolSettings(schoolId);
    let baseTuition = schoolSettings.base_tuition;
    if (baseTuition <= 0) {
      const defaultPkgRes = await db.execute({
        sql: `SELECT amount FROM tuition_packages
              WHERE cycle_unit = 'month' AND cycle_value = 1
                AND (school_id = ? OR (? = 'school-default' AND (school_id IS NULL OR school_id = '' OR school_id = 'school-default')))
              LIMIT 1`,
        args: [schoolId, schoolId],
      });
      baseTuition = defaultPkgRes.rows.length > 0 ? Number(defaultPkgRes.rows[0].amount) : 1000000;
    }

    // 2. Get All Students for this school
    const studentsRes = await db.execute({
      sql: `
        SELECT 
          s.*,
          l.level_name,
          l.surcharge_amount as level_surcharge,
          l.surcharge_type as level_surcharge_type,
          pkg.name as package_name,
          pkg.amount as package_amount,
          pkg.cycle_unit as package_cycle_unit,
          pkg.cycle_value as package_cycle_value
        FROM students s
        LEFT JOIN level_surcharges l ON s.level_id = l.id
        LEFT JOIN tuition_packages pkg ON s.tuition_package_id = pkg.id
        WHERE s.school_id = ?
      `,
      args: [schoolId],
    });

    // 3. Get Overrides for this month (scoped to current school)
    const overridesRes = await db.execute({
      sql: `SELECT o.* FROM student_monthly_tuitions o
            JOIN students s ON o.student_id = s.id
            WHERE o.month = ? AND s.school_id = ?`,
      args: [month, schoolId],
    });
    const overridesMap: Record<string, number> = {};
    for (const row of overridesRes.rows) {
      overridesMap[String(row.student_id)] = Number(row.amount);
    }

    // 4. Get Payments covering this month (scoped to current school)
    const paymentsRes = await db.execute({
      sql: `SELECT p.* FROM student_payments p
            JOIN students s ON p.student_id = s.id
            WHERE ? >= p.start_period AND ? <= p.end_period AND p.status = 'paid' AND s.school_id = ?`,
      args: [month, month, schoolId],
    });
    const paidStudentIds = new Set<string>();
    const paidRecordsMap: Record<string, Record<string, unknown>> = {};
    for (const row of paymentsRes.rows) {
      paidStudentIds.add(String(row.student_id));
      paidRecordsMap[String(row.student_id)] = row as unknown as Record<string, unknown>;
    }

    // 5. Calculate statistics
    let totalExpectedRevenue = 0;
    let totalActualRevenue = 0;
    let totalUnpaidRevenue = 0;
    let paidCount = 0;
    let unpaidCount = 0;
    let studyingCount = 0;
    let reservedCount = 0;
    let droppedCount = 0;

    const detailedStudents = [];

    for (const row of studentsRes.rows) {
      const studentId = String(row.id);
      const status = String(row.status || "studying");

      if (status === "studying") studyingCount++;
      else if (status === "reserved") reservedCount++;
      else if (status === "dropped") droppedCount++;

      // Tiền học phí phải đóng của tháng (tính theo gói hoặc học phí chuẩn, kèm chiết khấu nếu có)
      const pkgAmount = Number(row.package_amount || 0);
      const breakdown = calculateStudentTuition({
        packageAmount: row.tuition_package_id && pkgAmount > 0 ? pkgAmount : null,
        packageName: row.package_name ? String(row.package_name) : null,
        baseTuition,
        levelSurcharge: Number(row.level_surcharge || 0),
        levelSurchargeType: (row.level_surcharge_type as "fixed" | "percent") || "fixed",
        levelName: row.level_name ? String(row.level_name) : null,
        isDiscountEnabled: Number(row.is_discount_enabled || 0),
        discountPercent: Number(row.discount_percent || 0),
      });
      const stdTuition = breakdown.finalTuition;
      const pkgCycleMonths =
        row.tuition_package_id && pkgAmount > 0
          ? getPackageCycleMonths(
              row.package_cycle_unit ? String(row.package_cycle_unit) : "month",
              Number(row.package_cycle_value || 1)
            )
          : 1;
      const monthlyStdTuition = Math.round(stdTuition / pkgCycleMonths);
      const studentFee =
        overridesMap[studentId] !== undefined ? overridesMap[studentId] : monthlyStdTuition;

      // Học sinh nghỉ học hoặc bảo lưu có thể không tính dự thu nếu muốn, nhưng ở đây tính cho các học sinh đang học
      if (status === "studying") {
        totalExpectedRevenue += studentFee;
      }

      const isPaid = paidStudentIds.has(studentId);
      if (isPaid) {
        paidCount++;
        const payRecord = paidRecordsMap[studentId];
        const coveredMonths =
          payRecord && payRecord.start_period && payRecord.end_period
            ? Math.max(
                1,
                countCoveredMonths(String(payRecord.start_period), String(payRecord.end_period))
              )
            : 1;
        const actualPaid =
          payRecord && payRecord.amount !== undefined && payRecord.amount !== null
            ? Math.round(Number(payRecord.amount) / coveredMonths)
            : studentFee;
        totalActualRevenue += actualPaid;
      } else {
        if (status === "studying") {
          unpaidCount++;
          totalUnpaidRevenue += studentFee;
        }
      }

      detailedStudents.push({
        id: studentId,
        student_code: row.student_code || `HS${studentId.slice(-4).toUpperCase()}`,
        name: String(row.name),
        phone: String(row.phone),
        status,
        package_name: row.package_name || "Gói Tháng",
        fee: studentFee,
        is_paid: isPaid,
        payment_info: paidRecordsMap[studentId] || null,
      });
    }

    // 6. Get SePay Transactions in this month (giao dịch đã khớp neo theo matched_period để không cộng đúp sang tháng khác)
    const sepayTxRes = await db.execute({
      sql: `SELECT tx.* FROM sepay_transactions tx
            LEFT JOIN students s ON tx.student_id = s.id
            WHERE (
              (tx.status = 'matched' AND tx.matched_period = ?)
              OR (tx.status != 'matched' AND (tx.matched_period = ? OR tx.transaction_date LIKE ?))
            )
              AND COALESCE(NULLIF(s.school_id, ''), NULLIF(tx.school_id, ''), 'school-default') = ?
            ORDER BY tx.transaction_date DESC, tx.created_at DESC`,
      args: [month, month, `${month}%`, schoolId],
    });

    let sepayMatchedCount = 0;
    let sepayMatchedRevenue = 0;
    let sepayUnmatchedCount = 0;
    for (const tx of sepayTxRes.rows) {
      if (tx.status === "matched") {
        sepayMatchedCount++;
        sepayMatchedRevenue += Number(tx.transfer_amount || 0);
      } else if (tx.status === "unmatched") {
        sepayUnmatchedCount++;
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        summary: {
          month,
          total_students: studentsRes.rows.length,
          studying_students: studyingCount,
          reserved_students: reservedCount,
          dropped_students: droppedCount,
          paid_count: paidCount,
          unpaid_count: unpaidCount,
          total_expected_revenue: totalExpectedRevenue,
          total_actual_revenue: totalActualRevenue,
          total_unpaid_revenue: totalUnpaidRevenue,
          sepay_matched_count: sepayMatchedCount,
          sepay_matched_revenue: sepayMatchedRevenue,
          sepay_unmatched_count: sepayUnmatchedCount,
        },
        students: detailedStudents,
        sepay_transactions: sepayTxRes.rows,
      },
    });
  } catch (error: unknown) {
    if ((error as { digest?: string })?.digest === "NEXT_PRERENDER_INTERRUPTED") {
      throw error;
    }
    log.error("Reconciliation Summary API Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Internal Server Error" },
      { status: 500 }
    );
  }
}

export async function handleReconciliationSummaryPost(req: Request) {
  try {
    await initDb();
    const authCheck = await requireAdminPermission(req, "tuition.audit");
    if (!authCheck.authorized) {
      return authCheck.errorResponse!;
    }

    const db = getDb();
    const body = (await req.json()) as Record<string, unknown>;
    const schoolId = await resolveSchoolScopeForAdmin(
      req,
      authCheck.admin!,
      body.school_id ? String(body.school_id) : null
    );
    const action = String(body.action || "").trim();
    const txId = String(body.transaction_id || "").trim();

    if (!txId) {
      return NextResponse.json(
        { success: false, message: "Thiếu mã giao dịch SePay!" },
        { status: 400 }
      );
    }

    const txRes = await db.execute({
      sql: `SELECT tx.*, s.school_id AS linked_student_school_id
            FROM sepay_transactions tx
            LEFT JOIN students s ON tx.student_id = s.id
            WHERE tx.id = ? LIMIT 1`,
      args: [txId],
    });
    if (txRes.rows.length === 0) {
      return NextResponse.json(
        { success: false, message: "Không tìm thấy giao dịch SePay!" },
        { status: 404 }
      );
    }

    const tx = txRes.rows[0];
    const txScopeSchoolId =
      String(tx.linked_student_school_id || tx.school_id || "").trim() || "school-default";
    if (txScopeSchoolId !== schoolId) {
      return NextResponse.json(
        { success: false, message: "Giao dịch không thuộc phạm vi cơ sở hiện tại!" },
        { status: 403 }
      );
    }

    if (action === "ignore_transaction") {
      if (tx.status === "matched") {
        return NextResponse.json(
          { success: false, message: "Không thể bỏ qua giao dịch đã đối soát!" },
          { status: 409 }
        );
      }
      const note = String(body.note || "").trim() || "Admin đánh dấu bỏ qua";
      await db.execute({
        sql: "UPDATE sepay_transactions SET status = 'ignored', match_note = ? WHERE id = ?",
        args: [note, txId],
      });
      return NextResponse.json({
        success: true,
        message: "Đã đánh dấu bỏ qua giao dịch SePay.",
      });
    }

    if (action === "reopen_transaction") {
      if (tx.status === "matched") {
        return NextResponse.json(
          { success: false, message: "Giao dịch đã được đối soát!" },
          { status: 409 }
        );
      }
      await db.execute({
        sql: "UPDATE sepay_transactions SET status = 'unmatched', match_note = ? WHERE id = ?",
        args: ["Admin mở lại để chờ đối soát", txId],
      });
      return NextResponse.json({
        success: true,
        message: "Đã đưa giao dịch về trạng thái Chờ đối soát.",
      });
    }

    if (action === "assign_transaction") {
      if (tx.status === "matched") {
        return NextResponse.json(
          { success: false, message: "Giao dịch này đã được đối soát trước đó!" },
          { status: 409 }
        );
      }
      const studentId = String(body.student_id || "").trim();
      const targetMonth = String(body.month || "").trim();
      const forceOverwrite = Boolean(body.force_overwrite);

      if (!studentId || !/^\d{4}-\d{2}$/.test(targetMonth)) {
        return NextResponse.json(
          { success: false, message: "Vui lòng chọn học sinh và kỳ đóng hợp lệ (YYYY-MM)!" },
          { status: 400 }
        );
      }

      const stRes = await db.execute({
        sql: `SELECT s.*, p.name AS package_name, p.cycle_unit, p.cycle_value
              FROM students s
              LEFT JOIN tuition_packages p ON s.tuition_package_id = p.id
              WHERE s.id = ? LIMIT 1`,
        args: [studentId],
      });
      if (stRes.rows.length === 0) {
        return NextResponse.json(
          { success: false, message: "Không tìm thấy học sinh được chọn!" },
          { status: 404 }
        );
      }
      const st = stRes.rows[0];
      const studentSchoolId = String(st.school_id || "school-default").trim() || "school-default";
      if (studentSchoolId !== schoolId) {
        return NextResponse.json(
          { success: false, message: "Học sinh không thuộc cơ sở hiện tại!" },
          { status: 403 }
        );
      }

      let cycleMonths = 1;
      if (st.cycle_unit === "week") {
        cycleMonths = Math.max(1, Math.round(Number(st.cycle_value || 4) / 4));
      } else if (st.cycle_value) {
        cycleMonths = Math.max(1, Number(st.cycle_value));
      }
      const endPeriod = computeEndMonth(targetMonth, cycleMonths);

      const existingPaidRes = await db.execute({
        sql: `SELECT id, start_period, end_period FROM student_payments
              WHERE student_id = ? AND status = 'paid' AND start_period <= ? AND end_period >= ?
              LIMIT 1`,
        args: [studentId, endPeriod, targetMonth],
      });
      if (existingPaidRes.rows.length > 0 && !forceOverwrite) {
        const ex = existingPaidRes.rows[0];
        return NextResponse.json(
          {
            success: false,
            code: "already_paid",
            message: `Học sinh ${String(st.name)} đã đóng kỳ ${String(ex.start_period)}..${String(ex.end_period)}. Chọn tháng khác hoặc xác nhận ghi đè.`,
          },
          { status: 409 }
        );
      }

      if (forceOverwrite && existingPaidRes.rows.length > 0) {
        // Co ngắn chu kỳ và thu hồi Ví giờ cho đúng các tháng bị ghi đè, không xóa mất các tháng khác trong gói nhiều tháng
        let revCursor = targetMonth;
        let revSafety = 0;
        while (revSafety < 24 && revCursor <= endPeriod) {
          await revokePaidMonth(studentId, revCursor, "sepay_manual_overwrite");
          if (revCursor === endPeriod) break;
          revCursor = getNextMonthStr(revCursor);
          revSafety++;
        }
      }

      const rawTxDate = String(tx.transaction_date || "").trim();
      const paidDate = /^\d{4}-\d{2}-\d{2}/.test(rawTxDate)
        ? rawTxDate.slice(0, 10)
        : getVietnamNowParts().todayIso;
      const receiptRef = String(tx.reference_code || tx.code || txId).trim();
      const receiptNumber = receiptRef.toUpperCase().startsWith("SEPAY-")
        ? receiptRef
        : `SEPAY-${receiptRef}`;
      const paymentId = `pay-sepay-manual-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const transferAmount = Number(tx.transfer_amount || 0);
      const gateway = String(tx.gateway || "Ngân hàng");
      const packageName = st.package_name ? String(st.package_name) : "Gói chuẩn cơ sở";

      await db.execute({
        sql: `INSERT INTO student_payments (
                id, student_id, package_id, package_name, amount, paid_date, start_period, end_period, status, note, receipt_number
              )
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'paid', ?, ?)`,
        args: [
          paymentId,
          studentId,
          st.tuition_package_id ? String(st.tuition_package_id) : null,
          packageName,
          transferAmount,
          paidDate,
          targetMonth,
          endPeriod,
          `Đối soát thủ công giao dịch SePay (${gateway} - Mã GD: ${receiptRef})`,
          receiptNumber,
        ],
      });

      const matchNote = `Admin gán thủ công cho ${String(st.name)} (kỳ ${targetMonth}${endPeriod !== targetMonth ? `..${endPeriod}` : ""})`;
      await db.execute({
        sql: `UPDATE sepay_transactions
              SET school_id = ?, student_id = ?, student_name = ?, matched_period = ?, status = 'matched', match_note = ?
              WHERE id = ?`,
        args: [schoolId, studentId, String(st.name), targetMonth, matchNote, txId],
      });

      await grantHoursForPeriodUtil(studentId, targetMonth, endPeriod);

      return NextResponse.json({
        success: true,
        message: `Đã gán giao dịch & gạch nợ thành công cho ${String(st.name)} (${targetMonth}${endPeriod !== targetMonth ? `..${endPeriod}` : ""})!`,
      });
    }

    return NextResponse.json(
      { success: false, message: "Hành động đối soát không hợp lệ!" },
      { status: 400 }
    );
  } catch (error: unknown) {
    log.error("Reconciliation Summary POST Error:", { error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Internal Server Error" },
      { status: 500 }
    );
  }
}
