/**
 * admin-roles.service.ts - Tang nghiep vu & truy cap du lieu cho endpoint tuong ung.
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
import { createLogger } from "@/lib/logger";
import { ADMIN_PERMISSION_GROUPS } from "@/lib/types";

const VALID_ADMIN_PERMISSION_IDS = new Set(
  ADMIN_PERMISSION_GROUPS.flatMap((g) => g.items.map((i) => i.id))
);

const log = createLogger("api/admin/roles");

// GET /api/admin/roles - Lấy danh sách các nhóm quyền của cơ sở
export async function handleAdminRolesGet(req: Request) {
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

    const rolesRes = await db.execute({
      sql: `
        SELECT r.*, COUNT(a.id) as staff_count
        FROM admin_roles r
        LEFT JOIN school_admins a ON a.role_id = r.id
        WHERE r.school_id = ? OR (? = 'school-default' AND (r.school_id IS NULL OR r.school_id = '' OR r.school_id = 'school-default'))
        GROUP BY r.id
        ORDER BY r.created_at ASC
      `,
      args: [schoolId, schoolId],
    });

    const roles = rolesRes.rows.map((row) => {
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
        name: String(row.name),
        description: String(row.description || ""),
        permissions_json: String(row.permissions_json || "[]"),
        permissions,
        staff_count: Number(row.staff_count || 0),
        is_system: 0,
        created_at: String(row.created_at || ""),
      };
    });

    // Đếm số lượng giáo viên trong bảng teachers để hiển thị trong vai trò hệ thống
    const teacherCountRes = await db.execute({
      sql: "SELECT COUNT(*) as count FROM teachers WHERE school_id = ? OR (? = 'school-default' AND (school_id IS NULL OR school_id = '' OR school_id = 'school-default'))",
      args: [schoolId, schoolId],
    });
    const teacherCount = Number(teacherCountRes.rows[0]?.count || 0);

    // Ghim vai trò cố định Giáo Viên Đứng Lớp lên đầu danh sách (khóa cố định quyền hạn)
    const systemTeacherRole = {
      id: "role-system-teacher",
      school_id: schoolId,
      name: "Giáo Viên Đứng Lớp (Cố Định)",
      description:
        "Vai trò mặc định cố định cho Đội ngũ Giáo viên — Quyền hạn giới hạn tại Cổng Giáo Viên (/giao-vien) để xem lịch dạy, điểm danh, chấm sao, nhận xét và báo nghỉ. Khóa cố định để bảo vệ an toàn dữ liệu cơ sở.",
      permissions_json: JSON.stringify(["attendance.manage"]),
      permissions: ["attendance.manage"],
      staff_count: teacherCount,
      is_system: 1,
      created_at: "2026-01-01 00:00:00",
    };

    const finalRoles = [systemTeacherRole, ...roles.filter((r) => r.id !== "role-system-teacher")];

    return NextResponse.json({ success: true, data: finalRoles });
  } catch (error: unknown) {
    log.error("Roles GET Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Internal Server Error" },
      { status: 500 }
    );
  }
}

// POST /api/admin/roles - Tạo mới hoặc Cập nhật nhóm quyền
export async function handleAdminRolesPost(req: Request) {
  try {
    await initDb();
    const authCheck = await requireAdminPermission(req, "staff.manage");
    if (!authCheck.authorized) {
      return authCheck.errorResponse!;
    }

    const db = getDb();
    const { searchParams } = new URL(req.url);

    const body = await req.json();
    const { id, name, description, permissions, permissions_json, school_id } = body;
    const targetSchoolId = await resolveSchoolScopeForAdmin(
      req,
      authCheck.admin!,
      typeof school_id === "string" ? school_id : searchParams.get("school_id")
    );

    if (!name || !name.trim()) {
      return NextResponse.json(
        { success: false, message: "Vui lòng nhập tên vai trò / nhóm quyền!" },
        { status: 400 }
      );
    }

    let rawPerms: unknown[] = [];
    if (typeof permissions_json === "string") {
      try {
        const parsed = JSON.parse(permissions_json);
        if (Array.isArray(parsed)) rawPerms = parsed;
      } catch {
        return NextResponse.json(
          { success: false, message: "Danh sách quyền không hợp lệ!" },
          { status: 400 }
        );
      }
    } else if (Array.isArray(permissions)) {
      rawPerms = permissions;
    }

    // Chống leo thang đặc quyền RBAC: cấm lưu wildcard "*" và chỉ cho phép mã quyền hợp lệ;
    // nhân viên không phải Chủ cơ sở không thể cấp quyền mà chính họ không sở hữu.
    const caller = authCheck.admin!;
    const isCallerOwner = caller.is_owner === 1 || caller.permissions.includes("*");
    const sanitizedPerms: string[] = [];
    for (const p of rawPerms) {
      const key = String(p || "").trim();
      if (!key || key === "*" || !VALID_ADMIN_PERMISSION_IDS.has(key)) {
        if (key === "*") {
          return NextResponse.json(
            {
              success: false,
              message: "Không được gán quyền toàn quyền (*) vào nhóm quyền nhân viên!",
            },
            { status: 403 }
          );
        }
        continue;
      }
      if (!isCallerOwner && !caller.permissions.includes(key)) {
        return NextResponse.json(
          {
            success: false,
            message: `Bạn không thể cấp quyền "${key}" vượt quá phạm vi quyền hiện tại của mình!`,
          },
          { status: 403 }
        );
      }
      if (!sanitizedPerms.includes(key)) sanitizedPerms.push(key);
    }
    const permsJson = JSON.stringify(sanitizedPerms);

    // Cập nhật vai trò cũ
    if (id) {
      if (id === "role-system-teacher" || id.startsWith("role-system-")) {
        return NextResponse.json(
          { success: false, message: "Không thể chỉnh sửa vai trò hệ thống mặc định!" },
          { status: 403 }
        );
      }

      const scopeCheck = await assertEntityInAdminScope(
        "admin_roles",
        String(id),
        authCheck.admin!
      );
      if (!scopeCheck.ok) {
        return scopeCheck.errorResponse;
      }

      if (!isCallerOwner) {
        const curRoleRes = await db.execute({
          sql: "SELECT permissions_json FROM admin_roles WHERE id = ? LIMIT 1",
          args: [id],
        });
        let curPerms: string[] = [];
        try {
          const parsed = JSON.parse(String(curRoleRes.rows[0]?.permissions_json || "[]"));
          if (Array.isArray(parsed)) curPerms = parsed.map((p) => String(p));
        } catch {
          curPerms = [];
        }
        if (curPerms.some((p) => p === "*" || !caller.permissions.includes(p))) {
          return NextResponse.json(
            {
              success: false,
              message: "Không thể chỉnh sửa nhóm quyền có quyền hạn vượt quá tài khoản hiện tại!",
            },
            { status: 403 }
          );
        }
      }

      await db.execute({
        sql: `UPDATE admin_roles 
              SET name = ?, description = ?, permissions_json = ? 
              WHERE id = ?`,
        args: [name.trim(), description ? description.trim() : "", permsJson, id],
      });

      return NextResponse.json({
        success: true,
        message: `Đã cập nhật nhóm quyền "${name.trim()}" thành công!`,
        id,
      });
    }

    // Tạo vai trò mới
    const newId = `role-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    await db.execute({
      sql: `INSERT INTO admin_roles (id, school_id, name, description, permissions_json)
            VALUES (?, ?, ?, ?, ?)`,
      args: [newId, targetSchoolId, name.trim(), description ? description.trim() : "", permsJson],
    });

    return NextResponse.json({
      success: true,
      message: `Đã tạo nhóm quyền "${name.trim()}" thành công!`,
      id: newId,
    });
  } catch (error: unknown) {
    log.error("Roles POST Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Internal Server Error" },
      { status: 500 }
    );
  }
}

// DELETE /api/admin/roles?id=... - Xóa nhóm quyền
export async function handleAdminRolesDelete(req: Request) {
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
        { success: false, message: "Thiếu ID nhóm quyền cần xóa!" },
        { status: 400 }
      );
    }

    if (id === "role-system-teacher" || id.startsWith("role-system-")) {
      return NextResponse.json(
        { success: false, message: "Không thể xóa vai trò hệ thống mặc định!" },
        { status: 403 }
      );
    }

    const scopeCheck = await assertEntityInAdminScope("admin_roles", String(id), authCheck.admin!);
    if (!scopeCheck.ok) {
      return scopeCheck.errorResponse;
    }

    const delCaller = authCheck.admin!;
    const isDelCallerOwner = delCaller.is_owner === 1 || delCaller.permissions.includes("*");
    if (!isDelCallerOwner) {
      const curRoleRes = await db.execute({
        sql: "SELECT permissions_json FROM admin_roles WHERE id = ? LIMIT 1",
        args: [id],
      });
      let curPerms: string[] = [];
      try {
        const parsed = JSON.parse(String(curRoleRes.rows[0]?.permissions_json || "[]"));
        if (Array.isArray(parsed)) curPerms = parsed.map((p) => String(p));
      } catch {
        curPerms = [];
      }
      if (curPerms.some((p) => p === "*" || !delCaller.permissions.includes(p))) {
        return NextResponse.json(
          {
            success: false,
            message: "Không thể xóa nhóm quyền có quyền hạn vượt quá tài khoản hiện tại!",
          },
          { status: 403 }
        );
      }
    }

    // Kiểm tra xem có nhân viên nào đang thuộc vai trò này không
    const checkStaff = await db.execute({
      sql: "SELECT COUNT(*) as count FROM school_admins WHERE role_id = ?",
      args: [id],
    });
    const staffCount = Number(checkStaff.rows[0]?.count || 0);
    if (staffCount > 0) {
      return NextResponse.json(
        {
          success: false,
          message: `Không thể xóa nhóm quyền này vì hiện có ${staffCount} tài khoản nhân viên đang sử dụng! Vui lòng chuyển vai trò của nhân viên trước.`,
        },
        { status: 400 }
      );
    }

    await db.execute({
      sql: "DELETE FROM admin_roles WHERE id = ?",
      args: [id],
    });

    return NextResponse.json({
      success: true,
      message: "Đã xóa nhóm quyền thành công!",
    });
  } catch (error: unknown) {
    log.error("Roles DELETE Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Internal Server Error" },
      { status: 500 }
    );
  }
}
