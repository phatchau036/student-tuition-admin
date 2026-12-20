/**
 * teachers-id.service.ts - Tang nghiep vu & truy cap du lieu cho endpoint tuong ung.
 *
 * Toan bo truy van SQL cua endpoint nam tai day. Cac file route handler
 * chi con lop chuyen tiep mong (nhan Request -> goi handler -> tra Response).
 *
 * Tu dong tach tu route handler trong Giai doan 2.
 */
import { NextResponse } from "next/server";
import { getDb, initDb } from "@/lib/db";
import { createLogger } from "@/lib/logger";
import { assertEntityInAdminScope, requireAdminPermission } from "@/lib/authHelper";
import { hashPassword } from "@/lib/passwordHash";

const log = createLogger("api/teachers/id");

export async function handleTeachersIdPut(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await initDb();
    const auth = await requireAdminPermission(req, "teachers.manage");
    if (!auth.authorized) return auth.errorResponse!;
    const db = getDb();
    const { id } = await params;
    const scopeCheck = await assertEntityInAdminScope("teachers", id, auth.admin!);
    if (!scopeCheck.ok) return scopeCheck.errorResponse;
    const body = await req.json();

    const {
      name,
      phone,
      email,
      specialty,
      color,
      max_students,
      assigned_slot_ids,
      working_shifts_json,
      is_active,
      password,
      reset_password,
    } = body;
    const cleanName = typeof name === "string" ? name.trim() : "";
    const cleanPhone = typeof phone === "string" ? phone.trim() : "";
    if (!cleanName || !cleanPhone) {
      return NextResponse.json(
        { success: false, message: "Vui lòng nhập đầy đủ họ tên và số điện thoại giáo viên!" },
        { status: 400 }
      );
    }
    const normalizeTeacherPhone = (raw: string) => {
      const digits = raw.replace(/[^0-9]/g, "");
      return digits.startsWith("84") && digits.length >= 10 ? "0" + digits.slice(2) : digits;
    };
    const normPhone = normalizeTeacherPhone(cleanPhone);
    if (normPhone) {
      const targetSchoolId = scopeCheck.schoolId || auth.admin!.school_id;
      const existingRes = await db.execute({
        sql: `SELECT id, name, phone FROM teachers
              WHERE id != ?
                AND (school_id = ? OR (? = 'school-default' AND (school_id IS NULL OR school_id = '' OR school_id = 'school-default')))`,
        args: [id, targetSchoolId, targetSchoolId],
      });
      const dup = existingRes.rows.find(
        (r) => normalizeTeacherPhone(String(r.phone || "")) === normPhone
      );
      if (dup) {
        return NextResponse.json(
          {
            success: false,
            message: `Số điện thoại "${cleanPhone}" đã được dùng bởi giáo viên ${dup.name}!`,
          },
          { status: 400 }
        );
      }
    }
    const maxStudentsVal = max_students !== undefined ? Number(max_students) || 10 : null;
    const slotJsonVal =
      assigned_slot_ids !== undefined
        ? JSON.stringify(Array.isArray(assigned_slot_ids) ? assigned_slot_ids : [])
        : null;
    const shiftJsonVal =
      working_shifts_json !== undefined
        ? typeof working_shifts_json === "string"
          ? working_shifts_json
          : JSON.stringify(working_shifts_json || [])
        : null;

    const isActiveVal = is_active === undefined ? null : is_active ? 1 : 0;
    let hashedPasswordVal: string | null = null;
    if (reset_password === true) {
      hashedPasswordVal = hashPassword("123456");
    } else if (typeof password === "string" && password.trim().length > 0) {
      if (password.trim().length < 6) {
        return NextResponse.json(
          { success: false, message: "Mật khẩu giáo viên phải có ít nhất 6 ký tự!" },
          { status: 400 }
        );
      }
      hashedPasswordVal = hashPassword(password.trim());
    }

    try {
      await db.execute({
        sql: `UPDATE teachers 
              SET name = ?, phone = ?, email = ?, specialty = ?, color = ?,
                  max_students = COALESCE(?, max_students),
                  assigned_slot_ids = COALESCE(?, assigned_slot_ids),
                  working_shifts_json = COALESCE(?, working_shifts_json),
                  is_active = COALESCE(?, is_active),
                  password = COALESCE(?, password)
              WHERE id = ?`,
        args: [
          cleanName,
          cleanPhone,
          email?.trim() || "",
          specialty?.trim() || "",
          color || "indigo",
          maxStudentsVal,
          slotJsonVal,
          shiftJsonVal,
          isActiveVal,
          hashedPasswordVal,
          id,
        ],
      });
    } catch {
      await db.execute({
        sql: `UPDATE teachers 
              SET name = ?, phone = ?, email = ?, specialty = ?, color = ?, is_active = COALESCE(?, is_active),
                  password = COALESCE(?, password)
              WHERE id = ?`,
        args: [
          cleanName,
          cleanPhone,
          email?.trim() || "",
          specialty?.trim() || "",
          color || "indigo",
          isActiveVal,
          hashedPasswordVal,
          id,
        ],
      });
    }

    return NextResponse.json({
      success: true,
      message: "Cập nhật thông tin giáo viên thành công!",
    });
  } catch (error: unknown) {
    log.error("Teacher PUT Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Internal Server Error" },
      { status: 500 }
    );
  }
}

export async function handleTeachersIdDelete(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await initDb();
    const auth = await requireAdminPermission(req, "teachers.manage");
    if (!auth.authorized) return auth.errorResponse!;
    const db = getDb();
    const { id } = await params;
    const scopeCheck = await assertEntityInAdminScope("teachers", id, auth.admin!);
    if (!scopeCheck.ok) return scopeCheck.errorResponse;

    // Unassign teacher from students, classes, class shift assignments & makeup_classes
    await db.execute({
      sql: "UPDATE students SET teacher_id = NULL WHERE teacher_id = ?",
      args: [id],
    });
    await db.execute({
      sql: "UPDATE classes SET teacher_id = NULL WHERE teacher_id = ?",
      args: [id],
    });
    try {
      await db.execute({
        sql: "UPDATE makeup_classes SET makeup_teacher_id = NULL WHERE makeup_teacher_id = ?",
        args: [id],
      });
    } catch {
      // Bỏ qua nếu bảng/cột chưa tồn tại ở DB cũ
    }
    try {
      const targetSchoolId = scopeCheck.schoolId || auth.admin!.school_id;
      const classesRes = await db.execute({
        sql: `SELECT id, teacher_id, teacher_assignments_json FROM classes
              WHERE (school_id = ? OR (? = 'school-default' AND (school_id IS NULL OR school_id = '' OR school_id = 'school-default')))
                AND teacher_assignments_json IS NOT NULL AND teacher_assignments_json != ''`,
        args: [targetSchoolId, targetSchoolId],
      });
      for (const clsRow of classesRes.rows) {
        const rawJson = String(clsRow.teacher_assignments_json || "");
        if (!rawJson.includes(id)) continue;
        const parsed = JSON.parse(rawJson);
        if (!Array.isArray(parsed)) continue;
        const remaining = parsed.filter(
          (a: { teacher_id?: string }) => String(a?.teacher_id || "") !== id
        );
        if (remaining.length !== parsed.length) {
          const nextPrimary = clsRow.teacher_id
            ? String(clsRow.teacher_id)
            : remaining[0]?.teacher_id
              ? String(remaining[0].teacher_id)
              : null;
          await db.execute({
            sql: "UPDATE classes SET teacher_assignments_json = ?, teacher_id = ? WHERE id = ?",
            args: [JSON.stringify(remaining), nextPrimary, String(clsRow.id)],
          });
        }
      }
    } catch (cleanErr) {
      log.debug("Không thể dọn teacher_assignments_json khi xóa giáo viên", { error: cleanErr });
    }

    // Delete teacher
    await db.execute({
      sql: "DELETE FROM teachers WHERE id = ?",
      args: [id],
    });

    return NextResponse.json({
      success: true,
      message: "Đã xóa giáo viên khỏi hệ thống!",
    });
  } catch (error: unknown) {
    log.error("Teacher DELETE Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Internal Server Error" },
      { status: 500 }
    );
  }
}
