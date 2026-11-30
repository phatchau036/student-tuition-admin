"use client";

import React, { useState } from "react";
import { TeacherDaySchedule } from "@/lib/types";
import { Clock, Phone, CalendarDays, MapPin, ChevronDown, ChevronUp, Users } from "lucide-react";

interface TeacherScheduleTabProps {
  selectedDayFilter: string;
  onSelectDayFilter: (day: string) => void;
  weeklySchedule: TeacherDaySchedule[];
}

export const TeacherScheduleTab: React.FC<TeacherScheduleTabProps> = ({
  selectedDayFilter,
  onSelectDayFilter,
  weeklySchedule,
}) => {
  const [expandedShifts, setExpandedShifts] = useState<Record<string, boolean>>({});

  const toggleShiftExpand = (shiftKey: string) => {
    setExpandedShifts((prev) => ({ ...prev, [shiftKey]: !prev[shiftKey] }));
  };

  return (
    <div className="space-y-4 ui-fade-in">
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
        {["ALL", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "Chủ Nhật"].map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => onSelectDayFilter(d)}
            className={`min-h-[44px] px-3 py-1.5 rounded-xl font-semibold whitespace-nowrap transition cursor-pointer ${
              selectedDayFilter === d
                ? "bg-indigo-600 text-white shadow-xs"
                : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700"
            }`}
          >
            {d === "ALL" ? "Cả tuần" : d}
          </button>
        ))}
      </div>

      <div className="space-y-3.5">
        {weeklySchedule
          .filter((daySch) => selectedDayFilter === "ALL" || daySch.day === selectedDayFilter)
          .map((daySch) => {
            if (daySch.shifts.length === 0 && selectedDayFilter === "ALL") return null;

            return (
              <div
                key={daySch.day}
                className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3"
              >
                <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-indigo-600 dark:bg-indigo-400" />
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      {daySch.day}
                    </h3>
                  </div>
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-lg bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                    {daySch.shifts.length} ca • {daySch.total_students} lượt học
                  </span>
                </div>

                {daySch.shifts.length === 0 ? (
                  <p className="text-xs text-slate-400 dark:text-slate-500 italic py-2">
                    Không có ca phân công nào trong ngày này.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {daySch.shifts.map((shift) => {
                      const maxCap = shift.max_students || 15;
                      const isFull = shift.students.length >= maxCap;
                      const percent = Math.min(
                        100,
                        Math.round((shift.students.length / maxCap) * 100)
                      );

                      return (
                        <div
                          key={shift.id}
                          className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="px-2.5 py-0.5 rounded-lg text-xs font-semibold bg-indigo-600 text-white flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  {shift.start_time} - {shift.end_time}
                                </span>
                                <strong className="text-sm font-bold text-slate-900 dark:text-white">
                                  {shift.class_name}
                                </strong>
                                {shift.role && (
                                  <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                                    {shift.role}
                                  </span>
                                )}
                              </div>

                              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-1 flex items-center gap-2 flex-wrap">
                                {shift.room && (
                                  <span className="inline-flex items-center gap-1">
                                    <MapPin className="w-3 h-3 text-slate-400" />
                                    {shift.room}
                                  </span>
                                )}
                                {shift.subject_name && (
                                  <span className="text-indigo-600 dark:text-indigo-400 font-semibold">
                                    • {shift.subject_name}
                                  </span>
                                )}
                              </p>
                            </div>

                            <span
                              className={`px-2.5 py-1 rounded-lg text-xs font-bold font-mono border shrink-0 ${
                                isFull
                                  ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/60"
                                  : percent >= 80
                                    ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60"
                                    : "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60"
                              }`}
                            >
                              {shift.students.length}/{shift.max_students} HS
                            </span>
                          </div>

                          <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                            <div
                              style={{ width: `${percent}%` }}
                              className={`h-full rounded-full transition-all duration-300 ${
                                isFull
                                  ? "bg-rose-500"
                                  : percent >= 80
                                    ? "bg-amber-500"
                                    : percent > 0
                                      ? "bg-emerald-600"
                                      : "bg-transparent"
                              }`}
                            />
                          </div>

                          <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/60">
                            <button
                              type="button"
                              onClick={() => toggleShiftExpand(`${daySch.day}_${shift.id}`)}
                              aria-expanded={Boolean(expandedShifts[`${daySch.day}_${shift.id}`])}
                              className="w-full min-h-[44px] flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl hover:bg-white/80 dark:hover:bg-slate-800/80 text-xs font-semibold text-slate-600 dark:text-slate-300 transition cursor-pointer"
                            >
                              <span className="inline-flex items-center gap-1.5">
                                <Users className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                                <span>Học sinh trong ca ({shift.students.length})</span>
                              </span>
                              {expandedShifts[`${daySch.day}_${shift.id}`] ? (
                                <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                              ) : (
                                <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                              )}
                            </button>

                            {expandedShifts[`${daySch.day}_${shift.id}`] && (
                              <div className="mt-2">
                                {shift.students.length === 0 ? (
                                  <p className="text-xs text-slate-400 dark:text-slate-500 italic px-1">
                                    Chưa có học sinh trong ca này.
                                  </p>
                                ) : (
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    {shift.students.map((st) => (
                                      <div
                                        key={st.id}
                                        className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs gap-2"
                                      >
                                        <div className="space-y-0.5 min-w-0">
                                          <div className="flex items-center gap-1.5 flex-wrap">
                                            <strong className="text-slate-900 dark:text-white font-semibold truncate">
                                              {st.name}
                                            </strong>
                                            {st.student_code && (
                                              <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-slate-100 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400">
                                                {st.student_code}
                                              </span>
                                            )}
                                          </div>
                                          <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 flex-wrap">
                                            <span className="inline-flex items-center gap-1">
                                              <Clock className="w-3 h-3 text-slate-400" />
                                              {st.time_label}
                                            </span>
                                            {st.level_name && (
                                              <span className="text-indigo-600 dark:text-indigo-400 font-medium">
                                                • {st.level_name}
                                              </span>
                                            )}
                                          </p>
                                        </div>

                                        {st.phone ? (
                                          <a
                                            href={`tel:${st.phone}`}
                                            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/60 dark:text-emerald-300 transition shrink-0"
                                            title={`Gọi ${st.phone}`}
                                          >
                                            <Phone className="w-3.5 h-3.5" />
                                          </a>
                                        ) : (
                                          <span className="text-[10px] text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 rounded font-medium shrink-0">
                                            Chưa SĐT
                                          </span>
                                        )}
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

        {weeklySchedule.every((d) => d.shifts.length === 0) && (
          <div className="py-12 text-center text-slate-400 dark:text-slate-500 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
            <CalendarDays className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
            <p className="text-sm">Hiện giáo viên chưa có ca phân công nào trong tuần.</p>
          </div>
        )}
      </div>
    </div>
  );
};
