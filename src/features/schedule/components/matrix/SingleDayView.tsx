"use client";

import React from "react";
import { Student } from "@/lib/types";
import { Calendar, CalendarCheck, Maximize2, Plus } from "lucide-react";
import {
  DAYS_OF_WEEK,
  StudentSlotEntry,
  formatHourLabel,
  getSubjectBadge,
  getSubjectBorderClass,
} from "./matrixTypes";

interface SingleDayViewProps {
  activeDay: string;
  onSelectDay: (day: string) => void;
  todayName: string;
  dayStatsMap: Record<string, { total: number; unpaid: number; unassigned: number }>;
  singleDayHours: string[];
  hideEmptyHours: boolean;
  onShowEmptyHours: () => void;
  canViewTuition: boolean;
  canCreateStudent: boolean;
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

export const SingleDayView: React.FC<SingleDayViewProps> = ({
  activeDay,
  onSelectDay,
  todayName,
  dayStatsMap,
  singleDayHours,
  hideEmptyHours,
  onShowEmptyHours,
  canViewTuition,
  canCreateStudent,
  getSlotFilteredEntries,
  onOpenZoomSlot,
  onSelectStudent,
  onAddStudentToSlot,
}) => {
  return (
    <div key="single_day" className="animate-in fade-in duration-200 ease-out space-y-4">
      {/* Day selection tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        {DAYS_OF_WEEK.map((d) => {
          const isActive = activeDay === d;
          const isToday = d === todayName;
          const stats = dayStatsMap[d] || { total: 0, unpaid: 0, unassigned: 0 };

          return (
            <button
              key={d}
              type="button"
              onClick={() => onSelectDay(d)}
              className={`px-4 py-2.5 rounded-2xl text-xs font-extrabold transition-all duration-200 ease-out whitespace-nowrap cursor-pointer flex items-center gap-2 active:scale-95 ${
                isActive
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/25 scale-[1.03]"
                  : "bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/60"
              }`}
            >
              <span>{d}</span>
              {isToday && (
                <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-400 text-slate-900 font-black">
                  Hôm nay
                </span>
              )}
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full ${isActive ? "bg-white/20 text-white" : "bg-slate-100 dark:bg-slate-700 text-slate-500"}`}
              >
                {stats.total}
              </span>
              {canViewTuition && stats.unpaid > 0 && (
                <span
                  className={`text-[9px] px-1.5 py-0.2 rounded-md font-bold ${
                    isActive
                      ? "bg-amber-400 text-slate-900"
                      : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                  }`}
                  title={`${stats.unpaid} học viên chưa đóng học phí`}
                >
                  {stats.unpaid} nợ
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Chi tiết ca học trong ngày đã chọn */}
      <div
        key={activeDay}
        className="animate-in fade-in slide-in-from-right-3 duration-250 ease-out bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl p-4 shadow-sm space-y-4"
      >
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-indigo-600" />
            <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
              Lịch học chi tiết {activeDay}
            </h3>
          </div>
          {canCreateStudent && onAddStudentToSlot && (
            <button
              type="button"
              onClick={() => onAddStudentToSlot(activeDay, "18:00")}
              className="px-3.5 py-1.5 text-xs font-bold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs flex items-center gap-1.5 cursor-pointer active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>Thêm học viên vào {activeDay}</span>
            </button>
          )}
        </div>

        {singleDayHours.length === 0 ? (
          <div className="py-12 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl bg-slate-50/50 dark:bg-slate-950/20">
            <CalendarCheck className="w-8 h-8 text-slate-400 mx-auto mb-2" />
            <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
              {activeDay} không có ca học nào {hideEmptyHours ? "(đang bật Ẩn ca trống)" : ""}
            </p>
            <div className="flex items-center justify-center gap-2 mt-3">
              {hideEmptyHours && (
                <button
                  type="button"
                  onClick={onShowEmptyHours}
                  className="px-3 py-1.5 text-xs font-bold rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 transition"
                >
                  Hiện tất cả ca trống
                </button>
              )}
              {canCreateStudent && onAddStudentToSlot && (
                <button
                  type="button"
                  onClick={() => onAddStudentToSlot(activeDay, "18:00")}
                  className="px-3.5 py-1.5 text-xs font-bold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white transition flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Thêm học viên vào {activeDay}</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {singleDayHours.map((hour) => {
              const hourLabel = formatHourLabel(hour);
              const entries = getSlotFilteredEntries(activeDay, hour);
              const continuingCount = entries.filter((e) => e.isContinuing).length;
              const startingCount = entries.length - continuingCount;

              return (
                <div
                  key={hour}
                  onClick={() => onOpenZoomSlot(activeDay, hour)}
                  title={`Bấm để phóng to ca ${hourLabel} - ${activeDay}`}
                  className="border border-slate-200 dark:border-slate-800 rounded-2xl p-3 bg-slate-50/50 dark:bg-slate-950/30 flex flex-col justify-between space-y-2 hover:border-indigo-300 transition cursor-zoom-in group/hour"
                >
                  <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 pb-1.5">
                    <span className="font-mono font-black text-sm text-indigo-600 dark:text-indigo-400">
                      {hourLabel}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenZoomSlot(activeDay, hour);
                        }}
                        className="w-5 h-5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 flex items-center justify-center transition cursor-pointer opacity-70 group-hover/hour:opacity-100"
                        title={`Phóng to ca ${hourLabel}`}
                      >
                        <Maximize2 className="w-3 h-3" />
                      </button>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                          entries.length > 0
                            ? "bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200"
                            : "bg-slate-100 dark:bg-slate-900 text-slate-400"
                        }`}
                        title={`${startingCount} học viên vào ca này${continuingCount > 0 ? `, ${continuingCount} học viên học tiếp từ ca trước sang` : ""}`}
                      >
                        {entries.length} học viên
                      </span>
                      {continuingCount > 0 && (
                        <span
                          className="text-[9.5px] font-bold px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-300/80 dark:border-amber-700/80"
                          title={`Có ${continuingCount} học viên đang học tiếp từ ca trước sang (ví dụ học 2 tiếng)`}
                        >
                          +{continuingCount} ca trước
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5 flex-1 max-h-60 overflow-y-auto scrollbar-thin pr-0.5">
                    {entries.length === 0 ? (
                      <div className="py-6 text-center text-xs text-slate-400 italic">
                        Chưa có học viên nào
                      </div>
                    ) : (
                      entries.map(
                        ({
                          student,
                          timeDetail,
                          subjectName,
                          teacherName,
                          isContinuing,
                          startTime,
                        }) => {
                          const subBadge = getSubjectBadge(subjectName);

                          return (
                            <div
                              key={`${student.id}_${hour}_${isContinuing ? "cont" : "start"}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectStudent(student);
                              }}
                              className={`p-2 rounded-xl border text-left cursor-pointer transition ${getSubjectBorderClass(
                                subjectName
                              )} border-l-4 ${
                                isContinuing
                                  ? "bg-amber-50/40 dark:bg-amber-950/20 border-amber-200/90 dark:border-amber-900/60 hover:border-amber-400"
                                  : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:border-indigo-400"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="font-bold text-xs text-slate-900 dark:text-white truncate">
                                    {student.name}
                                  </span>
                                  {student.status === "reserved" && (
                                    <span className="text-[8.5px] font-black px-1.5 py-0.2 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300 dark:border-amber-800 shrink-0">
                                      Bảo lưu
                                    </span>
                                  )}
                                  {isContinuing && (
                                    <span
                                      className="text-[8.5px] font-extrabold uppercase px-1.5 py-0.2 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300 dark:border-amber-800 shrink-0"
                                      title={`Học viên học tiếp từ ca trước sang (${timeDetail})`}
                                    >
                                      ↳ Từ {startTime || timeDetail.split("-")[0]?.trim()}
                                    </span>
                                  )}
                                </div>
                                {canViewTuition &&
                                  student.status !== "reserved" &&
                                  student.is_overdue && (
                                    <span
                                      className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse shrink-0"
                                      title="Nợ học phí quá hạn"
                                    />
                                  )}
                              </div>
                              <div className="flex items-center justify-between gap-1 text-[10px] text-slate-500 mt-1">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span
                                    className={`font-bold px-1 rounded ${subBadge.bg} ${subBadge.text}`}
                                  >
                                    {subjectName}
                                  </span>
                                  {teacherName && (
                                    <span className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                                      • {teacherName}
                                    </span>
                                  )}
                                </div>
                                <span className="font-mono font-bold text-amber-700 dark:text-amber-400 shrink-0">
                                  {timeDetail || hourLabel}
                                </span>
                              </div>
                            </div>
                          );
                        }
                      )
                    )}
                  </div>

                  {canCreateStudent && onAddStudentToSlot && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onAddStudentToSlot(activeDay, hourLabel);
                      }}
                      className="w-full py-1 text-xs font-bold rounded-lg border border-dashed border-slate-300 dark:border-slate-700 hover:border-indigo-400 hover:text-indigo-600 text-slate-500 text-center transition cursor-pointer flex items-center justify-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Thêm vào ca {hourLabel}</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
