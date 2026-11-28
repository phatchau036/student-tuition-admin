/**
 * admin-change-password.service.ts - Tang nghiep vu & truy cap du lieu cho endpoint tuong ung.
 *
 * Toan bo truy van SQL cua endpoint nam tai day. Cac file route handler
 * chi con lop chuyen tiep mong (nhan Request -> goi handler -> tra Response).
 *
 * Tu dong tach tu route handler trong Giai doan 2.
 */
import { NextResponse } from "next/server";
import { getDb, initDb } from "@/lib/db";
import { getAdminFromRequest, getPwdHash } from "@/lib/authHelper";
import { createLogger } from "@/lib/logger";
import { hashPassword, verifyPassword } from "@/lib/passwordHash";
import { createSchoolAdminToken } from "@/lib/sessionToken";

const log = createLogger("api/admin/change-password");

export async function handleAdminChangePasswordPost(req: Request) {
  try {
    await initDb();
    const admin = await getAdminFromRequest(req);
    if (!admin) {
      return NextResponse.json(
        { success: false, message: "Vui lòng đăng nhập lại để đổi mật khẩu!" },
        { status: 401 }
      );
    }

    const db = getDb();
    const body = await req.json();
    const { current_password, new_password, confirm_password } = body;
    const targetAdminId = admin.id;

    if (!current_password || !new_password || !confirm_password) {
      return NextResponse.json(
        { success: false, message: "Vui lòng điền đầy đủ mật khẩu hiện tại và mật khẩu mới!" },
        { status: 400 }
      );
    }

    if (new_password !== confirm_password) {
      return NextResponse.json(
        { success: false, message: "Mật khẩu mới và xác nhận mật khẩu không trùng khớp!" },
        { status: 400 }
      );
    }

    if (String(new_password).trim().length < 6) {
      return NextResponse.json(
        { success: false, message: "Mật khẩu mới phải có ít nhất 6 ký tự!" },
        { status: 400 }
      );
    }

    // Verify current password
    const adminCheck = await db.execute({
      sql: "SELECT id, school_id, password FROM school_admins WHERE id = ?",
      args: [targetAdminId],
    });

    if (adminCheck.rows.length === 0) {
      return NextResponse.json(
        { success: false, message: "Không tìm thấy tài khoản quản trị viên!" },
        { status: 404 }
      );
    }

    const currentSavedPass = String(adminCheck.rows[0].password || "");
    if (!verifyPassword(String(current_password), currentSavedPass)) {
      return NextResponse.json(
        { success: false, message: "Mật khẩu hiện tại không chính xác!" },
        { status: 400 }
      );
    }

    const cleanNewPass = String(new_password).trim();
    const hashedNewPass = hashPassword(cleanNewPass);

    // Update password
    await db.execute({
      sql: "UPDATE school_admins SET password = ? WHERE id = ?",
      args: [hashedNewPass, targetAdminId],
    });

    // Tạo token mới với pwdHash mới cho chính phiên đổi mật khẩu hiện tại (để tài khoản này tiếp tục dùng được)
    // trong khi tất cả các máy / trình duyệt khác dùng token cũ sẽ lập tức bị đá văng (401)
    const schoolId = String(adminCheck.rows[0].school_id || "school-default");
    const newPwdHash = getPwdHash(hashedNewPass);
    const newToken = createSchoolAdminToken({
      adminId: String(targetAdminId),
      schoolId,
      pwdHash: newPwdHash,
    });

    const response = NextResponse.json({
      success: true,
      message:
        "Đổi mật khẩu thành công! Tất cả các phiên đăng nhập cũ trên thiết bị khác đã được đăng xuất.",
      token: newToken,
    });

    response.cookies.set("admin_session_token", newToken, {
      httpOnly: true,
      secure: false,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (error: unknown) {
    log.error("Change Password Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Internal Server Error" },
      { status: 500 }
    );
  }
}
