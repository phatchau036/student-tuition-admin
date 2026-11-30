import { getDb, initDb } from "@/lib/db";
import { createLogger } from "@/lib/logger";
import { buildZaloBotApiUrl, truncateZaloText } from "@/lib/zaloBotPayload";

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
    const db = getDb();

    // 1. Đọc cấu hình trực tiếp từ bảng `schools` (áp dụng cho cả school-default và các cơ sở khác)
    const targetSchoolId = schoolId?.trim() || "school-default";
    const isDefaultSchool = targetSchoolId === "school-default";

    let botToken = "";
    let adminChatId = "";

    try {
      const schoolRes = await db.execute({
        sql: "SELECT zalo_bot_token, zalo_admin_chat_id FROM schools WHERE id = ? LIMIT 1",
        args: [targetSchoolId],
      });
      if (schoolRes.rows.length > 0) {
        botToken = String(schoolRes.rows[0].zalo_bot_token || "").trim();
        adminChatId = String(schoolRes.rows[0].zalo_admin_chat_id || "").trim();
      }
    } catch (err) {
      log.debug("Bỏ qua lỗi không ảnh hưởng luồng chính (zaloBot)", { error: err });
    }

    // 2. Lấy cấu hình fallback (cho school-default) và các cờ sự kiện từ settings
    const settingsRes = await db.execute(`
      SELECT key, value FROM settings 
      WHERE key IN (
        'zalo_bot_token', 
        'zalo_admin_chat_id',
        'zalo_notify_payment',
        'zalo_notify_student_absence',
        'zalo_notify_teacher_leave',
        'zalo_notify_parent_feedback'
      )
    `);

    let notifyPayment = true;
    let notifyStudentAbsence = true;
    let notifyTeacherLeave = true;
    let notifyParentFeedback = true;

    for (const r of settingsRes.rows) {
      const k = String(r.key);
      const val = String(r.value ?? "").trim();
      // Chỉ fallback sang bảng settings khi đang ở cơ sở mặc định và bảng schools chưa có giá trị.
      if (isDefaultSchool && !botToken && k === "zalo_bot_token") botToken = val;
      if (isDefaultSchool && !adminChatId && k === "zalo_admin_chat_id") adminChatId = val;
      if (k === "zalo_notify_payment" && val === "0") notifyPayment = false;
      if (k === "zalo_notify_student_absence" && val === "0") notifyStudentAbsence = false;
      if (k === "zalo_notify_teacher_leave" && val === "0") notifyTeacherLeave = false;
      if (k === "zalo_notify_parent_feedback" && val === "0") notifyParentFeedback = false;
    }

    // Nếu chưa cấu hình token hoặc chưa có Chat ID của admin -> bỏ qua an toàn
    if (!botToken || !adminChatId) {
      return false;
    }

    // Kiểm tra cờ bật/tắt theo sự kiện
    if (eventType === "payment" && !notifyPayment) return false;
    if (eventType === "student_absence" && !notifyStudentAbsence) return false;
    if (eventType === "teacher_leave" && !notifyTeacherLeave) return false;
    if (eventType === "parent_feedback" && !notifyParentFeedback) return false;

    // 3. Gửi tin nhắn tới Zalo Bot Platform API
    const sendResult = await sendZaloBotTextMessage(botToken, adminChatId, text);
    return Boolean(sendResult.ok);
  } catch (err) {
    log.error("notifyAdminViaZaloBot caught error (safe bypass):", { error: err });
    return false;
  }
}
