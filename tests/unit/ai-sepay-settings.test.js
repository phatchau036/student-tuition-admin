/**
 * Unit tests cho chuẩn hóa cấu hình SePay/VietQR, che API Key và phân tích lệnh /setsepay:
 *  - src/lib/aiSepaySettings.ts
 *
 * Chạy: npm test
 */

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  normalizeSepayBankName,
  normalizeSepayAccountNumber,
  normalizeSepayPrefix,
  normalizeSepayApiKey,
  normalizeReconciliationMode,
  maskSepayApiKey,
  parseSetSepaySlashArgs,
} = require("../../src/lib/aiSepaySettings.ts");

test("normalizeSepayBankName chuẩn hóa bí danh ngân hàng Việt Nam thành mã VietQR viết liền", () => {
  assert.deepEqual(normalizeSepayBankName(undefined), { mode: "omit" });
  assert.deepEqual(normalizeSepayBankName(""), { mode: "clear", value: "" });
  assert.deepEqual(normalizeSepayBankName("xóa"), { mode: "clear", value: "" });

  assert.deepEqual(normalizeSepayBankName("MB"), { mode: "set", value: "MBBank" });
  assert.deepEqual(normalizeSepayBankName("MB Bank"), { mode: "set", value: "MBBank" });
  assert.deepEqual(normalizeSepayBankName("Ngân hàng Quân Đội"), { mode: "set", value: "MBBank" });
  assert.deepEqual(normalizeSepayBankName("vcb"), { mode: "set", value: "Vietcombank" });
  assert.deepEqual(normalizeSepayBankName("Techcombank"), { mode: "set", value: "Techcombank" });
  assert.deepEqual(normalizeSepayBankName("TCB"), { mode: "set", value: "Techcombank" });
  assert.deepEqual(normalizeSepayBankName("Á Châu"), { mode: "set", value: "ACB" });
  assert.deepEqual(normalizeSepayBankName("  `VietinBank`  "), {
    mode: "set",
    value: "VietinBank",
  });
  assert.deepEqual(normalizeSepayBankName("SHBVN Bank"), { mode: "set", value: "SHBVNBank" });

  assert.equal(normalizeSepayBankName("Ngân hàng @@@!!!").mode, "invalid");
});

test("normalizeSepayAccountNumber làm sạch khoảng trắng/dấu chấm/gạch ngang và kiểm tra độ dài", () => {
  assert.deepEqual(normalizeSepayAccountNumber(undefined), { mode: "omit" });
  assert.deepEqual(normalizeSepayAccountNumber(null), { mode: "clear", value: "" });
  assert.deepEqual(normalizeSepayAccountNumber("clear"), { mode: "clear", value: "" });

  assert.deepEqual(normalizeSepayAccountNumber(" 0901 234-567.8 "), {
    mode: "set",
    value: "09012345678",
  });
  assert.deepEqual(normalizeSepayAccountNumber("`VNC00112233`"), {
    mode: "set",
    value: "VNC00112233",
  });

  assert.equal(normalizeSepayAccountNumber("123").mode, "invalid");
  assert.equal(normalizeSepayAccountNumber("stk#khong_hop_le").mode, "invalid");
});

test("normalizeSepayPrefix chuẩn hóa chữ in hoa, mặc định HP khi xóa và chặn ký tự lạ", () => {
  assert.deepEqual(normalizeSepayPrefix(undefined), { mode: "omit" });
  assert.deepEqual(normalizeSepayPrefix(""), { mode: "set", value: "HP" });
  assert.deepEqual(normalizeSepayPrefix("clear"), { mode: "set", value: "HP" });
  assert.deepEqual(normalizeSepayPrefix(" `hp_tt1` "), { mode: "set", value: "HP_TT1" });

  assert.equal(normalizeSepayPrefix("HP 123").mode, "invalid");
  assert.equal(normalizeSepayPrefix("PREFIX_QUA_DAI_12345").mode, "invalid");
});

test("normalizeSepayApiKey và maskSepayApiKey xử lý chuẩn bí mật không rò rỉ plaintext", () => {
  assert.deepEqual(normalizeSepayApiKey(undefined), { mode: "omit" });
  assert.deepEqual(normalizeSepayApiKey("go"), { mode: "clear", value: "" });
  assert.deepEqual(normalizeSepayApiKey(" `SEPAY_SECRET_123456` "), {
    mode: "set",
    value: "SEPAY_SECRET_123456",
  });
  assert.equal(normalizeSepayApiKey("key co khoang trang").mode, "invalid");

  assert.equal(maskSepayApiKey(""), "Chưa cài đặt");
  assert.equal(maskSepayApiKey("123456"), "•••••• (đã cài đặt)");
  assert.equal(maskSepayApiKey("SEPAY_SECRET_123456"), "SEPA••••3456");
});

test("normalizeReconciliationMode nhận diện auto/manual tiếng Việt và tiếng Anh", () => {
  assert.deepEqual(normalizeReconciliationMode(undefined), { mode: "omit" });
  assert.deepEqual(normalizeReconciliationMode("auto"), { mode: "set", value: "auto" });
  assert.deepEqual(normalizeReconciliationMode("Tự động"), { mode: "set", value: "auto" });
  assert.deepEqual(normalizeReconciliationMode("bật"), { mode: "set", value: "auto" });
  assert.deepEqual(normalizeReconciliationMode("manual"), { mode: "set", value: "manual" });
  assert.deepEqual(normalizeReconciliationMode("Thủ công"), { mode: "set", value: "manual" });
  assert.deepEqual(normalizeReconciliationMode("tắt"), { mode: "set", value: "manual" });
  assert.equal(normalizeReconciliationMode("unknown").mode, "invalid");
});

test("parseSetSepaySlashArgs hỗ trợ cú pháp vị trí, key=value và bật/tắt nhanh", () => {
  assert.deepEqual(parseSetSepaySlashArgs("MBBank | 0901234567 | HP | SEPAY_KEY_12345"), {
    args: {
      bank_name: "MBBank",
      account_number: "0901234567",
      prefix: "HP",
      api_key: "SEPAY_KEY_12345",
    },
  });

  assert.deepEqual(
    parseSetSepaySlashArgs("bank=Vietcombank | stk=1017588888 | prefix=HP2 | mode=auto"),
    {
      args: {
        bank_name: "Vietcombank",
        account_number: "1017588888",
        prefix: "HP2",
        reconciliation_mode: "auto",
      },
    }
  );

  assert.deepEqual(parseSetSepaySlashArgs("bank=MB Bank stk=88889999 key=MYKEY_123456"), {
    args: {
      bank_name: "MB Bank",
      account_number: "88889999",
      api_key: "MYKEY_123456",
    },
  });

  assert.deepEqual(parseSetSepaySlashArgs("auto"), {
    args: { reconciliation_mode: "auto" },
  });
  assert.deepEqual(parseSetSepaySlashArgs("tắt"), {
    args: { reconciliation_mode: "manual" },
  });

  assert.ok("error" in parseSetSepaySlashArgs(""));
  assert.ok("error" in parseSetSepaySlashArgs("MBBank"));
  assert.ok("error" in parseSetSepaySlashArgs("unknown=123"));
});
