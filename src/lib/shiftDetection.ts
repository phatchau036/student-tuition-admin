/**
 * Helper phát hiện giáo viên đứng ca và cảnh báo đổi ca khi học bù
 * Đáp ứng yêu cầu:
 * - Khi bé học vắt qua 2 ca của 2 GV (VD: 17:30 - 19:00 qua ca Cô Điệp 17h-18h và Thầy Phong 18h-20h),
 *   tự động cảnh báo: "Sẽ có 2 giáo viên đổi ca trong khung giờ này: bé sẽ học Cô Điệp và Thầy Phong"
 * - Khi chỉ có 1 giáo viên trong khung giờ chọn (VD: 18h - 19h30),
 *   không hiện cảnh báo đổi ca mà chỉ ghi nhận giáo viên phụ trách (Thầy Phong).
 */

import { timeToMinutes, minutesToTime } from "@/lib/tuition";
import {
  DAYS_ORDER_MAP,
  parseExplicitTimeRangeMinutes,
  resolveFormScheduleEntries,
} from "./scheduleDetailParser";
import {
  getStudentShiftIntervalsOnDay,
  matchStudentShiftOnDay,
  studentOverlapsShiftOnDay,
  type StudentShiftInterval,
  type StudentShiftMatchResult,
} from "./studentShiftMatcher";
export {
  timeToMinutes,
  minutesToTime,
  DAYS_ORDER_MAP,
  parseExplicitTimeRangeMinutes,
  matchStudentShiftOnDay,
  studentOverlapsShiftOnDay,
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

/**
 * Gộp các khung giờ mở cửa có cùng giờ thành dải gọn gàng
 * Ví dụ: Thứ 2 (17:00-20:00), Thứ 3 (17:00-20:00)... Thứ 7 (17:00-20:00)
 * -> "Thứ 2 – Thứ 7 (17:00 - 20:00)"
 */
export function formatScheduleCompact(
  scheduleItems: Array<{ day: string; start_time: string; end_time: string }>
): string[] {
  if (!Array.isArray(scheduleItems) || scheduleItems.length === 0) return [];

  // Gom nhóm theo khung giờ: "17:00 - 20:00" -> ["Thứ 2", "Thứ 3", "Thứ 4", ...]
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
    // Sắp xếp các thứ theo tuần
    days.sort((a, b) => (DAYS_ORDER_MAP[a] || 99) - (DAYS_ORDER_MAP[b] || 99));

    // Kiểm tra xem có phải chuỗi thứ liên tiếp không (VD: Thứ 2, Thứ 3, Thứ 4, Thứ 5, Thứ 6, Thứ 7)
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

    // Tính khoảng giao nhau giữa ca bù [mStart, mEnd] và ca giáo viên [sStart, sEnd]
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

  // Sắp xếp các ca giao theo thứ tự thời gian bắt đầu
  overlaps.sort((a, b) => timeToMinutes(a.start_time) - timeToMinutes(b.start_time));

  // Lọc danh sách tên giáo viên duy nhất
  const uniqueTeacherMap = new Map<string, ShiftTeacherOverlap>();
  for (const item of overlaps) {
    if (!uniqueTeacherMap.has(item.teacher_id)) {
      uniqueTeacherMap.set(item.teacher_id, item);
    }
  }

  const uniqueTeachers = Array.from(uniqueTeacherMap.values());
  const teacherNames = uniqueTeachers.map((t) => t.teacher_name);

  if (uniqueTeachers.length >= 2) {
    // Có từ 2 giáo viên đổi ca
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
    // Chỉ có 1 giáo viên phụ trách trọn ca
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
  timeRangeDisplay?: string;
  occupiedCount: number;
  maxCapacity: number;
  remainingSlots: number;
  isOverCapacity: boolean;
  isBlockingOverCapacity: boolean;
  alreadyInSlot: boolean;
  overlappingStudents: Array<{ id: string; name: string; timeDetail?: string }>;
}

export interface ClassCapacityCheckResult {
  maxCapacity: number;
  peakOccupiedCount: number;
  isOverCapacity: boolean;
  isBlockingOverCapacity: boolean;
  timeRangeDisplay?: string;
  dayDetails: DayCapacityDetail[];
  warningMessage: string | null;
}

/**
 * Kiểm tra sĩ số thực tế của lớp theo khung giờ và các ngày học được chọn.
 * - Tính sĩ số đồng thời cực đại (sweep-line): không cộng dồn 2 ca nối tiếp không gặp nhau (VD: 17h-18h + 18h-19h30).
 * - Khi chỉnh sửa học sinh đã ở sẵn đúng lớp & khung giờ đó, không khóa nút lưu (`isBlockingOverCapacity = false`)
 *   để quản trị viên vẫn sửa được học phí, chiết khấu, SĐT, thông tin cá nhân.
 */
export function checkClassCapacityForSchedule(params: {
  selectedClassId: string;
  selectedDays: string[];
  sessionTimeStr: string; // VD: "18:00 - 19:30", "T4, T5 (18h-19h30)", "T6 18h-19h30, T7 9h-10h30"
  fallbackSessionHours?: number;
  classes: Array<{ id: string; name: string; max_students?: number }>;
  allStudents: Array<{
    id: string;
    name: string;
    class_id?: string;
    status?: string;
    registered_days?: string;
    study_time_detail?: string;
    schedule_details_json?: string;
  }>;
  excludeStudentId?: string; // Không tính học sinh đang chỉnh sửa
  existingStudent?: {
    id?: string;
    class_id?: string;
    status?: string;
    registered_days?: string;
    study_time_detail?: string;
    schedule_details_json?: string;
  };
}): ClassCapacityCheckResult {
  const {
    selectedClassId,
    selectedDays,
    sessionTimeStr,
    fallbackSessionHours,
    classes,
    allStudents,
    excludeStudentId,
  } = params;

  const existingStudent =
    params.existingStudent ||
    (excludeStudentId ? allStudents.find((s) => s.id === excludeStudentId) : undefined);

  const targetClass = classes.find((c) => c.id === selectedClassId);
  const maxCapacity =
    targetClass?.max_students && targetClass.max_students > 0 ? targetClass.max_students : 10;

  const resolvedSchedule = resolveFormScheduleEntries({
    sessionTimeStr,
    fallbackDays: Array.isArray(selectedDays) ? selectedDays : [],
    fallbackSessionHours,
  });

  if (!selectedClassId || resolvedSchedule.entries.length === 0) {
    return {
      maxCapacity,
      peakOccupiedCount: 0,
      isOverCapacity: false,
      isBlockingOverCapacity: false,
      dayDetails: [],
      warningMessage: null,
    };
  }

  // Lọc các học sinh khác trong cùng lớp (bỏ qua học sinh đã nghỉ học 'dropped' và chính học sinh đang sửa)
  const otherClassStudents = allStudents.filter(
    (s) => s.class_id === selectedClassId && s.id !== excludeStudentId && s.status !== "dropped"
  );

  const isKeepingSameClass = Boolean(
    existingStudent &&
    existingStudent.status !== "dropped" &&
    existingStudent.class_id === selectedClassId
  );

  const dayDetails: DayCapacityDetail[] = [];
  let peakOccupied = 0;
  let hasOverload = false;
  let hasBlockingOverload = false;
  const overloadedDays: string[] = [];
  const blockingDays: string[] = [];

  for (const entry of resolvedSchedule.entries) {
    const studentEntries: Array<{
      id: string;
      name: string;
      intervals: StudentShiftInterval[];
    }> = [];
    const boundaryPoints = new Set<number>([entry.startMin, entry.endMin]);

    for (const st of otherClassStudents) {
      const { intervals } = getStudentShiftIntervalsOnDay(
        st,
        entry.day,
        entry.startMin,
        entry.endMin,
        {
          fallbackToDefaultShift: true,
        }
      );
      if (intervals.length > 0) {
        studentEntries.push({ id: st.id, name: st.name, intervals });
        for (const iv of intervals) {
          boundaryPoints.add(iv.startMin);
          boundaryPoints.add(iv.endMin);
        }
      }
    }

    const existingIntervals = isKeepingSameClass
      ? getStudentShiftIntervalsOnDay(existingStudent!, entry.day, entry.startMin, entry.endMin, {
          fallbackToDefaultShift: true,
        }).intervals
      : [];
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

      if (activeInSegment.length >= maxCapacity) {
        const existingCoversSeg = existingIntervals.some(
          (iv) => iv.startMin <= segStart && iv.endMin >= segEnd
        );
        if (!existingCoversSeg) {
          isBlockingDay = true;
        }
      }
    }

    if (peakCountOnDay > peakOccupied) {
      peakOccupied = peakCountOnDay;
    }

    const isOver = peakCountOnDay >= maxCapacity;
    const dayLabel = resolvedSchedule.isUniformTime
      ? `${entry.day} (${peakCountOnDay}/${maxCapacity} HS)`
      : `${entry.day} ${entry.display} (${peakCountOnDay}/${maxCapacity} HS)`;

    if (isOver) {
      hasOverload = true;
      overloadedDays.push(dayLabel);
    }
    if (isBlockingDay) {
      hasBlockingOverload = true;
      blockingDays.push(dayLabel);
    }

    dayDetails.push({
      day: entry.day,
      timeRangeDisplay: entry.display,
      occupiedCount: peakCountOnDay,
      maxCapacity,
      remainingSlots: Math.max(0, maxCapacity - peakCountOnDay),
      isOverCapacity: isOver,
      isBlockingOverCapacity: isBlockingDay,
      alreadyInSlot: existingIntervals.length > 0 && !isBlockingDay,
      overlappingStudents: peakStudentsOnDay,
    });
  }

  let warningMsg: string | null = null;
  if (hasBlockingOverload) {
    warningMsg = `Ca học này đã đầy sĩ số vào: ${blockingDays.join(", ")}. Sĩ số tối đa của lớp là ${maxCapacity} học sinh/ca!`;
  } else if (hasOverload) {
    warningMsg = `Ca học hiện đã đủ sĩ số (${overloadedDays.join(", ")}), nhưng học sinh đang ở sẵn ca này nên vẫn lưu được học phí, chiết khấu và thông tin.`;
  }

  return {
    maxCapacity,
    peakOccupiedCount: peakOccupied,
    isOverCapacity: hasOverload,
    isBlockingOverCapacity: hasBlockingOverload,
    timeRangeDisplay: resolvedSchedule.timeRangeDisplay,
    dayDetails,
    warningMessage: warningMsg,
  };
}
