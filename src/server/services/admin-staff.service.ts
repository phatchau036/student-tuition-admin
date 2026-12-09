/**
 * admin-staff.service.ts - Tang nghiep vu & truy cap du lieu cho endpoint tuong ung.
 *
 * Toan bo truy van SQL cua endpoint nam tai day. Cac file route handler
 * chi con lop chuyen tiep mong (nhan Request -> goi handler -> tra Response).
 *
 * Tu dong tach tu route handler trong Giai doan 2.
 */
import { NextResponse } from "next/server";
import { getDb, initDb } from "@/lib/db";
import {
  assertEntityInAdminScope,
  requireAdminPermission,
  resolveSchoolScopeForAdmin,
} from "@/lib/authHelper";
import { hashPassword } from "@/lib/passwordHash";
import { createLogger } from "@/lib/logger";

const log = createLogger("api/admin/staff");

// GET /api/admin/staff - Danh sách tài khoản nhân viên của cơ sở
export async function handleAdminStaffGet(req: Request) {
  try {
    await initDb();
    const authCheck = await requireAdminPermission(req, "staff.manage");
    if (!authCheck.authorized) {
      return authCheck.errorResponse!;
    }

    const db = getDb();
    const { searchParams } = new URL(req.url);
    const schoolId = await resolveSchoolScopeForAdmin(
      req,
      authCheck.admin!,
      searchParams.get("school_id")
    );

    const staffRes = await db.execute({
      sql: `
        SELECT a.id, a.school_id, a.username, a.full_name, a.phone, a.role_id,
               a.is_active, a.is_owner, a.created_at,
               r.name as role_name, r.permissions_json
        FROM school_admins a
        LEFT JOIN admin_roles r ON a.role_id = r.id
        WHERE a.school_id = ? OR (? = 'school-default' AND (a.school_id IS NULL OR a.school_id = '' OR a.school_id = 'school-default'))
        ORDER BY a.is_owner DESC, a.created_at ASC
      `,
      args: [schoolId, schoolId],
    });

    const staffList = staffRes.rows.map((row) => {
      let permissions: string[] = [];
      try {
        if (row.permissions_json) {
          const parsed = JSON.parse(String(row.permissions_json));
          if (Array.isArray(parsed)) permissions = parsed;
        }
      } catch (err) {
        log.debug("Bỏ qua lỗi không ảnh hưởng luồng chính (route)", { error: err });
      }

      return {
        id: String(row.id),
        school_id: String(row.school_id),
        username: String(row.username),
        full_name: String(row.full_name),
        phone: row.phone ? String(row.phone) : "",
        role_id: row.role_id ? String(row.role_id) : "",
        role_name:
          row.is_owner === 1
            ? "Chủ Cơ Sở (Toàn quyền)"
            : row.role_name
              ? String(row.role_name)
              : "Chưa phân vai trò",
        is_active: Number(row.is_active ?? 1),
        is_owner: Number(row.is_owner ?? 0),
        permissions: row.is_owner === 1 ? ["*"] : permissions,
        created_at: String(row.created_at || ""),
      };
    });

    return NextResponse.json({ success: true, data: staffList });
  } catch (error: unknown) {
    log.error("Staff GET Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Internal Server Error" },
      { status: 500 }
    );
  }
}

// POST /api/admin/staff - Tạo mới, Cập nhật hoặc Khóa/Mở khóa tài khoản nhân viên
export async function handleAdminStaffPost(req: Request) {
  try {
    await initDb();
    const authCheck = await requireAdminPermission(req, "staff.manage");
    if (!authCheck.authorized) {
      return authCheck.errorResponse!;
    }

    const db = getDb();
    const { searchParams } = new URL(req.url);

    const body = await req.json();
    const { action, id, username, password, full_name, phone, role_id, is_active, school_id } =
      body;
    const targetSchoolId = await resolveSchoolScopeForAdmin(
      req,
      authCheck.admin!,
      typeof school_id === "string" ? school_id : searchParams.get("school_id")
    );

    const caller = authCheck.admin!;
    const isCallerOwner = caller.is_owner === 1 || caller.permissions.includes("*");
    const checkRoleExceedsCaller = async (targetRoleId: string | null): Promise<boolean> => {
      if (isCallerOwner || !targetRoleId) return false;
      const roleRowRes = await db.execute({
        sql: "SELECT permissions_json FROM admin_roles WHERE id = ? LIMIT 1",
        args: [targetRoleId],
      });
      let rolePerms: string[] = [];
      try {
        const parsed = JSON.parse(String(roleRowRes.rows[0]?.permissions_json || "[]"));
        if (Array.isArray(parsed)) rolePerms = parsed.map((p) => String(p));
      } catch {
        rolePerms = [];
      }
      return rolePerms.some((p) => p === "*" || !caller.permissions.includes(p));
    };

    // 1. Action: Khóa / Mở khóa tài khoản nhân viên (Toggle active)
    if (action === "toggle_active") {
      if (!id) {
        return NextResponse.json(
          { success: false, message: "Thiếu ID tài khoản!" },
          { status: 400 }
        );
      }

      const scopeCheck = await assertEntityInAdminScope("school_admins", String(id), caller);
      if (!scopeCheck.ok) {
        return scopeCheck.errorResponse;
      }

      // Không cho phép khóa tài khoản chủ cơ sở hoặc tài khoản có quyền vượt quá người thao tác
      const checkOwner = await db.execute({
        sql: "SELECT is_owner, role_id FROM school_admins WHERE id = ?",
        args: [id],
      });
      if (checkOwner.rows.length > 0 && checkOwner.rows[0].is_owner === 1) {
        return NextResponse.json(
          { success: false, message: "Không thể khóa tài khoản Chủ cơ sở!" },
          { status: 400 }
        );
      }
      const targetToggleRoleId = checkOwner.rows[0]?.role_id
        ? String(checkOwner.rows[0].role_id)
        : null;
      if (await checkRoleExceedsCaller(targetToggleRoleId)) {
        return NextResponse.json(
          {
            success: false,
            message: "Không thể khóa/mở khóa tài khoản có quyền hạn vượt quá tài khoản hiện tại!",
          },
          { status: 403 }
        );
      }

      const nextState = is_active ? 1 : 0;
      await db.execute({
        sql: "UPDATE school_admins SET is_active = ? WHERE id = ?",
        args: [nextState, id],
      });

      return NextResponse.json({
        success: true,
        message:
          nextState === 1 ? "Đã mở khóa tài khoản thành công!" : "Đã tạm khóa tài khoản nhân viên!",
        is_active: nextState,
      });
    }

    const normalizedRoleId = role_id ? String(role_id).trim() : null;

    const validateAssignableRole = async (
      targetRoleId: string | null
    ): Promise<NextResponse | null> => {
      if (!targetRoleId) return null;
      if (targetRoleId.startsWith("role-system-")) {
        return NextResponse.json(
          { success: false, message: "Không thể gán vai trò hệ thống mặc định cho nhân viên!" },
          { status: 403 }
        );
      }
      const roleScope = await assertEntityInAdminScope("admin_roles", targetRoleId, caller);
      if (!roleScope.ok) return roleScope.errorResponse;

      if (await checkRoleExceedsCaller(targetRoleId)) {
        return NextResponse.json(
          {
            success: false,
            message: "Không thể gán nhóm quyền có quyền hạn vượt quá tài khoản hiện tại!",
          },
          { status: 403 }
        );
      }
      return null;
    };

    // 2. Action: Cập nhật tài khoản cũ
    if (id) {
      const scopeCheck = await assertEntityInAdminScope("school_admins", String(id), caller);
      if (!scopeCheck.ok) {
        return scopeCheck.errorResponse;
      }

      const targetCheck = await db.execute({
        sql: "SELECT is_owner, role_id FROM school_admins WHERE id = ?",
        args: [id],
      });
      if (
        targetCheck.rows.length > 0 &&
        Number(targetCheck.rows[0].is_owner || 0) === 1 &&
        caller.id !== String(id)
      ) {
        return NextResponse.json(
          {
            success: false,
            message: "Không có quyền chỉnh sửa tài khoản Chủ cơ sở!",
          },
          { status: 403 }
        );
      }

      const currentTargetRoleId = targetCheck.rows[0]?.role_id
        ? String(targetCheck.rows[0].role_id)
        : null;
      if (
        !isCallerOwner &&
        caller.id !== String(id) &&
        (await checkRoleExceedsCaller(currentTargetRoleId))
      ) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Không thể chỉnh sửa hoặc đặt lại mật khẩu tài khoản có quyền hạn vượt quá tài khoản hiện tại!",
          },
          { status: 403 }
        );
      }
      if (!isCallerOwner && caller.id === String(id) && normalizedRoleId !== currentTargetRoleId) {
        return NextResponse.json(
          {
            success: false,
            message: "Không thể tự thay đổi nhóm quyền của chính tài khoản đang đăng nhập!",
          },
          { status: 403 }
        );
      }

      const roleErr = await validateAssignableRole(normalizedRoleId);
      if (roleErr) return roleErr;

      if (!full_name || !full_name.trim()) {
        return NextResponse.json(
          { success: false, message: "Vui lòng nhập họ và tên nhân viên!" },
          { status: 400 }
        );
      }

      if (password && password.trim()) {
        await db.execute({
          sql: `UPDATE school_admins 
                SET full_name = ?, phone = ?, role_id = ?, password = ?
                WHERE id = ?`,
          args: [
            full_name.trim(),
            phone?.trim() || "",
            normalizedRoleId,
            hashPassword(password.trim()),
            id,
          ],
        });
      } else {
        await db.execute({
          sql: `UPDATE school_admins 
                SET full_name = ?, phone = ?, role_id = ?
                WHERE id = ?`,
          args: [full_name.trim(), phone?.trim() || "", normalizedRoleId, id],
        });
      }

      return NextResponse.json({
        success: true,
        message: `Đã cập nhật thông tin nhân viên "${full_name.trim()}" thành công!`,
        id,
      });
    }

    const createRoleErr = await validateAssignableRole(normalizedRoleId);
    if (createRoleErr) return createRoleErr;

    // 3. Action: Tạo mới tài khoản nhân viên
    if (
      !username ||
      !username.trim() ||
      !password ||
      !password.trim() ||
      !full_name ||
      !full_name.trim()
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Vui lòng nhập đầy đủ tên đăng nhập, mật khẩu và họ tên nhân viên!",
        },
        { status: 400 }
      );
    }

    const cleanUser = username.trim().toLowerCase();

    // Kiểm tra trùng username
    const checkUser = await db.execute({
      sql: "SELECT id FROM school_admins WHERE LOWER(username) = ?",
      args: [cleanUser],
    });
    if (checkUser.rows.length > 0) {
      return NextResponse.json(
        {
          success: false,
          message: `Tên đăng nhập "${cleanUser}" đã tồn tại! Vui lòng chọn tên khác.`,
        },
        { status: 400 }
      );
    }

    const newId = `admin-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    await db.execute({
      sql: `INSERT INTO school_admins (id, school_id, username, password, full_name, phone, role_id, is_active, is_owner)
            VALUES (?, ?, ?, ?, ?, ?, ?, 1, 0)`,
      args: [
        newId,
        targetSchoolId,
        cleanUser,
        hashPassword(password.trim()),
        full_name.trim(),
        phone?.trim() || "",
        normalizedRoleId,
      ],
    });

    return NextResponse.json({
      success: true,
      message: `Đã tạo tài khoản nhân viên "${full_name.trim()}" thành công!`,
      id: newId,
    });
  } catch (error: unknown) {
    log.error("Staff POST Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Internal Server Error" },
      { status: 500 }
    );
  }
}

// DELETE /api/admin/staff?id=... - Xóa tài khoản nhân viên
export async function handleAdminStaffDelete(req: Request) {
  try {
    await initDb();
    const authCheck = await requireAdminPermission(req, "staff.manage");
    if (!authCheck.authorized) {
      return authCheck.errorResponse!;
    }

    const db = getDb();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { success: false, message: "Thiếu ID tài khoản cần xóa!" },
        { status: 400 }
      );
    }

    const scopeCheck = await assertEntityInAdminScope(
      "school_admins",
      String(id),
      authCheck.admin!
    );
    if (!scopeCheck.ok) {
      return scopeCheck.errorResponse;
    }

    // Kiểm tra tuyệt đối không cho xóa tài khoản chủ cơ sở hoặc tài khoản có quyền vượt quá caller
    const checkOwner = await db.execute({
      sql: "SELECT is_owner, full_name, role_id FROM school_admins WHERE id = ?",
      args: [id],
    });
    if (checkOwner.rows.length === 0) {
      return NextResponse.json(
        { success: false, message: "Không tìm thấy tài khoản!" },
        { status: 404 }
      );
    }

    if (checkOwner.rows[0].is_owner === 1) {
      return NextResponse.json(
        { success: false, message: "Tuyệt đối không thể xóa tài khoản Chủ cơ sở!" },
        { status: 400 }
      );
    }
    const delCaller = authCheck.admin!;
    const isDelCallerOwner = delCaller.is_owner === 1 || delCaller.permissions.includes("*");
    if (!isDelCallerOwner && checkOwner.rows[0].role_id) {
      const rRes = await db.execute({
        sql: "SELECT permissions_json FROM admin_roles WHERE id = ? LIMIT 1",
        args: [String(checkOwner.rows[0].role_id)],
      });
      let rPerms: string[] = [];
      try {
        const parsed = JSON.parse(String(rRes.rows[0]?.permissions_json || "[]"));
        if (Array.isArray(parsed)) rPerms = parsed.map((p) => String(p));
      } catch {
        rPerms = [];
      }
      if (rPerms.some((p) => p === "*" || !delCaller.permissions.includes(p))) {
        return NextResponse.json(
          {
            success: false,
            message: "Không thể xóa tài khoản có quyền hạn vượt quá tài khoản hiện tại!",
          },
          { status: 403 }
        );
      }
    }

    await db.execute({
      sql: "DELETE FROM school_admins WHERE id = ?",
      args: [id],
    });

    return NextResponse.json({
      success: true,
      message: "Đã xóa tài khoản nhân viên thành công!",
    });
  } catch (error: unknown) {
    log.error("Staff DELETE Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Internal Server Error" },
      { status: 500 }
    );
  }
}
