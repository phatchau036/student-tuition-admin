/**
 * Bộ bảo vệ xác nhận 2 bước (2-Step Confirm Guard) cho Trợ lý AI & Zalo Bot.
 * File thuần độc lập (zero @/ hoặc DB imports) để chạy trực tiếp trong node:test.
 */

export interface PendingAiConfirmation {
  id: string;
  sessionKey: string;
  schoolId: string;
  toolName: string;
  args: Record<string, unknown>;
  summaryText: string;
  createdAt: number;
  expiresAt: number;
}

const CONFIRM_TTL_MS = 5 * 60 * 1000;

const CONFIRM_PHRASES = new Set([
  "ok",
  "okie",
  "oki",
  "okay",
  "uk",
  "u",
  "uh",
  "dong y",
  "xac nhan",
  "confirm",
  "yes",
  "y",
  "chac chan",
  "lam di",
  "thuc hien",
  "thuc hien di",
  "duyet",
  "dung roi",
  "dung roi lam di",
  "ok em",
  "ok nha",
  "ok nhe",
  "ok lam di",
  "ok xoa di",
  "ok luu di",
  "dong y nha",
  "dong y em",
  "xac nhan di",
  "trien khai",
  "tien hanh",
  "chot",
  "chot di",
  "chot nha",
  "xoa di",
]);

const CANCEL_PHRASES = new Set([
  "huy",
  "huy bo",
  "huy di",
  "cancel",
  "khong",
  "ko",
  "k",
  "no",
  "thoi",
  "dung",
  "bo qua",
  "dung lam",
  "khong xoa",
  "khong lam",
  "thoi dung lam",
  "huy nha",
]);

const globalConfirmStore = globalThis as typeof globalThis & {
  __aiPendingConfirmations?: Map<string, PendingAiConfirmation>;
};

function getConfirmationStore(): Map<string, PendingAiConfirmation> {
  if (!globalConfirmStore.__aiPendingConfirmations) {
    globalConfirmStore.__aiPendingConfirmations = new Map();
  }
  return globalConfirmStore.__aiPendingConfirmations;
}

function pruneExpired(store: Map<string, PendingAiConfirmation>, now: number): void {
  for (const [k, entry] of store.entries()) {
    if (entry.expiresAt <= now) {
      store.delete(k);
    }
  }
}

export function classifyConfirmationReply(rawText: string): "confirm" | "cancel" | "other" {
  const trimmed = String(rawText || "").trim();
  if (!trimmed || trimmed.length > 48) return "other";

  const normalized = trimmed
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/^[\s\p{P}\p{S}]+|[\s\p{P}\p{S}]+$/gu, "")
    .replace(/[\p{P}\p{S}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!normalized || normalized.length > 48) return "other";
  if (CONFIRM_PHRASES.has(normalized)) return "confirm";
  if (CANCEL_PHRASES.has(normalized)) return "cancel";
  return "other";
}

export function savePendingConfirmation(
  sessionKey: string,
  input: Omit<PendingAiConfirmation, "id" | "sessionKey" | "createdAt" | "expiresAt">,
  ttlMs: number = CONFIRM_TTL_MS
): PendingAiConfirmation {
  const store = getConfirmationStore();
  const now = Date.now();
  if (store.size > 300) {
    pruneExpired(store, now);
  }
  const entry: PendingAiConfirmation = {
    id: `conf-${now}-${Math.random().toString(36).slice(2, 7)}`,
    sessionKey,
    schoolId: input.schoolId,
    toolName: input.toolName,
    args: input.args,
    summaryText: input.summaryText,
    createdAt: now,
    expiresAt: now + Math.max(1, ttlMs),
  };
  store.set(sessionKey, entry);
  return entry;
}

export function getPendingConfirmation(sessionKey: string): PendingAiConfirmation | null {
  if (!sessionKey) return null;
  const store = getConfirmationStore();
  const entry = store.get(sessionKey);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    store.delete(sessionKey);
    return null;
  }
  return entry;
}

export function consumePendingConfirmation(sessionKey: string): PendingAiConfirmation | null {
  const entry = getPendingConfirmation(sessionKey);
  if (!entry) return null;
  getConfirmationStore().delete(sessionKey);
  return entry;
}

export function clearPendingConfirmation(sessionKey: string): void {
  if (!sessionKey) return;
  getConfirmationStore().delete(sessionKey);
}

export function formatConfirmationPrompt(params: {
  actionTitle: string;
  targetLabel: string;
  details: string[];
  warning?: string;
}): string {
  const lines = [
    "⚠️ YÊU CẦU XÁC NHẬN THAO TÁC",
    `• Hành động: ${params.actionTitle}`,
    `• Đối tượng: ${params.targetLabel}`,
  ];
  for (const detail of params.details) {
    const clean = String(detail || "").trim();
    if (clean) lines.push(`• ${clean}`);
  }
  if (params.warning && params.warning.trim()) {
    lines.push(`• Lưu ý: ${params.warning.trim()}`);
  }
  lines.push(
    "",
    '👉 Anh/Chị kiểm tra lại đúng ý chưa ạ? Nhắn "OK" (hoặc "Xác nhận") để em thực hiện ngay, hoặc nhắn "Hủy" để bỏ qua (hiệu lực 5 phút).'
  );
  return lines.join("\n");
}
