export const ZALO_BOT_BASE_URL = "https://bot-api.zaloplatforms.com";
export const ZALO_MAX_TEXT_LENGTH = 2000;

export interface ParsedZaloInboundMessage {
  chatId: string;
  fromName: string;
  text: string;
  date: number;
  eventName?: string;
}

export interface RecentZaloChatItem {
  chat_id: string;
  from_name: string;
  text: string;
  date: number;
}

export function buildZaloBotApiUrl(token: string, method: string): string {
  return `${ZALO_BOT_BASE_URL}/bot${token.trim()}/${method}`;
}

export function truncateZaloText(text: string): string {
  return String(text || "")
    .trim()
    .slice(0, ZALO_MAX_TEXT_LENGTH);
}

export function isLocalhostUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "https:") {
      return true;
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host.startsWith("127.") ||
      host === "::1" ||
      host === "[::1]" ||
      host === "0.0.0.0" ||
      host.endsWith(".local")
    ) {
      return true;
    }
    if (host.startsWith("10.") || host.startsWith("192.168.")) {
      return true;
    }
    const match172 = /^172\.(\d+)\./.exec(host);
    if (match172) {
      const secondOctet = Number(match172[1]);
      if (secondOctet >= 16 && secondOctet <= 31) {
        return true;
      }
    }
    return false;
  } catch {
    return true;
  }
}

function asRecord(val: unknown): Record<string, unknown> | null {
  if (val && typeof val === "object" && !Array.isArray(val)) {
    return val as Record<string, unknown>;
  }
  return null;
}

function pickNonEmptyString(values: unknown[]): string {
  for (const val of values) {
    if (val === null || val === undefined) continue;
    const str = String(val).trim();
    if (str && str !== "undefined" && str !== "null") {
      return str;
    }
  }
  return "";
}

function normalizeTimestampMs(rawDate: unknown, fallbackNow: number): number {
  const num = Number(rawDate ?? 0);
  if (!Number.isFinite(num) || num <= 0) {
    return fallbackNow;
  }
  return num < 1e12 ? Math.round(num * 1000) : Math.round(num);
}

export function extractZaloInboundMessages(payload: unknown): ParsedZaloInboundMessage[] {
  const root = asRecord(payload);
  const unwrapped = root && root.result !== undefined ? root.result : payload;

  const items: Record<string, unknown>[] = [];
  if (Array.isArray(unwrapped)) {
    for (const entry of unwrapped) {
      const rec = asRecord(entry);
      if (rec) items.push(rec);
    }
  } else {
    const single = asRecord(unwrapped);
    if (single) items.push(single);
  }

  if (items.length === 0) return [];

  const results: ParsedZaloInboundMessage[] = [];
  const fallbackNow = Date.now();

  for (const item of items) {
    const msg = asRecord(item.message) || asRecord(item.edited_message) || item;
    const msgChat = asRecord(msg.chat);
    const itemChat = asRecord(item.chat);
    const msgFrom = asRecord(msg.from);
    const itemFrom = asRecord(item.from);
    const itemSender = asRecord(item.sender);
    const msgSender = asRecord(msg.sender);
    const itemFollower = asRecord(item.follower);
    const itemUser = asRecord(item.user);

    const chatId = pickNonEmptyString([
      msgChat?.id,
      itemChat?.id,
      msgFrom?.id,
      itemFrom?.id,
      itemSender?.id,
      msgSender?.id,
      itemFollower?.id,
      itemUser?.id,
    ]);
    if (!chatId) continue;

    const fromObj =
      msgFrom || itemFrom || itemSender || msgSender || itemFollower || itemUser || {};
    const fullName = [fromObj.first_name, fromObj.last_name]
      .map((part) => (part === null || part === undefined ? "" : String(part).trim()))
      .filter(Boolean)
      .join(" ");

    const fromName =
      pickNonEmptyString([
        fromObj.display_name,
        fullName,
        fromObj.account_name,
        fromObj.name,
        fromObj.username,
      ]) || "Người dùng Zalo";

    const text = pickNonEmptyString([msg.text, item.text, msg.caption, item.caption]);
    const date = normalizeTimestampMs(msg.date ?? item.date, fallbackNow);
    const eventName =
      typeof item.event_name === "string" && item.event_name.trim()
        ? item.event_name.trim()
        : undefined;

    results.push({
      chatId,
      fromName,
      text,
      date,
      ...(eventName ? { eventName } : {}),
    });
  }

  return results;
}

function isGenericZaloName(name: string): boolean {
  const trimmed = name.trim();
  return !trimmed || trimmed === "Người dùng Zalo" || trimmed === "Người dùng";
}

export function dedupeRecentZaloChats(chats: RecentZaloChatItem[]): RecentZaloChatItem[] {
  const byChatId = new Map<string, RecentZaloChatItem>();

  for (const raw of chats) {
    const chatId = String(raw.chat_id || "").trim();
    if (!chatId) continue;

    const incoming: RecentZaloChatItem = {
      chat_id: chatId,
      from_name: String(raw.from_name || "").trim() || "Người dùng Zalo",
      text: String(raw.text || "").trim(),
      date: Number(raw.date || 0) || 0,
    };

    const existing = byChatId.get(chatId);
    if (!existing) {
      byChatId.set(chatId, incoming);
      continue;
    }

    const incomingIsNewer = incoming.date > existing.date;
    const newer = incomingIsNewer ? incoming : existing;
    const older = incomingIsNewer ? existing : incoming;

    const resolvedName = !isGenericZaloName(newer.from_name)
      ? newer.from_name
      : !isGenericZaloName(older.from_name)
        ? older.from_name
        : newer.from_name || "Người dùng Zalo";

    byChatId.set(chatId, {
      chat_id: chatId,
      from_name: resolvedName,
      text: newer.text || older.text || "",
      date: newer.date,
    });
  }

  return Array.from(byChatId.values()).sort((a, b) => b.date - a.date);
}

export function isZaloTimeoutError(
  data: { error_code?: unknown; description?: unknown } | null | undefined
): boolean {
  if (!data) return false;
  if (Number(data.error_code) === 408) return true;
  const desc = String(data.description || "").toLowerCase();
  return desc.includes("timeout") || desc.includes("no update");
}

export function isZaloWebhookConflictError(
  data: { error_code?: unknown; description?: unknown } | null | undefined
): boolean {
  if (!data) return false;
  if (Number(data.error_code) === 409) return true;
  const desc = String(data.description || "").toLowerCase();
  return desc.includes("webhook");
}

export function formatReplyForZalo(markdownText: string): string {
  const raw = String(markdownText || "").replace(/\r\n/g, "\n");
  if (!raw.trim()) return "";

  return raw
    .replace(/```[a-zA-Z0-9_-]*\n?/g, "")
    .replace(/```/g, "")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, "$1 ($2)")
    .replace(/\*\*([^*\n]+)\*\*/g, "$1")
    .replace(/__([^_\n]+)__/g, "$1")
    .replace(/`([^`\n]+)`/g, "$1")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function splitZaloMessageChunks(text: string, maxLen = 1900): string[] {
  const clean = String(text || "").trim();
  if (!clean) return [];

  const limit = Math.max(200, Math.floor(maxLen));
  const chunks: string[] = [];
  let remaining = clean;

  while (remaining.length > limit) {
    const slice = remaining.slice(0, limit);
    const minBreak = Math.floor(limit * 0.4);

    let cut = slice.lastIndexOf("\n\n");
    if (cut < minBreak) {
      cut = slice.lastIndexOf("\n");
    }
    if (cut < minBreak) {
      cut = slice.lastIndexOf(" ");
    }
    if (cut <= 0) {
      cut = limit;
    }

    const head = remaining.slice(0, cut).trim();
    if (head) {
      chunks.push(head);
    }
    remaining = remaining.slice(cut).trimStart();
  }

  if (remaining.trim()) {
    chunks.push(remaining.trim());
  }

  return chunks;
}

export interface ParsedSlashCommand {
  command: string;
  rawArgs: string;
}

export function parseZaloAdminSlashCommand(rawText: string): ParsedSlashCommand | null {
  const trimmed = String(rawText || "").trim();
  if (!trimmed) return null;

  const lower = trimmed.toLowerCase();
  if (
    lower === "menu" ||
    lower === "help" ||
    lower === "hướng dẫn" ||
    lower === "huong dan" ||
    lower === "?"
  ) {
    return { command: "menu", rawArgs: "" };
  }

  const slashMatch = /^\/([^\s@]+)(?:@\S+)?(?:\s+([\s\S]*))?$/.exec(trimmed);
  if (!slashMatch) {
    return null;
  }

  return {
    command: slashMatch[1].toLowerCase(),
    rawArgs: (slashMatch[2] || "").trim(),
  };
}

export async function parseZaloJsonResponse(res: Response): Promise<Record<string, unknown>> {
  try {
    const raw = await res.text();
    if (!raw) {
      return {
        ok: false,
        description: `Phản hồi rỗng từ Zalo Bot API (HTTP ${res.status})`,
        error_code: res.status,
      };
    }
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return {
      ok: false,
      description: `Zalo Bot API trả về phản hồi không hợp lệ (HTTP ${res.status})`,
      error_code: res.status,
    };
  }
}

export function createLinkedTimeoutSignal(
  ms: number,
  parentSignal?: AbortSignal
): { signal: AbortSignal; cleanup: () => void } {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort(new DOMException("The operation timed out.", "TimeoutError"));
  }, ms);

  const onParentAbort = () => {
    controller.abort(parentSignal?.reason);
  };

  if (parentSignal) {
    if (parentSignal.aborted) {
      clearTimeout(timer);
      controller.abort(parentSignal.reason);
    } else {
      parentSignal.addEventListener("abort", onParentAbort, { once: true });
    }
  }

  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer);
      if (parentSignal) {
        parentSignal.removeEventListener("abort", onParentAbort);
      }
    },
  };
}

/**
 * Xác định có nên tự động gửi tin nhắn chào kèm Chat ID cho người dùng chưa phải Admin hay không
 * (khi bấm Quan tâm/Theo dõi, nhấn Bắt đầu /start, nhắn tin lần đầu hoặc hỏi lấy Chat ID).
 */
export function shouldSendZaloChatIdWelcome(params: {
  userText: string;
  eventName?: string;
  isFirstInteraction: boolean;
}): boolean {
  const evt = String(params.eventName || "")
    .trim()
    .toLowerCase();
  if (evt.includes("unfollow")) {
    return false;
  }
  if (evt && /(?:follow|start|subscribe)/i.test(evt)) {
    return true;
  }
  if (params.isFirstInteraction) {
    return true;
  }
  const trimmed = String(params.userText || "").trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/")) return true;

  const lower = trimmed.toLowerCase();
  if (/(?:^|[\s.,!?])(?:hi|hello|chào|chao|alo)(?=$|[\s.,!?])/i.test(lower)) {
    return true;
  }
  return ["id", "chatid", "chat id", "mã", "ma"].includes(lower);
}

/**
 * Chuẩn hóa & kiểm tra mã Zalo Chat ID người dùng nhập (Admin / Giáo viên / Phụ huynh).
 * Chặn nhầm lẫn phổ biến khi dán Số điện thoại di động thay vì Chat ID của Zalo Bot.
 */
export function parseZaloChatIdInput(rawInput: unknown): {
  ok: boolean;
  chatId: string | null;
  error?: string;
} {
  if (rawInput === null || rawInput === undefined) {
    return { ok: true, chatId: null };
  }
  const trimmed = String(rawInput)
    .trim()
    .replace(/^(?:mã\s*)?chat\s*id\s*[:=-]\s*/i, "")
    .trim();
  if (!trimmed) {
    return { ok: true, chatId: null };
  }

  const digitsOnly = trimmed.replace(/[\s.()-]/g, "").replace(/^\+/, "");
  if (/^(?:0[35789]\d{8}|84[35789]\d{8})$/.test(digitsOnly)) {
    return {
      ok: false,
      chatId: null,
      error:
        "Đây là số điện thoại, không phải Zalo Chat ID! Vui lòng mở Zalo bấm Quan tâm hoặc nhắn tin cho Bot để nhận mã Chat ID rồi dán vào.",
    };
  }

  if (!/^[a-zA-Z0-9_.-]{6,128}$/.test(trimmed)) {
    return {
      ok: false,
      chatId: null,
      error:
        "Mã Zalo Chat ID không hợp lệ (chỉ gồm chữ/số từ 6 ký tự trở lên, không chứa khoảng trắng). Vui lòng sao chép đúng mã Chat ID từ Zalo Bot.",
    };
  }

  return { ok: true, chatId: trimmed };
}
