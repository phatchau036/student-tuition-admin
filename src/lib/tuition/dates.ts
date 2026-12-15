/**
 * tuition/dates.ts — Tiện ích tính toán tháng/kỳ.
 */

export function getPreviousMonthStr(monthStr: string): string {
  if (!monthStr || !monthStr.includes("-")) return "";
  const [yearStr, monthStrPart] = monthStr.split("-");
  let y = parseInt(yearStr, 10);
  let m = parseInt(monthStrPart, 10);
  m -= 1;
  if (m < 1) {
    m = 12;
    y -= 1;
  }
  return `${y}-${String(m).padStart(2, "0")}`;
}

export function getNextMonthStr(monthStr: string): string {
  if (!monthStr || !monthStr.includes("-")) return "";
  const [yearStr, monthStrPart] = monthStr.split("-");
  let y = parseInt(yearStr, 10);
  let m = parseInt(monthStrPart, 10);
  m += 1;
  if (m > 12) {
    m = 1;
    y += 1;
  }
  return `${y}-${String(m).padStart(2, "0")}`;
}

function getVietnamDateIso(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value || "2026";
  const m = parts.find((p) => p.type === "month")?.value || "01";
  const d = parts.find((p) => p.type === "day")?.value || "01";
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthStr(): string {
  return getVietnamDateIso().slice(0, 7);
}

/** Ngày hôm nay theo định dạng `YYYY-MM-DD` (múi giờ Việt Nam `Asia/Ho_Chi_Minh`). */
export function getTodayDateStr(): string {
  return getVietnamDateIso();
}

/**
 * Tính toán tháng kết thúc từ chu kỳ gói phí (startMonth + cycleMonths - 1)
 * Ví dụ: computeEndMonth("2026-10", 3) => "2026-12" (tháng 10, 11, 12 là 3 tháng)
 */
export function computeEndMonth(startMonth: string, cycleMonths: number): string {
  if (!startMonth || !startMonth.includes("-")) return startMonth;
  const [yearStr, monthStr] = startMonth.split("-");
  let y = parseInt(yearStr, 10);
  let m = parseInt(monthStr, 10);

  const totalMonths = m + (cycleMonths - 1);
  m = ((totalMonths - 1) % 12) + 1;
  y += Math.floor((totalMonths - 1) / 12);

  return `${y}-${String(m).padStart(2, "0")}`;
}

/** Đếm số tháng bao phủ trong khoảng `[startPeriod, endPeriod]` (tối thiểu 1). */
export function countCoveredMonths(startPeriod: string, endPeriod: string): number {
  if (!startPeriod || !endPeriod || !startPeriod.includes("-") || !endPeriod.includes("-")) {
    return 1;
  }
  const [y1, m1] = startPeriod.split("-").map(Number);
  const [y2, m2] = endPeriod.split("-").map(Number);
  if (
    !Number.isFinite(y1) ||
    !Number.isFinite(m1) ||
    !Number.isFinite(y2) ||
    !Number.isFinite(m2)
  ) {
    return 1;
  }
  return Math.max(1, (y2 - y1) * 12 + (m2 - m1) + 1);
}

/** Quy đổi chu kỳ gói học phí (`month` hoặc `week`) về số tháng tương đương (tối thiểu 1). */
export function getPackageCycleMonths(
  cycleUnit?: string | null,
  cycleValue?: number | null
): number {
  const val = Number(cycleValue || 0);
  if (!Number.isFinite(val) || val <= 1) return 1;
  if (String(cycleUnit || "month") === "week") {
    return Math.max(1, Math.round(val / 4));
  }
  return Math.max(1, Math.round(val));
}

/** Tính số tiền tương ứng theo tỷ lệ tháng khi co ngắn hoặc tách chu kỳ thanh toán. */
export function proRatePaymentAmount(
  totalAmount: number,
  totalMonths: number,
  remainingMonths: number
): number {
  if (!Number.isFinite(totalAmount) || totalAmount <= 0) return 0;
  return Math.round((totalAmount * Math.max(0, remainingMonths)) / Math.max(1, totalMonths));
}
