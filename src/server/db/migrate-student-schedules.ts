/**
 * db/migrate-student-schedules.ts — Tự động đồng bộ idempotent các bản ghi học sinh
 * có `study_time_detail` chứa Thứ + Giờ tường minh hợp lệ nhưng `schedule_details_json`
 * hoặc `registered_days` từng bị lệch/rỗng từ phiên bản parser cũ.
 */
import type { Client } from "@libsql/client";
import {
  normalizeDayOfWeek,
  resolveFormScheduleEntries,
  sanitizeStudyTimeDetail,
} from "@/lib/scheduleDetailParser";
import { createLogger } from "@/lib/logger";

const log = createLogger("server/db/migrate-student-schedules");

interface ScheduleRowItem {
  day?: string;
  start_time?: string;
  end_time?: string;
  class_id?: string;
}

export async function healStaleStudentSchedules(db: Client): Promise<void> {
  try {
    const res = await db.execute(`
      SELECT id, registered_days, study_time_detail, schedule_details_json,
             sessions_per_week, hours_per_week
      FROM students
      WHERE COALESCE(sessions_per_week, 0) > 0
        AND study_time_detail IS NOT NULL
        AND TRIM(study_time_detail) != ''
    `);

    for (const row of res.rows) {
      const rawDetail = String(row.study_time_detail || "").trim();
      const lower = rawDetail.toLowerCase();
      if (
        !rawDetail ||
        lower.includes("linh hoạt") ||
        /\b(?:or|hoặc)\b/i.test(rawDetail) ||
        lower.includes("tiếng rưỡi")
      ) {
        continue;
      }

      const fallbackDays = String(row.registered_days || "")
        .split(/[,|;]+/)
        .map((d) => normalizeDayOfWeek(d))
        .filter(Boolean);

      const resolved = resolveFormScheduleEntries({
        sessionTimeStr: rawDetail,
        fallbackDays,
      });

      if (
        !resolved.hasExplicitDays ||
        !resolved.hasExplicitTime ||
        resolved.hasInvalidTime ||
        resolved.entries.length === 0
      ) {
        continue;
      }

      let currentItems: ScheduleRowItem[] = [];
      try {
        const parsed = JSON.parse(String(row.schedule_details_json || "[]"));
        if (Array.isArray(parsed)) currentItems = parsed;
      } catch {
        currentItems = [];
      }

      const currentSig = currentItems
        .map(
          (it) =>
            `${normalizeDayOfWeek(String(it?.day || ""))}:${it?.start_time || ""}-${it?.end_time || ""}`
        )
        .sort()
        .join("|");
      const nextSig = resolved.entries
        .map((e) => `${e.day}:${e.startTime}-${e.endTime}`)
        .sort()
        .join("|");
      const nextRegDays = resolved.effectiveDays.join(", ");
      const cleanedDetail = sanitizeStudyTimeDetail(rawDetail);

      if (
        currentSig === nextSig &&
        String(row.registered_days || "").trim() === nextRegDays &&
        rawDetail === cleanedDetail
      ) {
        continue;
      }

      const existingClassByDayTime = new Map<string, string>();
      const existingClassByDay = new Map<string, string>();
      for (const it of currentItems) {
        const cid = it?.class_id ? String(it.class_id).trim() : "";
        const normDay = normalizeDayOfWeek(String(it?.day || ""));
        if (!cid || !normDay) continue;
        if (it?.start_time) existingClassByDayTime.set(`${normDay}|${it.start_time}`, cid);
        if (!existingClassByDay.has(normDay)) existingClassByDay.set(normDay, cid);
      }

      const nextJson = JSON.stringify(
        resolved.entries.map((entry, idx) => {
          const preservedClassId =
            existingClassByDayTime.get(`${entry.day}|${entry.startTime}`) ||
            existingClassByDay.get(entry.day);
          return {
            id: String(idx + 1),
            day: entry.day,
            start_time: entry.startTime,
            end_time: entry.endTime,
            hours: entry.hours,
            ...(preservedClassId ? { class_id: preservedClassId } : {}),
          };
        })
      );

      await db.execute({
        sql: `UPDATE students
              SET schedule_details_json = ?,
                  registered_days = ?,
                  sessions_per_week = ?,
                  hours_per_week = ?,
                  study_time_detail = ?
              WHERE id = ?`,
        args: [
          nextJson,
          nextRegDays,
          resolved.totalSessions,
          resolved.totalHoursPerWeek,
          cleanedDetail,
          String(row.id),
        ],
      });
    }
  } catch (err) {
    log.error("Đồng bộ chuẩn hóa schedule_details_json thất bại:", { error: err });
  }
}
