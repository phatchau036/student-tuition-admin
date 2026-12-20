/**
 * studentShiftMatcher.ts — Đối chiếu khoảng giờ học của một học viên theo Thứ
 * dùng chung cho `shiftDetection.ts` (kiểm tra sĩ số đồng thời sweep-line,
 * sơ đồ ca học, điểm danh và cổng giáo viên).
 */

import { timeToMinutes } from "@/lib/tuition";
import type { DbRow } from "@/lib/types";
import {
  normalizeDayOfWeek,
  parseExplicitTimeRangeMinutes,
  resolveFormScheduleEntries,
} from "./scheduleDetailParser";

export interface StudentShiftMatchResult {
  matched: boolean;
  timeDetail: string;
  hasExplicitSchedule: boolean;
}

export interface StudentShiftInterval {
  startMin: number;
  endMin: number;
  timeDetail: string;
  classId?: string;
}

export interface SessionClassOverrideEntry {
  day: string;
  startTime?: string;
  classId: string;
}

export function extractPerSessionClassOverrides(
  scheduleDetailsJson?: string | null,
  defaultClassId?: string | null
): Record<string, string> {
  const overrides: Record<string, string> = {};
  const baseClassId = String(defaultClassId || "").trim();
  if (!scheduleDetailsJson) return overrides;
  try {
    const items = JSON.parse(String(scheduleDetailsJson));
    if (!Array.isArray(items)) return overrides;
    for (const raw of items as DbRow[]) {
      const day = normalizeDayOfWeek(String(raw?.day || ""));
      const itemClassId = String(raw?.class_id || "").trim();
      if (!day || !itemClassId || itemClassId === baseClassId) continue;
      overrides[day] = itemClassId;
    }
  } catch {
    /* Bỏ qua JSON lỗi */
  }
  return overrides;
}

export function serializeSessionClassOverrides(
  overrides?: Record<string, string> | null,
  defaultClassId?: string | null
): string {
  if (!overrides) return "";
  const baseClassId = String(defaultClassId || "").trim();
  return Object.entries(overrides)
    .map(([day, cid]) => [normalizeDayOfWeek(day) || day.trim(), String(cid || "").trim()] as const)
    .filter(([day, cid]) => Boolean(day) && Boolean(cid) && cid !== baseClassId)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, cid]) => `${day}=${cid}`)
    .join("|");
}

export function getStudentEffectiveClassIds(student: {
  class_id?: string | null;
  schedule_details_json?: string | null;
}): string[] {
  const ids = new Set<string>();
  const baseClassId = String(student.class_id || "").trim();
  if (baseClassId) ids.add(baseClassId);
  if (student.schedule_details_json) {
    try {
      const items = JSON.parse(String(student.schedule_details_json));
      if (Array.isArray(items)) {
        for (const raw of items as DbRow[]) {
          const itemClassId = String(raw?.class_id || "").trim();
          if (itemClassId) ids.add(itemClassId);
        }
      }
    } catch {
      /* Bỏ qua JSON lỗi */
    }
  }
  return Array.from(ids);
}

export function studentAttendsClass(
  student: { class_id?: string | null; schedule_details_json?: string | null },
  classId: string
): boolean {
  const target = String(classId || "").trim();
  if (!target) return false;
  return getStudentEffectiveClassIds(student).includes(target);
}

export function hasDifferentClassOverrideOnDay(
  student: { class_id?: string | null; schedule_details_json?: string | null },
  day: string,
  targetClassId: string
): boolean {
  if (!student.schedule_details_json) return false;
  const normalizedDay = normalizeDayOfWeek(day);
  const target = String(targetClassId || "").trim();
  const baseClassId = String(student.class_id || "").trim();
  try {
    const items = JSON.parse(String(student.schedule_details_json));
    if (!Array.isArray(items) || items.length === 0) return false;
    const dayItems = (items as DbRow[]).filter(
      (it) => it && normalizeDayOfWeek(String(it.day || "")) === normalizedDay
    );
    if (dayItems.length === 0) return false;
    return dayItems.every((it) => {
      const effClassId = String(it.class_id || "").trim() || baseClassId;
      return effClassId !== target;
    });
  } catch {
    return false;
  }
}

export function mergeShiftIntervals(intervals: StudentShiftInterval[]): StudentShiftInterval[] {
  if (intervals.length <= 1) return intervals;
  const sorted = [...intervals].sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);
  const merged: StudentShiftInterval[] = [{ ...sorted[0] }];
  for (let i = 1; i < sorted.length; i++) {
    const prev = merged[merged.length - 1];
    const curr = sorted[i];
    if (curr.startMin <= prev.endMin) {
      if (curr.endMin > prev.endMin) {
        prev.endMin = curr.endMin;
      }
      if (curr.timeDetail && !prev.timeDetail.includes(curr.timeDetail)) {
        prev.timeDetail = prev.timeDetail
          ? `${prev.timeDetail}, ${curr.timeDetail}`
          : curr.timeDetail;
      }
    } else {
      merged.push({ ...curr });
    }
  }
  return merged;
}

export function getStudentShiftIntervalsOnDay(
  student: {
    class_id?: string | null;
    registered_days?: string;
    study_time_detail?: string;
    schedule_details_json?: string;
    sessions_per_week?: number;
    hours_per_week?: number;
  },
  day: string,
  shiftStartMin: number,
  shiftEndMin: number,
  options?: { fallbackToDefaultShift?: boolean; targetClassId?: string }
): { intervals: StudentShiftInterval[]; hasExplicitSchedule: boolean } {
  if (student.sessions_per_week !== undefined && Number(student.sessions_per_week) === 0) {
    return { intervals: [], hasExplicitSchedule: false };
  }
  const normalizedDay = normalizeDayOfWeek(day);
  const targetClassId = options?.targetClassId ? String(options.targetClassId).trim() : "";
  const defaultClassId = student.class_id ? String(student.class_id).trim() : "";

  // 1. Ưu tiên schedule_details_json (nguồn dữ liệu có cấu trúc chính xác nhất)
  if (student.schedule_details_json) {
    try {
      const items = JSON.parse(student.schedule_details_json);
      if (Array.isArray(items) && items.length > 0) {
        const matchedIntervals: StudentShiftInterval[] = [];
        const dayItems = items.filter((it: DbRow) => {
          if (!it || normalizeDayOfWeek(String(it.day || "")) !== normalizedDay) return false;
          if (!targetClassId) return true;
          const itemClassId = String(it.class_id || "").trim() || defaultClassId;
          return itemClassId === targetClassId;
        });
        for (const dayItem of dayItems) {
          if (!dayItem.start_time) continue;
          const itemRange = parseExplicitTimeRangeMinutes(
            `${dayItem.start_time}${dayItem.end_time ? ` - ${dayItem.end_time}` : ""}`
          );
          if (!itemRange) continue;
          const clipStart = Math.max(shiftStartMin, itemRange.startMin);
          const clipEnd = Math.min(shiftEndMin, itemRange.endMin);
          if (clipStart < clipEnd) {
            matchedIntervals.push({
              startMin: clipStart,
              endMin: clipEnd,
              timeDetail: itemRange.display,
              classId: String(dayItem.class_id || "").trim() || defaultClassId || undefined,
            });
          }
        }
        return { intervals: mergeShiftIntervals(matchedIntervals), hasExplicitSchedule: true };
      }
    } catch {
      /* Bỏ qua JSON lỗi để fallback sang study_time_detail. */
    }
  }

  // Khi lọc theo lớp cụ thể mà không có JSON chi tiết: chỉ khớp nếu lớp mặc định trùng targetClassId
  if (targetClassId && defaultClassId !== targetClassId) {
    return { intervals: [], hasExplicitSchedule: false };
  }

  // 2. Kiểm tra study_time_detail (đồng bộ hoàn toàn với resolveFormScheduleEntries)
  if (student.study_time_detail) {
    const raw = student.study_time_detail.trim();
    if (raw && !raw.toLowerCase().includes("linh hoạt")) {
      const regDays = student.registered_days
        ? student.registered_days
            .split(/[,|;]+/)
            .map((d) => normalizeDayOfWeek(d))
            .filter(Boolean)
        : [];
      const fallbackHours =
        regDays.length > 0 && student.hours_per_week
          ? Math.max(0.5, Number(student.hours_per_week) / regDays.length)
          : 1.5;
      const resolved = resolveFormScheduleEntries({
        sessionTimeStr: raw,
        fallbackDays: regDays,
        fallbackSessionHours: fallbackHours,
      });

      if (resolved.hasExplicitTime || resolved.hasExplicitDays) {
        // Nếu chỉ có Thứ tường minh mà chưa có Giờ tường minh (VD: "T2, T4") và không bật fallbackToDefaultShift,
        // khớp toàn khung giờ kiểm tra cho đúng Thứ đó; nếu bật fallbackToDefaultShift thì dùng giờ mặc định của resolved.
        if (!resolved.hasExplicitTime && !options?.fallbackToDefaultShift) {
          if (resolved.effectiveDays.includes(normalizedDay)) {
            return {
              intervals: [{ startMin: shiftStartMin, endMin: shiftEndMin, timeDetail: "" }],
              hasExplicitSchedule: true,
            };
          }
          return { intervals: [], hasExplicitSchedule: true };
        }

        const matchedIntervals: StudentShiftInterval[] = [];
        for (const entry of resolved.entries) {
          if (entry.day !== normalizedDay) continue;
          const clipStart = Math.max(shiftStartMin, entry.startMin);
          const clipEnd = Math.min(shiftEndMin, entry.endMin);
          if (clipStart < clipEnd) {
            matchedIntervals.push({
              startMin: clipStart,
              endMin: clipEnd,
              timeDetail: entry.display,
            });
          }
        }
        return { intervals: mergeShiftIntervals(matchedIntervals), hasExplicitSchedule: true };
      }
    }
  }

  // 3. Fallback: chỉ chạy khi học viên hoàn toàn chưa có giờ học cụ thể (chỉ có registered_days)
  if (student.registered_days) {
    const regDays = student.registered_days
      .split(/[,|;]+/)
      .map((d) => normalizeDayOfWeek(d))
      .filter(Boolean);
    if (regDays.includes(normalizedDay)) {
      if (options?.fallbackToDefaultShift) {
        const isWeekend = normalizedDay === "Thứ 7" || normalizedDay === "Chủ Nhật";
        const durMin =
          regDays.length > 0 && student.hours_per_week
            ? Math.max(30, Math.round((Number(student.hours_per_week) / regDays.length) * 60))
            : 90;
        const sMin = (isWeekend ? 9 : 18) * 60;
        const eMin = Math.min(23 * 60 + 59, sMin + durMin);
        const clipStart = Math.max(shiftStartMin, sMin);
        const clipEnd = Math.min(shiftEndMin, eMin);
        if (clipStart < clipEnd) {
          return {
            intervals: [
              {
                startMin: clipStart,
                endMin: clipEnd,
                timeDetail: isWeekend ? "09:00 - 10:30 (Ca chuẩn)" : "18:00 - 19:30 (Ca chuẩn)",
              },
            ],
            hasExplicitSchedule: false,
          };
        }
        return { intervals: [], hasExplicitSchedule: false };
      }
      return {
        intervals: [{ startMin: shiftStartMin, endMin: shiftEndMin, timeDetail: "" }],
        hasExplicitSchedule: false,
      };
    }
  }

  return { intervals: [], hasExplicitSchedule: false };
}

/**
 * Hợp nhất cả `schedule_details_json` và `study_time_detail` + `registered_days` của học sinh đang sửa,
 * giúp nhận diện chính xác chỗ học viên đã ngồi sẵn kể cả khi dữ liệu cũ trong DB từng bị lệch giữa 2 cột.
 */
export function getExistingStudentUnionIntervalsOnDay(
  existingStudent: {
    class_id?: string | null;
    registered_days?: string;
    study_time_detail?: string;
    schedule_details_json?: string;
    sessions_per_week?: number;
    hours_per_week?: number;
  },
  day: string,
  shiftStartMin: number,
  shiftEndMin: number,
  targetClassId?: string
): StudentShiftInterval[] {
  const fromPrimary = getStudentShiftIntervalsOnDay(
    existingStudent,
    day,
    shiftStartMin,
    shiftEndMin,
    { fallbackToDefaultShift: true, targetClassId }
  ).intervals;

  const cleanTarget = targetClassId ? String(targetClassId).trim() : "";
  const baseClassId = existingStudent.class_id ? String(existingStudent.class_id).trim() : "";
  const canUseTextFallback =
    !cleanTarget ||
    (baseClassId === cleanTarget &&
      !hasDifferentClassOverrideOnDay(existingStudent, day, cleanTarget));

  const fromTextOnly = canUseTextFallback
    ? getStudentShiftIntervalsOnDay(
        {
          class_id: existingStudent.class_id,
          registered_days: existingStudent.registered_days,
          study_time_detail: existingStudent.study_time_detail,
          sessions_per_week: existingStudent.sessions_per_week,
          hours_per_week: existingStudent.hours_per_week,
        },
        day,
        shiftStartMin,
        shiftEndMin,
        { fallbackToDefaultShift: true, targetClassId }
      ).intervals
    : [];
  return mergeShiftIntervals([...fromPrimary, ...fromTextOnly]);
}

export function matchStudentShiftOnDay(
  student: {
    class_id?: string | null;
    registered_days?: string;
    study_time_detail?: string;
    schedule_details_json?: string;
    sessions_per_week?: number;
    hours_per_week?: number;
  },
  day: string,
  shiftStartMin: number,
  shiftEndMin: number,
  options?: { fallbackToDefaultShift?: boolean; targetClassId?: string }
): StudentShiftMatchResult {
  const res = getStudentShiftIntervalsOnDay(student, day, shiftStartMin, shiftEndMin, options);
  return {
    matched: res.intervals.length > 0,
    timeDetail: res.intervals[0]?.timeDetail || "",
    hasExplicitSchedule: res.hasExplicitSchedule,
  };
}

export function studentOverlapsShiftOnDay(
  student: {
    class_id?: string | null;
    registered_days?: string;
    study_time_detail?: string;
    schedule_details_json?: string;
    sessions_per_week?: number;
    hours_per_week?: number;
  },
  day: string,
  shiftStart: string,
  shiftEnd: string,
  fallbackToDefaultShift = false,
  targetClassId?: string
): boolean {
  const sMin = timeToMinutes(shiftStart);
  const eMin = timeToMinutes(shiftEnd);
  if (eMin <= sMin) return false;
  return matchStudentShiftOnDay(student, day, sMin, eMin, {
    fallbackToDefaultShift,
    targetClassId,
  }).matched;
}

export function computePeakConcurrentOccupancy<T extends { id: string }>(
  windowStartMin: number,
  windowEndMin: number,
  items: Array<{ item: T; intervals: Array<{ startMin: number; endMin: number }> }>
): { peakCount: number; peakItems: T[] } {
  if (windowEndMin <= windowStartMin || items.length === 0) {
    return { peakCount: 0, peakItems: [] };
  }
  const points = new Set<number>([windowStartMin, windowEndMin]);
  for (const entry of items) {
    for (const iv of entry.intervals) {
      const s = Math.max(windowStartMin, iv.startMin);
      const e = Math.min(windowEndMin, iv.endMin);
      if (s < e) {
        points.add(s);
        points.add(e);
      }
    }
  }
  const sorted = Array.from(points).sort((a, b) => a - b);
  let peakCount = 0;
  let peakItems: T[] = [];

  for (let i = 0; i < sorted.length - 1; i++) {
    const segStart = sorted[i];
    const segEnd = sorted[i + 1];
    if (segEnd <= segStart) continue;
    const active: T[] = [];
    for (const entry of items) {
      if (entry.intervals.some((iv) => iv.startMin <= segStart && iv.endMin >= segEnd)) {
        active.push(entry.item);
      }
    }
    if (active.length > peakCount) {
      peakCount = active.length;
      peakItems = active;
    }
  }

  return { peakCount, peakItems };
}
