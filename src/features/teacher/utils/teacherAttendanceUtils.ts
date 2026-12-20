import { DEFAULT_MINUTES_PER_SESSION } from "@/lib/constants";
import { isTimeOverlap } from "@/lib/shiftDetection";
import type { DbRow, TeacherAssignedShift } from "@/lib/types";
import type {
  AttendanceRecordState,
  AttendanceShiftStudentInput,
  TeacherMakeupItem,
} from "@/features/teacher/components/teacherTypes";

export interface TeacherAttendanceState {
  records: Record<string, AttendanceRecordState>;
  savedKeys: Set<string>;
  dirtyKeys: Set<string>;
}

export interface TeacherShiftBucket {
  shift: TeacherAssignedShift;
  shiftStudents: AttendanceShiftStudentInput[];
}

export interface StandaloneMakeupGroup {
  id: string;
  startTime: string;
  timeLabel: string;
  classId?: string;
  students: AttendanceShiftStudentInput[];
}

export function createEmptyTeacherAttendanceState(): TeacherAttendanceState {
  return {
    records: {},
    savedKeys: new Set(),
    dirtyKeys: new Set(),
  };
}

export function parseMakeupTimeBounds(
  mk: TeacherMakeupItem
): { start: string; end: string } | null {
  if (mk.makeup_start_time && mk.makeup_end_time) {
    return { start: mk.makeup_start_time.trim(), end: mk.makeup_end_time.trim() };
  }
  if (mk.makeup_time && mk.makeup_time.includes("-")) {
    const [s, e] = mk.makeup_time.split("-").map((x) => x.trim());
    if (s && e) return { start: s, end: e };
  }
  if (mk.makeup_start_time) {
    return { start: mk.makeup_start_time.trim(), end: "23:59" };
  }
  return null;
}

export function getTeacherAttendanceRecordKey(
  st: AttendanceShiftStudentInput,
  shiftStartTime: string
): string {
  const effectiveStartTime = st.start_time || shiftStartTime;
  return st.is_makeup && st.makeup_id ? `mk_${st.makeup_id}` : `${st.id}_${effectiveStartTime}`;
}

export function bucketTeacherAttendanceForDate(
  shiftsForDate: TeacherAssignedShift[],
  makeupsForDate: TeacherMakeupItem[]
): {
  shiftBuckets: TeacherShiftBucket[];
  standaloneMakeupGroups: StandaloneMakeupGroup[];
} {
  const claimedMakeupIds = new Set<string>();

  const shiftBuckets: TeacherShiftBucket[] = shiftsForDate.map((shift) => {
    const matchedMakeups: TeacherMakeupItem[] = [];

    for (const m of makeupsForDate) {
      if (claimedMakeupIds.has(m.id)) continue;
      const bounds = parseMakeupTimeBounds(m);
      const classMatches = Boolean(m.class_id && shift.class_id && m.class_id === shift.class_id);
      const timeMatches = bounds
        ? isTimeOverlap(bounds.start, bounds.end, shift.start_time, shift.end_time)
        : false;

      const belongsHere = classMatches ? !bounds || timeMatches : !m.class_id && timeMatches;
      if (belongsHere) {
        claimedMakeupIds.add(m.id);
        matchedMakeups.push(m);
      }
    }

    const shiftStudents: AttendanceShiftStudentInput[] = [
      ...shift.students.map((st) => ({ ...st, is_makeup: false })),
      ...matchedMakeups.map((m) => {
        const bounds = parseMakeupTimeBounds(m);
        return {
          id: m.student_id,
          name: m.student_name,
          phone: m.student_phone,
          level_name: m.level_name,
          time_label: m.makeup_time || "Học bù",
          start_time: bounds?.start || shift.start_time,
          is_makeup: true,
          makeup_id: m.id,
        };
      }),
    ];

    return { shift, shiftStudents };
  });

  const unmatched = makeupsForDate.filter((m) => !claimedMakeupIds.has(m.id));
  const groupedMap = new Map<
    string,
    {
      startTime: string;
      timeLabel: string;
      classId?: string;
      students: AttendanceShiftStudentInput[];
    }
  >();

  for (const m of unmatched) {
    const bounds = parseMakeupTimeBounds(m);
    const startTime = bounds?.start || "18:00";
    const timeLabel = m.makeup_time || (bounds ? `${bounds.start} - ${bounds.end}` : "Học bù");
    const groupKey = `${startTime}_${m.class_id || "none"}`;
    const existing = groupedMap.get(groupKey);
    const entry: AttendanceShiftStudentInput = {
      id: m.student_id,
      name: m.student_name,
      phone: m.student_phone,
      level_name: m.level_name,
      time_label: timeLabel,
      start_time: startTime,
      is_makeup: true,
      makeup_id: m.id,
    };
    if (existing) {
      if (!existing.students.some((s) => s.makeup_id === entry.makeup_id)) {
        existing.students.push(entry);
      }
    } else {
      groupedMap.set(groupKey, {
        startTime,
        timeLabel,
        classId: m.class_id,
        students: [entry],
      });
    }
  }

  return {
    shiftBuckets,
    standaloneMakeupGroups: Array.from(groupedMap.entries()).map(([key, val]) => ({
      id: `makeup-shift-${key}`,
      ...val,
    })),
  };
}

export function buildTeacherAttendancePayload(params: {
  shiftStartTime: string;
  shiftClassId?: string;
  shiftStudents: AttendanceShiftStudentInput[];
  attendanceRecords: Record<string, AttendanceRecordState>;
  defaultMinutesPerSession?: number;
}) {
  const {
    shiftStartTime,
    shiftClassId,
    shiftStudents,
    attendanceRecords,
    defaultMinutesPerSession = DEFAULT_MINUTES_PER_SESSION,
  } = params;

  return shiftStudents.map((st) => {
    const effectiveStartTime = st.start_time || shiftStartTime;
    const key = getTeacherAttendanceRecordKey(st, shiftStartTime);
    const rec = attendanceRecords[key] || {
      status: "attended" as const,
      teacher_notes: "",
      homework: "",
      rating: 5,
    };
    return {
      student_id: st.id,
      class_id: shiftClassId || null,
      start_time: effectiveStartTime,
      planned_minutes: st.planned_minutes || defaultMinutesPerSession,
      status: rec.status,
      teacher_notes: rec.teacher_notes,
      homework: rec.homework,
      rating: rec.rating,
      is_makeup: Boolean(st.is_makeup),
      makeup_id: st.makeup_id || null,
    };
  });
}

export function updateTeacherAttendanceRecordState(
  prev: TeacherAttendanceState,
  recordKey: string,
  field: string,
  value: string | number
): TeacherAttendanceState {
  const current = prev.records[recordKey] || {
    status: "attended" as const,
    teacher_notes: "",
    homework: "",
    rating: 5,
  };
  const nextDirty = new Set(prev.dirtyKeys);
  nextDirty.add(recordKey);
  return {
    records: {
      ...prev.records,
      [recordKey]: {
        ...current,
        [field]: value,
      },
    },
    savedKeys: prev.savedKeys,
    dirtyKeys: nextDirty,
  };
}

export function markTeacherShiftSavedState(
  prev: TeacherAttendanceState,
  savedShiftKeys: Iterable<string>
): TeacherAttendanceState {
  const nextSaved = new Set(prev.savedKeys);
  const nextDirty = new Set(prev.dirtyKeys);
  for (const key of savedShiftKeys) {
    nextSaved.add(key);
    nextDirty.delete(key);
  }
  return {
    records: prev.records,
    savedKeys: nextSaved,
    dirtyKeys: nextDirty,
  };
}

export function mergeTeacherAttendanceAfterLoad(
  prev: TeacherAttendanceState,
  serverLessonsOnDate: DbRow | undefined | null,
  options: { preserveDirty: boolean; clearDirtyKeys?: Iterable<string> }
): TeacherAttendanceState {
  const serverRecords: Record<string, AttendanceRecordState> = {};
  const serverSavedKeys = new Set<string>();

  if (serverLessonsOnDate && typeof serverLessonsOnDate === "object") {
    for (const [key, raw] of Object.entries(serverLessonsOnDate)) {
      const lesson = raw as DbRow;
      serverSavedKeys.add(key);
      serverRecords[key] = {
        status:
          lesson.status === "absent_excused" || lesson.status === "absent_unexcused"
            ? lesson.status
            : "attended",
        teacher_notes: String(lesson.teacher_notes || ""),
        homework: String(lesson.homework || ""),
        rating: Number(lesson.rating || 5),
      };
    }
  }

  if (!options.preserveDirty) {
    return {
      records: serverRecords,
      savedKeys: serverSavedKeys,
      dirtyKeys: new Set(),
    };
  }

  const nextDirtyKeys = new Set(prev.dirtyKeys);
  if (options.clearDirtyKeys) {
    for (const key of options.clearDirtyKeys) {
      nextDirtyKeys.delete(key);
    }
  }

  const mergedRecords: Record<string, AttendanceRecordState> = { ...serverRecords };
  for (const dirtyKey of nextDirtyKeys) {
    if (prev.records[dirtyKey]) {
      mergedRecords[dirtyKey] = prev.records[dirtyKey];
    }
  }

  return {
    records: mergedRecords,
    savedKeys: serverSavedKeys,
    dirtyKeys: nextDirtyKeys,
  };
}
