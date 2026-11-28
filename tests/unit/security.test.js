/**
 * Unit test cho các module bảo mật và tính toán cốt lõi:
 *  - src/lib/passwordHash.ts (scrypt + constant-time legacy SHA-256 fallback)
 *  - src/lib/sessionToken.ts (HMAC token signing/verification + strict/parent TTL)
 *  - src/lib/localhostGuard.ts (Localhost Guard IP/Host rules)
 *  - src/lib/tuition/dates.ts (countCoveredMonths, proRatePaymentAmount)
 *
 * Chạy: npm test
 */

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const moduleApi = require("node:module");
const { pathToFileURL } = require("node:url");

const SRC_ROOT = path.resolve(__dirname, "../../src");

if (typeof moduleApi.registerHooks === "function") {
  moduleApi.registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier.startsWith("@/")) {
        const mapped = path.join(SRC_ROOT, specifier.slice(2)) + ".ts";
        return nextResolve(pathToFileURL(mapped).href, context);
      }
      return nextResolve(specifier, context);
    },
  });
}

const passwordHash = require("../../src/lib/passwordHash.ts");
const sessionToken = require("../../src/lib/sessionToken.ts");
const localhostGuard = require("../../src/lib/localhostGuard.ts");
const tuitionDates = require("../../src/lib/tuition/dates.ts");

function makeHeaders(map = {}) {
  const normalized = new Map(Object.entries(map).map(([k, v]) => [k.toLowerCase(), v]));
  return {
    get(name) {
      return normalized.get(name.toLowerCase()) ?? null;
    },
  };
}

// =====================================================================
// 1. passwordHash.ts
// =====================================================================
test("hashPassword tạo hash định dạng scrypt$salt$key và verifyPassword xác thực đúng", () => {
  const hash1 = passwordHash.hashPassword("MatKhau!123");
  const hash2 = passwordHash.hashPassword("MatKhau!123");

  assert.equal(passwordHash.isPasswordHashed(hash1), true);
  assert.notEqual(hash1, hash2, "Mỗi lần băm phải sinh salt ngẫu nhiên khác nhau");
  assert.equal(passwordHash.verifyPassword("MatKhau!123", hash1), true);
  assert.equal(passwordHash.verifyPassword("SaiMatKhau", hash1), false);
  assert.equal(passwordHash.verifyPassword("MatKhau!123", ""), false);
});

test("verifyPassword hỗ trợ legacy plaintext constant-time cho tài khoản cũ", () => {
  assert.equal(passwordHash.isPasswordHashed("123456"), false);
  assert.equal(passwordHash.verifyPassword("123456", "123456"), true);
  assert.equal(passwordHash.verifyPassword("123457", "123456"), false);
});

// =====================================================================
// 2. sessionToken.ts
// =====================================================================
test("createSchoolAdminToken / decodeSchoolAdminToken ký và phát hiện token bị giả mạo", () => {
  const token = sessionToken.createSchoolAdminToken({
    adminId: "adm_1",
    schoolId: "school_a",
    pwdHash: "abc123",
  });
  const decoded = sessionToken.decodeSchoolAdminToken(token);
  assert.ok(decoded);
  assert.equal(decoded.signed, true);
  assert.equal(decoded.segments[1], "adm_1");
  assert.equal(decoded.segments[2], "school_a");

  // Sửa đổi signature => từ chối
  const [payloadPart, sigPart] = token.split(".");
  const tamperedSig = (sigPart[0] === "a" ? "b" : "a") + sigPart.slice(1);
  assert.equal(sessionToken.decodeSchoolAdminToken(`${payloadPart}.${tamperedSig}`), null);

  // Sửa payload => từ chối
  const fakePayload = Buffer.from("school_admin:adm_999:school_b:abc:1234", "utf8").toString(
    "base64url"
  );
  assert.equal(sessionToken.decodeSchoolAdminToken(`${fakePayload}.${sigPart}`), null);
});

test("decodeSchoolAdminToken từ chối legacy unsigned token khi SESSION_STRICT=on", () => {
  const legacyToken = Buffer.from("school_admin:adm_1:school-default:pass123", "utf8").toString(
    "base64"
  );
  const prevStrict = process.env.SESSION_STRICT;
  try {
    process.env.SESSION_STRICT = "off";
    const legacyDecoded = sessionToken.decodeSchoolAdminToken(legacyToken);
    assert.ok(legacyDecoded);
    assert.equal(legacyDecoded.signed, false);

    process.env.SESSION_STRICT = "on";
    assert.equal(sessionToken.decodeSchoolAdminToken(legacyToken), null);
  } finally {
    if (prevStrict === undefined) delete process.env.SESSION_STRICT;
    else process.env.SESSION_STRICT = prevStrict;
  }
});

test("createTeacherToken và decodeTeacherToken giữ đúng schoolId & teacherId", () => {
  const token = sessionToken.createTeacherToken({
    teacherId: "gv_42",
    schoolId: "school_hb",
    pwdHash: "hash_xyz",
  });
  const decoded = sessionToken.decodeTeacherToken(token);
  assert.ok(decoded);
  assert.equal(decoded.teacherId, "gv_42");
  assert.equal(decoded.schoolId, "school_hb");
  assert.equal(decoded.pwdHash, "hash_xyz");
  assert.equal(sessionToken.decodeTeacherToken("invalid.token"), null);
});

test("createParentToken và decodeParentToken chứa studentIds và kiểm tra TTL/chữ ký", () => {
  const token = sessionToken.createParentToken({
    identifier: "0901234567",
    schoolId: "school_parent",
    studentIds: ["stu_1", "stu_2"],
  });
  const decoded = sessionToken.decodeParentToken(token);
  assert.ok(decoded);
  assert.equal(decoded.identifier, "0901234567");
  assert.equal(decoded.schoolId, "school_parent");
  assert.deepEqual(decoded.studentIds, ["stu_1", "stu_2"]);

  const [, sigPart] = token.split(".");
  assert.equal(sessionToken.decodeParentToken(`tampered.${sigPart}`), null);
});

test("createSystemAdminToken và decodeSystemAdminToken hoạt động chính xác", () => {
  const token = sessionToken.createSystemAdminToken({
    username: "hethong",
    pwdHash: "sys_hash",
  });
  const decoded = sessionToken.decodeSystemAdminToken(token);
  assert.ok(decoded);
  assert.equal(decoded.username, "hethong");
  assert.equal(decoded.pwdHash, "sys_hash");
  assert.equal(sessionToken.decodeSystemAdminToken(`${token}x`), null);
});

// =====================================================================
// 3. localhostGuard.ts
// =====================================================================
test("normalizeIp chuẩn hóa IPv4-mapped IPv6 và khoảng trắng", () => {
  assert.equal(localhostGuard.normalizeIp(" ::ffff:127.0.0.1 "), "127.0.0.1");
  assert.equal(localhostGuard.normalizeIp("::ffff:192.168.1.10"), "192.168.1.10");
  assert.equal(localhostGuard.normalizeIp("::1"), "::1");
});

test("isLocalhostRequestAllowed chặn IP ngoài khi có X-Forwarded-For dù Host giả mạo localhost", () => {
  const spoofedHeaders = makeHeaders({
    "x-forwarded-for": "203.0.113.55, 10.0.0.1",
    host: "localhost:3000",
  });
  assert.equal(localhostGuard.isLocalhostRequestAllowed(spoofedHeaders, {}), false);

  const loopbackHeaders = makeHeaders({
    "x-forwarded-for": "::ffff:127.0.0.1",
    host: "example.com",
  });
  assert.equal(localhostGuard.isLocalhostRequestAllowed(loopbackHeaders, {}), true);
});

test("isLocalhostRequestAllowed tôn trọng HETHONG_ALLOWED_IPS và HETHONG_GUARD=off", () => {
  const vpnHeaders = makeHeaders({ "x-real-ip": "10.8.0.25", host: "admin.domain.vn" });
  assert.equal(localhostGuard.isLocalhostRequestAllowed(vpnHeaders, {}), false);
  assert.equal(
    localhostGuard.isLocalhostRequestAllowed(vpnHeaders, { HETHONG_ALLOWED_IPS: "10.8.0.25" }),
    true
  );
  assert.equal(
    localhostGuard.isLocalhostRequestAllowed(vpnHeaders, { HETHONG_GUARD: "off" }),
    true
  );
});

test("isLocalhostRequestAllowed fallback sang Host khi kết nối trực tiếp không có IP header", () => {
  assert.equal(
    localhostGuard.isLocalhostRequestAllowed(makeHeaders({ host: "localhost:3000" }), {}),
    true
  );
  assert.equal(
    localhostGuard.isLocalhostRequestAllowed(makeHeaders({ host: "127.0.0.1:3000" }), {}),
    true
  );
  assert.equal(
    localhostGuard.isLocalhostRequestAllowed(makeHeaders({ host: "192.168.1.50:3000" }), {}),
    false
  );
});

// =====================================================================
// 4. tuition/dates.ts (countCoveredMonths, proRatePaymentAmount)
// =====================================================================
test("countCoveredMonths đếm chính xác số tháng trong khoảng bao gồm biên năm", () => {
  assert.equal(tuitionDates.countCoveredMonths("2026-03", "2026-03"), 1);
  assert.equal(tuitionDates.countCoveredMonths("2026-03", "2026-05"), 3);
  assert.equal(tuitionDates.countCoveredMonths("2026-11", "2027-02"), 4);
  assert.equal(tuitionDates.countCoveredMonths("invalid", "2026-05"), 1);
});

test("proRatePaymentAmount chia tỷ lệ học phí chính xác và xử lý biên 0/âm", () => {
  assert.equal(tuitionDates.proRatePaymentAmount(3000000, 3, 2), 2000000);
  assert.equal(tuitionDates.proRatePaymentAmount(1000000, 3, 1), 333333);
  assert.equal(tuitionDates.proRatePaymentAmount(0, 3, 2), 0);
  assert.equal(tuitionDates.proRatePaymentAmount(-500000, 3, 2), 0);
  assert.equal(tuitionDates.proRatePaymentAmount(1000000, 3, -1), 0);
});
