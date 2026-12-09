import type { Client } from "@libsql/client";
import { getDayNameVi, timeToMinutes } from "@/lib/tuition";
import { isTimeOverlap } from "@/lib/shiftDetection";
import { getStudentShiftIntervalsOnDay } from "@/lib/studentShiftMatcher";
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
  const [schoolCfg, capModeRes] = await Promise.all([
    getSchoolSettings(targetSchoolId),
    db.execute("SELECT value FROM settings WHERE key = 'capacity_mode' LIMIT 1"),
  ]);
  const defaultMaxCapacity = schoolCfg.max_students_per_slot || 10;
  const capacityMode = String(capModeRes.rows[0]?.value || "by_slot");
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
      (sc) => !sc.day || sc.day === "Tất cả các ngày" || sc.day === dayName
    );
    if (!dayMatch && schedList.length > 0) return false;
    if (schedList.length === 0) return true;
    return schedList.some((sc) => {
      if (sc.day && sc.day !== "Tất cả các ngày" && sc.day !== dayName) return false;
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
        if (!a.day || a.day === "Tất cả các ngày" || String(a.day).includes(dayName)) {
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

  const regularStudentsRes = await db.execute({
    sql: "SELECT id, registered_days, study_time_detail, schedule_details_json FROM students WHERE time_slot_id = ? AND school_id = ? AND status != 'dropped'",
    args: [targetSlotId, targetSchoolId],
  });
  let regularCount = 0;
  for (const st of regularStudentsRes.rows) {
    if (
      getStudentShiftIntervalsOnDay(
        {
          registered_days: String(st.registered_days || ""),
          study_time_detail: String(st.study_time_detail || ""),
          schedule_details_json: String(st.schedule_details_json || "[]"),
        },
        dayName,
        timeToMinutes(slotStartTime),
        timeToMinutes(slotEndTime)
      ).intervals.length > 0
    ) {
      regularCount++;
    }
  }

  const currentMakeups = await db.execute({
    sql: `SELECT m.id, m.makeup_slot_id, m.makeup_start_time, m.makeup_end_time, m.makeup_time
          FROM makeup_classes m
          JOIN students s ON m.student_id = s.id
          WHERE m.makeup_date = ? AND s.school_id = ? AND (m.makeup_slot_id = ? OR m.makeup_slot_id IS NULL) AND m.id != ? AND m.status IN ('scheduled', 'completed')`,
    args: [makeupDate, targetSchoolId, targetSlotId, excludeMakeupId],
  });
  let makeupBooked = 0;
  for (const cm of currentMakeups.rows) {
    if (String(cm.makeup_slot_id || "") === targetSlotId) {
      makeupBooked++;
      continue;
    }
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
    if (!ms || !me || isTimeOverlap(ms, me, slotStartTime, slotEndTime)) {
      makeupBooked++;
    }
  }

  const totalOccupied = regularCount + makeupBooked;
  if (totalOccupied >= maxCapacity) {
    return {
      ok: false,
      message: `Khung giờ này trong ngày đã đủ sĩ số (${totalOccupied}/${maxCapacity} học sinh - HẾT SUẤT). Vui lòng chọn ca hoặc ngày khác!`,
    };
  }
  return { ok: true };
}
