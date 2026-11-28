import crypto from "crypto";

/**
 * passwordHash.ts — Băm và kiểm tra mật khẩu an toàn bằng scrypt + salt ngẫu nhiên.
 *
 * Hỗ trợ tương thích ngược: các mật khẩu cũ chưa băm (plaintext trong DB) vẫn
 * được kiểm tra constant-time để không làm gián đoạn tài khoản hiện hữu, đồng
 * thời cho phép nâng cấp ngầm sang `scrypt$` khi người dùng đăng nhập thành công.
 */

const SCRYPT_PREFIX = "scrypt$";
const SCRYPT_KEYLEN = 64;

export function isPasswordHashed(value: string): boolean {
  if (!value || !value.startsWith(SCRYPT_PREFIX)) return false;
  const parts = value.split("$");
  return parts.length === 3 && parts[1].length > 0 && parts[2].length > 0;
}

export function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(plain, salt, SCRYPT_KEYLEN).toString("hex");
  return `${SCRYPT_PREFIX}${salt}$${derived}`;
}

export function verifyPassword(plain: string, stored: string): boolean {
  if (!stored) return false;

  if (isPasswordHashed(stored)) {
    const parts = stored.split("$");
    if (parts.length !== 3) return false;
    const [, salt, hashHex] = parts;
    if (!salt || !hashHex) return false;

    try {
      const expectedBuf = Buffer.from(hashHex, "hex");
      const actualBuf = crypto.scryptSync(plain, salt, SCRYPT_KEYLEN);
      if (expectedBuf.length !== actualBuf.length) return false;
      return crypto.timingSafeEqual(expectedBuf, actualBuf);
    } catch {
      return false;
    }
  }

  // Tương thích ngược với mật khẩu plaintext cũ: so sánh constant-time trên SHA-256.
  const actualDigest = crypto.createHash("sha256").update(plain, "utf8").digest();
  const expectedDigest = crypto.createHash("sha256").update(stored, "utf8").digest();
  return crypto.timingSafeEqual(actualDigest, expectedDigest);
}
