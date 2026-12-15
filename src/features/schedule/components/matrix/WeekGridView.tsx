"use client";

import React from "react";
import { Student } from "@/lib/types";
import { Maximize2, Plus } from "lucide-react";
import {
  DAYS_OF_WEEK,
  HoveredStudentInfo,
  StudentSlotEntry,
  formatHourLabel,
  getSubjectBorderClass,
} from "./matrixTypes";

interface WeekGridViewProps {
  todayName: string;
  currentClock: { hour: number; minute: number };
  allWeekHours: string[];
  dayStatsMap: Record<string, { total: number; unpaid: number; unassigned: number }>;
  canViewTuition: boolean;
  canCreateStudent: boolean;
  hoveredStudentId: string | null;
  onHoverStudentId: (id: string | null) => void;
  onSetHoveredStudent: (info: HoveredStudentInfo | null) => void;
  getSlotFilteredEntries: (day: string, hour: string) => StudentSlotEntry[];
  onOpenZoomSlot: (day: string, hour: string) => void;
  onSelectStudent: (student: Student) => void;
  onAddStudentToSlot?: (
    day: string,
    time: string,
    teacherId?: string,
    subjectId?: string,
    classId?: string
  ) => void;
}

export const WeekGridView: React.FC<WeekGridViewProps> = ({
  todayName,
  currentClock,
  allWeekHours,
  dayStatsMap,
  canViewTuition,
  canCreateStudent,
  hoveredStudentId,
  onHoverStudentId,
  onSetHoveredStudent,
  getSlotFilteredEntries,
  onOpenZoomSlot,
  onSelectStudent,
  onAddStudentToSlot,
}) => {
  const liveClockLabel = `${String(currentClock.hour).padStart(2, "0")}:${String(
    currentClock.minute
  ).padStart(2, "0")}`;

  return (
    <div
      key="week_grid"
      className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl overflow-hidden shadow-sm animate-in fade-in duration-200 ease-out"
    >
      {/* Chú thích trực quan 1 dòng */}
      <div className="px-3.5 py-2 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 flex items-center gap-x-4 gap-y-1.5 flex-wrap text-[11px] text-slate-600 dark:text-slate-300">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3.5 h-2.5 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800" />
          Đã có GV
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="font-mono text-[9.5px] font-bold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 px-1 rounded">
            17:30
          </span>
          Vào giờ lẻ
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="font-mono text-[9.5px] font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/70 border border-indigo-200 dark:border-indigo-800 px-1 rounded">
            ↳ 17:00
          </span>
          Học tiếp từ ca trước
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="text-[9.5px] font-extrabold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 px-1 rounded">
            Chờ GV
          </span>
          Chưa gán giáo viên
        </span>
        {canViewTuition && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-rose-500" />
            Nợ học phí quá hạn
          </span>
        )}
        <span className="inline-flex items-center gap-1.5 sm:ml-auto">
          <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
          <span className="font-mono font-bold text-rose-600 dark:text-rose-400">
            {liveClockLabel}
          </span>
          Giờ hiện tại
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left table-fixed min-w-[960px]">
          {/* HEADER 7 NGÀY */}
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40">
              <th className="w-16 p-2.5 text-center text-[11px] font-black uppercase text-slate-400 dark:text-slate-500 border-r border-slate-200 dark:border-slate-800">
                GIỜ
              </th>

              {DAYS_OF_WEEK.map((dayName) => {
                const isToday = dayName === todayName;
                const isWeekend = dayName === "Thứ 7" || dayName === "Chủ Nhật";
                const stats = dayStatsMap[dayName] || { total: 0, unpaid: 0, unassigned: 0 };

                return (
                  <th
                    key={dayName}
                    className={`p-2.5 border-r border-slate-200 dark:border-slate-800 last:border-r-0 transition-colors ${
                      isToday
                        ? "bg-indigo-50/80 dark:bg-indigo-950/40 text-indigo-950 dark:text-indigo-200"
                        : isWeekend
                          ? "bg-amber-50/50 dark:bg-amber-950/20 text-slate-800 dark:text-slate-200"
                          : "text-slate-800 dark:text-slate-200"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className={`w-6 h-6 rounded-lg flex items-center justify-center font-black text-xs shrink-0 ${
                            isToday
                              ? "bg-indigo-600 text-white"
                              : isWeekend
                                ? "bg-amber-500 text-white"
                                : "bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200"
                          }`}
                        >
                          {dayName === "Chủ Nhật" ? "CN" : dayName.replace("Thứ ", "T")}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="font-extrabold text-xs text-slate-900 dark:text-white flex items-center gap-1">
                            <span className="truncate">{dayName}</span>
                            {isToday && (
                              <span className="text-[9px] font-black px-1.5 py-0.2 rounded bg-indigo-600 text-white leading-tight shrink-0">
                                Hôm nay
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 font-medium truncate">
                            <span>{stats.total} lượt</span>
                            {canViewTuition && stats.unpaid > 0 && (
                              <span className="text-amber-600 dark:text-amber-400 font-semibold ml-1">
                                • {stats.unpaid} chưa đóng
                              </span>
                            )}
                          </div>
                          <div className="mt-1 h-1 w-full bg-slate-200/80 dark:bg-slate-700/60 rounded-full overflow-hidden flex">
                            <div
                              style={{
                                width:
                                  stats.total > 0
                                    ? `${Math.round(((stats.total - (stats.unassigned || 0)) / stats.total) * 100)}%`
                                    : "0%",
                              }}
                              className="h-full bg-indigo-500 rounded-full transition-all duration-300"
                              title={`Đã gán GV: ${stats.total - (stats.unassigned || 0)}/${stats.total}`}
                            />
                          </div>
                        </div>
                      </div>

                      {canCreateStudent && onAddStudentToSlot && (
                        <button
                          type="button"
                          onClick={() => onAddStudentToSlot(dayName, isWeekend ? "09:00" : "18:00")}
                          className="w-6 h-6 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-indigo-50 dark:hover:bg-slate-800 hover:text-indigo-600 dark:hover:text-indigo-400 flex items-center justify-center text-slate-400 transition cursor-pointer shrink-0"
                          title={`Thêm nhanh học sinh vào ${dayName}`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>

          {/* BODY: CÁC KHUNG GIỜ THẲNG HÀNG */}
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {allWeekHours.map((hour) => {
              const hourLabel = formatHourLabel(hour);
              const rowHourNum = parseInt(hour.replace("h", ""), 10);
              const isNowInThisHour = currentClock.hour === rowHourNum;

              return (
                <tr
                  key={hour}
                  className="hover:bg-slate-50/20 dark:hover:bg-slate-800/20 transition-colors"
                >
                  <td className="w-16 p-2 text-center align-top bg-slate-50/60 dark:bg-slate-950/30 border-r border-slate-200 dark:border-slate-800 select-none">
                    <div className="font-mono font-black text-xs text-slate-700 dark:text-slate-300">
                      {hourLabel}
                    </div>
                    {isNowInThisHour && (
                      <div
                        className="mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9.5px] font-mono font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800"
                        title="Khung giờ hiện tại"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
                        {liveClockLabel}
                      </div>
                    )}
                  </td>

                  {DAYS_OF_WEEK.map((dayName) => {
                    const isToday = dayName === todayName;
                    const isPastHourToday = isToday && currentClock.hour > rowHourNum;
                    const isCurrentHourCell = isToday && isNowInThisHour;
                    const entries = getSlotFilteredEntries(dayName, hour);
                    const totalInSlot = entries.length;

                    return (
                      <td
                        key={dayName}
                        onClick={() => onOpenZoomSlot(dayName, hour)}
                        title={`Bấm để phóng to ca ${hourLabel} - ${dayName}`}
                        className={`p-1.5 align-top border-r border-slate-200 dark:border-slate-800 last:border-r-0 min-h-[110px] transition-colors relative group cursor-zoom-in ${
                          isCurrentHourCell
                            ? "border-t-2 border-t-rose-500 bg-rose-50/20 dark:bg-rose-950/15"
                            : isToday
                              ? "bg-indigo-50/15 dark:bg-indigo-950/10"
                              : ""
                        } ${isPastHourToday ? "opacity-75" : ""}`}
                      >
                        <div className="space-y-1 min-h-[85px] flex flex-col justify-start">
                          {totalInSlot === 0 ? (
                            <div className="h-full min-h-[80px] rounded-xl flex flex-col items-center justify-center text-slate-300 dark:text-slate-700 group/empty">
                              <Maximize2 className="w-4 h-4 opacity-60 group-hover:opacity-100 transition-opacity transform group-hover:scale-110" />
                              <span className="text-[10px] font-bold opacity-70 group-hover:opacity-100 transition-opacity mt-0.5">
                                Xem ca &amp; xếp lớp
                              </span>
                              {canCreateStudent && onAddStudentToSlot && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onAddStudentToSlot(dayName, hourLabel);
                                  }}
                                  className="mt-1 text-[9.5px] font-bold px-2 py-0.5 rounded-md bg-indigo-600 text-white opacity-0 group-hover:opacity-100 transition-opacity hover:bg-indigo-700 cursor-pointer"
                                >
                                  + Thêm nhanh
                                </button>
                              )}
                            </div>
                          ) : (
                            entries.map(
                              ({ student, timeDetail, subjectName, teacherId, isContinuing }) => {
                                const isUnassigned = teacherId === "unassigned";
                                const isReserved = student.status === "reserved";
                                const isOverdue =
                                  canViewTuition && !isReserved && Boolean(student.is_overdue);
                                const isHighlighted =
                                  hoveredStudentId && hoveredStudentId === student.id;
                                const isDimmed =
                                  hoveredStudentId && hoveredStudentId !== student.id;

                                const isCustomTime = Boolean(
                                  timeDetail &&
                                  !timeDetail.startsWith(`${hourLabel}`) &&
                                  !timeDetail.startsWith(`${hour.replace("h", "")}:00`) &&
                                  timeDetail !== hourLabel
                                );
                                const startClock = timeDetail.split("-")[0]?.trim() || timeDetail;

                                return (
                                  <div
                                    key={`${student.id}_${hour}_${isContinuing ? "cont" : "start"}`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onHoverStudentId(null);
                                      onSetHoveredStudent(null);
                                      onSelectStudent(student);
                                    }}
                                    onMouseEnter={(e) => {
                                      onHoverStudentId(student.id);
                                      const rect = e.currentTarget.getBoundingClientRect();
                                      onSetHoveredStudent({
                                        student,
                                        timeDetail: isContinuing
                                          ? `${timeDetail} (học tiếp từ ca trước)`
                                          : timeDetail,
                                        subjectName,
                                        x: rect.right + 10,
                                        leftX: rect.left,
                                        y: rect.top,
                                      });
                                    }}
                                    onMouseLeave={() => {
                                      onHoverStudentId(null);
                                      onSetHoveredStudent(null);
                                    }}
                                    className={`h-7 px-2 rounded-lg border flex items-center justify-between gap-1 text-left cursor-pointer transition-all duration-150 relative ${getSubjectBorderClass(
                                      subjectName
                                    )} border-l-[3.5px] ${
                                      isHighlighted
                                        ? "ring-2 ring-indigo-500 bg-indigo-50/95 dark:bg-indigo-950 shadow-md scale-[1.02] z-10 border-indigo-300 font-bold"
                                        : isDimmed
                                          ? "opacity-35 scale-[0.98]"
                                          : isUnassigned
                                            ? "bg-amber-50/60 dark:bg-amber-950/20 border-dashed border-amber-300/80 dark:border-amber-700/80 hover:border-amber-400"
                                            : isContinuing
                                              ? "bg-indigo-50/40 dark:bg-indigo-950/25 border-dashed border-indigo-300/80 dark:border-indigo-700/70 hover:border-indigo-400"
                                              : "bg-white dark:bg-slate-800/90 border-slate-200/90 dark:border-slate-700/80 hover:border-indigo-400 hover:shadow-2xs"
                                    }`}
                                  >
                                    <div className="flex items-center gap-1 min-w-0">
                                      <span
                                        className="font-bold text-[11px] text-slate-800 dark:text-slate-100 truncate"
                                        title={`${student.name} (${subjectName})${isContinuing ? ` - Học tiếp từ ${timeDetail}` : ""}`}
                                      >
                                        {student.name}
                                      </span>
                                      {isOverdue && (
                                        <span
                                          className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse shrink-0"
                                          title="Nợ học phí quá hạn"
                                        />
                                      )}
                                    </div>

                                    <div className="flex items-center gap-1 shrink-0">
                                      {isContinuing ? (
                                        <span
                                          className="font-mono text-[8.5px] font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-100/80 dark:bg-indigo-950/80 px-1 py-0.2 rounded border border-indigo-200 dark:border-indigo-800 leading-tight"
                                          title={`Học viên học tiếp từ ${timeDetail}`}
                                        >
                                          ↳ {startClock}
                                        </span>
                                      ) : isCustomTime ? (
                                        <span
                                          className="font-mono text-[9px] font-bold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/60 border border-sky-200/80 dark:border-sky-800/60 px-1 py-0.2 rounded leading-tight"
                                          title={`Giờ vào lớp: ${timeDetail}`}
                                        >
                                          {startClock}
                                        </span>
                                      ) : null}
                                      {isReserved && (
                                        <span className="text-[8.5px] font-extrabold text-amber-700 dark:text-amber-300 bg-amber-100/80 dark:bg-amber-950/60 border border-amber-300/70 dark:border-amber-700/70 px-1 rounded leading-tight">
                                          BL
                                        </span>
                                      )}
                                      {isUnassigned && (
                                        <span
                                          className="text-[8.5px] font-extrabold text-amber-700 dark:text-amber-300 bg-amber-100/80 dark:bg-amber-950/60 border border-amber-300/70 dark:border-amber-700/70 px-1 rounded leading-tight"
                                          title="Chưa gán giáo viên đứng ca"
                                        >
                                          Chờ GV
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                );
                              }
                            )
                          )}
                        </div>

                        {totalInSlot > 0 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenZoomSlot(dayName, hour);
                            }}
                            className="mt-1 w-full py-0.5 rounded-md text-[8.5px] font-bold text-slate-400 dark:text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50/70 dark:hover:bg-indigo-950/30 flex items-center justify-center gap-1 transition cursor-pointer opacity-80 hover:opacity-100"
                            title={`Xem ca ${hourLabel} ${dayName} theo từng lớp`}
                          >
                            <Maximize2 className="w-2.5 h-2.5" />
                            Xem ca &amp; xếp lớp
                          </button>
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
