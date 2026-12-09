/**
 * admin-auth.service.ts - Tang nghiep vu & truy cap du lieu cho endpoint tuong ung.
 *
 * Toan bo truy van SQL cua endpoint nam tai day. Cac file route handler
 * chi con lop chuyen tiep mong (nhan Request -> goi handler -> tra Response).
 *
 * Tu dong tach tu route handler trong Giai doan 2.
 */
import { NextResponse } from "next/server";
import { getDb, initDb } from "@/lib/db";
import {
  checkSchoolIpAccess,
  getPwdHash,
  isSchoolInAdminScope,
  resolveSchoolIdByHost,
} from "@/lib/authHelper";
import { createLogger } from "@/lib/logger";
import { hashPassword, isPasswordHashed, verifyPassword } from "@/lib/passwordHash";
import { createSchoolAdminToken, decodeSchoolAdminToken } from "@/lib/sessionToken";

const log = createLogger("api/admin/auth");

// API Đăng nhập cho Quản trị viên của từng trường học
export async function handleAdminAuthPost(req: Request) {
  try {
    await initDb();
    const db = getDb();
    const body = await req.json();

    if (body.action === "logout") {
      const response = NextResponse.json({ success: true, message: "Đã đăng xuất thành công!" });
      response.cookies.set("admin_session_token", "", {
        httpOnly: true,
        secure: false,
        sameSite: "lax",
        path: "/",
        maxAge: 0,
        expires: new Date(0),
      });
      return response;
    }

    const { username, password } = body;

    if (!username || !password) {
      return NextResponse.json(
        { success: false, message: "Vui lòng nhập tên đăng nhập và mật khẩu!" },
        { status: 400 }
      );
    }

    const cleanUser = username.trim().toLowerCase();
    const cleanPass = password.trim();

    // Check school admin in database kèm thông tin vai trò & phân quyền
    const adminRes = await db.execute({
      sql: `
        SELECT a.id, a.school_id, a.username, a.full_name, a.password, a.phone, a.role_id, a.is_active, a.is_owner,
               s.name as school_name, s.code as school_code, s.address as school_address, s.phone as school_phone,
               r.name as role_name, r.permissions_json
        FROM school_admins a
        JOIN schools s ON a.school_id = s.id
        LEFT JOIN admin_roles r ON a.role_id = r.id
        WHERE LOWER(a.username) = ?
      `,
      args: [cleanUser],
    });

    if (
      adminRes.rows.length === 0 ||
      !verifyPassword(cleanPass, String(adminRes.rows[0].password || ""))
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Tên đăng nhập hoặc mật khẩu không chính xác! Vui lòng kiểm tra tài khoản được hệ thống cấp.",
        },
        { status: 401 }
      );
    }

    const admin = adminRes.rows[0];

    // Kiểm tra cô lập tên miền (Domain Isolation):
    // Cho phép đăng nhập trên tên miền của chính cơ sở hoặc chi nhánh cùng tổ chức
    const rawHost = req.headers.get("x-forwarded-host") || req.headers.get("host") || "";
    const domainSchoolId = await resolveSchoolIdByHost(rawHost);

    if (domainSchoolId) {
      const inOrg = await isSchoolInAdminScope(
        {
          id: String(admin.id),
          school_id: String(admin.school_id),
          username: String(admin.username),
          full_name: String(admin.full_name),
          is_owner: Number(admin.is_owner ?? 0),
          role_id: admin.role_id ? String(admin.role_id) : null,
          permissions: [],
        },
        domainSchoolId
      );
      if (!inOrg) {
        return NextResponse.json(
          {
            success: false,
            message: `Tài khoản này thuộc cơ sở "${admin.school_name}", không thể đăng nhập trên tên miền của cơ sở này! Vui lòng truy cập đúng địa chỉ web của cơ sở bạn.`,
          },
          { status: 403 }
        );
      }
    }

    // Kiểm tra IP Whitelist ở tầng server (không thể bypass bằng gọi trực tiếp API)
    const ipCheck = await checkSchoolIpAccess(req, domainSchoolId || String(admin.school_id));
    if (!ipCheck.allowed) {
      return NextResponse.json(
        {
          success: false,
          message: ipCheck.message || "Địa chỉ IP không được phép truy cập trang Quản trị!",
        },
        { status: 403 }
      );
    }

    // Kiểm tra tài khoản có bị khóa không
    if (
      admin.is_active !== undefined &&
      admin.is_active !== null &&
      Number(admin.is_active) === 0
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Tài khoản của bạn đã bị tạm khóa! Vui lòng liên hệ Quản lý cơ sở để được kích hoạt lại.",
        },
        { status: 403 }
      );
    }

    let storedPassForToken = String(admin.password || "");
    if (!isPasswordHashed(storedPassForToken)) {
      storedPassForToken = hashPassword(cleanPass);
      await db.execute({
        sql: "UPDATE school_admins SET password = ? WHERE id = ?",
        args: [storedPassForToken, admin.id],
      });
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
      } catch (err) {
        log.debug("Bỏ qua lỗi không ảnh hưởng luồng chính (route)", { error: err });
      }
    } else {
      // Nhân viên không phải chủ cơ sở và chưa được phân vai trò -> KHÔNG cấp quyền wildcard
      permissions = [];
    }

    const pwdHash = getPwdHash(storedPassForToken);
    const token = createSchoolAdminToken({
      adminId: String(admin.id),
      schoolId: String(admin.school_id),
      pwdHash,
    });

    const response = NextResponse.json({
      success: true,
      message: `Chào mừng ${admin.full_name} đăng nhập thành công!`,
      token: token,
      admin: {
        id: String(admin.id),
        username: String(admin.username),
        full_name: String(admin.full_name),
        phone: admin.phone ? String(admin.phone) : "",
        role_id: admin.role_id ? String(admin.role_id) : "",
        role_name:
          admin.is_owner === 1
            ? "Chủ Cơ Sở (Toàn quyền)"
            : admin.role_name
              ? String(admin.role_name)
              : "Nhân viên",
        is_owner: Number(admin.is_owner ?? 0),
        permissions,
        school_id: String(admin.school_id),
        school_name: String(admin.school_name),
        school_code: String(admin.school_code),
        school_address: String(admin.school_address || ""),
        school_phone: String(admin.school_phone || ""),
      },
    });

    response.cookies.set("admin_session_token", token, {
      httpOnly: true,
      secure: false, // Luôn cho phép chạy cả trên HTTP IP Server LAN/VPS lẫn HTTPS
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (error: unknown) {
    log.error("Admin Auth Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Internal Server Error" },
      { status: 500 }
    );
  }
}

export async function handleAdminAuthGet(req: Request) {
  try {
    await initDb();
    const db = getDb();

    const authHeader = req.headers.get("authorization");
    const cookieHeader = req.headers.get("cookie");

    let token = "";
    if (authHeader && authHeader.startsWith("Bearer ")) {
      token = authHeader.substring(7);
    } else if (cookieHeader) {
      const match = cookieHeader.match(/admin_session_token=([^;]+)/);
      if (match) token = match[1];
    }

    if (!token) {
      return NextResponse.json({ success: false, authenticated: false }, { status: 401 });
    }

    const decoded = decodeSchoolAdminToken(token);
    if (!decoded) {
      return NextResponse.json({ success: false, authenticated: false }, { status: 401 });
    }
    const parts = decoded.segments;

    const adminId = parts[1];
    const adminRes = await db.execute({
      sql: `
        SELECT a.id, a.school_id, a.username, a.password, a.full_name, a.phone, a.role_id, a.is_active, a.is_owner,
               s.name as school_name, s.code as school_code, s.address as school_address, s.phone as school_phone,
               r.name as role_name, r.permissions_json
        FROM school_admins a
        JOIN schools s ON a.school_id = s.id
        LEFT JOIN admin_roles r ON a.role_id = r.id
        WHERE a.id = ?
      `,
      args: [adminId],
    });

    if (adminRes.rows.length === 0) {
      return NextResponse.json({ success: false, authenticated: false }, { status: 401 });
    }

    const admin = adminRes.rows[0];

    // Bắt buộc token có pwdHash (parts.length >= 5) và khớp mật khẩu hiện tại trong DB
    if (parts.length < 5) {
      return NextResponse.json({ success: false, authenticated: false }, { status: 401 });
    }
    const tokenPwdHash = parts[3];
    const currentPwdHash = getPwdHash(String(admin.password || ""));
    if (tokenPwdHash !== currentPwdHash) {
      return NextResponse.json(
        {
          success: false,
          authenticated: false,
          message: "Mật khẩu đã được thay đổi. Vui lòng đăng nhập lại!",
        },
        { status: 401 }
      );
    }

    // Kiểm tra cô lập tên miền (Domain Isolation) trong phạm vi cùng tổ chức
    const rawHost = req.headers.get("x-forwarded-host") || req.headers.get("host") || "";
    const domainSchoolId = await resolveSchoolIdByHost(rawHost);

    if (domainSchoolId) {
      const inOrg = await isSchoolInAdminScope(
        {
          id: String(admin.id),
          school_id: String(admin.school_id),
          username: String(admin.username),
          full_name: String(admin.full_name),
          is_owner: Number(admin.is_owner ?? 0),
          role_id: admin.role_id ? String(admin.role_id) : null,
          permissions: [],
        },
        domainSchoolId
      );
      if (!inOrg) {
        return NextResponse.json(
          {
            success: false,
            authenticated: false,
            message: "Phiên làm việc không thuộc tên miền cơ sở này!",
          },
          { status: 403 }
        );
      }
    }

    // Kiểm tra IP Whitelist ở tầng server trong phiên làm việc
    const ipCheck = await checkSchoolIpAccess(req, domainSchoolId || String(admin.school_id));
    if (!ipCheck.allowed) {
      return NextResponse.json(
        {
          success: false,
          authenticated: false,
          message: ipCheck.message || "Địa chỉ IP không được phép truy cập trang Quản trị!",
        },
        { status: 403 }
      );
    }

    // Chặn nếu tài khoản bị khóa trong thời gian phiên làm việc
    if (
      admin.is_active !== undefined &&
      admin.is_active !== null &&
      Number(admin.is_active) === 0
    ) {
      return NextResponse.json(
        { success: false, authenticated: false, message: "Tài khoản đã bị tạm khóa!" },
        { status: 403 }
      );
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
      } catch (err) {
        log.debug("Bỏ qua lỗi không ảnh hưởng luồng chính (route)", { error: err });
      }
    } else {
      // Nhân viên không phải chủ cơ sở và chưa được phân vai trò -> KHÔNG cấp quyền wildcard
      permissions = [];
    }

    return NextResponse.json({
      success: true,
      authenticated: true,
      admin: {
        id: String(admin.id),
        username: String(admin.username),
        full_name: String(admin.full_name),
        phone: admin.phone ? String(admin.phone) : "",
        role_id: admin.role_id ? String(admin.role_id) : "",
        role_name:
          admin.is_owner === 1
            ? "Chủ Cơ Sở (Toàn quyền)"
            : admin.role_name
              ? String(admin.role_name)
              : "Nhân viên",
        is_owner: Number(admin.is_owner ?? 0),
        permissions,
        school_id: String(admin.school_id),
        school_name: String(admin.school_name),
        school_code: String(admin.school_code),
        school_address: String(admin.school_address || ""),
        school_phone: String(admin.school_phone || ""),
      },
    });
  } catch {
    return NextResponse.json({ success: false, authenticated: false }, { status: 401 });
  }
}
