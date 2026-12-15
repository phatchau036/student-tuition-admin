/**
 * sepay-webhook-db.ts - Tầng truy vấn & ghi nhận DB cho SePay Webhook.
 * Tách khỏi `sepay-webhook.service.ts` để giữ mỗi file gọn dưới giới hạn dòng chuẩn.
 */
import { getDb } from "@/lib/db";
import { getPreviousMonthStr } from "@/lib/tuition";
import { grantHoursForPeriodUtil } from "@/lib/wallet";

export interface SepayTxBaseParams {
  id: string;
  schoolId: string;
  gateway: string;
  transactionDate: string;
  accountNumber: string;
  subAccount: string;
  code: string;
  content: string;
  transferType: string;
  transferAmount: number;
  referenceCode: string;
  rawPayload: string;
}

export async function resolveSchoolBaseTuition(
  schoolId: string,
  configuredBase: number
): Promise<number> {
  if (configuredBase > 0) return configuredBase;
  const db = getDb();
  const res = await db.execute({
    sql: `SELECT amount FROM tuition_packages
          WHERE cycle_unit = 'month' AND cycle_value = 1 AND COALESCE(is_active, 1) = 1
            AND (school_id = ? OR (? = 'school-default' AND (school_id IS NULL OR school_id = '' OR school_id = 'school-default')))
          ORDER BY amount DESC
          LIMIT 1`,
    args: [schoolId, schoolId],
  });
  return res.rows.length > 0 ? Number(res.rows[0].amount) || 1000000 : 1000000;
}

export async function collectOverdueUnpaidMonths(params: {
  studentId: string;
  targetPeriod: string;
  startDate: string;
  standardTuition: number;
  currentMonthExpected: number;
}): Promise<Array<{ month: string; amount: number }>> {
  const db = getDb();
  const [paidRes, overrideRes] = await Promise.all([
    db.execute({
      sql: "SELECT start_period, end_period FROM student_payments WHERE student_id = ? AND status = 'paid'",
      args: [params.studentId],
    }),
    db.execute({
      sql: "SELECT month, amount FROM student_monthly_tuitions WHERE student_id = ?",
      args: [params.studentId],
    }),
  ]);

  const overrideMap = new Map<string, number>();
  for (const r of overrideRes.rows) {
    overrideMap.set(String(r.month), Number(r.amount));
  }

  const isPaid = (m: string) =>
    paidRes.rows.some((p) => m >= String(p.start_period) && m <= String(p.end_period));

  const pastUnpaid: Array<{ month: string; amount: number }> = [];
  const startMonth = params.startDate ? params.startDate.slice(0, 7) : "";
  let cursor = getPreviousMonthStr(params.targetPeriod);
  for (let i = 0; i < 6 && cursor; i += 1) {
    if (startMonth && cursor < startMonth) break;
    if (isPaid(cursor)) {
      if (!startMonth) break;
      cursor = getPreviousMonthStr(cursor);
      continue;
    }
    const fee = overrideMap.get(cursor) ?? params.standardTuition;
    pastUnpaid.unshift({ month: cursor, amount: fee });
    cursor = getPreviousMonthStr(cursor);
  }

  if (pastUnpaid.length === 0) return [];
  if (isPaid(params.targetPeriod)) {
    return pastUnpaid;
  }
  return [...pastUnpaid, { month: params.targetPeriod, amount: params.currentMonthExpected }];
}

export async function insertSepayTransactionRow(
  base: SepayTxBaseParams,
  outcome: {
    studentId: string | null;
    studentName: string | null;
    matchedPeriod: string;
    status: "matched" | "unmatched" | "ignored";
    matchNote: string;
  }
): Promise<void> {
  const db = getDb();
  await db.execute({
    sql: `INSERT INTO sepay_transactions (
            id, school_id, gateway, transaction_date, account_number, sub_account, code,
            content, transfer_type, transfer_amount, reference_code,
            student_id, student_name, matched_period, status, match_note, raw_payload
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      base.id,
      base.schoolId,
      base.gateway,
      base.transactionDate,
      base.accountNumber,
      base.subAccount,
      base.code,
      base.content,
      base.transferType,
      base.transferAmount,
      base.referenceCode,
      outcome.studentId,
      outcome.studentName,
      outcome.matchedPeriod,
      outcome.status,
      outcome.matchNote,
      base.rawPayload,
    ],
  });
}

export async function recordMatchedSepayPayment(params: {
  base: SepayTxBaseParams;
  paymentId: string;
  studentId: string;
  studentName: string;
  packageId: string | null;
  packageName: string;
  paidDate: string;
  startPeriod: string;
  endPeriod: string;
  paymentNote: string;
  receiptNumber: string;
  matchNote: string;
}): Promise<void> {
  const db = getDb();
  await db.execute({
    sql: `INSERT INTO student_payments (
            id, student_id, package_id, package_name, amount, paid_date, start_period, end_period, status, note, receipt_number
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'paid', ?, ?)
          ON CONFLICT(id) DO NOTHING`,
    args: [
      params.paymentId,
      params.studentId,
      params.packageId,
      params.packageName,
      params.base.transferAmount,
      params.paidDate,
      params.startPeriod,
      params.endPeriod,
      params.paymentNote,
      params.receiptNumber,
    ],
  });

  await insertSepayTransactionRow(params.base, {
    studentId: params.studentId,
    studentName: params.studentName,
    matchedPeriod: params.startPeriod,
    status: "matched",
    matchNote: params.matchNote,
  });

  await grantHoursForPeriodUtil(params.studentId, params.startPeriod, params.endPeriod);
}
