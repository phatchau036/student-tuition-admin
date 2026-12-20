"use client";

import React, { useState, useMemo, useEffect } from "react";
import { Student, Teacher, TimeSlot, Subject, ClassRoom } from "@/lib/types";
import { parseStudentScheduleSlots } from "@/lib/tuition";
import {
  GraduationCap,
  Users,
  Search,
  Printer,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  LayoutGrid,
  Columns,
} from "lucide-react";
import {
  DAYS_OF_WEEK,
  HoveredStudentInfo,
  StudentSlotEntry,
  ZoomSlotColumn,
  ZoomSlotData,
} from "./matrix/matrixTypes";
import { WeekGridView } from "./matrix/WeekGridView";
import { SingleDayView } from "./matrix/SingleDayView";
import { TeacherCentricView } from "./matrix/TeacherCentricView";
import { SlotZoomModal } from "./matrix/SlotZoomModal";
import { StudentHoverPopover } from "./matrix/StudentHoverPopover";
import { ScheduleAvailabilityModal } from "./ScheduleAvailabilityModal";
import {
  buildScheduleMatrixData,
  isClassOpenAtDayHour,
  resolveZoomShiftTeacher,
} from "./scheduleMatrixUtils";

interface ClassroomScheduleMatrixProps {
  students: Student[];
  teachers: Teacher[];
  timeSlots: TimeSlot[];
  subjects: Subject[];
  classes?: ClassRoom[];
  onSelectStudent: (student: Student) => void;
  onAddStudentToSlot?: (
    day: string,
    time: string,
    teacherId?: string,
    subjectId?: string,
    classId?: string
  ) => void;
  onRemoveStudentFromSlot?: (payload: {
    student: Student;
    day: string;
    slotHour: string;
    startTime?: string;
    endTime?: string;
    classId?: string;
  }) => Promise<boolean> | boolean | void;
  canEditSchedule?: boolean;
  canViewTuition?: boolean;
  canCreateStudent?: boolean;
  canConsultSchedule?: boolean;
  hasOverlayModalOpen?: boolean;
}

export const ClassroomScheduleMatrix: React.FC<ClassroomScheduleMatrixProps> = ({
  students,
  teachers,
  timeSlots,
  subjects,
  classes = [],
  onSelectStudent,
  onAddStudentToSlot,
  onRemoveStudentFromSlot,
  canEditSchedule = true,
  canViewTuition = true,
  canCreateStudent = true,
  canConsultSchedule = true,
  hasOverlayModalOpen = false,
}) => {
  const todayName = useMemo(() => {
    const dayIndex = new Date().getDay();
    const map = ["Chủ Nhật", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"];
    return map[dayIndex];
  }, []);

  const [viewMode, setViewMode] = useState<
    "week_grid" | "single_day" | "teacher_centric" | "availability"
  >("week_grid");
  const [activeDay, setActiveDay] = useState<string>(() => {
    const dayIndex = new Date().getDay();
    const map = ["Chủ Nhật", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"];
    return map[dayIndex] || "Thứ 2";
  });
  const [selectedTeacherTab, setSelectedTeacherTab] = useState<string>("all");

  // Filters & Search
  const [selectedClassFilter, setSelectedClassFilter] = useState<string>("all");
  const [selectedSubjectFilter, setSelectedSubjectFilter] = useState<string>("all");
  const [selectedTeacherFilter, setSelectedTeacherFilter] = useState<string>("all");
  const [selectedPaymentStatusFilter, setSelectedPaymentStatusFilter] = useState<
    "all" | "paid" | "unpaid"
  >("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [hideEmptyHours, setHideEmptyHours] = useState<boolean>(true);
  const [isHotspotMode, setIsHotspotMode] = useState<boolean>(false);

  // Cross-highlighting học viên trên toàn tuần khi hover
  const [hoveredStudentId, setHoveredStudentId] = useState<string | null>(null);

  // Real-time Clock cho vạch Bây giờ
  const [currentClock, setCurrentClock] = useState(() => {
    const now = new Date();
    return { hour: now.getHours(), minute: now.getMinutes() };
  });

  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      setCurrentClock({ hour: now.getHours(), minute: now.getMinutes() });
    }, 60000);
    return () => clearInterval(timer);
  }, []);

  // Zoom-in Modal
  const [zoomSlot, setZoomSlot] = useState<{ day: string; hour: string } | null>(null);

  // Hover preview student popover
  const [hoveredStudent, setHoveredStudent] = useState<HoveredStudentInfo | null>(null);

  const openZoomSlot = (day: string, hour: string) => {
    setHoveredStudent(null);
    setHoveredStudentId(null);
    setZoomSlot({ day, hour });
  };

  const closeZoomSlot = () => {
    setZoomSlot(null);
  };

  const handleSelectStudentClean = (st: Student) => {
    setHoveredStudent(null);
    setHoveredStudentId(null);
    onSelectStudent(st);
  };

  useEffect(() => {
    if (!zoomSlot || hasOverlayModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setZoomSlot(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [zoomSlot, hasOverlayModalOpen]);

  const matrixData = useMemo(
    () => buildScheduleMatrixData(students, teachers, classes),
    [students, teachers, classes]
  );

  const unassignedStudentIds = useMemo(() => {
    const ids = new Set<string>();
    const hasResolvedSlot = new Set<string>();
    for (const d of DAYS_OF_WEEK) {
      for (const h in matrixData[d]) {
        const hourMap = matrixData[d][h];
        for (const tcId in hourMap) {
          for (const item of hourMap[tcId]) {
            if (tcId === "unassigned") {
              ids.add(item.student.id);
            } else {
              hasResolvedSlot.add(item.student.id);
            }
          }
        }
      }
    }
    for (const st of students) {
      if (st.status === "dropped") continue;
      if (!hasResolvedSlot.has(st.id) && (!st.teacher_id || st.teacher_id === "unassigned")) {
        ids.add(st.id);
      }
    }
    return ids;
  }, [matrixData, students]);

  const hotspotIssueCount = useMemo(() => {
    let count = 0;
    students.forEach((st) => {
      if (st.status === "dropped") return;
      const isUnassigned = unassignedStudentIds.has(st.id);
      const isOverdue = st.status !== "reserved" && Boolean(st.is_overdue);
      if (isUnassigned || isOverdue) count++;
    });
    return count;
  }, [students, unassignedStudentIds]);

  const isStudentMatched = (st: Student, effectiveClassId?: string) => {
    if (isHotspotMode) {
      const isUnassigned = unassignedStudentIds.has(st.id);
      const isOverdue = st.status !== "reserved" && Boolean(st.is_overdue);
      if (!isUnassigned && !isOverdue) return false;
    }
    if (canViewTuition && selectedPaymentStatusFilter !== "all") {
      if (selectedPaymentStatusFilter === "paid" && st.payment_status !== "paid") return false;
      if (selectedPaymentStatusFilter === "unpaid" && st.payment_status === "paid") return false;
    }
    if (
      selectedClassFilter !== "all" &&
      (effectiveClassId || st.class_id || "") !== selectedClassFilter
    ) {
      return false;
    }
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      st.name.toLowerCase().includes(q) ||
      (st.phone && st.phone.includes(q)) ||
      (st.class_name && st.class_name.toLowerCase().includes(q)) ||
      (st.subject_name && st.subject_name.toLowerCase().includes(q)) ||
      (st.teacher_name && st.teacher_name.toLowerCase().includes(q))
    );
  };

  const isSubjectMatched = (subName: string, studentSubId?: string) => {
    if (selectedSubjectFilter === "all") return true;
    const subObj = subjects.find((s) => s.id === selectedSubjectFilter);
    if (!subObj) return true;
    return (
      (subName && subName.toLowerCase() === subObj.name.toLowerCase()) ||
      studentSubId === selectedSubjectFilter
    );
  };

  const allWeekHours = useMemo(() => {
    const hourSet = new Set<string>(["08h", "09h", "10h", "17h", "18h", "19h", "20h"]);
    const addHourRange = (startTime?: string, endTime?: string) => {
      if (!startTime) return;
      const [sh, sm] = String(startTime).split(":").map(Number);
      if (isNaN(sh) || sh < 0 || sh > 23) return;
      if (!endTime) {
        hourSet.add(`${String(sh).padStart(2, "0")}h`);
        return;
      }
      const [eh, em] = String(endTime).split(":").map(Number);
      const endMin = !isNaN(eh) ? eh * 60 + (em || 0) : sh * 60 + (sm || 0) + 60;
      const lastH = Math.min(23, Math.floor(Math.max(sh * 60, endMin - 1) / 60));
      for (let h = sh; h <= lastH; h++) {
        hourSet.add(`${String(h).padStart(2, "0")}h`);
      }
    };

    timeSlots.forEach((slot) => {
      addHourRange(slot.start_time, slot.end_time);
    });

    classes.forEach((cls) => {
      if (cls.status === "closed" || !cls.schedule_json) return;
      try {
        const items = JSON.parse(cls.schedule_json);
        if (Array.isArray(items)) {
          items.forEach((it: { start_time?: string; end_time?: string }) => {
            addHourRange(it?.start_time, it?.end_time);
          });
        }
      } catch {
        /* Bỏ qua có chủ đích: lỗi không ảnh hưởng luồng chính. */
      }
    });

    students.forEach((st) => {
      if (st.status === "dropped") return;
      const slots = parseStudentScheduleSlots(st, teachers);
      slots.forEach((s) => {
        if (Array.isArray(s.coveredHours) && s.coveredHours.length > 0) {
          s.coveredHours.forEach((ch) => {
            const num = parseInt(ch.replace("h", ""), 10);
            if (!isNaN(num) && num >= 0 && num <= 23) {
              hourSet.add(`${String(num).padStart(2, "0")}h`);
            }
          });
        } else if (s.hourSlot && s.hourSlot.includes("h")) {
          const num = parseInt(s.hourSlot.replace("h", ""), 10);
          if (!isNaN(num) && num >= 0 && num <= 23) {
            hourSet.add(`${String(num).padStart(2, "0")}h`);
          }
        }
      });
    });

    let sorted = Array.from(hourSet).sort((a, b) => {
      const numA = parseInt(a.replace("h", ""), 10) || 0;
      const numB = parseInt(b.replace("h", ""), 10) || 0;
      return numA - numB;
    });

    if (hideEmptyHours) {
      sorted = sorted.filter((h) => {
        for (const d of DAYS_OF_WEEK) {
          const hourMap = matrixData[d]?.[h];
          if (!hourMap) continue;
          for (const tcId in hourMap) {
            if (selectedTeacherFilter !== "all" && tcId !== selectedTeacherFilter) continue;
            for (const item of hourMap[tcId]) {
              if (
                isStudentMatched(item.student, item.effectiveClassId) &&
                isSubjectMatched(item.subjectName, item.student.subject_id)
              ) {
                return true;
              }
            }
          }
        }
        return false;
      });
    }

    return sorted;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Bộ lọc đọc state hiện hành; thêm vào deps gây tính lại dư thừa.
  }, [
    students,
    timeSlots,
    classes,
    teachers,
    hideEmptyHours,
    matrixData,
    selectedTeacherFilter,
    selectedClassFilter,
    selectedPaymentStatusFilter,
    searchQuery,
    selectedSubjectFilter,
    isHotspotMode,
  ]);

  const getSlotFilteredEntries = (day: string, hour: string): StudentSlotEntry[] => {
    const hourMap = matrixData[day]?.[hour] || {};
    const results: StudentSlotEntry[] = [];
    const seenStudentIndexes = new Map<string, number>();

    for (const tcId in hourMap) {
      if (selectedTeacherFilter !== "all" && tcId !== selectedTeacherFilter) continue;
      for (const item of hourMap[tcId]) {
        if (
          isStudentMatched(item.student, item.effectiveClassId) &&
          isSubjectMatched(item.subjectName, item.student.subject_id)
        ) {
          if (selectedTeacherFilter === "all") {
            const existingIndex = seenStudentIndexes.get(item.student.id);
            if (existingIndex !== undefined) {
              if (results[existingIndex]?.isContinuing && !item.isContinuing) {
                results[existingIndex] = item;
              }
              continue;
            }
            seenStudentIndexes.set(item.student.id, results.length);
          }
          results.push(item);
        }
      }
    }

    return results.sort((a, b) => {
      const aStart = a.startTime || a.timeDetail.split("-")[0]?.trim() || "00:00";
      const bStart = b.startTime || b.timeDetail.split("-")[0]?.trim() || "00:00";
      return aStart.localeCompare(bStart);
    });
  };

  const overallStats = useMemo(() => {
    let totalSlots = 0;
    let paidCount = 0;
    let unpaidCount = 0;
    let unassignedCount = 0;

    for (const d of DAYS_OF_WEEK) {
      for (const h of allWeekHours) {
        const hourMap = matrixData[d]?.[h];
        if (!hourMap) continue;
        const seenInCell = new Set<string>();
        for (const tcId in hourMap) {
          if (selectedTeacherFilter !== "all" && tcId !== selectedTeacherFilter) continue;
          for (const item of hourMap[tcId]) {
            if (item.isContinuing) continue;
            if (
              !isStudentMatched(item.student, item.effectiveClassId) ||
              !isSubjectMatched(item.subjectName, item.student.subject_id)
            )
              continue;
            if (seenInCell.has(item.student.id)) continue;
            seenInCell.add(item.student.id);
            totalSlots++;
            if (item.student.status !== "reserved") {
              if (item.student.payment_status === "paid") paidCount++;
              else unpaidCount++;
            }
            if (tcId === "unassigned") unassignedCount++;
          }
        }
      }
    }

    return { totalSlots, paidCount, unpaidCount, unassignedCount };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Bộ lọc đọc trực tiếp từ state hiện hành giống dayStatsMap.
  }, [
    matrixData,
    allWeekHours,
    selectedTeacherFilter,
    selectedClassFilter,
    selectedSubjectFilter,
    selectedPaymentStatusFilter,
    searchQuery,
    isHotspotMode,
  ]);

  const filteredMatrixData = useMemo(() => {
    const next: Record<string, Record<string, Record<string, StudentSlotEntry[]>>> = {};
    for (const d of DAYS_OF_WEEK) {
      next[d] = {};
      const dayMap = matrixData[d] || {};
      for (const h in dayMap) {
        next[d][h] = {};
        const hourMap = dayMap[h] || {};
        for (const tcId in hourMap) {
          next[d][h][tcId] = hourMap[tcId].filter(
            (item) =>
              isStudentMatched(item.student, item.effectiveClassId) &&
              isSubjectMatched(item.subjectName, item.student.subject_id)
          );
        }
      }
    }
    return next;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Tái sử dụng matcher hiện tại.
  }, [
    matrixData,
    selectedClassFilter,
    selectedSubjectFilter,
    selectedPaymentStatusFilter,
    searchQuery,
    isHotspotMode,
    subjects,
    canViewTuition,
  ]);

  const dayStatsMap = useMemo(() => {
    const map: Record<string, { total: number; unpaid: number; unassigned: number }> = {};
    for (const d of DAYS_OF_WEEK) {
      let total = 0;
      let unpaid = 0;
      let unassigned = 0;
      const seenStudentIds = new Set<string>();

      for (const h of allWeekHours) {
        const hourMap = matrixData[d]?.[h];
        if (!hourMap) continue;
        for (const tcId in hourMap) {
          if (selectedTeacherFilter !== "all" && tcId !== selectedTeacherFilter) continue;
          for (const item of hourMap[tcId]) {
            if (item.isContinuing) continue;
            if (
              !isStudentMatched(item.student, item.effectiveClassId) ||
              !isSubjectMatched(item.subjectName, item.student.subject_id)
            )
              continue;

            if (seenStudentIds.has(item.student.id)) continue;
            seenStudentIds.add(item.student.id);

            total++;
            if (item.student.status !== "reserved" && item.student.payment_status !== "paid")
              unpaid++;
            if (tcId === "unassigned") unassigned++;
          }
        }
      }
      map[d] = { total, unpaid, unassigned };
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Tái sử dụng matcher hiện tại.
  }, [
    matrixData,
    allWeekHours,
    selectedTeacherFilter,
    selectedClassFilter,
    selectedPaymentStatusFilter,
    searchQuery,
    selectedSubjectFilter,
    isHotspotMode,
    subjects,
  ]);

  const singleDayHours = useMemo(() => {
    if (!hideEmptyHours) {
      return allWeekHours;
    }
    return allWeekHours.filter((h) => getSlotFilteredEntries(activeDay, h).length > 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Tái sử dụng getSlotFilteredEntries.
  }, [
    allWeekHours,
    hideEmptyHours,
    activeDay,
    matrixData,
    selectedTeacherFilter,
    selectedClassFilter,
    selectedPaymentStatusFilter,
    searchQuery,
    selectedSubjectFilter,
    isHotspotMode,
    subjects,
  ]);

  const zoomSlotData = useMemo<ZoomSlotData | null>(() => {
    if (!zoomSlot) return null;

    const entries = getSlotFilteredEntries(zoomSlot.day, zoomSlot.hour);
    const columns: ZoomSlotColumn[] = [];
    const columnMap = new Map<string, ZoomSlotColumn>();

    // Đếm sĩ số đang học thực tế (không bị cắt bởi bộ lọc tìm kiếm/học phí) theo từng lớp tại ca này
    const rawHourMap = matrixData[zoomSlot.day]?.[zoomSlot.hour] || {};
    const activeIdsByClass = new Map<string, Set<string>>();
    const allIdsByClass = new Map<string, Set<string>>();
    for (const tcId in rawHourMap) {
      for (const item of rawHourMap[tcId]) {
        const cid = item.effectiveClassId || item.student.class_id;
        if (!cid) continue;
        const allSet = allIdsByClass.get(cid) || new Set<string>();
        allSet.add(item.student.id);
        allIdsByClass.set(cid, allSet);
        if (!item.student.status || item.student.status === "studying") {
          const actSet = activeIdsByClass.get(cid) || new Set<string>();
          actSet.add(item.student.id);
          activeIdsByClass.set(cid, actSet);
        }
      }
    }

    const visibleClasses = classes
      .filter((cls) => cls.status !== "closed")
      .filter((cls) => selectedClassFilter === "all" || cls.id === selectedClassFilter)
      .filter((cls) => selectedSubjectFilter === "all" || cls.subject_id === selectedSubjectFilter)
      .filter(
        (cls) =>
          isClassOpenAtDayHour(cls, zoomSlot.day, zoomSlot.hour) ||
          (allIdsByClass.get(cls.id)?.size || 0) > 0
      );

    for (const cls of visibleClasses) {
      const resolvedTc = resolveZoomShiftTeacher(cls, teachers, zoomSlot.day, zoomSlot.hour);
      if (
        selectedTeacherFilter !== "all" &&
        !resolvedTc.matchedIds.includes(selectedTeacherFilter) &&
        cls.teacher_id !== selectedTeacherFilter
      ) {
        continue;
      }
      const column: ZoomSlotColumn = {
        id: cls.id,
        name: cls.name,
        subjectName: cls.subject_name,
        teacherName: resolvedTc.teacherName,
        teacherId: resolvedTc.teacherId,
        subjectId: cls.subject_id,
        room: cls.room,
        maxStudents: Number(cls.max_students) || 0,
        concurrentCount: activeIdsByClass.get(cls.id)?.size ?? 0,
        color: cls.color || "indigo",
        entries: [],
        isClass: true,
      };
      columns.push(column);
      columnMap.set(column.id, column);
    }

    for (const entry of entries) {
      const classId = entry.effectiveClassId || entry.student.class_id || "";
      const targetClass = classId ? columnMap.get(classId) : undefined;

      if (targetClass) {
        targetClass.entries.push(entry);
        continue;
      }

      if (selectedClassFilter !== "all" && classId !== selectedClassFilter) continue;

      const orphanKey = classId || "__unassigned";
      let orphanColumn = columnMap.get(orphanKey);
      if (!orphanColumn) {
        orphanColumn = {
          id: orphanKey,
          name: classId
            ? entry.effectiveClassName || entry.student.class_name || "Lớp khác"
            : "Chưa xếp lớp",
          subjectName: entry.student.subject_name,
          teacherName: undefined,
          maxStudents: 0,
          color: "slate",
          entries: [],
          isClass: false,
        };
        columns.push(orphanColumn);
        columnMap.set(orphanKey, orphanColumn);
      }
      orphanColumn.entries.push(entry);
    }

    for (const column of columns) {
      const seen = new Set<string>();
      column.entries = column.entries.filter((entry) => {
        if (seen.has(entry.student.id)) return false;
        seen.add(entry.student.id);
        return true;
      });
      column.entries.sort((a, b) => {
        const aStart = a.startTime || a.timeDetail.split("-")[0]?.trim() || "00:00";
        const bStart = b.startTime || b.timeDetail.split("-")[0]?.trim() || "00:00";
        return aStart.localeCompare(bStart);
      });
    }

    return {
      day: zoomSlot.day,
      hour: zoomSlot.hour,
      entries,
      columns,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Tái sử dụng getSlotFilteredEntries.
  }, [
    zoomSlot,
    matrixData,
    classes,
    selectedClassFilter,
    selectedTeacherFilter,
    selectedPaymentStatusFilter,
    searchQuery,
    selectedSubjectFilter,
    isHotspotMode,
    subjects,
  ]);

  return (
    <div className="space-y-4 font-sans ui-fade-in">
      {/* THANH CÔNG CỤ 2 TẦNG */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-3 space-y-2.5">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl text-xs font-semibold w-full sm:w-auto flex items-center gap-1 overflow-x-auto scrollbar-none select-none">
            <button
              type="button"
              onClick={() => setViewMode("week_grid")}
              className={`px-3 py-1.5 rounded-lg transition flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                viewMode === "week_grid"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Lưới 7 Ngày</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setViewMode("single_day");
                setActiveDay(todayName);
              }}
              className={`px-3 py-1.5 rounded-lg transition flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                viewMode === "single_day"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <Columns className="w-3.5 h-3.5" />
              <span>Theo Thứ</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode("teacher_centric")}
              className={`px-3 py-1.5 rounded-lg transition flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                viewMode === "teacher_centric"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5" />
              <span>Theo GV</span>
            </button>

            {canConsultSchedule && (
              <button
                type="button"
                onClick={() => setViewMode("availability")}
                className={`px-3 py-1.5 rounded-lg transition flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  viewMode === "availability"
                    ? "bg-indigo-600 text-white"
                    : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Ca Trống &amp; Tư Vấn</span>
              </button>
            )}
          </div>

          {viewMode !== "availability" && (
            <div className="hidden md:flex items-center gap-3 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-indigo-500" />
                <strong>{overallStats.totalSlots}</strong> lượt học
              </span>
              {canViewTuition && (
                <>
                  <span className="text-slate-300 dark:text-slate-700">•</span>
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <strong>{overallStats.paidCount}</strong> đã đóng
                  </span>
                  {overallStats.unpaidCount > 0 && (
                    <>
                      <span className="text-slate-300 dark:text-slate-700">•</span>
                      <span className="font-semibold text-amber-600 dark:text-amber-400 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5" />
                        <strong>{overallStats.unpaidCount}</strong> chưa đóng
                      </span>
                    </>
                  )}
                </>
              )}
            </div>
          )}

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={() => window.print()}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition cursor-pointer"
              title="In sơ đồ lớp học ra máy in hoặc lưu PDF"
            >
              <Printer className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* TẦNG 2: Bộ Lọc & Tìm Kiếm */}
        <div className="flex items-center gap-2 flex-wrap text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
          {viewMode !== "availability" && (
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Tìm tên, SĐT, môn học, giáo viên..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          )}

          <select
            value={selectedSubjectFilter}
            onChange={(e) => setSelectedSubjectFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 outline-none cursor-pointer"
          >
            <option value="all">Tất cả Bộ môn</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          {classes.length > 0 && (
            <select
              value={selectedClassFilter}
              onChange={(e) => setSelectedClassFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 outline-none cursor-pointer max-w-[160px] truncate"
            >
              <option value="all">Tất cả Lớp ({classes.length})</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.room ? `(${c.room})` : ""}
                </option>
              ))}
            </select>
          )}

          {viewMode !== "availability" && canViewTuition && (
            <select
              value={selectedPaymentStatusFilter}
              onChange={(e) =>
                setSelectedPaymentStatusFilter(e.target.value as "all" | "paid" | "unpaid")
              }
              className="px-2.5 py-1.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 outline-none cursor-pointer"
            >
              <option value="all">Tất cả học phí</option>
              <option value="paid">✓ Đã đóng phí</option>
              <option value="unpaid">✗ Chưa đóng phí</option>
            </select>
          )}

          {viewMode !== "teacher_centric" && (
            <select
              value={selectedTeacherFilter}
              onChange={(e) => setSelectedTeacherFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 outline-none cursor-pointer"
            >
              <option value="all">Tất cả GV ({teachers.length})</option>
              {teachers.map((tc) => (
                <option key={tc.id} value={tc.id}>
                  {tc.name}
                </option>
              ))}
            </select>
          )}

          {viewMode !== "availability" && (
            <>
              <label className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer select-none font-semibold hover:bg-slate-100 dark:hover:bg-slate-700">
                <input
                  type="checkbox"
                  checked={hideEmptyHours}
                  onChange={(e) => setHideEmptyHours(e.target.checked)}
                  className="rounded text-indigo-600 focus:ring-indigo-500 w-3.5 h-3.5"
                />
                <span>Ẩn ca trống</span>
              </label>

              <button
                type="button"
                onClick={() => setIsHotspotMode(!isHotspotMode)}
                className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  isHotspotMode
                    ? "bg-rose-600 text-white border-rose-600 shadow-xs"
                    : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-300"
                }`}
                title="Bật/Tắt chế độ Điểm Nóng: Chỉ lọc các học viên chưa xếp giáo viên hoặc nợ học phí"
              >
                <span>🔥 Điểm Nóng</span>
                {hotspotIssueCount > 0 && (
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                      isHotspotMode
                        ? "bg-white text-rose-700"
                        : "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                    }`}
                  >
                    {hotspotIssueCount}
                  </span>
                )}
              </button>
            </>
          )}
        </div>
      </div>

      {viewMode === "availability" && canConsultSchedule && (
        <ScheduleAvailabilityModal
          isOpen
          inlineMode
          externalSubjectId={selectedSubjectFilter}
          externalClassId={selectedClassFilter}
          externalTeacherId={selectedTeacherFilter}
          onClose={() => setViewMode("week_grid")}
          students={students}
          teachers={teachers}
          classes={classes}
          timeSlots={timeSlots}
          subjects={subjects}
          onSelectSlotToEnroll={onAddStudentToSlot}
        />
      )}

      {viewMode === "week_grid" && (
        <WeekGridView
          todayName={todayName}
          currentClock={currentClock}
          allWeekHours={allWeekHours}
          dayStatsMap={dayStatsMap}
          canViewTuition={canViewTuition}
          canCreateStudent={canCreateStudent}
          hoveredStudentId={hoveredStudentId}
          onHoverStudentId={setHoveredStudentId}
          onSetHoveredStudent={setHoveredStudent}
          getSlotFilteredEntries={getSlotFilteredEntries}
          onOpenZoomSlot={openZoomSlot}
          onSelectStudent={handleSelectStudentClean}
          onAddStudentToSlot={onAddStudentToSlot}
        />
      )}

      {viewMode === "single_day" && (
        <SingleDayView
          activeDay={activeDay}
          onSelectDay={setActiveDay}
          todayName={todayName}
          dayStatsMap={dayStatsMap}
          singleDayHours={singleDayHours}
          hideEmptyHours={hideEmptyHours}
          onShowEmptyHours={() => setHideEmptyHours(false)}
          canViewTuition={canViewTuition}
          canCreateStudent={canCreateStudent}
          getSlotFilteredEntries={getSlotFilteredEntries}
          onOpenZoomSlot={openZoomSlot}
          onSelectStudent={handleSelectStudentClean}
          onAddStudentToSlot={onAddStudentToSlot}
        />
      )}

      {viewMode === "teacher_centric" && (
        <TeacherCentricView
          teachers={teachers}
          selectedTeacherTab={selectedTeacherTab}
          onSelectTeacherTab={setSelectedTeacherTab}
          allWeekHours={allWeekHours}
          matrixData={filteredMatrixData}
          canViewTuition={canViewTuition}
          onSelectStudent={handleSelectStudentClean}
        />
      )}

      {zoomSlot && zoomSlotData && (
        <SlotZoomModal
          key={`${zoomSlotData.day}-${zoomSlotData.hour}`}
          zoomSlotData={zoomSlotData}
          canViewTuition={canViewTuition}
          canEditSchedule={canEditSchedule}
          canCreateStudent={canCreateStudent}
          onClose={closeZoomSlot}
          onSelectStudent={handleSelectStudentClean}
          onAddStudentToSlot={onAddStudentToSlot}
          onRemoveStudentFromSlot={onRemoveStudentFromSlot}
        />
      )}

      {/* POPOVER HOVER CHI TIẾT HỌC VIÊN */}
      <StudentHoverPopover hoveredStudent={hoveredStudent} canViewTuition={canViewTuition} />
    </div>
  );
};
