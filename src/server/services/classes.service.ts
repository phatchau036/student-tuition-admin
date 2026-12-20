/**
 * classes.service.ts - Tang nghiep vu & truy cap du lieu cho endpoint tuong ung.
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
  requireAnyAdminPermission,
  resolveSchoolScopeForAdmin,
} from "@/lib/authHelper";
import { timeToMinutes } from "@/lib/tuition";
import { createLogger } from "@/lib/logger";

const log = createLogger("api/classes");

export async function handleClassesGet(req: Request) {
  try {
    await initDb();
    const auth = await requireAnyAdminPermission(req, [
      "students.view",
      "schedule.matrix",
      "schedule.consult",
      "classes.manage",
      "attendance.manage",
    ]);
    if (!auth.authorized) return auth.errorResponse!;
    const db = getDb();
    const { searchParams } = new URL(req.url);
    const schoolId = await resolveSchoolScopeForAdmin(
      req,
      auth.admin!,
      searchParams.get("school_id")
    );
    const teacherId = searchParams.get("teacher_id");

    let sql = `
      SELECT 
        c.*,
        sub.name as subject_name,
        sub.color as subject_color,
        tc.name as teacher_name,
        tc.phone as teacher_phone,
        COUNT(s.id) as student_count
      FROM classes c
      LEFT JOIN subjects sub ON c.subject_id = sub.id
      LEFT JOIN teachers tc ON c.teacher_id = tc.id
      LEFT JOIN students s ON s.class_id = c.id AND s.status != 'dropped'
      WHERE (c.school_id = ? OR (? = 'school-default' AND (c.school_id IS NULL OR c.school_id = '' OR c.school_id = 'school-default')))
    `;
    const args: (string | number | null)[] = [schoolId, schoolId];

    if (teacherId) {
      sql += ` AND (c.teacher_id = ? OR c.teacher_assignments_json LIKE ?)`;
      args.push(teacherId, `%"teacher_id":"${teacherId}"%`);
    }

    sql += ` GROUP BY c.id ORDER BY c.created_at ASC`;

    const res = await db.execute({ sql, args });

    // Lấy danh sách học sinh tóm tắt của từng lớp (bao gồm cả HS học ghép qua ghi đè lớp theo buổi)
    const classes = [];
    for (const row of res.rows) {
      const classId = String(row.id);
      const studentsRes = await db.execute({
        sql: `SELECT DISTINCT id, name, phone FROM students
              WHERE (class_id = ? OR schedule_details_json LIKE ?)
                AND COALESCE(NULLIF(status, ''), 'studying') != 'dropped'`,
        args: [classId, `%"class_id":"${classId}"%`],
      });

      classes.push({
        id: classId,
        school_id: String(row.school_id),
        name: String(row.name),
        code: row.code ? String(row.code) : "",
        subject_id: row.subject_id ? String(row.subject_id) : undefined,
        subject_name: row.subject_name ? String(row.subject_name) : undefined,
        subject_color: row.subject_color ? String(row.subject_color) : undefined,
        teacher_id: row.teacher_id ? String(row.teacher_id) : undefined,
        teacher_name: row.teacher_name ? String(row.teacher_name) : "Chưa phân công",
        teacher_phone: row.teacher_phone ? String(row.teacher_phone) : "",
        max_students: Number(row.max_students || 8),
        room: row.room ? String(row.room) : "",
        schedule_json: row.schedule_json ? String(row.schedule_json) : "[]",
        teacher_assignments_json: row.teacher_assignments_json
          ? String(row.teacher_assignments_json)
          : "[]",
        color: row.color ? String(row.color) : "indigo",
        note: row.note ? String(row.note) : "",
        status: (row.status as "active" | "closed") || "active",
        student_count: studentsRes.rows.length,
        students: studentsRes.rows.map((st) => ({
          id: String(st.id),
          name: String(st.name),
          phone: String(st.phone),
        })),
        created_at: String(row.created_at || ""),
      });
    }

    return NextResponse.json({ success: true, data: classes });
  } catch (error: unknown) {
    log.error("Classes GET Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Internal Server Error" },
      { status: 500 }
    );
  }
}

export async function handleClassesPost(req: Request) {
  try {
    await initDb();
    const auth = await requireAdminPermission(req, "classes.manage");
    if (!auth.authorized) return auth.errorResponse!;
    const db = getDb();
    const body = await req.json();

    const {
      id,
      name,
      code,
      subject_id,
      teacher_id,
      max_students,
      room,
      schedule_json,
      teacher_assignments_json,
      color,
      note,
      status,
      school_id,
      assigned_student_ids, // Mảng ID học sinh gán vào lớp
    } = body;

    const targetSchoolId = await resolveSchoolScopeForAdmin(
      req,
      auth.admin!,
      typeof school_id === "string" ? school_id : undefined
    );

    if (!name || !name.trim()) {
      return NextResponse.json(
        { success: false, message: "Vui lòng nhập tên lớp học!" },
        { status: 400 }
      );
    }

    let parsedSchedule: Array<{ day?: string; start_time?: string; end_time?: string }> = [];
    let parsedAssignments: Array<{
      teacher_id?: string;
      day?: string;
      start_time?: string;
      end_time?: string;
    }> = [];
    try {
      const rawSch =
        typeof schedule_json === "string" ? JSON.parse(schedule_json || "[]") : schedule_json || [];
      if (Array.isArray(rawSch)) parsedSchedule = rawSch;
      const rawAss =
        typeof teacher_assignments_json === "string"
          ? JSON.parse(teacher_assignments_json || "[]")
          : teacher_assignments_json || [];
      if (Array.isArray(rawAss)) parsedAssignments = rawAss;
    } catch {
      return NextResponse.json(
        { success: false, message: "Dữ liệu lịch lớp học không đúng định dạng JSON!" },
        { status: 400 }
      );
    }

    for (const sc of parsedSchedule) {
      if (
        sc?.start_time &&
        sc?.end_time &&
        timeToMinutes(String(sc.end_time)) <= timeToMinutes(String(sc.start_time))
      ) {
        return NextResponse.json(
          {
            success: false,
            message: `Khung giờ mở lớp (${sc.start_time} - ${sc.end_time}) không hợp lệ! Giờ kết thúc phải lớn hơn giờ bắt đầu.`,
          },
          { status: 400 }
        );
      }
    }
    for (const ta of parsedAssignments) {
      if (
        ta?.start_time &&
        ta?.end_time &&
        timeToMinutes(String(ta.end_time)) <= timeToMinutes(String(ta.start_time))
      ) {
        return NextResponse.json(
          {
            success: false,
            message: `Ca giáo viên (${ta.start_time} - ${ta.end_time}) không hợp lệ! Giờ kết thúc phải lớn hơn giờ bắt đầu.`,
          },
          { status: 400 }
        );
      }
    }

    const cleanedAssignments = parsedAssignments.filter((ta) =>
      Boolean(ta && String(ta.teacher_id || "").trim())
    );
    const scheduleStr = JSON.stringify(parsedSchedule);
    const teacherAssignmentsStr = JSON.stringify(cleanedAssignments);
    const resolvedTeacherId =
      teacher_id ||
      (cleanedAssignments[0]?.teacher_id ? String(cleanedAssignments[0].teacher_id) : null);
    const maxStudentsNum = Math.max(1, Number(max_students) || 8);

    // Cập nhật lớp học cũ
    if (id) {
      const scopeCheck = await assertEntityInAdminScope("classes", String(id), auth.admin!);
      if (!scopeCheck.ok) return scopeCheck.errorResponse;
      const classSchoolId = scopeCheck.schoolId || targetSchoolId;

      await db.execute({
        sql: `UPDATE classes 
              SET name = ?, code = ?, subject_id = ?, teacher_id = ?, max_students = ?, 
                  room = ?, schedule_json = ?, teacher_assignments_json = ?, color = ?, note = COALESCE(?, note), status = ?
              WHERE id = ?`,
        args: [
          name.trim(),
          code ? String(code).trim().toUpperCase() : "",
          subject_id || null,
          resolvedTeacherId,
          maxStudentsNum,
          room ? room.trim() : "",
          scheduleStr,
          teacherAssignmentsStr,
          color || "indigo",
          note !== undefined ? String(note).trim() : null,
          status || "active",
          id,
        ],
      });

      // Nếu có cập nhật danh sách học sinh gán vào lớp
      if (Array.isArray(assigned_student_ids)) {
        // Gỡ các học sinh cũ không còn trong danh sách
        await db.execute({
          sql: `UPDATE students SET class_id = NULL WHERE class_id = ?`,
          args: [id],
        });
        // Gán các học sinh mới (học sinh vào lớp sẽ do các ca dạy của lớp phụ trách, không ép teacher_id)
        for (const stId of assigned_student_ids) {
          await db.execute({
            sql: `UPDATE students SET class_id = ?, teacher_id = NULL
                  WHERE id = ? AND (school_id = ? OR (? = 'school-default' AND (school_id IS NULL OR school_id = '' OR school_id = 'school-default')))`,
            args: [id, stId, classSchoolId, classSchoolId],
          });
        }
      }

      return NextResponse.json({
        success: true,
        message: "Cập nhật lớp học thành công!",
        id,
      });
    }

    // Tạo mới lớp học
    const newId = `cls-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const classCode =
      code && String(code).trim()
        ? String(code).trim().toUpperCase()
        : `L-${Math.floor(100 + Math.random() * 900)}`;

    await db.execute({
      sql: `INSERT INTO classes (
              id, school_id, name, code, subject_id, teacher_id, max_students, 
              room, schedule_json, teacher_assignments_json, color, note, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        newId,
        targetSchoolId,
        name.trim(),
        classCode,
        subject_id || null,
        resolvedTeacherId,
        maxStudentsNum,
        room ? room.trim() : "",
        scheduleStr,
        teacherAssignmentsStr,
        color || "indigo",
        note ? note.trim() : "",
        status || "active",
      ],
    });

    // Gán học sinh vào lớp mới tạo (học sinh vào lớp sẽ do các ca dạy của lớp phụ trách, không ép teacher_id)
    if (Array.isArray(assigned_student_ids) && assigned_student_ids.length > 0) {
      for (const stId of assigned_student_ids) {
        await db.execute({
          sql: `UPDATE students SET class_id = ?, teacher_id = NULL
                WHERE id = ? AND (school_id = ? OR (? = 'school-default' AND (school_id IS NULL OR school_id = '' OR school_id = 'school-default')))`,
          args: [newId, stId, targetSchoolId, targetSchoolId],
        });
      }
    }

    return NextResponse.json({
      success: true,
      message: "Thêm lớp học mới thành công!",
      id: newId,
    });
  } catch (error: unknown) {
    log.error("Classes POST Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Internal Server Error" },
      { status: 500 }
    );
  }
}

export async function handleClassesDelete(req: Request) {
  try {
    await initDb();
    const auth = await requireAdminPermission(req, "classes.manage");
    if (!auth.authorized) return auth.errorResponse!;
    const db = getDb();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { success: false, message: "Thiếu ID lớp học cần xóa!" },
        { status: 400 }
      );
    }

    const scopeCheck = await assertEntityInAdminScope("classes", String(id), auth.admin!);
    if (!scopeCheck.ok) return scopeCheck.errorResponse;

    // Gỡ class_id khỏi học sinh (cả lớp chính lẫn ghi đè lớp theo buổi trong schedule_details_json)
    await db.execute({
      sql: `UPDATE students SET class_id = NULL WHERE class_id = ?`,
      args: [id],
    });
    const overriddenRes = await db.execute({
      sql: `SELECT id, schedule_details_json FROM students WHERE schedule_details_json LIKE ?`,
      args: [`%"class_id":"${id}"%`],
    });
    for (const st of overriddenRes.rows) {
      try {
        const items = JSON.parse(String(st.schedule_details_json || "[]"));
        if (!Array.isArray(items)) continue;
        let changed = false;
        const cleaned = items.map((item: Record<string, unknown>) => {
          if (item && String(item.class_id || "").trim() === id) {
            changed = true;
            const copy = { ...item };
            delete copy.class_id;
            return copy;
          }
          return item;
        });
        if (changed) {
          await db.execute({
            sql: `UPDATE students SET schedule_details_json = ? WHERE id = ?`,
            args: [JSON.stringify(cleaned), String(st.id)],
          });
        }
      } catch {
        /* Bỏ qua JSON lỗi */
      }
    }

    // Xóa lớp
    await db.execute({
      sql: `DELETE FROM classes WHERE id = ?`,
      args: [id],
    });

    return NextResponse.json({
      success: true,
      message: "Đã xóa lớp học thành công!",
    });
  } catch (error: unknown) {
    log.error("Classes DELETE Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Internal Server Error" },
      { status: 500 }
    );
  }
}
