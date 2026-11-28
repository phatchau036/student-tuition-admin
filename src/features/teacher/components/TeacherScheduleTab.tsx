"use client";

import React from "react";
import { TeacherDaySchedule } from "@/lib/types";
import { Clock, Phone, CalendarDays } from "lucide-react";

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
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
        {["ALL", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "Chủ Nhật"].map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => onSelectDayFilter(d)}
            className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition ${
              selectedDayFilter === d
                ? "bg-blue-600 text-white shadow-xs"
                : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:border-blue-400"
            }`}
          >
            {d === "ALL" ? "Cả tuần" : d}
          </button>
        ))}
      </div>

      <div className="space-y-4">
        {weeklySchedule
          .filter((daySch) => selectedDayFilter === "ALL" || daySch.day === selectedDayFilter)
          .map((daySch) => {
            if (daySch.shifts.length === 0 && selectedDayFilter === "ALL") return null;

            return (
              <div
                key={daySch.day}
                className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs space-y-3"
              >
                <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-600" />
                    <h3 className="text-base font-black text-slate-900 dark:text-white">
                      {daySch.day}
                    </h3>
                  </div>
                  <span className="text-xs font-bold px-2.5 py-0.5 rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                    {daySch.shifts.length} ca dạy • {daySch.total_students} lượt học
                  </span>
                </div>

                {daySch.shifts.length === 0 ? (
                  <p className="text-xs text-slate-400 italic py-2">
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
                          className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="px-2.5 py-0.5 rounded-lg text-xs font-black bg-blue-600 text-white flex items-center gap-1 shadow-xs">
                                  <Clock className="w-3 h-3" />
                                  {shift.start_time} - {shift.end_time}
                                </span>
                                <strong className="text-sm font-extrabold text-slate-900 dark:text-white">
                                  {shift.class_name}
                                </strong>
                                {shift.role && (
                                  <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                                    {shift.role}
                                  </span>
                                )}
                              </div>

                              <p className="text-xs text-slate-500 font-medium mt-1 flex items-center gap-2">
                                {shift.room && <span>📍 {shift.room}</span>}
                                {shift.subject_name && (
                                  <span className="text-indigo-600 dark:text-indigo-400 font-semibold">
                                    • {shift.subject_name}
                                  </span>
                                )}
                              </p>
                            </div>

                            <div className="text-right shrink-0">
                              <span
                                className={`px-2.5 py-1 rounded-xl text-xs font-black font-mono border ${
                                  isFull
                                    ? "bg-rose-50 text-rose-700 border-rose-300 dark:bg-rose-950 dark:text-rose-300"
                                    : percent >= 80
                                      ? "bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950 dark:text-amber-300"
                                      : "bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-300"
                                }`}
                              >
                                {shift.students.length}/{shift.max_students} HS
                              </span>
                            </div>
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

                          <div className="pt-1 border-t border-slate-200/60 dark:border-slate-700/60">
                            <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                              Học sinh trong ca ({shift.students.length}):
                            </p>
                            {shift.students.length === 0 ? (
                              <p className="text-xs text-slate-400 italic">
                                Chưa có học sinh trong ca này
                              </p>
                            ) : (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {shift.students.map((st) => (
                                  <div
                                    key={st.id}
                                    className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs"
                                  >
                                    <div className="space-y-0.5">
                                      <div className="flex items-center gap-1.5 flex-wrap">
                                        <strong className="text-slate-900 dark:text-white font-bold">
                                          {st.name}
                                        </strong>
                                        {st.student_code && (
                                          <span className="px-1.5 py-0.2 rounded text-[10px] font-mono font-bold bg-slate-100 dark:bg-slate-800 text-blue-600 dark:text-blue-400">
                                            {st.student_code}
                                          </span>
                                        )}
                                      </div>
                                      <p className="text-[11px] text-slate-500 flex items-center gap-1">
                                        <span>⏰ {st.time_label}</span>
                                        {st.level_name && (
                                          <span className="text-purple-600 dark:text-purple-400 font-semibold">
                                            • {st.level_name}
                                          </span>
                                        )}
                                      </p>
                                    </div>

                                    {st.phone ? (
                                      <a
                                        href={`tel:${st.phone}`}
                                        className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950 dark:text-emerald-300"
                                        title={`Gọi ${st.phone}`}
                                      >
                                        <Phone className="w-3.5 h-3.5" />
                                      </a>
                                    ) : (
                                      <span className="text-[10px] text-amber-600 bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 rounded font-medium">
                                        Chưa SĐT
                                      </span>
                                    )}
                                  </div>
                                ))}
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
          <div className="py-12 text-center text-slate-400 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
            <CalendarDays className="w-8 h-8 mx-auto text-slate-300 mb-2" />
            <p className="text-sm">Hiện giáo viên chưa có ca phân công nào trong tuần.</p>
          </div>
        )}
      </div>
    </div>
  );
};
