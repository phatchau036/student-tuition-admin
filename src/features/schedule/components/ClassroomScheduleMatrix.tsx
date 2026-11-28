"use client";

import React, { useState, useMemo, useEffect } from "react";
import { Student, Teacher, TimeSlot, Subject, ClassRoom, DbRow } from "@/lib/types";
import { parseStudentScheduleSlots } from "@/lib/tuition";
import {
  Clock,
  GraduationCap,
  Users,
  Search,
  BookOpen,
  Printer,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Phone,
  LayoutGrid,
  Columns,
  User,
  ArrowRight,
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
  onOpenConsultation?: () => void;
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
  onOpenConsultation,
}) => {
  const todayName = useMemo(() => {
    const dayIndex = new Date().getDay();
    const map = ["Chủ Nhật", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"];
    return map[dayIndex];
  }, []);

  const [viewMode, setViewMode] = useState<"week_grid" | "single_day" | "teacher_centric">(
    "week_grid"
  );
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

  const openZoomSlot = (day: string, hour: string) => {
    setZoomSlot({ day, hour });
  };

  const closeZoomSlot = () => {
    setZoomSlot(null);
  };

  useEffect(() => {
    if (!zoomSlot) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setZoomSlot(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [zoomSlot]);

  // Hover preview student popover
  const [hoveredStudent, setHoveredStudent] = useState<HoveredStudentInfo | null>(null);

  const hotspotIssueCount = useMemo(() => {
    let count = 0;
    students.forEach((st) => {
      if (st.status === "dropped") return;
      const isUnassigned = !st.teacher_id || st.teacher_id === "unassigned";
      const isOverdue = Boolean(st.is_overdue);
      if (isUnassigned || isOverdue) count++;
    });
    return count;
  }, [students]);

  const isStudentMatched = (st: Student) => {
    if (isHotspotMode) {
      const isUnassigned = !st.teacher_id || st.teacher_id === "unassigned";
      const isOverdue = Boolean(st.is_overdue);
      if (!isUnassigned && !isOverdue) return false;
    }
    if (canViewTuition && selectedPaymentStatusFilter !== "all") {
      if (selectedPaymentStatusFilter === "paid" && st.payment_status !== "paid") return false;
      if (selectedPaymentStatusFilter === "unpaid" && st.payment_status === "paid") return false;
    }
    if (selectedClassFilter !== "all" && st.class_id !== selectedClassFilter) {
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

  const matrixData = useMemo(() => {
    const data: Record<string, Record<string, Record<string, StudentSlotEntry[]>>> = {};
    for (const d of DAYS_OF_WEEK) {
      data[d] = {};
    }

    for (const st of students) {
      if (st.status === "dropped") continue;

      const parsedSlots = parseStudentScheduleSlots(st, teachers);

      for (const slot of parsedSlots) {
        const d = slot.day;
        if (!data[d]) continue;

        const coveredHours =
          slot.coveredHours && slot.coveredHours.length > 0 ? slot.coveredHours : [slot.hourSlot];

        for (let idx = 0; idx < coveredHours.length; idx++) {
          const h = coveredHours[idx];
          const isContinuing = idx > 0;
          const currentHNum = parseInt(h.replace("h", ""), 10);

          let currentTargetTeacherIds: string[] = [];
          if (st.class_teacher_assignments_json) {
            try {
              const assignments = JSON.parse(st.class_teacher_assignments_json);
              if (Array.isArray(assignments)) {
                const matched = assignments.filter((a: DbRow) => {
                  const matchDay = !a.day || a.day === "Tất cả các ngày" || a.day.includes(d);
                  if (!matchDay) return false;
                  if (!a.start_time || !a.end_time) return true;
                  const [sh] = a.start_time.split(":").map(Number);
                  const [eh] = a.end_time.split(":").map(Number);
                  return currentHNum >= sh && currentHNum < eh;
                });
                currentTargetTeacherIds = matched.map((m: DbRow) => m.teacher_id).filter(Boolean);
              }
            } catch {
              /* Bỏ qua có chủ đích: lỗi không ảnh hưởng luồng chính. */
            }
          }

          if (currentTargetTeacherIds.length === 0) {
            currentTargetTeacherIds =
              slot.matchedTeacherIds && slot.matchedTeacherIds.length > 0
                ? slot.matchedTeacherIds
                : [st.teacher_id || slot.detectedTeacherId || "unassigned"];
          }

          if (!data[d][h]) {
            data[d][h] = {};
            for (const tc of teachers) {
              data[d][h][tc.id] = [];
            }
            data[d][h]["unassigned"] = [];
          }

          for (const resolvedTeacherId of currentTargetTeacherIds) {
            const targetTeacherId = data[d][h][resolvedTeacherId]
              ? resolvedTeacherId
              : "unassigned";
            const subName = slot.subjectName || st.subject_name || "Piano";
            const tcObj = teachers.find((t) => t.id === targetTeacherId);

            if (data[d][h][targetTeacherId].some((e) => e.student.id === st.id)) continue;

            data[d][h][targetTeacherId].push({
              student: st,
              timeDetail: slot.timeDetail,
              subjectName: subName,
              teacherId: targetTeacherId,
              teacherName:
                tcObj?.name || (targetTeacherId === "unassigned" ? "Chờ gán GV" : undefined),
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
  }, [students, teachers]);

  const allWeekHours = useMemo(() => {
    const hourSet = new Set<string>(["08h", "09h", "10h", "17h", "18h", "19h", "20h"]);

    timeSlots.forEach((slot) => {
      if (slot.start_time) {
        const h = parseInt(slot.start_time.split(":")[0], 10);
        if (!isNaN(h)) hourSet.add(`${String(h).padStart(2, "0")}h`);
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
                isStudentMatched(item.student) &&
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
    teachers,
    hideEmptyHours,
    matrixData,
    selectedTeacherFilter,
    selectedPaymentStatusFilter,
    searchQuery,
    selectedSubjectFilter,
  ]);

  const getSlotFilteredEntries = (day: string, hour: string): StudentSlotEntry[] => {
    const hourMap = matrixData[day]?.[hour] || {};
    const results: StudentSlotEntry[] = [];
    const seenStudentIndexes = new Map<string, number>();

    for (const tcId in hourMap) {
      if (selectedTeacherFilter !== "all" && tcId !== selectedTeacherFilter) continue;
      for (const item of hourMap[tcId]) {
        if (
          isStudentMatched(item.student) &&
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
        for (const tcId in hourMap) {
          for (const item of hourMap[tcId]) {
            if (item.isContinuing) continue;
            totalSlots++;
            if (item.student.payment_status === "paid") paidCount++;
            else unpaidCount++;
            if (tcId === "unassigned") unassignedCount++;
          }
        }
      }
    }

    return { totalSlots, paidCount, unpaidCount, unassignedCount };
  }, [matrixData, allWeekHours]);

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
              !isStudentMatched(item.student) ||
              !isSubjectMatched(item.subjectName, item.student.subject_id)
            )
              continue;

            if (seenStudentIds.has(item.student.id)) continue;
            seenStudentIds.add(item.student.id);

            total++;
            if (item.student.payment_status !== "paid") unpaid++;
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
    selectedPaymentStatusFilter,
    searchQuery,
    selectedSubjectFilter,
    isHotspotMode,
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
    selectedPaymentStatusFilter,
    searchQuery,
    selectedSubjectFilter,
    isHotspotMode,
  ]);

  const zoomSlotData = useMemo<ZoomSlotData | null>(() => {
    if (!zoomSlot) return null;

    const entries = getSlotFilteredEntries(zoomSlot.day, zoomSlot.hour);
    const columns: ZoomSlotColumn[] = [];
    const columnMap = new Map<string, ZoomSlotColumn>();

    const visibleClasses = classes
      .filter((cls) => cls.status !== "closed")
      .filter((cls) => selectedClassFilter === "all" || cls.id === selectedClassFilter);

    for (const cls of visibleClasses) {
      const column: ZoomSlotColumn = {
        id: cls.id,
        name: cls.name,
        subjectName: cls.subject_name,
        teacherName: cls.teacher_name,
        teacherId: cls.teacher_id,
        subjectId: cls.subject_id,
        room: cls.room,
        maxStudents: Number(cls.max_students) || 0,
        color: cls.color || "indigo",
        entries: [],
        isClass: true,
      };
      columns.push(column);
      columnMap.set(column.id, column);
    }

    for (const entry of entries) {
      const classId = entry.student.class_id || "";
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
          name: classId ? entry.student.class_name || "Lớp khác" : "Chưa xếp lớp",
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
    <div className="space-y-4 font-sans animate-in fade-in duration-200">
      {/* THANH CÔNG CỤ 2 TẦNG */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl p-3 shadow-xs space-y-2.5">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative p-1 bg-slate-100 dark:bg-slate-800/80 rounded-2xl text-xs font-bold w-full sm:w-[420px] flex items-center select-none">
            <div
              className="absolute top-1 bottom-1 rounded-xl bg-indigo-600 shadow-sm transition-all duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] pointer-events-none"
              style={{
                left:
                  viewMode === "week_grid"
                    ? "4px"
                    : viewMode === "single_day"
                      ? "calc(33.333% + 2px)"
                      : "calc(66.666%)",
                width: "calc(33.333% - 4px)",
              }}
            />

            <button
              type="button"
              onClick={() => setViewMode("week_grid")}
              className={`relative z-10 flex-1 px-3 py-1.5 rounded-xl transition-colors duration-200 flex items-center justify-center gap-1.5 cursor-pointer ${
                viewMode === "week_grid"
                  ? "text-white font-black"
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
              className={`relative z-10 flex-1 px-3 py-1.5 rounded-xl transition-colors duration-200 flex items-center justify-center gap-1.5 cursor-pointer ${
                viewMode === "single_day"
                  ? "text-white font-black"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <Columns className="w-3.5 h-3.5" />
              <span>Theo Thứ</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode("teacher_centric")}
              className={`relative z-10 flex-1 px-3 py-1.5 rounded-xl transition-colors duration-200 flex items-center justify-center gap-1.5 cursor-pointer ${
                viewMode === "teacher_centric"
                  ? "text-white font-black"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5" />
              <span>Theo GV</span>
            </button>
          </div>

          <div className="hidden md:flex items-center gap-3 px-3 py-1.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 text-xs">
            <span className="text-slate-300 dark:text-slate-700">•</span>
            <span className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-indigo-500" />
              <strong>{overallStats.totalSlots}</strong> lượt học
            </span>
            {canViewTuition && (
              <>
                <span className="text-slate-300 dark:text-slate-700">•</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <strong>{overallStats.paidCount}</strong> đã đóng
                </span>
                {overallStats.unpaidCount > 0 && (
                  <>
                    <span className="text-slate-300 dark:text-slate-700">•</span>
                    <span className="font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5" />
                      <strong>{overallStats.unpaidCount}</strong> chưa đóng
                    </span>
                  </>
                )}
              </>
            )}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            {onOpenConsultation && (
              <button
                type="button"
                onClick={onOpenConsultation}
                className="px-3 py-1.5 text-xs font-bold rounded-xl border border-amber-200 dark:border-amber-800/80 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 text-amber-900 dark:text-amber-300 flex items-center gap-1.5 transition cursor-pointer active:scale-95 shadow-2xs"
                title="Mở bảng tra cứu chỗ trống và sao chép mẫu tin nhắn Zalo tư vấn phụ huynh"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                <span>Tư Vấn Ca Trống</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => window.print()}
              className="p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition cursor-pointer"
              title="In sơ đồ lớp học ra máy in hoặc lưu PDF"
            >
              <Printer className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* TẦNG 2: Bộ Lọc & Tìm Kiếm */}
        <div className="flex items-center gap-2 flex-wrap text-xs pt-1 border-t border-slate-100 dark:border-slate-800">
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

          {canViewTuition && (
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

          <label className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer select-none font-semibold hover:bg-slate-100">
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
        </div>
      </div>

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
          onSelectStudent={onSelectStudent}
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
          onSelectStudent={onSelectStudent}
          onAddStudentToSlot={onAddStudentToSlot}
        />
      )}

      {viewMode === "teacher_centric" && (
        <TeacherCentricView
          teachers={teachers}
          selectedTeacherTab={selectedTeacherTab}
          onSelectTeacherTab={setSelectedTeacherTab}
          allWeekHours={allWeekHours}
          matrixData={matrixData}
          canViewTuition={canViewTuition}
          onSelectStudent={onSelectStudent}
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
          onSelectStudent={onSelectStudent}
          onAddStudentToSlot={onAddStudentToSlot}
          onRemoveStudentFromSlot={onRemoveStudentFromSlot}
        />
      )}

      {/* POPOVER HOVER CHI TIẾT HỌC VIÊN */}
      {hoveredStudent && (
        <div
          className="fixed z-50 bg-slate-900/95 dark:bg-slate-800/95 text-white p-3 rounded-2xl shadow-2xl border border-slate-700 backdrop-blur-md pointer-events-none w-64 animate-in fade-in zoom-in-95 duration-150"
          style={{
            top: Math.min(window.innerHeight - 180, Math.max(10, hoveredStudent.y - 10)),
            left: Math.min(window.innerWidth - 270, hoveredStudent.x),
          }}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="font-extrabold text-sm text-amber-300 truncate">
              {hoveredStudent.student.name}
            </span>
            {canViewTuition && (
              <span
                className={`text-[9px] font-black px-2 py-0.5 rounded-full ${
                  hoveredStudent.student.payment_status === "paid"
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                    : "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                }`}
              >
                {hoveredStudent.student.payment_status === "paid" ? "Đã Đóng Phí" : "Chưa Đóng Phí"}
              </span>
            )}
          </div>

          <div className="space-y-1 text-xs text-slate-300">
            <div className="flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-slate-400" />
              <span>{hoveredStudent.student.phone || "Chưa có SĐT"}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-indigo-400" />
              <span>
                Môn: {hoveredStudent.subjectName} (
                {hoveredStudent.student.level_name || "Tiêu chuẩn"})
              </span>
            </div>
            {hoveredStudent.timeDetail && (
              <div className="flex items-center gap-1.5 text-amber-300 font-mono">
                <Clock className="w-3.5 h-3.5" />
                <span>Giờ học riêng: {hoveredStudent.timeDetail}</span>
              </div>
            )}
            {hoveredStudent.student.teacher_name && (
              <div className="flex items-center gap-1.5 text-slate-300">
                <User className="w-3.5 h-3.5 text-slate-400" />
                <span>GV: {hoveredStudent.student.teacher_name}</span>
              </div>
            )}
          </div>

          <div className="mt-2 pt-2 border-t border-slate-700/80 text-[10px] text-slate-400 italic flex items-center justify-between">
            <span>Bấm vào để xem &amp; sửa hồ sơ</span>
            <ArrowRight className="w-3 h-3 text-indigo-400" />
          </div>
        </div>
      )}
    </div>
  );
};
