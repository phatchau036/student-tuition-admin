import type { Client } from "@libsql/client";
import { getDayNameVi, timeToMinutes } from "@/lib/tuition";
import { isTimeOverlap } from "@/lib/shiftDetection";
import { doesScheduleDayMatch, parseExplicitTimeRangeMinutes } from "@/lib/scheduleDetailParser";
import {
  computePeakConcurrentOccupancy,
  getStudentShiftIntervalsOnDay,
} from "@/lib/studentShiftMatcher";
import { getSchoolSettings } from "@/server/settings/schoolSettings";
import { createLogger } from "@/lib/logger";
import type { DbRow } from "@/lib/types";

const log = createLogger("api/makeups/capacity");

/**
 * Kiểm tra sĩ số tối đa theo `time_slots` (nhánh fallback khi chưa chọn lớp học cụ thể),
 * cô lập tuyệt đối theo `targetSchoolId`, dùng đối chiếu khoảng phút chính xác.
 */
export async function checkFallbackSlotCapacity(params: {
  db: Client;
  targetSlotId: string;
  targetSchoolId: string;
  makeupDate: string;
  excludeMakeupId: string;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const { db, targetSlotId, targetSchoolId, makeupDate, excludeMakeupId } = params;
  const isDefaultSchool = !targetSchoolId || targetSchoolId === "school-default";
  const [schoolCfg, capModeRes] = await Promise.all([
    getSchoolSettings(targetSchoolId),
    db.execute({
      sql: "SELECT key, value FROM settings WHERE key IN (?, 'capacity_mode')",
      args: [isDefaultSchool ? "capacity_mode" : `school:${targetSchoolId}:capacity_mode`],
    }),
  ]);
  const capModeMap = new Map(capModeRes.rows.map((r) => [String(r.key), String(r.value || "")]));
  const defaultMaxCapacity = schoolCfg.max_students_per_slot || 10;
  const capacityMode =
    (!isDefaultSchool ? capModeMap.get(`school:${targetSchoolId}:capacity_mode`) : undefined) ||
    capModeMap.get("capacity_mode") ||
    "by_slot";
  const dayName = getDayNameVi(makeupDate);

  let maxCapacity = defaultMaxCapacity;

  const slotCheck = await db.execute({
    sql: "SELECT * FROM time_slots WHERE id = ? AND (school_id = ? OR (? = 'school-default' AND (school_id IS NULL OR school_id = '' OR school_id = 'school-default')))",
    args: [targetSlotId, targetSchoolId, targetSchoolId],
  });
  const slotStartTime =
    slotCheck.rows.length > 0 ? String(slotCheck.rows[0].start_time || "17:00") : "17:00";
  const slotEndTime =
    slotCheck.rows.length > 0 ? String(slotCheck.rows[0].end_time || "20:00") : "20:00";

  const classesAllRes = await db.execute({
    sql: "SELECT * FROM classes WHERE school_id = ? AND (status = 'active' OR status IS NULL OR status = '')",
    args: [targetSchoolId],
  });
  const classesInSlot = classesAllRes.rows.filter((cRow) => {
    let schedList: DbRow[] = [];
    try {
      if (cRow.schedule_json) schedList = JSON.parse(String(cRow.schedule_json));
    } catch (err) {
      log.debug("Bỏ qua JSON schedule lỗi trong checkFallbackSlotCapacity", { error: err });
    }
    const dayMatch = schedList.some(
      (sc) =>
        !sc.day || sc.day === "Tất cả các ngày" || doesScheduleDayMatch(String(sc.day), dayName)
    );
    if (!dayMatch && schedList.length > 0) return false;
    if (schedList.length === 0) return true;
    return schedList.some((sc) => {
      if (sc.day && sc.day !== "Tất cả các ngày" && !doesScheduleDayMatch(String(sc.day), dayName))
        return false;
      return isTimeOverlap(
        sc.start_time || "17:00",
        sc.end_time || "20:00",
        slotStartTime,
        slotEndTime
      );
    });
  });
  const totalClassCap = classesInSlot.reduce(
    (sum, cRow) => sum + Number(cRow.max_students || defaultMaxCapacity),
    0
  );

  if (capacityMode === "by_teacher") {
    const teachersRes = await db.execute({
      sql: "SELECT * FROM teachers WHERE is_active = 1 AND school_id = ?",
      args: [targetSchoolId],
    });
    let teacherCapTotal = 0;
    const countedTids = new Set<string>();

    for (const cRow of classesInSlot) {
      let assignList: DbRow[] = [];
      try {
        if (cRow.teacher_assignments_json)
          assignList = JSON.parse(String(cRow.teacher_assignments_json));
      } catch (err) {
        log.debug("Bỏ qua JSON teacher_assignments lỗi", { error: err });
      }
      for (const a of assignList) {
        if (!a.day || a.day === "Tất cả các ngày" || doesScheduleDayMatch(String(a.day), dayName)) {
          if (a.teacher_id && !countedTids.has(String(a.teacher_id))) {
            countedTids.add(String(a.teacher_id));
            const tc = teachersRes.rows.find((t) => String(t.id) === String(a.teacher_id));
            teacherCapTotal += Number(tc?.max_students || defaultMaxCapacity);
          }
        }
      }
    }

    for (const tc of teachersRes.rows) {
      const tid = String(tc.id);
      if (countedTids.has(tid)) continue;
      let assignedSlots: string[] = [];
      let shifts: DbRow[] = [];
      try {
        if (tc.assigned_slot_ids) {
          const parsed = JSON.parse(String(tc.assigned_slot_ids));
          if (Array.isArray(parsed)) assignedSlots = parsed;
        }
        if (tc.working_shifts_json) {
          const parsed = JSON.parse(String(tc.working_shifts_json));
          if (Array.isArray(parsed)) shifts = parsed;
        }
      } catch {
        /* Bỏ qua JSON lỗi */
      }
      if (assignedSlots.includes(targetSlotId) || shifts.some((s: DbRow) => s.day === dayName)) {
        countedTids.add(tid);
        teacherCapTotal += Number(tc.max_students || defaultMaxCapacity);
      }
    }

    if (teacherCapTotal > 0) maxCapacity = teacherCapTotal;
  } else if (slotCheck.rows.length > 0) {
    maxCapacity = Number(slotCheck.rows[0].max_students || defaultMaxCapacity);
  }

  if (totalClassCap > 0) {
    maxCapacity = Math.max(maxCapacity, totalClassCap);
  }

  const slotStartMin = timeToMinutes(slotStartTime);
  const slotEndMin = timeToMinutes(slotEndTime);
  const regularStudentsRes = await db.execute({
    sql: `SELECT id, time_slot_id, registered_days, study_time_detail, schedule_details_json
          FROM students
          WHERE (school_id = ? OR (? = 'school-default' AND (school_id IS NULL OR school_id = '' OR school_id = 'school-default')))
            AND (status IS NULL OR status = '' OR status = 'studying')`,
    args: [targetSchoolId, targetSchoolId],
  });
  const occupancyItems: Array<{
    item: { id: string };
    intervals: Array<{ startMin: number; endMin: number }>;
  }> = [];
  for (const st of regularStudentsRes.rows) {
    const isAssignedSlot = String(st.time_slot_id || "") === targetSlotId;
    const { intervals } = getStudentShiftIntervalsOnDay(
      {
        registered_days: String(st.registered_days || ""),
        study_time_detail: String(st.study_time_detail || ""),
        schedule_details_json: String(st.schedule_details_json || "[]"),
      },
      dayName,
      slotStartMin,
      slotEndMin,
      { fallbackToDefaultShift: isAssignedSlot }
    );
    if (intervals.length > 0) {
      occupancyItems.push({ item: { id: `reg-${st.id}` }, intervals });
    }
  }

  const currentMakeups = await db.execute({
    sql: `SELECT m.id, m.class_id, m.makeup_slot_id, m.makeup_start_time, m.makeup_end_time, m.makeup_time
          FROM makeup_classes m
          JOIN students s ON m.student_id = s.id
          WHERE m.makeup_date = ?
            AND (s.school_id = ? OR (? = 'school-default' AND (s.school_id IS NULL OR s.school_id = '' OR s.school_id = 'school-default')))
            AND (m.makeup_slot_id = ? OR (m.makeup_slot_id IS NULL AND m.class_id IS NULL))
            AND m.id != ?
            AND m.status IN ('scheduled', 'completed')`,
    args: [makeupDate, targetSchoolId, targetSchoolId, targetSlotId, excludeMakeupId],
  });
  for (const cm of currentMakeups.rows) {
    const ms =
      String(cm.makeup_start_time || "").trim() ||
      String(cm.makeup_time || "")
        .split("-")[0]
        ?.trim() ||
      "";
    const me =
      String(cm.makeup_end_time || "").trim() ||
      String(cm.makeup_time || "")
        .split("-")[1]
        ?.trim() ||
      "";
    const parsed = parseExplicitTimeRangeMinutes(
      ms && me ? `${ms} - ${me}` : String(cm.makeup_time || "")
    );
    if (String(cm.makeup_slot_id || "") === targetSlotId) {
      const iv =
        parsed && Math.max(slotStartMin, parsed.startMin) < Math.min(slotEndMin, parsed.endMin)
          ? [{ startMin: parsed.startMin, endMin: parsed.endMin }]
          : [{ startMin: slotStartMin, endMin: slotEndMin }];
      occupancyItems.push({ item: { id: `mk-${cm.id}` }, intervals: iv });
    } else if (
      !parsed ||
      Math.max(slotStartMin, parsed.startMin) < Math.min(slotEndMin, parsed.endMin)
    ) {
      occupancyItems.push({
        item: { id: `mk-${cm.id}` },
        intervals: [
          {
            startMin: parsed ? parsed.startMin : slotStartMin,
            endMin: parsed ? parsed.endMin : slotEndMin,
          },
        ],
      });
    }
  }

  const { peakCount: totalOccupied } = computePeakConcurrentOccupancy(
    slotStartMin,
    slotEndMin,
    occupancyItems
  );
  if (totalOccupied >= maxCapacity) {
    return {
      ok: false,
      message: `Khung giờ này trong ngày đã đủ sĩ số (${totalOccupied}/${maxCapacity} học sinh - HẾT SUẤT). Vui lòng chọn ca hoặc ngày khác!`,
    };
  }
  return { ok: true };
}
