/**
 * tuition/schedule.ts — Phân tích lịch học của học sinh cho Sơ đồ ma trận lớp, Lịch sắp tới & Import Excel.
 */
import type { DbRow } from "@/types/common";
import {
  doesScheduleDayMatch,
  extractDaysFromScheduleClause,
  normalizeDayOfWeek,
  parseExplicitTimeRangeMinutes,
  resolveFormScheduleEntries,
  splitScheduleClauses,
} from "../scheduleDetailParser";

export interface ParsedStudentSchedule {
  day: string;
  hourSlot: string;
  timeDetail: string;
  classId?: string;
  className?: string;
  subjectName?: string;
  detectedTeacherId?: string;
  matchedTeacherIds?: string[];
  startTime?: string;
  endTime?: string;
  durationMinutes?: number;
  coveredHours?: string[];
}

export interface ClassTeacherMeta {
  id: string;
  name?: string;
  teacher_id?: string;
  teacher_assignments_json?: string;
}

function calculateCoveredHourSlots(startMin: number, endMin: number): string[] {
  const safeEnd = endMin > startMin ? endMin : Math.min(23 * 60 + 59, startMin + 60);
  const hours: string[] = [];
  for (let h = 0; h < 24; h++) {
    const slotStart = h * 60;
    const slotEnd = (h + 1) * 60;
    if (Math.max(startMin, slotStart) < Math.min(safeEnd, slotEnd)) {
      hours.push(`${String(h).padStart(2, "0")}h`);
    }
  }
  const startH = Math.floor(startMin / 60);
  return hours.length > 0 ? hours : [`${String(startH).padStart(2, "0")}h`];
}

function detectSubjectInText(seg: string): string | undefined {
  if (!seg) return undefined;
  if (/guitar/i.test(seg)) return "Guitar";
  if (/piano/i.test(seg)) return "Piano";
  if (/organ/i.test(seg)) return "Organ";
  if (/thanh nhạc|vocal/i.test(seg)) return "Thanh nhạc";
  if (/trống|drum/i.test(seg)) return "Trống";
  return undefined;
}

export function parseStudentScheduleSlots(
  student: {
    class_id?: string;
    schedule_details_json?: string;
    study_time_detail?: string;
    registered_days?: string;
    time_slot_name?: string;
    time_slot_desc?: string;
    status_note?: string;
    class_teacher_assignments_json?: string;
    sessions_per_week?: number;
    hours_per_week?: number;
  },
  availableTeachers: Array<{ id: string; name: string }> = [],
  classesById?: Record<string, ClassTeacherMeta>
): ParsedStudentSchedule[] {
  const results: ParsedStudentSchedule[] = [];

  if (student.sessions_per_week !== undefined && Number(student.sessions_per_week) === 0) {
    return [];
  }

  const detectTeacher = (text: string): string | undefined => {
    if (!text || availableTeachers.length === 0) return undefined;
    const clean = text.toLowerCase().trim();
    for (const tc of availableTeachers) {
      const tcName = tc.name.toLowerCase().trim();
      if (clean === tcName) return tc.id;
      const words = tcName.split(/\s+/).filter((w) => !["thầy", "cô"].includes(w));
      const mainName = words[words.length - 1];
      if (tcName.length >= 2 && clean.includes(tcName)) return tc.id;
      if (mainName && mainName.length >= 3 && clean.includes(mainName)) return tc.id;
      if (
        (mainName === "phonk" || mainName === "phong") &&
        (clean.includes("phong") || clean.includes("phonk"))
      ) {
        return tc.id;
      }
    }
    return undefined;
  };

  const findClassTeachersForSlot = (
    day: string,
    slotStartMin: number,
    slotEndMin: number,
    overrideClassId?: string
  ): string[] => {
    const effClassId = overrideClassId || student.class_id || "";
    const meta = effClassId && classesById ? classesById[effClassId] : undefined;
    const rawAssignments =
      meta?.teacher_assignments_json !== undefined
        ? meta.teacher_assignments_json
        : !overrideClassId || overrideClassId === student.class_id
          ? student.class_teacher_assignments_json
          : undefined;
    if (rawAssignments) {
      try {
        const assignments = JSON.parse(rawAssignments);
        if (Array.isArray(assignments) && assignments.length > 0) {
          const toMin = (t: string) => {
            const [h, m] = String(t || "0:0")
              .split(":")
              .map(Number);
            return (h || 0) * 60 + (m || 0);
          };
          const effectiveEnd = slotEndMin > slotStartMin ? slotEndMin : slotStartMin + 60;
          const matched = assignments.filter((a: DbRow) => {
            if (!doesScheduleDayMatch(a.day, day)) return false;
            if (!a.start_time || !a.end_time) return true;
            return (
              Math.max(slotStartMin, toMin(a.start_time)) <
              Math.min(effectiveEnd, toMin(a.end_time))
            );
          });
          const ids = matched.map((m: DbRow) => String(m.teacher_id || "")).filter(Boolean);
          if (ids.length > 0) return ids;
        }
      } catch {
        /* fallback below */
      }
    }
    return meta?.teacher_id ? [String(meta.teacher_id)] : [];
  };

  const detectedTeacherFromNote = detectTeacher(
    `${student.study_time_detail || ""} ${student.status_note || ""}`
  );

  // Ưu tiên 1: Đọc từ schedule_details_json nếu có dữ liệu hợp lệ
  if (student.schedule_details_json) {
    try {
      const items = JSON.parse(student.schedule_details_json);
      if (Array.isArray(items) && items.length > 0) {
        for (const item of items) {
          const normalizedDay = normalizeDayOfWeek(String(item?.day || ""));
          if (!normalizedDay) continue;
          const rawStart = String(item.start_time || "").trim();
          const rawEnd = String(item.end_time || "").trim();
          const parsedRange = parseExplicitTimeRangeMinutes(
            rawEnd ? `${rawStart} - ${rawEnd}` : rawStart
          );
          const singleStart = !parsedRange ? parseExplicitTimeRangeMinutes(rawStart) : null;
          const range = parsedRange || singleStart;

          const sMin = range ? range.startMin : 18 * 60;
          const eMin = range ? range.endMin : 19 * 60;
          const startH = Math.floor(sMin / 60);
          const startM = sMin % 60;
          const endH = Math.floor(eMin / 60);
          const endM = eMin % 60;
          const startStr = `${String(startH).padStart(2, "0")}:${String(startM).padStart(2, "0")}`;
          const endStr = `${String(endH).padStart(2, "0")}:${String(endM).padStart(2, "0")}`;

          const slotHourStr = `${String(startH).padStart(2, "0")}h`;
          const effClassId =
            (item?.class_id && String(item.class_id).trim()) || student.class_id || undefined;
          const classTeachers = findClassTeachersForSlot(normalizedDay, sMin, eMin, effClassId);
          const covered = calculateCoveredHourSlots(sMin, eMin);

          results.push({
            day: normalizedDay,
            hourSlot: slotHourStr,
            timeDetail: `${startStr} - ${endStr}`,
            classId: effClassId,
            className: effClassId && classesById?.[effClassId]?.name,
            detectedTeacherId: detectedTeacherFromNote || classTeachers[0],
            matchedTeacherIds: classTeachers.length > 0 ? classTeachers : undefined,
            startTime: startStr,
            endTime: endStr,
            durationMinutes: Math.max(30, eMin - sMin),
            coveredHours: covered,
          });
        }
        if (results.length > 0) return results;
      }
    } catch {
      /* Bỏ qua JSON lỗi để fallback sang study_time_detail + registered_days. */
    }
  }

  // Ưu tiên 2 & 3: Hợp nhất study_time_detail và registered_days qua resolveFormScheduleEntries
  const rawText = (student.study_time_detail || "").trim();
  const fallbackDays = (student.registered_days || "")
    .split(/[,|;]+/)
    .map((d) => normalizeDayOfWeek(d))
    .filter(Boolean);

  const isFlexibleOnly = rawText.toLowerCase().includes("linh hoạt") && fallbackDays.length === 0;
  if (!isFlexibleOnly && (rawText || fallbackDays.length > 0)) {
    const clauses =
      rawText && !rawText.toLowerCase().includes("linh hoạt") ? splitScheduleClauses(rawText) : [];
    const fallbackSessionHours =
      fallbackDays.length > 0 && student.hours_per_week
        ? Math.max(0.5, Number(student.hours_per_week) / fallbackDays.length)
        : 1.5;

    const resolved = resolveFormScheduleEntries({
      sessionTimeStr: rawText.toLowerCase().includes("linh hoạt") ? "" : rawText,
      fallbackDays,
      fallbackSessionHours,
    });

    for (const entry of resolved.entries) {
      const matchingClause = clauses.find((cl) =>
        extractDaysFromScheduleClause(cl).includes(entry.day)
      );
      const segText = matchingClause || rawText;
      const segSubject = detectSubjectInText(segText);
      const teacherInSeg = detectTeacher(segText) || detectedTeacherFromNote;
      const classTeachers = findClassTeachersForSlot(entry.day, entry.startMin, entry.endMin);
      const startH = Math.floor(entry.startMin / 60);

      results.push({
        day: entry.day,
        hourSlot: `${String(startH).padStart(2, "0")}h`,
        timeDetail: entry.display,
        classId: student.class_id || undefined,
        className: student.class_id && classesById?.[student.class_id]?.name,
        subjectName: segSubject,
        detectedTeacherId: teacherInSeg || classTeachers[0],
        matchedTeacherIds: classTeachers.length > 0 ? classTeachers : undefined,
        startTime: entry.startTime,
        endTime: entry.endTime,
        durationMinutes: Math.max(30, entry.endMin - entry.startMin),
        coveredHours: calculateCoveredHourSlots(entry.startMin, entry.endMin),
      });
    }
  }

  return results;
}

export function parseStudyTimeToSchedule(raw?: string): {
  registered_days: string;
  sessions_per_week: number;
  hours_per_week: number;
  schedule_details_json: string;
} | null {
  if (!raw || typeof raw !== "string") return null;
  const str = raw.trim();
  if (!str || str.toLowerCase().includes("linh hoạt")) return null;

  const resolved = resolveFormScheduleEntries({ sessionTimeStr: str, fallbackDays: [] });
  if (!resolved.hasExplicitDays || resolved.entries.length === 0) return null;

  const scheduleItems = resolved.entries.map((entry, idx) => ({
    id: String(idx + 1),
    day: entry.day,
    start_time: entry.startTime,
    end_time: entry.endTime,
    hours: entry.hours,
  }));

  return {
    registered_days: resolved.effectiveDays.join(", "),
    sessions_per_week: resolved.totalSessions,
    hours_per_week: resolved.totalHoursPerWeek,
    schedule_details_json: JSON.stringify(scheduleItems),
  };
}
