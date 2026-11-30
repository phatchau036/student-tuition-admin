/**
 * Chuẩn hóa, kiểm tra và phân tích tham số Zalo Chat ID cho Trợ lý AI & Zalo Bot.
 * Giữ file thuần độc lập (không import @/) để chạy trực tiếp trong node:test.
 */

export type ParsedZaloChatIdResult =
  | { mode: "omit" }
  | { mode: "clear"; value: null }
  | { mode: "set"; value: string }
  | { mode: "invalid"; reason: string };

export type ParsedPhoneResult =
  | { mode: "empty" }
  | { mode: "valid"; phone: string; digits: string }
  | { mode: "zalo_chat_id"; chatId: string }
  | { mode: "invalid"; reason: string };

export type ResolvedPhoneField = { mode: "omit" } | { mode: "set"; phone: string; digits: string };

export type ResolvedPhoneAndZaloResult =
  | {
      ok: true;
      phone: ResolvedPhoneField;
      zaloChatId: ParsedZaloChatIdResult;
      redirectedFromPhone: boolean;
    }
  | {
      ok: false;
      error: string;
    };

const CLEAR_ZALO_SENTINELS = new Set([
  "clear",
  "none",
  "null",
  "remove",
  "unlink",
  "xoa",
  "go",
  "huy",
  "bo",
  "rong",
  "chua co",
  "khong co",
  "chua lien ket",
]);

const SELF_ZALO_SENTINELS = new Set(["me", "toi", "cuatoi", "cua toi", "cua_toi", "admin", "self"]);

function normalizeAsciiToken(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function stripMatchingOuterQuotes(raw: string): string {
  let s = raw.trim();
  const quotePairs = ["`", '"', "'"];
  let changed = true;
  while (changed && s.length >= 2) {
    changed = false;
    for (const q of quotePairs) {
      if (s.startsWith(q) && s.endsWith(q)) {
        s = s.slice(1, -1).trim();
        changed = true;
        break;
      }
    }
  }
  return s;
}

export function parseZaloChatIdInput(raw: unknown): ParsedZaloChatIdResult {
  if (raw === undefined) {
    return { mode: "omit" };
  }
  if (raw === null) {
    return { mode: "clear", value: null };
  }

  const cleaned = stripMatchingOuterQuotes(String(raw));
  if (!cleaned) {
    return { mode: "clear", value: null };
  }

  const asciiToken = normalizeAsciiToken(cleaned);
  if (CLEAR_ZALO_SENTINELS.has(asciiToken)) {
    return { mode: "clear", value: null };
  }

  if (/\s/.test(cleaned) || cleaned.length > 128) {
    return {
      mode: "invalid",
      reason:
        "Zalo Chat ID không hợp lệ (không được chứa khoảng trắng và tối đa 128 ký tự). Vui lòng nhập đúng mã Chat ID Zalo.",
    };
  }

  return { mode: "set", value: cleaned };
}

export function parseSetChatIdSlashArgs(
  rawArgs: string,
  senderChatId?: string
): { studentQuery: string; zaloChatId: string } | { error: string } {
  const trimmed = String(rawArgs || "").trim();
  if (!trimmed) {
    return {
      error:
        "Cú pháp: /setchatid <Tên/Mã HS> | <Chat ID | toi | xoa>\nVí dụ: /setchatid HS01 | 246845883529197922\nHoặc: /setchatid Minh Khang | toi",
    };
  }

  let studentQuery = "";
  let rawTarget = "";

  const pipeIdx = trimmed.indexOf("|");
  if (pipeIdx !== -1) {
    studentQuery = trimmed.slice(0, pipeIdx).trim();
    rawTarget = trimmed.slice(pipeIdx + 1).trim();
    if (!studentQuery || !rawTarget) {
      return {
        error:
          "Thiếu tên/mã học sinh hoặc mã Zalo Chat ID.\nCú pháp: /setchatid <Tên/Mã HS> | <Chat ID | toi | xoa>",
      };
    }
  } else {
    const spaceMatch = /^(.+?)\s+(\S+)$/.exec(trimmed);
    if (!spaceMatch) {
      return {
        error:
          "Thiếu mã Zalo Chat ID cần gắn.\nCú pháp: /setchatid <Tên/Mã HS> | <Chat ID | toi | xoa>\nVí dụ: /setchatid HS01 246845883529197922",
      };
    }
    studentQuery = spaceMatch[1].trim();
    rawTarget = spaceMatch[2].trim();
  }

  const cleanTarget = stripMatchingOuterQuotes(rawTarget);
  const targetToken = normalizeAsciiToken(cleanTarget);

  if (SELF_ZALO_SENTINELS.has(targetToken)) {
    const selfChatId = String(senderChatId || "").trim();
    if (!selfChatId) {
      return {
        error:
          "Không xác định được Zalo Chat ID hiện tại của bạn để gắn tự động. Vui lòng nhập trực tiếp mã Chat ID.",
      };
    }
    return { studentQuery, zaloChatId: selfChatId };
  }

  const parsed = parseZaloChatIdInput(rawTarget);
  if (parsed.mode === "clear") {
    return { studentQuery, zaloChatId: "" };
  }
  if (parsed.mode === "set") {
    return { studentQuery, zaloChatId: parsed.value };
  }
  if (parsed.mode === "invalid") {
    return { error: parsed.reason };
  }

  return {
    error: "Vui lòng nhập đúng mã Zalo Chat ID cần gắn cho học sinh.",
  };
}

/**
 * Nhận diện chuỗi có dạng mã Zalo Chat ID thay vì số điện thoại thông thường
 * (VD: mã hex 20 ký tự '0277a920c77f2e21776e', ID số >= 15 chữ số '246845883529197922', hoặc tiền tố u_/zalo_).
 */
export function isLikelyZaloChatId(raw: unknown): boolean {
  const cleaned = stripMatchingOuterQuotes(String(raw ?? ""));
  if (!cleaned || /\s/.test(cleaned) || cleaned.length > 128) {
    return false;
  }
  if (/^[0-9a-f]{12,64}$/i.test(cleaned) && /[a-f]/i.test(cleaned) && /\d/.test(cleaned)) {
    return true;
  }
  if (/^\d{15,32}$/.test(cleaned)) {
    return true;
  }
  if (/^(?:u|user|zalo|chat)[_-][a-z0-9._:-]{3,120}$/i.test(cleaned)) {
    return true;
  }
  return false;
}

/**
 * Kiểm tra tham số số điện thoại đầu vào, phân biệt rõ SĐT thật với mã Zalo Chat ID bị truyền nhầm.
 */
export function validatePhoneInput(raw: unknown): ParsedPhoneResult {
  if (raw === undefined || raw === null) {
    return { mode: "empty" };
  }
  const cleaned = stripMatchingOuterQuotes(String(raw));
  if (!cleaned) {
    return { mode: "empty" };
  }
  if (isLikelyZaloChatId(cleaned)) {
    return { mode: "zalo_chat_id", chatId: cleaned };
  }
  if (/\p{L}/u.test(cleaned)) {
    return {
      mode: "invalid",
      reason:
        "Số điện thoại không hợp lệ (không được chứa chữ cái). Nếu đây là mã Zalo Chat ID, vui lòng truyền vào trường zalo_chat_id thay vì ô SĐT.",
    };
  }
  const digits = cleaned.replace(/\D/g, "");
  if (/^[+\d\s.()-]+$/.test(cleaned) && digits.length >= 8 && digits.length <= 13) {
    return { mode: "valid", phone: cleaned, digits };
  }
  return {
    mode: "invalid",
    reason: "Số điện thoại không hợp lệ (cần từ 8 đến 13 chữ số, không chứa chữ cái).",
  };
}

/**
 * Chuẩn hóa đồng thời `phone` và `zalo_chat_id`; tự chuyển hướng an toàn nếu `phone` nhận nhầm Chat ID
 * và `zalo_chat_id` đang bỏ trống, ngăn tuyệt đối việc ghi đè mã Zalo Chat ID vào cột SĐT.
 */
export function resolvePhoneAndZaloChatIdArgs(
  rawPhone: unknown,
  rawZaloChatId: unknown
): ResolvedPhoneAndZaloResult {
  const phoneRes = validatePhoneInput(rawPhone);
  const zaloRes = parseZaloChatIdInput(rawZaloChatId);

  if (zaloRes.mode === "invalid") {
    return { ok: false, error: zaloRes.reason };
  }
  if (phoneRes.mode === "invalid") {
    return { ok: false, error: phoneRes.reason };
  }
  if (phoneRes.mode === "zalo_chat_id") {
    if (zaloRes.mode === "omit") {
      return {
        ok: true,
        phone: { mode: "omit" },
        zaloChatId: { mode: "set", value: phoneRes.chatId },
        redirectedFromPhone: true,
      };
    }
    if (zaloRes.mode === "set" && zaloRes.value === phoneRes.chatId) {
      return {
        ok: true,
        phone: { mode: "omit" },
        zaloChatId: zaloRes,
        redirectedFromPhone: false,
      };
    }
    return {
      ok: false,
      error: `Giá trị "${phoneRes.chatId}" là mã Zalo Chat ID, không phải số điện thoại. Vui lòng giữ nguyên số điện thoại thật và chỉ truyền mã Chat ID vào trường zalo_chat_id.`,
    };
  }
  if (phoneRes.mode === "valid") {
    return {
      ok: true,
      phone: { mode: "set", phone: phoneRes.phone, digits: phoneRes.digits },
      zaloChatId: zaloRes,
      redirectedFromPhone: false,
    };
  }
  return {
    ok: true,
    phone: { mode: "omit" },
    zaloChatId: zaloRes,
    redirectedFromPhone: false,
  };
}

const GENERIC_NON_STUDENT_ASCII = new Set([
  "nay",
  "do",
  "kia",
  "phu huynh",
  "phu huynh nay",
  "hoc sinh",
  "hs",
  "be",
  "toi",
  "minh",
  "ban",
  "em",
  "anh",
  "chi",
  "admin",
  "bot",
  "la",
  "ten",
  "ten la",
  "di",
  "nhe",
  "nha",
  "giup",
  "gium",
  "dum",
  "voi",
]);

const TRAILING_STUDENT_FILLER_RE =
  /\s+(?:(?:giúp|giùm|dùm|cho|với)\s+(?:tôi|mình|em|anh|chị)|đi|nhé|nha|ạ|với|giúp|giùm|dùm|á|à|đây|này|kia|luôn|ngay|nhanh|tôi|mình|nhỉ|là|zalo\s*id|chat\s*id|zaloid|chatid)$/i;

function cleanExtractedStudentQuery(rawCandidate: string, zaloChatId: string): string {
  const escapedId = zaloChatId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  let s = rawCandidate
    .replace(new RegExp(escapedId, "gi"), " ")
    .replace(/^[\s:："'`“”‘’.,;|()-]+/, "")
    .replace(/[\s:："'`“”‘’.,;|()-]+$/, "")
    .replace(/^(?:tên(?:\s+là)?|là)\s+/i, "")
    .replace(/\s+/g, " ")
    .trim();

  let prev = "";
  while (s && s !== prev) {
    prev = s;
    s = s
      .replace(TRAILING_STUDENT_FILLER_RE, "")
      .replace(/[\s:："'`“”‘’.,;|()-]+$/, "")
      .trim();
  }

  if (!s || s.length < 2 || s.length > 60) return "";
  if (GENERIC_NON_STUDENT_ASCII.has(normalizeAsciiToken(s))) return "";
  return s;
}

/**
 * Bóc tách an toàn ý định gắn Zalo Chat ID cho học sinh từ câu tiếng Việt tự nhiên của Admin
 * (dùng làm fast-path chính xác trên Zalo và fallback khi tắt AI), trả `null` nếu câu không rõ ràng
 * hoặc có yêu cầu chỉnh sửa trường khác / đối tượng giáo viên.
 */
export function extractNaturalSetZaloChatIdIntent(
  rawText: string,
  senderChatId?: string
): { studentQuery: string; zaloChatId: string } | null {
  const strippedWelcome = String(rawText || "")
    .replace(
      /\(?\s*bạn\s+có\s+thể\s+gửi\s+mã\s+chat\s*id\s+này\s+cho\s+trung\s+tâm\s+để\s+nhận\s+thông\s+báo\s+học\s+phí\s+và\s+lịch\s+học\s+tự\s+động\s+qua\s+zalo\.?\s*\)?/gi,
      " "
    )
    .replace(/chat\s*id\s+của\s+bạn\s+là\s*:/gi, "chat id:")
    .trim();
  if (!strippedWelcome) return null;

  const ascii = normalizeAsciiToken(strippedWelcome);
  const nfcLower = strippedWelcome.normalize("NFC").toLowerCase();

  const hasZaloKeyword =
    /\b(?:zalo\s*(?:chat\s*)?id|zaloid|chat\s*id|chatid|zalo\s*chat|gan\s*bot|cai\s*bot|lien\s*ket\s*bot|gan\s*zalo|cai\s*zalo|set\s*zalo|setchatid)\b/.test(
      ascii
    );
  const hasBindAction =
    /\b(?:cai|gan|set|them|cap nhat|lien ket|ket noi|doi|sua|bo sung)\b/.test(ascii) ||
    /\b(?:day la|la)\s+(?:zalo\s*(?:chat\s*)?id|zaloid|chat\s*id|chatid)\b/.test(ascii);
  if (!hasZaloKeyword || !hasBindAction) return null;

  const hasTopicDisqualifier =
    /\b(?:giao vien|gv|nhan vien|tai khoan|sepay|sdt|so dien thoai|trinh do|hoc phi|chiet khau|giam gia|lich hoc|bao luu|nghi hoc|diem danh)\b/.test(
      ascii
    );
  const hasUnlinkOrSensitiveVerb =
    /\b(?:xóa|gỡ|hủy|khóa|mật khẩu|clear|unlink|remove|delete|reset)\b/i.test(nfcLower) ||
    /\b(?:xoa|huy|khoa|mat khau|clear|unlink|remove|delete)\b/.test(ascii) ||
    /\bgo\s+(?:zalo|chat|bot|id|lien ket)\b/.test(ascii);
  if (hasTopicDisqualifier || hasUnlinkOrSensitiveVerb) return null;

  if (
    /\?\s*$/.test(ascii) ||
    /\b(?:co phai|phai khong|la gi|la ai|chua\?|duoc chua|xong chua)\b/.test(ascii)
  ) {
    return null;
  }

  const rawTokens = strippedWelcome
    .split(/[\s,;|()[\]"'`]+/)
    .map((t) => t.replace(/^[.:!?]+|[.:!?]+$/g, ""))
    .filter(Boolean);

  const hasStandalonePhone = rawTokens.some((tok) => validatePhoneInput(tok).mode === "valid");
  if (hasStandalonePhone) return null;

  let candidates = Array.from(new Set(rawTokens.filter((tok) => isLikelyZaloChatId(tok))));
  const cleanSender = String(senderChatId || "").trim();
  if (candidates.length > 1 && cleanSender) {
    candidates = candidates.filter((c) => c !== cleanSender);
  }
  if (candidates.length !== 1) return null;
  const zaloChatId = candidates[0];

  const codeMatch = /\b(HS[-_]?\d+)\b/i.exec(strippedWelcome);
  if (codeMatch?.[1]) {
    return { studentQuery: codeMatch[1].toUpperCase(), zaloChatId };
  }

  const linePatterns: RegExp[] = [
    /(?:cho|của)\s+(?:phụ huynh\s+(?:của\s+)?)?(?:học sinh|hs|bé|bạn|em)\s+([^\n,.!?;:]+)/gi,
    /(?:phụ huynh\s+của|chat\s*id\s+của|zalo(?:\s*chat)?\s*id\s+của)\s+(?:học sinh|hs|bé|bạn|em)?\s*([^\n,.!?;:]+)/gi,
    /\bcho\s+([^\n,.!?;:]+)/gi,
  ];

  for (const regex of linePatterns) {
    for (const match of strippedWelcome.matchAll(regex)) {
      const cleaned = cleanExtractedStudentQuery(match[1] || "", zaloChatId);
      if (cleaned) {
        return { studentQuery: cleaned, zaloChatId };
      }
    }
  }

  return null;
}
