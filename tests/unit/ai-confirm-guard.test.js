/**
 * Unit tests cho Bộ bảo vệ xác nhận 2 bước (2-Step Confirm Guard) của Trợ lý AI & Zalo Bot:
 *  - src/lib/aiConfirmGuard.ts
 *
 * Chạy: npm test
 */

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  classifyConfirmationReply,
  savePendingConfirmation,
  getPendingConfirmation,
  consumePendingConfirmation,
  clearPendingConfirmation,
  formatConfirmationPrompt,
} = require("../../src/lib/aiConfirmGuard.ts");

test("classifyConfirmationReply nhận diện chính xác câu xác nhận tiếng Việt/Anh có dấu câu hoặc emoji", () => {
  for (const phrase of [
    "ok",
    "OK!",
    "okie.",
    "okay",
    "uk",
    "đồng ý",
    "Đồng ý nha!",
    "xác nhận",
    "Xác nhận đi",
    "confirm",
    "yes",
    "chắc chắn",
    "làm đi",
    "thực hiện đi",
    "duyệt",
    "đúng rồi làm đi",
    "ok em 👍",
    "ok nha",
    "ok nhé",
    "ok xóa đi",
    "chốt đi",
    "chốt nha",
  ]) {
    assert.equal(classifyConfirmationReply(phrase), "confirm", `Kỳ vọng confirm với '${phrase}'`);
  }
});

test("classifyConfirmationReply nhận diện chính xác câu hủy bỏ và trả 'other' với câu dài/lạc đề", () => {
  for (const phrase of [
    "hủy",
    "Hủy bỏ",
    "hủy đi!",
    "cancel",
    "không",
    "ko",
    "no",
    "thôi",
    "dừng",
    "bỏ qua",
    "không xóa",
    "thôi đừng làm",
    "hủy nha",
  ]) {
    assert.equal(classifyConfirmationReply(phrase), "cancel", `Kỳ vọng cancel với '${phrase}'`);
  }

  for (const otherPhrase of [
    "",
    "   ",
    "ok bạn ơi hãy thêm giúp tôi học sinh Nguyễn Văn An học Piano thứ 2 4",
    "ok nhưng đổi sang giáo viên khác đi và kiểm tra lại học phí giúp tôi",
    "thêm giáo viên mới tên Cô Hoa SĐT 0912345678",
    "doanh thu tháng này bao nhiêu?",
  ]) {
    assert.equal(
      classifyConfirmationReply(otherPhrase),
      "other",
      `Kỳ vọng other với '${otherPhrase}'`
    );
  }
});

test("savePendingConfirmation / getPendingConfirmation / consumePendingConfirmation / clearPendingConfirmation an toàn 1 lần", async () => {
  const key = `test-session-${Date.now()}`;
  clearPendingConfirmation(key);
  assert.equal(getPendingConfirmation(key), null);

  const saved = savePendingConfirmation(key, {
    schoolId: "school-default",
    toolName: "delete_student_action",
    args: { student_name_or_code: "HS01" },
    summaryText: "Xóa HS01",
  });
  assert.ok(saved.id.startsWith("conf-"));
  assert.equal(saved.sessionKey, key);
  assert.equal(getPendingConfirmation(key)?.toolName, "delete_student_action");

  // Consume chỉ trả về đúng 1 lần, lần sau phải null
  const consumed = consumePendingConfirmation(key);
  assert.equal(consumed?.toolName, "delete_student_action");
  assert.deepEqual(consumed?.args, { student_name_or_code: "HS01" });
  assert.equal(getPendingConfirmation(key), null);
  assert.equal(consumePendingConfirmation(key), null);

  // Kiểm tra clear
  savePendingConfirmation(key, {
    schoolId: "school-1",
    toolName: "manage_teacher_action",
    args: { action: "delete", teacher_name_or_phone: "tc-1" },
    summaryText: "Xóa GV",
  });
  clearPendingConfirmation(key);
  assert.equal(getPendingConfirmation(key), null);

  // Kiểm tra hết hạn TTL
  savePendingConfirmation(
    key,
    {
      schoolId: "school-1",
      toolName: "manage_staff_action",
      args: { action: "delete", username_or_name: "letan" },
      summaryText: "Xóa nhân viên",
    },
    10
  );
  await new Promise((resolve) => setTimeout(resolve, 25));
  assert.equal(getPendingConfirmation(key), null);
});

test("formatConfirmationPrompt trình bày rõ hành động, đối tượng, chi tiết, lưu ý và hướng dẫn OK/Hủy", () => {
  const text = formatConfirmationPrompt({
    actionTitle: "Xóa giáo viên",
    targetLabel: "Cô Minh Anh (0912345678)",
    details: ["Gỡ phân công khỏi 3 học sinh", "Xóa vĩnh viễn hồ sơ giáo viên"],
    warning: "Không thể hoàn tác",
  });

  assert.ok(text.includes("⚠️ YÊU CẦU XÁC NHẬN THAO TÁC"));
  assert.ok(text.includes("• Hành động: Xóa giáo viên"));
  assert.ok(text.includes("• Đối tượng: Cô Minh Anh (0912345678)"));
  assert.ok(text.includes("• Gỡ phân công khỏi 3 học sinh"));
  assert.ok(text.includes("• Lưu ý: Không thể hoàn tác"));
  assert.ok(text.includes('Nhắn "OK"'));
  assert.ok(text.includes('"Hủy"'));
});
