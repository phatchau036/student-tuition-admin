/**
 * tuition/upcoming.ts — Sinh lịch sắp tới, nhận diện preset và giáo viên phụ trách.
 */
import type { DbRow } from "@/types/common";
import {
  doesScheduleDayMatch,
  normalizeDayOfWeek,
  parseExplicitTimeRangeMinutes,
  resolveFormScheduleEntries,
} from "../scheduleDetailParser";
import { getTodayDateStr } from "./dates";
import { timeToMinutes } from "./slots";
import { parseStudentScheduleSlots, type ParsedStudentSchedule } from "./schedule";
import { VI_WEEKDAYS } from "./constants";

export interface UpcomingLessonSession {
  id: string;
  date: string;
  dayName: string;
  timeRange: string;
  subjectName: string;
  teacherName?: string;
  isToday: boolean;
  isPast: boolean;
  isReported: boolean;
  makeupItem?: StudentMakeupItem;
}

export interface StudentMakeupItem {
  id: string;
  absence_date: string;
  status: string;
  makeup_date?: string;
  makeup_time?: string;
  absence_reason?: string;
}

export function generateUpcomingStudentSchedule(
  student: {
    schedule_details_json?: string;
    study_time_detail?: string;
    registered_days?: string;
    sessions_per_week?: number;
    subject_name?: string;
    teacher_name?: string;
    makeups?: Array<{
      id: string;
      absence_date: string;
      status: string;
      makeup_date?: string;
      makeup_time?: string;
      absence_reason?: string;
    }>;
  },
  daysAhead: number = 30,
  availableTeachers: Array<{ id: string; name: string }> = []
): UpcomingLessonSession[] {
  const parsedSlots = parseStudentScheduleSlots(student, availableTeachers);
  if (parsedSlots.length === 0) return [];

  const slotsByDay: Record<string, ParsedStudentSchedule[]> = {};
  for (const slot of parsedSlots) {
    const dayKey = normalizeDayOfWeek(slot.day);
    if (!dayKey) continue;
    if (!slotsByDay[dayKey]) slotsByDay[dayKey] = [];
    slotsByDay[dayKey].push(slot);
  }

  const makeupsMap = new Map<string, StudentMakeupItem>();
  if (Array.isArray(student.makeups)) {
    for (const m of student.makeups) {
      if (m.absence_date && m.status !== "cancelled") {
        makeupsMap.set(m.absence_date, m);
      }
    }
  }

  const results: UpcomingLessonSession[] = [];
  const todayIso = getTodayDateStr();
  const [tY, tM, tD] = todayIso.split("-").map(Number);

  for (let i = 0; i < daysAhead; i++) {
    const d = new Date(tY, (tM || 1) - 1, (tD || 1) + i);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const dayName = VI_WEEKDAYS[d.getDay()];

    const slots = slotsByDay[dayName];
    if (!slots || slots.length === 0) continue;

    for (const slot of slots) {
      const timeRange =
        slot.timeDetail ||
        (slot.hourSlot ? `${slot.hourSlot.replace("h", "")}:00` : "18:00 - 19:00");
      const subName = slot.subjectName || student.subject_name || "Lớp học";
      const existingMakeup = makeupsMap.get(iso);

      results.push({
        id: `${iso}_${timeRange.split("-")[0]?.trim() || "00:00"}`,
        date: iso,
        dayName,
        timeRange,
        subjectName: subName,
        teacherName: student.teacher_name,
        isToday: iso === todayIso,
        isPast: iso < todayIso,
        isReported: Boolean(existingMakeup),
        makeupItem: existingMakeup || undefined,
      });
    }
  }

  return results;
}

export function detectStudentPresetName(
  student: {
    schedule_preset_name?: string;
    registered_days?: string;
    study_time_detail?: string;
    schedule_details_json?: string;
    sessions_per_week?: number;
  },
  presets: Array<{ id: string; name: string; days?: string[] }> = []
): string {
  if (student.sessions_per_week !== undefined && Number(student.sessions_per_week) === 0) {
    return "";
  }

  let days: string[] = [];
  if (student.registered_days && student.registered_days.trim()) {
    days = Array.from(
      new Set(
        student.registered_days
          .split(/[,|;]+/)
          .map((d) => normalizeDayOfWeek(d))
          .filter(Boolean)
      )
    );
  }
  if (days.length === 0 && student.schedule_details_json) {
    try {
      const items = JSON.parse(student.schedule_details_json);
      if (Array.isArray(items)) {
        days = Array.from(
          new Set(items.map((i: DbRow) => normalizeDayOfWeek(String(i.day || ""))).filter(Boolean))
        );
      }
    } catch {
      /* Bỏ qua lỗi JSON */
    }
  }

  if (student.schedule_preset_name && student.schedule_preset_name.trim()) {
    const savedName = student.schedule_preset_name.trim();
    const matchedByName = presets.find((p) => p.name === savedName);
    if (!matchedByName || days.length === 0) {
      return savedName;
    }
    const pDays = (matchedByName.days || []).map((d) => normalizeDayOfWeek(d)).filter(Boolean);
    if (pDays.length === days.length && pDays.every((pd) => days.includes(pd))) {
      return savedName;
    }
  }

  if (presets.length > 0 && days.length > 0) {
    const matched = presets.find((p) => {
      const pDays = (Array.isArray(p.days) ? p.days : [])
        .map((d) => normalizeDayOfWeek(d))
        .filter(Boolean);
      if (pDays.length !== days.length) return false;
      return pDays.every((pd) => days.includes(pd));
    });
    if (matched) return matched.name;
  }

  const combined =
    `${student.registered_days || ""} ${student.study_time_detail || ""}`.toLowerCase();

  if (
    /t2[-_ ]*4[-_ ]*6/i.test(combined) ||
    (combined.includes("thứ 2") && combined.includes("thứ 4") && combined.includes("thứ 6"))
  ) {
    const evenPreset = presets.find(
      (p) => p.name.toLowerCase().includes("chẵn") || p.name.includes("2-4-6")
    );
    return evenPreset ? evenPreset.name : "Thứ chẵn (2-4-6)";
  }

  if (
    /t3[-_ ]*5[-_ ]*7/i.test(combined) ||
    (combined.includes("thứ 3") && combined.includes("thứ 5") && combined.includes("thứ 7"))
  ) {
    const oddPreset = presets.find(
      (p) => p.name.toLowerCase().includes("lẻ") || p.name.includes("3-5-7")
    );
    return oddPreset ? oddPreset.name : "Thứ lẻ (3-5-7)";
  }

  if (
    (combined.includes("thứ 7") || combined.includes("t7")) &&
    (combined.includes("chủ nhật") || combined.includes("cn"))
  ) {
    const weekendPreset = presets.find(
      (p) => p.name.toLowerCase().includes("cuối tuần") || p.name.includes("t7-cn")
    );
    return weekendPreset ? weekendPreset.name : "Cuối tuần (T7-CN)";
  }

  if (combined.includes("linh hoạt")) {
    return "Linh hoạt";
  }

  if (days.length > 0) {
    return days.map((d) => d.replace("Thứ ", "T").replace("Chủ Nhật", "CN")).join("-");
  }

  return "";
}

export function resolveStudentTeachers(
  student: {
    teacher_id?: string;
    teacher_name?: string;
    class_id?: string;
    class_teacher_id?: string;
    class_teacher_assignments_json?: string;
    study_time_detail?: string;
    schedule_details_json?: string;
    registered_days?: string;
    sessions_per_week?: number;
  },
  availableTeachers: Array<{ id: string; name: string }> = [],
  classesById?: Record<
    string,
    { id: string; name?: string; teacher_id?: string; teacher_assignments_json?: string }
  >
): {
  primaryTeacherId?: string;
  primaryTeacherName: string;
  allTeacherIds: string[];
  allTeacherNames: string[];
  teacherDisplay: string;
} {
  const teacherMap = new Map(availableTeachers.map((t) => [t.id, t.name]));
  const isUnscheduled =
    student.sessions_per_week !== undefined && Number(student.sessions_per_week) === 0;

  // Hỗ trợ ghi đè lớp theo từng buổi: gom giáo viên từ tất cả các lớp học sinh tham gia theo đúng Thứ/Giờ từng buổi
  if (!isUnscheduled && student.schedule_details_json && classesById) {
    try {
      const items = JSON.parse(student.schedule_details_json);
      const hasPerSessionClass =
        Array.isArray(items) &&
        items.some((it: DbRow) => {
          const cid = String(it?.class_id || "").trim();
          return Boolean(cid) && cid !== String(student.class_id || "").trim();
        });
      if (hasPerSessionClass) {
        const matchedIds: string[] = [];
        const matchedNames: string[] = [];
        const seenIds = new Set<string>();
        const seenNames = new Set<string>();
        const pushTeacher = (tid: string, fallbackName?: string) => {
          const name = (tid && teacherMap.get(tid)) || fallbackName || "";
          if (tid && !seenIds.has(tid)) {
            seenIds.add(tid);
            matchedIds.push(tid);
          }
          if (name && !seenNames.has(name)) {
            seenNames.add(name);
            matchedNames.push(name);
          }
        };

        for (const item of items as DbRow[]) {
          const day = normalizeDayOfWeek(String(item?.day || ""));
          const parsedItem = item?.start_time
            ? parseExplicitTimeRangeMinutes(
                `${item.start_time}${item.end_time ? ` - ${item.end_time}` : ""}`
              )
            : null;
          const startMin = parsedItem ? parsedItem.startMin : 18 * 60;
          const endMin = parsedItem ? parsedItem.endMin : 19 * 60 + 30;
          const effClassId =
            String(item?.class_id || "").trim() || String(student.class_id || "").trim();
          const clsMeta = effClassId ? classesById[effClassId] : undefined;
          let matchedInSlot = false;
          if (clsMeta?.teacher_assignments_json) {
            try {
              const assigns = JSON.parse(clsMeta.teacher_assignments_json);
              if (Array.isArray(assigns)) {
                for (const a of assigns as DbRow[]) {
                  if (day && !doesScheduleDayMatch(a.day, day)) continue;
                  if (a.start_time && a.end_time) {
                    const aStart = timeToMinutes(String(a.start_time));
                    const aEnd = timeToMinutes(String(a.end_time));
                    if (Math.max(startMin, aStart) >= Math.min(endMin, aEnd)) continue;
                  }
                  const tid = String(a.teacher_id || "").trim();
                  if (tid || a.teacher_name) {
                    pushTeacher(tid, a.teacher_name ? String(a.teacher_name) : undefined);
                    matchedInSlot = true;
                  }
                }
              }
            } catch {
              /* fallback below */
            }
          }
          if (!matchedInSlot && clsMeta?.teacher_id) {
            pushTeacher(String(clsMeta.teacher_id));
          }
        }
        if (matchedNames.length > 0) {
          return {
            primaryTeacherId: matchedIds[0] || undefined,
            primaryTeacherName: matchedNames[0],
            allTeacherIds: matchedIds,
            allTeacherNames: matchedNames,
            teacherDisplay: matchedNames.join(" & "),
          };
        }
      }
    } catch {
      /* Bỏ qua JSON lỗi */
    }
  }

  if (student.class_teacher_assignments_json) {
    try {
      const assignments = JSON.parse(student.class_teacher_assignments_json);
      if (Array.isArray(assignments) && assignments.length > 0) {
        const studentSlots: Array<{ day: string; startMin: number; endMin: number }> = [];
        if (!isUnscheduled && student.schedule_details_json) {
          try {
            const items = JSON.parse(student.schedule_details_json);
            if (Array.isArray(items)) {
              for (const item of items as DbRow[]) {
                const day = normalizeDayOfWeek(String(item.day || ""));
                const parsedItem = item.start_time
                  ? parseExplicitTimeRangeMinutes(
                      `${item.start_time}${item.end_time ? ` - ${item.end_time}` : ""}`
                    )
                  : null;
                if (day || parsedItem) {
                  studentSlots.push({
                    day,
                    startMin: parsedItem ? parsedItem.startMin : 18 * 60,
                    endMin: parsedItem ? parsedItem.endMin : 19 * 60 + 30,
                  });
                }
              }
            }
          } catch {
            /* Bỏ qua lỗi JSON */
          }
        }

        if (!isUnscheduled && studentSlots.length === 0) {
          const fallbackDays = (student.registered_days || "")
            .split(/[,|;]+/)
            .map((d) => normalizeDayOfWeek(d))
            .filter(Boolean);
          const resolved = resolveFormScheduleEntries({
            sessionTimeStr: student.study_time_detail || "",
            fallbackDays,
          });
          for (const entry of resolved.entries) {
            studentSlots.push({
              day: entry.day,
              startMin: entry.startMin,
              endMin: entry.endMin,
            });
          }
        }

        const hasExplicitSlots = studentSlots.length > 0;
        const matched = hasExplicitSlots
          ? assignments.filter((a: DbRow) =>
              studentSlots.some((slot) => {
                const matchDay = !slot.day || doesScheduleDayMatch(a.day, slot.day);
                if (!matchDay) return false;
                if (!a.start_time || !a.end_time) return true;
                const aStart = timeToMinutes(String(a.start_time));
                const aEnd = timeToMinutes(String(a.end_time));
                return Math.max(slot.startMin, aStart) < Math.min(slot.endMin, aEnd);
              })
            )
          : isUnscheduled
            ? []
            : assignments;

        if (matched.length > 0) {
          const names = Array.from(
            new Set(
              matched
                .map((a: DbRow) => teacherMap.get(String(a.teacher_id || "")) || a.teacher_name)
                .filter(Boolean)
            )
          ) as string[];
          const ids = Array.from(
            new Set(matched.map((a: DbRow) => String(a.teacher_id || "")).filter(Boolean))
          );

          if (names.length > 0) {
            return {
              primaryTeacherId: String(matched[0].teacher_id || "") || undefined,
              primaryTeacherName: names[0],
              allTeacherIds: ids,
              allTeacherNames: names,
              teacherDisplay: names.join(" & "),
            };
          }
        }
      }
    } catch {
      /* Bỏ qua lỗi JSON */
    }
  }

  // Fallback qua class_teacher_id (giáo viên chủ nhiệm lớp nếu có)
  if (student.class_teacher_id && teacherMap.has(student.class_teacher_id)) {
    const tName = teacherMap.get(student.class_teacher_id)!;
    return {
      primaryTeacherId: student.class_teacher_id,
      primaryTeacherName: tName,
      allTeacherIds: [student.class_teacher_id],
      allTeacherNames: [tName],
      teacherDisplay: tName,
    };
  }

  if (student.teacher_id && teacherMap.has(student.teacher_id)) {
    const tName = teacherMap.get(student.teacher_id)!;
    return {
      primaryTeacherId: student.teacher_id,
      primaryTeacherName: tName,
      allTeacherIds: [student.teacher_id],
      allTeacherNames: [tName],
      teacherDisplay: tName,
    };
  }

  if (student.teacher_name && student.teacher_name !== "Chưa gán GV") {
    return {
      primaryTeacherId: student.teacher_id,
      primaryTeacherName: student.teacher_name,
      allTeacherIds: student.teacher_id ? [student.teacher_id] : [],
      allTeacherNames: [student.teacher_name],
      teacherDisplay: student.teacher_name,
    };
  }

  return {
    primaryTeacherId: undefined,
    primaryTeacherName: "Chưa gán GV",
    allTeacherIds: [],
    allTeacherNames: [],
    teacherDisplay: "Chưa gán GV",
  };
}
