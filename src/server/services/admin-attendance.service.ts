/**
 * admin-attendance.service.ts - Tang nghiep vu & truy cap du lieu cho endpoint tuong ung.
 *
 * Toan bo truy van SQL cua endpoint nam tai day. Cac file route handler
 * chi con lop chuyen tiep mong (nhan Request -> goi handler -> tra Response).
 *
 * Tu dong tach tu route handler trong Giai doan 2.
 */
import { NextResponse } from "next/server";
import { getDb, initDb } from "@/lib/db";
import {
  isSchoolInAdminScope,
  requireAdminPermission,
  resolveSchoolScopeForAdmin,
} from "@/lib/authHelper";
import { appendLedger } from "@/lib/wallet";
import { formatMinutes, getTodayDateStr, minutesToTime, timeToMinutes } from "@/lib/tuition";
import {
  findMatchingRegularLesson,
  normalizeStartTimeHm,
  syncAbsenceMakeupForShift,
  upsertMakeupLessonAndBacklink,
} from "@/server/services/teacher-attendance";
import { createLogger } from "@/lib/logger";
import type { DbRow } from "@/lib/types";

const log = createLogger("api/admin/attendance");

// GET /api/admin/attendance?date=YYYY-MM-DD - Lấy danh sách điểm danh toàn trường trong ngày
export async function handleAdminAttendanceGet(req: Request) {
  try {
    await initDb();
    const auth = await requireAdminPermission(req, "attendance.manage");
    if (!auth.authorized) return auth.errorResponse!;
    const db = getDb();
    const { searchParams } = new URL(req.url);
    const date = searchParams.get("date") || getTodayDateStr();
    const schoolId = await resolveSchoolScopeForAdmin(
      req,
      auth.admin!,
      searchParams.get("school_id")
    );

    const [lessonsRes, makeupsRes] = await Promise.all([
      db.execute({
        sql: `
          SELECT l.*, st.name as student_name, st.phone as student_phone, st.student_code,
                 c.name as class_name, tc.name as teacher_name
          FROM lessons l
          JOIN students st ON l.student_id = st.id
          LEFT JOIN classes c ON l.class_id = c.id
          LEFT JOIN teachers tc ON l.teacher_id = tc.id
          WHERE l.date = ?
            AND l.status IN ('attended', 'absent_excused', 'absent_unexcused')
            AND (st.school_id = ? OR (? = 'school-default' AND (st.school_id IS NULL OR st.school_id = '' OR st.school_id = 'school-default')))
        `,
        args: [date, schoolId, schoolId],
      }),
      db.execute({
        sql: `
          SELECT m.*,
                 COALESCE(NULLIF(st.name, ''), NULLIF(m.student_name, ''), 'Học viên') as resolved_student_name,
                 COALESCE(NULLIF(st.phone, ''), NULLIF(m.student_phone, ''), '') as resolved_student_phone,
                 st.student_code,
                 c.name as class_name
          FROM makeup_classes m
          JOIN students st ON m.student_id = st.id
          LEFT JOIN classes c ON m.class_id = c.id
          WHERE m.makeup_date = ?
            AND m.status IN ('scheduled', 'completed')
            AND (st.school_id = ? OR (? = 'school-default' AND (st.school_id IS NULL OR st.school_id = '' OR st.school_id = 'school-default')))
          ORDER BY m.makeup_start_time ASC, m.created_at ASC
        `,
        args: [date, schoolId, schoolId],
      }),
    ]);

    const lessonsMap: DbRow = {};
    for (const r of lessonsRes.rows) {
      const kind = String(r.kind || "regular");
      const payload = {
        id: String(r.id),
        student_id: String(r.student_id),
        student_name: String(r.student_name || ""),
        date: String(r.date),
        start_time: String(r.start_time),
        planned_minutes: Number(r.planned_minutes || 90),
        actual_minutes: Number(r.actual_minutes || 0),
        kind,
        class_id: r.class_id ? String(r.class_id) : undefined,
        class_name: r.class_name ? String(r.class_name) : undefined,
        teacher_id: r.teacher_id ? String(r.teacher_id) : undefined,
        teacher_name: r.teacher_name ? String(r.teacher_name) : undefined,
        status: String(r.status || "scheduled"),
        teacher_notes: String(r.teacher_notes || ""),
        homework: String(r.homework || ""),
        rating: Number(r.rating || 5),
        created_by: String(r.created_by || ""),
        created_at: String(r.created_at || ""),
      };

      if (kind === "makeup") {
        const linkedMk = makeupsRes.rows.find(
          (m) =>
            String(m.lesson_id || "") === String(r.id) ||
            (String(m.student_id) === String(r.student_id) &&
              normalizeStartTimeHm(m.makeup_start_time, "") ===
                normalizeStartTimeHm(r.start_time, ""))
        );
        const mkKey = linkedMk ? `${r.student_id}_mk_${linkedMk.id}` : `mk_lesson_${r.id}`;
        lessonsMap[mkKey] = payload;
      } else {
        lessonsMap[`${r.student_id}_${r.start_time}`] = payload;
      }
    }

    const makeupsList = makeupsRes.rows.map((m) => ({
      id: String(m.id),
      student_id: String(m.student_id),
      student_name: String(m.resolved_student_name || "Học viên"),
      student_phone: String(m.resolved_student_phone || ""),
      student_code: m.student_code ? String(m.student_code) : undefined,
      class_id: m.class_id ? String(m.class_id) : undefined,
      class_name: m.class_name ? String(m.class_name) : undefined,
      makeup_teacher_id: m.makeup_teacher_id ? String(m.makeup_teacher_id) : undefined,
      makeup_start_time: m.makeup_start_time ? String(m.makeup_start_time) : undefined,
      makeup_end_time: m.makeup_end_time ? String(m.makeup_end_time) : undefined,
      makeup_time: m.makeup_time ? String(m.makeup_time) : undefined,
      makeup_minutes: Number(m.makeup_minutes || m.absence_minutes || 60),
      absence_date: String(m.absence_date || ""),
      status: String(m.status || "scheduled"),
      lesson_id: m.lesson_id ? String(m.lesson_id) : undefined,
      note: m.note ? String(m.note) : undefined,
    }));

    return NextResponse.json({
      success: true,
      data: {
        date,
        lessons_map: lessonsMap,
        makeups_list: makeupsList,
      },
    });
  } catch (error: unknown) {
    log.error("Admin Attendance GET Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Internal Server Error" },
      { status: 500 }
    );
  }
}

// POST /api/admin/attendance - Admin lưu hoặc cập nhật điểm danh và sổ nhận xét
export async function handleAdminAttendancePost(req: Request) {
  try {
    await initDb();
    const auth = await requireAdminPermission(req, "attendance.manage");
    if (!auth.authorized) return auth.errorResponse!;
    const db = getDb();
    const body = await req.json();
    const { date, records } = body;

    if (!date || !Array.isArray(records) || records.length === 0) {
      return NextResponse.json(
        { success: false, message: "Vui lòng chọn ngày và danh sách học sinh cần điểm danh!" },
        { status: 400 }
      );
    }

    const submittedStudentIds = Array.from(
      new Set(
        records
          .map((rec: { student_id?: unknown }) => (rec?.student_id ? String(rec.student_id) : ""))
          .filter(Boolean)
      )
    );
    const foundStudentMap = new Map<string, { schoolId: string; name: string; phone: string }>();
    if (submittedStudentIds.length > 0) {
      const placeholders = submittedStudentIds.map(() => "?").join(", ");
      const studentRowsRes = await db.execute({
        sql: `SELECT id, school_id, name, phone FROM students WHERE id IN (${placeholders})`,
        args: submittedStudentIds,
      });
      for (const stRow of studentRowsRes.rows) {
        const stId = String(stRow.id);
        const stSchool = stRow.school_id ? String(stRow.school_id).trim() : "school-default";
        foundStudentMap.set(stId, {
          schoolId: stSchool || "school-default",
          name: stRow.name ? String(stRow.name) : "",
          phone: stRow.phone ? String(stRow.phone) : "",
        });
      }
      for (const sid of submittedStudentIds) {
        const stMeta = foundStudentMap.get(sid);
        if (!stMeta) {
          return NextResponse.json(
            {
              success: false,
              message: "Không tìm thấy học viên cần điểm danh!",
            },
            { status: 400 }
          );
        }
        if (!(await isSchoolInAdminScope(auth.admin!, stMeta.schoolId))) {
          return NextResponse.json(
            {
              success: false,
              message: "Không có quyền điểm danh học viên thuộc cơ sở khác!",
            },
            { status: 403 }
          );
        }
      }
    }

    const submittedClassIds = Array.from(
      new Set(
        records
          .map((rec: { class_id?: unknown }) => (rec?.class_id ? String(rec.class_id).trim() : ""))
          .filter(Boolean)
      )
    );
    const foundClassSchoolMap = new Map<string, string>();
    if (submittedClassIds.length > 0) {
      const placeholders = submittedClassIds.map(() => "?").join(", ");
      const classRowsRes = await db.execute({
        sql: `SELECT id, school_id FROM classes WHERE id IN (${placeholders})`,
        args: submittedClassIds,
      });
      for (const cRow of classRowsRes.rows) {
        const cSchool = cRow.school_id ? String(cRow.school_id).trim() : "school-default";
        foundClassSchoolMap.set(String(cRow.id), cSchool || "school-default");
      }
    }

    const submittedTeacherIds = Array.from(
      new Set(
        records
          .map((rec: { teacher_id?: unknown }) =>
            rec?.teacher_id ? String(rec.teacher_id).trim() : ""
          )
          .filter(Boolean)
      )
    );
    const foundTeacherSchoolMap = new Map<string, string>();
    if (submittedTeacherIds.length > 0) {
      const placeholders = submittedTeacherIds.map(() => "?").join(", ");
      const teacherRowsRes = await db.execute({
        sql: `SELECT id, school_id FROM teachers WHERE id IN (${placeholders})`,
        args: submittedTeacherIds,
      });
      for (const tRow of teacherRowsRes.rows) {
        const tSchool = tRow.school_id ? String(tRow.school_id).trim() : "school-default";
        foundTeacherSchoolMap.set(String(tRow.id), tSchool || "school-default");
      }
    }

    for (const rec of records) {
      const stId = rec?.student_id ? String(rec.student_id) : "";
      const stMeta = stId ? foundStudentMap.get(stId) : undefined;
      const cid = rec?.class_id ? String(rec.class_id).trim() : "";
      if (cid) {
        const clsSchool = foundClassSchoolMap.get(cid);
        if (!clsSchool) {
          return NextResponse.json(
            { success: false, message: "Không tìm thấy lớp học được chọn!" },
            { status: 400 }
          );
        }
        if (
          (stMeta && clsSchool !== stMeta.schoolId) ||
          !(await isSchoolInAdminScope(auth.admin!, clsSchool))
        ) {
          return NextResponse.json(
            { success: false, message: "Không có quyền điểm danh với lớp học thuộc cơ sở khác!" },
            { status: 403 }
          );
        }
      }
      const tid = rec?.teacher_id ? String(rec.teacher_id).trim() : "";
      if (tid) {
        const tcSchool = foundTeacherSchoolMap.get(tid);
        if (!tcSchool) {
          return NextResponse.json(
            { success: false, message: "Không tìm thấy giáo viên được chọn!" },
            { status: 400 }
          );
        }
        if (
          (stMeta && tcSchool !== stMeta.schoolId) ||
          !(await isSchoolInAdminScope(auth.admin!, tcSchool))
        ) {
          return NextResponse.json(
            {
              success: false,
              message: "Không có quyền điểm danh với giáo viên thuộc cơ sở khác!",
            },
            { status: 403 }
          );
        }
      }
    }

    let savedCount = 0;
    for (const rec of records) {
      const {
        student_id,
        class_id,
        teacher_id,
        start_time,
        planned_minutes,
        status,
        teacher_notes,
        homework,
        rating,
        is_makeup,
        makeup_id,
      } = rec;
      const normStartTime = normalizeStartTimeHm(start_time, "");
      if (
        !student_id ||
        !normStartTime ||
        !["attended", "absent_excused", "absent_unexcused"].includes(String(status))
      ) {
        continue;
      }

      const studentIdStr = String(student_id);
      const stMeta = foundStudentMap.get(studentIdStr);
      if (!stMeta) continue;

      const pMinutes = Math.min(360, Math.max(15, Number(planned_minutes) || 90));
      const actualMin = status === "attended" ? pMinutes : 0;
      const starRating = Math.min(5, Math.max(1, Number(rating) || 5));
      const cleanNotes = teacher_notes ? String(teacher_notes).trim() : "";
      const cleanHomework = homework ? String(homework).trim() : "";

      // Nhánh 1: Điểm danh cho buổi HỌC BÙ (makeup_classes)
      if (is_makeup || makeup_id) {
        const mkRes = makeup_id
          ? await db.execute({
              sql: "SELECT * FROM makeup_classes WHERE id = ? AND student_id = ? LIMIT 1",
              args: [String(makeup_id), studentIdStr],
            })
          : await db.execute({
              sql: `SELECT * FROM makeup_classes
                    WHERE student_id = ? AND makeup_date = ? AND status IN ('scheduled', 'completed')
                    ORDER BY CASE WHEN makeup_start_time = ? THEN 0 ELSE 1 END, created_at ASC
                    LIMIT 1`,
              args: [studentIdStr, String(date), normStartTime],
            });
        const matchedMk = mkRes.rows[0];
        if (matchedMk) {
          const mkId = String(matchedMk.id);
          const usedMin =
            Number(matchedMk.makeup_minutes) || Number(matchedMk.absence_minutes) || pMinutes;
          const mkStartTime = normalizeStartTimeHm(
            matchedMk.makeup_start_time || normStartTime,
            normStartTime
          );

          await upsertMakeupLessonAndBacklink({
            db,
            matchedMk: {
              id: mkId,
              lesson_id: matchedMk.lesson_id ? String(matchedMk.lesson_id) : null,
            },
            studentId: studentIdStr,
            date: String(date),
            startTime: mkStartTime,
            usedMin,
            classId: class_id
              ? String(class_id)
              : matchedMk.class_id
                ? String(matchedMk.class_id)
                : null,
            teacherId: teacher_id
              ? String(teacher_id)
              : matchedMk.makeup_teacher_id
                ? String(matchedMk.makeup_teacher_id)
                : null,
            status: String(status),
            notes: cleanNotes,
            homework: cleanHomework,
            rating: starRating,
            createdBy: "admin",
          });
          savedCount++;

          if (status === "attended") {
            await db.execute({
              sql: "UPDATE makeup_classes SET status = 'completed' WHERE id = ?",
              args: [mkId],
            });
            await appendLedger({
              studentId: studentIdStr,
              type: "CONSUME",
              minutes: -usedMin,
              refType: "makeup_completed",
              refId: mkId,
              note: `Hoàn thành học bù ngày ${date} lúc ${mkStartTime} (-${formatMinutes(usedMin)})`,
              createdBy: "admin_attendance",
            });
          } else {
            // Hoàn tác nếu trước đó đã tích Có mặt cho buổi học bù này rồi đổi sang Vắng
            await db.execute({
              sql: "UPDATE makeup_classes SET status = 'scheduled' WHERE id = ?",
              args: [mkId],
            });
            await db.execute({
              sql: "DELETE FROM hour_ledger WHERE student_id = ? AND ref_type IN ('makeup_completed', 'makeup') AND ref_id = ?",
              args: [studentIdStr, mkId],
            });
          }
          continue;
        }
      }

      // Nhánh 2: Điểm danh buổi học CHÍNH KHÓA (regular)
      const matchedReg = await findMatchingRegularLesson({
        db,
        studentId: studentIdStr,
        date: String(date),
        startTime: normStartTime,
        plannedMinutes: pMinutes,
      });
      const canonicalStartTime = matchedReg
        ? normalizeStartTimeHm(matchedReg.start_time, normStartTime)
        : normStartTime;

      if (matchedReg) {
        await db.execute({
          sql: `UPDATE lessons
                SET status = ?,
                    planned_minutes = ?,
                    actual_minutes = ?,
                    class_id = COALESCE(?, class_id),
                    teacher_id = COALESCE(?, teacher_id),
                    teacher_notes = ?,
                    homework = ?,
                    rating = ?,
                    created_by = 'admin'
                WHERE id = ?`,
          args: [
            String(status),
            pMinutes,
            actualMin,
            class_id ? String(class_id) : null,
            teacher_id ? String(teacher_id) : null,
            cleanNotes,
            cleanHomework,
            starRating,
            matchedReg.id,
          ],
        });
      } else {
        const lessonId = `les-${studentIdStr}-${date}-${canonicalStartTime.replace(/:/g, "")}`;
        await db.execute({
          sql: `
            INSERT INTO lessons (
              id, student_id, date, start_time, planned_minutes, actual_minutes,
              class_id, teacher_id, kind, status, teacher_notes, homework, rating, created_by
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'regular', ?, ?, ?, ?, 'admin')
            ON CONFLICT(student_id, date, start_time, kind) DO UPDATE SET
              status = excluded.status,
              planned_minutes = excluded.planned_minutes,
              actual_minutes = excluded.actual_minutes,
              class_id = COALESCE(excluded.class_id, lessons.class_id),
              teacher_id = COALESCE(excluded.teacher_id, lessons.teacher_id),
              teacher_notes = excluded.teacher_notes,
              homework = excluded.homework,
              rating = excluded.rating,
              created_by = 'admin'
          `,
          args: [
            lessonId,
            studentIdStr,
            String(date),
            canonicalStartTime,
            pMinutes,
            actualMin,
            class_id ? String(class_id) : null,
            teacher_id ? String(teacher_id) : null,
            String(status),
            cleanNotes,
            cleanHomework,
            starRating,
          ],
        });
      }
      savedCount++;

      const absenceEndTime = minutesToTime(
        Math.min(23 * 60 + 59, timeToMinutes(canonicalStartTime) + pMinutes)
      );
      await syncAbsenceMakeupForShift({
        db,
        studentId: studentIdStr,
        studentName: stMeta.name,
        studentPhone: stMeta.phone,
        date: String(date),
        startTime: canonicalStartTime,
        endTime: absenceEndTime,
        plannedMinutes: pMinutes,
        status: String(status),
        absenceReason: cleanNotes
          ? `Quản lý ghi nhận: ${cleanNotes}`
          : "Quản lý điểm danh vắng có phép",
        refundNote: `Tích lũy giờ nghỉ ngày ${date} (+${formatMinutes(pMinutes)}) từ điểm danh quản lý`,
        createdBy: "admin_attendance",
      });
    }

    if (savedCount === 0) {
      return NextResponse.json(
        {
          success: false,
          saved_count: 0,
          message: "Không có bản ghi điểm danh hợp lệ nào được lưu!",
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      saved_count: savedCount,
      message: `Đã lưu điểm danh và nhận xét thành công cho ${savedCount} học viên!`,
    });
  } catch (error: unknown) {
    log.error("Admin Attendance POST Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Internal Server Error" },
      { status: 500 }
    );
  }
}
