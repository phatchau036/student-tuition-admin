/**
 * localhostGuard.ts — Logic kiểm tra IP & Host thuần cho Localhost Guard (/he-thong).
 * Tách khỏi `src/proxy.ts` để dễ kiểm thử đơn vị độc lập với Next.js runtime.
 */

export interface HeaderReader {
  get(name: string): string | null;
}

const LOOPBACK = new Set(["127.0.0.1", "::1", "localhost"]);

/** Chuẩn hóa địa chỉ IPv4-mapped IPv6 (`::ffff:127.0.0.1` -> `127.0.0.1`). */
export function normalizeIp(value: string): string {
  const ip = value.trim();
  if (ip === "::ffff:127.0.0.1") return "127.0.0.1";
  if (ip.startsWith("::ffff:")) return ip.slice("::ffff:".length);
  return ip;
}

/** Trích xuất IP thật của client theo thứ tự `x-forwarded-for`, `x-real-ip`, `cf-connecting-ip`. */
export function clientIpFromHeaders(headers: HeaderReader): string | null {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return normalizeIp(first);
  }

  const realIp = headers.get("x-real-ip");
  if (realIp) return normalizeIp(realIp);

  const cfIp = headers.get("cf-connecting-ip");
  if (cfIp) return normalizeIp(cfIp);

  return null;
}

/** Trích xuất hostname (đã bỏ port, viết thường) từ header `host` hoặc `x-forwarded-host`. */
export function hostFromHeaders(headers: HeaderReader): string {
  const host = headers.get("host") || headers.get("x-forwarded-host") || "";
  return host.split(":")[0].toLowerCase();
}

/**
 * Kiểm tra request có được phép truy cập phân hệ Super Admin hay không.
 * - `HETHONG_GUARD=off`: cho phép tất cả.
 * - Khi có header IP (qua proxy), chỉ kiểm tra IP thực + `HETHONG_ALLOWED_IPS`, không cho giả mạo Host.
 * - Khi kết nối trực tiếp không có header IP, kiểm tra `Host` thuộc loopback hoặc whitelist.
 */
export function isLocalhostRequestAllowed(
  headers: HeaderReader,
  env: Record<string, string | undefined> = process.env
): boolean {
  if ((env.HETHONG_GUARD || "").toLowerCase() === "off") return true;

  const extra = (env.HETHONG_ALLOWED_IPS || "")
    .split(/[\n,;]+/)
    .map((entry) => normalizeIp(entry).toLowerCase())
    .filter(Boolean);

  const ip = clientIpFromHeaders(headers);
  if (ip !== null) {
    const normalized = normalizeIp(ip).toLowerCase();
    return LOOPBACK.has(normalized) || extra.includes(normalized);
  }

  const host = hostFromHeaders(headers);
  return LOOPBACK.has(host) || extra.includes(host);
}
