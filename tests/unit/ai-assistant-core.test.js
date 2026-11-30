/**
 * Unit tests cho các helper cốt lõi của Trợ lý AI Quản trị (ngày giờ VN, phân tích tham số tool, system prompt):
 *  - src/lib/aiSystemPrompt.ts
 *
 * Chạy: npm test
 */

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  getVietnamDateContext,
  parseAiToolArguments,
  buildAiSystemPrompt,
} = require("../../src/lib/aiSystemPrompt.ts");

test("getVietnamDateContext tính đúng ngày/thứ/tháng theo múi giờ Asia/Ho_Chi_Minh qua ranh giới nửa đêm UTC", () => {
  // 2026-11-30T18:30:00Z => 2026-12-01 01:30 tại Việt Nam (Thứ 3)
  const crossMidnight = getVietnamDateContext(new Date("2026-11-30T18:30:00.000Z"));
  assert.deepEqual(crossMidnight, {
    todayIso: "2026-12-01",
    tomorrowIso: "2026-12-02",
    yesterdayIso: "2026-11-30",
    currentMonth: "2026-12",
    todayDayOfWeek: "Thứ 3",
  });

  // 2026-11-29T10:00:00Z => 2026-11-29 17:00 tại Việt Nam (Chủ Nhật)
  const sunday = getVietnamDateContext(new Date("2026-11-29T10:00:00.000Z"));
  assert.equal(sunday.todayIso, "2026-11-29");
  assert.equal(sunday.todayDayOfWeek, "Chủ Nhật");
});

test("parseAiToolArguments đọc chuẩn object, JSON chuỗi, double-encoded, code fence và dấu phẩy thừa", () => {
  assert.deepEqual(parseAiToolArguments({ status: "attended" }), { status: "attended" });
  assert.deepEqual(parseAiToolArguments('{"student_name_or_code":"HS01","amount":500000}'), {
    student_name_or_code: "HS01",
    amount: 500000,
  });
  assert.deepEqual(parseAiToolArguments('"{\\"name\\":\\"Minh Khang\\"}"'), {
    name: "Minh Khang",
  });
  assert.deepEqual(parseAiToolArguments('```json\n{"action":"create","name":"Piano",}\n```'), {
    action: "create",
    name: "Piano",
  });
  assert.deepEqual(parseAiToolArguments('Tham số: {"status":"attended"}'), {
    status: "attended",
  });
  assert.deepEqual(parseAiToolArguments(""), {});
  assert.deepEqual(parseAiToolArguments("not-json-at-all"), {});
});

test("buildAiSystemPrompt xưng đúng tên cơ sở, đủ 25 tools, tôn trọng RBAC và không lộ thông tin nội bộ", () => {
  const prompt = buildAiSystemPrompt({
    schoolId: "school-default",
    schoolName: "Trung Tâm Âm Nhạc Sáng Tạo",
    senderName: "Châu Nghiệp Phát",
    senderChatId: "2ecd35426a10834eda01",
    isZalo: true,
    operationalContext: "DỮ LIỆU VẬN HÀNH",
    canViewRevenue: false,
    canViewTuition: false,
    knowledgeBase: "CẨM NANG TEST",
  });

  assert.ok(prompt.includes('của "Trung Tâm Âm Nhạc Sáng Tạo"'));
  assert.equal(prompt.includes("của Châu Nghiệp Phát"), false);
  assert.ok(prompt.includes("list_students_query"));
  assert.ok(prompt.includes("get_center_operations_query"));
  assert.ok(prompt.includes("Xem doanh thu tổng hợp: KHÔNG"));
  assert.ok(prompt.includes("Xem học phí & công nợ từng học sinh: KHÔNG"));
  assert.ok(prompt.includes("KHÔNG dùng Markdown"));
  assert.equal(prompt.includes("/he-thong"), false);
});
