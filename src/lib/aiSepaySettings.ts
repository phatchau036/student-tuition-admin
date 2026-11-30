/**
 * Chuẩn hóa, kiểm tra và phân tích cấu hình SePay / VietQR cho Trợ lý AI & Zalo Bot.
 * Giữ file thuần độc lập (không import @/) để chạy trực tiếp trong node:test.
 */

export type SepayFieldParseResult<T = string> =
  | { mode: "omit" }
  | { mode: "clear"; value: "" }
  | { mode: "set"; value: T }
  | { mode: "invalid"; reason: string };

const CLEAR_SENTINELS = new Set([
  "clear",
  "none",
  "null",
  "remove",
  "xoa",
  "go",
  "huy",
  "bo",
  "rong",
]);

const BANK_ALIAS_MAP: Record<string, string> = {
  mb: "MBBank",
  mbb: "MBBank",
  mbbank: "MBBank",
  quandoi: "MBBank",
  vcb: "Vietcombank",
  vietcombank: "Vietcombank",
  ngoaithuong: "Vietcombank",
  tcb: "Techcombank",
  techcombank: "Techcombank",
  kythuong: "Techcombank",
  acb: "ACB",
  achau: "ACB",
  bidv: "BIDV",
  dautuvaphattrien: "BIDV",
  vietin: "VietinBank",
  vietinbank: "VietinBank",
  ctg: "VietinBank",
  congthuong: "VietinBank",
  vp: "VPBank",
  vpb: "VPBank",
  vpbank: "VPBank",
  vietnamthinhvuong: "VPBank",
  tpb: "TPBank",
  tpbank: "TPBank",
  tienphong: "TPBank",
  stb: "Sacombank",
  sacom: "Sacombank",
  sacombank: "Sacombank",
  saigonthuongtin: "Sacombank",
  agri: "Agribank",
  agribank: "Agribank",
  nongnghiep: "Agribank",
  vib: "VIB",
  quocte: "VIB",
  ocb: "OCB",
  phuongdong: "OCB",
  msb: "MSB",
  hanghai: "MSB",
  maritime: "MSB",
  shb: "SHB",
  saigonhanoi: "SHB",
  hdb: "HDBank",
  hdbank: "HDBank",
  seab: "SeABank",
  seabank: "SeABank",
  dongnama: "SeABank",
  eib: "Eximbank",
  exim: "Eximbank",
  eximbank: "Eximbank",
  lpb: "LPBank",
  lpbank: "LPBank",
  lienviet: "LPBank",
  lienvietpostbank: "LPBank",
  nama: "NamABank",
  namabank: "NamABank",
  abb: "ABBank",
  abbank: "ABBank",
  anbinh: "ABBank",
  bab: "BacABank",
  baca: "BacABank",
  bacabank: "BacABank",
  scb: "SCB",
  saigon: "SCB",
  cake: "CAKE",
  cakebyvpbank: "CAKE",
  timo: "TIMO",
};

const SEPAY_SLASH_KEY_ALIASES: Record<string, string> = {
  bank: "bank_name",
  nganhang: "bank_name",
  nh: "bank_name",
  sepaybankname: "bank_name",
  bankname: "bank_name",
  stk: "account_number",
  account: "account_number",
  accountnumber: "account_number",
  taikhoan: "account_number",
  sotk: "account_number",
  sepayaccountnumber: "account_number",
  prefix: "prefix",
  tiento: "prefix",
  cuphap: "prefix",
  sepayprefix: "prefix",
  key: "api_key",
  apikey: "api_key",
  sepayapikey: "api_key",
  mode: "reconciliation_mode",
  chedo: "reconciliation_mode",
  doisoat: "reconciliation_mode",
  reconciliationmode: "reconciliation_mode",
};

function stripMatchingOuterQuotes(raw: string): string {
  let s = raw.trim();
  const quotes = ["`", '"', "'"];
  let changed = true;
  while (changed && s.length >= 2) {
    changed = false;
    for (const q of quotes) {
      if (s.startsWith(q) && s.endsWith(q)) {
        s = s.slice(1, -1).trim();
        changed = true;
        break;
      }
    }
  }
  return s;
}

function normalizeAsciiToken(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

export function normalizeSepayBankName(raw: unknown): SepayFieldParseResult<string> {
  if (raw === undefined) return { mode: "omit" };
  if (raw === null) return { mode: "clear", value: "" };

  const cleaned = stripMatchingOuterQuotes(String(raw));
  if (!cleaned) return { mode: "clear", value: "" };

  const ascii = normalizeAsciiToken(cleaned);
  if (CLEAR_SENTINELS.has(ascii)) return { mode: "clear", value: "" };

  const strippedPrefix = ascii.replace(/^ngan hang\s+/, "").trim();
  const compactAliasKey = (strippedPrefix || ascii).replace(/[^a-z0-9]/g, "");
  if (BANK_ALIAS_MAP[compactAliasKey]) {
    return { mode: "set", value: BANK_ALIAS_MAP[compactAliasKey] };
  }

  const compactRaw = cleaned
    .replace(/^ngân hàng\s+/i, "")
    .replace(/^ngan hang\s+/i, "")
    .replace(/\s+/g, "");
  if (!/^[A-Za-z0-9._-]{2,40}$/.test(compactRaw)) {
    return {
      mode: "invalid",
      reason:
        "Tên ngân hàng SePay không hợp lệ (dùng tên ngắn VietQR như MBBank, Vietcombank, Techcombank, ACB, BIDV...).",
    };
  }
  return { mode: "set", value: compactRaw };
}

export function normalizeSepayAccountNumber(raw: unknown): SepayFieldParseResult<string> {
  if (raw === undefined) return { mode: "omit" };
  if (raw === null) return { mode: "clear", value: "" };

  const cleaned = stripMatchingOuterQuotes(String(raw));
  if (!cleaned) return { mode: "clear", value: "" };
  if (CLEAR_SENTINELS.has(normalizeAsciiToken(cleaned))) return { mode: "clear", value: "" };

  const compact = cleaned.replace(/[\s.-]+/g, "");
  if (!/^[A-Za-z0-9]{4,32}$/.test(compact)) {
    return {
      mode: "invalid",
      reason: "Số tài khoản ngân hàng SePay không hợp lệ (cần 4–32 ký tự chữ hoặc số).",
    };
  }
  return { mode: "set", value: compact };
}

export function normalizeSepayPrefix(raw: unknown): SepayFieldParseResult<string> {
  if (raw === undefined) return { mode: "omit" };
  if (raw === null) return { mode: "set", value: "HP" };

  const cleaned = stripMatchingOuterQuotes(String(raw));
  if (!cleaned || CLEAR_SENTINELS.has(normalizeAsciiToken(cleaned))) {
    return { mode: "set", value: "HP" };
  }

  const upper = cleaned.trim().toUpperCase();
  if (!/^[A-Z0-9_-]{1,16}$/.test(upper)) {
    return {
      mode: "invalid",
      reason:
        "Tiền tố cú pháp SePay không hợp lệ (chỉ gồm 1–16 ký tự chữ in hoa, số, '-' hoặc '_', VD: HP).",
    };
  }
  return { mode: "set", value: upper };
}

export function normalizeSepayApiKey(raw: unknown): SepayFieldParseResult<string> {
  if (raw === undefined) return { mode: "omit" };
  if (raw === null) return { mode: "clear", value: "" };

  const cleaned = stripMatchingOuterQuotes(String(raw));
  if (!cleaned || CLEAR_SENTINELS.has(normalizeAsciiToken(cleaned))) {
    return { mode: "clear", value: "" };
  }

  if (/\s/.test(cleaned) || cleaned.length > 256) {
    return {
      mode: "invalid",
      reason: "API Key SePay không hợp lệ (không chứa khoảng trắng và tối đa 256 ký tự).",
    };
  }
  return { mode: "set", value: cleaned };
}

export function normalizeReconciliationMode(
  raw: unknown
): SepayFieldParseResult<"auto" | "manual"> {
  if (raw === undefined) return { mode: "omit" };

  const ascii = normalizeAsciiToken(stripMatchingOuterQuotes(String(raw ?? "")));
  if (["auto", "tudong", "tu dong", "sepay", "bat", "on", "enable", "1", "true"].includes(ascii)) {
    return { mode: "set", value: "auto" };
  }
  if (["manual", "thucong", "thu cong", "tat", "off", "disable", "0", "false"].includes(ascii)) {
    return { mode: "set", value: "manual" };
  }
  return {
    mode: "invalid",
    reason: "Chế độ đối soát không hợp lệ (chỉ nhận 'auto' / Tự động hoặc 'manual' / Thủ công).",
  };
}

export function maskSepayApiKey(rawKey: string): string {
  const key = String(rawKey || "").trim();
  if (!key) return "Chưa cài đặt";
  if (key.length <= 8) return "•••••• (đã cài đặt)";
  return `${key.slice(0, 4)}••••${key.slice(-4)}`;
}

const KEY_VALUE_TOKEN_RE = /^([a-zA-Z0-9_\s-]+?)\s*[=:]\s*([\s\S]*)$/;
const KEY_SPLIT_LOOKAHEAD_RE =
  /\s+(?=(?:bank|nganhang|nh|sepay_bank_name|bank_name|stk|account|account_number|taikhoan|so_tk|sotk|sepay_account_number|prefix|tiento|cuphap|sepay_prefix|key|apikey|api_key|sepay_api_key|mode|chedo|doisoat|reconciliation_mode)\s*[=:])/i;

export function parseSetSepaySlashArgs(
  rawArgs: string
): { args: Record<string, string> } | { error: string } {
  const trimmed = String(rawArgs || "").trim();
  const usageMsg = [
    "Cú pháp cài đặt SePay:",
    "• Theo thứ tự: /setsepay <Ngân hàng> | <STK> [| Prefix] [| API Key]",
    "  VD: /setsepay MBBank | 0901234567 | HP | SEPAY_KEY_ABC",
    "• Hoặc theo khóa: /setsepay bank=Vietcombank | stk=1017588888 | prefix=HP | mode=auto",
    "• Bật/tắt nhanh: /setsepay auto hoặc /setsepay manual",
  ].join("\n");

  if (!trimmed) {
    return { error: usageMsg };
  }

  const rawSegments = trimmed
    .split(/[|\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const hasKeyValueSyntax = rawSegments.some((seg) => {
    const m = KEY_VALUE_TOKEN_RE.exec(seg);
    if (!m) return false;
    const aliasKey = normalizeAsciiToken(m[1]).replace(/[^a-z0-9]/g, "");
    return Boolean(SEPAY_SLASH_KEY_ALIASES[aliasKey]);
  });

  if (hasKeyValueSyntax) {
    const expandedTokens = rawSegments.flatMap((seg) =>
      seg
        .split(KEY_SPLIT_LOOKAHEAD_RE)
        .map((t) => t.trim())
        .filter(Boolean)
    );
    const parsedArgs: Record<string, string> = {};
    for (const token of expandedTokens) {
      const m = KEY_VALUE_TOKEN_RE.exec(token);
      if (!m) {
        return { error: `Không hiểu tham số "${token}".\n${usageMsg}` };
      }
      const aliasKey = normalizeAsciiToken(m[1]).replace(/[^a-z0-9]/g, "");
      const targetField = SEPAY_SLASH_KEY_ALIASES[aliasKey];
      if (!targetField) {
        return { error: `Không hỗ trợ khóa "${m[1]}".\n${usageMsg}` };
      }
      parsedArgs[targetField] = m[2].trim();
    }
    if (Object.keys(parsedArgs).length === 0) {
      return { error: usageMsg };
    }
    return { args: parsedArgs };
  }

  if (!trimmed.includes("|")) {
    const modeCheck = normalizeReconciliationMode(trimmed);
    if (modeCheck.mode === "set") {
      return { args: { reconciliation_mode: modeCheck.value } };
    }
    return { error: usageMsg };
  }

  const parts = trimmed.split("|").map((p) => p.trim());
  const positionalArgs: Record<string, string> = {};
  if (parts[0]) positionalArgs.bank_name = parts[0];
  if (parts[1]) positionalArgs.account_number = parts[1];
  if (parts[2]) positionalArgs.prefix = parts[2];
  if (parts[3]) positionalArgs.api_key = parts[3];

  if (Object.keys(positionalArgs).length === 0) {
    return { error: usageMsg };
  }
  return { args: positionalArgs };
}
