/**
 * system-auth.service.ts - Tang nghiep vu & truy cap du lieu cho endpoint tuong ung.
 *
 * Toan bo truy van SQL cua endpoint nam tai day. Cac file route handler
 * chi con lop chuyen tiep mong (nhan Request -> goi handler -> tra Response).
 *
 * Tu dong tach tu route handler trong Giai doan 2.
 */
import { NextResponse } from "next/server";
import { getDb, initDb } from "@/lib/db";
import fs from "fs";
import path from "path";
import { createLogger } from "@/lib/logger";
import type { DbRow } from "@/lib/types";
import { getPwdHash, getSystemAdminFromRequest } from "@/lib/authHelper";
import { createSystemAdminToken } from "@/lib/sessionToken";
import { hashPassword, isPasswordHashed, verifyPassword } from "@/lib/passwordHash";

const log = createLogger("api/system/auth");

async function getSystemCredentials() {
  await initDb();
  const db = getDb();
  const res = await db.execute(
    "SELECT key, value FROM settings WHERE key IN ('system_admin_username', 'system_admin_password')"
  );
  let username = process.env.SYSTEM_ADMIN_USERNAME || "hethong";
  let password = process.env.SYSTEM_ADMIN_PASSWORD || "hethong@2026";
  let hasDbPassword = false;

  for (const r of res.rows) {
    if (r.key === "system_admin_username" && r.value) username = String(r.value);
    if (r.key === "system_admin_password" && r.value) {
      password = String(r.value);
      hasDbPassword = true;
    }
  }

  return { username, password, hasDbPassword, pwdHash: getPwdHash(password) };
}

function syncEnvUsername(newUsername: string) {
  try {
    process.env.SYSTEM_ADMIN_USERNAME = newUsername;

    const envPath = path.join(process.cwd(), ".env");
    if (fs.existsSync(envPath)) {
      let content = fs.readFileSync(envPath, "utf-8");
      if (content.includes("SYSTEM_ADMIN_USERNAME=")) {
        content = content.replace(
          /SYSTEM_ADMIN_USERNAME=.*/g,
          `SYSTEM_ADMIN_USERNAME=${newUsername}`
        );
      } else {
        content += `\nSYSTEM_ADMIN_USERNAME=${newUsername}`;
      }
      fs.writeFileSync(envPath, content, "utf-8");
    }
  } catch (err) {
    log.error("Could not sync .env file:", { error: err });
  }
}

// POST /api/system/auth: Đăng nhập hoặc Đổi tài khoản/mật khẩu hệ thống
export async function handleSystemAuthPost(req: Request) {
  try {
    const body = await req.json();
    const { action } = body;

    // Xử lý đổi tài khoản & mật khẩu hệ thống (bắt buộc phiên Super Admin hợp lệ)
    if (action === "change_credentials") {
      const sysAdmin = await getSystemAdminFromRequest(req);
      if (!sysAdmin) {
        return NextResponse.json(
          { success: false, message: "Phiên đăng nhập hệ thống không hợp lệ hoặc đã hết hạn!" },
          { status: 401 }
        );
      }
      return await handleChangeCredentials(body);
    }

    // Xử lý đăng xuất (xóa cookie)
    if (action === "logout") {
      const response = NextResponse.json({
        success: true,
        message: "Đã đăng xuất khỏi cổng Quản Trị Hệ Thống",
      });
      response.cookies.set("system_auth_token", "", {
        httpOnly: true,
        path: "/",
        expires: new Date(0),
        maxAge: 0,
      });
      return response;
    }

    // Đăng nhập hệ thống thông thường
    const { username, password } = body;
    if (!username || !password) {
      return NextResponse.json(
        { success: false, message: "Vui lòng nhập tài khoản và mật khẩu hệ thống!" },
        { status: 400 }
      );
    }

    const creds = await getSystemCredentials();
    const cleanUser = String(username).trim();
    const cleanPass = String(password).trim();

    if (cleanUser === creds.username && verifyPassword(cleanPass, creds.password)) {
      let currentPwdHash = creds.pwdHash;

      // Nâng cấp ngầm mật khẩu plaintext trong DB `settings` sang `scrypt$`
      if (creds.hasDbPassword && !isPasswordHashed(creds.password)) {
        const hashed = hashPassword(cleanPass);
        const db = getDb();
        await db.execute({
          sql: `INSERT INTO settings (key, value) VALUES ('system_admin_password', ?)
                ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
          args: [hashed],
        });
        currentPwdHash = getPwdHash(hashed);
      }

      const token = createSystemAdminToken({
        username: creds.username,
        pwdHash: currentPwdHash,
      });

      const response = NextResponse.json({
        success: true,
        message: "Đăng nhập Chủ Hệ Thống thành công!",
        token: token,
        user: {
          username: creds.username,
          role: "SUPER_ADMIN",
        },
      });

      response.cookies.set("system_auth_token", token, {
        httpOnly: true,
        secure: false, // Luôn cho phép chạy cả trên HTTP IP Server LAN/VPS lẫn HTTPS
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 7, // 7 days
      });

      return response;
    }

    return NextResponse.json(
      { success: false, message: "Tài khoản hoặc mật khẩu hệ thống không chính xác!" },
      { status: 401 }
    );
  } catch (error: unknown) {
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Internal Server Error" },
      { status: 500 }
    );
  }
}

// PUT /api/system/auth: Đổi tài khoản & mật khẩu hệ thống (bắt buộc phiên Super Admin hợp lệ)
export async function handleSystemAuthPut(req: Request) {
  try {
    const sysAdmin = await getSystemAdminFromRequest(req);
    if (!sysAdmin) {
      return NextResponse.json(
        { success: false, message: "Phiên đăng nhập hệ thống không hợp lệ hoặc đã hết hạn!" },
        { status: 401 }
      );
    }
    const body = await req.json();
    return await handleChangeCredentials(body);
  } catch (error: unknown) {
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Internal Server Error" },
      { status: 500 }
    );
  }
}

async function handleChangeCredentials(body: DbRow) {
  const { current_password, new_username, new_password, confirm_password } = body;

  if (!current_password || !new_username || !new_password || !confirm_password) {
    return NextResponse.json(
      {
        success: false,
        message: "Vui lòng nhập đầy đủ mật khẩu hiện tại, tên tài khoản mới và mật khẩu mới!",
      },
      { status: 400 }
    );
  }

  const cleanNewUsername = String(new_username).trim();
  const cleanNewPassword = String(new_password).trim();

  if (cleanNewUsername.length < 3) {
    return NextResponse.json(
      { success: false, message: "Tên tài khoản mới phải có ít nhất 3 ký tự!" },
      { status: 400 }
    );
  }

  if (cleanNewPassword.length < 6) {
    return NextResponse.json(
      { success: false, message: "Mật khẩu mới phải có ít nhất 6 ký tự!" },
      { status: 400 }
    );
  }

  if (cleanNewPassword !== String(confirm_password).trim()) {
    return NextResponse.json(
      { success: false, message: "Mật khẩu mới và xác nhận mật khẩu không trùng khớp!" },
      { status: 400 }
    );
  }

  const creds = await getSystemCredentials();

  if (!verifyPassword(String(current_password).trim(), creds.password)) {
    return NextResponse.json(
      { success: false, message: "Mật khẩu hiện tại của hệ thống không chính xác!" },
      { status: 400 }
    );
  }

  const hashedPassword = hashPassword(cleanNewPassword);

  // Cập nhật vào bảng settings trong database (lưu dạng hash scrypt)
  await initDb();
  const db = getDb();
  await db.execute({
    sql: `INSERT INTO settings (key, value) VALUES ('system_admin_username', ?)
          ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    args: [cleanNewUsername],
  });
  await db.execute({
    sql: `INSERT INTO settings (key, value) VALUES ('system_admin_password', ?)
          ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    args: [hashedPassword],
  });

  // Chỉ đồng bộ username sang .env (không ghi plaintext password mới vào .env)
  syncEnvUsername(cleanNewUsername);

  const newPwdHash = getPwdHash(hashedPassword);
  const token = createSystemAdminToken({
    username: cleanNewUsername,
    pwdHash: newPwdHash,
  });

  const response = NextResponse.json({
    success: true,
    message: "Đã cập nhật tài khoản và mật khẩu Chủ Hệ Thống thành công!",
    token: token,
    user: {
      username: cleanNewUsername,
      role: "SUPER_ADMIN",
    },
  });

  response.cookies.set("system_auth_token", token, {
    httpOnly: true,
    secure: false,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });

  return response;
}

export async function handleSystemAuthGet(req: Request) {
  try {
    const sysAdmin = await getSystemAdminFromRequest(req);
    if (sysAdmin) {
      return NextResponse.json({
        success: true,
        authenticated: true,
        user: sysAdmin,
      });
    }
    return NextResponse.json({ success: false, authenticated: false }, { status: 401 });
  } catch {
    return NextResponse.json({ success: false, authenticated: false }, { status: 401 });
  }
}
