/**
 * Unit tests cho chuẩn hóa Zalo Chat ID và phân tích lệnh /setchatid của Trợ lý AI / Zalo:
 *  - src/lib/aiZaloChatId.ts
 *
 * Chạy: npm test
 */

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  parseZaloChatIdInput,
  parseSetChatIdSlashArgs,
  isLikelyZaloChatId,
  validatePhoneInput,
  resolvePhoneAndZaloChatIdArgs,
  extractNaturalSetZaloChatIdIntent,
} = require("../../src/lib/aiZaloChatId.ts");

test("parseZaloChatIdInput trả về omit khi undefined và clear khi null/rỗng/từ khóa gỡ liên kết", () => {
  assert.deepEqual(parseZaloChatIdInput(undefined), { mode: "omit" });
  assert.deepEqual(parseZaloChatIdInput(null), { mode: "clear", value: null });
  assert.deepEqual(parseZaloChatIdInput(""), { mode: "clear", value: null });
  assert.deepEqual(parseZaloChatIdInput("   "), { mode: "clear", value: null });

  for (const token of [
    "clear",
    "NONE",
    "null",
    "remove",
    "unlink",
    "xóa",
    "xoa",
    "Gỡ",
    "hủy",
    "bỏ",
    "rỗng",
    "chưa có",
    "không có",
    "chưa liên kết",
  ]) {
    assert.deepEqual(
      parseZaloChatIdInput(token),
      { mode: "clear", value: null },
      `Kỳ vọng clear với '${token}'`
    );
  }
});

test("parseZaloChatIdInput trích xuất chính xác mã Zalo Chat ID số, hex, có ký tự trích dẫn ngoài", () => {
  assert.deepEqual(parseZaloChatIdInput("246845883529197922"), {
    mode: "set",
    value: "246845883529197922",
  });
  assert.deepEqual(parseZaloChatIdInput("  `246845883529197922`  "), {
    mode: "set",
    value: "246845883529197922",
  });
  assert.deepEqual(parseZaloChatIdInput('  "u_abc-123.xyz:42"  '), {
    mode: "set",
    value: "u_abc-123.xyz:42",
  });
  assert.deepEqual(parseZaloChatIdInput("'zalo_hex_9988aabb'"), {
    mode: "set",
    value: "zalo_hex_9988aabb",
  });
});

test("parseZaloChatIdInput từ chối chuỗi chứa khoảng trắng hoặc dài quá 128 ký tự", () => {
  const withSpaces = parseZaloChatIdInput("chat id của bé");
  assert.equal(withSpaces.mode, "invalid");

  const tooLong = parseZaloChatIdInput("A".repeat(129));
  assert.equal(tooLong.mode, "invalid");

  const maxAllowed = parseZaloChatIdInput("A".repeat(128));
  assert.deepEqual(maxAllowed, { mode: "set", value: "A".repeat(128) });
});

test("parseSetChatIdSlashArgs phân tích đúng cú pháp dấu gạch đứng (|) và dấu cách", () => {
  assert.deepEqual(parseSetChatIdSlashArgs("Nguyễn Minh Khang | 246845883529197922"), {
    studentQuery: "Nguyễn Minh Khang",
    zaloChatId: "246845883529197922",
  });

  assert.deepEqual(parseSetChatIdSlashArgs("HS01 9988776655"), {
    studentQuery: "HS01",
    zaloChatId: "9988776655",
  });

  assert.deepEqual(parseSetChatIdSlashArgs("Châu Nghiệp Phát `u_12345`"), {
    studentQuery: "Châu Nghiệp Phát",
    zaloChatId: "u_12345",
  });
});

test("parseSetChatIdSlashArgs hỗ trợ từ khóa tự gắn (toi/me/cuatoi) và từ khóa gỡ (xoa/clear)", () => {
  assert.deepEqual(parseSetChatIdSlashArgs("Minh Khang | tôi", "246845883529197922"), {
    studentQuery: "Minh Khang",
    zaloChatId: "246845883529197922",
  });
  assert.deepEqual(parseSetChatIdSlashArgs("HS02 me", "admin_999"), {
    studentQuery: "HS02",
    zaloChatId: "admin_999",
  });
  assert.deepEqual(parseSetChatIdSlashArgs("HS03 | cua toi", "admin_999"), {
    studentQuery: "HS03",
    zaloChatId: "admin_999",
  });

  const missingSender = parseSetChatIdSlashArgs("HS02 | toi", "");
  assert.ok("error" in missingSender);

  assert.deepEqual(parseSetChatIdSlashArgs("HS01 | xóa"), {
    studentQuery: "HS01",
    zaloChatId: "",
  });
  assert.deepEqual(parseSetChatIdSlashArgs("Minh Khang clear"), {
    studentQuery: "Minh Khang",
    zaloChatId: "",
  });
});

test("parseSetChatIdSlashArgs báo lỗi rõ ràng khi thiếu tham số hoặc sai cú pháp", () => {
  assert.ok("error" in parseSetChatIdSlashArgs(""));
  assert.ok("error" in parseSetChatIdSlashArgs("HS01"));
  assert.ok("error" in parseSetChatIdSlashArgs("HS01 | "));
  assert.ok("error" in parseSetChatIdSlashArgs("| 123456"));
  assert.ok("error" in parseSetChatIdSlashArgs("HS01 | chat id sai"));
});

test("isLikelyZaloChatId phân biệt chính xác mã Zalo Chat ID (hex, số dài, tiền tố) với SĐT thật", () => {
  assert.equal(isLikelyZaloChatId("0277a920c77f2e21776e"), true);
  assert.equal(isLikelyZaloChatId("2ecd35426a10834eda01"), true);
  assert.equal(isLikelyZaloChatId("`0277a920c77f2e21776e`"), true);
  assert.equal(isLikelyZaloChatId("246845883529197922"), true);
  assert.equal(isLikelyZaloChatId("u_12345"), true);

  assert.equal(isLikelyZaloChatId("0816509410"), false);
  assert.equal(isLikelyZaloChatId("+84912345678"), false);
  assert.equal(isLikelyZaloChatId("HS01"), false);
  assert.equal(isLikelyZaloChatId("abcdefghijkl"), false);
  assert.equal(isLikelyZaloChatId(""), false);
});

test("validatePhoneInput phân biệt SĐT hợp lệ, mã Chat ID bị nhầm và chuỗi sai định dạng", () => {
  assert.deepEqual(validatePhoneInput(undefined), { mode: "empty" });
  assert.deepEqual(validatePhoneInput("  "), { mode: "empty" });
  assert.deepEqual(validatePhoneInput("0816509410"), {
    mode: "valid",
    phone: "0816509410",
    digits: "0816509410",
  });
  assert.deepEqual(validatePhoneInput("+84 912.345.678"), {
    mode: "valid",
    phone: "+84 912.345.678",
    digits: "84912345678",
  });
  assert.deepEqual(validatePhoneInput("0277a920c77f2e21776e"), {
    mode: "zalo_chat_id",
    chatId: "0277a920c77f2e21776e",
  });
  assert.deepEqual(validatePhoneInput("246845883529197922"), {
    mode: "zalo_chat_id",
    chatId: "246845883529197922",
  });
  assert.equal(validatePhoneInput("abc0123").mode, "invalid");
  assert.equal(validatePhoneInput("12345").mode, "invalid");
  assert.equal(validatePhoneInput("01234567890123").mode, "invalid");
});

test("resolvePhoneAndZaloChatIdArgs tự chuyển hướng an toàn Chat ID khỏi ô SĐT và chặn xung đột", () => {
  const redirected = resolvePhoneAndZaloChatIdArgs("0277a920c77f2e21776e", undefined);
  assert.deepEqual(redirected, {
    ok: true,
    phone: { mode: "omit" },
    zaloChatId: { mode: "set", value: "0277a920c77f2e21776e" },
    redirectedFromPhone: true,
  });

  const duplicateSame = resolvePhoneAndZaloChatIdArgs(
    "0277a920c77f2e21776e",
    "0277a920c77f2e21776e"
  );
  assert.deepEqual(duplicateSame, {
    ok: true,
    phone: { mode: "omit" },
    zaloChatId: { mode: "set", value: "0277a920c77f2e21776e" },
    redirectedFromPhone: false,
  });

  const conflict = resolvePhoneAndZaloChatIdArgs("0277a920c77f2e21776e", "246845883529197922");
  assert.equal(conflict.ok, false);

  const bothValid = resolvePhoneAndZaloChatIdArgs("0816509410", "0277a920c77f2e21776e");
  assert.deepEqual(bothValid, {
    ok: true,
    phone: { mode: "set", phone: "0816509410", digits: "0816509410" },
    zaloChatId: { mode: "set", value: "0277a920c77f2e21776e" },
    redirectedFromPhone: false,
  });

  assert.equal(resolvePhoneAndZaloChatIdArgs("not-a-phone", undefined).ok, false);
});

test("extractNaturalSetZaloChatIdIntent nhận diện đúng các mẫu câu gắn Chat ID tiếng Việt và loại trừ ngoại lệ", () => {
  assert.deepEqual(
    extractNaturalSetZaloChatIdIntent(
      "Giúp tôi cài zalo id cho học sinh Nghiệp Phát đi 0277a920c77f2e21776e\nSao kêu gắn rồi đây là chat id của châu nghiệp phát đây",
      "2ecd35426a10834eda01"
    ),
    {
      studentQuery: "Nghiệp Phát",
      zaloChatId: "0277a920c77f2e21776e",
    }
  );

  assert.deepEqual(
    extractNaturalSetZaloChatIdIntent(
      "0277a920c77f2e21776e\nSao kêu gắn rồi đây là chat id của châu nghiệp phát đây",
      "2ecd35426a10834eda01"
    ),
    {
      studentQuery: "châu nghiệp phát",
      zaloChatId: "0277a920c77f2e21776e",
    }
  );

  assert.deepEqual(
    extractNaturalSetZaloChatIdIntent(
      "Xin chào Tp Technology!\nEm là Bot báo cáo học thuật - Trợ lý tự động của trung tâm.\nChat ID của bạn là: 0277a920c77f2e21776e\n(Bạn có thể gửi mã Chat ID này cho trung tâm để nhận thông báo học phí và lịch học tự động qua Zalo).\nGắn bot cho phụ huynh này đi này là phụ huynh của châu nghiệp phát á",
      "2ecd35426a10834eda01"
    ),
    {
      studentQuery: "châu nghiệp phát",
      zaloChatId: "0277a920c77f2e21776e",
    }
  );

  assert.deepEqual(
    extractNaturalSetZaloChatIdIntent("Gắn zalo chat id cho HS01 là 0277a920c77f2e21776e nhé"),
    {
      studentQuery: "HS01",
      zaloChatId: "0277a920c77f2e21776e",
    }
  );

  assert.deepEqual(
    extractNaturalSetZaloChatIdIntent("Gắn zalo id 0277a920c77f2e21776e cho Nghiệp Phát giúp em ạ"),
    {
      studentQuery: "Nghiệp Phát",
      zaloChatId: "0277a920c77f2e21776e",
    }
  );

  // Negative cases
  assert.equal(
    extractNaturalSetZaloChatIdIntent("Gắn zalo chat id cho giáo viên Lan 0277a920c77f2e21776e"),
    null
  );
  assert.equal(
    extractNaturalSetZaloChatIdIntent(
      "Cập nhật học sinh Nghiệp Phát SĐT 0816509410 và zalo id 0277a920c77f2e21776e"
    ),
    null
  );
  assert.equal(
    extractNaturalSetZaloChatIdIntent(
      "0277a920c77f2e21776e có phải chat id của Nghiệp Phát không?"
    ),
    null
  );
  assert.equal(
    extractNaturalSetZaloChatIdIntent("Đã gắn 0277a920c77f2e21776e cho Nghiệp Phát chưa?"),
    null
  );
  assert.equal(extractNaturalSetZaloChatIdIntent("Lấy chat id gần đây"), null);
});
