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

    try {
      await db.execute({
        sql: `UPDATE teachers 
              SET name = ?, phone = ?, email = ?, specialty = ?, color = ?,
                  max_students = COALESCE(?, max_students),
                  assigned_slot_ids = COALESCE(?, assigned_slot_ids),
                  working_shifts_json = COALESCE(?, working_shifts_json),
                  is_active = ?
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
          is_active ? 1 : 0,
          id,
        ],
      });
    } catch {
      await db.execute({
        sql: `UPDATE teachers 
              SET name = ?, phone = ?, email = ?, specialty = ?, color = ?, is_active = ?
              WHERE id = ?`,
        args: [
          cleanName,
          cleanPhone,
          email?.trim() || "",
          specialty?.trim() || "",
          color || "indigo",
          is_active ? 1 : 0,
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

    // Unassign teacher from students & classes
    await db.execute({
      sql: "UPDATE students SET teacher_id = NULL WHERE teacher_id = ?",
      args: [id],
    });
    await db.execute({
      sql: "UPDATE classes SET teacher_id = NULL WHERE teacher_id = ?",
      args: [id],
    });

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
