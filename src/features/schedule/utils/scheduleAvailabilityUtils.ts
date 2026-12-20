import { ClassRoom, DAYS_OF_WEEK, Student, Subject, Teacher, TimeSlot } from "@/lib/types";
import { isDayInSlot } from "@/lib/tuition";
import { doesScheduleDayMatch } from "@/lib/scheduleDetailParser";
import { isTimeOverlap, timeToMinutes } from "@/lib/shiftDetection";
import {
  computePeakConcurrentOccupancy,
  getStudentShiftIntervalsOnDay,
  studentAttendsClass,
} from "@/lib/studentShiftMatcher";

export interface SlotVacancy {
  id: string;
  day: string;
  hour: string;
  startTime: string;
  endTime: string;
  timeRange: string;
  classId?: string;
  className: string;
  classCode?: string;
  room?: string;
  subjectId?: string;
  subjectName: string;
  teacherId?: string;
  teacherName: string;
  teacherSpecialty?: string;
  role?: string;
  occupied: number;
  capacity: number;
  remaining: number;
  students: string[];
}

export function buildSlotVacanciesByDay(params: {
  classes: ClassRoom[];
  students: Student[];
  activeTeachers: Teacher[];
  timeSlots: TimeSlot[];
  subjects: Subject[];
  effectiveSubject: string;
  effectiveClass: string;
  effectiveTeacher: string;
  onlySpacious: boolean;
  teacherMap: Map<string, Teacher>;
  subjectMap: Map<string, string>;
}): Record<string, SlotVacancy[]> {
  const {
    classes,
    students,
    activeTeachers,
    timeSlots,
    subjects,
    effectiveSubject,
    effectiveClass,
    effectiveTeacher,
    onlySpacious,
    teacherMap,
    subjectMap,
  } = params;

  const result: Record<string, SlotVacancy[]> = {};
  for (const d of DAYS_OF_WEEK) {
    result[d] = [];
  }

  const activeStudents = students.filter((s) => !s.status || s.status === "studying");

  if (classes.length > 0) {
    for (const cls of classes) {
      if (cls.status === "closed") continue;
      if (effectiveClass !== "all" && cls.id !== effectiveClass) continue;
      if (effectiveSubject !== "all" && cls.subject_id !== effectiveSubject) continue;

      let schList: Array<{ day: string; start_time: string; end_time: string }> = [];
      try {
        if (cls.schedule_json) schList = JSON.parse(cls.schedule_json);
      } catch {
        /* Bỏ qua JSON lỗi */
      }

      let assList: Array<{
        id?: string;
        teacher_id: string;
        day?: string;
        start_time: string;
        end_time: string;
        role?: string;
      }> = [];
      try {
        if (cls.teacher_assignments_json) assList = JSON.parse(cls.teacher_assignments_json);
      } catch {
        /* Bỏ qua JSON lỗi */
      }

      const clsCapacity = Number(cls.max_students) || 15;
      const clsSubName =
        cls.subject_name || (cls.subject_id ? subjectMap.get(cls.subject_id) : "") || "Piano";

      for (const day of DAYS_OF_WEEK) {
        const isOpenToday =
          schList.length === 0
            ? assList.some(
                (a) => !a.day || a.day === "Tất cả các ngày" || doesScheduleDayMatch(a.day, day)
              )
            : schList.some(
                (s) => !s.day || s.day === "Tất cả các ngày" || doesScheduleDayMatch(s.day, day)
              );
        if (!isOpenToday) continue;

        const dayAss = assList.filter(
          (a) => !a.day || a.day === "Tất cả các ngày" || doesScheduleDayMatch(a.day, day)
        );

        if (dayAss.length > 0) {
          const groupedShifts = new Map<
            string,
            {
              start_time: string;
              end_time: string;
              assignments: typeof dayAss;
            }
          >();
          for (const ass of dayAss) {
            if (effectiveTeacher !== "all" && ass.teacher_id !== effectiveTeacher) continue;
            const groupKey =
              effectiveTeacher === "all"
                ? `${ass.start_time}-${ass.end_time}`
                : `${ass.start_time}-${ass.end_time}-${ass.teacher_id}`;
            const existing = groupedShifts.get(groupKey);
            if (existing) existing.assignments.push(ass);
            else
              groupedShifts.set(groupKey, {
                start_time: ass.start_time,
                end_time: ass.end_time,
                assignments: [ass],
              });
          }

          for (const group of groupedShifts.values()) {
            const primaryAss = group.assignments[0];
            const teacherNames = Array.from(
              new Set(
                group.assignments
                  .map((a) => teacherMap.get(a.teacher_id)?.name || "Giáo viên")
                  .filter(Boolean)
              )
            );
            const primaryTc = teacherMap.get(primaryAss.teacher_id);
            const shiftStartMin = timeToMinutes(group.start_time);
            const shiftEndMin = timeToMinutes(group.end_time);
            const occupancyItems: Array<{
              item: { id: string; name: string };
              intervals: Array<{ startMin: number; endMin: number }>;
            }> = [];

            for (const st of activeStudents) {
              if (!studentAttendsClass(st, cls.id)) continue;
              const { intervals } = getStudentShiftIntervalsOnDay(
                st,
                day,
                shiftStartMin,
                shiftEndMin,
                { fallbackToDefaultShift: true, targetClassId: cls.id }
              );
              if (intervals.length > 0) {
                occupancyItems.push({ item: { id: st.id, name: st.name }, intervals });
              }
            }

            const { peakCount: occupied, peakItems } = computePeakConcurrentOccupancy(
              shiftStartMin,
              shiftEndMin,
              occupancyItems
            );
            const remaining = Math.max(0, clsCapacity - occupied);
            if (remaining <= 0 || (onlySpacious && remaining < 3)) continue;

            result[day].push({
              id: `vac-${cls.id}-${day}-${group.start_time}-${primaryAss.teacher_id}`,
              day,
              hour: group.start_time.split(":")[0] + "h",
              startTime: group.start_time,
              endTime: group.end_time,
              timeRange: `${group.start_time} - ${group.end_time}`,
              classId: cls.id,
              className: cls.name,
              classCode: cls.code,
              room: cls.room,
              subjectId: cls.subject_id,
              subjectName: clsSubName,
              teacherId: primaryAss.teacher_id,
              teacherName: teacherNames.join(" & "),
              teacherSpecialty: primaryTc?.specialty || clsSubName,
              role: group.assignments.length > 1 ? "Đồng giảng" : primaryAss.role || "Đứng lớp",
              occupied,
              capacity: clsCapacity,
              remaining,
              students: peakItems.map((p) => p.name),
            });
          }
        } else {
          const daySchedules = schList.filter(
            (s) => !s.day || s.day === "Tất cả các ngày" || doesScheduleDayMatch(s.day, day)
          );
          for (const s of daySchedules) {
            if (effectiveTeacher !== "all" && cls.teacher_id !== effectiveTeacher) continue;
            const tc = cls.teacher_id ? teacherMap.get(cls.teacher_id) : undefined;
            const shiftStartMin = timeToMinutes(s.start_time);
            const shiftEndMin = timeToMinutes(s.end_time);
            const occupancyItems: Array<{
              item: { id: string; name: string };
              intervals: Array<{ startMin: number; endMin: number }>;
            }> = [];

            for (const st of activeStudents) {
              if (!studentAttendsClass(st, cls.id)) continue;
              const { intervals } = getStudentShiftIntervalsOnDay(
                st,
                day,
                shiftStartMin,
                shiftEndMin,
                { fallbackToDefaultShift: true, targetClassId: cls.id }
              );
              if (intervals.length > 0) {
                occupancyItems.push({ item: { id: st.id, name: st.name }, intervals });
              }
            }

            const { peakCount: occupied, peakItems } = computePeakConcurrentOccupancy(
              shiftStartMin,
              shiftEndMin,
              occupancyItems
            );
            const remaining = Math.max(0, clsCapacity - occupied);
            if (remaining <= 0 || (onlySpacious && remaining < 3)) continue;

            result[day].push({
              id: `vac-${cls.id}-${day}-${s.start_time}`,
              day,
              hour: s.start_time.split(":")[0] + "h",
              startTime: s.start_time,
              endTime: s.end_time,
              timeRange: `${s.start_time} - ${s.end_time}`,
              classId: cls.id,
              className: cls.name,
              classCode: cls.code,
              room: cls.room,
              subjectId: cls.subject_id,
              subjectName: clsSubName,
              teacherId: cls.teacher_id,
              teacherName: tc ? tc.name : "Chưa gán GV",
              teacherSpecialty: tc?.specialty || clsSubName,
              role: "Chủ nhiệm / Đứng lớp",
              occupied,
              capacity: clsCapacity,
              remaining,
              students: peakItems.map((p) => p.name),
            });
          }
        }
      }
    }
  } else {
    for (const d of DAYS_OF_WEEK) {
      for (const slot of timeSlots) {
        if (!slot.start_time || Number(slot.is_active ?? 1) === 0) continue;
        if (!isDayInSlot(d, slot)) continue;
        const sStart = slot.start_time;
        const sEnd = slot.end_time || "20:00";
        const slotStartMin = timeToMinutes(sStart);
        const slotEndMin = timeToMinutes(sEnd);
        const slotCapacity = slot.max_students || 10;

        for (const tc of activeTeachers) {
          if (effectiveTeacher !== "all" && tc.id !== effectiveTeacher) continue;
          let assignedSlotIds: string[] = [];
          let workingShifts: Array<{ day?: string; start_time?: string; end_time?: string }> = [];
          try {
            if (Array.isArray(tc.assigned_slot_ids)) {
              assignedSlotIds = tc.assigned_slot_ids.map(String);
            } else if (tc.assigned_slot_ids) {
              const p = JSON.parse(String(tc.assigned_slot_ids));
              if (Array.isArray(p)) assignedSlotIds = p.map(String);
            }
            if (tc.working_shifts_json) {
              const p = JSON.parse(tc.working_shifts_json);
              if (Array.isArray(p)) workingShifts = p;
            }
          } catch {
            /* Bỏ qua JSON lỗi */
          }
          if (assignedSlotIds.length > 0 || workingShifts.length > 0) {
            const worksThisSlot =
              assignedSlotIds.includes(slot.id) ||
              workingShifts.some(
                (ws) =>
                  (!ws.day || doesScheduleDayMatch(ws.day, d)) &&
                  isTimeOverlap(ws.start_time || "00:00", ws.end_time || "23:59", sStart, sEnd)
              );
            if (!worksThisSlot) continue;
          }
          if (effectiveSubject !== "all") {
            const subObj = subjects.find((s) => s.id === effectiveSubject);
            if (
              subObj &&
              tc.specialty &&
              !tc.specialty.toLowerCase().includes(subObj.name.toLowerCase())
            ) {
              continue;
            }
          }

          const occupancyItems: Array<{
            item: { id: string; name: string };
            intervals: Array<{ startMin: number; endMin: number }>;
          }> = [];
          for (const st of activeStudents) {
            if (st.teacher_id !== tc.id) continue;
            const { intervals } = getStudentShiftIntervalsOnDay(st, d, slotStartMin, slotEndMin);
            if (intervals.length > 0) {
              occupancyItems.push({ item: { id: st.id, name: st.name }, intervals });
            }
          }
          const { peakCount: occupied, peakItems } = computePeakConcurrentOccupancy(
            slotStartMin,
            slotEndMin,
            occupancyItems
          );
          const remaining = Math.max(0, slotCapacity - occupied);
          if (remaining <= 0 || (onlySpacious && remaining < 3)) continue;

          result[d].push({
            id: `vac-slot-${slot.id}-${tc.id}-${d}`,
            day: d,
            hour: sStart.split(":")[0] + "h",
            startTime: sStart,
            endTime: sEnd,
            timeRange: `${sStart} - ${sEnd}`,
            className: "Ca mở cửa cơ sở",
            room: "",
            subjectName: tc.specialty || "Bộ môn",
            teacherId: tc.id,
            teacherName: tc.name,
            teacherSpecialty: tc.specialty || "GV",
            role: "Đứng ca",
            occupied,
            capacity: slotCapacity,
            remaining,
            students: peakItems.map((p) => p.name),
          });
        }
      }
    }
  }

  for (const d of DAYS_OF_WEEK) {
    result[d].sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
  }
  return result;
}

export function buildVacancyConsultationText(params: {
  vacanciesByDay: Record<string, SlotVacancy[]>;
  selectedDay: string;
  effectiveSubject: string;
  subjects: Subject[];
}): string {
  const { vacanciesByDay, selectedDay, effectiveSubject, subjects } = params;
  const subName =
    effectiveSubject !== "all"
      ? subjects.find((s) => s.id === effectiveSubject)?.name || "Bộ môn"
      : "các bộ môn";

  let text = `Dạ Trung Tâm xin gửi Quý Phụ Huynh thông tin các lớp học [${subName}] hiện đang CÒN CHỖ:\n\n`;
  const daysToInclude = selectedDay === "all" ? DAYS_OF_WEEK : [selectedDay];
  let hasAny = false;

  for (const d of daysToInclude) {
    const list = vacanciesByDay[d] || [];
    if (list.length === 0) continue;
    hasAny = true;
    text += `📅 ${d.toUpperCase()}:\n`;
    for (const item of list) {
      const roomDesc = item.room ? ` (${item.room})` : "";
      const roleDesc = item.role ? ` - ${item.role}` : "";
      text += ` • ${item.timeRange} | ${item.className}${roomDesc} · GV: ${item.teacherName}${roleDesc} · Còn ${item.remaining} chỗ (Đang học: ${item.occupied}/${item.capacity})\n`;
    }
    text += `\n`;
  }

  if (!hasAny) {
    text +=
      "Hiện các ca theo tiêu chí chọn đã kín chỗ, trung tâm sẽ sắp xếp lịch ưu tiên khi có học sinh đổi ca ạ!";
  } else {
    text +=
      "Quý Phụ Huynh muốn đăng ký cho bé vào khung giờ nào để trung tâm xếp lớp và giữ chỗ trước cho bé ạ?";
  }
  return text.trim();
}
