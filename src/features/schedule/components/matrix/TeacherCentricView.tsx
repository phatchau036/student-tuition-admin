"use client";

import React from "react";
import { Student, Teacher } from "@/lib/types";
import { DAYS_OF_WEEK, StudentSlotEntry, formatHourLabel } from "./matrixTypes";

interface TeacherCentricViewProps {
  teachers: Teacher[];
  selectedTeacherTab: string;
  onSelectTeacherTab: (tab: string) => void;
  allWeekHours: string[];
  matrixData: Record<string, Record<string, Record<string, StudentSlotEntry[]>>>;
  canViewTuition: boolean;
  onSelectStudent: (student: Student) => void;
}

export const TeacherCentricView: React.FC<TeacherCentricViewProps> = ({
  teachers,
  selectedTeacherTab,
  onSelectTeacherTab,
  allWeekHours,
  matrixData,
  canViewTuition,
  onSelectStudent,
}) => {
  return (
    <div key="teacher_centric" className="animate-in fade-in duration-200 ease-out space-y-4">
      {/* Tab chọn Giáo Viên */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        <button
          type="button"
          onClick={() => onSelectTeacherTab("all")}
          className={`px-4 py-2 rounded-2xl text-xs font-extrabold transition-all duration-200 ease-out whitespace-nowrap cursor-pointer active:scale-95 ${
            selectedTeacherTab === "all"
              ? "bg-indigo-600 text-white shadow-md scale-[1.03]"
              : "bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
          }`}
        >
          Tất cả Giáo Viên ({teachers.length})
        </button>
        {teachers.map((tc) => (
          <button
            key={tc.id}
            type="button"
            onClick={() => onSelectTeacherTab(tc.id)}
            className={`px-4 py-2 rounded-2xl text-xs font-extrabold transition-all duration-200 ease-out whitespace-nowrap cursor-pointer flex items-center gap-1.5 active:scale-95 ${
              selectedTeacherTab === tc.id
                ? "bg-indigo-600 text-white shadow-md scale-[1.03]"
                : "bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
            }`}
          >
            <span>{tc.name}</span>
            <span className="text-[10px] opacity-75">({tc.specialty || "GV"})</span>
          </button>
        ))}
      </div>

      {/* Bảng danh sách các ca dạy của giáo viên đã chọn */}
      <div
        key={selectedTeacherTab}
        className="animate-in fade-in duration-200 ease-out grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
      >
        {teachers
          .filter((t) => selectedTeacherTab === "all" || t.id === selectedTeacherTab)
          .map((tc) => {
            let teacherTotalStudents = 0;
            for (const d of DAYS_OF_WEEK) {
              for (const h of allWeekHours) {
                if (matrixData[d]?.[h]?.[tc.id]) {
                  teacherTotalStudents += matrixData[d][h][tc.id].filter(
                    (it) => !it.isContinuing
                  ).length;
                }
              }
            }

            return (
              <div
                key={tc.id}
                className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl p-4 shadow-sm hover:shadow-md transition space-y-3"
              >
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <div className="font-black text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                      <span>{tc.name}</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-300 font-bold">
                        {tc.specialty || "Piano"}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 font-medium mt-0.5">
                      SĐT: {tc.phone || "Chưa cập nhật"}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-black text-indigo-600 dark:text-indigo-400">
                      {teacherTotalStudents}
                    </div>
                    <div className="text-[9px] font-bold text-slate-400 uppercase">Lượt học</div>
                  </div>
                </div>

                <div className="space-y-2 max-h-72 overflow-y-auto scrollbar-thin pr-1">
                  {DAYS_OF_WEEK.map((d) => {
                    const dayActiveHours = allWeekHours.filter(
                      (h) => (matrixData[d]?.[h]?.[tc.id] || []).length > 0
                    );

                    if (dayActiveHours.length === 0) return null;

                    return (
                      <div
                        key={d}
                        className="bg-slate-50 dark:bg-slate-800/50 p-2.5 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 space-y-1.5"
                      >
                        <div className="text-xs font-black text-slate-800 dark:text-slate-200 flex items-center justify-between">
                          <span>{d}</span>
                          <span className="text-[10px] font-bold text-slate-400">
                            {dayActiveHours.length} ca dạy
                          </span>
                        </div>

                        <div className="space-y-1">
                          {dayActiveHours.map((h) => {
                            const studentsInSlot = matrixData[d][h][tc.id];
                            return (
                              <div
                                key={h}
                                className="text-[11px] bg-white dark:bg-slate-800 p-2 rounded-xl border border-slate-200/80 dark:border-slate-700"
                              >
                                <div className="flex items-center justify-between font-bold text-indigo-600 dark:text-indigo-400 mb-1">
                                  <span>Ca {formatHourLabel(h)}</span>
                                  <span className="text-[10px] text-slate-400">
                                    {studentsInSlot.length} học viên
                                  </span>
                                </div>
                                <div className="flex flex-wrap gap-1">
                                  {studentsInSlot.map(({ student, timeDetail, isContinuing }) => (
                                    <button
                                      key={`${student.id}_${h}_${isContinuing ? "cont" : "start"}`}
                                      type="button"
                                      onClick={() => onSelectStudent(student)}
                                      className={`text-[10px] px-2 py-0.5 rounded-lg border font-semibold transition cursor-pointer hover:border-indigo-400 ${
                                        student.status === "reserved"
                                          ? "bg-amber-50/70 dark:bg-amber-950/30 border-dashed border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300"
                                          : isContinuing
                                            ? "bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300"
                                            : canViewTuition && student.payment_status === "paid"
                                              ? "bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200"
                                              : canViewTuition
                                                ? "bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300"
                                                : "bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200"
                                      }`}
                                      title={`Bấm để xem hồ sơ học viên${student.status === "reserved" ? " (Đang bảo lưu)" : ""}${isContinuing ? " (học tiếp từ ca trước)" : ""}`}
                                    >
                                      {student.name}{" "}
                                      {student.status === "reserved" && (
                                        <span className="text-[8.5px] font-black">[Bảo lưu] </span>
                                      )}
                                      {isContinuing && (
                                        <span className="text-[8.5px] opacity-80">
                                          (↳ ca trước)
                                        </span>
                                      )}{" "}
                                      {timeDetail && `(${timeDetail})`}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
      </div>
    </div>
  );
};
