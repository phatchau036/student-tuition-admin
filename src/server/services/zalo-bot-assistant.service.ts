/**
 * zalo-bot-assistant.service.ts - Bộ xử lý tin nhắn đến hợp nhất (Webhook & Local Poller).
 */
import { getDb, initDb } from "@/lib/db";
import { askAiAssistant, getAiConfig } from "@/lib/aiBrain";
import { executeAiAdminTool } from "@/lib/aiTools";
import { findStudentInSchool } from "@/lib/aiToolsQuery";
import { extractNaturalSetZaloChatIdIntent } from "@/lib/aiZaloChatId";
import {
  classifyConfirmationReply,
  clearPendingConfirmation,
  consumePendingConfirmation,
  getPendingConfirmation,
} from "@/lib/aiConfirmGuard";
import { createLogger } from "@/lib/logger";
import type { DbRow } from "@/lib/types";
import { sendZaloBotTextMessage } from "@/lib/zaloBot";
import {
  formatReplyForZalo,
  ParsedZaloInboundMessage,
  shouldSendZaloChatIdWelcome,
  splitZaloMessageChunks,
} from "@/lib/zaloBotPayload";
import {
  tryHandleZaloAdminFallbackIntent,
  tryHandleZaloAdminSlashCommand,
} from "@/lib/zaloAssistantCommands";

const log = createLogger("api/zalo-bot/assistant");

interface ConversationEntry {
  turns: Array<{ role: "user" | "assistant"; content: string }>;
  updatedAt: number;
}

const HISTORY_TTL_MS = 30 * 60 * 1000;
const DEDUPE_TTL_MS = 10 * 1000;

const globalStore = globalThis as typeof globalThis & {
  __zaloAdminHistory?: Map<string, ConversationEntry>;
  __zaloInboundDedupe?: Map<string, number>;
};

function getHistoryMap(): Map<string, ConversationEntry> {
  if (!globalStore.__zaloAdminHistory) {
    globalStore.__zaloAdminHistory = new Map();
  }
  return globalStore.__zaloAdminHistory;
}

function getDedupeMap(): Map<string, number> {
  if (!globalStore.__zaloInboundDedupe) {
    globalStore.__zaloInboundDedupe = new Map();
  }
  return globalStore.__zaloInboundDedupe;
}

function isRecentlyProcessed(sig: string): boolean {
  const map = getDedupeMap();
  const now = Date.now();
  if (map.size > 300) {
    for (const [k, exp] of map.entries()) {
      if (exp < now) map.delete(k);
    }
  }
  const existingExp = map.get(sig);
  if (existingExp && existingExp > now) {
    return true;
  }
  map.set(sig, now + DEDUPE_TTL_MS);
  return false;
}

function getConversationHistory(
  key: string
): Array<{ role: "user" | "assistant"; content: string }> {
  const map = getHistoryMap();
  const entry = map.get(key);
  if (!entry) return [];
  if (Date.now() - entry.updatedAt > HISTORY_TTL_MS) {
    map.delete(key);
    return [];
  }
  return entry.turns;
}

function appendConversationTurns(key: string, userMsg: string, assistantMsg: string): void {
  const map = getHistoryMap();
  const existing = getConversationHistory(key);
  const next = [
    ...existing,
    { role: "user" as const, content: userMsg },
    { role: "assistant" as const, content: assistantMsg },
  ].slice(-8);
  map.set(key, { turns: next, updatedAt: Date.now() });
}

export async function sendZaloReplyChunks(
  botToken: string,
  chatId: string,
  replyText: string
): Promise<boolean> {
  const formatted = formatReplyForZalo(replyText);
  const chunks = splitZaloMessageChunks(formatted, 1900);
  if (chunks.length === 0) return false;

  let allOk = true;
  for (const chunk of chunks) {
    const res = await sendZaloBotTextMessage(botToken, chatId, chunk);
    if (!res.ok) {
      allOk = false;
      log.warn("Gửi phản hồi Zalo chunk thất bại", {
        chatId,
        error_code: res.error_code,
        description: res.description,
      });
    }
  }
  return allOk;
}

export interface ProcessZaloInboundParams {
  schoolId: string;
  schoolName: string;
  botToken: string;
  botName: string;
  adminChatId: string;
  inbound: ParsedZaloInboundMessage;
  alreadyStored?: boolean;
}

export async function processZaloInboundMessage(params: ProcessZaloInboundParams): Promise<{
  handled: string;
  mode?: string;
}> {
  await initDb();
  const db = getDb();
  const { schoolId, schoolName, botToken, botName, adminChatId, inbound, alreadyStored } = params;

  const chatId = inbound.chatId.trim();
  const userText = inbound.text.trim();
  const senderName = inbound.fromName.trim() || "Người dùng";

  const sig = `${schoolId}|${chatId}|${userText}|${inbound.eventName || ""}|${inbound.date}`;
  if (isRecentlyProcessed(sig)) {
    return { handled: "duplicate_skipped" };
  }

  // Kiểm tra đây có phải lần tương tác đầu tiên của Chat ID này với cơ sở hay không
  let isFirstInteraction = false;
  try {
    const prevRes = await db.execute({
      sql: "SELECT 1 FROM zalo_inbound_messages WHERE school_id = ? AND chat_id = ? LIMIT 1",
      args: [schoolId, chatId],
    });
    isFirstInteraction = prevRes.rows.length === 0;
  } catch {
    isFirstInteraction = false;
  }

  if (!alreadyStored) {
    try {
      const msgId = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const storedText = userText
        ? userText.slice(0, 500)
        : inbound.eventName && !inbound.eventName.toLowerCase().includes("unfollow")
          ? "[Quan tâm Bot]"
          : "";
      await db.execute({
        sql: `INSERT INTO zalo_inbound_messages (id, school_id, chat_id, from_name, message_text)
              VALUES (?, ?, ?, ?, ?)`,
        args: [msgId, schoolId, chatId, senderName, storedText],
      });
    } catch (err) {
      log.debug("Bỏ qua lỗi lưu zalo_inbound_messages", { error: err });
    }
  }

  const isAdmin = Boolean(adminChatId && chatId === adminChatId.trim());
  if (isAdmin) {
    if (!userText) {
      return { handled: "stored_non_text_chat_id" };
    }
    const historyKey = `${schoolId}:${chatId}`;
    const sessionKey = `zalo:${schoolId}:${chatId}`;

    const pending = getPendingConfirmation(sessionKey);
    if (pending) {
      if (pending.schoolId !== schoolId) {
        clearPendingConfirmation(sessionKey);
      } else {
        const replyKind = classifyConfirmationReply(userText);
        if (replyKind === "confirm") {
          const consumed = consumePendingConfirmation(sessionKey);
          if (consumed) {
            const execResult = await executeAiAdminTool(
              consumed.toolName,
              consumed.args as DbRow,
              consumed.schoolId,
              { isOwner: true, permissions: ["*"] },
              { confirmed: true }
            );
            appendConversationTurns(historyKey, userText, execResult.message);
            await sendZaloReplyChunks(botToken, chatId, execResult.message);
            return { handled: "admin_assistant", mode: "confirm_guard" };
          }
        } else if (replyKind === "cancel") {
          clearPendingConfirmation(sessionKey);
          const cancelText =
            "❌ Đã hủy thao tác đang chờ xác nhận. Dữ liệu trung tâm vẫn được giữ nguyên ạ!";
          appendConversationTurns(historyKey, userText, cancelText);
          await sendZaloReplyChunks(botToken, chatId, cancelText);
          return { handled: "admin_assistant", mode: "confirm_guard_cancel" };
        } else {
          clearPendingConfirmation(sessionKey);
        }
      }
    }

    const aiConfig = await getAiConfig();
    const aiReady = Boolean(aiConfig.baseUrl && aiConfig.apiKey && aiConfig.isActive);

    const slashReply = await tryHandleZaloAdminSlashCommand({
      text: userText,
      schoolId,
      schoolName,
      aiReady,
      senderChatId: chatId,
      sessionKey,
      onResetHistory: () => {
        getHistoryMap().delete(historyKey);
        clearPendingConfirmation(sessionKey);
      },
    });

    if (slashReply !== null) {
      await sendZaloReplyChunks(botToken, chatId, slashReply);
      return { handled: "admin_assistant", mode: "slash_command" };
    }

    const naturalBind = extractNaturalSetZaloChatIdIntent(userText, chatId);
    if (naturalBind) {
      const matchedStudent = await findStudentInSchool(schoolId, naturalBind.studentQuery);
      if (matchedStudent) {
        const bindRes = await executeAiAdminTool(
          "update_student_action",
          {
            student_name_or_code: matchedStudent.student_code || matchedStudent.name,
            zalo_chat_id: naturalBind.zaloChatId,
          },
          schoolId,
          { isOwner: true, permissions: ["*"] }
        );
        appendConversationTurns(historyKey, userText, bindRes.message);
        await sendZaloReplyChunks(botToken, chatId, bindRes.message);
        return { handled: "admin_assistant", mode: "direct_zalo_chat_id" };
      }
    }

    if (aiReady) {
      const history = getConversationHistory(historyKey);
      const aiReply = await askAiAssistant({
        userMessage: userText,
        history,
        schoolId,
        schoolName,
        senderName,
        senderChatId: chatId,
        sessionKey,
        isZalo: true,
        isOwner: true,
        permissions: ["*"],
      });
      appendConversationTurns(historyKey, userText, aiReply);
      await sendZaloReplyChunks(botToken, chatId, aiReply);
      return { handled: "admin_assistant", mode: "ai_agent" };
    }

    const fallbackReply = await tryHandleZaloAdminFallbackIntent({
      text: userText,
      schoolId,
      schoolName,
      senderChatId: chatId,
    });
    await sendZaloReplyChunks(botToken, chatId, fallbackReply);
    return { handled: "admin_assistant", mode: "keyword_fallback" };
  }

  // Khách / Phụ huynh / Giáo viên hoặc Admin chưa gắn Chat ID
  if (
    shouldSendZaloChatIdWelcome({
      userText,
      eventName: inbound.eventName,
      isFirstInteraction,
    })
  ) {
    const welcomeMsg = `Xin chào ${senderName}!
Em là ${botName || schoolName} - Trợ lý tự động của ${schoolName}.

Mã Zalo Chat ID của bạn là:
${chatId}

• Nếu bạn là Quản lý/Admin: copy mã trên dán vào Cài đặt > Zalo Bot & Thông báo > Zalo Chat ID của Quản lý.
• Nếu bạn là Phụ huynh/Giáo viên: gửi mã này cho trung tâm (hoặc nhập trên Cổng Phụ Huynh) để nhận thông báo tự động.`;

    await sendZaloReplyChunks(botToken, chatId, welcomeMsg);
    return { handled: "guest_welcome" };
  }

  return { handled: userText ? "guest_ignored" : "stored_non_text_chat_id" };
}
