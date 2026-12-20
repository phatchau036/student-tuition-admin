import { doesScheduleDayMatch } from "@/lib/scheduleDetailParser";
import { formatScheduleCompact } from "@/lib/shiftDetection";
import {
  computePeakConcurrentOccupancy,
  getStudentEffectiveClassIds,
  getStudentShiftIntervalsOnDay,
} from "@/lib/studentShiftMatcher";
import {
  DAYS_OF_WEEK,
  type ClassRoom,
  type ClassScheduleItem,
  type ClassTeacherAssignment,
  type Student,
  type Teacher,
} from "@/lib/types";

export const COLOR_PRESETS = [
  { val: "indigo", name: "Chàm", bg: "bg-indigo-600" },
  { val: "emerald", name: "Ngọc", bg: "bg-emerald-600" },
  { val: "amber", name: "Hổ phách", bg: "bg-amber-600" },
  { val: "rose", name: "Hoa hồng", bg: "bg-rose-600" },
  { val: "purple", name: "Tím Huế", bg: "bg-purple-600" },
  { val: "sky", name: "Da trời", bg: "bg-sky-600" },
] as const;

export function getColorMeta(colorVal?: string) {
  return COLOR_PRESETS.find((c) => c.val === colorVal) || COLOR_PRESETS[0];
}

export function doesDayMatchAssignment(taDay: string | undefined, targetDay: string): boolean {
  if (!taDay || taDay === "Tất cả các ngày") return true;
  return doesScheduleDayMatch(taDay, targetDay);
}

export function parseClassSchedule(scheduleJson?: string): ClassScheduleItem[] {
  if (!scheduleJson) return [];
  try {
    const parsed = JSON.parse(scheduleJson);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function parseTeacherAssignments(cls: ClassRoom): ClassTeacherAssignment[] {
  if (cls.teacher_assignments_json) {
    try {
      const parsed = JSON.parse(cls.teacher_assignments_json);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch {
      /* Bỏ qua JSON lỗi để fallback sang teacher_id đơn lẻ nếu có. */
    }
  }
  if (cls.teacher_id) {
    return [
      {
        id: "ta-fallback",
        teacher_id: cls.teacher_id,
        teacher_name: cls.teacher_name,
        day: "Tất cả các ngày",
        start_time: "17:00",
        end_time: "20:00",
        role: "Đứng lớp chính",
      },
    ];
  }
  return [];
}

export interface ShiftSlotMetric {
  key: string;
  dayLabel: string;
  startTime: string;
  endTime: string;
  teacherId: string;
  teacherName: string;
  teacherSpecialty: string;
  isMissingTeacher: boolean;
  role?: string;
  studentCount: number;
  maxStudents: number;
  percent: number;
  isFull: boolean;
  isCrowded: boolean;
}

export interface DayShiftGroup {
  dayName: string;
  shifts: ShiftSlotMetric[];
}

export interface TeacherShiftGroup {
  key: string;
  teacherId: string;
  teacherName: string;
  teacherSpecialty: string;
  isMissingTeacher: boolean;
  shifts: ShiftSlotMetric[];
}

export interface ClassTeacherSummary {
  key: string;
  id: string;
  name: string;
  specialty: string;
  isMissing: boolean;
}

export interface ClassSummaryMetric {
  cls: ClassRoom;
  maxStudents: number;
  scheduleItems: ClassScheduleItem[];
  compactSchedule: string[];
  assignments: ClassTeacherAssignment[];
  uniqueTeachers: ClassTeacherSummary[];
  hasMissingTeacher: boolean;
  enrolledStudents: Student[];
  studentCount: number;
  shiftCount: number;
  shiftsByDay: DayShiftGroup[];
  shiftsByTeacher: TeacherShiftGroup[];
  peakCount: number;
  peakPercent: number;
  hasFullShift: boolean;
  hasCrowdedShift: boolean;
  hasAvailableShift: boolean;
  searchText: string;
}

function parseTimeToMinutes(value: string | undefined, fallbackMin: number): number {
  if (!value) return fallbackMin;
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return fallbackMin;
  return Number(match[1]) * 60 + Number(match[2]);
}

function countStudentsInShiftOnDay(
  classStudents: Student[],
  ta: ClassTeacherAssignment,
  dayName: string,
  targetClassId: string
): number {
  const taStart = parseTimeToMinutes(ta.start_time, 0);
  const taEnd = parseTimeToMinutes(ta.end_time, 23 * 60 + 59);
  if (taEnd <= taStart) return 0;

  const occupancyItems: Array<{
    item: { id: string };
    intervals: Array<{ startMin: number; endMin: number }>;
  }> = [];

  for (const st of classStudents) {
    const { intervals } = getStudentShiftIntervalsOnDay(st, dayName, taStart, taEnd, {
      fallbackToDefaultShift: true,
      targetClassId,
    });
    if (intervals.length > 0) {
      occupancyItems.push({ item: { id: st.id }, intervals });
    }
  }

  return computePeakConcurrentOccupancy(taStart, taEnd, occupancyItems).peakCount;
}

function countPeakStudentsForAssignment(
  classStudents: Student[],
  ta: ClassTeacherAssignment,
  openDays: string[],
  targetClassId: string
): number {
  const daysToCheck = openDays.filter((d) => doesDayMatchAssignment(ta.day, d));
  const targetDays =
    daysToCheck.length > 0
      ? daysToCheck
      : DAYS_OF_WEEK.filter((d) => doesDayMatchAssignment(ta.day, d));
  let peak = 0;
  for (const dayName of targetDays) {
    const c = countStudentsInShiftOnDay(classStudents, ta, dayName, targetClassId);
    if (c > peak) peak = c;
  }
  return peak;
}

function resolveTeacherMeta(
  ta: ClassTeacherAssignment,
  teacherMap: Map<string, Teacher>
): { id: string; name: string; specialty: string; isMissing: boolean } {
  const tcObj = ta.teacher_id ? teacherMap.get(ta.teacher_id) : undefined;
  const isMissing = !tcObj;
  const name =
    tcObj?.name || ta.teacher_name || (ta.teacher_id ? "GV cũ (cần gán lại)" : "Chưa chọn GV");
  return {
    id: ta.teacher_id || "",
    name,
    specialty: tcObj?.specialty || "",
    isMissing,
  };
}

/** Tính toán trước toàn bộ chỉ số lớp học (lịch, giáo viên, tải từng ca) cho danh sách lớp lớn. */
export function buildClassMetrics(
  classes: ClassRoom[],
  teachers: Teacher[],
  students: Student[],
  crowdedThreshold = 80
): ClassSummaryMetric[] {
  const teacherMap = new Map<string, Teacher>(teachers.map((t) => [t.id, t]));
  const studentsByClass = new Map<string, Student[]>();

  for (const st of students) {
    if (st.status === "dropped") continue;
    const effClassIds = getStudentEffectiveClassIds(st);
    for (const cid of effClassIds) {
      const list = studentsByClass.get(cid) || [];
      list.push(st);
      studentsByClass.set(cid, list);
    }
  }

  return classes.map((cls) => {
    const maxStudents = Number(cls.max_students) > 0 ? Number(cls.max_students) : 15;
    const scheduleItems = parseClassSchedule(cls.schedule_json);
    const compactSchedule = formatScheduleCompact(scheduleItems);
    const assignments = parseTeacherAssignments(cls);
    const classStudents = studentsByClass.get(cls.id) || [];
    const activeClassStudents = classStudents.filter((s) => !s.status || s.status === "studying");
    const openDays =
      scheduleItems.length > 0 || assignments.length > 0
        ? DAYS_OF_WEEK.filter(
            (d) =>
              scheduleItems.some(
                (sc) => !sc.day || sc.day === "Tất cả các ngày" || doesScheduleDayMatch(sc.day, d)
              ) ||
              assignments.some((ta) =>
                Boolean(ta.day && ta.day !== "Tất cả các ngày" && doesScheduleDayMatch(ta.day, d))
              )
          )
        : DAYS_OF_WEEK;

    const uniqueMap = new Map<string, ClassTeacherSummary>();
    for (const ta of assignments) {
      const meta = resolveTeacherMeta(ta, teacherMap);
      const uniqueKey = meta.id || `missing:${meta.name}`;
      if (!uniqueMap.has(uniqueKey)) {
        uniqueMap.set(uniqueKey, { key: uniqueKey, ...meta });
      }
    }
    const uniqueTeachers = Array.from(uniqueMap.values());
    const hasMissingTeacher = assignments.length === 0 || uniqueTeachers.some((t) => t.isMissing);

    let peakCount = 0;
    const allEvaluatedShifts: ShiftSlotMetric[] = [];
    const shiftsByDay: DayShiftGroup[] = [];
    for (const dayName of openDays) {
      const dayShifts = assignments.filter((ta) => doesDayMatchAssignment(ta.day, dayName));
      if (dayShifts.length === 0) continue;

      const builtDayShifts = dayShifts.map((ta, sIdx) => {
        const meta = resolveTeacherMeta(ta, teacherMap);
        const count = countStudentsInShiftOnDay(activeClassStudents, ta, dayName, cls.id);
        if (count > peakCount) peakCount = count;
        const percent = Math.min(100, Math.round((count / maxStudents) * 100));
        const isFull = count >= maxStudents;
        const slotMetric: ShiftSlotMetric = {
          key: `${dayName}-${ta.id || sIdx}`,
          dayLabel: dayName,
          startTime: ta.start_time,
          endTime: ta.end_time,
          teacherId: meta.id,
          teacherName: meta.name,
          teacherSpecialty: meta.specialty,
          isMissingTeacher: meta.isMissing,
          role: ta.role,
          studentCount: count,
          maxStudents,
          percent,
          isFull,
          isCrowded: !isFull && percent >= crowdedThreshold,
        };
        allEvaluatedShifts.push(slotMetric);
        return slotMetric;
      });

      shiftsByDay.push({
        dayName,
        shifts: builtDayShifts,
      });
    }

    const teacherGroupsMap = new Map<string, TeacherShiftGroup>();
    assignments.forEach((ta, idx) => {
      const meta = resolveTeacherMeta(ta, teacherMap);
      const groupKey = meta.id || `missing:${meta.name}`;
      const existing = teacherGroupsMap.get(groupKey);
      const count = countPeakStudentsForAssignment(activeClassStudents, ta, openDays, cls.id);
      const percent = Math.min(100, Math.round((count / maxStudents) * 100));
      const isFull = count >= maxStudents;
      const shiftItem: ShiftSlotMetric = {
        key: `${groupKey}-${ta.id || idx}`,
        dayLabel: ta.day || "Tất cả các ngày",
        startTime: ta.start_time,
        endTime: ta.end_time,
        teacherId: meta.id,
        teacherName: meta.name,
        teacherSpecialty: meta.specialty,
        isMissingTeacher: meta.isMissing,
        role: ta.role,
        studentCount: count,
        maxStudents,
        percent,
        isFull,
        isCrowded: !isFull && percent >= crowdedThreshold,
      };
      if (existing) {
        existing.shifts.push(shiftItem);
      } else {
        teacherGroupsMap.set(groupKey, {
          key: groupKey,
          teacherId: meta.id,
          teacherName: meta.name,
          teacherSpecialty: meta.specialty,
          isMissingTeacher: meta.isMissing,
          shifts: [shiftItem],
        });
      }
    });

    const studentCount = activeClassStudents.length;
    if (assignments.length === 0 && studentCount > peakCount) {
      peakCount = studentCount;
    }
    const peakPercent = Math.min(100, Math.round((peakCount / maxStudents) * 100));
    const hasFullShift =
      allEvaluatedShifts.length > 0
        ? allEvaluatedShifts.some((s) => s.isFull)
        : peakCount >= maxStudents;
    const hasCrowdedShift =
      allEvaluatedShifts.length > 0
        ? allEvaluatedShifts.some((s) => s.isCrowded)
        : !hasFullShift && peakPercent >= crowdedThreshold;
    const hasAvailableShift =
      allEvaluatedShifts.length > 0
        ? allEvaluatedShifts.some((s) => !s.isFull)
        : peakCount < maxStudents;

    const searchParts = [
      cls.name,
      cls.code || "",
      cls.room || "",
      cls.subject_name || "",
      ...uniqueTeachers.map((t) => t.name),
    ];

    return {
      cls,
      maxStudents,
      scheduleItems,
      compactSchedule,
      assignments,
      uniqueTeachers,
      hasMissingTeacher,
      enrolledStudents: classStudents,
      studentCount,
      shiftCount: assignments.length,
      shiftsByDay,
      shiftsByTeacher: Array.from(teacherGroupsMap.values()),
      peakCount,
      peakPercent,
      hasFullShift,
      hasCrowdedShift,
      hasAvailableShift,
      searchText: searchParts.join(" ").toLowerCase(),
    };
  });
}

export const CLASS_SCHEDULE_PRESETS: ReadonlyArray<{
  label: string;
  days: string[];
  startTime: string;
  endTime: string;
}> = [
  { label: "2-4-6 Tối", days: ["Thứ 2", "Thứ 4", "Thứ 6"], startTime: "17:00", endTime: "20:00" },
  { label: "3-5-7 Tối", days: ["Thứ 3", "Thứ 5", "Thứ 7"], startTime: "17:00", endTime: "20:00" },
  { label: "Cuối tuần", days: ["Thứ 7", "Chủ Nhật"], startTime: "08:30", endTime: "11:30" },
];

export function buildInitialClassSchedule(editingClass: ClassRoom | null): ClassScheduleItem[] {
  if (editingClass) return parseClassSchedule(editingClass.schedule_json);
  return CLASS_SCHEDULE_PRESETS[0].days.map((day, idx) => ({
    id: `sch-${idx + 1}`,
    day,
    start_time: CLASS_SCHEDULE_PRESETS[0].startTime,
    end_time: CLASS_SCHEDULE_PRESETS[0].endTime,
  }));
}

export function buildInitialClassAssignments(
  editingClass: ClassRoom | null,
  teachers: Teacher[]
): ClassTeacherAssignment[] {
  if (editingClass) return parseTeacherAssignments(editingClass);
  if (teachers.length === 0) return [];
  return [
    {
      id: "ta-1",
      teacher_id: teachers[0].id,
      teacher_name: teachers[0].name,
      day: "Tất cả các ngày",
      start_time: "17:00",
      end_time: "20:00",
      role: "Đứng lớp chính",
    },
  ];
}
