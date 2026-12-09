import { initDb } from "@/lib/db";
import { createLogger } from "@/lib/logger";
import { buildZaloBotApiUrl, truncateZaloText } from "@/lib/zaloBotPayload";
import { getSchoolSettings } from "@/server/settings/schoolSettings";

const log = createLogger("lib/zaloBot");

export type ZaloAdminNotificationEvent =
  "payment" | "student_absence" | "teacher_leave" | "parent_feedback";

export interface ZaloSendMessageResult {
  ok: boolean;
  result?: unknown;
  description?: string;
  error_code?: number;
}

/**
 * Helper gửi 1 tin nhắn văn bản qua Zalo Bot Platform (`sendMessage`).
 * Tự cắt giới hạn 2000 ký tự, có timeout 12s và parse JSON an toàn.
 */
export async function sendZaloBotTextMessage(
  botToken: string,
  chatId: string,
  text: string
): Promise<ZaloSendMessageResult> {
  const cleanToken = String(botToken || "").trim();
  const cleanChatId = String(chatId || "").trim();
  const cleanText = truncateZaloText(text);

  if (!cleanToken) {
    return { ok: false, description: "Thiếu Zalo Bot Token" };
  }
  if (!cleanChatId) {
    return { ok: false, description: "Thiếu Zalo Chat ID người nhận" };
  }
  if (!cleanText) {
    return { ok: false, description: "Nội dung tin nhắn không được để trống" };
  }

  try {
    const url = buildZaloBotApiUrl(cleanToken, "sendMessage");
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: cleanChatId,
        text: cleanText,
      }),
      signal: AbortSignal.timeout(12000),
    });

    let data: Record<string, unknown> | null = null;
    try {
      const rawText = await res.text();
      data = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : null;
    } catch {
      return {
        ok: false,
        description: `Phản hồi không hợp lệ từ Zalo Bot API (HTTP ${res.status})`,
        error_code: res.status,
      };
    }

    if (!data) {
      return {
        ok: false,
        description: `Zalo Bot API trả về phản hồi rỗng (HTTP ${res.status})`,
        error_code: res.status,
      };
    }

    return {
      ok: Boolean(data.ok),
      result: data.result,
      description: typeof data.description === "string" ? data.description : undefined,
      error_code: typeof data.error_code === "number" ? data.error_code : undefined,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Lỗi kết nối tới Zalo Bot API";
    return { ok: false, description: message };
  }
}

/**
 * Helper gửi thông báo tự động về Zalo của Admin / Quản lý cơ sở qua Zalo Bot Platform
 * Hoạt động độc lập, tự bắt lỗi để không bao giờ làm gián đoạn webhook SePay hoặc luồng chính.
 */
export async function notifyAdminViaZaloBot(
  text: string,
  eventType?: ZaloAdminNotificationEvent,
  schoolId?: string
): Promise<boolean> {
  try {
    await initDb();

    // Đọc cấu hình Zalo Bot & cờ thông báo theo đúng cơ sở (cô lập multi-tenant)
    const targetSchoolId = schoolId?.trim() || "school-default";
    const schoolCfg = await getSchoolSettings(targetSchoolId);
    const botToken = schoolCfg.zalo_bot_token.trim();
    const adminChatId = schoolCfg.zalo_admin_chat_id.trim();

    // Nếu chưa cấu hình token hoặc chưa có Chat ID của admin -> bỏ qua an toàn
    if (!botToken || !adminChatId) {
      return false;
    }

    // Kiểm tra cờ bật/tắt theo sự kiện riêng của cơ sở
    if (eventType === "payment" && schoolCfg.zalo_notify_payment === 0) return false;
    if (eventType === "student_absence" && schoolCfg.zalo_notify_student_absence === 0)
      return false;
    if (eventType === "teacher_leave" && schoolCfg.zalo_notify_teacher_leave === 0) return false;
    if (eventType === "parent_feedback" && schoolCfg.zalo_notify_parent_feedback === 0)
      return false;

    // Gửi tin nhắn tới Zalo Bot Platform API
    const sendResult = await sendZaloBotTextMessage(botToken, adminChatId, text);
    return Boolean(sendResult.ok);
  } catch (err) {
    log.error("notifyAdminViaZaloBot caught error (safe bypass):", { error: err });
    return false;
  }
}
