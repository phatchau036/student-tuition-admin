/**
 * Unit test cho các helper xử lý Zalo Bot Platform:
 *  - src/lib/zaloBotPayload.ts
 *  - src/lib/zaloBotSecret.ts
 *
 * Chạy: npm test
 */

const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");

const zaloBotPayload = require("../../src/lib/zaloBotPayload.ts");
const zaloBotSecret = require("../../src/lib/zaloBotSecret.ts");

// =====================================================================
// 1. extractZaloInboundMessages
// =====================================================================
test("extractZaloInboundMessages đọc đúng response getUpdates dạng object đơn của Zalo Bot", () => {
  const payload = {
    ok: true,
    result: {
      event_name: "message.text.received",
      message_id: "msg_0192834756",
      date: 1718012345678,
      text: "  Hi  ",
      from: {
        id: "246845883529197922",
        display_name: "Nguyễn Văn A",
        is_bot: false,
      },
      chat: {
        id: "246845883529197922",
        chat_type: "PRIVATE",
      },
    },
  };

  const parsed = zaloBotPayload.extractZaloInboundMessages(payload);
  assert.equal(parsed.length, 1);
  assert.deepEqual(parsed[0], {
    chatId: "246845883529197922",
    fromName: "Nguyễn Văn A",
    text: "Hi",
    date: 1718012345678,
    eventName: "message.text.received",
  });
});

test("extractZaloInboundMessages đọc đúng response getUpdates dạng object lồng result.message và chuẩn hóa giây -> ms", () => {
  const payload = {
    ok: true,
    result: {
      event_name: "message.text.received",
      message: {
        chat: { id: 9988776655 },
        from: { id: 9988776655, display_name: "Cô Lan Giáo Viên" },
        text: "Xin chào",
        date: 1718012345,
      },
    },
  };

  const parsed = zaloBotPayload.extractZaloInboundMessages(payload);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].chatId, "9988776655");
  assert.equal(parsed[0].fromName, "Cô Lan Giáo Viên");
  assert.equal(parsed[0].text, "Xin chào");
  assert.equal(parsed[0].date, 1718012345000);
});

test("extractZaloInboundMessages đọc đúng response result dạng mảng", () => {
  const payload = {
    ok: true,
    result: [
      {
        update_id: 1,
        message: {
          chat: { id: "111" },
          from: { id: "111", display_name: "Phụ huynh An" },
          text: "Chào bot",
          date: 1718000001000,
        },
      },
      {
        update_id: 2,
        message: {
          chat: { id: "222" },
          from: { id: "222", first_name: "Minh", last_name: "Trần" },
          text: "Alo",
          date: 1718000002000,
        },
      },
    ],
  };

  const parsed = zaloBotPayload.extractZaloInboundMessages(payload);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].chatId, "111");
  assert.equal(parsed[0].fromName, "Phụ huynh An");
  assert.equal(parsed[1].chatId, "222");
  assert.equal(parsed[1].fromName, "Minh Trần");
});

test("extractZaloInboundMessages đọc đúng payload Webhook kiểu body.message và sender+message", () => {
  const webhookLegacy = {
    update_id: 123,
    message: {
      chat: { id: "333" },
      from: { id: "333", first_name: "Phát", last_name: "Châu" },
      date: 1731140000,
      text: "Doanh thu tháng này?",
    },
  };
  const parsedLegacy = zaloBotPayload.extractZaloInboundMessages(webhookLegacy);
  assert.equal(parsedLegacy.length, 1);
  assert.equal(parsedLegacy[0].fromName, "Phát Châu");
  assert.equal(parsedLegacy[0].date, 1731140000000);

  const webhookSender = {
    event_name: "message.text.received",
    sender: { id: "777888", display_name: "Phụ Huynh Bé Bông" },
    recipient: { id: "bot_1" },
    message: { text: "Đã chuyển khoản học phí" },
  };
  const parsedSender = zaloBotPayload.extractZaloInboundMessages(webhookSender);
  assert.equal(parsedSender.length, 1);
  assert.equal(parsedSender[0].chatId, "777888");
  assert.equal(parsedSender[0].fromName, "Phụ Huynh Bé Bông");
  assert.equal(parsedSender[0].text, "Đã chuyển khoản học phí");
});

test("extractZaloInboundMessages vẫn trích xuất được chatId với tin nhắn ảnh/sticker không có text và trả [] khi rỗng", () => {
  const nonText = {
    ok: true,
    result: {
      event_name: "message.sticker.received",
      from: { id: "555666", display_name: "Mẹ Bé Sóc" },
      chat: { id: "555666" },
      date: 1718000100000,
    },
  };
  const parsedNonText = zaloBotPayload.extractZaloInboundMessages(nonText);
  assert.equal(parsedNonText.length, 1);
  assert.equal(parsedNonText[0].chatId, "555666");
  assert.equal(parsedNonText[0].fromName, "Mẹ Bé Sóc");
  assert.equal(parsedNonText[0].text, "");

  assert.deepEqual(zaloBotPayload.extractZaloInboundMessages(null), []);
  assert.deepEqual(zaloBotPayload.extractZaloInboundMessages({ ok: true, result: {} }), []);
  assert.deepEqual(zaloBotPayload.extractZaloInboundMessages({ ok: true, result: [] }), []);
});

// =====================================================================
// 2. dedupeRecentZaloChats
// =====================================================================
test("dedupeRecentZaloChats gộp trùng chat_id, giữ tên thật, tin mới nhất lên đầu", () => {
  const deduped = zaloBotPayload.dedupeRecentZaloChats([
    { chat_id: "100", from_name: "Chị Hương", text: "Hi", date: 1000 },
    { chat_id: "200", from_name: "Anh Nam", text: "Hello", date: 3000 },
    { chat_id: "100", from_name: "Người dùng Zalo", text: "", date: 2000 },
    { chat_id: "", from_name: "Invalid", text: "skip", date: 9999 },
  ]);

  assert.equal(deduped.length, 2);
  assert.deepEqual(deduped[0], {
    chat_id: "200",
    from_name: "Anh Nam",
    text: "Hello",
    date: 3000,
  });
  assert.deepEqual(deduped[1], {
    chat_id: "100",
    from_name: "Chị Hương",
    text: "Hi",
    date: 2000,
  });
});

// =====================================================================
// 3. isLocalhostUrl, URL builder, truncate, secret, error detectors
// =====================================================================
test("isLocalhostUrl phân biệt chính xác localhost/LAN/HTTP với domain HTTPS công khai", () => {
  assert.equal(zaloBotPayload.isLocalhostUrl("http://localhost:3000/api/zalo-bot/webhook"), true);
  assert.equal(zaloBotPayload.isLocalhostUrl("https://localhost:3000/api/zalo-bot/webhook"), true);
  assert.equal(zaloBotPayload.isLocalhostUrl("http://127.0.0.1:3000/api/zalo-bot/webhook"), true);
  assert.equal(zaloBotPayload.isLocalhostUrl("https://192.168.1.10/api/zalo-bot/webhook"), true);
  assert.equal(zaloBotPayload.isLocalhostUrl("https://10.0.0.5/api/zalo-bot/webhook"), true);
  assert.equal(zaloBotPayload.isLocalhostUrl("https://172.16.0.8/api/zalo-bot/webhook"), true);
  assert.equal(zaloBotPayload.isLocalhostUrl("https://center.local/api/zalo-bot/webhook"), true);
  assert.equal(zaloBotPayload.isLocalhostUrl("http://trungtam.vn/api/zalo-bot/webhook"), true);
  assert.equal(zaloBotPayload.isLocalhostUrl("not-a-url"), true);

  assert.equal(zaloBotPayload.isLocalhostUrl("https://trungtam.vn/api/zalo-bot/webhook"), false);
  assert.equal(
    zaloBotPayload.isLocalhostUrl("https://edu.hongan.vn/api/zalo-bot/webhook?school_id=sc_1"),
    false
  );
});

test("buildZaloBotApiUrl, truncateZaloText và computeZaloWebhookSecret hoạt động đúng chuẩn", () => {
  assert.equal(
    zaloBotPayload.buildZaloBotApiUrl("  123:abc  ", "getUpdates"),
    "https://bot-api.zaloplatforms.com/bot123:abc/getUpdates"
  );

  const longText = "  " + "A".repeat(2500) + "  ";
  assert.equal(zaloBotPayload.truncateZaloText(longText).length, 2000);

  const expectedMd5 = crypto.createHash("md5").update("123:abc").digest("hex");
  assert.equal(zaloBotSecret.computeZaloWebhookSecret(" 123:abc "), expectedMd5);
});

test("isZaloTimeoutError và isZaloWebhookConflictError nhận diện đúng mã lỗi Zalo", () => {
  assert.equal(zaloBotPayload.isZaloTimeoutError({ error_code: 408 }), true);
  assert.equal(
    zaloBotPayload.isZaloTimeoutError({ error_code: 500, description: "Request timeout" }),
    true
  );
  assert.equal(
    zaloBotPayload.isZaloTimeoutError({ error_code: 401, description: "Unauthorized" }),
    false
  );

  assert.equal(zaloBotPayload.isZaloWebhookConflictError({ error_code: 409 }), true);
  assert.equal(
    zaloBotPayload.isZaloWebhookConflictError({
      error_code: 400,
      description: "Can't use getUpdates while webhook is set",
    }),
    true
  );
  assert.equal(zaloBotPayload.isZaloWebhookConflictError({ error_code: 401 }), false);
});

// =====================================================================
// 4. formatReplyForZalo, splitZaloMessageChunks, parseZaloAdminSlashCommand
// =====================================================================
test("formatReplyForZalo loại bỏ Markdown thừa nhưng giữ emoji, danh sách và dấu dòng", () => {
  const md = [
    "### 📊 Báo cáo tháng",
    "",
    "- **Doanh thu**: `12.500.000 đ`",
    "- Xem [tại đây](https://example.com/bao-cao)",
    "",
    "",
    "",
    "• Trạng thái: __Hoạt động__",
  ].join("\n");

  const formatted = zaloBotPayload.formatReplyForZalo(md);
  assert.equal(formatted.includes("###"), false);
  assert.equal(formatted.includes("**"), false);
  assert.equal(formatted.includes("__"), false);
  assert.equal(formatted.includes("`"), false);
  assert.equal(formatted.includes("\n\n\n"), false);
  assert.ok(formatted.includes("📊 Báo cáo tháng"));
  assert.ok(formatted.includes("- Doanh thu: 12.500.000 đ"));
  assert.ok(formatted.includes("tại đây (https://example.com/bao-cao)"));
  assert.ok(formatted.includes("• Trạng thái: Hoạt động"));
});

test("splitZaloMessageChunks chia văn bản dài theo ranh giới dòng/từ không vượt quá giới hạn", () => {
  assert.deepEqual(zaloBotPayload.splitZaloMessageChunks("   "), []);

  const short = "Tin nhắn ngắn";
  assert.deepEqual(zaloBotPayload.splitZaloMessageChunks(short, 1900), ["Tin nhắn ngắn"]);

  const lines = Array.from(
    { length: 60 },
    (_, i) => `${i + 1}. Học sinh mẫu số ${i + 1} - 1.000.000 đ`
  ).join("\n");
  const chunks = zaloBotPayload.splitZaloMessageChunks(lines, 350);
  assert.ok(chunks.length >= 4);
  for (const chunk of chunks) {
    assert.ok(chunk.length <= 350, `Chunk length ${chunk.length} vượt 350`);
  }
  assert.ok(chunks.join("\n").includes("1. Học sinh mẫu số 1"));
  assert.ok(chunks.join("\n").includes("60. Học sinh mẫu số 60"));
});

test("parseZaloAdminSlashCommand phân tích đúng lệnh gạch chéo, từ khóa menu và bỏ qua câu tự do", () => {
  assert.deepEqual(zaloBotPayload.parseZaloAdminSlashCommand("/MENU"), {
    command: "menu",
    rawArgs: "",
  });
  assert.deepEqual(zaloBotPayload.parseZaloAdminSlashCommand("menu"), {
    command: "menu",
    rawArgs: "",
  });
  assert.deepEqual(zaloBotPayload.parseZaloAdminSlashCommand("Hướng dẫn"), {
    command: "menu",
    rawArgs: "",
  });
  assert.deepEqual(zaloBotPayload.parseZaloAdminSlashCommand("/doanhthu 2026-11"), {
    command: "doanhthu",
    rawArgs: "2026-11",
  });
  assert.deepEqual(
    zaloBotPayload.parseZaloAdminSlashCommand("/dongtien@BotTrungTam HS01 2026-11"),
    {
      command: "dongtien",
      rawArgs: "HS01 2026-11",
    }
  );
  assert.equal(
    zaloBotPayload.parseZaloAdminSlashCommand("Doanh thu tháng này là bao nhiêu?"),
    null
  );
  assert.equal(zaloBotPayload.parseZaloAdminSlashCommand(""), null);
});

test("extractZaloInboundMessages trích xuất được sự kiện Quan tâm (follow / follower)", () => {
  const followPayload = {
    event_name: "follow",
    timestamp: 1733010000,
    follower: {
      id: "u_follow_1",
      display_name: "Quản Lý A",
    },
  };
  const parsed = zaloBotPayload.extractZaloInboundMessages(followPayload);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].chatId, "u_follow_1");
  assert.equal(parsed[0].fromName, "Quản Lý A");
  assert.equal(parsed[0].text, "");
  assert.equal(parsed[0].eventName, "follow");
});

test("shouldSendZaloChatIdWelcome tự gửi Chat ID khi Quan tâm, /start, nhắn lần đầu và bỏ qua unfollow", () => {
  assert.equal(
    zaloBotPayload.shouldSendZaloChatIdWelcome({
      userText: "",
      eventName: "follow",
      isFirstInteraction: false,
    }),
    true
  );
  assert.equal(
    zaloBotPayload.shouldSendZaloChatIdWelcome({
      userText: "",
      eventName: "user_follow",
      isFirstInteraction: false,
    }),
    true
  );
  assert.equal(
    zaloBotPayload.shouldSendZaloChatIdWelcome({
      userText: "/start",
      eventName: "message.text.received",
      isFirstInteraction: false,
    }),
    true
  );
  assert.equal(
    zaloBotPayload.shouldSendZaloChatIdWelcome({
      userText: "Dạ phụ huynh bé An",
      eventName: "message.text.received",
      isFirstInteraction: true,
    }),
    true
  );
  assert.equal(
    zaloBotPayload.shouldSendZaloChatIdWelcome({
      userText: "Hi",
      eventName: "message.text.received",
      isFirstInteraction: false,
    }),
    true
  );
  assert.equal(
    zaloBotPayload.shouldSendZaloChatIdWelcome({
      userText: "",
      eventName: "unfollow",
      isFirstInteraction: true,
    }),
    false
  );
  assert.equal(
    zaloBotPayload.shouldSendZaloChatIdWelcome({
      userText: "Cảm ơn trung tâm ạ",
      eventName: "message.text.received",
      isFirstInteraction: false,
    }),
    false
  );
});
