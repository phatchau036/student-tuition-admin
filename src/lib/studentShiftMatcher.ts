/**
 * studentShiftMatcher.ts — Đối chiếu khoảng giờ học của một học viên theo Thứ
 * dùng chung cho `shiftDetection.ts` (kiểm tra sĩ số đồng thời sweep-line,
 * sơ đồ ca học, điểm danh và cổng giáo viên).
 */

import { timeToMinutes } from "@/lib/tuition";
import type { DbRow } from "@/lib/types";
import {
  normalizeDayOfWeek,
  splitScheduleClauses,
  extractDaysFromScheduleClause,
  parseExplicitTimeRangeMinutes,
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
    registered_days?: string;
    study_time_detail?: string;
    schedule_details_json?: string;
  },
  day: string,
  shiftStartMin: number,
  shiftEndMin: number,
  options?: { fallbackToDefaultShift?: boolean }
): { intervals: StudentShiftInterval[]; hasExplicitSchedule: boolean } {
  const normalizedDay = normalizeDayOfWeek(day);

  // 1. Ưu tiên schedule_details_json (nguồn dữ liệu có cấu trúc chính xác nhất)
  if (student.schedule_details_json) {
    try {
      const items = JSON.parse(student.schedule_details_json);
      if (Array.isArray(items) && items.length > 0) {
        const matchedIntervals: StudentShiftInterval[] = [];
        const dayItems = items.filter(
          (it: DbRow) => it && normalizeDayOfWeek(String(it.day || "")) === normalizedDay
        );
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
            });
          }
        }
        return { intervals: mergeShiftIntervals(matchedIntervals), hasExplicitSchedule: true };
      }
    } catch {
      /* Bỏ qua JSON lỗi để fallback sang study_time_detail. */
    }
  }

  // 2. Kiểm tra study_time_detail (hỗ trợ cả 17h-18h, 18:00-19:30 và nhiều mệnh đề)
  if (student.study_time_detail) {
    const raw = student.study_time_detail.trim();
    if (raw && !raw.toLowerCase().includes("linh hoạt")) {
      const clauses = splitScheduleClauses(raw);
      const matchedIntervals: StudentShiftInterval[] = [];
      let anyClauseHasExplicitDay = false;
      let anyClauseMatchedDayWithTime = false;

      for (const clause of clauses) {
        const explicitDays = extractDaysFromScheduleClause(clause);
        if (explicitDays.length > 0) anyClauseHasExplicitDay = true;

        let clauseHasDay = false;
        if (explicitDays.length > 0) {
          clauseHasDay = explicitDays.includes(normalizedDay);
        } else if (student.registered_days) {
          const regDays = student.registered_days.split(/[,|;]+/).map((d) => normalizeDayOfWeek(d));
          if (regDays.includes(normalizedDay)) clauseHasDay = true;
        }

        if (clauseHasDay) {
          const parsedClause = parseExplicitTimeRangeMinutes(clause);
          if (parsedClause) {
            anyClauseMatchedDayWithTime = true;
            const clipStart = Math.max(shiftStartMin, parsedClause.startMin);
            const clipEnd = Math.min(shiftEndMin, parsedClause.endMin);
            if (clipStart < clipEnd) {
              matchedIntervals.push({
                startMin: clipStart,
                endMin: clipEnd,
                timeDetail: parsedClause.display,
              });
            }
          }
        }
      }

      if (matchedIntervals.length > 0 || anyClauseMatchedDayWithTime || anyClauseHasExplicitDay) {
        return { intervals: mergeShiftIntervals(matchedIntervals), hasExplicitSchedule: true };
      }
    }
  }

  // 3. Fallback: chỉ chạy khi học viên hoàn toàn chưa có giờ học cụ thể (chỉ có registered_days)
  if (student.registered_days) {
    const regDays = student.registered_days.split(/[,|;]+/).map((d) => normalizeDayOfWeek(d));
    if (regDays.includes(normalizedDay)) {
      if (options?.fallbackToDefaultShift) {
        const isWeekend = normalizedDay === "Thứ 7" || normalizedDay === "Chủ Nhật";
        const sMin = (isWeekend ? 9 : 18) * 60;
        const eMin = sMin + 90;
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
 * Kiểm tra xem học viên có lịch học giao thoa với khung giờ `[shiftStartMin, shiftEndMin]` vào `day` không.
 * - Khi học viên đã có lịch tường minh (`schedule_details_json` hoặc `study_time_detail`), tuyệt đối không
 *   rơi về fallback `registered_days` (tránh gán nhầm học viên `17h-18h` sang ca mặc định `18:00-19:30`).
 */
export function matchStudentShiftOnDay(
  student: {
    registered_days?: string;
    study_time_detail?: string;
    schedule_details_json?: string;
  },
  day: string,
  shiftStartMin: number,
  shiftEndMin: number,
  options?: { fallbackToDefaultShift?: boolean }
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
    registered_days?: string;
    study_time_detail?: string;
    schedule_details_json?: string;
  },
  day: string,
  shiftStart: string,
  shiftEnd: string,
  fallbackToDefaultShift = false
): boolean {
  const sMin = timeToMinutes(shiftStart);
  const eMin = timeToMinutes(shiftEnd);
  if (eMin <= sMin) return false;
  return matchStudentShiftOnDay(student, day, sMin, eMin, { fallbackToDefaultShift }).matched;
}

/**
 * Thuật toán sweep-line tính sĩ số đồng thời cực đại trong khoảng [windowStartMin, windowEndMin].
 * Không cộng dồn 2 nhóm học viên học 2 ca nối tiếp không gặp nhau (VD: 17:00-18:00 và 18:00-19:30).
 */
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
