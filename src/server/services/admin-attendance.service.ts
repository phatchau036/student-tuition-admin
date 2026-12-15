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
      lessonsMap[`${r.student_id}_${r.start_time}`] = {
        id: String(r.id),
        student_id: String(r.student_id),
        student_name: String(r.student_name || ""),
        date: String(r.date),
        start_time: String(r.start_time),
        planned_minutes: Number(r.planned_minutes || 90),
        actual_minutes: Number(r.actual_minutes || 0),
        kind: String(r.kind || "regular"),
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
    if (submittedStudentIds.length > 0) {
      const placeholders = submittedStudentIds.map(() => "?").join(", ");
      const studentRowsRes = await db.execute({
        sql: `SELECT id, school_id FROM students WHERE id IN (${placeholders})`,
        args: submittedStudentIds,
      });
      for (const stRow of studentRowsRes.rows) {
        const stSchool = stRow.school_id ? String(stRow.school_id) : "school-default";
        if (!(await isSchoolInAdminScope(auth.admin!, stSchool))) {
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
      if (
        !student_id ||
        !start_time ||
        !["attended", "absent_excused", "absent_unexcused"].includes(String(status))
      ) {
        continue;
      }

      const pMinutes = Number(planned_minutes) || 90;
      const actualMin = status === "attended" ? pMinutes : 0;
      const starRating = Math.min(5, Math.max(1, Number(rating) || 5));
      const cleanNotes = teacher_notes ? String(teacher_notes).trim() : "";
      const cleanHomework = homework ? String(homework).trim() : "";

      // Nhánh 1: Điểm danh cho buổi HỌC BÙ (makeup_classes)
      if (is_makeup || makeup_id) {
        const mkRes = makeup_id
          ? await db.execute({
              sql: "SELECT * FROM makeup_classes WHERE id = ? AND student_id = ? LIMIT 1",
              args: [String(makeup_id), String(student_id)],
            })
          : await db.execute({
              sql: "SELECT * FROM makeup_classes WHERE student_id = ? AND makeup_date = ? AND status IN ('scheduled', 'completed') LIMIT 1",
              args: [String(student_id), String(date)],
            });
        const matchedMk = mkRes.rows[0];
        if (matchedMk) {
          const mkId = String(matchedMk.id);
          const usedMin =
            Number(matchedMk.makeup_minutes) || Number(matchedMk.absence_minutes) || pMinutes;
          const mkLessonId = matchedMk.lesson_id
            ? String(matchedMk.lesson_id)
            : `ls-mk-${String(student_id).slice(0, 8)}-${date}-${String(start_time).replace(":", "")}`;

          await db.execute({
            sql: `
              INSERT INTO lessons (
                id, student_id, date, start_time, planned_minutes, actual_minutes,
                class_id, teacher_id, kind, status, teacher_notes, homework, rating, created_by
              )
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'makeup', ?, ?, ?, ?, 'admin')
              ON CONFLICT(student_id, date, start_time) DO UPDATE SET
                kind = 'makeup',
                status = excluded.status,
                actual_minutes = excluded.actual_minutes,
                class_id = COALESCE(excluded.class_id, lessons.class_id),
                teacher_id = COALESCE(excluded.teacher_id, lessons.teacher_id),
                teacher_notes = excluded.teacher_notes,
                homework = excluded.homework,
                rating = excluded.rating,
                created_by = 'admin'
            `,
            args: [
              mkLessonId,
              student_id,
              date,
              start_time,
              usedMin,
              status === "attended" ? usedMin : 0,
              class_id || matchedMk.class_id || null,
              teacher_id || matchedMk.makeup_teacher_id || null,
              status,
              cleanNotes,
              cleanHomework,
              starRating,
            ],
          });

          if (status === "attended") {
            await db.execute({
              sql: "UPDATE makeup_classes SET status = 'completed' WHERE id = ?",
              args: [mkId],
            });
            await appendLedger({
              studentId: String(student_id),
              type: "CONSUME",
              minutes: -usedMin,
              refType: "makeup_completed",
              refId: mkId,
              note: `Hoàn thành học bù ngày ${date} lúc ${start_time} (-${formatMinutes(usedMin)})`,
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
              args: [String(student_id), mkId],
            });
          }
          continue;
        }
      }

      // Nhánh 2: Điểm danh buổi học CHÍNH KHÓA (regular)
      // Khớp lesson regular đã tồn tại trong cùng ngày nếu có giao thoa khung giờ (tránh lệch start_time 17:00 vs 18:00 với báo nghỉ)
      const shiftStartMin = timeToMinutes(start_time);
      const shiftEndMin = shiftStartMin + pMinutes;
      const existingRegRes = await db.execute({
        sql: `SELECT id, start_time, planned_minutes FROM lessons
              WHERE student_id = ? AND date = ? AND COALESCE(kind, 'regular') != 'makeup'`,
        args: [student_id, date],
      });
      const overlappingExistingReg = existingRegRes.rows.find((r) => {
        const rStart = timeToMinutes(String(r.start_time || ""));
        const rEnd = rStart + Math.max(15, Number(r.planned_minutes || 60));
        return Math.max(shiftStartMin, rStart) < Math.min(shiftEndMin, rEnd);
      });
      const canonicalStartTime = overlappingExistingReg
        ? String(overlappingExistingReg.start_time)
        : String(start_time);
      const lessonId = overlappingExistingReg
        ? String(overlappingExistingReg.id)
        : `les-${String(student_id).slice(0, 8)}-${date}-${canonicalStartTime.replace(":", "")}`;

      await db.execute({
        sql: `
          INSERT INTO lessons (
            id, student_id, date, start_time, planned_minutes, actual_minutes,
            class_id, teacher_id, kind, status, teacher_notes, homework, rating, created_by
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'regular', ?, ?, ?, ?, 'admin')
          ON CONFLICT(student_id, date, start_time) DO UPDATE SET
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
          student_id,
          date,
          canonicalStartTime,
          pMinutes,
          actualMin,
          class_id || null,
          teacher_id || null,
          status,
          cleanNotes,
          cleanHomework,
          starRating,
        ],
      });

      // Tự động tích lũy giờ bù khi vắng có phép; hoàn tác suất pending + giờ bù nếu sửa sang trạng thái khác
      if (status === "absent_excused") {
        const mkExist = await db.execute({
          sql: `SELECT id FROM makeup_classes WHERE student_id = ? AND absence_date = ? LIMIT 1`,
          args: [student_id, date],
        });
        if (mkExist.rows.length === 0) {
          const stInfoRes = await db.execute({
            sql: "SELECT name, phone FROM students WHERE id = ? LIMIT 1",
            args: [student_id],
          });
          const stName = stInfoRes.rows[0]?.name ? String(stInfoRes.rows[0].name) : "";
          const stPhone = stInfoRes.rows[0]?.phone ? String(stInfoRes.rows[0].phone) : "";
          const absenceEndTime = minutesToTime(
            Math.min(23 * 60 + 59, timeToMinutes(canonicalStartTime) + pMinutes)
          );
          const mkId = `mk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          await db.execute({
            sql: `INSERT INTO makeup_classes (
                    id, student_id, student_name, student_phone, absence_date, absence_reason,
                    absence_start_time, absence_end_time, absence_minutes, status
                  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
            args: [
              mkId,
              student_id,
              stName,
              stPhone,
              date,
              cleanNotes ? `Quản lý ghi nhận: ${cleanNotes}` : "Quản lý điểm danh vắng có phép",
              canonicalStartTime,
              absenceEndTime,
              pMinutes,
            ],
          });
          await appendLedger({
            studentId: student_id,
            type: "REFUND",
            minutes: pMinutes,
            refType: "absence",
            refId: mkId,
            note: `Tích lũy giờ nghỉ ngày ${date} (+${formatMinutes(pMinutes)}) từ điểm danh quản lý`,
            createdBy: "admin_attendance",
          });
        }
      } else {
        const pendingAbsRes = await db.execute({
          sql: `SELECT id FROM makeup_classes WHERE student_id = ? AND absence_date = ? AND status = 'pending'`,
          args: [student_id, date],
        });
        for (const pRow of pendingAbsRes.rows) {
          const pId = String(pRow.id);
          await db.execute({
            sql: "DELETE FROM hour_ledger WHERE student_id = ? AND ref_type IN ('absence', 'makeup_absence') AND ref_id = ?",
            args: [student_id, pId],
          });
          await db.execute({
            sql: "DELETE FROM makeup_classes WHERE id = ?",
            args: [pId],
          });
        }
      }
    }

    return NextResponse.json({
      success: true,
      message: `Đã lưu điểm danh và nhận xét thành công cho ${records.length} học viên!`,
    });
  } catch (error: unknown) {
    log.error("Admin Attendance POST Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Internal Server Error" },
      { status: 500 }
    );
  }
}
