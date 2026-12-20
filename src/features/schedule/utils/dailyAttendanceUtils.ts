import type { AttendanceRecordInput, ClassRoom, DbRow, Student, Teacher } from "@/lib/types";
import { minutesToTime } from "@/lib/tuition";
import { doesScheduleDayMatch } from "@/lib/scheduleDetailParser";
import { isTimeOverlap, studentOverlapsShiftOnDay, timeToMinutes } from "@/lib/shiftDetection";
import { getStudentShiftIntervalsOnDay, studentAttendsClass } from "@/lib/studentShiftMatcher";

export interface AttendanceEntryState {
  status: "attended" | "absent_excused" | "absent_unexcused";
  teacher_notes: string;
  homework: string;
  rating: number;
  isMarked: boolean;
  created_by?: string;
}

export interface DailyMakeupAttendanceItem {
  id: string;
  student_id: string;
  student_name: string;
  student_phone: string;
  student_code?: string;
  class_id?: string;
  class_name?: string;
  makeup_teacher_id?: string;
  makeup_start_time?: string;
  makeup_end_time?: string;
  makeup_time?: string;
  makeup_minutes: number;
  absence_date: string;
  status: string;
  lesson_id?: string;
  note?: string;
}

export interface LoadedLessonEntry extends AttendanceEntryState {
  id: string;
  student_id: string;
  start_time: string;
  planned_minutes: number;
  kind: string;
  class_id?: string;
}

export interface ShiftStudentAttendanceRow {
  rowKey: string;
  recordKey: string;
  student: Student;
  effectiveStartTime: string;
  plannedMinutes: number;
  isMakeup: boolean;
  makeupId?: string;
  makeupAbsenceDate?: string;
}

export interface DailyShiftBlock {
  id: string;
  class_id: string;
  class_name: string;
  room?: string;
  start_time: string;
  end_time: string;
  teacher_name: string;
  teacher_id?: string;
  rows: ShiftStudentAttendanceRow[];
}

export function parseLoadedLessons(lessonsMap: DbRow): {
  initialMap: Record<string, AttendanceEntryState>;
  lessonsByStudent: Record<string, LoadedLessonEntry[]>;
} {
  const initialMap: Record<string, AttendanceEntryState> = {};
  const lessonsByStudent: Record<string, LoadedLessonEntry[]> = {};

  for (const [key, raw] of Object.entries(lessonsMap || {})) {
    const lesson = raw as DbRow;
    const kind = String(lesson.kind || "regular");
    const entry: AttendanceEntryState = {
      status:
        lesson.status === "absent_excused" || lesson.status === "absent_unexcused"
          ? lesson.status
          : "attended",
      teacher_notes: String(lesson.teacher_notes || ""),
      homework: String(lesson.homework || ""),
      rating: Number(lesson.rating || 5),
      isMarked: true,
      created_by: String(lesson.created_by || "teacher"),
    };
    if (kind !== "makeup" || key.includes("_mk_")) {
      initialMap[key] = entry;
    }

    const sid = String(lesson.student_id || "");
    if (!sid) continue;
    if (!lessonsByStudent[sid]) lessonsByStudent[sid] = [];
    lessonsByStudent[sid].push({
      ...entry,
      id: String(lesson.id || ""),
      student_id: sid,
      start_time: String(lesson.start_time || ""),
      planned_minutes: Number(lesson.planned_minutes || 90),
      kind,
      class_id: lesson.class_id ? String(lesson.class_id) : undefined,
    });
  }

  return { initialMap, lessonsByStudent };
}

function parseMakeupBounds(mk: DailyMakeupAttendanceItem): {
  startTime: string;
  endTime: string;
  startMin: number;
  endMin: number;
} {
  const rawStart =
    mk.makeup_start_time ||
    (mk.makeup_time && mk.makeup_time.includes("-") ? mk.makeup_time.split("-")[0].trim() : "") ||
    "18:00";
  const rawEnd =
    mk.makeup_end_time ||
    (mk.makeup_time && mk.makeup_time.includes("-") ? mk.makeup_time.split("-")[1].trim() : "");
  const startMin = timeToMinutes(rawStart);
  const dur = Math.max(30, Number(mk.makeup_minutes) || 60);
  const endMin = rawEnd
    ? Math.max(startMin + 15, timeToMinutes(rawEnd))
    : Math.min(23 * 60 + 59, startMin + dur);
  return {
    startTime: minutesToTime(startMin),
    endTime: minutesToTime(endMin),
    startMin,
    endMin,
  };
}

export function hydrateAttendanceMapWithShifts(
  baseMap: Record<string, AttendanceEntryState>,
  lessonsByStudent: Record<string, LoadedLessonEntry[]>,
  makeupsList: DailyMakeupAttendanceItem[],
  shifts: DailyShiftBlock[]
): Record<string, AttendanceEntryState> {
  const next: Record<string, AttendanceEntryState> = { ...baseMap };
  const mkById = new Map(makeupsList.map((m) => [m.id, m]));

  for (const shift of shifts) {
    const shStartMin = timeToMinutes(shift.start_time);
    const shEndMin = timeToMinutes(shift.end_time);

    for (const row of shift.rows) {
      if (next[row.recordKey]) continue;
      const stLessons = lessonsByStudent[row.student.id] || [];

      if (row.isMakeup && row.makeupId) {
        const mk = mkById.get(row.makeupId);
        const matchedLesson = stLessons.find(
          (ls) =>
            (mk?.lesson_id && ls.id === mk.lesson_id) ||
            (ls.kind === "makeup" && ls.start_time === row.effectiveStartTime)
        );
        if (matchedLesson) {
          next[row.recordKey] = {
            status: matchedLesson.status,
            teacher_notes: matchedLesson.teacher_notes,
            homework: matchedLesson.homework,
            rating: matchedLesson.rating,
            isMarked: true,
            created_by: matchedLesson.created_by,
          };
        } else if (mk?.status === "completed") {
          next[row.recordKey] = {
            status: "attended",
            teacher_notes: mk.note || "",
            homework: "",
            rating: 5,
            isMarked: true,
            created_by: "admin",
          };
        }
        continue;
      }

      // Khớp lesson regular theo giờ bắt đầu cá nhân hoặc bất kỳ lesson regular nào nằm trong khung giờ ca
      const matchedRegular =
        stLessons.find((ls) => ls.kind !== "makeup" && ls.start_time === row.effectiveStartTime) ||
        stLessons.find((ls) => {
          if (ls.kind === "makeup") return false;
          const lsStart = timeToMinutes(ls.start_time);
          const lsEnd = lsStart + Math.max(15, ls.planned_minutes || 60);
          return Math.max(shStartMin, lsStart) < Math.min(shEndMin, lsEnd);
        });

      if (matchedRegular) {
        next[row.recordKey] = {
          status: matchedRegular.status,
          teacher_notes: matchedRegular.teacher_notes,
          homework: matchedRegular.homework,
          rating: matchedRegular.rating,
          isMarked: true,
          created_by: matchedRegular.created_by,
        };
      }
    }
  }

  return next;
}

export function buildDailyShifts(params: {
  activeClasses: ClassRoom[];
  selectedClassFilter: string;
  teachers: Teacher[];
  students: Student[];
  lessonsByStudent: Record<string, LoadedLessonEntry[]>;
  makeupsList: DailyMakeupAttendanceItem[];
  dayName: string;
  defaultMinutesPerSession: number;
}): DailyShiftBlock[] {
  const {
    activeClasses,
    selectedClassFilter,
    teachers,
    students,
    lessonsByStudent,
    makeupsList,
    dayName,
    defaultMinutesPerSession,
  } = params;

  const studentById = new Map((students || []).filter(Boolean).map((s) => [s.id, s]));
  const placedMakeupIds = new Set<string>();

  const matchesToday = (d?: string) =>
    !d || d === "Tất cả các ngày" || doesScheduleDayMatch(d, dayName);

  const classShifts: DailyShiftBlock[] = activeClasses
    .filter((cls) => selectedClassFilter === "all" || cls.id === selectedClassFilter)
    .flatMap((cls) => {
      let schList: Array<{ day: string; start_time: string; end_time: string }> = [];
      try {
        if (cls.schedule_json) {
          const parsed = JSON.parse(String(cls.schedule_json));
          if (Array.isArray(parsed)) schList = parsed;
        }
      } catch {
        /* Bỏ qua JSON không hợp lệ */
      }

      let assList: Array<{
        teacher_id: string;
        day?: string;
        start_time: string;
        end_time: string;
      }> = [];
      try {
        if (cls.teacher_assignments_json) {
          const parsed = JSON.parse(String(cls.teacher_assignments_json));
          if (Array.isArray(parsed)) assList = parsed;
        }
      } catch {
        /* Bỏ qua JSON không hợp lệ */
      }

      const matchingSchedules = schList.filter((sc) => sc && matchesToday(sc.day));
      if (schList.length > 0 && matchingSchedules.length === 0) return [];

      const matchingAssignments = assList.filter(
        (a) =>
          a &&
          a.start_time &&
          a.end_time &&
          matchesToday(a.day) &&
          (matchingSchedules.length === 0 ||
            matchingSchedules.some((sc) =>
              isTimeOverlap(sc.start_time, sc.end_time, a.start_time, a.end_time)
            ))
      );

      const effectiveSlots =
        matchingAssignments.length > 0
          ? matchingAssignments.map((a) => ({
              start_time: a.start_time,
              end_time: a.end_time,
              teacher_id: a.teacher_id || cls.teacher_id,
            }))
          : matchingSchedules.map((sc) => {
              const matchedAss = assList.find(
                (a) =>
                  a &&
                  matchesToday(a.day) &&
                  isTimeOverlap(sc.start_time, sc.end_time, a.start_time, a.end_time)
              );
              return {
                start_time: sc.start_time,
                end_time: sc.end_time,
                teacher_id: matchedAss?.teacher_id || cls.teacher_id,
              };
            });

      return effectiveSlots.map((sc, slotIdx) => {
        const teacherId = sc.teacher_id || cls.teacher_id;
        const tc = teacherId ? (teachers || []).find((t) => t && t.id === teacherId) : undefined;
        const teacherName = tc?.name || cls.teacher_name || "Chưa phân công";
        const sMin = timeToMinutes(sc.start_time);
        const eMin = timeToMinutes(sc.end_time);

        const regularStudents = (students || []).filter((st) => {
          if (!st) return false;
          const attendsThisClass = studentAttendsClass(st, cls.id);
          const isUnassignedForTeacher =
            !st.class_id && Boolean(teacherId) && st.teacher_id === teacherId;
          if (!attendsThisClass && !isUnassignedForTeacher) {
            return false;
          }
          const hasRecordedLessonToday = (lessonsByStudent[st.id] || []).some((ls) => {
            if (ls.kind === "makeup") return false;
            const lsMin = timeToMinutes(ls.start_time);
            return Math.max(sMin, lsMin) < Math.min(eMin, lsMin + Math.max(15, ls.planned_minutes));
          });
          const activeStudying = !st.status || st.status === "studying";
          if (!activeStudying && !hasRecordedLessonToday) return false;

          const hasCustomSchedule = Boolean(
            (st.schedule_details_json &&
              String(st.schedule_details_json).trim() !== "" &&
              String(st.schedule_details_json).trim() !== "[]") ||
            (st.study_time_detail &&
              String(st.study_time_detail).trim() !== "" &&
              !String(st.study_time_detail).toLowerCase().includes("linh hoạt")) ||
            (st.registered_days &&
              typeof st.registered_days === "string" &&
              st.registered_days.trim() !== "")
          );
          if (!hasCustomSchedule) return st.class_id === cls.id || isUnassignedForTeacher;
          return studentOverlapsShiftOnDay(
            st,
            dayName,
            sc.start_time,
            sc.end_time,
            false,
            attendsThisClass ? cls.id : undefined
          );
        });

        const rows: ShiftStudentAttendanceRow[] = regularStudents.map((st) => {
          const attendsThisClass = studentAttendsClass(st, cls.id);
          const { intervals, hasExplicitSchedule } = getStudentShiftIntervalsOnDay(
            st,
            dayName,
            0,
            24 * 60,
            { fallbackToDefaultShift: false, targetClassId: attendsThisClass ? cls.id : undefined }
          );
          const overlapping = hasExplicitSchedule
            ? intervals.filter((iv) => Math.max(iv.startMin, sMin) < Math.min(iv.endMin, eMin))
            : [];
          const personalStartTime =
            overlapping.length > 0 ? minutesToTime(overlapping[0].startMin) : sc.start_time;

          const existingOverlapLesson = (lessonsByStudent[st.id] || []).find((ls) => {
            if (ls.kind === "makeup") return false;
            const lsMin = timeToMinutes(ls.start_time);
            return Math.max(sMin, lsMin) < Math.min(eMin, lsMin + Math.max(15, ls.planned_minutes));
          });
          const effectiveStartTime = existingOverlapLesson?.start_time || personalStartTime;

          let plannedMinutes = defaultMinutesPerSession;
          if (overlapping.length > 0) {
            const total = overlapping.reduce(
              (sum, iv) => sum + Math.max(0, iv.endMin - iv.startMin),
              0
            );
            if (total > 0) plannedMinutes = total;
          } else if (Number(st.hours_per_week || 0) > 0 && Number(st.sessions_per_week || 0) > 0) {
            plannedMinutes = Math.round(
              (Number(st.hours_per_week) / Number(st.sessions_per_week)) * 60
            );
          }

          return {
            rowKey: `reg-${st.id}-${sc.start_time}`,
            recordKey: `${st.id}_${effectiveStartTime}`,
            student: st,
            effectiveStartTime,
            plannedMinutes,
            isMakeup: false,
          };
        });

        for (const mk of makeupsList) {
          if (mk.class_id !== cls.id) continue;
          const bounds = parseMakeupBounds(mk);
          if (Math.max(sMin, bounds.startMin) >= Math.min(eMin, bounds.endMin)) continue;
          placedMakeupIds.add(mk.id);
          const stObj =
            studentById.get(mk.student_id) ||
            ({
              id: mk.student_id,
              name: mk.student_name,
              phone: mk.student_phone,
              student_code: mk.student_code,
              registered_days: "",
              study_time_detail: "",
              is_discount_enabled: 0,
              discount_percent: 0,
              discount_reason: "",
            } as Student);

          rows.push({
            rowKey: `mk-${mk.id}`,
            recordKey: `${mk.student_id}_mk_${mk.id}`,
            student: stObj,
            effectiveStartTime: bounds.startTime,
            plannedMinutes: Math.max(30, mk.makeup_minutes || 60),
            isMakeup: true,
            makeupId: mk.id,
            makeupAbsenceDate: mk.absence_date,
          });
        }

        return {
          id: `shift-${cls.id}-${dayName}-${sc.start_time}-${sc.end_time}-${teacherId || slotIdx}`,
          class_id: cls.id,
          class_name: cls.name,
          room: cls.room,
          start_time: sc.start_time,
          end_time: sc.end_time,
          teacher_name: teacherName,
          teacher_id: teacherId,
          rows,
        };
      });
    });

  // Các ca học bù không gắn lớp hoặc ngoài khung giờ ca lớp hiện tại
  const unplacedMakeups = makeupsList.filter(
    (mk) =>
      !placedMakeupIds.has(mk.id) &&
      (selectedClassFilter === "all" || mk.class_id === selectedClassFilter)
  );
  if (unplacedMakeups.length > 0) {
    const mkRows: ShiftStudentAttendanceRow[] = unplacedMakeups.map((mk) => {
      const bounds = parseMakeupBounds(mk);
      const stObj =
        studentById.get(mk.student_id) ||
        ({
          id: mk.student_id,
          name: mk.student_name,
          phone: mk.student_phone,
          student_code: mk.student_code,
          registered_days: "",
          study_time_detail: "",
          is_discount_enabled: 0,
          discount_percent: 0,
          discount_reason: "",
        } as Student);
      return {
        rowKey: `mk-${mk.id}`,
        recordKey: `${mk.student_id}_mk_${mk.id}`,
        student: stObj,
        effectiveStartTime: bounds.startTime,
        plannedMinutes: Math.max(30, mk.makeup_minutes || 60),
        isMakeup: true,
        makeupId: mk.id,
        makeupAbsenceDate: mk.absence_date,
      };
    });
    const firstBounds = parseMakeupBounds(unplacedMakeups[0]);
    classShifts.push({
      id: `shift-makeups-extra-${dayName}`,
      class_id: unplacedMakeups[0].class_id || "",
      class_name: unplacedMakeups[0].class_name || "Ca Học Bù Theo Khung Giờ Cơ Sở",
      start_time: firstBounds.startTime,
      end_time: firstBounds.endTime,
      teacher_name: "Giáo viên phụ trách ca bù",
      teacher_id: unplacedMakeups[0].makeup_teacher_id,
      rows: mkRows,
    });
  }

  return classShifts;
}

export function mergeDailyUserEditsAfterSave(
  prevEdits: Record<string, AttendanceEntryState>,
  savedRecordKeys: Iterable<string>
): Record<string, AttendanceEntryState> {
  const savedSet = new Set(savedRecordKeys);
  const next: Record<string, AttendanceEntryState> = {};
  for (const [k, v] of Object.entries(prevEdits || {})) {
    if (!savedSet.has(k)) {
      next[k] = v;
    }
  }
  return next;
}

export function buildShiftRecordsPayload(
  shift: DailyShiftBlock,
  attendanceMap: Record<string, AttendanceEntryState>
): Array<AttendanceRecordInput & { is_makeup?: boolean; makeup_id?: string }> {
  return shift.rows.map((row) => {
    const rec = attendanceMap[row.recordKey] || {
      status: "attended" as const,
      teacher_notes: "",
      homework: "",
      rating: 5,
    };
    return {
      student_id: row.student.id,
      class_id: shift.class_id || undefined,
      teacher_id: shift.teacher_id || undefined,
      start_time: row.effectiveStartTime,
      planned_minutes: row.plannedMinutes,
      status: rec.status,
      teacher_notes: rec.teacher_notes,
      homework: rec.homework,
      rating: rec.rating,
      ...(row.isMakeup ? { is_makeup: true, makeup_id: row.makeupId } : {}),
    };
  });
}
