import { NextResponse } from "next/server";
import { getDb, initDb } from "./db";
import crypto from "crypto";
import { checkSchoolIpAccess } from "@/lib/schoolIpGuard";
import {
  getOrgSchoolScope,
  getRequestHost,
  isRootPortalHost,
  isSchoolInSameOrg,
  normalizeDomainHost,
} from "@/lib/domainScope";
import {
  decodeParentToken,
  decodeSchoolAdminToken,
  decodeSystemAdminToken,
  decodeTeacherToken,
} from "@/lib/sessionToken";
export { checkSchoolIpAccess, getOrgSchoolScope, isRootPortalHost, normalizeDomainHost };

export function getPwdHash(pwd: string): string {
  return crypto.createHash("sha256").update(pwd).digest("hex").slice(0, 16);
}

export interface RequestAdminContext {
  id: string;
  school_id: string;
  username: string;
  full_name: string;
  phone?: string;
  is_owner: number;
  role_id: string | null;
  role_name?: string;
  permissions: string[];
}

export interface RequestTeacherContext {
  id: string;
  school_id: string;
  name: string;
  phone: string;
}

export interface RequestParentContext {
  identifier: string;
  school_id: string;
  student_ids: string[];
}

export type EntityScopeType =
  | "students"
  | "teachers"
  | "classes"
  | "admin_roles"
  | "school_admins"
  | "tuition_packages"
  | "subjects"
  | "teacher_leaves"
  | "parent_feedbacks"
  | "makeup_classes";

function extractToken(req: Request, cookieName: string): string {
  const authHeader = req.headers.get("authorization");
  const cookieHeader = req.headers.get("cookie");

  if (authHeader && authHeader.startsWith("Bearer ")) {
    return authHeader.substring(7).trim();
  }
  if (cookieHeader) {
    const parts = cookieHeader.split(";");
    for (const part of parts) {
      const idx = part.indexOf("=");
      if (idx === -1) continue;
      const name = part.slice(0, idx).trim();
      if (name === cookieName) {
        return part.slice(idx + 1).trim();
      }
    }
  }
  return "";
}

// In-memory cache map domain/subdomain -> school_id để xử lý siêu tốc mọi request
const domainCache: Map<string, { school_id: string; expires_at: number }> = new Map();

export async function resolveSchoolIdByHost(host: string | null): Promise<string | null> {
  if (!host || isRootPortalHost(host)) return null;
  const cleanHost = normalizeDomainHost(host);
  if (!cleanHost) return null;

  const now = Date.now();
  const cached = domainCache.get(cleanHost);
  if (cached && cached.expires_at > now) {
    return cached.school_id;
  }

  try {
    await initDb();
    const db = getDb();

    // 1. Kiểm tra khớp chính xác custom domain (đã bỏ www., VD: trungtamhongan.vn / edu.trungtamhongan.vn)
    const domainRes = await db.execute({
      sql: "SELECT id FROM schools WHERE REPLACE(LOWER(TRIM(domain)), 'www.', '') = ? LIMIT 1",
      args: [cleanHost],
    });
    if (domainRes.rows.length > 0 && domainRes.rows[0].id) {
      const sId = String(domainRes.rows[0].id);
      domainCache.set(cleanHost, { school_id: sId, expires_at: now + 60000 });
      return sId;
    }

    // 2. Kiểm tra subdomain (VD: hongan.phanmem.vn -> subdomain là "hongan")
    const labels = cleanHost.split(".");
    const subPart = labels.length >= 3 ? labels[0] : "";
    if (subPart && subPart !== "www") {
      const subRes = await db.execute({
        sql: "SELECT id FROM schools WHERE LOWER(TRIM(subdomain)) = ? LIMIT 1",
        args: [subPart],
      });
      if (subRes.rows.length > 0 && subRes.rows[0].id) {
        const sId = String(subRes.rows[0].id);
        domainCache.set(cleanHost, { school_id: sId, expires_at: now + 60000 });
        return sId;
      }
    }
  } catch {
    /* Bỏ qua có chủ đích: lỗi không ảnh hưởng luồng chính. */
  }

  return null;
}

export function clearDomainCache() {
  domainCache.clear();
}

export function getSchoolIdFromRequest(req: Request): string {
  try {
    const customHeader = req.headers.get("x-school-id");
    if (customHeader && customHeader.trim()) {
      return customHeader.trim();
    }

    const token = extractToken(req, "admin_session_token");
    if (token) {
      const decoded = decodeSchoolAdminToken(token);
      if (decoded && decoded.segments[2]) {
        return decoded.segments[2];
      }
    }

    const url = new URL(req.url);
    const querySchoolId = url.searchParams.get("school_id");
    if (querySchoolId && querySchoolId.trim()) {
      return querySchoolId.trim();
    }
  } catch {
    /* Bỏ qua có chủ đích: lỗi không ảnh hưởng luồng chính. */
  }

  return "school-default";
}

/**
 * Trích xuất và xác thực thông tin Quản trị viên cơ sở / Nhân viên từ Token trong Request
 */
export async function getAdminFromRequest(req: Request): Promise<RequestAdminContext | null> {
  try {
    await initDb();
    const db = getDb();
    const token = extractToken(req, "admin_session_token");
    if (!token) return null;

    const decoded = decodeSchoolAdminToken(token);
    if (!decoded) return null;
    const parts = decoded.segments;

    const adminId = parts[1];
    const adminRes = await db.execute({
      sql: `
        SELECT a.id, a.school_id, a.username, a.password, a.full_name, a.phone, a.role_id, a.is_active, a.is_owner,
               r.name as role_name, r.permissions_json
        FROM school_admins a
        LEFT JOIN admin_roles r ON a.role_id = r.id
        WHERE a.id = ?
      `,
      args: [adminId],
    });

    if (adminRes.rows.length === 0) return null;
    const admin = adminRes.rows[0];

    // Chặn nếu tài khoản bị khóa
    if (
      admin.is_active !== undefined &&
      admin.is_active !== null &&
      Number(admin.is_active) === 0
    ) {
      return null;
    }

    // Bắt buộc token phải có pwdHash (parts.length >= 5: school_admin:id:school_id:pwdHash:timestamp)
    // và khớp mật khẩu hiện tại trong DB (chống giả mạo token 4 đoạn & đá văng phiên khi đổi pass)
    if (parts.length < 5) {
      return null;
    }
    const tokenPwdHash = parts[3];
    const currentPwdHash = getPwdHash(String(admin.password || ""));
    if (tokenPwdHash !== currentPwdHash) {
      return null;
    }

    // Cô lập tên miền ở mọi request: khi truy cập từ domain riêng của trung tâm A, chặn token thuộc trung tâm B
    const domainSchoolId = await resolveSchoolIdByHost(getRequestHost(req));
    if (domainSchoolId && !(await isSchoolInSameOrg(db, String(admin.school_id), domainSchoolId))) {
      return null;
    }

    // Kiểm tra IP Whitelist ở tầng server cho cơ sở của admin
    const ipCheck = await checkSchoolIpAccess(req, domainSchoolId || String(admin.school_id));
    if (!ipCheck.allowed) {
      return null;
    }

    let permissions: string[] = [];
    if (admin.is_owner === 1) {
      permissions = ["*"];
    } else if (admin.role_id) {
      try {
        if (admin.permissions_json) {
          const parsed = JSON.parse(String(admin.permissions_json));
          if (Array.isArray(parsed)) permissions = parsed;
        }
      } catch {
        /* Bỏ qua có chủ đích: lỗi không ảnh hưởng luồng chính. */
      }
    } else {
      // Nhân viên không có vai trò -> không có quyền
      permissions = [];
    }

    return {
      id: String(admin.id),
      school_id: String(admin.school_id),
      username: String(admin.username),
      full_name: String(admin.full_name),
      phone: admin.phone ? String(admin.phone) : "",
      is_owner: Number(admin.is_owner ?? 0),
      role_id: admin.role_id ? String(admin.role_id) : null,
      role_name:
        admin.is_owner === 1
          ? "Chủ Cơ Sở (Toàn quyền)"
          : admin.role_name
            ? String(admin.role_name)
            : "Nhân viên",
      permissions,
    };
  } catch {
    return null;
  }
}

/** Trả về toàn bộ danh sách `school_id` thuộc cùng tổ chức (gốc + chi nhánh) của admin. */
export async function getAllowedSchoolIdsForAdmin(admin: RequestAdminContext): Promise<string[]> {
  try {
    const db = getDb();
    const adminSchoolRes = await db.execute({
      sql: "SELECT id, parent_school_id FROM schools WHERE id = ? LIMIT 1",
      args: [admin.school_id],
    });
    const parentId =
      adminSchoolRes.rows.length > 0 && adminSchoolRes.rows[0].parent_school_id
        ? String(adminSchoolRes.rows[0].parent_school_id)
        : null;
    const rootId = parentId || admin.school_id;

    const orgSchoolsRes = await db.execute({
      sql: "SELECT id FROM schools WHERE id = ? OR parent_school_id = ?",
      args: [rootId, rootId],
    });
    const ids = new Set<string>([admin.school_id]);
    for (const row of orgSchoolsRes.rows) {
      if (row.id) ids.add(String(row.id));
    }
    return Array.from(ids);
  } catch {
    return [admin.school_id];
  }
}

/** Kiểm tra một `school_id` có nằm trong tổ chức hợp lệ của admin đang đăng nhập không. */
export async function isSchoolInAdminScope(
  admin: RequestAdminContext,
  targetSchoolId?: string | null
): Promise<boolean> {
  const normalized =
    targetSchoolId && String(targetSchoolId).trim()
      ? String(targetSchoolId).trim()
      : "school-default";
  if (normalized === admin.school_id) return true;
  const allowed = await getAllowedSchoolIdsForAdmin(admin);
  return allowed.includes(normalized);
}

/**
 * Kiểm tra quyền sở hữu một thực thể theo ID trước khi xem chi tiết/cập nhật/xóa.
 * Chặn tuyệt đối lỗi IDOR cross-tenant (`WHERE id = ?` giữa các cơ sở khác nhau).
 */
export async function assertEntityInAdminScope(
  entity: EntityScopeType,
  id: string,
  admin: RequestAdminContext
): Promise<{ ok: true; schoolId: string } | { ok: false; errorResponse: NextResponse }> {
  const db = getDb();
  let res;

  switch (entity) {
    case "students":
      res = await db.execute({
        sql: "SELECT school_id FROM students WHERE id = ? LIMIT 1",
        args: [id],
      });
      break;
    case "teachers":
      res = await db.execute({
        sql: "SELECT school_id FROM teachers WHERE id = ? LIMIT 1",
        args: [id],
      });
      break;
    case "classes":
      res = await db.execute({
        sql: "SELECT school_id FROM classes WHERE id = ? LIMIT 1",
        args: [id],
      });
      break;
    case "admin_roles":
      res = await db.execute({
        sql: "SELECT school_id FROM admin_roles WHERE id = ? LIMIT 1",
        args: [id],
      });
      break;
    case "school_admins":
      res = await db.execute({
        sql: "SELECT school_id FROM school_admins WHERE id = ? LIMIT 1",
        args: [id],
      });
      break;
    case "tuition_packages":
      res = await db.execute({
        sql: "SELECT school_id FROM tuition_packages WHERE id = ? LIMIT 1",
        args: [id],
      });
      break;
    case "subjects":
      res = await db.execute({
        sql: "SELECT school_id FROM subjects WHERE id = ? LIMIT 1",
        args: [id],
      });
      break;
    case "teacher_leaves":
      res = await db.execute({
        sql: "SELECT school_id FROM teacher_leaves WHERE id = ? LIMIT 1",
        args: [id],
      });
      break;
    case "parent_feedbacks":
      res = await db.execute({
        sql: "SELECT school_id FROM parent_feedbacks WHERE id = ? LIMIT 1",
        args: [id],
      });
      break;
    case "makeup_classes":
      res = await db.execute({
        sql: `SELECT s.school_id FROM makeup_classes m
              LEFT JOIN students s ON m.student_id = s.id
              WHERE m.id = ? LIMIT 1`,
        args: [id],
      });
      break;
  }

  if (res.rows.length === 0) {
    return {
      ok: false,
      errorResponse: NextResponse.json(
        { success: false, message: "Không tìm thấy dữ liệu cần thao tác!" },
        { status: 404 }
      ),
    };
  }

  const rawSchoolId = res.rows[0].school_id ? String(res.rows[0].school_id).trim() : "";
  const resolvedSchoolId = rawSchoolId || "school-default";
  const allowed = await isSchoolInAdminScope(admin, resolvedSchoolId);

  if (!allowed) {
    return {
      ok: false,
      errorResponse: NextResponse.json(
        { success: false, message: "Không có quyền thao tác dữ liệu của cơ sở khác!" },
        { status: 403 }
      ),
    };
  }

  return { ok: true, schoolId: resolvedSchoolId };
}

/**
 * Phân giải `school_id` đáng tin cậy cho một request đã xác thực.
 *
 * Chống cross-tenant: header `x-school-id` / query `?school_id` chỉ được chấp nhận
 * khi nằm trong phạm vi tổ chức của tài khoản (cơ sở gốc hoặc chi nhánh cùng
 * `parent_school_id`). Mọi giá trị lạ đều bị bỏ qua và rơi về `admin.school_id`.
 */
export async function resolveSchoolScopeForAdmin(
  req: Request,
  admin: RequestAdminContext,
  explicitSchoolId?: string | null
): Promise<string> {
  const requested = (() => {
    if (explicitSchoolId && explicitSchoolId.trim()) return explicitSchoolId.trim();
    const header = req.headers.get("x-school-id");
    if (header && header.trim()) return header.trim();
    try {
      const url = new URL(req.url);
      const query = url.searchParams.get("school_id");
      if (query && query.trim()) return query.trim();
    } catch {
      /* Bỏ qua có chủ đích: URL không hợp lệ thì dùng school mặc định của admin. */
    }
    return "";
  })();

  if (!requested || requested === admin.school_id) return admin.school_id;

  const allowed = await isSchoolInAdminScope(admin, requested);
  return allowed ? requested : admin.school_id;
}

/**
 * Xác thực tài khoản Chủ hệ thống (Super Admin `/he-thong`) bằng token HMAC đã ký.
 */
export async function getSystemAdminFromRequest(
  req: Request
): Promise<{ username: string; role: string } | null> {
  try {
    await initDb();
    const db = getDb();
    const token = extractToken(req, "system_auth_token");
    if (!token) return null;

    const decoded = decodeSystemAdminToken(token);
    if (!decoded) return null;

    // Lấy thông tin tài khoản hệ thống hiện tại
    const res = await db.execute(
      "SELECT key, value FROM settings WHERE key IN ('system_admin_username', 'system_admin_password')"
    );
    let username = process.env.SYSTEM_ADMIN_USERNAME || "hethong";
    let password = process.env.SYSTEM_ADMIN_PASSWORD || "hethong@2026";

    for (const r of res.rows) {
      if (r.key === "system_admin_username" && r.value) username = String(r.value);
      if (r.key === "system_admin_password" && r.value) password = String(r.value);
    }

    const currentPwdHash = getPwdHash(password);

    if (decoded.username === username && decoded.pwdHash === currentPwdHash) {
      return { username, role: "SUPER_ADMIN" };
    }

    return null;
  } catch {
    return null;
  }
}

/** Xác thực phiên Giáo viên (/giao-vien) qua Bearer hoặc cookie `teacher_session_token`. */
export async function getTeacherFromRequest(req: Request): Promise<RequestTeacherContext | null> {
  try {
    await initDb();
    const db = getDb();
    const token = extractToken(req, "teacher_session_token");
    if (!token) return null;

    const decoded = decodeTeacherToken(token);
    if (!decoded) return null;

    const teacherRes = await db.execute({
      sql: "SELECT id, school_id, name, phone, password, is_active FROM teachers WHERE id = ? LIMIT 1",
      args: [decoded.teacherId],
    });
    if (teacherRes.rows.length === 0) return null;

    const row = teacherRes.rows[0];
    if (Number(row.is_active ?? 1) === 0) return null;

    const currentPwd = row.password ? String(row.password).trim() : "123456";
    if (decoded.pwdHash !== getPwdHash(currentPwd)) return null;

    const teacherSchoolId = row.school_id ? String(row.school_id) : "school-default";
    const domainSchoolId = await resolveSchoolIdByHost(getRequestHost(req));
    if (domainSchoolId && !(await isSchoolInSameOrg(db, teacherSchoolId, domainSchoolId))) {
      return null;
    }

    return {
      id: String(row.id),
      school_id: teacherSchoolId,
      name: String(row.name || ""),
      phone: String(row.phone || ""),
    };
  } catch {
    return null;
  }
}

/** Xác thực phiên Phụ huynh (/phu-huynh) qua Bearer hoặc cookie `parent_session_token`. */
export async function getParentFromRequest(req: Request): Promise<RequestParentContext | null> {
  try {
    const token = extractToken(req, "parent_session_token");
    if (!token) return null;

    const decoded = decodeParentToken(token);
    if (!decoded) return null;

    const domainSchoolId = await resolveSchoolIdByHost(getRequestHost(req));
    if (domainSchoolId) {
      await initDb();
      const db = getDb();
      if (!(await isSchoolInSameOrg(db, decoded.schoolId, domainSchoolId))) {
        return null;
      }
    }

    return {
      identifier: decoded.identifier,
      school_id: decoded.schoolId,
      student_ids: decoded.studentIds,
    };
  } catch {
    return null;
  }
}

/**
 * Biến thể của `requireAdminPermission`: cho phép khi tài khoản có **ít nhất một**
 * trong các quyền được liệt kê. Dùng cho endpoint đọc dữ liệu phục vụ nhiều màn hình.
 */
export async function requireAnyAdminPermission(
  req: Request,
  permKeys: string[]
): Promise<{ authorized: boolean; admin?: RequestAdminContext; errorResponse?: NextResponse }> {
  const admin = await getAdminFromRequest(req);
  if (!admin) {
    return {
      authorized: false,
      errorResponse: NextResponse.json(
        {
          success: false,
          message: "Phiên đăng nhập không hợp lệ hoặc đã hết hạn! Vui lòng đăng nhập lại.",
        },
        { status: 401 }
      ),
    };
  }

  if (admin.is_owner === 1 || admin.permissions.includes("*")) {
    return { authorized: true, admin };
  }

  if (permKeys.some((key) => admin.permissions.includes(key))) {
    return { authorized: true, admin };
  }

  return {
    authorized: false,
    admin,
    errorResponse: NextResponse.json(
      {
        success: false,
        message: `Tài khoản "${admin.full_name}" không có quyền thực hiện thao tác này (cần một trong: ${permKeys.join(", ")})!`,
      },
      { status: 403 }
    ),
  };
}

export async function requireAdminPermission(
  req: Request,
  permKey: string
): Promise<{ authorized: boolean; admin?: RequestAdminContext; errorResponse?: NextResponse }> {
  const admin = await getAdminFromRequest(req);
  if (!admin) {
    return {
      authorized: false,
      errorResponse: NextResponse.json(
        {
          success: false,
          message: "Phiên đăng nhập không hợp lệ hoặc đã hết hạn! Vui lòng đăng nhập lại.",
        },
        { status: 401 }
      ),
    };
  }

  // Toàn quyền
  if (admin.is_owner === 1 || admin.permissions.includes("*")) {
    return { authorized: true, admin };
  }

  if (admin.permissions.includes(permKey)) {
    return { authorized: true, admin };
  }

  return {
    authorized: false,
    admin,
    errorResponse: NextResponse.json(
      {
        success: false,
        message: `Tài khoản "${admin.full_name}" không có quyền thực hiện thao tác này (${permKey})! Vui lòng liên hệ Quản lý cơ sở để được cấp quyền.`,
      },
      { status: 403 }
    ),
  };
}
