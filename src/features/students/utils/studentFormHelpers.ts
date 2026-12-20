/**
 * studentFormHelpers.ts — Khởi tạo & chuẩn hóa lịch học trong `StudentFormModal`
 * cho cả chế độ Tạo mới và Chỉnh sửa (tránh lệch dữ liệu lịch hoặc khóa lưu sai trong lớp đầy).
 */

import type { ClassRoom, DbRow, SchedulePreset, Student } from "@/lib/types";
import {
  DAYS_ORDER_MAP,
  doesScheduleDayMatch,
  normalizeDayOfWeek,
  resolveFormScheduleEntries,
  sanitizeStudyTimeDetail,
} from "@/lib/scheduleDetailParser";
import { extractPerSessionClassOverrides } from "@/lib/studentShiftMatcher";

export const FALLBACK_SCHEDULE_PRESETS: SchedulePreset[] = [
  {
    id: "preset-even",
    name: "Thứ chẵn (2-4-6)",
    days: ["Thứ 2", "Thứ 4", "Thứ 6"],
    hours_per_session: 1.5,
    default_start_time: "18:00",
    is_default: true,
  },
  {
    id: "preset-odd",
    name: "Thứ lẻ (3-5-7)",
    days: ["Thứ 3", "Thứ 5", "Thứ 7"],
    hours_per_session: 1.5,
    default_start_time: "18:00",
    is_default: false,
  },
  {
    id: "preset-weekend",
    name: "Cuối tuần (T7-CN)",
    days: ["Thứ 7", "Chủ Nhật"],
    hours_per_session: 2.0,
    default_start_time: "09:00",
    is_default: false,
  },
];

export function normalizeHm(value: unknown): string {
  const match = String(value || "").match(/(\d{1,2})\s*:\s*(\d{2})/);
  if (!match) return "";
  const h = Math.min(23, Math.max(0, parseInt(match[1], 10) || 0));
  const m = Math.min(59, Math.max(0, parseInt(match[2], 10) || 0));
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function hmToMinutes(value: string): number {
  const [h, m] = value.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function calculateDurationHours(start: string, end: string): number {
  if (!start || !end) return 1;
  const diffMinutes = hmToMinutes(end) - hmToMinutes(start);
  return Math.max(0.5, Math.round((diffMinutes / 60) * 10) / 10);
}

export function buildTimeRangeWithDuration(startHm: string, hoursPerSession: number): string {
  const cleanStart = normalizeHm(startHm) || "18:00";
  const startMin = hmToMinutes(cleanStart);
  const endMin = Math.min(23 * 60 + 59, startMin + Math.max(30, Math.round(hoursPerSession * 60)));
  const eH = Math.floor(endMin / 60);
  const eM = endMin % 60;
  return `${cleanStart} - ${String(eH).padStart(2, "0")}:${String(eM).padStart(2, "0")}`;
}

export function extractClassDefaultSchedule(cls?: ClassRoom): {
  days: string[];
  timeRange: string;
  hours: number;
} | null {
  if (!cls?.schedule_json) return null;
  try {
    const parsed: unknown = JSON.parse(cls.schedule_json);
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    const items = (parsed as DbRow[]).filter((it) => it && it.day);
    if (items.length === 0) return null;
    const days = Array.from(
      new Set(items.map((it) => normalizeDayOfWeek(String(it.day || ""))).filter(Boolean))
    ).sort((a, b) => (DAYS_ORDER_MAP[a] || 99) - (DAYS_ORDER_MAP[b] || 99));
    if (days.length === 0) return null;
    const firstStart = normalizeHm(items[0].start_time) || "18:00";
    const firstEnd = normalizeHm(items[0].end_time);
    const timeRange =
      firstStart && firstEnd && hmToMinutes(firstEnd) > hmToMinutes(firstStart)
        ? `${firstStart} - ${firstEnd}`
        : buildTimeRangeWithDuration(firstStart, 1.5);
    const [s, e] = timeRange.split("-").map((p) => p.trim());
    return {
      days,
      timeRange,
      hours: calculateDurationHours(s, e),
    };
  } catch {
    return null;
  }
}

export interface InitialFormScheduleState {
  selectedDays: string[];
  sessionHours: number;
  fixedSessionTime: string;
  selectedPresetId: string | null;
  selectedPresetName: string;
  sessionClassOverrides: Record<string, string>;
}

export function buildEditScheduleState(
  studentToEdit: Student,
  effectivePresets: SchedulePreset[]
): InitialFormScheduleState {
  if (studentToEdit.sessions_per_week === 0) {
    return {
      selectedDays: [],
      sessionHours: 1.5,
      fixedSessionTime: sanitizeStudyTimeDetail(studentToEdit.study_time_detail),
      selectedPresetId: null,
      selectedPresetName: "",
      sessionClassOverrides: {},
    };
  }

  let jsonItems: Array<{ day: string; startTime: string; endTime: string; hours: number }> = [];
  if (studentToEdit.schedule_details_json) {
    try {
      const rawItems = JSON.parse(studentToEdit.schedule_details_json);
      if (Array.isArray(rawItems)) {
        jsonItems = (rawItems as DbRow[])
          .map((it) => {
            const day = normalizeDayOfWeek(String(it?.day || ""));
            const startTime = normalizeHm(it?.start_time);
            const endTime = normalizeHm(it?.end_time);
            if (!day || !startTime || !endTime || hmToMinutes(endTime) <= hmToMinutes(startTime)) {
              return null;
            }
            return {
              day,
              startTime,
              endTime,
              hours: Number(it?.hours) || calculateDurationHours(startTime, endTime),
            };
          })
          .filter(
            (x): x is { day: string; startTime: string; endTime: string; hours: number } =>
              x !== null
          );
      }
    } catch {
      jsonItems = [];
    }
  }

  const regDaysFromText = studentToEdit.registered_days
    ? Array.from(
        new Set(
          studentToEdit.registered_days
            .split(/[,|;]+/)
            .map((d) => normalizeDayOfWeek(d))
            .filter(Boolean)
        )
      ).sort((a, b) => (DAYS_ORDER_MAP[a] || 99) - (DAYS_ORDER_MAP[b] || 99))
    : [];

  const rawTimeDetail = sanitizeStudyTimeDetail(studentToEdit.study_time_detail);

  let selectedDays = regDaysFromText;
  if (selectedDays.length === 0 && jsonItems.length > 0) {
    selectedDays = Array.from(new Set(jsonItems.map((it) => it.day))).sort(
      (a, b) => (DAYS_ORDER_MAP[a] || 99) - (DAYS_ORDER_MAP[b] || 99)
    );
  }

  let sessionHours =
    selectedDays.length > 0 && studentToEdit.hours_per_week
      ? Math.max(
          0.5,
          Math.round((Number(studentToEdit.hours_per_week) / selectedDays.length) * 10) / 10
        )
      : jsonItems.length > 0
        ? Math.max(
            0.5,
            Math.round((jsonItems.reduce((s, it) => s + it.hours, 0) / jsonItems.length) * 10) / 10
          )
        : 1.5;

  let fixedSessionTime = rawTimeDetail;
  if (!fixedSessionTime) {
    if (jsonItems.length > 0) {
      const uniqueRanges = Array.from(
        new Set(jsonItems.map((it) => `${it.startTime} - ${it.endTime}`))
      );
      if (uniqueRanges.length === 1) {
        fixedSessionTime = uniqueRanges[0];
      } else {
        fixedSessionTime = jsonItems
          .map((it) => `${it.day}: ${it.startTime} - ${it.endTime}`)
          .join(" | ");
      }
    } else if (selectedDays.length > 0) {
      const allWeekend = selectedDays.every((d) => d === "Thứ 7" || d === "Chủ Nhật");
      fixedSessionTime = buildTimeRangeWithDuration(allWeekend ? "09:00" : "18:00", sessionHours);
    }
  }

  const effectiveResolved = resolveFormScheduleEntries({
    sessionTimeStr: fixedSessionTime,
    fallbackDays: selectedDays,
    fallbackSessionHours: sessionHours,
  });
  if (effectiveResolved.entries.length > 0) {
    selectedDays = effectiveResolved.effectiveDays;
    sessionHours = effectiveResolved.avgHoursPerSession;
  }

  const matchedPreset = effectivePresets.find((p) => {
    const pDays = (p.days || []).map((d) => normalizeDayOfWeek(d)).filter(Boolean);
    return pDays.length === selectedDays.length && pDays.every((d) => selectedDays.includes(d));
  });

  return {
    selectedDays,
    sessionHours,
    fixedSessionTime,
    selectedPresetId: matchedPreset?.id || null,
    selectedPresetName: matchedPreset?.name || "",
    sessionClassOverrides: extractPerSessionClassOverrides(
      studentToEdit.schedule_details_json,
      studentToEdit.class_id
    ),
  };
}

export function buildCreateScheduleState(params: {
  initialDay?: string;
  initialStartTime?: string;
  initialClassObj?: ClassRoom;
  effectivePresets: SchedulePreset[];
}): InitialFormScheduleState {
  const { initialDay, initialStartTime, initialClassObj, effectivePresets } = params;

  if (!initialDay && initialClassObj) {
    const classSched = extractClassDefaultSchedule(initialClassObj);
    if (classSched) {
      const matchedPreset = effectivePresets.find((p) => {
        const pDays = (p.days || []).map((d) => normalizeDayOfWeek(d)).filter(Boolean);
        return (
          pDays.length === classSched.days.length && pDays.every((d) => classSched.days.includes(d))
        );
      });
      return {
        selectedDays: classSched.days,
        sessionHours: classSched.hours,
        fixedSessionTime: classSched.timeRange,
        selectedPresetId: matchedPreset?.id || null,
        selectedPresetName: matchedPreset?.name || "",
        sessionClassOverrides: {},
      };
    }
  }

  const defaultPreset = effectivePresets.find((p) => p.is_default) || effectivePresets[0];
  if (defaultPreset && !initialDay) {
    const days =
      defaultPreset.days && defaultPreset.days.length > 0
        ? defaultPreset.days.map((d) => normalizeDayOfWeek(d)).filter(Boolean)
        : ["Thứ 2", "Thứ 4", "Thứ 6"];
    const hPerSession = defaultPreset.hours_per_session || 1.5;
    return {
      selectedDays: days,
      sessionHours: hPerSession,
      fixedSessionTime: buildTimeRangeWithDuration(
        defaultPreset.default_start_time || "18:00",
        hPerSession
      ),
      selectedPresetId: defaultPreset.id,
      selectedPresetName: defaultPreset.name,
      sessionClassOverrides: {},
    };
  }

  const targetDay = normalizeDayOfWeek(initialDay || "Thứ 2") || "Thứ 2";
  const clickedHm = normalizeHm(initialStartTime);
  let startH = clickedHm || "18:00";
  let endH = "";

  if (initialClassObj) {
    const clickedMin = hmToMinutes(startH);
    const windowEnd = clickedMin + 60;

    if (initialClassObj.teacher_assignments_json) {
      try {
        const parsed: unknown = JSON.parse(initialClassObj.teacher_assignments_json);
        if (Array.isArray(parsed)) {
          const assignment = (parsed as DbRow[]).find((item) => {
            if (!item || typeof item !== "object") return false;
            if (!doesScheduleDayMatch(item.day, targetDay)) return false;
            const sStart = normalizeHm(item.start_time);
            const sEnd = normalizeHm(item.end_time);
            if (!sStart || !sEnd) return false;
            return clickedHm
              ? Math.max(clickedMin, hmToMinutes(sStart)) < Math.min(windowEnd, hmToMinutes(sEnd))
              : true;
          });
          if (assignment) {
            const sStart = normalizeHm(assignment.start_time);
            const sEnd = normalizeHm(assignment.end_time);
            if (sStart && sEnd && hmToMinutes(sEnd) > hmToMinutes(sStart)) {
              startH = sStart;
              endH = sEnd;
            }
          }
        }
      } catch {
        /* Bỏ qua lỗi JSON */
      }
    }

    if (!endH && initialClassObj.schedule_json) {
      try {
        const parsed: unknown = JSON.parse(initialClassObj.schedule_json);
        if (Array.isArray(parsed)) {
          const dayItem = (parsed as DbRow[]).find(
            (p) => p && typeof p === "object" && doesScheduleDayMatch(p.day, targetDay)
          );
          if (dayItem) {
            const cStart = normalizeHm(dayItem.start_time);
            const cEnd = normalizeHm(dayItem.end_time);
            if (cStart && cEnd && hmToMinutes(cEnd) > hmToMinutes(cStart)) {
              if (
                !clickedHm ||
                Math.max(clickedMin, hmToMinutes(cStart)) < Math.min(windowEnd, hmToMinutes(cEnd))
              ) {
                startH = cStart;
                endH = cEnd;
              }
            }
          }
        }
      } catch {
        /* Bỏ qua lỗi JSON */
      }
    }
  }

  const timeRange = endH ? `${startH} - ${endH}` : buildTimeRangeWithDuration(startH, 1.0);
  const [finalS, finalE] = timeRange.split("-").map((s) => s.trim());

  return {
    selectedDays: [targetDay],
    sessionHours: calculateDurationHours(finalS, finalE),
    fixedSessionTime: timeRange,
    selectedPresetId: null,
    selectedPresetName: "",
    sessionClassOverrides: {},
  };
}
