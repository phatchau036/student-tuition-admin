/**
 * domainScope.ts — Chuẩn hóa tên miền Multi-Tenant SaaS & cô lập theo Tổ chức (đa chi nhánh cùng 1 domain).
 *
 * Quy tắc:
 *   - Domain gốc (localhost, mọi địa chỉ IP như IP VPS, hoặc các host khai báo trong `ROOT_DOMAINS`)
 *     không khóa vào riêng trường nào ➔ tất cả các trường đều đăng nhập được.
 *   - Domain riêng / Subdomain của 1 trung tâm ➔ khóa phạm vi vào toàn bộ tổ chức đó
 *     (cơ sở gốc + mọi chi nhánh có `parent_school_id = root_id`), chặn tuyệt đối trung tâm khác.
 */
import type { Client } from "@libsql/client";

const IPV4_RE = /^\d{1,3}(?:\.\d{1,3}){3}$/;
const IPV6_RE = /^[0-9a-f:]+$/i;

/** Chuẩn hóa host: bỏ protocol, đường dẫn, port, khoảng trắng và tiền tố `www.`. */
export function normalizeDomainHost(rawHost: string | null | undefined): string {
  if (!rawHost) return "";
  const first = String(rawHost).split(",")[0] || "";
  let host = first
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "");
  // Bỏ port (hỗ trợ cả IPv6 [::1]:3000)
  if (host.startsWith("[")) {
    const endBracket = host.indexOf("]");
    if (endBracket !== -1) host = host.slice(1, endBracket);
  } else if (host.includes(":") && !IPV6_RE.test(host)) {
    host = host.split(":")[0];
  } else if (host.includes(":") && host.split(":").length === 2) {
    host = host.split(":")[0];
  }
  host = host.replace(/\.$/, "");
  if (host.startsWith("www.")) {
    host = host.slice(4);
  }
  return host;
}

/**
 * Kiểm tra host có phải Domain gốc / IP VPS / Localhost không.
 * Tại các host này, hệ thống cho phép đăng nhập tài khoản của mọi trung tâm.
 */
export function isRootPortalHost(
  rawHost: string | null | undefined,
  env: Record<string, string | undefined> = process.env
): boolean {
  const host = normalizeDomainHost(rawHost);
  if (!host) return true;
  if (host === "localhost" || host === "127.0.0.1" || host === "::1") return true;
  if (IPV4_RE.test(host)) return true;
  if (host.includes(":") && IPV6_RE.test(host)) return true;

  const configured = (env.ROOT_DOMAINS || "")
    .split(/[\n,;]+/)
    .map((entry) => normalizeDomainHost(entry))
    .filter(Boolean);

  return configured.includes(host);
}

/** Lấy `Host` sạch từ HTTP Request (ưu tiên `x-forwarded-host` khi đứng sau Nginx/Caddy). */
export function getRequestHost(req: Request): string {
  return req.headers.get("x-forwarded-host") || req.headers.get("host") || "";
}

/** Trả về `rootSchoolId` và toàn bộ danh sách `schoolIds` thuộc cùng tổ chức (gốc + chi nhánh). */
export async function getOrgSchoolScope(
  db: Client,
  schoolId: string
): Promise<{ rootSchoolId: string; schoolIds: string[] }> {
  const cleanId = String(schoolId || "").trim() || "school-default";
  try {
    const rowRes = await db.execute({
      sql: "SELECT id, parent_school_id FROM schools WHERE id = ? LIMIT 1",
      args: [cleanId],
    });
    const parentId =
      rowRes.rows.length > 0 && rowRes.rows[0].parent_school_id
        ? String(rowRes.rows[0].parent_school_id).trim()
        : "";
    const rootSchoolId = parentId || cleanId;

    const orgRes = await db.execute({
      sql: "SELECT id FROM schools WHERE id = ? OR parent_school_id = ?",
      args: [rootSchoolId, rootSchoolId],
    });
    const ids = new Set<string>([cleanId, rootSchoolId]);
    for (const r of orgRes.rows) {
      if (r.id) ids.add(String(r.id));
    }
    return { rootSchoolId, schoolIds: Array.from(ids) };
  } catch {
    return { rootSchoolId: cleanId, schoolIds: [cleanId] };
  }
}

/** Kiểm tra 2 `school_id` có thuộc cùng 1 trung tâm / tổ chức (cùng `rootSchoolId`) hay không. */
export async function isSchoolInSameOrg(
  db: Client,
  schoolIdA: string | null | undefined,
  schoolIdB: string | null | undefined
): Promise<boolean> {
  const a = String(schoolIdA || "").trim() || "school-default";
  const b = String(schoolIdB || "").trim() || "school-default";
  if (a === b) return true;
  const scopeB = await getOrgSchoolScope(db, b);
  return scopeB.schoolIds.includes(a);
}

/** Tạo slug URL an toàn cho bài viết / đường dẫn giới thiệu trường. */
export function slugifyVi(input: string, fallback = "bai-viet"): string {
  const ascii = String(input || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return ascii || fallback;
}
