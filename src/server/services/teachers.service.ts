/**
 * teachers.service.ts - Tang nghiep vu & truy cap du lieu cho endpoint tuong ung.
 *
 * Toan bo truy van SQL cua endpoint nam tai day. Cac file route handler
 * chi con lop chuyen tiep mong (nhan Request -> goi handler -> tra Response).
 *
 * Tu dong tach tu route handler trong Giai doan 2.
 */
import { NextResponse } from "next/server";
import { getDb, initDb } from "@/lib/db";
import {
  requireAdminPermission,
  requireAnyAdminPermission,
  resolveSchoolScopeForAdmin,
} from "@/lib/authHelper";
import { createLogger } from "@/lib/logger";

const log = createLogger("api/teachers");

export async function handleTeachersGet(req: Request) {
  try {
    await initDb();
    const auth = await requireAnyAdminPermission(req, [
      "teachers.manage",
      "students.view",
      "schedule.matrix",
      "schedule.consult",
      "classes.manage",
      "attendance.manage",
      "staff.manage",
    ]);
    if (!auth.authorized) return auth.errorResponse!;
    const db = getDb();
    const { searchParams } = new URL(req.url);
    const schoolId = await resolveSchoolScopeForAdmin(
      req,
      auth.admin!,
      searchParams.get("school_id")
    );

    // Tìm giáo viên thuộc đúng cơ sở này (nếu là school-default thì lấy các giáo viên school-default hoặc chưa gán school_id)
    const teachersRes = await db.execute({
      sql: `
        SELECT t.*, COUNT(s.id) as student_count
        FROM teachers t
        LEFT JOIN students s ON s.teacher_id = t.id
        WHERE t.school_id = ? OR (? = 'school-default' AND (t.school_id IS NULL OR t.school_id = '' OR t.school_id = 'school-default'))
        GROUP BY t.id
        ORDER BY t.created_at ASC
      `,
      args: [schoolId, schoolId],
    });

    const teachers = teachersRes.rows.map((row) => {
      let assignedSlotIds: string[] = [];
      try {
        if (row.assigned_slot_ids) {
          const parsed = JSON.parse(String(row.assigned_slot_ids));
          if (Array.isArray(parsed)) assignedSlotIds = parsed;
        }
      } catch (err) {
        log.debug("Bỏ qua lỗi không ảnh hưởng luồng chính (route)", { error: err });
      }

      return {
        id: String(row.id),
        name: String(row.name),
        phone: String(row.phone),
        email: row.email ? String(row.email) : "",
        color: String(row.color || "indigo"),
        specialty: row.specialty ? String(row.specialty) : "",
        max_students: Number(row.max_students || 10),
        assigned_slot_ids: assignedSlotIds,
        working_shifts_json: row.working_shifts_json ? String(row.working_shifts_json) : "[]",
        is_active: Number(row.is_active ?? 1),
        student_count: Number(row.student_count || 0),
        created_at: String(row.created_at || ""),
      };
    });

    return NextResponse.json({ success: true, data: teachers });
  } catch (error: unknown) {
    log.error("Teachers GET Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Internal Server Error" },
      { status: 500 }
    );
  }
}

export async function handleTeachersPost(req: Request) {
  try {
    await initDb();
    const auth = await requireAdminPermission(req, "teachers.manage");
    if (!auth.authorized) return auth.errorResponse!;
    const db = getDb();
    const body = await req.json();
    const { searchParams } = new URL(req.url);

    const {
      name,
      phone,
      email,
      specialty,
      color,
      max_students,
      assigned_slot_ids,
      working_shifts_json,
      school_id,
    } = body;
    const targetSchoolId = await resolveSchoolScopeForAdmin(
      req,
      auth.admin!,
      typeof school_id === "string" ? school_id : searchParams.get("school_id")
    );

    const cleanName = typeof name === "string" ? name.trim() : "";
    const cleanPhone = typeof phone === "string" ? phone.trim() : "";
    if (!cleanName || !cleanPhone) {
      return NextResponse.json(
        { success: false, message: "Vui lòng nhập họ tên và số điện thoại giáo viên!" },
        { status: 400 }
      );
    }

    const normalizeTeacherPhone = (raw: string) => {
      const digits = raw.replace(/[^0-9]/g, "");
      return digits.startsWith("84") && digits.length >= 10 ? "0" + digits.slice(2) : digits;
    };
    const normPhone = normalizeTeacherPhone(cleanPhone);
    if (normPhone) {
      const existingRes = await db.execute({
        sql: `SELECT id, name, phone FROM teachers
              WHERE school_id = ? OR (? = 'school-default' AND (school_id IS NULL OR school_id = '' OR school_id = 'school-default'))`,
        args: [targetSchoolId, targetSchoolId],
      });
      const dup = existingRes.rows.find(
        (r) => normalizeTeacherPhone(String(r.phone || "")) === normPhone
      );
      if (dup) {
        return NextResponse.json(
          {
            success: false,
            message: `Số điện thoại "${cleanPhone}" đã thuộc về giáo viên ${dup.name} trong cơ sở này!`,
          },
          { status: 400 }
        );
      }
    }

    const id = `tc-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const slotJson = JSON.stringify(Array.isArray(assigned_slot_ids) ? assigned_slot_ids : []);
    const shiftJson =
      typeof working_shifts_json === "string"
        ? working_shifts_json
        : JSON.stringify(working_shifts_json || []);

    try {
      await db.execute({
        sql: `INSERT INTO teachers (id, school_id, name, phone, email, specialty, color, max_students, assigned_slot_ids, working_shifts_json, is_active)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        args: [
          id,
          targetSchoolId,
          name.trim(),
          phone.trim(),
          email?.trim() || "",
          specialty?.trim() || "",
          color || "indigo",
          Number(max_students) || 10,
          slotJson,
          shiftJson,
        ],
      });
    } catch (insertErr) {
      log.warn("Retrying insert with base columns due to schema difference:", { error: insertErr });
      // Fallback an toàn nếu schema cũ chưa kịp migrate cột mới
      await db.execute({
        sql: `INSERT INTO teachers (id, school_id, name, phone, email, specialty, color, is_active)
              VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
        args: [
          id,
          targetSchoolId,
          name.trim(),
          phone.trim(),
          email?.trim() || "",
          specialty?.trim() || "",
          color || "indigo",
        ],
      });
    }

    return NextResponse.json({
      success: true,
      message: "Thêm giáo viên mới thành công!",
      teacher_id: id,
    });
  } catch (error: unknown) {
    log.error("Teacher POST Error:", { error: error });
    return NextResponse.json(
      {
        success: false,
        message: (error as Error).message || "Lỗi lưu dữ liệu giáo viên vào database",
      },
      { status: 500 }
    );
  }
}
