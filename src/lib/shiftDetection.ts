/**
 * Helper phát hiện giáo viên đứng ca, kiểm tra sĩ số đồng thời sweep-line và cảnh báo đổi ca.
 */

import { timeToMinutes, minutesToTime } from "@/lib/tuition";
import {
  DAYS_ORDER_MAP,
  doesScheduleDayMatch,
  parseExplicitTimeRangeMinutes,
  resolveFormScheduleEntries,
} from "./scheduleDetailParser";
import {
  extractPerSessionClassOverrides,
  getExistingStudentUnionIntervalsOnDay,
  getStudentEffectiveClassIds,
  getStudentShiftIntervalsOnDay,
  matchStudentShiftOnDay,
  serializeSessionClassOverrides,
  studentAttendsClass,
  studentOverlapsShiftOnDay,
  type StudentShiftInterval,
  type StudentShiftMatchResult,
} from "./studentShiftMatcher";
export {
  timeToMinutes,
  minutesToTime,
  DAYS_ORDER_MAP,
  doesScheduleDayMatch,
  parseExplicitTimeRangeMinutes,
  matchStudentShiftOnDay,
  studentOverlapsShiftOnDay,
  extractPerSessionClassOverrides,
  getStudentEffectiveClassIds,
  serializeSessionClassOverrides,
  studentAttendsClass,
};
export type { StudentShiftMatchResult };

export interface TeacherShiftItem {
  teacher_id: string;
  teacher_name: string;
  start_time: string;
  end_time: string;
  role?: string;
}

export interface ShiftTeacherOverlap {
  teacher_id: string;
  teacher_name: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  time_label: string;
}

export interface ShiftDetectionResult {
  hasMultipleTeachers: boolean;
  overlappingTeachers: ShiftTeacherOverlap[];
  teacherNames: string[];
  singleTeacherName: string | null;
  alertMessage: string | null;
  infoMessage: string | null;
}

/**
 * Kiểm tra 2 khoảng thời gian [s1, e1] và [s2, e2] có giao nhau không (so sánh theo phút, hỗ trợ cả "9:00" và "09:00")
 */
export function isTimeOverlap(s1: string, e1: string, s2: string, e2: string): boolean {
  if (!s1 || !e1 || !s2 || !e2) return true;
  const s1Min = timeToMinutes(s1);
  const e1Min = timeToMinutes(e1);
  const s2Min = timeToMinutes(s2);
  const e2Min = timeToMinutes(e2);
  return s1Min < e2Min && s2Min < e1Min;
}

export function formatScheduleCompact(
  scheduleItems: Array<{ day: string; start_time: string; end_time: string }>
): string[] {
  if (!Array.isArray(scheduleItems) || scheduleItems.length === 0) return [];

  const groups: Record<string, string[]> = {};
  for (const item of scheduleItems) {
    if (!item.day || !item.start_time || !item.end_time) continue;
    const timeKey = `${item.start_time} - ${item.end_time}`;
    if (!groups[timeKey]) groups[timeKey] = [];
    if (!groups[timeKey].includes(item.day)) {
      groups[timeKey].push(item.day);
    }
  }

  const results: string[] = [];

  for (const [timeRange, days] of Object.entries(groups)) {
    days.sort((a, b) => (DAYS_ORDER_MAP[a] || 99) - (DAYS_ORDER_MAP[b] || 99));

    let isConsecutive = days.length >= 3;
    if (isConsecutive) {
      for (let i = 0; i < days.length - 1; i++) {
        const curr = DAYS_ORDER_MAP[days[i]];
        const next = DAYS_ORDER_MAP[days[i + 1]];
        if (!curr || !next || next !== curr + 1) {
          isConsecutive = false;
          break;
        }
      }
    }

    if (days.length === 7) {
      results.push(`Tất cả các ngày: ${timeRange}`);
    } else if (isConsecutive) {
      results.push(`${days[0]} – ${days[days.length - 1]}: ${timeRange}`);
    } else if (
      days.length === 3 &&
      days[0] === "Thứ 2" &&
      days[1] === "Thứ 4" &&
      days[2] === "Thứ 6"
    ) {
      results.push(`Thứ 2, 4, 6: ${timeRange}`);
    } else if (
      days.length === 3 &&
      days[0] === "Thứ 3" &&
      days[1] === "Thứ 5" &&
      days[2] === "Thứ 7"
    ) {
      results.push(`Thứ 3, 5, 7: ${timeRange}`);
    } else if (days.length === 2 && days[0] === "Thứ 7" && days[1] === "Chủ Nhật") {
      results.push(`Cuối tuần T7, CN: ${timeRange}`);
    } else {
      results.push(`${days.join(", ")}: ${timeRange}`);
    }
  }

  return results;
}

export function detectShiftTeachers(
  makeupStart: string,
  makeupEnd: string,
  shifts: TeacherShiftItem[]
): ShiftDetectionResult {
  if (!makeupStart || !makeupEnd || !Array.isArray(shifts) || shifts.length === 0) {
    return {
      hasMultipleTeachers: false,
      overlappingTeachers: [],
      teacherNames: [],
      singleTeacherName: null,
      alertMessage: null,
      infoMessage: null,
    };
  }

  const mStart = timeToMinutes(makeupStart);
  const mEnd = timeToMinutes(makeupEnd);

  if (mEnd <= mStart) {
    return {
      hasMultipleTeachers: false,
      overlappingTeachers: [],
      teacherNames: [],
      singleTeacherName: null,
      alertMessage: null,
      infoMessage: null,
    };
  }

  const overlaps: ShiftTeacherOverlap[] = [];

  for (const shift of shifts) {
    const sStart = timeToMinutes(shift.start_time);
    const sEnd = timeToMinutes(shift.end_time);

    const overlapStart = Math.max(mStart, sStart);
    const overlapEnd = Math.min(mEnd, sEnd);

    if (overlapEnd > overlapStart) {
      const dur = overlapEnd - overlapStart;
      const tStartStr = minutesToTime(overlapStart);
      const tEndStr = minutesToTime(overlapEnd);

      overlaps.push({
        teacher_id: shift.teacher_id,
        teacher_name: shift.teacher_name || "Giáo viên",
        start_time: tStartStr,
        end_time: tEndStr,
        duration_minutes: dur,
        time_label: `${tStartStr} - ${tEndStr}`,
      });
    }
  }

  overlaps.sort((a, b) => timeToMinutes(a.start_time) - timeToMinutes(b.start_time));

  const uniqueTeacherMap = new Map<string, ShiftTeacherOverlap>();
  for (const item of overlaps) {
    if (!uniqueTeacherMap.has(item.teacher_id)) {
      uniqueTeacherMap.set(item.teacher_id, item);
    }
  }

  const uniqueTeachers = Array.from(uniqueTeacherMap.values());
  const teacherNames = uniqueTeachers.map((t) => t.teacher_name);

  if (uniqueTeachers.length >= 2) {
    const segmentsDesc = overlaps.map((ov) => `${ov.teacher_name} (${ov.time_label})`).join(" và ");
    const namesText = teacherNames.join(" và ");

    return {
      hasMultipleTeachers: true,
      overlappingTeachers: overlaps,
      teacherNames,
      singleTeacherName: null,
      alertMessage: `Sẽ có 2 giáo viên đổi ca trong khung giờ này: bé sẽ học ${segmentsDesc}.`,
      infoMessage: `Bé sẽ được hướng dẫn bởi ${namesText}.`,
    };
  } else if (uniqueTeachers.length === 1) {
    const singleName = uniqueTeachers[0].teacher_name;
    return {
      hasMultipleTeachers: false,
      overlappingTeachers: overlaps,
      teacherNames: [singleName],
      singleTeacherName: singleName,
      alertMessage: null,
      infoMessage: `Lớp do ${singleName} phụ trách (${makeupStart} - ${makeupEnd}).`,
    };
  }

  return {
    hasMultipleTeachers: false,
    overlappingTeachers: [],
    teacherNames: [],
    singleTeacherName: null,
    alertMessage: null,
    infoMessage: null,
  };
}

export interface DayCapacityDetail {
  day: string;
  classId?: string;
  className?: string;
  timeRangeDisplay?: string;
  occupiedCount: number;
  inclusiveOccupiedCount: number;
  maxCapacity: number;
  remainingSlots: number;
  isOverCapacity: boolean;
  isInclusiveFull: boolean;
  isBlockingOverCapacity: boolean;
  alreadyInSlot: boolean;
  overlappingStudents: Array<{ id: string; name: string; timeDetail?: string }>;
}

export interface ClassCapacityCheckResult {
  maxCapacity: number;
  peakOccupiedCount: number;
  peakInclusiveCount: number;
  isOverCapacity: boolean;
  isInclusiveFull: boolean;
  isBlockingOverCapacity: boolean;
  hasMultipleClasses?: boolean;
  timeRangeDisplay?: string;
  dayDetails: DayCapacityDetail[];
  warningMessage: string | null;
}

/**
 * Kiểm tra sĩ số thực tế của lớp theo khung giờ và các ngày học được chọn (hỗ trợ ghi đè lớp theo từng buổi).
 * - Tính sĩ số đồng thời cực đại (sweep-line): không cộng dồn 2 ca nối tiếp không gặp nhau (VD: 17h-18h + 18h-19h30).
 * - Khi chỉnh sửa học sinh đã ở sẵn ca/lớp đó (hoặc khi quản trị viên không đổi lớp/lịch mà chỉ sửa học phí, gói, chiết khấu, SĐT),
 *   không bao giờ khóa nút lưu (`isBlockingOverCapacity = false`).
 */
export function checkClassCapacityForSchedule(params: {
  selectedClassId: string;
  sessionClassOverrides?: Record<string, string>;
  selectedDays: string[];
  sessionTimeStr: string;
  fallbackSessionHours?: number;
  classes: Array<{ id: string; name: string; max_students?: number }>;
  allStudents: Array<{
    id: string;
    name: string;
    class_id?: string;
    status?: string;
    sessions_per_week?: number;
    hours_per_week?: number;
    registered_days?: string;
    study_time_detail?: string;
    schedule_details_json?: string;
  }>;
  excludeStudentId?: string;
  existingStudent?: {
    id?: string;
    class_id?: string;
    status?: string;
    sessions_per_week?: number;
    hours_per_week?: number;
    registered_days?: string;
    study_time_detail?: string;
    schedule_details_json?: string;
  };
  isScheduleUnchanged?: boolean;
}): ClassCapacityCheckResult {
  const {
    selectedClassId,
    sessionClassOverrides,
    selectedDays,
    sessionTimeStr,
    fallbackSessionHours,
    classes,
    allStudents,
    excludeStudentId,
    isScheduleUnchanged = false,
  } = params;

  const existingStudent =
    params.existingStudent ||
    (excludeStudentId ? allStudents.find((s) => s.id === excludeStudentId) : undefined);

  const classMap = new Map(classes.map((c) => [c.id, c]));
  const targetClass = classMap.get(selectedClassId);
  const defaultMaxCapacity =
    targetClass?.max_students && targetClass.max_students > 0 ? targetClass.max_students : 10;

  const resolvedSchedule = resolveFormScheduleEntries({
    sessionTimeStr,
    fallbackDays: Array.isArray(selectedDays) ? selectedDays : [],
    fallbackSessionHours,
  });

  const resolveEntryClassId = (day: string, startTime: string): string => {
    const exactOverride = sessionClassOverrides?.[`${day}|${startTime}`]?.trim();
    if (exactOverride) return exactOverride;
    const dayOverride = sessionClassOverrides?.[day]?.trim();
    if (dayOverride) return dayOverride;
    return String(selectedClassId || "").trim();
  };

  const entryClassIds = resolvedSchedule.entries
    .map((e) => resolveEntryClassId(e.day, e.startTime))
    .filter(Boolean);
  const distinctClassIds = Array.from(new Set(entryClassIds));
  const hasMultipleClasses = distinctClassIds.length > 1;

  if (distinctClassIds.length === 0 || resolvedSchedule.entries.length === 0) {
    return {
      maxCapacity: defaultMaxCapacity,
      peakOccupiedCount: 0,
      peakInclusiveCount: 0,
      isOverCapacity: false,
      isInclusiveFull: false,
      isBlockingOverCapacity: false,
      hasMultipleClasses: false,
      dayDetails: [],
      warningMessage: null,
    };
  }

  // Chỉ tính học sinh đang học ('studying') khác trong cơ sở vào ghế đang chiếm dụng
  const otherStudyingStudents = allStudents.filter(
    (s) => s.id !== excludeStudentId && (!s.status || s.status === "studying")
  );

  // Học sinh đang nghỉ học hoặc bảo lưu không chiếm ghế active khi chỉ chỉnh sửa thông tin/học phí
  const isInactiveExisting = Boolean(
    existingStudent &&
    (existingStudent.status === "dropped" || existingStudent.status === "reserved")
  );

  const dayDetails: DayCapacityDetail[] = [];
  let peakOccupied = 0;
  let peakInclusive = 0;
  let hasOverload = false;
  let hasInclusiveFull = false;
  let hasBlockingOverload = false;
  const overloadedDays: string[] = [];
  const blockingDays: string[] = [];

  for (const entry of resolvedSchedule.entries) {
    const entryClassId = resolveEntryClassId(entry.day, entry.startTime);
    if (!entryClassId) continue;

    const entryClass = classMap.get(entryClassId);
    const entryMaxCapacity =
      entryClass?.max_students && entryClass.max_students > 0 ? entryClass.max_students : 10;
    const entryClassName = entryClass?.name || "";

    const studentEntries: Array<{
      id: string;
      name: string;
      intervals: StudentShiftInterval[];
    }> = [];
    const boundaryPoints = new Set<number>([entry.startMin, entry.endMin]);

    for (const st of otherStudyingStudents) {
      if (!studentAttendsClass(st, entryClassId)) continue;
      const { intervals } = getStudentShiftIntervalsOnDay(
        st,
        entry.day,
        entry.startMin,
        entry.endMin,
        { fallbackToDefaultShift: true, targetClassId: entryClassId }
      );
      if (intervals.length > 0) {
        studentEntries.push({ id: st.id, name: st.name, intervals });
        for (const iv of intervals) {
          boundaryPoints.add(iv.startMin);
          boundaryPoints.add(iv.endMin);
        }
      }
    }

    const existingIntervals = existingStudent
      ? getExistingStudentUnionIntervalsOnDay(
          existingStudent,
          entry.day,
          entry.startMin,
          entry.endMin,
          entryClassId
        )
      : [];
    const isKeepingSameClassOnDay = Boolean(
      existingStudent &&
      (existingIntervals.length > 0 ||
        (isScheduleUnchanged && studentAttendsClass(existingStudent, entryClassId)))
    );

    for (const iv of existingIntervals) {
      boundaryPoints.add(iv.startMin);
      boundaryPoints.add(iv.endMin);
    }

    const sortedPoints = Array.from(boundaryPoints).sort((a, b) => a - b);
    let peakCountOnDay = 0;
    let peakStudentsOnDay: Array<{ id: string; name: string; timeDetail?: string }> = [];
    let isBlockingDay = false;

    for (let i = 0; i < sortedPoints.length - 1; i++) {
      const segStart = sortedPoints[i];
      const segEnd = sortedPoints[i + 1];
      if (segEnd <= segStart) continue;

      const activeInSegment: Array<{ id: string; name: string; timeDetail?: string }> = [];
      for (const stEntry of studentEntries) {
        const covering = stEntry.intervals.find(
          (iv) => iv.startMin <= segStart && iv.endMin >= segEnd
        );
        if (covering) {
          activeInSegment.push({
            id: stEntry.id,
            name: stEntry.name,
            timeDetail: covering.timeDetail,
          });
        }
      }

      if (activeInSegment.length > peakCountOnDay) {
        peakCountOnDay = activeInSegment.length;
        peakStudentsOnDay = activeInSegment;
      }

      if (activeInSegment.length >= entryMaxCapacity) {
        if (isInactiveExisting || (isKeepingSameClassOnDay && isScheduleUnchanged)) {
          continue;
        }
        const existingCoversSeg = existingIntervals.some(
          (iv) => iv.startMin <= segStart && iv.endMin >= segEnd
        );
        if (!existingCoversSeg) {
          isBlockingDay = true;
        }
      }
    }

    const alreadyInSlot =
      (isKeepingSameClassOnDay && isScheduleUnchanged) ||
      (existingIntervals.length > 0 && !isBlockingDay);
    const countsSelfSeat = alreadyInSlot && !isInactiveExisting && Boolean(existingStudent);
    const inclusiveCountOnDay = countsSelfSeat ? peakCountOnDay + 1 : peakCountOnDay;

    if (peakCountOnDay > peakOccupied) peakOccupied = peakCountOnDay;
    if (inclusiveCountOnDay > peakInclusive) peakInclusive = inclusiveCountOnDay;

    const isOver = peakCountOnDay >= entryMaxCapacity;
    const isIncFull = inclusiveCountOnDay >= entryMaxCapacity;
    const displayCountForWarn = isBlockingDay ? peakCountOnDay : inclusiveCountOnDay;
    const classPrefix = hasMultipleClasses && entryClassName ? ` (${entryClassName})` : "";
    const dayLabel = resolvedSchedule.isUniformTime
      ? `${entry.day}${classPrefix} (${displayCountForWarn}/${entryMaxCapacity} HS)`
      : `${entry.day}${classPrefix} ${entry.display} (${displayCountForWarn}/${entryMaxCapacity} HS)`;

    if (isOver) {
      hasOverload = true;
    }
    if (isIncFull) {
      hasInclusiveFull = true;
      overloadedDays.push(dayLabel);
    }
    if (isBlockingDay) {
      hasBlockingOverload = true;
      blockingDays.push(dayLabel);
    }

    dayDetails.push({
      day: entry.day,
      classId: entryClassId,
      className: entryClassName || undefined,
      timeRangeDisplay: entry.display,
      occupiedCount: peakCountOnDay,
      inclusiveOccupiedCount: inclusiveCountOnDay,
      maxCapacity: entryMaxCapacity,
      remainingSlots: Math.max(0, entryMaxCapacity - inclusiveCountOnDay),
      isOverCapacity: isOver,
      isInclusiveFull: isIncFull,
      isBlockingOverCapacity: isBlockingDay,
      alreadyInSlot,
      overlappingStudents: peakStudentsOnDay,
    });
  }

  let warningMsg: string | null = null;
  if (hasBlockingOverload) {
    warningMsg = hasMultipleClasses
      ? `Ca học này đã đầy sĩ số vào: ${blockingDays.join(", ")}. Vui lòng đổi lớp hoặc đổi khung giờ buổi bị đầy!`
      : `Ca học này đã đầy sĩ số vào: ${blockingDays.join(", ")}. Sĩ số tối đa của lớp là ${defaultMaxCapacity} học sinh/ca!`;
  } else if (hasInclusiveFull || hasOverload) {
    warningMsg = `Ca học hiện đã đủ sĩ số (${overloadedDays.join(", ")}), nhưng học sinh đang ở sẵn ca này nên vẫn lưu được học phí, chiết khấu và thông tin.`;
  }

  return {
    maxCapacity: defaultMaxCapacity,
    peakOccupiedCount: peakOccupied,
    peakInclusiveCount: peakInclusive,
    isOverCapacity: hasOverload,
    isInclusiveFull: hasInclusiveFull,
    isBlockingOverCapacity: hasBlockingOverload,
    hasMultipleClasses,
    timeRangeDisplay: resolvedSchedule.timeRangeDisplay,
    dayDetails,
    warningMessage: warningMsg,
  };
}
