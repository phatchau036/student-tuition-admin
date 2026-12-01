/**
 * Unit tests cho tích hợp SePay Webhook & VietQR:
 *  - src/lib/sepayWebhookParser.ts
 *  - Fail-Closed guard trong src/server/services/sepay-webhook.service.ts
 *
 * Chạy: npm test
 */

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "../..");

const {
  stripVietnameseForQr,
  resolveVietQrBankId,
  normalizeBankAccount,
  buildSepayTransferContent,
  buildVietQrImageUrl,
  extractSepayAuthToken,
  getVietnamNowParts,
  parseSepayTransactionPeriod,
  isAccountMatchingSchool,
  matchStudentFromSepayContent,
  evaluateSepayPaymentAmount,
} = require("../../src/lib/sepayWebhookParser.ts");

test("sepayWebhookParser.ts thuần client, không import Node/server/@/", () => {
  const parserPath = path.join(ROOT, "src", "lib", "sepayWebhookParser.ts");
  const content = fs.readFileSync(parserPath, "utf8");
  assert.equal(/^\s*import\s+/m.test(content), false, "Phải giữ parser thuần không có import");
});

test("sepay-webhook.service.ts thực thi Fail-Closed (401 khi chưa cấu hình API Key) và hỗ trợ dry-run", () => {
  const svcPath = path.join(ROOT, "src", "server", "services", "sepay-webhook.service.ts");
  const content = fs.readFileSync(svcPath, "utf8");
  assert.ok(content.includes("configuredSchools.length === 0"));
  assert.ok(content.includes("crypto.timingSafeEqual"));
  assert.ok(content.includes("x-sepay-dry-run"));
});

test("resolveVietQrBankId và normalizeBankAccount chuẩn hóa đúng Bank ID img.vietqr.io", () => {
  assert.equal(resolveVietQrBankId("MBBank"), "MB");
  assert.equal(resolveVietQrBankId("MB Bank"), "MB");
  assert.equal(resolveVietQrBankId("Ngân hàng Quân Đội"), "MB");
  assert.equal(resolveVietQrBankId("Vietcombank"), "VCB");
  assert.equal(resolveVietQrBankId("vcb"), "VCB");
  assert.equal(resolveVietQrBankId("VietinBank"), "ICB");
  assert.equal(resolveVietQrBankId("Techcombank"), "TCB");
  assert.equal(resolveVietQrBankId("Agribank"), "VBA");
  assert.equal(resolveVietQrBankId("970422"), "970422");

  assert.equal(normalizeBankAccount(" 1017 588.888-9 "), "10175888889");
  assert.equal(stripVietnameseForQr("Trung Tâm Hồng Ân"), "Trung Tam Hong An");
});

test("buildSepayTransferContent và buildVietQrImageUrl tạo URL VietQR đồng bộ cú pháp", () => {
  const content = buildSepayTransferContent({
    prefix: "hp",
    studentCodeOrPhone: "HS05",
    month: "2026-12",
    includeMonth: true,
  });
  assert.equal(content, "HP HS05 T12 2026");

  const overdueContent = buildSepayTransferContent({
    prefix: "HP",
    studentCodeOrPhone: "HS05",
    month: "2026-12",
    includeMonth: false,
  });
  assert.equal(overdueContent, "HP HS05");

  const qrUrl = buildVietQrImageUrl({
    bankName: "MB Bank",
    accountNumber: "0987 654 321",
    amount: 1500000,
    addInfo: content,
    accountName: "Trung Tâm Âm Nhạc",
  });
  assert.ok(qrUrl.startsWith("https://img.vietqr.io/image/MB-0987654321-compact2.png?"));
  assert.ok(qrUrl.includes("amount=1500000"));
  assert.ok(qrUrl.includes("addInfo=HP+HS05+T12+2026"));
  assert.ok(qrUrl.includes("accountName=TRUNG+TAM+AM+NHAC"));

  assert.equal(
    buildVietQrImageUrl({
      bankName: "MBBank",
      accountNumber: "123456",
      amount: 0,
      addInfo: "HP HS05",
    }),
    ""
  );
});

test("extractSepayAuthToken tách chuẩn header Apikey và Bearer", () => {
  assert.equal(extractSepayAuthToken("Apikey sepay_secret_123"), "sepay_secret_123");
  assert.equal(extractSepayAuthToken("apikey   MY_KEY "), "MY_KEY");
  assert.equal(extractSepayAuthToken("Bearer tok_abc"), "tok_abc");
  assert.equal(extractSepayAuthToken("Basic abcdef"), "");
  assert.equal(extractSepayAuthToken(""), "");
});

test("getVietnamNowParts dùng đúng múi giờ Asia/Ho_Chi_Minh (00:30 VN = 17:30 UTC hôm trước)", () => {
  const utcEvening = new Date("2026-11-30T17:30:00.000Z");
  const vn = getVietnamNowParts(utcEvening);
  assert.equal(vn.todayIso, "2026-12-01");
  assert.equal(vn.currentMonth, "2026-12");
});

test("parseSepayTransactionPeriod không bắt nhầm mã tham chiếu ngân hàng (FT12..., CT09...)", () => {
  const refDec = new Date("2026-06-15T10:00:00.000Z");

  // FT122601234567 và CT09112233 KHÔNG được bắt nhầm thành tháng 12 hoặc tháng 9
  const vcbNoMonth = parseSepayTransactionPeriod({
    content: "MBVCB.654321.FT122601234567.HP HS05 dong hoc phi.CT09112233",
    transactionDate: "2026-06-15 09:10:00",
    now: refDec,
  });
  assert.equal(vcbNoMonth.period, "2026-06");
  assert.equal(vcbNoMonth.explicit, false);
  assert.equal(vcbNoMonth.paidDate, "2026-06-15");

  // Ngày 01/12/2026 trong mô tả giao dịch KHÔNG được bắt nhầm thành tháng 12 nếu TX ở tháng 10
  const dateInMemo = parseSepayTransactionPeriod({
    content: "HP HS05 ngay 01/12/2026",
    transactionDate: "2026-10-05 14:00:00",
  });
  assert.equal(dateInMemo.period, "2026-10");
  assert.equal(dateInMemo.explicit, false);

  // T10 2026 / THÁNG 9 / 2026-11 / 03/2027 phải bắt chuẩn
  assert.deepEqual(
    parseSepayTransactionPeriod({
      content: "FT12999999 HP HS05 T10 2026",
      transactionDate: "2026-09-28 11:00:00",
    }),
    { period: "2026-10", explicit: true, paidDate: "2026-09-28" }
  );
  assert.equal(
    parseSepayTransactionPeriod({
      content: "Dong hoc phi Tháng 9 cho be",
      transactionDate: "2026-09-02 08:00:00",
    }).period,
    "2026-09"
  );
  assert.equal(
    parseSepayTransactionPeriod({
      content: "HP HS05 2026-11",
      transactionDate: "2026-10-29 08:00:00",
    }).period,
    "2026-11"
  );
  assert.equal(
    parseSepayTransactionPeriod({
      content: "HP HS05 T1",
      transactionDate: "2026-12-29 08:00:00",
    }).period,
    "2027-01"
  );
});

test("isAccountMatchingSchool đối chiếu STK chính và subAccount khi bỏ định dạng", () => {
  assert.equal(isAccountMatchingSchool("1017588888", "", "1017 588.888"), true);
  assert.equal(isAccountMatchingSchool("9999999999", "VA1017", "VA-1017"), true);
  assert.equal(isAccountMatchingSchool("1111222233", "", "1017588888"), false);
  assert.equal(isAccountMatchingSchool("1111222233", "", ""), true);
});

test("matchStudentFromSepayContent ưu tiên mã HS, viết liền, SĐT có ranh giới & xử lý trùng SĐT anh chị em", () => {
  const students = [
    {
      id: "s1",
      student_code: "HS01",
      name: "Nguyễn Minh Anh",
      phone: "0981112233",
      status: "studying",
    },
    {
      id: "s10",
      student_code: "HS10",
      name: "Trần Bảo Long",
      phone: "0982223344",
      status: "studying",
    },
    { id: "s5", student_code: "HS05", name: "LêGia Huy", phone: "0983334455", status: "studying" },
    {
      id: "s-drop",
      student_code: "HS08",
      name: "Cựu Học Sinh",
      phone: "0985556677",
      status: "dropped",
    },
    {
      id: "s-cur",
      student_code: "HS09",
      name: "Em Đang Học",
      phone: "0985556677",
      status: "studying",
    },
    {
      id: "sib1",
      student_code: "HS11",
      name: "Phạm Gia Bảo",
      phone: "0987778899",
      status: "studying",
    },
    {
      id: "sib2",
      student_code: "HS12",
      name: "Phạm Gia Hân",
      phone: "0987778899",
      status: "studying",
    },
  ];

  // Viết liền HPHS10 không nhầm sang HS01
  const r1 = matchStudentFromSepayContent({
    content: "MBVCB HPHS10 T12 2026",
    prefix: "HP",
    students,
  });
  assert.equal(r1.kind, "matched");
  assert.equal(r1.student.id, "s10");

  // Fallback HS5 -> HS05 khi không có HS5
  const r2 = matchStudentFromSepayContent({
    content: "HP HS5 dong tien",
    prefix: "HP",
    students,
  });
  assert.equal(r2.kind, "matched");
  assert.equal(r2.student.id, "s5");

  // SĐT trùng giữa dropped và studying -> chọn studying
  const r3 = matchStudentFromSepayContent({
    content: "Chuyen tien 0985556677",
    students,
  });
  assert.equal(r3.kind, "matched");
  assert.equal(r3.student.id, "s-cur");

  // 2 anh chị em dùng chung SĐT: thiếu tên -> ambiguous (không đoán bừa)
  const r4 = matchStudentFromSepayContent({
    content: "Hoc phi 0987778899",
    students,
  });
  assert.equal(r4.kind, "ambiguous");

  // 2 anh chị em dùng chung SĐT nhưng có tên bé -> khớp đúng bé
  const r5 = matchStudentFromSepayContent({
    content: "Hoc phi Gia Han 0987778899",
    students,
  });
  assert.equal(r5.kind, "matched");
  assert.equal(r5.student.id, "sib2");

  // Số tham chiếu chứa 9 số của HS khác nhưng dính liền chữ số khác -> KHÔNG khớp nhầm
  const r6 = matchStudentFromSepayContent({
    content: "FT99998333445511 chuyen khoan",
    students,
  });
  assert.equal(r6.kind, "unmatched");
});

test("evaluateSepayPaymentAmount chặn thiếu tiền và hỗ trợ gạch nợ gộp khi trả đủ nợ dồn", () => {
  // Chuyển thiếu tiền -> underpaid
  const shortRes = evaluateSepayPaymentAmount({
    transferAmount: 500000,
    expectedPeriodAmount: 1500000,
    explicitPeriod: true,
    targetPeriod: "2026-12",
    cycleMonths: 1,
  });
  assert.equal(shortRes.status, "underpaid");
  assert.equal(shortRes.shortfall, 1000000);

  // Chuyển đúng hoặc dư một kỳ
  const exactRes = evaluateSepayPaymentAmount({
    transferAmount: 1600000,
    expectedPeriodAmount: 1500000,
    explicitPeriod: true,
    targetPeriod: "2026-12",
    cycleMonths: 1,
  });
  assert.equal(exactRes.status, "ok");
  assert.equal(exactRes.overpayment, 100000);

  // Đang nợ 3 tháng (10, 11, 12), chuyển tổng tiền gộp qua QR (không ghi tháng cụ thể) -> gạch gộp 3 tháng
  const lumpRes = evaluateSepayPaymentAmount({
    transferAmount: 3000000,
    expectedPeriodAmount: 1000000,
    overdueMonths: [
      { month: "2026-10", amount: 1000000 },
      { month: "2026-11", amount: 1000000 },
      { month: "2026-12", amount: 1000000 },
    ],
    explicitPeriod: false,
    targetPeriod: "2026-12",
    cycleMonths: 1,
  });
  assert.equal(lumpRes.status, "ok_multi_month");
  assert.equal(lumpRes.startPeriod, "2026-10");
  assert.equal(lumpRes.endPeriod, "2026-12");
});
