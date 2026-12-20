import type { Client } from "@libsql/client";
import { timeToMinutes } from "@/lib/shiftDetection";
import { appendLedger } from "@/lib/wallet";

export function minutesToClampedHm(totalMin: number): string {
  const clamped = Math.min(23 * 60 + 59, Math.max(0, Math.round(totalMin)));
  const hh = String(Math.floor(clamped / 60)).padStart(2, "0");
  const mm = String(clamped % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function normalizeStartTimeHm(raw: unknown, fallback = "18:00"): string {
  const cleaned = String(raw || "")
    .trim()
    .replace(/[hH]/g, ":");
  if (cleaned) {
    const withMins = /^\d{1,2}$/.test(cleaned) ? `${cleaned}:00` : cleaned;
    const match = /^(\d{1,2}):(\d{1,2})$/.exec(withMins);
    if (match) {
      const h = Number(match[1]);
      const m = Number(match[2]);
      if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
        return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
      }
    }
  }
  if (!fallback) return "";
  return normalizeStartTimeHm(fallback, "");
}

export async function findMatchingRegularLesson(params: {
  db: Client;
  studentId: string;
  date: string;
  startTime: string;
  plannedMinutes: number;
}): Promise<{ id: string; start_time: string } | null> {
  const { db, studentId, date, startTime, plannedMinutes } = params;
  const normStart = normalizeStartTimeHm(startTime, "18:00");
  const s1 = timeToMinutes(normStart);
  const e1 = s1 + Math.max(15, plannedMinutes);

  const existingRegRes = await db.execute({
    sql: `SELECT id, start_time, planned_minutes
          FROM lessons
          WHERE student_id = ? AND date = ? AND COALESCE(kind, 'regular') != 'makeup'`,
    args: [studentId, date],
  });

  const exact = existingRegRes.rows.find(
    (r) => normalizeStartTimeHm(r.start_time, "") === normStart
  );
  if (exact) {
    return { id: String(exact.id), start_time: String(exact.start_time) };
  }

  const overlapping = existingRegRes.rows.find((r) => {
    const rStart = timeToMinutes(String(r.start_time || ""));
    const rEnd = rStart + Math.max(15, Number(r.planned_minutes || 60));
    return Math.max(s1, rStart) < Math.min(e1, rEnd);
  });
  if (overlapping) {
    return { id: String(overlapping.id), start_time: String(overlapping.start_time) };
  }

  return null;
}

export async function upsertMakeupLessonAndBacklink(params: {
  db: Client;
  matchedMk: { id: string; lesson_id?: string | null } | null;
  studentId: string;
  date: string;
  startTime: string;
  usedMin: number;
  classId: string | null;
  teacherId: string | null;
  status: string;
  notes: string;
  homework: string;
  rating: number;
  createdBy: "admin" | "teacher" | "ai_assistant";
}): Promise<string> {
  const {
    db,
    matchedMk,
    studentId,
    date,
    startTime,
    usedMin,
    classId,
    teacherId,
    status,
    notes,
    homework,
    rating,
    createdBy,
  } = params;
  const normStart = normalizeStartTimeHm(startTime, "18:00");
  const actualMin = status === "attended" ? usedMin : 0;

  let persistedLessonId = "";
  if (matchedMk?.lesson_id) {
    const existingById = await db.execute({
      sql: "SELECT id FROM lessons WHERE id = ? LIMIT 1",
      args: [String(matchedMk.lesson_id)],
    });
    if (existingById.rows.length > 0) {
      const upd = await db.execute({
        sql: `UPDATE lessons
              SET kind = 'makeup',
                  status = ?,
                  planned_minutes = ?,
                  actual_minutes = ?,
                  class_id = COALESCE(?, class_id),
                  teacher_id = COALESCE(?, teacher_id),
                  teacher_notes = ?,
                  homework = CASE WHEN ? != '' OR ? != 'ai_assistant' THEN ? ELSE homework END,
                  rating = ?,
                  created_by = ?
              WHERE id = ?`,
        args: [
          status,
          usedMin,
          actualMin,
          classId,
          teacherId,
          notes,
          homework,
          createdBy,
          homework,
          rating,
          createdBy,
          String(matchedMk.lesson_id),
        ],
      });
      if (upd.rowsAffected > 0) {
        persistedLessonId = String(matchedMk.lesson_id);
      }
    }
  }

  if (!persistedLessonId) {
    const existingBySlot = await db.execute({
      sql: "SELECT id FROM lessons WHERE student_id = ? AND date = ? AND start_time = ? AND kind = 'makeup' LIMIT 1",
      args: [studentId, date, normStart],
    });
    if (existingBySlot.rows.length > 0) {
      persistedLessonId = String(existingBySlot.rows[0].id);
      await db.execute({
        sql: `UPDATE lessons
              SET kind = 'makeup',
                  status = ?,
                  planned_minutes = ?,
                  actual_minutes = ?,
                  class_id = COALESCE(?, class_id),
                  teacher_id = COALESCE(?, teacher_id),
                  teacher_notes = ?,
                  homework = CASE WHEN ? != '' OR ? != 'ai_assistant' THEN ? ELSE homework END,
                  rating = ?,
                  created_by = ?
              WHERE id = ?`,
        args: [
          status,
          usedMin,
          actualMin,
          classId,
          teacherId,
          notes,
          homework,
          createdBy,
          homework,
          rating,
          createdBy,
          persistedLessonId,
        ],
      });
    } else {
      const generatedId = `ls-mk-${studentId}-${date}-${normStart.replace(/:/g, "")}`;
      await db.execute({
        sql: `INSERT INTO lessons (
                id, student_id, date, start_time, planned_minutes, actual_minutes,
                class_id, teacher_id, kind, status, teacher_notes, homework, rating, created_by
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'makeup', ?, ?, ?, ?, ?)
              ON CONFLICT(student_id, date, start_time, kind) DO UPDATE SET
                kind = 'makeup',
                status = excluded.status,
                planned_minutes = excluded.planned_minutes,
                actual_minutes = excluded.actual_minutes,
                class_id = COALESCE(excluded.class_id, lessons.class_id),
                teacher_id = COALESCE(excluded.teacher_id, lessons.teacher_id),
                teacher_notes = excluded.teacher_notes,
                homework = CASE WHEN excluded.homework != '' OR excluded.created_by != 'ai_assistant' THEN excluded.homework ELSE lessons.homework END,
                rating = excluded.rating,
                created_by = excluded.created_by`,
        args: [
          generatedId,
          studentId,
          date,
          normStart,
          usedMin,
          actualMin,
          classId,
          teacherId,
          status,
          notes,
          homework,
          rating,
          createdBy,
        ],
      });
      const reQuery = await db.execute({
        sql: "SELECT id FROM lessons WHERE student_id = ? AND date = ? AND start_time = ? AND kind = 'makeup' LIMIT 1",
        args: [studentId, date, normStart],
      });
      persistedLessonId = reQuery.rows[0]?.id ? String(reQuery.rows[0].id) : generatedId;
    }
  }

  if (matchedMk && String(matchedMk.lesson_id || "") !== persistedLessonId) {
    await db.execute({
      sql: "UPDATE makeup_classes SET lesson_id = ? WHERE id = ?",
      args: [persistedLessonId, matchedMk.id],
    });
  }

  return persistedLessonId;
}

export async function syncAbsenceMakeupForShift(params: {
  db: Client;
  studentId: string;
  studentName: string;
  studentPhone: string;
  date: string;
  startTime: string;
  endTime?: string | null;
  plannedMinutes: number;
  status: string;
  absenceReason: string;
  refundNote: string;
  createdBy: string;
}): Promise<void> {
  const {
    db,
    studentId,
    studentName,
    studentPhone,
    date,
    startTime,
    endTime,
    plannedMinutes,
    status,
    absenceReason,
    refundNote,
    createdBy,
  } = params;

  const normStart = normalizeStartTimeHm(startTime, "18:00");
  const s1 = timeToMinutes(normStart);
  const e1 = endTime
    ? Math.max(s1 + 15, timeToMinutes(endTime))
    : s1 + Math.max(15, plannedMinutes);
  const resolvedEnd = endTime ? normalizeStartTimeHm(endTime, "") : minutesToClampedHm(e1);

  const absRes = await db.execute({
    sql: `SELECT id, status, absence_start_time, absence_end_time, absence_minutes
          FROM makeup_classes
          WHERE student_id = ? AND absence_date = ?`,
    args: [studentId, date],
  });

  const timeMatched: typeof absRes.rows = [];
  const legacyNull: typeof absRes.rows = [];
  for (const row of absRes.rows) {
    const rawStart = row.absence_start_time ? String(row.absence_start_time).trim() : "";
    if (!rawStart) {
      legacyNull.push(row);
      continue;
    }
    const rStartNorm = normalizeStartTimeHm(rawStart, "");
    const rStart = timeToMinutes(rawStart);
    const rawEnd = row.absence_end_time ? String(row.absence_end_time).trim() : "";
    const rEnd = rawEnd
      ? Math.max(rStart + 15, timeToMinutes(rawEnd))
      : rStart + Math.max(15, Number(row.absence_minutes || 60));

    if ((rStartNorm && rStartNorm === normStart) || Math.max(s1, rStart) < Math.min(e1, rEnd)) {
      timeMatched.push(row);
    }
  }

  const scopedMatches = timeMatched.length > 0 ? timeMatched : legacyNull;

  if (status === "absent_excused") {
    if (scopedMatches.length === 0) {
      const mkId = `mk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      await db.execute({
        sql: `INSERT INTO makeup_classes (
                id, student_id, student_name, student_phone, absence_date, absence_reason,
                absence_start_time, absence_end_time, absence_minutes, status
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
        args: [
          mkId,
          studentId,
          studentName,
          studentPhone,
          date,
          absenceReason,
          normStart,
          resolvedEnd || null,
          plannedMinutes,
        ],
      });
      await appendLedger({
        studentId,
        type: "REFUND",
        minutes: plannedMinutes,
        refType: "absence",
        refId: mkId,
        note: refundNote,
        createdBy,
      });
    }
  } else {
    for (const row of scopedMatches) {
      if (String(row.status) !== "pending") continue;
      const pId = String(row.id);
      await db.execute({
        sql: "DELETE FROM hour_ledger WHERE student_id = ? AND ref_type IN ('absence', 'makeup_absence') AND ref_id = ?",
        args: [studentId, pId],
      });
      await db.execute({
        sql: "DELETE FROM makeup_classes WHERE id = ?",
        args: [pId],
      });
    }
  }
}

export async function cleanupMakeupLessonOnReset(
  db: Client,
  mk: {
    id: string;
    student_id?: unknown;
    makeup_date?: unknown;
    makeup_start_time?: unknown;
    lesson_id?: unknown;
  }
): Promise<void> {
  const makeupId = String(mk.id);
  const lessonId = mk.lesson_id ? String(mk.lesson_id).trim() : "";
  let deleted = 0;

  if (lessonId) {
    const res = await db.execute({
      sql: "DELETE FROM lessons WHERE id = ? AND kind = 'makeup'",
      args: [lessonId],
    });
    deleted = res.rowsAffected || 0;
  }

  const studentId = mk.student_id ? String(mk.student_id).trim() : "";
  const makeupDate = mk.makeup_date ? String(mk.makeup_date).trim() : "";
  if (deleted === 0 && studentId && makeupDate) {
    const normStart = mk.makeup_start_time
      ? normalizeStartTimeHm(mk.makeup_start_time, "") || String(mk.makeup_start_time).trim()
      : "";
    if (normStart) {
      const byTimeRes = await db.execute({
        sql: `DELETE FROM lessons
              WHERE student_id = ?
                AND date = ?
                AND start_time = ?
                AND kind = 'makeup'
                AND status IN ('scheduled', 'absent_unexcused')
                AND id NOT IN (
                  SELECT lesson_id FROM makeup_classes
                  WHERE student_id = ? AND id != ? AND lesson_id IS NOT NULL AND TRIM(lesson_id) != ''
                )`,
        args: [studentId, makeupDate, normStart, studentId, makeupId],
      });
      deleted = byTimeRes.rowsAffected || 0;
    }

    if (deleted === 0 && lessonId) {
      await db.execute({
        sql: `DELETE FROM lessons
              WHERE student_id = ?
                AND date = ?
                AND kind = 'makeup'
                AND status IN ('scheduled', 'absent_unexcused')
                AND id NOT IN (
                  SELECT lesson_id FROM makeup_classes
                  WHERE student_id = ? AND id != ? AND lesson_id IS NOT NULL AND TRIM(lesson_id) != ''
                )
                AND NOT EXISTS (
                  SELECT 1 FROM makeup_classes sib
                  WHERE sib.student_id = lessons.student_id
                    AND sib.id != ?
                    AND sib.status = 'scheduled'
                    AND sib.makeup_date = lessons.date
                    AND sib.makeup_start_time = lessons.start_time
                )`,
        args: [studentId, makeupDate, studentId, makeupId, makeupId],
      });
    }
  }
}
