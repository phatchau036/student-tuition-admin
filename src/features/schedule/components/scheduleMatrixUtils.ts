import type { ClassRoom, DbRow, Student, Teacher } from "@/lib/types";
import { doesScheduleDayMatch } from "@/lib/scheduleDetailParser";
import { parseStudentScheduleSlots } from "@/lib/tuition";
import { DAYS_OF_WEEK, type StudentSlotEntry } from "./matrix/matrixTypes";

function hmToMinutes(hm: string): number {
  const [h, m] = String(hm || "0:0")
    .split(":")
    .map(Number);
  return (h || 0) * 60 + (m || 0);
}

/** Khớp các teacher_id đứng ca lớp giao thoa theo phút trong ô giờ của Sơ đồ lịch tuần. */
export function matchClassTeachersForCell(
  assignmentsJson: string | undefined,
  day: string,
  cellStartMin: number,
  cellEndMin: number
): string[] {
  if (!assignmentsJson) return [];
  try {
    const assignments = JSON.parse(assignmentsJson);
    if (!Array.isArray(assignments)) return [];
    return assignments
      .filter((a: DbRow) => {
        const matchDay =
          !a.day || a.day === "Tất cả các ngày" || doesScheduleDayMatch(String(a.day), day);
        if (!matchDay) return false;
        if (!a.start_time || !a.end_time) return true;
        return (
          Math.max(cellStartMin, hmToMinutes(String(a.start_time))) <
          Math.min(cellEndMin, hmToMinutes(String(a.end_time)))
        );
      })
      .map((m: DbRow) => String(m.teacher_id || ""))
      .filter(Boolean);
  } catch {
    return [];
  }
}

/** Giải quyết giáo viên thực tế đứng ca cho một cột lớp trong SlotZoomModal. */
export function resolveZoomShiftTeacher(
  cls: ClassRoom,
  teachers: Teacher[],
  day: string,
  hourLabel: string
): { teacherId?: string; teacherName?: string; matchedIds: string[] } {
  const hourNum = parseInt(hourLabel.replace("h", ""), 10) || 18;
  const startMin = hourNum * 60;
  const endMin = (hourNum + 1) * 60;

  if (cls.teacher_assignments_json) {
    try {
      const assignments = JSON.parse(cls.teacher_assignments_json);
      if (Array.isArray(assignments) && assignments.length > 0) {
        const active = assignments.filter((a: DbRow) => {
          const matchDay =
            !a.day || a.day === "Tất cả các ngày" || doesScheduleDayMatch(String(a.day), day);
          if (!matchDay) return false;
          if (!a.start_time || !a.end_time) return true;
          return (
            Math.max(startMin, hmToMinutes(String(a.start_time))) <
            Math.min(endMin, hmToMinutes(String(a.end_time)))
          );
        });
        if (active.length > 0) {
          const ids = active.map((a: DbRow) => String(a.teacher_id || "")).filter(Boolean);
          const names = Array.from(
            new Set(
              active
                .map(
                  (a: DbRow) => teachers.find((t) => t.id === a.teacher_id)?.name || a.teacher_name
                )
                .filter(Boolean)
            )
          ) as string[];
          return {
            teacherId: ids[0] || cls.teacher_id,
            teacherName: names.join(" & ") || cls.teacher_name,
            matchedIds: ids,
          };
        }
      }
    } catch {
      /* Bỏ qua JSON lỗi */
    }
  }
  return {
    teacherId: cls.teacher_id,
    teacherName: cls.teacher_name,
    matchedIds: cls.teacher_id ? [cls.teacher_id] : [],
  };
}

/** Kiểm tra lớp học có mở ca tại Thứ và Khung giờ đang phóng to hay không. */
export function isClassOpenAtDayHour(cls: ClassRoom, day: string, hourLabel: string): boolean {
  const hourNum = parseInt(hourLabel.replace("h", ""), 10);
  if (isNaN(hourNum)) return true;
  const startMin = hourNum * 60;
  const endMin = (hourNum + 1) * 60;

  let schList: DbRow[] = [];
  let assList: DbRow[] = [];
  try {
    if (cls.schedule_json) {
      const p = JSON.parse(cls.schedule_json);
      if (Array.isArray(p)) schList = p;
    }
    if (cls.teacher_assignments_json) {
      const p = JSON.parse(cls.teacher_assignments_json);
      if (Array.isArray(p)) assList = p;
    }
  } catch {
    /* Bỏ qua JSON lỗi */
  }

  if (schList.length === 0 && assList.length === 0) return true;

  const checkWindows = (list: DbRow[]) =>
    list.some((w) => {
      if (!w) return false;
      const matchDay =
        !w.day || w.day === "Tất cả các ngày" || doesScheduleDayMatch(String(w.day), day);
      if (!matchDay) return false;
      if (!w.start_time || !w.end_time) return true;
      return (
        Math.max(startMin, hmToMinutes(String(w.start_time))) <
        Math.min(endMin, hmToMinutes(String(w.end_time)))
      );
    });

  if (schList.length > 0 && checkWindows(schList)) return true;
  if (assList.length > 0 && checkWindows(assList)) return true;
  return false;
}

/** Xây dựng dữ liệu ma trận lịch tuần (ngày -> giờ -> giáo viên -> danh sách ca học viên). */
export function buildScheduleMatrixData(
  students: Student[],
  teachers: Teacher[],
  classes: ClassRoom[] = []
): Record<string, Record<string, Record<string, StudentSlotEntry[]>>> {
  const data: Record<string, Record<string, Record<string, StudentSlotEntry[]>>> = {};
  for (const d of DAYS_OF_WEEK) {
    data[d] = {};
  }

  const classesById: Record<
    string,
    { id: string; name?: string; teacher_id?: string; teacher_assignments_json?: string }
  > = {};
  for (const cls of classes) {
    classesById[cls.id] = {
      id: cls.id,
      name: cls.name,
      teacher_id: cls.teacher_id,
      teacher_assignments_json: cls.teacher_assignments_json,
    };
  }

  for (const st of students) {
    if (st.status === "dropped") continue;
    const parsedSlots = parseStudentScheduleSlots(st, teachers, classesById);

    for (const slot of parsedSlots) {
      const d = slot.day;
      if (!data[d]) continue;
      const effClassId = slot.classId || st.class_id || undefined;
      const effClassMeta = effClassId ? classesById[effClassId] : undefined;
      const effAssignmentsJson =
        effClassMeta?.teacher_assignments_json ??
        (effClassId === st.class_id ? st.class_teacher_assignments_json : undefined);
      const coveredHours =
        slot.coveredHours && slot.coveredHours.length > 0 ? slot.coveredHours : [slot.hourSlot];

      for (let idx = 0; idx < coveredHours.length; idx++) {
        const h = coveredHours[idx];
        const isContinuing = idx > 0;
        const currentHNum = parseInt(h.replace("h", ""), 10);

        let currentTargetTeacherIds: string[] = [];
        if (effAssignmentsJson) {
          const slotStartMin = slot.startTime ? hmToMinutes(slot.startTime) : currentHNum * 60;
          const slotEndMin = slot.endTime
            ? hmToMinutes(slot.endTime)
            : slotStartMin + (slot.durationMinutes || 60);
          const cellStartMin = Math.max(slotStartMin, currentHNum * 60);
          const cellEndMin = Math.min(slotEndMin, (currentHNum + 1) * 60);
          currentTargetTeacherIds = matchClassTeachersForCell(
            effAssignmentsJson,
            d,
            cellStartMin,
            cellEndMin > cellStartMin ? cellEndMin : cellStartMin + 60
          );
        }

        if (currentTargetTeacherIds.length === 0) {
          currentTargetTeacherIds =
            slot.matchedTeacherIds && slot.matchedTeacherIds.length > 0
              ? slot.matchedTeacherIds
              : [
                  effClassMeta?.teacher_id ||
                    st.teacher_id ||
                    slot.detectedTeacherId ||
                    "unassigned",
                ];
        }

        if (!data[d][h]) {
          data[d][h] = {};
          for (const tc of teachers) data[d][h][tc.id] = [];
          data[d][h]["unassigned"] = [];
        }

        for (const resolvedTeacherId of currentTargetTeacherIds) {
          const targetTeacherId = data[d][h][resolvedTeacherId] ? resolvedTeacherId : "unassigned";
          if (data[d][h][targetTeacherId].some((e) => e.student.id === st.id)) continue;
          const subName = slot.subjectName || st.subject_name || "Piano";
          const tcObj = teachers.find((t) => t.id === targetTeacherId);
          data[d][h][targetTeacherId].push({
            student: st,
            timeDetail: slot.timeDetail,
            subjectName: subName,
            teacherId: targetTeacherId,
            teacherName:
              tcObj?.name || (targetTeacherId === "unassigned" ? "Chờ gán GV" : undefined),
            effectiveClassId: effClassId,
            effectiveClassName: slot.className || effClassMeta?.name || st.class_name,
            isContinuing,
            startTime: slot.startTime,
            endTime: slot.endTime,
            primaryHour: slot.hourSlot,
          });
        }
      }
    }
  }

  return data;
}
