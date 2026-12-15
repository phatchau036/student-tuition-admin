/**
 * zalo-bot.service.ts - Tầng nghiệp vụ & truy cập dữ liệu cho endpoint /api/zalo-bot.
 */
import { NextResponse } from "next/server";
import { getDb, initDb } from "@/lib/db";
import {
  requireAdminPermission,
  requireAnyAdminPermission,
  resolveSchoolScopeForAdmin,
} from "@/lib/authHelper";
import { createLogger } from "@/lib/logger";
import { getErrorMessage } from "@/lib/errors";
import {
  getSchoolSettings,
  syncLegacyDefaultSchoolSettings,
  updateSchoolSettings,
} from "@/server/settings/schoolSettings";
import { sendZaloBotTextMessage } from "@/lib/zaloBot";
import { computeZaloWebhookSecret } from "@/lib/zaloBotSecret";
import { getAiConfig } from "@/lib/aiBrain";
import { processZaloInboundMessage } from "@/server/services/zalo-bot-assistant.service";
import {
  buildZaloBotApiUrl,
  createLinkedTimeoutSignal,
  dedupeRecentZaloChats,
  extractZaloInboundMessages,
  isLocalhostUrl,
  isZaloTimeoutError,
  isZaloWebhookConflictError,
  parseZaloJsonResponse,
  RecentZaloChatItem,
} from "@/lib/zaloBotPayload";
import {
  getZaloBotPollerStatus,
  startZaloBotPoller,
  stopZaloBotPoller,
  syncRunningPollerConfig,
} from "@/server/services/zalo-bot-poller.service";

const log = createLogger("api/zalo-bot");

async function resolveZaloBotTokenForSchool(
  currentSchoolId: string,
  allowBodyToken: boolean,
  bodyToken: string
): Promise<string> {
  if (allowBodyToken && bodyToken) {
    return bodyToken;
  }

  const db = getDb();
  if (currentSchoolId) {
    try {
      const scRes = await db.execute({
        sql: "SELECT zalo_bot_token FROM schools WHERE id = ? LIMIT 1",
        args: [currentSchoolId],
      });
      if (scRes.rows.length > 0 && scRes.rows[0].zalo_bot_token) {
        return String(scRes.rows[0].zalo_bot_token).trim();
      }
    } catch (err) {
      log.debug("Bỏ qua lỗi đọc zalo_bot_token từ bảng schools", { error: err });
    }
  }

  // Chỉ cơ sở mặc định mới được fallback sang bảng settings toàn cục.
  if (!currentSchoolId || currentSchoolId === "school-default") {
    const tokenRes = await db.execute("SELECT value FROM settings WHERE key = 'zalo_bot_token'");
    if (tokenRes.rows.length > 0 && tokenRes.rows[0].value) {
      return String(tokenRes.rows[0].value).trim();
    }
  }

  return "";
}

async function authorizeZaloBotAction(req: Request, action: string) {
  if (action === "send_message") {
    return requireAnyAdminPermission(req, ["settings.manage", "tuition.remind"]);
  }
  if (action === "get_updates" || action === "get_recent_chats") {
    return requireAnyAdminPermission(req, [
      "settings.manage",
      "students.edit",
      "students.create",
      "tuition.remind",
    ]);
  }
  return requireAdminPermission(req, "settings.manage");
}

async function handleGetUpdatesAction(
  token: string,
  currentSchoolId: string,
  waitSeconds: number,
  requestSignal?: AbortSignal
) {
  const db = getDb();
  let botAccountName = "";
  let botDisplayName = "";

  try {
    const meRes = await fetch(buildZaloBotApiUrl(token, "getMe"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(8000),
    });
    const meData = await parseZaloJsonResponse(meRes);
    const meResult =
      meData.result && typeof meData.result === "object"
        ? (meData.result as Record<string, unknown>)
        : null;
    if (meData.ok && meResult) {
      botAccountName = String(meResult.account_name || "").trim();
      botDisplayName = String(meResult.display_name || meResult.first_name || "").trim();
    }
  } catch (err) {
    log.debug("Bỏ qua lỗi không ảnh hưởng luồng getMe", { error: err });
  }

  const botInfo = {
    account_name: botAccountName,
    display_name: botDisplayName,
  };
  const effectiveSchoolId = currentSchoolId || "school-default";
  const schoolCfg = await getSchoolSettings(effectiveSchoolId);
  let schoolName = "Trung tâm";
  try {
    const scNameRes = await db.execute({
      sql: "SELECT name FROM schools WHERE id = ? LIMIT 1",
      args: [effectiveSchoolId],
    });
    if (scNameRes.rows[0]?.name) schoolName = String(scNameRes.rows[0].name).trim();
  } catch {
    /* dùng tên mặc định */
  }

  // Nếu tiến trình Trợ lý Zalo (Local Poller) đang mở kênh getUpdates 24/7 -> không tranh chấp getUpdates
  if (getZaloBotPollerStatus(currentSchoolId).running) {
    let dbChats: RecentZaloChatItem[] = [];
    try {
      const inboundRes = await db.execute({
        sql: `SELECT chat_id, from_name, message_text, unixepoch(received_at) as date 
              FROM zalo_inbound_messages 
              WHERE school_id = ? OR (? = 'school-default' AND (school_id IS NULL OR school_id = '' OR school_id = 'school-default'))
              ORDER BY received_at DESC, id DESC LIMIT 100`,
        args: [currentSchoolId, currentSchoolId],
      });
      dbChats = inboundRes.rows.map((r) => ({
        chat_id: String(r.chat_id || "").trim(),
        from_name: String(r.from_name || "Người dùng Zalo"),
        text: String(r.message_text || ""),
        date: Number(r.date || 0) * 1000,
      }));
    } catch (err) {
      log.debug("Bỏ qua lỗi đọc lịch sử zalo_inbound_messages khi poller đang chạy", {
        error: err,
      });
    }
    const recentChats = dedupeRecentZaloChats(dbChats);
    return NextResponse.json({
      success: true,
      poller_active: true,
      message:
        recentChats.length > 0
          ? `Trợ lý Zalo (Local) đang trực 24/7 — đã đồng bộ sẵn ${recentChats.length} cuộc trò chuyện gần đây!`
          : "Trợ lý Zalo (Local) đang chạy nền và lắng nghe 24/7. Chỉ cần mở Zalo nhắn 'Hi' cho Bot rồi bấm lại nút này là thấy Chat ID ngay!",
      recent_chats: recentChats,
      bot_info: botInfo,
    });
  }

  // Mở kênh lắng nghe long-polling trực tiếp từ Zalo Bot Platform (chờ tin nhắn mới gửi trong lúc đang mở)
  const polledChats: RecentZaloChatItem[] = [];
  const seenInBurst = new Set<string>();
  let webhookConflict = false;
  let pollErrorMessage = "";

  for (let attempt = 0; attempt < 8; attempt++) {
    if (requestSignal?.aborted) {
      break;
    }

    const timeoutSec = attempt === 0 ? waitSeconds : 1;
    const httpTimeoutMs = attempt === 0 ? (waitSeconds + 8) * 1000 : 5000;
    const { signal, cleanup } = createLinkedTimeoutSignal(httpTimeoutMs, requestSignal);

    try {
      const res = await fetch(buildZaloBotApiUrl(token, "getUpdates"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ timeout: timeoutSec }),
        signal,
      });
      const data = await parseZaloJsonResponse(res);

      if (!data.ok) {
        if (isZaloTimeoutError(data)) {
          break;
        }
        if (isZaloWebhookConflictError(data)) {
          webhookConflict = true;
          break;
        }
        if (attempt === 0) {
          pollErrorMessage = String(
            data.description || "Không thể lấy danh sách tin nhắn từ Zalo Bot"
          );
        }
        break;
      }

      const extracted = extractZaloInboundMessages(data);
      if (extracted.length === 0) {
        break;
      }

      let addedNewInIteration = 0;
      for (const msg of extracted) {
        const sig = `${msg.chatId}|${msg.text}|${msg.date}`;
        if (seenInBurst.has(sig)) continue;
        seenInBurst.add(sig);
        addedNewInIteration++;

        polledChats.push({
          chat_id: msg.chatId,
          from_name: msg.fromName,
          text: msg.text,
          date: msg.date,
        });

        try {
          await processZaloInboundMessage({
            schoolId: effectiveSchoolId,
            schoolName,
            botToken: token,
            botName: botDisplayName || botAccountName || schoolCfg.zalo_bot_name || schoolName,
            adminChatId: schoolCfg.zalo_admin_chat_id || "",
            inbound: msg,
          });
        } catch (err) {
          log.debug("Bỏ qua lỗi xử lý/lưu zalo_inbound_messages khi getUpdates", { error: err });
        }
      }

      if (addedNewInIteration === 0) {
        break;
      }
    } catch (err: unknown) {
      if (requestSignal?.aborted) {
        break;
      }
      const isTimeoutAbort =
        err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
      if (isTimeoutAbort) {
        break;
      }
      if (attempt === 0) {
        pollErrorMessage = `Lỗi kết nối tới Zalo Bot getUpdates: ${getErrorMessage(err)}`;
      }
      break;
    } finally {
      cleanup();
    }
  }

  let dbChats: RecentZaloChatItem[] = [];
  try {
    const inboundRes = await db.execute({
      sql: `SELECT chat_id, from_name, message_text, unixepoch(received_at) as date 
            FROM zalo_inbound_messages 
            WHERE school_id = ? OR (? = 'school-default' AND (school_id IS NULL OR school_id = '' OR school_id = 'school-default'))
            ORDER BY received_at DESC, id DESC LIMIT 100`,
      args: [currentSchoolId, currentSchoolId],
    });
    dbChats = inboundRes.rows.map((r) => ({
      chat_id: String(r.chat_id || "").trim(),
      from_name: String(r.from_name || "Người dùng Zalo"),
      text: String(r.message_text || ""),
      date: Number(r.date || 0) * 1000,
    }));
  } catch (err) {
    log.debug("Bỏ qua lỗi đọc lịch sử zalo_inbound_messages", { error: err });
  }

  const recentChats = dedupeRecentZaloChats([...polledChats, ...dbChats]);

  if (recentChats.length === 0 && webhookConflict) {
    return NextResponse.json({
      success: false,
      webhook_conflict: true,
      message:
        "Bot đang bật Webhook cũ nên Zalo chặn chế độ lấy tin trên localhost. Hãy bấm 'Tắt Webhook (Dùng Local)' rồi nhắn lại 'Hi' cho Bot và thử lại!",
      recent_chats: [],
      bot_info: botInfo,
    });
  }

  if (recentChats.length === 0 && pollErrorMessage) {
    return NextResponse.json({
      success: false,
      message: pollErrorMessage,
      recent_chats: [],
      bot_info: botInfo,
    });
  }

  return NextResponse.json({
    success: true,
    webhook_active: webhookConflict,
    newly_polled_count: polledChats.length,
    message:
      recentChats.length > 0
        ? polledChats.length > 0
          ? `Đã lấy ${polledChats.length} tin nhắn mới và tổng hợp ${recentChats.length} người dùng Zalo gần đây!`
          : `Tìm thấy ${recentChats.length} cuộc trò chuyện gần đây với Bot!`
        : "Hết thời gian chờ nhưng chưa thấy tin nhắn mới gửi tới Bot. Hãy bấm nút 'Lấy Chat ID gần đây' TRƯỚC, rồi trong lúc đang lắng nghe hãy mở Zalo nhắn 'Hi' cho đúng Bot của trung tâm!",
    recent_chats: recentChats,
    bot_info: botInfo,
  });
}

// POST /api/zalo-bot - Kiểm tra thông tin Bot, quản lý Webhook, lấy Chat ID hoặc gửi tin nhắn
export async function handleZaloBotPost(req: Request) {
  try {
    await initDb();

    let body: Record<string, unknown> = {};
    try {
      const parsed = await req.json();
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        body = parsed as Record<string, unknown>;
      }
    } catch {
      return NextResponse.json(
        { success: false, message: "Dữ liệu JSON không hợp lệ!" },
        { status: 400 }
      );
    }

    const action = typeof body.action === "string" ? body.action.trim() : "";
    const auth = await authorizeZaloBotAction(req, action);
    if (!auth.authorized) return auth.errorResponse!;

    const admin = auth.admin!;
    const currentSchoolId = await resolveSchoolScopeForAdmin(
      req,
      admin,
      typeof body.school_id === "string" ? body.school_id : undefined
    );

    const canManageSettings =
      admin.is_owner === 1 ||
      admin.permissions.includes("*") ||
      admin.permissions.includes("settings.manage");

    // 0. Trạng thái & điều khiển Trợ lý Admin qua Zalo (Local Poller 24/7)
    if (action === "assistant_poller_status") {
      const aiConfig = await getAiConfig();
      const aiReady = Boolean(aiConfig.baseUrl && aiConfig.apiKey && aiConfig.isActive);
      return NextResponse.json({
        success: true,
        data: {
          ...getZaloBotPollerStatus(currentSchoolId),
          ai_ready: aiReady,
        },
      });
    }

    if (action === "stop_assistant_poller") {
      const aiConfig = await getAiConfig();
      const aiReady = Boolean(aiConfig.baseUrl && aiConfig.apiKey && aiConfig.isActive);
      const status = stopZaloBotPoller(currentSchoolId);
      return NextResponse.json({
        success: true,
        message: "Đã tắt Trợ lý Admin qua Zalo (Local).",
        data: { ...status, ai_ready: aiReady },
      });
    }

    const bodyToken = typeof body.bot_token === "string" ? body.bot_token.trim() : "";

    const token = await resolveZaloBotTokenForSchool(currentSchoolId, canManageSettings, bodyToken);
    if (!token) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Chưa cấu hình Zalo Bot Token! Vui lòng vào Cài Đặt > Nhắc Zalo để nhập Bot Token.",
        },
        { status: 400 }
      );
    }

    if (action === "start_assistant_poller") {
      const adminChatId = String(body.admin_chat_id || body.chat_id || "").trim();
      await updateSchoolSettings(currentSchoolId, {
        zalo_bot_token: token,
        ...(adminChatId ? { zalo_admin_chat_id: adminChatId } : {}),
      });
      await syncLegacyDefaultSchoolSettings(currentSchoolId);

      const [started, aiConfig] = await Promise.all([
        startZaloBotPoller(currentSchoolId),
        getAiConfig(),
      ]);
      const aiReady = Boolean(aiConfig.baseUrl && aiConfig.apiKey && aiConfig.isActive);

      return NextResponse.json(
        {
          success: started.success,
          webhook_conflict: started.webhook_conflict,
          message: started.message,
          data: { ...started.status, ai_ready: aiReady },
        },
        { status: started.success ? 200 : 400 }
      );
    }

    // 1. Action: Test connection (getMe) -> tự lưu luôn Token & Bot Name khi thành công
    if (action === "test_connection" || action === "get_me") {
      try {
        const res = await fetch(buildZaloBotApiUrl(token, "getMe"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(12000),
        });
        const data = await parseZaloJsonResponse(res);
        if (data.ok) {
          const botResult =
            data.result && typeof data.result === "object"
              ? (data.result as Record<string, unknown>)
              : {};
          const fullName = [botResult.first_name, botResult.last_name].filter(Boolean).join(" ");
          const bName = String(
            botResult.display_name || fullName || botResult.username || botResult.account_name || ""
          ).trim();

          await updateSchoolSettings(currentSchoolId, {
            zalo_bot_token: token,
            ...(bName ? { zalo_bot_name: bName } : {}),
          });
          await syncLegacyDefaultSchoolSettings(currentSchoolId);

          return NextResponse.json({
            success: true,
            message: `Kết nối thành công tới Zalo Bot: ${bName || "Zalo Bot"}!`,
            data: botResult,
          });
        }
        return NextResponse.json({
          success: false,
          message: `Mã lỗi từ Zalo: ${data.description || data.error_code || "Bot Token không hợp lệ!"}`,
          data,
        });
      } catch (err: unknown) {
        return NextResponse.json({
          success: false,
          message: `Lỗi kết nối tới Zalo Bot API: ${getErrorMessage(err)}`,
        });
      }
    }

    // 1.1 Action: Đăng ký Webhook tự động (setWebhook) — chặn URL local/HTTP không công khai
    if (action === "set_webhook") {
      const webhookUrl = typeof body.webhook_url === "string" ? body.webhook_url.trim() : "";
      if (!webhookUrl) {
        return NextResponse.json(
          { success: false, message: "Vui lòng cung cấp URL webhook!" },
          { status: 400 }
        );
      }
      if (isLocalhostUrl(webhookUrl)) {
        return NextResponse.json(
          {
            success: false,
            is_local: true,
            message:
              "Webhook Zalo Bot bắt buộc dùng domain HTTPS công khai (không hỗ trợ localhost). Khi test ở local, bạn chỉ cần dùng nút 'Lấy Chat ID gần đây' mà không cần kích hoạt Webhook!",
          },
          { status: 400 }
        );
      }

      try {
        stopZaloBotPoller(currentSchoolId);
        const res = await fetch(buildZaloBotApiUrl(token, "setWebhook"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            url: webhookUrl,
            secret_token: computeZaloWebhookSecret(token),
          }),
          signal: AbortSignal.timeout(12000),
        });
        const data = await parseZaloJsonResponse(res);
        if (data.ok) {
          await updateSchoolSettings(currentSchoolId, { zalo_bot_token: token });
          await syncLegacyDefaultSchoolSettings(currentSchoolId);

          return NextResponse.json({
            success: true,
            message:
              "Đã kích hoạt Webhook Zalo Bot thành công! Mọi tin nhắn sẽ được đồng bộ tức thì.",
            data: data.result,
          });
        }
        return NextResponse.json({
          success: false,
          message: `Lỗi từ Zalo Bot Platform: ${data.description || data.error_code || "Không thể cài đặt webhook"}`,
          data,
        });
      } catch (err: unknown) {
        return NextResponse.json({
          success: false,
          message: `Lỗi khi gọi API setWebhook: ${getErrorMessage(err)}`,
        });
      }
    }

    // 1.2 Action: Gỡ bỏ Webhook cũ để dùng Polling trên localhost (deleteWebhook)
    if (action === "delete_webhook") {
      try {
        const res = await fetch(buildZaloBotApiUrl(token, "deleteWebhook"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(12000),
        });
        const data = await parseZaloJsonResponse(res);
        return NextResponse.json({
          success: Boolean(data.ok),
          message: data.ok
            ? "Đã tắt Webhook cũ thành công! Bây giờ bạn có thể bấm 'Bật Trợ lý Zalo' để lắng nghe và tự gửi Chat ID."
            : String(data.description || "Không thể tắt Webhook"),
          data: data.result,
        });
      } catch (err: unknown) {
        return NextResponse.json({
          success: false,
          message: `Lỗi khi gọi deleteWebhook: ${getErrorMessage(err)}`,
        });
      }
    }

    // 1.3 Action: Kiểm tra trạng thái Webhook (getWebhookInfo)
    if (action === "get_webhook_info") {
      try {
        const res = await fetch(buildZaloBotApiUrl(token, "getWebhookInfo"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(12000),
        });
        const data = await parseZaloJsonResponse(res);
        return NextResponse.json({
          success: Boolean(data.ok),
          data: data.result,
          message: data.ok
            ? "Đã kiểm tra trạng thái Webhook."
            : String(data.description || "Không thể kiểm tra Webhook"),
        });
      } catch (err: unknown) {
        return NextResponse.json({
          success: false,
          message: `Lỗi khi kiểm tra getWebhookInfo: ${getErrorMessage(err)}`,
        });
      }
    }

    // 2. Action: Gửi tin nhắn trực tiếp (sendMessage)
    if (action === "send_message") {
      const chatIdStr =
        typeof body.chat_id === "string" || typeof body.chat_id === "number"
          ? String(body.chat_id).trim()
          : "";
      const textStr = typeof body.text === "string" ? body.text : "";

      if (!chatIdStr) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Học sinh chưa có Zalo Chat ID! Phụ huynh cần nhắn tin chào Bot trước để nhận ID cuộc trò chuyện.",
          },
          { status: 400 }
        );
      }

      if (!textStr.trim()) {
        return NextResponse.json(
          { success: false, message: "Nội dung tin nhắn không được để trống!" },
          { status: 400 }
        );
      }

      const sendResult = await sendZaloBotTextMessage(token, chatIdStr, textStr);
      if (sendResult.ok) {
        return NextResponse.json({
          success: true,
          message: "Đã gửi tin nhắn nhắc học phí tự động qua Zalo Bot thành công!",
          data: sendResult.result,
        });
      }
      return NextResponse.json({
        success: false,
        message: `Zalo Bot báo lỗi: ${sendResult.description || "Không thể gửi tin nhắn"}${sendResult.error_code ? ` (Mã: ${sendResult.error_code})` : ""}`,
        data: sendResult,
      });
    }

    // 3. Action: Lấy danh sách Chat ID gần đây qua getUpdates (long-polling) + lịch sử DB
    if (action === "get_updates" || action === "get_recent_chats") {
      const rawWait = Number(body.wait_seconds);
      const waitSeconds =
        Number.isFinite(rawWait) && rawWait > 0
          ? Math.min(30, Math.max(3, Math.round(rawWait)))
          : 25;
      return handleGetUpdatesAction(token, currentSchoolId, waitSeconds, req.signal);
    }

    // 4. Action: Gửi tin nhắn thử nghiệm tới Zalo Admin & tự lưu Admin Chat ID khi thành công
    if (action === "test_admin_message") {
      const adminChatId = String(body.admin_chat_id || body.chat_id || "").trim();
      if (!adminChatId) {
        return NextResponse.json(
          {
            success: false,
            message: "Vui lòng nhập Zalo Chat ID của Admin trước khi thử gửi!",
          },
          { status: 400 }
        );
      }

      const customText = typeof body.text === "string" ? body.text : "";
      const testContent =
        customText ||
        `🔔 [XÁC NHẬN KẾT NỐI ZALO BOT]
Chúc mừng bạn! Zalo Bot đã kết nối thành công với tài khoản Admin của bạn.
Từ bây giờ, bạn sẽ nhận được thông báo tức thì trên Zalo mỗi khi:
• Có tiền học phí về tài khoản (SePay)
• Học sinh nộp đơn báo nghỉ học
• Giáo viên gửi đơn xin nghỉ dạy
• Phụ huynh gửi góp ý / đánh giá chất lượng`;

      const sendResult = await sendZaloBotTextMessage(token, adminChatId, testContent);
      if (sendResult.ok) {
        await updateSchoolSettings(currentSchoolId, {
          zalo_bot_token: token,
          zalo_admin_chat_id: adminChatId,
        });
        await syncLegacyDefaultSchoolSettings(currentSchoolId);
        syncRunningPollerConfig(currentSchoolId, {
          adminChatId,
          botToken: token,
        });

        return NextResponse.json({
          success: true,
          message:
            "Đã gửi tin nhắn thử nghiệm thành công tới Zalo Admin! Vui lòng kiểm tra ứng dụng Zalo của bạn.",
          data: sendResult.result,
        });
      }
      return NextResponse.json(
        {
          success: false,
          message: `Zalo Bot báo lỗi: ${sendResult.description || "Không thể gửi tin nhắn tới Chat ID này"}${sendResult.error_code ? ` (Mã: ${sendResult.error_code})` : ""}`,
          data: sendResult,
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { success: false, message: "Hành động không hợp lệ!" },
      { status: 400 }
    );
  } catch (error: unknown) {
    log.error("Zalo Bot API Error:", { error });
    return NextResponse.json(
      { success: false, message: getErrorMessage(error) || "Internal Server Error" },
      { status: 500 }
    );
  }
}
