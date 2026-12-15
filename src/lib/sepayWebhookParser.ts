/**
 * sepayWebhookParser.ts - Bộ phân tích Webhook SePay & chuẩn hóa VietQR (SSOT).
 *
 * GIỮ FILE THUẦN ĐỘC LẬP (không import Node built-in, @/server/ hay @/lib/) để
 * Client Components và `node:test` đều dùng trực tiếp được.
 */

export interface SepayStudentCandidate {
  id: string;
  student_code?: string | null;
  name: string;
  phone?: string | null;
  status?: string | null;
}

export type SepayStudentMatchResult =
  | {
      kind: "matched";
      student: SepayStudentCandidate;
      matchedBy:
        "prefix_code" | "student_code" | "student_code_unpadded" | "phone" | "phone_and_name";
    }
  | {
      kind: "ambiguous";
      candidates: SepayStudentCandidate[];
      reason: string;
    }
  | {
      kind: "unmatched";
      reason: string;
    };

export type SepayAmountEvaluation =
  | {
      status: "ok";
      startPeriod: string;
      expectedAmount: number;
      overpayment: number;
    }
  | {
      status: "ok_multi_month";
      startPeriod: string;
      endPeriod: string;
      coveredMonths: string[];
      expectedAmount: number;
      overpayment: number;
    }
  | {
      status: "underpaid";
      expectedAmount: number;
      shortfall: number;
      reason: string;
    };

const VIETQR_BANK_ID_MAP: Record<string, string> = {
  mb: "MB",
  mbb: "MB",
  mbbank: "MB",
  quandoi: "MB",
  vcb: "VCB",
  vietcombank: "VCB",
  ngoaithuong: "VCB",
  tcb: "TCB",
  techcombank: "TCB",
  kythuong: "TCB",
  acb: "ACB",
  achau: "ACB",
  bidv: "BIDV",
  dautuvaphattrien: "BIDV",
  icb: "ICB",
  ctg: "ICB",
  vietin: "ICB",
  vietinbank: "ICB",
  congthuong: "ICB",
  vp: "VPB",
  vpb: "VPB",
  vpbank: "VPB",
  vietnamthinhvuong: "VPB",
  tpb: "TPB",
  tpbank: "TPB",
  tienphong: "TPB",
  stb: "STB",
  sacom: "STB",
  sacombank: "STB",
  saigonthuongtin: "STB",
  vba: "VBA",
  agri: "VBA",
  agribank: "VBA",
  nongnghiep: "VBA",
  vib: "VIB",
  quocte: "VIB",
  ocb: "OCB",
  phuongdong: "OCB",
  msb: "MSB",
  hanghai: "MSB",
  maritime: "MSB",
  shb: "SHB",
  saigonhanoi: "SHB",
  hdb: "HDB",
  hdbank: "HDB",
  seab: "SEAB",
  seabank: "SEAB",
  dongnama: "SEAB",
  eib: "EIB",
  exim: "EIB",
  eximbank: "EIB",
  lpb: "LPB",
  lpbank: "LPB",
  lienviet: "LPB",
  lienvietpostbank: "LPB",
  nab: "NAB",
  nama: "NAB",
  namabank: "NAB",
  abb: "ABB",
  abbank: "ABB",
  anbinh: "ABB",
  bab: "BAB",
  baca: "BAB",
  bacabank: "BAB",
  scb: "SCB",
  saigon: "SCB",
  cake: "CAKE",
  cakebyvpbank: "CAKE",
  timo: "TIMO",
};

function escapeRegExp(val: string): string {
  return val.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Chuẩn hóa chuỗi tiếng Việt sang ASCII viết hoa dùng cho đối chiếu chuyển khoản & QR. */
export function stripVietnameseForQr(text: string): string {
  return String(text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .replace(/[^A-Za-z0-9 /\-._]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Quy đổi tên ngân hàng / bí danh sang Bank ID chuẩn của img.vietqr.io (VD: MBBank -> MB, VietinBank -> ICB). */
export function resolveVietQrBankId(bankName: string): string {
  const raw = String(bankName || "").trim();
  if (!raw) return "";
  if (/^\d{6}$/.test(raw)) return raw;

  const ascii = stripVietnameseForQr(raw).toLowerCase();
  const strippedPrefix = ascii.replace(/^ngan hang\s+/, "").trim();
  const compactKey = (strippedPrefix || ascii).replace(/[^a-z0-9]/g, "");
  if (VIETQR_BANK_ID_MAP[compactKey]) {
    return VIETQR_BANK_ID_MAP[compactKey];
  }

  return (strippedPrefix || raw).replace(/[^A-Za-z0-9]/g, "").toUpperCase();
}

/** Chuẩn hóa số tài khoản ngân hàng (loại bỏ khoảng trắng, dấu chấm, dấu gạch ngang). */
export function normalizeBankAccount(raw: string): string {
  return String(raw || "")
    .trim()
    .replace(/[\s.-]+/g, "")
    .toUpperCase();
}

/** Tạo nội dung chuyển khoản chuẩn VietQR đồng bộ 100% với parser Webhook SePay. */
export function buildSepayTransferContent(params: {
  prefix?: string;
  studentCodeOrPhone: string;
  month?: string;
  includeMonth?: boolean;
}): string {
  const cleanPrefix =
    stripVietnameseForQr(params.prefix || "HP")
      .replace(/[^A-Za-z0-9_-]/g, "")
      .toUpperCase() || "HP";

  const rawId = stripVietnameseForQr(params.studentCodeOrPhone || "").toUpperCase();
  const cleanId = /^[\d\s.-]+$/.test(rawId)
    ? rawId.replace(/[\s.-]+/g, "")
    : rawId.replace(/\s+/g, "");

  const parts = [cleanPrefix, cleanId].filter(Boolean);

  if (params.includeMonth !== false && params.month) {
    const m = /^(\d{4})-(\d{2})$/.exec(params.month.trim());
    if (m) {
      const monthNum = parseInt(m[2], 10);
      if (monthNum >= 1 && monthNum <= 12) {
        parts.push(`T${monthNum} ${m[1]}`);
      }
    }
  }

  return parts.join(" ").trim();
}

/** Tạo URL ảnh VietQR chuẩn (mã ngân hàng VietQR + URL-encode đầy đủ tham số). */
export function buildVietQrImageUrl(params: {
  bankName?: string;
  accountNumber?: string;
  amount: number;
  addInfo: string;
  accountName?: string;
  template?: "compact2" | "compact" | "qr_only";
}): string {
  const bankId = resolveVietQrBankId(params.bankName || "");
  const cleanAccount = normalizeBankAccount(params.accountNumber || "");
  const roundedAmount = Math.round(Number(params.amount) || 0);
  if (!bankId || !cleanAccount || roundedAmount <= 0) return "";

  const cleanInfo = stripVietnameseForQr(params.addInfo || "").toUpperCase();
  const cleanAccountName = stripVietnameseForQr(params.accountName || "TRUNG TAM").toUpperCase();
  const tpl = params.template || "compact2";

  const qs = new URLSearchParams({
    amount: String(roundedAmount),
    addInfo: cleanInfo,
    accountName: cleanAccountName,
  });

  return `https://img.vietqr.io/image/${encodeURIComponent(bankId)}-${encodeURIComponent(cleanAccount)}-${tpl}.png?${qs.toString()}`;
}

/** Tách API Key từ header `Authorization: Apikey <key>` hoặc `Bearer <key>`. */
export function extractSepayAuthToken(authHeader: string | null | undefined): string {
  const trimmed = String(authHeader || "").trim();
  const m = /^(?:apikey|bearer)\s+(.+)$/i.exec(trimmed);
  return m ? m[1].trim() : "";
}

/** Lấy ngày và tháng hiện tại theo múi giờ Việt Nam (`Asia/Ho_Chi_Minh`). */
export function getVietnamNowParts(now: Date = new Date()): {
  todayIso: string;
  currentMonth: string;
  year: number;
  month: number;
} {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const yearStr = parts.find((p) => p.type === "year")?.value || "2026";
  const monthStr = parts.find((p) => p.type === "month")?.value || "01";
  const dayStr = parts.find((p) => p.type === "day")?.value || "01";

  return {
    todayIso: `${yearStr}-${monthStr}-${dayStr}`,
    currentMonth: `${yearStr}-${monthStr}`,
    year: parseInt(yearStr, 10),
    month: parseInt(monthStr, 10),
  };
}

/**
 * Bóc tách kỳ học phí (`YYYY-MM`) và ngày thanh toán (`YYYY-MM-DD`) từ giao dịch SePay.
 * Tránh bắt nhầm mã tham chiếu ngân hàng (FT12..., CT09...) hoặc ngày giao dịch (01/12/2026).
 */
export function parseSepayTransactionPeriod(params: {
  content: string;
  transactionDate?: string;
  now?: Date;
}): { period: string; explicit: boolean; paidDate: string } {
  const vnNow = getVietnamNowParts(params.now);
  let paidDate = vnNow.todayIso;
  let baseYear = vnNow.year;
  let baseMonth = vnNow.month;

  const txDateMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(params.transactionDate || "").trim());
  if (txDateMatch) {
    const ty = parseInt(txDateMatch[1], 10);
    const tm = parseInt(txDateMatch[2], 10);
    const td = parseInt(txDateMatch[3], 10);
    if (ty >= 2020 && ty <= 2100 && tm >= 1 && tm <= 12 && td >= 1 && td <= 31) {
      paidDate = `${txDateMatch[1]}-${txDateMatch[2]}-${txDateMatch[3]}`;
      baseYear = ty;
      baseMonth = tm;
    }
  }

  const upperContent = stripVietnameseForQr(params.content || "").toUpperCase();
  const basePeriod = `${baseYear}-${String(baseMonth).padStart(2, "0")}`;

  // 1. Khớp T12, T12/2026, T12 2026, THANG 12/2026 có ranh giới ký tự chặt (không khớp FT12...)
  const p1 =
    /(?<![A-Z0-9])(?:THANG|T)\s*(0?[1-9]|1[0-2])(?:\s*[\/\- ._]\s*(20\d{2}))?(?![A-Z0-9])/.exec(
      upperContent
    );
  if (p1) {
    const m = parseInt(p1[1], 10);
    let y = p1[2] ? parseInt(p1[2], 10) : baseYear;
    if (!p1[2]) {
      if (m === 1 && baseMonth === 12) y = baseYear + 1;
      else if (m === 12 && baseMonth === 1) y = baseYear - 1;
    }
    return {
      period: `${y}-${String(m).padStart(2, "0")}`,
      explicit: true,
      paidDate,
    };
  }

  // 2. Khớp YYYY-MM hoặc YYYY/MM đứng độc lập (loại trừ YYYY-MM-DD)
  const p2 = /(?<![A-Z0-9\/\-])(20\d{2})[\/\-](0?[1-9]|1[0-2])(?![A-Z0-9\/\-])/.exec(upperContent);
  if (p2) {
    const y = parseInt(p2[1], 10);
    const m = parseInt(p2[2], 10);
    return {
      period: `${y}-${String(m).padStart(2, "0")}`,
      explicit: true,
      paidDate,
    };
  }

  // 3. Khớp MM/YYYY hoặc MM-YYYY đứng độc lập (loại trừ DD/MM/YYYY)
  const p3 = /(?<![A-Z0-9\/\-])(0?[1-9]|1[0-2])[\/\-](20\d{2})(?![A-Z0-9\/\-])/.exec(upperContent);
  if (p3) {
    const m = parseInt(p3[1], 10);
    const y = parseInt(p3[2], 10);
    return {
      period: `${y}-${String(m).padStart(2, "0")}`,
      explicit: true,
      paidDate,
    };
  }

  return { period: basePeriod, explicit: false, paidDate };
}

/** Kiểm tra số tài khoản hoặc tài khoản ảo (subAccount) trong payload có khớp cơ sở không. */
export function isAccountMatchingSchool(
  payloadAccount: string,
  payloadSubAccount: string,
  schoolAccount: string
): boolean {
  const cleanSchoolAcc = normalizeBankAccount(schoolAccount);
  if (!cleanSchoolAcc) return true;

  const cleanPayloadAcc = normalizeBankAccount(payloadAccount);
  const cleanPayloadSub = normalizeBankAccount(payloadSubAccount);
  return (
    cleanPayloadAcc === cleanSchoolAcc ||
    (Boolean(cleanPayloadSub) && cleanPayloadSub === cleanSchoolAcc)
  );
}

function sortByStatusAndCodeLen(candidates: SepayStudentCandidate[]): SepayStudentCandidate[] {
  return [...candidates].sort((a, b) => {
    const aActive = (a.status || "studying") === "studying" ? 0 : 1;
    const bActive = (b.status || "studying") === "studying" ? 0 : 1;
    if (aActive !== bActive) return aActive - bActive;
    const lenDiff =
      String(b.student_code || "").trim().length - String(a.student_code || "").trim().length;
    return lenDiff;
  });
}

function disambiguateSiblingsByName(
  siblings: SepayStudentCandidate[],
  upperContent: string
): SepayStudentCandidate | null {
  const matched: SepayStudentCandidate[] = [];
  for (const st of siblings) {
    const cleanName = stripVietnameseForQr(st.name || "")
      .replace(/[^A-Z0-9 ]/gi, " ")
      .replace(/\s+/g, " ")
      .trim()
      .toUpperCase();
    if (!cleanName) continue;

    const words = cleanName.split(" ").filter(Boolean);
    const candidatesToTest = new Set<string>([cleanName]);
    if (words.length >= 2) {
      candidatesToTest.add(words.slice(-2).join(" "));
    } else if (words[0] && words[0].length >= 3) {
      candidatesToTest.add(words[0]);
    }

    const hit = Array.from(candidatesToTest).some((phrase) => {
      const re = new RegExp(
        `(?<![A-Z0-9])${escapeRegExp(phrase).replace(/ /g, "\\s*")}(?![A-Z0-9])`
      );
      return re.test(upperContent);
    });
    if (hit) matched.push(st);
  }
  return matched.length === 1 ? matched[0] : null;
}

/**
 * Khớp học sinh từ nội dung chuyển khoản SePay theo thứ tự ưu tiên chặt chẽ:
 *  1. `[PREFIX][HS_CODE]` (kể cả viết liền HPHS05 hoặc HP-HS05)
 *  2. `[HS_CODE]` đứng độc lập theo ranh giới ký tự
 *  3. Mã rút gọn không số 0 đầu (VD: HS5 -> HS05) khi duy nhất không gây nhầm
 *  4. SĐT phụ huynh (>= 9 số cuối) theo ranh giới chữ số; xử lý trùng SĐT anh chị em cùng nhà
 */
export function matchStudentFromSepayContent(params: {
  content: string;
  code?: string;
  description?: string;
  prefix?: string;
  students: SepayStudentCandidate[];
}): SepayStudentMatchResult {
  const combinedRaw = [params.code, params.content, params.description].filter(Boolean).join(" ");
  const upperContent = stripVietnameseForQr(combinedRaw).toUpperCase();
  const cleanPrefix =
    stripVietnameseForQr(params.prefix || "HP")
      .replace(/[^A-Za-z0-9_-]/g, "")
      .toUpperCase() || "HP";

  if (!upperContent) {
    return { kind: "unmatched", reason: "Nội dung chuyển khoản trống." };
  }

  const ordered = sortByStatusAndCodeLen(params.students);

  // 1. Prefix + Mã học sinh
  for (const st of ordered) {
    const code = String(st.student_code || "")
      .trim()
      .toUpperCase();
    if (!code) continue;
    const prefixCodeRe = new RegExp(
      `(?<![A-Z0-9])${escapeRegExp(cleanPrefix)}[\\s._-]*${escapeRegExp(code)}(?![A-Z0-9])`
    );
    if (prefixCodeRe.test(upperContent)) {
      return { kind: "matched", student: st, matchedBy: "prefix_code" };
    }
  }

  // 2. Mã học sinh đứng độc lập
  for (const st of ordered) {
    const code = String(st.student_code || "")
      .trim()
      .toUpperCase();
    if (!code) continue;
    const codeRe = new RegExp(`(?<![A-Z0-9])${escapeRegExp(code)}(?![A-Z0-9])`);
    if (codeRe.test(upperContent)) {
      return { kind: "matched", student: st, matchedBy: "student_code" };
    }
  }

  // 3. Fallback không số 0 đầu (HS5 <-> HS05) khi không trùng với mã nào khác
  const exactCodes = new Set(
    ordered
      .map((st) =>
        String(st.student_code || "")
          .trim()
          .toUpperCase()
      )
      .filter(Boolean)
  );
  const unpaddedGroups = new Map<string, SepayStudentCandidate[]>();
  for (const st of ordered) {
    const code = String(st.student_code || "")
      .trim()
      .toUpperCase();
    const m = /^HS0*(\d+)$/.exec(code);
    if (!m) continue;
    const unpadded = `HS${parseInt(m[1], 10)}`;
    if (unpadded === code || exactCodes.has(unpadded)) continue;
    const list = unpaddedGroups.get(unpadded) || [];
    list.push(st);
    unpaddedGroups.set(unpadded, list);
  }
  for (const [unpaddedCode, candidates] of unpaddedGroups.entries()) {
    if (candidates.length !== 1) continue;
    const re = new RegExp(
      `(?<![A-Z0-9])(?:${escapeRegExp(cleanPrefix)}[\\s._-]*)?${escapeRegExp(unpaddedCode)}(?![A-Z0-9])`
    );
    if (re.test(upperContent)) {
      return { kind: "matched", student: candidates[0], matchedBy: "student_code_unpadded" };
    }
  }

  // 4. Khớp SĐT có ranh giới chữ số (ưu tiên học sinh đang theo học)
  const phoneMatches: SepayStudentCandidate[] = [];
  for (const st of ordered) {
    const digits = String(st.phone || "").replace(/\D/g, "");
    if (digits.length < 9) continue;
    const core9 = digits.slice(-9);
    const spacedCore = core9.split("").join("[\\s.-]?");
    const phoneRe = new RegExp(`(?<!\\d)(?:\\+?84|0)?[\\s.-]?${spacedCore}(?!\\d)`);
    if (phoneRe.test(upperContent)) {
      phoneMatches.push(st);
    }
  }

  if (phoneMatches.length > 0) {
    const studyingMatches = phoneMatches.filter((s) => (s.status || "studying") === "studying");
    const pool = studyingMatches.length > 0 ? studyingMatches : phoneMatches;

    if (pool.length === 1) {
      return { kind: "matched", student: pool[0], matchedBy: "phone" };
    }

    const byName = disambiguateSiblingsByName(pool, upperContent);
    if (byName) {
      return { kind: "matched", student: byName, matchedBy: "phone_and_name" };
    }

    const names = pool.map((s) => `${s.name} (${s.student_code || "—"})`).join(", ");
    return {
      kind: "ambiguous",
      candidates: pool,
      reason: `SĐT khớp ${pool.length} học sinh (${names}) và nội dung CK chưa ghi mã/tên bé — chờ Admin đối soát.`,
    };
  }

  return {
    kind: "unmatched",
    reason: "Không tìm thấy mã học sinh hoặc SĐT phụ huynh trong nội dung chuyển khoản.",
  };
}

/**
 * Đánh giá số tiền chuyển khoản so với học phí dự kiến của kỳ hoặc chuỗi tháng nợ dồn.
 */
export function evaluateSepayPaymentAmount(params: {
  transferAmount: number;
  expectedPeriodAmount: number;
  overdueMonths?: Array<{ month: string; amount: number }>;
  explicitPeriod: boolean;
  targetPeriod: string;
  cycleMonths: number;
}): SepayAmountEvaluation {
  const paid = Math.round(Number(params.transferAmount) || 0);
  const expected = Math.round(Number(params.expectedPeriodAmount) || 0);

  if (expected > 0 && paid < expected) {
    const shortfall = expected - paid;
    return {
      status: "underpaid",
      expectedAmount: expected,
      shortfall,
      reason: `Chuyển thiếu học phí kỳ ${params.targetPeriod}: nhận ${paid.toLocaleString("vi-VN")}đ / cần ${expected.toLocaleString("vi-VN")}đ (thiếu ${shortfall.toLocaleString("vi-VN")}đ).`,
    };
  }

  const overdue = (params.overdueMonths || [])
    .slice()
    .sort((a, b) => a.month.localeCompare(b.month));

  if (!params.explicitPeriod && params.cycleMonths === 1 && overdue.length > 1) {
    const totalOverdue = overdue.reduce(
      (sum, item) => sum + Math.round(Number(item.amount) || 0),
      0
    );
    if (totalOverdue > 0 && paid >= totalOverdue) {
      return {
        status: "ok_multi_month",
        startPeriod: overdue[0].month,
        endPeriod: overdue[overdue.length - 1].month,
        coveredMonths: overdue.map((o) => o.month),
        expectedAmount: totalOverdue,
        overpayment: Math.max(0, paid - totalOverdue),
      };
    }
  }

  return {
    status: "ok",
    startPeriod: params.targetPeriod,
    expectedAmount: expected,
    overpayment: expected > 0 ? Math.max(0, paid - expected) : 0,
  };
}
