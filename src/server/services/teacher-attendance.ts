import type { Client } from "@libsql/client";
import { NextResponse } from "next/server";
import { doesScheduleDayMatch, resolveFormScheduleEntries } from "@/lib/scheduleDetailParser";
import { timeToMinutes } from "@/lib/shiftDetection";
import { formatMinutes, getDayNameVi } from "@/lib/tuition";
import { appendLedger } from "@/lib/wallet";
import { getSchoolSettings } from "@/server/settings/schoolSettings";
import type { DbRow } from "@/lib/types";

function minutesToClampedHm(totalMin: number): string {
  const clamped = Math.min(23 * 60 + 59, Math.max(0, Math.round(totalMin)));
  const hh = String(Math.floor(clamped / 60)).padStart(2, "0");
  const mm = String(clamped % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function resolveStudentShiftSlotOnDay(
  st: {
    schedule_details_json?: unknown;
    study_time_detail?: unknown;
    registered_days?: unknown;
    sessions_per_week?: unknown;
    hours_per_week?: unknown;
  },
  day: string,
  fallbackShiftStart?: string,
  defaultSessionMinutes = 90
): { time_label: string; start_time?: string; end_time?: string; planned_minutes: number } {
  const sessions = Number(st.sessions_per_week || 0);
  const hours = Number(st.hours_per_week || 0);
  const perSessionHours = sessions > 0 && hours > 0 ? hours / sessions : defaultSessionMinutes / 60;
  const regDays = String(st.registered_days || "")
    .split(",")
    .map((d) => d.trim())
    .filter(Boolean);

  let jsonEntries: Array<{ day?: string; start_time?: string; end_time?: string }> = [];
  if (st.schedule_details_json) {
    try {
      const parsed = JSON.parse(String(st.schedule_details_json));
      if (Array.isArray(parsed)) jsonEntries = parsed;
    } catch {
      // Bỏ qua JSON lỗi, fallback xuống parser study_time_detail
    }
  }

  const matchedJson = jsonEntries.filter(
    (it) => it?.day && doesScheduleDayMatch(String(it.day), day) && it.start_time
  );
  if (matchedJson.length > 0) {
    const first = matchedJson[0];
    const startStr = String(first.start_time);
    const endStr = first.end_time ? String(first.end_time) : undefined;
    const totalMin = matchedJson.reduce((sum, it) => {
      const sM = timeToMinutes(String(it.start_time || "00:00"));
      const eM = it.end_time ? timeToMinutes(String(it.end_time)) : sM + defaultSessionMinutes;
      return sum + (eM > sM ? eM - sM : defaultSessionMinutes);
    }, 0);
    return {
      time_label: matchedJson
        .map((it) => `${it.start_time}${it.end_time ? " - " + it.end_time : ""}`)
        .join(", "),
      start_time: startStr,
      end_time:
        endStr || minutesToClampedHm(timeToMinutes(startStr) + (totalMin || defaultSessionMinutes)),
      planned_minutes: totalMin > 0 ? totalMin : defaultSessionMinutes,
    };
  }

  const parsedEntries = resolveFormScheduleEntries({
    sessionTimeStr: String(st.study_time_detail || ""),
    fallbackDays: regDays.length > 0 ? regDays : [day],
    fallbackSessionHours: perSessionHours > 0 ? perSessionHours : 1.5,
  }).entries.filter((it) => doesScheduleDayMatch(it.day, day));

  if (parsedEntries.length > 0) {
    const first = parsedEntries[0];
    const totalMin = parsedEntries.reduce(
      (sum, it) =>
        sum + (it.endMin > it.startMin ? it.endMin - it.startMin : defaultSessionMinutes),
      0
    );
    return {
      time_label: parsedEntries.map((it) => `${it.startTime} - ${it.endTime}`).join(", "),
      start_time: first.startTime,
      end_time: first.endTime,
      planned_minutes: totalMin > 0 ? totalMin : defaultSessionMinutes,
    };
  }

  return {
    time_label: String(st.study_time_detail || "").trim() || "Theo ca mở",
    start_time: fallbackShiftStart,
    end_time: fallbackShiftStart
      ? minutesToClampedHm(timeToMinutes(fallbackShiftStart) + defaultSessionMinutes)
      : undefined,
    planned_minutes: defaultSessionMinutes,
  };
}

export async function saveTeacherAttendance(params: {
  db: Client;
  teacherId: string;
  teacherSchoolId: string;
  date: string;
  records: DbRow[];
}) {
  const { db, teacherId, teacherSchoolId, date, records } = params;
  const schoolCfg = await getSchoolSettings(teacherSchoolId);
  const defaultMin = Number(schoolCfg.default_minutes_per_session || 90);
  const dayName = getDayNameVi(date);

  const schoolStudentsRes = await db.execute({
    sql: `SELECT id, name, phone, schedule_details_json, study_time_detail,
                 registered_days, sessions_per_week, hours_per_week
          FROM students WHERE school_id = ?`,
    args: [teacherSchoolId],
  });
  const validStudentsMap = new Map<string, DbRow>();
  for (const r of schoolStudentsRes.rows) {
    validStudentsMap.set(String(r.id), r as DbRow);
  }

  let savedCount = 0;
  for (const rec of records) {
    const {
      student_id: recStudentId,
      class_id,
      start_time,
      planned_minutes,
      status,
      teacher_notes,
      homework,
      rating,
      is_makeup,
      makeup_id,
    } = rec;
    if (!recStudentId || !start_time || !status) continue;
    const stRow = validStudentsMap.get(String(recStudentId));
    if (!stRow) continue;
    if (!["attended", "absent_excused", "absent_unexcused"].includes(String(status))) continue;

    const slotOnDay = resolveStudentShiftSlotOnDay(stRow, dayName, String(start_time), defaultMin);
    const rawMinutes = Number(planned_minutes) || slotOnDay.planned_minutes || defaultMin;
    const pMinutes = Math.min(360, Math.max(15, rawMinutes));
    const actualMin = status === "attended" ? pMinutes : 0;
    const starRating = Math.min(5, Math.max(1, Number(rating) || 5));
    const cleanNotes = teacher_notes ? String(teacher_notes).trim() : "";
    const cleanHw = homework ? String(homework).trim() : "";

    if (is_makeup || makeup_id) {
      const mkRes = makeup_id
        ? await db.execute({
            sql: `SELECT id, lesson_id, makeup_minutes, absence_minutes, makeup_start_time, status
                  FROM makeup_classes WHERE id = ? AND student_id = ? LIMIT 1`,
            args: [String(makeup_id), String(recStudentId)],
          })
        : await db.execute({
            sql: `SELECT id, lesson_id, makeup_minutes, absence_minutes, makeup_start_time, status
                  FROM makeup_classes WHERE student_id = ? AND makeup_date = ? AND status IN ('scheduled', 'completed') LIMIT 1`,
            args: [String(recStudentId), date],
          });
      const mk = mkRes.rows[0];
      const usedMin = mk
        ? Number(mk.makeup_minutes) || Number(mk.absence_minutes) || pMinutes
        : pMinutes;
      const mkStartTime = String(mk?.makeup_start_time || start_time);
      const mkActualMin = status === "attended" ? usedMin : 0;

      if (mk?.lesson_id) {
        await db.execute({
          sql: `UPDATE lessons
                SET status = ?, actual_minutes = ?, teacher_id = ?, teacher_notes = ?, homework = ?, rating = ?
                WHERE id = ?`,
          args: [
            String(status),
            mkActualMin,
            teacherId,
            cleanNotes,
            cleanHw,
            starRating,
            String(mk.lesson_id),
          ],
        });
      } else {
        const mkLessonId = `les-mk-${String(recStudentId).slice(0, 8)}-${date}-${mkStartTime.replace(":", "")}`;
        await db.execute({
          sql: `INSERT INTO lessons (
                  id, student_id, date, start_time, planned_minutes, actual_minutes,
                  class_id, teacher_id, kind, status, teacher_notes, homework, rating, created_by
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'makeup', ?, ?, ?, ?, 'teacher')
                ON CONFLICT(student_id, date, start_time) DO UPDATE SET
                  status = excluded.status, actual_minutes = excluded.actual_minutes,
                  teacher_id = excluded.teacher_id, teacher_notes = excluded.teacher_notes,
                  homework = excluded.homework, rating = excluded.rating`,
          args: [
            mkLessonId,
            String(recStudentId),
            date,
            mkStartTime,
            usedMin,
            mkActualMin,
            class_id ? String(class_id) : null,
            teacherId,
            String(status),
            cleanNotes,
            cleanHw,
            starRating,
          ],
        });
      }
      savedCount++;

      if (mk && status === "attended" && String(mk.status) === "scheduled") {
        await db.execute({
          sql: `UPDATE makeup_classes SET status = 'completed' WHERE id = ?`,
          args: [mk.id],
        });
        await appendLedger({
          studentId: String(recStudentId),
          type: "CONSUME",
          minutes: -usedMin,
          refType: "makeup_completed",
          refId: String(mk.id),
          note: `Hoàn thành học bù ngày ${date} lúc ${mkStartTime} (-${formatMinutes(usedMin)})`,
          createdBy: "teacher_attendance",
        });
      } else if (mk && status !== "attended" && String(mk.status) === "completed") {
        await db.execute({
          sql: `UPDATE makeup_classes SET status = 'scheduled' WHERE id = ?`,
          args: [mk.id],
        });
        await db.execute({
          sql: `DELETE FROM hour_ledger WHERE student_id = ? AND ref_type = 'makeup_completed' AND ref_id = ?`,
          args: [String(recStudentId), String(mk.id)],
        });
      }
      continue;
    }

    // Regular lesson: kiểm tra bản ghi regular có sẵn trong ngày (tránh ghi đè lệch giờ 17:00 vs 18:00)
    const effectiveStart = String(slotOnDay.start_time || start_time);
    const effectiveEnd =
      slotOnDay.end_time || minutesToClampedHm(timeToMinutes(effectiveStart) + pMinutes);
    const existingRegRes = await db.execute({
      sql: `SELECT id, start_time FROM lessons
            WHERE student_id = ? AND date = ? AND COALESCE(kind, 'regular') = 'regular'
            ORDER BY CASE WHEN start_time = ? THEN 0 WHEN start_time = ? THEN 1 ELSE 2 END
            LIMIT 1`,
      args: [String(recStudentId), date, String(start_time), effectiveStart],
    });

    if (existingRegRes.rows.length > 0) {
      await db.execute({
        sql: `UPDATE lessons
              SET status = ?, planned_minutes = ?, actual_minutes = ?,
                  class_id = COALESCE(?, class_id), teacher_id = ?,
                  teacher_notes = ?, homework = ?, rating = ?
              WHERE id = ?`,
        args: [
          String(status),
          pMinutes,
          actualMin,
          class_id ? String(class_id) : null,
          teacherId,
          cleanNotes,
          cleanHw,
          starRating,
          String(existingRegRes.rows[0].id),
        ],
      });
    } else {
      const lessonId = `les-${String(recStudentId).slice(0, 8)}-${date}-${effectiveStart.replace(":", "")}`;
      await db.execute({
        sql: `INSERT INTO lessons (
                id, student_id, date, start_time, planned_minutes, actual_minutes,
                class_id, teacher_id, kind, status, teacher_notes, homework, rating, created_by
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'regular', ?, ?, ?, ?, 'teacher')
              ON CONFLICT(student_id, date, start_time) DO UPDATE SET
                status = excluded.status,
                actual_minutes = excluded.actual_minutes,
                class_id = COALESCE(excluded.class_id, lessons.class_id),
                teacher_id = excluded.teacher_id,
                teacher_notes = excluded.teacher_notes,
                homework = excluded.homework,
                rating = excluded.rating`,
        args: [
          lessonId,
          String(recStudentId),
          date,
          effectiveStart,
          pMinutes,
          actualMin,
          class_id ? String(class_id) : null,
          teacherId,
          String(status),
          cleanNotes,
          cleanHw,
          starRating,
        ],
      });
    }
    savedCount++;

    if (status === "absent_excused") {
      const mkExist = await db.execute({
        sql: `SELECT id FROM makeup_classes WHERE student_id = ? AND absence_date = ? LIMIT 1`,
        args: [String(recStudentId), date],
      });
      if (mkExist.rows.length === 0) {
        const mkId = `mk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        await db.execute({
          sql: `INSERT INTO makeup_classes (
                  id, student_id, student_name, student_phone, absence_date, absence_reason,
                  absence_start_time, absence_end_time, absence_minutes, status
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
          args: [
            mkId,
            String(recStudentId),
            String(stRow.name || ""),
            String(stRow.phone || ""),
            date,
            cleanNotes ? `Thầy cô ghi nhận: ${cleanNotes}` : "Điểm danh vắng có phép",
            effectiveStart,
            effectiveEnd,
            pMinutes,
          ],
        });
        await appendLedger({
          studentId: String(recStudentId),
          type: "REFUND",
          minutes: pMinutes,
          refType: "absence",
          refId: mkId,
          note: `Tích lũy giờ nghỉ ngày ${date} (+${formatMinutes(pMinutes)}) từ điểm danh giáo viên`,
          createdBy: "teacher_attendance",
        });
      }
    } else {
      const pendingMks = await db.execute({
        sql: `SELECT id FROM makeup_classes WHERE student_id = ? AND absence_date = ? AND status = 'pending'`,
        args: [String(recStudentId), date],
      });
      for (const pm of pendingMks.rows) {
        await db.execute({
          sql: `DELETE FROM hour_ledger WHERE student_id = ? AND ref_type = 'absence' AND ref_id = ?`,
          args: [String(recStudentId), String(pm.id)],
        });
        await db.execute({
          sql: `DELETE FROM makeup_classes WHERE id = ?`,
          args: [pm.id],
        });
      }
    }
  }

  return NextResponse.json({
    success: true,
    message: `Đã lưu điểm danh và nhận xét thành công cho ${savedCount} học viên!`,
  });
}
