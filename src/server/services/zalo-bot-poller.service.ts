/**
 * zalo-bot-poller.service.ts - Tiến trình nền lắng nghe Zalo Bot 24/7 trên localhost (Long-polling).
 */
import { getDb, initDb } from "@/lib/db";
import { createLogger } from "@/lib/logger";
import { getErrorMessage } from "@/lib/errors";
import { getSchoolSettings } from "@/server/settings/schoolSettings";
import { sendZaloBotTextMessage } from "@/lib/zaloBot";
import {
  buildZaloBotApiUrl,
  createLinkedTimeoutSignal,
  extractZaloInboundMessages,
  isZaloTimeoutError,
  isZaloWebhookConflictError,
  parseZaloJsonResponse,
} from "@/lib/zaloBotPayload";
import {
  processZaloInboundMessage,
  sendZaloReplyChunks,
} from "@/server/services/zalo-bot-assistant.service";

const log = createLogger("api/zalo-bot/poller");

interface PollerRuntimeState {
  schoolId: string;
  schoolName: string;
  botToken: string;
  botName: string;
  adminChatId: string;
  stopped: boolean;
  abortController: AbortController | null;
  startedAt: string;
  handledCount: number;
  lastActivityAt: string | null;
  lastError: string | null;
}

export interface PollerPublicStatus {
  running: boolean;
  started_at: string | null;
  handled_count: number;
  last_activity_at: string | null;
  last_error: string | null;
}

const globalPollerStore = globalThis as typeof globalThis & {
  __zaloBotPollers?: Map<string, PollerRuntimeState>;
};

function getPollersMap(): Map<string, PollerRuntimeState> {
  if (!globalPollerStore.__zaloBotPollers) {
    globalPollerStore.__zaloBotPollers = new Map();
  }
  return globalPollerStore.__zaloBotPollers;
}

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function resolveSchoolAssistantConfig(schoolId: string): Promise<{
  schoolName: string;
  botToken: string;
  botName: string;
  adminChatId: string;
}> {
  await initDb();
  const db = getDb();
  const schoolCfg = await getSchoolSettings(schoolId);

  let schoolName = "Trung tâm";
  try {
    const scRes = await db.execute({
      sql: "SELECT name FROM schools WHERE id = ? LIMIT 1",
      args: [schoolId],
    });
    if (scRes.rows[0]?.name) {
      schoolName = String(scRes.rows[0].name).trim();
    }
  } catch {
    /* dùng tên mặc định */
  }

  let botToken = schoolCfg.zalo_bot_token.trim();
  let botName = schoolCfg.zalo_bot_name.trim() || schoolName;
  let adminChatId = schoolCfg.zalo_admin_chat_id.trim();

  if (schoolId === "school-default" && (!botToken || !adminChatId)) {
    const res = await db.execute(
      "SELECT key, value FROM settings WHERE key IN ('zalo_bot_token', 'zalo_admin_chat_id', 'zalo_bot_name')"
    );
    for (const r of res.rows) {
      const k = String(r.key);
      const v = String(r.value || "").trim();
      if (!botToken && k === "zalo_bot_token") botToken = v;
      if (!adminChatId && k === "zalo_admin_chat_id") adminChatId = v;
      if (!schoolCfg.zalo_bot_name && k === "zalo_bot_name" && v) botName = v;
    }
  }

  return { schoolName, botToken, botName, adminChatId };
}

async function runPollerLoop(state: PollerRuntimeState): Promise<void> {
  const map = getPollersMap();
  const chatQueues = new Map<string, Promise<void>>();
  let consecutiveConflicts = 0;
  log.info("Bắt đầu lắng nghe Trợ lý Zalo Bot (Local Poller)", { schoolId: state.schoolId });

  while (!state.stopped) {
    const cycleAbort = new AbortController();
    state.abortController = cycleAbort;
    const { signal, cleanup } = createLinkedTimeoutSignal(33000, cycleAbort.signal);

    try {
      const res = await fetch(buildZaloBotApiUrl(state.botToken, "getUpdates"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ timeout: 25 }),
        signal,
      });
      const data = await parseZaloJsonResponse(res);
      if (state.stopped) break;

      if (!data.ok) {
        if (isZaloTimeoutError(data)) {
          consecutiveConflicts = 0;
          state.lastError = null;
          continue;
        }
        if (isZaloWebhookConflictError(data)) {
          const descLower = String(data.description || "").toLowerCase();
          consecutiveConflicts += 1;
          if (descLower.includes("webhook") || consecutiveConflicts >= 3) {
            state.lastError =
              "Bot đang gắn Webhook nên chế độ Local bị tạm dừng. Hãy bấm 'Tắt Webhook (Dùng Local)'.";
            state.stopped = true;
            break;
          }
          state.lastError = `Zalo Bot API tạm xung đột phiên lắng nghe (${consecutiveConflicts}/3), đang thử kết nối lại...`;
          await sleepMs(2000);
          continue;
        }
        consecutiveConflicts = 0;
        state.lastError = String(
          data.description || `Lỗi từ Zalo Bot API (mã ${data.error_code ?? "?"})`
        );
        await sleepMs(3000);
        continue;
      }

      consecutiveConflicts = 0;
      state.lastError = null;
      const messages = extractZaloInboundMessages(data);
      for (const inbound of messages) {
        if (state.stopped) break;
        const chatKey = inbound.chatId.trim() || "__unknown__";
        const prevTask = chatQueues.get(chatKey) || Promise.resolve();
        const nextTask = prevTask
          .catch(() => {})
          .then(async () => {
            if (state.stopped) return;
            try {
              const outcome = await processZaloInboundMessage({
                schoolId: state.schoolId,
                schoolName: state.schoolName,
                botToken: state.botToken,
                botName: state.botName,
                adminChatId: state.adminChatId,
                inbound,
              });
              if (outcome.handled !== "duplicate_skipped") {
                state.handledCount += 1;
                state.lastActivityAt = new Date().toISOString();
              }
            } catch (err) {
              log.error("Lỗi xử lý tin nhắn đến trong poller:", { error: err });
              if (state.adminChatId && inbound.chatId.trim() === state.adminChatId.trim()) {
                await sendZaloReplyChunks(
                  state.botToken,
                  state.adminChatId.trim(),
                  "⚠️ Em gặp lỗi tạm thời khi xử lý tin nhắn vừa rồi, Anh/Chị vui lòng gửi lại giúp em nhé!"
                ).catch(() => {});
              }
            }
          })
          .finally(() => {
            if (chatQueues.get(chatKey) === nextTask) {
              chatQueues.delete(chatKey);
            }
          });
        chatQueues.set(chatKey, nextTask);
      }
    } catch (err: unknown) {
      if (state.stopped) break;
      const isTimeoutAbort =
        err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
      if (isTimeoutAbort) {
        continue;
      }
      state.lastError = getErrorMessage(err) || "Lỗi mạng khi polling Zalo Bot";
      await sleepMs(3000);
    } finally {
      cleanup();
      if (state.abortController === cycleAbort) {
        state.abortController = null;
      }
    }
  }

  if (map.get(state.schoolId) === state) {
    map.delete(state.schoolId);
  }
  log.info("Đã dừng Trợ lý Zalo Bot (Local Poller)", { schoolId: state.schoolId });
}

export function getZaloBotPollerStatus(schoolId: string): PollerPublicStatus {
  const targetId = schoolId || "school-default";
  const state = getPollersMap().get(targetId);
  if (!state || state.stopped) {
    return {
      running: false,
      started_at: null,
      handled_count: state?.handledCount ?? 0,
      last_activity_at: state?.lastActivityAt ?? null,
      last_error: state?.lastError ?? null,
    };
  }
  return {
    running: true,
    started_at: state.startedAt,
    handled_count: state.handledCount,
    last_activity_at: state.lastActivityAt,
    last_error: state.lastError,
  };
}

export function stopZaloBotPoller(schoolId: string): PollerPublicStatus {
  const targetId = schoolId || "school-default";
  const map = getPollersMap();
  const state = map.get(targetId);
  if (state) {
    state.stopped = true;
    state.abortController?.abort();
    map.delete(targetId);
  }
  return {
    running: false,
    started_at: null,
    handled_count: state?.handledCount ?? 0,
    last_activity_at: state?.lastActivityAt ?? null,
    last_error: null,
  };
}

/** Đồng bộ tức thì Admin Chat ID / Token / Bot Name mới vào Poller đang chạy mà không cần khởi động lại. */
export function syncRunningPollerConfig(
  schoolId: string,
  patch: { adminChatId?: string; botToken?: string; botName?: string }
): void {
  const targetId = schoolId || "school-default";
  const state = getPollersMap().get(targetId);
  if (!state || state.stopped) return;
  if (patch.adminChatId !== undefined) {
    state.adminChatId = patch.adminChatId.trim();
  }
  if (patch.botToken !== undefined && patch.botToken.trim()) {
    state.botToken = patch.botToken.trim();
  }
  if (patch.botName !== undefined && patch.botName.trim()) {
    state.botName = patch.botName.trim();
  }
}

export async function startZaloBotPoller(schoolId: string): Promise<{
  success: boolean;
  webhook_conflict?: boolean;
  message: string;
  status: PollerPublicStatus;
}> {
  const targetId = schoolId || "school-default";
  const cfg = await resolveSchoolAssistantConfig(targetId);

  if (!cfg.botToken) {
    return {
      success: false,
      message: "Chưa có Zalo Bot Token! Vui lòng nhập Token và bấm Kiểm tra & Kết nối trước.",
      status: getZaloBotPollerStatus(targetId),
    };
  }

  // Kiểm tra nhanh xem Bot có đang kẹt Webhook cũ không
  try {
    const infoRes = await fetch(buildZaloBotApiUrl(cfg.botToken, "getWebhookInfo"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(8000),
    });
    const infoData = await parseZaloJsonResponse(infoRes);
    const infoResult =
      infoData.result && typeof infoData.result === "object"
        ? (infoData.result as Record<string, unknown>)
        : null;
    if (infoData.ok && infoResult && typeof infoResult.url === "string" && infoResult.url.trim()) {
      return {
        success: false,
        webhook_conflict: true,
        message:
          "Bot đang bật Webhook cũ nên chưa thể chạy Trợ lý chế độ Local. Hãy bấm 'Tắt Webhook (Dùng Local)' trước!",
        status: getZaloBotPollerStatus(targetId),
      };
    }
  } catch {
    /* Nếu lỗi mạng khi check info, vẫn cho phép vòng polling tự kiểm tra tiếp */
  }

  stopZaloBotPoller(targetId);

  const state: PollerRuntimeState = {
    schoolId: targetId,
    schoolName: cfg.schoolName,
    botToken: cfg.botToken,
    botName: cfg.botName,
    adminChatId: cfg.adminChatId,
    stopped: false,
    abortController: null,
    startedAt: new Date().toISOString(),
    handledCount: 0,
    lastActivityAt: null,
    lastError: null,
  };

  getPollersMap().set(targetId, state);
  void runPollerLoop(state);

  // Chỉ bắn tin chào kích hoạt khi Admin đã cấu hình sẵn Chat ID; nếu chưa có, Bot sẽ tự trả Chat ID khi Admin bấm Quan tâm / nhắn 'Hi'.
  if (cfg.adminChatId) {
    setTimeout(() => {
      if (state.stopped) return;
      void sendZaloBotTextMessage(
        cfg.botToken,
        cfg.adminChatId,
        `🤖 Trợ lý Admin (${cfg.schoolName}) đã bật chế độ lắng nghe trực tiếp trên Local!\nGửi /menu để xem danh sách lệnh tra cứu & điều khiển ngay trên Zalo.`
      ).catch(() => {});
    }, 250);
  }

  return {
    success: true,
    message: cfg.adminChatId
      ? "Đã bật Trợ lý Admin qua Zalo (Local)! Bạn có thể mở Zalo nhắn /menu hoặc hỏi doanh thu/công nợ ngay."
      : "Đã bật Bot lắng nghe 24/7! Hãy mở Zalo bấm Quan tâm hoặc nhắn 'Hi' cho Bot — Bot sẽ tự gửi mã Chat ID về để bạn copy dán vào ô Admin Chat ID.",
    status: getZaloBotPollerStatus(targetId),
  };
}
