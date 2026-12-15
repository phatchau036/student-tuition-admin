/**
 * sepay-webhook.service.ts - Tầng nghiệp vụ xử lý Webhook SePay Platform.
 *
 * Bao gồm:
 *  - Xác thực Fail-Closed bằng SePay API Key (timingSafeEqual) & đối chiếu số tài khoản cơ sở
 *  - Hỗ trợ kiểm thử an toàn (`x-sepay-dry-run: 1`) không ghi dữ liệu rác
 *  - Chống trùng lặp idempotent khi SePay retry cùng mã giao dịch `id`
 *  - Bóc tách kỳ đóng chuẩn giờ Việt Nam (không bắt nhầm mã FT12...), khớp HS & kiểm tra số tiền
 */
import crypto from "crypto";
import { NextResponse } from "next/server";
import { getDb, initDb } from "@/lib/db";
import { calculateStudentTuition, computeEndMonth } from "@/lib/tuition";
import { notifyAdminViaZaloBot } from "@/lib/zaloBot";
import { createLogger } from "@/lib/logger";
import {
  evaluateSepayPaymentAmount,
  extractSepayAuthToken,
  isAccountMatchingSchool,
  matchStudentFromSepayContent,
  parseSepayTransactionPeriod,
  type SepayStudentCandidate,
} from "@/lib/sepayWebhookParser";
import {
  collectOverdueUnpaidMonths,
  insertSepayTransactionRow,
  recordMatchedSepayPayment,
  resolveSchoolBaseTuition,
  type SepayTxBaseParams,
} from "./sepay-webhook-db";

const log = createLogger("api/sepay/webhook");

interface SchoolWebhookConfig {
  id: string;
  name: string;
  sepayApiKey: string;
  sepayAccountNumber: string;
  sepayPrefix: string;
  reconciliationMode: "manual" | "auto";
  baseTuition: number;
}

async function respondUnmatched(params: {
  base: SepayTxBaseParams;
  studentId: string | null;
  studentName: string | null;
  matchedPeriod: string;
  matchNote: string;
  reason?: string;
  mode?: string;
  zaloAlert?: string;
}) {
  await insertSepayTransactionRow(params.base, {
    studentId: params.studentId,
    studentName: params.studentName,
    matchedPeriod: params.matchedPeriod,
    status: "unmatched",
    matchNote: params.matchNote,
  });

  if (params.zaloAlert) {
    notifyAdminViaZaloBot(params.zaloAlert, "payment", params.base.schoolId).catch(() => {});
  }

  return NextResponse.json({
    success: true,
    status: "unmatched",
    ...(params.mode ? { mode: params.mode } : {}),
    ...(params.reason ? { reason: params.reason } : {}),
    tx_id: params.base.id,
    message: params.matchNote,
  });
}

/** Xử lý POST Webhook từ SePay Platform. */
export async function handleSepayWebhookPost(req: Request) {
  try {
    await initDb();
    const db = getDb();
    const isDryRun = req.headers.get("x-sepay-dry-run") === "1";

    // 1. Xác thực API Key Fail-Closed theo từng cơ sở
    const rawToken = extractSepayAuthToken(
      req.headers.get("authorization") || req.headers.get("Authorization")
    );

    const schoolKeysRes = await db.execute(
      `SELECT id, name, sepay_api_key, sepay_account_number, sepay_prefix, reconciliation_mode, base_tuition
       FROM schools
       WHERE sepay_api_key IS NOT NULL AND TRIM(sepay_api_key) <> ''`
    );

    const configuredSchools: SchoolWebhookConfig[] = schoolKeysRes.rows.map((r) => ({
      id: String(r.id),
      name: String(r.name || ""),
      sepayApiKey: String(r.sepay_api_key || "").trim(),
      sepayAccountNumber: String(r.sepay_account_number || "").trim(),
      sepayPrefix:
        String(r.sepay_prefix || "HP")
          .trim()
          .toUpperCase() || "HP",
      reconciliationMode: r.reconciliation_mode === "auto" ? "auto" : "manual",
      baseTuition: Number(r.base_tuition) || 0,
    }));

    if (configuredSchools.length === 0) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Chưa cấu hình SePay API Key cho cơ sở nào (Fail-Closed). Vui lòng thiết lập API Key trong Cài đặt > Thanh toán & SePay.",
        },
        { status: 401 }
      );
    }

    const matchedKeySchools: SchoolWebhookConfig[] = [];
    if (rawToken) {
      const providedDigest = crypto.createHash("sha256").update(rawToken).digest();
      for (const sc of configuredSchools) {
        const expectedDigest = crypto.createHash("sha256").update(sc.sepayApiKey).digest();
        if (crypto.timingSafeEqual(providedDigest, expectedDigest)) {
          matchedKeySchools.push(sc);
        }
      }
    }

    if (matchedKeySchools.length === 0) {
      return NextResponse.json(
        { success: false, message: "Xác thực API Key SePay không hợp lệ!" },
        { status: 401 }
      );
    }

    // 2. Parse payload JSON an toàn
    let body: Record<string, unknown>;
    try {
      const parsed = await req.json();
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return NextResponse.json(
          { success: false, message: "Payload Webhook SePay không hợp lệ!" },
          { status: 400 }
        );
      }
      body = parsed as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { success: false, message: "Nội dung JSON Webhook SePay không hợp lệ!" },
        { status: 400 }
      );
    }

    const sepayTxId = body.id;
    const gateway = String(body.gateway || "Ngân hàng").trim() || "Ngân hàng";
    const accountNumber = String(body.accountNumber || "").trim();
    const subAccount = String(body.subAccount || "").trim();
    const code = String(body.code || "").trim();
    const cleanContent = String(body.content || "").trim();
    const description = String(body.description || "").trim();
    const transferType = String(body.transferType || "in")
      .trim()
      .toLowerCase();
    const transferAmount = Math.round(Number(body.transferAmount) || 0);
    const referenceCode = String(body.referenceCode || "").trim();
    const rawTxDate = String(body.transactionDate || "").trim();

    // 3. Đối chiếu số tài khoản nhận tiền để cô lập đúng cơ sở
    const accountMatchedSchools = matchedKeySchools.filter((sc) =>
      isAccountMatchingSchool(accountNumber, subAccount, sc.sepayAccountNumber)
    );

    if (accountMatchedSchools.length === 0) {
      const expectedAcc = matchedKeySchools[0]?.sepayAccountNumber || "";
      return NextResponse.json({
        success: true,
        ignored: !isDryRun,
        dry_run: isDryRun || undefined,
        matched: false,
        message: isDryRun
          ? `Xác thực API Key hợp lệ nhưng số tài khoản giao dịch (${accountNumber || "trống"}) không khớp STK đã cấu hình (${expectedAcc}).`
          : "Bỏ qua giao dịch do số tài khoản nhận tiền không khớp cấu hình cơ sở.",
      });
    }

    if (accountMatchedSchools.length > 1) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Có nhiều cơ sở dùng chung SePay API Key và không thể phân tách bằng số tài khoản.",
        },
        { status: 400 }
      );
    }

    const targetSchool = accountMatchedSchools[0];

    if (transferType !== "in" || transferAmount <= 0) {
      return NextResponse.json({
        success: true,
        ignored: true,
        message: "Bỏ qua giao dịch không phải tiền vào (transferType != in hoặc số tiền <= 0).",
      });
    }

    const hasExplicitId =
      sepayTxId !== undefined && sepayTxId !== null && String(sepayTxId).trim() !== "";
    const txIdStr = hasExplicitId
      ? String(sepayTxId).trim()
      : referenceCode
        ? `sepay-ref-${referenceCode}`
        : `sepay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    // 4. Chống xử lý trùng lặp (Idempotency) khi SePay retry cùng ID giao dịch
    if (!isDryRun) {
      const existingTxRes = await db.execute({
        sql: "SELECT id, status FROM sepay_transactions WHERE id = ? LIMIT 1",
        args: [txIdStr],
      });
      if (existingTxRes.rows.length > 0) {
        const ex = existingTxRes.rows[0];
        return NextResponse.json({
          success: true,
          duplicate: true,
          tx_id: txIdStr,
          status: String(ex.status || "unmatched"),
          message: `Giao dịch SePay #${txIdStr} đã được ghi nhận trước đó (${String(ex.status || "unmatched")}).`,
        });
      }
    }

    // 5. Phân tích kỳ, tải học sinh trong cơ sở & khớp nội dung CK
    const parsedPeriod = parseSepayTransactionPeriod({
      content: cleanContent,
      transactionDate: rawTxDate,
    });
    const baseTx: SepayTxBaseParams = {
      id: txIdStr,
      schoolId: targetSchool.id,
      gateway,
      transactionDate: rawTxDate || `${parsedPeriod.paidDate} 00:00:00`,
      accountNumber,
      subAccount,
      code,
      content: cleanContent,
      transferType,
      transferAmount,
      referenceCode,
      rawPayload: JSON.stringify(body),
    };

    const studentsRes = await db.execute({
      sql: `
        SELECT s.*,
               p.name as package_name, p.amount as package_amount, p.cycle_unit, p.cycle_value,
               l.level_name, l.surcharge_amount as level_surcharge, l.surcharge_type as level_surcharge_type
        FROM students s
        LEFT JOIN tuition_packages p ON s.tuition_package_id = p.id
        LEFT JOIN level_surcharges l ON s.level_id = l.id
        WHERE s.school_id = ? OR (? = 'school-default' AND (s.school_id IS NULL OR s.school_id = '' OR s.school_id = 'school-default'))
      `,
      args: [targetSchool.id, targetSchool.id],
    });

    const candidates: SepayStudentCandidate[] = studentsRes.rows.map((r) => ({
      id: String(r.id),
      student_code: r.student_code ? String(r.student_code) : null,
      name: String(r.name || ""),
      phone: r.phone ? String(r.phone) : null,
      status: r.status ? String(r.status) : "studying",
    }));

    const matchRes = matchStudentFromSepayContent({
      content: cleanContent,
      code,
      description,
      prefix: targetSchool.sepayPrefix,
      students: candidates,
    });

    // Dry-Run (từ nút Thử nghiệm Webhook ở Settings): kiểm tra toàn luồng, KHÔNG ghi DB/Zalo
    if (isDryRun) {
      const modeLabel = targetSchool.reconciliationMode === "auto" ? "Tự động" : "Thủ công";
      const matchDesc =
        matchRes.kind === "matched"
          ? `Khớp mẫu HS ${matchRes.student.name} (${matchRes.student.student_code || matchRes.matchedBy})`
          : "Không cần khớp HS thật (giao dịch kiểm thử)";
      return NextResponse.json({
        success: true,
        dry_run: true,
        tx_id: txIdStr,
        message: `Kết nối Webhook & xác thực API Key hợp lệ cho cơ sở "${targetSchool.name}" (Chế độ: ${modeLabel}, Kỳ: ${parsedPeriod.period}). ${matchDesc}. Không tạo dữ liệu ảo vào sổ cái.`,
        diagnostics: {
          school_id: targetSchool.id,
          school_name: targetSchool.name,
          reconciliation_mode: targetSchool.reconciliationMode,
          parsed_period: parsedPeriod.period,
          explicit_period: parsedPeriod.explicit,
          match_kind: matchRes.kind,
        },
      });
    }

    // 6. Tôn trọng chế độ đối soát Thủ công
    if (targetSchool.reconciliationMode !== "auto") {
      const suggested = matchRes.kind === "matched" ? matchRes.student : null;
      return respondUnmatched({
        base: baseTx,
        studentId: suggested ? suggested.id : null,
        studentName: suggested ? suggested.name : null,
        matchedPeriod: parsedPeriod.period,
        mode: "manual",
        matchNote: suggested
          ? `Chế độ Thủ công — gợi ý HS ${suggested.name} (${suggested.student_code || "—"}), chờ Admin xác nhận.`
          : "Chế độ Thủ công — chờ Admin gán học sinh và xác nhận đối soát.",
      });
    }

    // 7. Chưa khớp hoặc trùng anh chị em cùng SĐT -> lưu unmatched + báo Admin
    if (matchRes.kind !== "matched") {
      return respondUnmatched({
        base: baseTx,
        studentId: null,
        studentName: null,
        matchedPeriod: parsedPeriod.period,
        matchNote: matchRes.reason,
        zaloAlert: `⚠️ [SEPAY CHƯA KHỚP] Nhận ${transferAmount.toLocaleString("vi-VN")}đ qua ${gateway} nhưng chưa gạch nợ tự động:\n• Nội dung CK: ${cleanContent || "—"}\n• Lý do: ${matchRes.reason}\n👉 Vào Báo cáo tháng > Giao dịch SePay để gán thủ công.`,
      });
    }

    const stRow = studentsRes.rows.find((r) => String(r.id) === matchRes.student.id)!;
    const matchedStudentId = String(stRow.id);
    const matchedStudentName = String(stRow.name);

    // 8. Tính chu kỳ, kiểm tra đóng trùng kỳ & kiểm tra đủ học phí
    const cycleMonths =
      stRow.cycle_unit === "week"
        ? Math.max(1, Math.round(Number(stRow.cycle_value || 4) / 4))
        : stRow.cycle_value
          ? Math.max(1, Number(stRow.cycle_value))
          : 1;

    const baseTuition = await resolveSchoolBaseTuition(targetSchool.id, targetSchool.baseTuition);
    const hasExplicitPkg =
      Boolean(stRow.tuition_package_id) &&
      stRow.package_amount !== null &&
      stRow.package_amount !== undefined;
    const pkgAmount = hasExplicitPkg ? Number(stRow.package_amount || 0) : null;
    const breakdown = calculateStudentTuition({
      packageAmount: pkgAmount,
      packageName: stRow.package_name ? String(stRow.package_name) : null,
      baseTuition,
      levelSurcharge: Number(stRow.level_surcharge || 0),
      levelSurchargeType: (stRow.level_surcharge_type as "fixed" | "percent") || "fixed",
      levelName: stRow.level_name ? String(stRow.level_name) : null,
      isDiscountEnabled: Number(stRow.is_discount_enabled || 0),
      discountPercent: Number(stRow.discount_percent || 0),
    });

    const [curOverrideRes, existingPaidRes] = await Promise.all([
      db.execute({
        sql: "SELECT amount FROM student_monthly_tuitions WHERE student_id = ? AND month = ? LIMIT 1",
        args: [matchedStudentId, parsedPeriod.period],
      }),
      db.execute({
        sql: `SELECT id, start_period, end_period FROM student_payments
              WHERE student_id = ? AND ? >= start_period AND ? <= end_period AND status = 'paid'
              LIMIT 1`,
        args: [matchedStudentId, parsedPeriod.period, parsedPeriod.period],
      }),
    ]);

    const hasPeriodOverride = curOverrideRes.rows.length > 0;
    const effectiveCycleMonths = hasPeriodOverride ? 1 : cycleMonths;
    const monthlyStdTuition = Math.round(breakdown.finalTuition / cycleMonths);
    const expectedPeriodAmount = hasPeriodOverride
      ? Number(curOverrideRes.rows[0].amount)
      : breakdown.finalTuition;
    const effectiveStartDate = stRow.start_date
      ? String(stRow.start_date)
      : stRow.created_at
        ? String(stRow.created_at)
        : "";

    const overdueMonths = !parsedPeriod.explicit
      ? await collectOverdueUnpaidMonths({
          studentId: matchedStudentId,
          targetPeriod: parsedPeriod.period,
          startDate: effectiveStartDate,
          standardTuition: monthlyStdTuition,
          currentMonthExpected: expectedPeriodAmount,
        })
      : [];

    if (existingPaidRes.rows.length > 0 && (parsedPeriod.explicit || overdueMonths.length === 0)) {
      const exPay = existingPaidRes.rows[0];
      return respondUnmatched({
        base: baseTx,
        studentId: matchedStudentId,
        studentName: matchedStudentName,
        matchedPeriod: parsedPeriod.period,
        reason: "already_paid",
        matchNote: `Học sinh đã đóng kỳ ${parsedPeriod.period} (${String(exPay.start_period)}..${String(exPay.end_period)}) trước đó — cần Admin kiểm tra (tránh ghi đè biên lai cũ).`,
        zaloAlert: `⚠️ [SEPAY TRÙNG KỲ] ${matchedStudentName} chuyển ${transferAmount.toLocaleString("vi-VN")}đ nhưng kỳ ${parsedPeriod.period} đã thu trước đó.\n👉 Vào Báo cáo tháng > Giao dịch SePay để đối soát kỳ khác hoặc bỏ qua.`,
      });
    }

    const isSettlingPastDebtOnly = existingPaidRes.rows.length > 0 && overdueMonths.length > 0;
    const pastDebtOnlyTotal = isSettlingPastDebtOnly
      ? overdueMonths.reduce((s, m) => s + m.amount, 0)
      : 0;

    const amountEval = isSettlingPastDebtOnly
      ? transferAmount >= pastDebtOnlyTotal
        ? {
            status: "ok_multi_month" as const,
            expectedAmount: pastDebtOnlyTotal,
            overpayment: transferAmount - pastDebtOnlyTotal,
            startPeriod: overdueMonths[0].month,
            endPeriod: overdueMonths[overdueMonths.length - 1].month,
            coveredMonths: overdueMonths.map((m) => m.month),
            reason: "",
          }
        : {
            status: "underpaid" as const,
            expectedAmount: pastDebtOnlyTotal,
            overpayment: 0,
            startPeriod: overdueMonths[0].month,
            endPeriod: overdueMonths[overdueMonths.length - 1].month,
            coveredMonths: [],
            reason: `Số tiền chuyển (${transferAmount.toLocaleString("vi-VN")}đ) thấp hơn nợ cũ cần thu (${pastDebtOnlyTotal.toLocaleString("vi-VN")}đ).`,
          }
      : evaluateSepayPaymentAmount({
          transferAmount,
          expectedPeriodAmount,
          overdueMonths,
          explicitPeriod: parsedPeriod.explicit,
          targetPeriod: parsedPeriod.period,
          cycleMonths: effectiveCycleMonths,
        });

    if (amountEval.status === "underpaid") {
      return respondUnmatched({
        base: baseTx,
        studentId: matchedStudentId,
        studentName: matchedStudentName,
        matchedPeriod: parsedPeriod.period,
        reason: "underpaid",
        matchNote: amountEval.reason,
        zaloAlert: `⚠️ [SEPAY THIẾU TIỀN] ${matchedStudentName} chuyển ${transferAmount.toLocaleString("vi-VN")}đ cho kỳ ${parsedPeriod.period}, chưa đủ ${amountEval.expectedAmount.toLocaleString("vi-VN")}đ.\n👉 Vào Báo cáo tháng > Giao dịch SePay để xử lý thủ công.`,
      });
    }

    const startPeriod = amountEval.startPeriod;
    const endPeriod =
      amountEval.status === "ok_multi_month"
        ? isSettlingPastDebtOnly
          ? amountEval.endPeriod
          : computeEndMonth(parsedPeriod.period, effectiveCycleMonths)
        : computeEndMonth(startPeriod, effectiveCycleMonths);

    const overlapRes = await db.execute({
      sql: `SELECT start_period, end_period FROM student_payments
            WHERE student_id = ? AND status = 'paid' AND start_period <= ? AND end_period >= ?
            LIMIT 1`,
      args: [matchedStudentId, endPeriod, startPeriod],
    });
    if (overlapRes.rows.length > 0) {
      const ov = overlapRes.rows[0];
      return respondUnmatched({
        base: baseTx,
        studentId: matchedStudentId,
        studentName: matchedStudentName,
        matchedPeriod: startPeriod,
        reason: "period_overlap",
        matchNote: `Chu kỳ ${startPeriod}..${endPeriod} chồng lấn với biên lai đã có (${String(ov.start_period)}..${String(ov.end_period)}) — cần Admin kiểm tra.`,
      });
    }

    // 9. Ghi nhận thanh toán chính thức + cấp Ví Giờ Học + báo Zalo Admin
    const packageName = stRow.package_name ? String(stRow.package_name) : "Gói chuẩn cơ sở";
    const targetPackageId = stRow.tuition_package_id ? String(stRow.tuition_package_id) : null;
    const safeIdSuffix = txIdStr.replace(/[^a-zA-Z0-9_-]/g, "") || String(Date.now());
    const receiptRef = referenceCode || code || txIdStr;
    const receiptNumber = receiptRef.toUpperCase().startsWith("SEPAY-")
      ? receiptRef
      : `SEPAY-${receiptRef}`;
    const overpayText =
      amountEval.overpayment > 0 ? ` (Dư ${amountEval.overpayment.toLocaleString("vi-VN")}đ)` : "";
    const multiText =
      amountEval.status === "ok_multi_month"
        ? ` (Gạch nợ gộp ${amountEval.coveredMonths.length} tháng)`
        : "";

    await recordMatchedSepayPayment({
      base: baseTx,
      paymentId: `pay-sepay-${safeIdSuffix}`,
      studentId: matchedStudentId,
      studentName: matchedStudentName,
      packageId: targetPackageId,
      packageName,
      paidDate: parsedPeriod.paidDate,
      startPeriod,
      endPeriod,
      paymentNote: `Tự động đối soát SePay (${gateway} - Mã GD: ${receiptRef})${multiText}${overpayText}`,
      receiptNumber,
      matchNote: `Khớp tự động theo ${matchRes.matchedBy}${multiText}${overpayText}`,
    });

    const periodLabel = startPeriod === endPeriod ? startPeriod : `${startPeriod} ➔ ${endPeriod}`;
    const msgForAdmin = `💰 [HỌC PHÍ VỀ] Nhận thanh toán SePay thành công!
• Học sinh: ${matchedStudentName} (${stRow.student_code || "—"}${stRow.phone ? ` - SĐT: ${stRow.phone}` : ""})
• Số tiền: ${transferAmount.toLocaleString("vi-VN")} đ${overpayText}
• Kỳ đóng: ${periodLabel}
• Ngân hàng: ${gateway} (Mã GD: ${receiptRef})
• Biên lai: ${receiptNumber} (Đã tự động gạch nợ & cấp giờ vào ví).`;

    notifyAdminViaZaloBot(msgForAdmin, "payment", targetSchool.id).catch(() => {});

    return NextResponse.json({
      success: true,
      status: "matched",
      tx_id: txIdStr,
      message: `Đã đối soát thành công cho học sinh ${matchedStudentName} (${periodLabel})!`,
      matched_student: {
        id: matchedStudentId,
        name: matchedStudentName,
        student_code: stRow.student_code || null,
        phone: stRow.phone || null,
        start_period: startPeriod,
        end_period: endPeriod,
        period: `${startPeriod} - ${endPeriod}`,
        amount: transferAmount,
        receipt_number: receiptNumber,
      },
    });
  } catch (error: unknown) {
    log.error("SePay Webhook Error:", { error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Internal Server Error" },
      { status: 500 }
    );
  }
}
