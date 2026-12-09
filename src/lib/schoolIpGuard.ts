/**
 * schoolIpGuard.ts — Kiểm tra cấu hình IP Whitelist của cơ sở ở tầng server.
 */
import { getDb, initDb } from "@/lib/db";
import { getClientIp, isIpAllowed } from "@/lib/ipHelper";

export async function checkSchoolIpAccess(
  req: Request,
  schoolId: string
): Promise<{
  allowed: boolean;
  ip_restriction_enabled: boolean;
  client_ip: string;
  school_name?: string;
  school_code?: string;
  message?: string;
}> {
  await initDb();
  const db = getDb();
  const clientIp = getClientIp(req);

  const schoolRes = await db.execute({
    sql: "SELECT id, name, code, ip_restriction_enabled, allowed_ips FROM schools WHERE id = ? LIMIT 1",
    args: [schoolId],
  });
  if (schoolRes.rows.length === 0) {
    return { allowed: true, ip_restriction_enabled: false, client_ip: clientIp };
  }

  const school = schoolRes.rows[0];
  const isEnabled = Number(school.ip_restriction_enabled) === 1;
  const allowedIps = String(school.allowed_ips || "");

  if (!isEnabled) {
    return {
      allowed: true,
      ip_restriction_enabled: false,
      client_ip: clientIp,
      school_name: String(school.name || ""),
      school_code: String(school.code || ""),
    };
  }

  const allowed = isIpAllowed(clientIp, allowedIps);
  if (!allowed) {
    return {
      allowed: false,
      ip_restriction_enabled: true,
      client_ip: clientIp,
      school_name: String(school.name || ""),
      school_code: String(school.code || ""),
      message: `Địa chỉ IP ${clientIp} không được phép truy cập vào trang Quản trị của cơ sở ${school.name}!`,
    };
  }

  return {
    allowed: true,
    ip_restriction_enabled: true,
    client_ip: clientIp,
    school_name: String(school.name || ""),
    school_code: String(school.code || ""),
  };
}
