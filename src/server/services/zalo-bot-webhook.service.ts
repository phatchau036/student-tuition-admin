/**
 * zalo-bot-webhook.service.ts - Tầng nghiệp vụ & truy cập dữ liệu cho endpoint /api/zalo-bot/webhook.
 */
import { NextResponse } from "next/server";
import crypto from "crypto";
import { getDb, initDb } from "@/lib/db";
import { resolveSchoolIdByHost } from "@/lib/authHelper";
import { createLogger } from "@/lib/logger";
import { getErrorMessage } from "@/lib/errors";
import { computeZaloWebhookSecret } from "@/lib/zaloBotSecret";
import { extractZaloInboundMessages } from "@/lib/zaloBotPayload";
import { processZaloInboundMessage } from "@/server/services/zalo-bot-assistant.service";

const log = createLogger("api/zalo-bot/webhook");

// POST /api/zalo-bot/webhook - Tiếp nhận tin nhắn từ Zalo Bot Platform
export async function handleZaloBotWebhookPost(req: Request) {
  try {
    await initDb();
    const db = getDb();

    // 1. Xác định school_id: từ query params (?school_id=...), từ host/domain, hoặc fallback mặc định
    const url = new URL(req.url);
    const querySchoolId = url.searchParams.get("school_id")?.trim();
    const forwardedHost = req.headers.get("x-forwarded-host");
    const rawHost = forwardedHost || req.headers.get("host") || "";
    const domainSchoolId = await resolveSchoolIdByHost(rawHost);

    const targetSchoolId = querySchoolId || domainSchoolId || "school-default";

    // 2. Lấy cấu hình Bot riêng biệt của cơ sở
    let botToken = "";
    let adminChatId = "";
    let botName = "Zalo Bot";
    let schoolName = "Trung tâm";

    try {
      const scRes = await db.execute({
        sql: "SELECT id, name, zalo_bot_token, zalo_bot_name, zalo_admin_chat_id FROM schools WHERE id = ? LIMIT 1",
        args: [targetSchoolId],
      });
      if (scRes.rows.length > 0) {
        const sc = scRes.rows[0];
        if (sc.name) schoolName = String(sc.name).trim();
        if (sc.zalo_bot_token) botToken = String(sc.zalo_bot_token).trim();
        if (sc.zalo_admin_chat_id) adminChatId = String(sc.zalo_admin_chat_id).trim();
        if (sc.zalo_bot_name || sc.name) botName = String(sc.zalo_bot_name || sc.name).trim();
      }
    } catch (err) {
      log.debug("Bỏ qua lỗi đọc cấu hình cơ sở trong webhook", { error: err });
    }

    // 3. Chỉ fallback sang bảng settings toàn cục cho cơ sở mặc định
    if (targetSchoolId === "school-default" && (!botToken || !adminChatId)) {
      const settingsRes = await db.execute(`
        SELECT key, value FROM settings 
        WHERE key IN ('zalo_bot_token', 'zalo_admin_chat_id', 'zalo_bot_name')
      `);

      for (const r of settingsRes.rows) {
        if (!botToken && r.key === "zalo_bot_token") botToken = String(r.value || "").trim();
        if (!adminChatId && r.key === "zalo_admin_chat_id")
          adminChatId = String(r.value || "").trim();
        if (botName === "Zalo Bot" && r.key === "zalo_bot_name" && r.value)
          botName = String(r.value || "").trim();
      }
    }

    if (!botToken) {
      return NextResponse.json({ success: false, message: "Bot token not configured" });
    }

    // Xác thực chữ ký secret_token (md5(botToken) khớp với logic setWebhook)
    const receivedSecret = req.headers.get("x-bot-api-secret-token")?.trim() || "";
    const expectedSecret = computeZaloWebhookSecret(botToken);
    const receivedDigest = crypto.createHash("sha256").update(receivedSecret).digest();
    const expectedDigest = crypto.createHash("sha256").update(expectedSecret).digest();
    if (!receivedSecret || !crypto.timingSafeEqual(receivedDigest, expectedDigest)) {
      return NextResponse.json(
        { success: false, message: "Xác thực chữ ký Webhook Zalo Bot không hợp lệ!" },
        { status: 401 }
      );
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { success: false, message: "Payload JSON webhook không hợp lệ!" },
        { status: 400 }
      );
    }
    const extracted = extractZaloInboundMessages(body);
    if (extracted.length === 0) {
      return NextResponse.json({ success: true, message: "Ignored unsupported update" });
    }

    let lastOutcome: { handled: string; mode?: string } = { handled: "ignored", mode: "ignored" };
    let handledCount = 0;
    for (const inbound of extracted) {
      lastOutcome = await processZaloInboundMessage({
        schoolId: targetSchoolId,
        schoolName,
        botToken,
        botName,
        adminChatId,
        inbound,
      });
      if (lastOutcome.handled && lastOutcome.handled !== "ignored") handledCount += 1;
    }

    return NextResponse.json({
      success: true,
      handled: lastOutcome.handled,
      handled_count: handledCount,
      mode: lastOutcome.mode,
      school_id: targetSchoolId,
    });
  } catch (error: unknown) {
    log.error("Zalo Bot Webhook error:", { error });
    return NextResponse.json(
      { success: false, message: getErrorMessage(error) || "Webhook processing error" },
      { status: 500 }
    );
  }
}

// GET /api/zalo-bot/webhook - Xác thực webhook hoặc kiểm tra trạng thái
export async function handleZaloBotWebhookGet() {
  return NextResponse.json({
    success: true,
    message: "Zalo Bot Webhook Endpoint is Active",
  });
}
