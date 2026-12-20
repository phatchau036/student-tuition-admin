import type { Client } from "@libsql/client";
import { NextResponse } from "next/server";
import { doesScheduleDayMatch, resolveFormScheduleEntries } from "@/lib/scheduleDetailParser";
import { timeToMinutes } from "@/lib/shiftDetection";
import { formatMinutes, getDayNameVi } from "@/lib/tuition";
import { appendLedger } from "@/lib/wallet";
import { getSchoolSettings } from "@/server/settings/schoolSettings";
import {
  findMatchingRegularLesson,
  minutesToClampedHm,
  normalizeStartTimeHm,
  syncAbsenceMakeupForShift,
  upsertMakeupLessonAndBacklink,
} from "@/server/services/attendance-helpers";
import type { DbRow } from "@/lib/types";

export {
  findMatchingRegularLesson,
  minutesToClampedHm,
  normalizeStartTimeHm,
  syncAbsenceMakeupForShift,
  upsertMakeupLessonAndBacklink,
};

export function resolveStudentShiftSlotOnDay(
  st: {
    class_id?: unknown;
    schedule_details_json?: unknown;
    study_time_detail?: unknown;
    registered_days?: unknown;
    sessions_per_week?: unknown;
    hours_per_week?: unknown;
  },
  day: string,
  fallbackShiftStart?: string,
  defaultSessionMinutes = 90,
  fallbackShiftEnd?: string,
  targetClassId?: string
): { time_label: string; start_time?: string; end_time?: string; planned_minutes: number } {
  const sessions = Number(st.sessions_per_week || 0);
  const hours = Number(st.hours_per_week || 0);
  const perSessionHours = sessions > 0 && hours > 0 ? hours / sessions : defaultSessionMinutes / 60;
  const regDays = String(st.registered_days || "")
    .split(",")
    .map((d) => d.trim())
    .filter(Boolean);

  const hasFallbackStart = Boolean(fallbackShiftStart && String(fallbackShiftStart).trim());
  const fbStartNorm = hasFallbackStart ? normalizeStartTimeHm(fallbackShiftStart, "") : "";
  const fbMin = hasFallbackStart ? timeToMinutes(fbStartNorm || String(fallbackShiftStart)) : 0;
  const fbEndMin = fallbackShiftEnd
    ? Math.max(fbMin + 15, timeToMinutes(fallbackShiftEnd))
    : fbMin + defaultSessionMinutes;

  let jsonEntries: Array<{
    day?: string;
    start_time?: string;
    end_time?: string;
    class_id?: string;
  }> = [];
  if (st.schedule_details_json) {
    try {
      const parsed = JSON.parse(String(st.schedule_details_json));
      if (Array.isArray(parsed)) jsonEntries = parsed;
    } catch {
      // Bỏ qua JSON lỗi, fallback xuống parser study_time_detail
    }
  }

  const cleanTargetClassId = targetClassId ? String(targetClassId).trim() : "";
  const baseClassId = st.class_id ? String(st.class_id).trim() : "";
  const matchedJson = jsonEntries.filter((it) => {
    if (!it?.day || !doesScheduleDayMatch(String(it.day), day) || !it.start_time) return false;
    if (!cleanTargetClassId) return true;
    const effCid = String(it.class_id || "").trim() || baseClassId;
    return effCid === cleanTargetClassId;
  });
  if (matchedJson.length > 0) {
    const picked = hasFallbackStart
      ? matchedJson.find(
          (it) => fbStartNorm && normalizeStartTimeHm(it.start_time, "") === fbStartNorm
        ) ||
        matchedJson.find((it) => {
          const sM = timeToMinutes(String(it.start_time || "00:00"));
          const eM = it.end_time ? timeToMinutes(String(it.end_time)) : sM + defaultSessionMinutes;
          return sM < fbEndMin && fbMin < eM;
        })
      : matchedJson[0];

    if (picked) {
      const startStr = normalizeStartTimeHm(picked.start_time, String(picked.start_time));
      const sM = timeToMinutes(startStr);
      const endStr = picked.end_time ? normalizeStartTimeHm(picked.end_time, "") : undefined;
      const eM = endStr ? timeToMinutes(endStr) : sM + defaultSessionMinutes;
      const dur = eM > sM ? eM - sM : defaultSessionMinutes;
      return {
        time_label: `${startStr}${endStr ? " - " + endStr : ""}`,
        start_time: startStr,
        end_time: endStr || minutesToClampedHm(sM + dur),
        planned_minutes: dur,
      };
    }

    return {
      time_label: String(st.study_time_detail || "").trim() || "Theo ca mở",
      start_time: fbStartNorm || String(fallbackShiftStart),
      end_time: minutesToClampedHm(fbEndMin),
      planned_minutes: Math.max(15, fbEndMin - fbMin),
    };
  }

  const parsedEntries = resolveFormScheduleEntries({
    sessionTimeStr: String(st.study_time_detail || ""),
    fallbackDays: regDays.length > 0 ? regDays : [day],
    fallbackSessionHours: perSessionHours > 0 ? perSessionHours : 1.5,
  }).entries.filter((it) => doesScheduleDayMatch(it.day, day));

  if (parsedEntries.length > 0) {
    const picked = hasFallbackStart
      ? parsedEntries.find(
          (it) => fbStartNorm && normalizeStartTimeHm(it.startTime, "") === fbStartNorm
        ) || parsedEntries.find((it) => it.startMin < fbEndMin && fbMin < it.endMin)
      : parsedEntries[0];

    if (picked) {
      const dur =
        picked.endMin > picked.startMin ? picked.endMin - picked.startMin : defaultSessionMinutes;
      return {
        time_label: `${picked.startTime} - ${picked.endTime}`,
        start_time: picked.startTime,
        end_time: picked.endTime,
        planned_minutes: dur,
      };
    }

    return {
      time_label: String(st.study_time_detail || "").trim() || "Theo ca mở",
      start_time: fbStartNorm || String(fallbackShiftStart),
      end_time: minutesToClampedHm(fbEndMin),
      planned_minutes: Math.max(15, fbEndMin - fbMin),
    };
  }

  return {
    time_label: String(st.study_time_detail || "").trim() || "Theo ca mở",
    start_time: hasFallbackStart ? fbStartNorm || String(fallbackShiftStart) : undefined,
    end_time: hasFallbackStart ? minutesToClampedHm(fbEndMin) : undefined,
    planned_minutes: hasFallbackStart ? Math.max(15, fbEndMin - fbMin) : defaultSessionMinutes,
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
          FROM students
          WHERE COALESCE(NULLIF(school_id, ''), 'school-default') = ?`,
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

    const normInputStart = normalizeStartTimeHm(start_time, "");
    if (!normInputStart) continue;

    const slotOnDay = resolveStudentShiftSlotOnDay(stRow, dayName, normInputStart, defaultMin);
    const rawMinutes = Number(planned_minutes) || slotOnDay.planned_minutes || defaultMin;
    const pMinutes = Math.min(360, Math.max(15, rawMinutes));
    const actualMin = status === "attended" ? pMinutes : 0;
    const starRating = Math.min(5, Math.max(1, Number(rating) || 5));
    const cleanNotes = teacher_notes ? String(teacher_notes).trim() : "";
    const cleanHw = homework ? String(homework).trim() : "";

    if (is_makeup || makeup_id) {
      const mkRes = makeup_id
        ? await db.execute({
            sql: `SELECT id, lesson_id, makeup_minutes, absence_minutes, makeup_start_time, class_id, makeup_teacher_id, status
                  FROM makeup_classes WHERE id = ? AND student_id = ? LIMIT 1`,
            args: [String(makeup_id), String(recStudentId)],
          })
        : await db.execute({
            sql: `SELECT id, lesson_id, makeup_minutes, absence_minutes, makeup_start_time, class_id, makeup_teacher_id, status
                  FROM makeup_classes
                  WHERE student_id = ? AND makeup_date = ? AND status IN ('scheduled', 'completed')
                  ORDER BY CASE WHEN makeup_start_time = ? THEN 0 ELSE 1 END, created_at ASC
                  LIMIT 1`,
            args: [String(recStudentId), date, normInputStart],
          });
      const mk = mkRes.rows[0];
      const usedMin = mk
        ? Number(mk.makeup_minutes) || Number(mk.absence_minutes) || pMinutes
        : pMinutes;
      const mkStartTime = normalizeStartTimeHm(
        mk?.makeup_start_time || normInputStart,
        normInputStart
      );

      await upsertMakeupLessonAndBacklink({
        db,
        matchedMk: mk
          ? { id: String(mk.id), lesson_id: mk.lesson_id ? String(mk.lesson_id) : null }
          : null,
        studentId: String(recStudentId),
        date,
        startTime: mkStartTime,
        usedMin,
        classId: class_id ? String(class_id) : mk?.class_id ? String(mk.class_id) : null,
        teacherId,
        status: String(status),
        notes: cleanNotes,
        homework: cleanHw,
        rating: starRating,
        createdBy: "teacher",
      });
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
          sql: `DELETE FROM hour_ledger WHERE student_id = ? AND ref_type IN ('makeup_completed', 'makeup') AND ref_id = ?`,
          args: [String(recStudentId), String(mk.id)],
        });
      }
      continue;
    }

    // Regular lesson: chỉ khớp chính xác start_time hoặc giao thoa khung giờ trong cùng ngày
    const effectiveStart = normalizeStartTimeHm(
      slotOnDay.start_time || normInputStart,
      normInputStart
    );
    const effectiveEnd =
      slotOnDay.end_time || minutesToClampedHm(timeToMinutes(effectiveStart) + pMinutes);
    const matchedReg = await findMatchingRegularLesson({
      db,
      studentId: String(recStudentId),
      date,
      startTime: effectiveStart,
      plannedMinutes: pMinutes,
    });
    const canonicalStartTime = matchedReg
      ? normalizeStartTimeHm(matchedReg.start_time, effectiveStart)
      : effectiveStart;

    if (matchedReg) {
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
          matchedReg.id,
        ],
      });
    } else {
      const lessonId = `les-${String(recStudentId)}-${date}-${canonicalStartTime.replace(/:/g, "")}`;
      await db.execute({
        sql: `INSERT INTO lessons (
                id, student_id, date, start_time, planned_minutes, actual_minutes,
                class_id, teacher_id, kind, status, teacher_notes, homework, rating, created_by
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'regular', ?, ?, ?, ?, 'teacher')
              ON CONFLICT(student_id, date, start_time, kind) DO UPDATE SET
                status = excluded.status,
                planned_minutes = excluded.planned_minutes,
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
          canonicalStartTime,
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

    await syncAbsenceMakeupForShift({
      db,
      studentId: String(recStudentId),
      studentName: String(stRow.name || ""),
      studentPhone: String(stRow.phone || ""),
      date,
      startTime: canonicalStartTime,
      endTime: effectiveEnd,
      plannedMinutes: pMinutes,
      status: String(status),
      absenceReason: cleanNotes ? `Thầy cô ghi nhận: ${cleanNotes}` : "Điểm danh vắng có phép",
      refundNote: `Tích lũy giờ nghỉ ngày ${date} (+${formatMinutes(pMinutes)}) từ điểm danh giáo viên`,
      createdBy: "teacher_attendance",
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
}
