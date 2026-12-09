import crypto from "crypto";
import { createLogger } from "@/lib/logger";

const log = createLogger("lib/sessionToken");

/**
 * sessionToken.ts — Sinh và xác thực token phiên bằng HMAC-SHA256 cho
 * Quản trị cơ sở, Chủ hệ thống, Giáo viên và Phụ huynh.
 *
 * Định dạng: base64url(payload).hmac32hex
 *
 * Tương thích ngược: token School Admin cũ (base64 thuần, không có dấu `.`) vẫn
 * được chấp nhận trừ khi bật `SESSION_STRICT=on`. Token của Super Admin, Giáo viên
 * và Phụ huynh bắt buộc có chữ ký HMAC hợp lệ.
 */

const PARENT_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function secret(): string {
  return (
    process.env.SESSION_SECRET ||
    process.env.SYSTEM_ADMIN_SECRET ||
    "sec_super_admin_system_key_2026"
  );
}

function systemSecret(): string {
  return process.env.SYSTEM_ADMIN_SECRET || "sec_super_admin_system_key_2026";
}

function signWith(payload: string, key: string): string {
  return crypto.createHmac("sha256", key).update(payload).digest("hex").slice(0, 32);
}

function sign(payload: string): string {
  return signWith(payload, secret());
}

function safeEqualHex(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, "utf8"), Buffer.from(b, "utf8"));
}

/** Tạo token đã ký cho một phiên School Admin. */
export function createSchoolAdminToken(input: {
  adminId: string;
  schoolId: string;
  pwdHash: string;
}): string {
  const payload = `school_admin:${input.adminId}:${input.schoolId}:${input.pwdHash}:${Date.now()}`;
  const payloadB64 = Buffer.from(payload, "utf8").toString("base64url");
  const signature = sign(payload);
  return `${payloadB64}.${signature}`;
}

export interface DecodedSchoolAdminToken {
  payload: string;
  segments: string[];
  /** true nếu token có chữ ký hợp lệ, false nếu là token cũ không ký. */
  signed: boolean;
}

/**
 * Giải mã token School Admin và kiểm tra chữ ký.
 * Trả về `null` nếu token hỏng, sai chữ ký, hoặc không đúng định dạng tối thiểu.
 */
export function decodeSchoolAdminToken(token: string): DecodedSchoolAdminToken | null {
  if (!token) return null;

  const isSigned = token.includes(".");
  // Mặc định bắt buộc chữ ký HMAC; chỉ chấp nhận legacy unsigned khi chủ động đặt SESSION_STRICT=off
  const strict = (process.env.SESSION_STRICT || "on").toLowerCase() !== "off";
  if (!isSigned && strict) return null;

  let payload: string;
  if (isSigned) {
    const [payloadB64, signature] = token.split(".");
    if (!payloadB64 || !signature) return null;
    try {
      payload = Buffer.from(payloadB64, "base64url").toString("utf8");
    } catch {
      return null;
    }
    const expected = sign(payload);
    if (!safeEqualHex(expected, signature)) {
      log.warn("Token School Admin có chữ ký không hợp lệ", {});
      return null;
    }
  } else {
    try {
      payload = Buffer.from(token, "base64").toString("utf8");
    } catch {
      return null;
    }
  }

  const segments = payload.split(":");
  if (segments.length < 4 || segments[0] !== "school_admin") return null;

  return { payload, segments, signed: isSigned };
}

/** Tạo token đã ký HMAC cho phiên Super Admin (không nhúng secret vào payload). */
export function createSystemAdminToken(input: { username: string; pwdHash: string }): string {
  const payload = `system_admin:${input.username}:${input.pwdHash}:${Date.now()}`;
  const payloadB64 = Buffer.from(payload, "utf8").toString("base64url");
  const signature = signWith(payload, systemSecret());
  return `${payloadB64}.${signature}`;
}

export interface DecodedSystemAdminToken {
  username: string;
  pwdHash: string;
  timestamp: number;
}

export function decodeSystemAdminToken(token: string): DecodedSystemAdminToken | null {
  if (!token || !token.includes(".")) return null;
  const [payloadB64, signature] = token.split(".");
  if (!payloadB64 || !signature) return null;

  let payload: string;
  try {
    payload = Buffer.from(payloadB64, "base64url").toString("utf8");
  } catch {
    return null;
  }

  const expected = signWith(payload, systemSecret());
  if (!safeEqualHex(expected, signature)) {
    log.warn("Token Super Admin có chữ ký không hợp lệ", {});
    return null;
  }

  const segments = payload.split(":");
  if (segments.length < 4 || segments[0] !== "system_admin") return null;

  const timestamp = Number(segments[segments.length - 1]);
  const pwdHash = segments[segments.length - 2];
  const username = segments.slice(1, -2).join(":");
  if (!username || !pwdHash || isNaN(timestamp)) return null;

  return { username, pwdHash, timestamp };
}

/** Tạo token đã ký HMAC cho phiên Giáo viên (/giao-vien). */
export function createTeacherToken(input: {
  teacherId: string;
  schoolId: string;
  pwdHash: string;
}): string {
  const payload = `teacher:${input.teacherId}:${input.schoolId}:${input.pwdHash}:${Date.now()}`;
  const payloadB64 = Buffer.from(payload, "utf8").toString("base64url");
  const signature = sign(payload);
  return `${payloadB64}.${signature}`;
}

export interface DecodedTeacherToken {
  teacherId: string;
  schoolId: string;
  pwdHash: string;
  timestamp: number;
}

export function decodeTeacherToken(token: string): DecodedTeacherToken | null {
  if (!token || !token.includes(".")) return null;
  const [payloadB64, signature] = token.split(".");
  if (!payloadB64 || !signature) return null;

  let payload: string;
  try {
    payload = Buffer.from(payloadB64, "base64url").toString("utf8");
  } catch {
    return null;
  }

  const expected = sign(payload);
  if (!safeEqualHex(expected, signature)) {
    log.warn("Token Giáo viên có chữ ký không hợp lệ", {});
    return null;
  }

  const segments = payload.split(":");
  if (segments.length < 5 || segments[0] !== "teacher") return null;
  const [, teacherId, schoolId, pwdHash, tsRaw] = segments;
  const timestamp = Number(tsRaw);
  if (!teacherId || !pwdHash || isNaN(timestamp)) return null;

  return { teacherId, schoolId: schoolId || "school-default", pwdHash, timestamp };
}

/** Tạo token đã ký HMAC cho phiên Phụ huynh (/phu-huynh, TTL 7 ngày). */
export function createParentToken(input: {
  identifier: string;
  schoolId: string;
  studentIds: string[];
}): string {
  const payloadObj = {
    t: "parent",
    id: input.identifier,
    sc: input.schoolId || "school-default",
    sids: input.studentIds,
    exp: Date.now() + PARENT_TOKEN_TTL_MS,
  };
  const payload = JSON.stringify(payloadObj);
  const payloadB64 = Buffer.from(payload, "utf8").toString("base64url");
  const signature = sign(payload);
  return `${payloadB64}.${signature}`;
}

export interface DecodedParentToken {
  identifier: string;
  schoolId: string;
  studentIds: string[];
}

export function decodeParentToken(token: string): DecodedParentToken | null {
  if (!token || !token.includes(".")) return null;
  const [payloadB64, signature] = token.split(".");
  if (!payloadB64 || !signature) return null;

  let payload: string;
  try {
    payload = Buffer.from(payloadB64, "base64url").toString("utf8");
  } catch {
    return null;
  }

  const expected = sign(payload);
  if (!safeEqualHex(expected, signature)) {
    log.warn("Token Phụ huynh có chữ ký không hợp lệ", {});
    return null;
  }

  try {
    const parsed = JSON.parse(payload) as {
      t?: unknown;
      id?: unknown;
      sc?: unknown;
      sids?: unknown;
      exp?: unknown;
    };
    if (
      parsed.t !== "parent" ||
      typeof parsed.id !== "string" ||
      !Array.isArray(parsed.sids) ||
      typeof parsed.exp !== "number" ||
      parsed.exp <= Date.now()
    ) {
      return null;
    }
    return {
      identifier: parsed.id,
      schoolId: typeof parsed.sc === "string" && parsed.sc ? parsed.sc : "school-default",
      studentIds: parsed.sids.map((s) => String(s)).filter(Boolean),
    };
  } catch {
    return null;
  }
}
