"use client";

import React from "react";
import { UpcomingLessonSession } from "@/lib/tuition";
import { StudentData, MakeupItem } from "./parentTypes";
import { Clock, CalendarCheck, CalendarDays, Calendar, Sparkles } from "lucide-react";

interface ParentScheduleTabProps {
  activeStudent: StudentData;
  upcomingSchedule: UpcomingLessonSession[];
  onOpenReportModal: (lessonId?: string) => void;
  onStartScheduleMakeup: (mk: MakeupItem) => void;
}

export const ParentScheduleTab: React.FC<ParentScheduleTabProps> = ({
  activeStudent,
  upcomingSchedule,
  onOpenReportModal,
  onStartScheduleMakeup,
}) => {
  return (
    <div className="space-y-3.5 animate-in fade-in duration-150">
      {/* Schedule Details Card */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-emerald-600" />
            <span>Lịch Học Trong Tuần</span>
          </h3>
          <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
            {activeStudent.duration_mode === "by_hours"
              ? `${activeStudent.hours_per_week} tiếng / tuần`
              : `${activeStudent.sessions_per_week} buổi / tuần`}
          </span>
        </div>

        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 space-y-1">
          <p className="font-semibold text-slate-900 dark:text-white">
            Kiểu lịch:{" "}
            <span className="text-indigo-600 dark:text-indigo-400 font-bold">
              {activeStudent.schedule_preset_name ||
                activeStudent.registered_days ||
                "Chưa chọn lịch"}
            </span>
          </p>
          {activeStudent.study_time_detail && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {activeStudent.study_time_detail}
            </p>
          )}
        </div>

        <div className="pt-1">
          <button
            type="button"
            onClick={() => onOpenReportModal()}
            className="w-full py-2.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-600 active:scale-[0.99] text-white font-bold text-xs flex items-center justify-center gap-2 transition shadow-xs cursor-pointer"
          >
            <CalendarCheck className="w-4 h-4" />
            <span>Báo Nghỉ Học (Chọn Buổi Trong Lịch Còn Lại)</span>
          </button>
        </div>
      </div>

      {/* LỊCH HỌC CÒN LẠI CỦA BÉ */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            <CalendarDays className="w-4 h-4 text-emerald-600" />
            <span>Lịch Học Còn Lại Của Bé</span>
            <span className="text-[11px] font-bold px-2 py-0.2 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
              {upcomingSchedule.length} buổi
            </span>
          </h3>
          <span className="text-[10px] text-slate-400">30 ngày tới</span>
        </div>

        {upcomingSchedule.length === 0 ? (
          <div className="p-6 text-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-slate-400 text-xs">
            <Calendar className="w-8 h-8 mx-auto text-slate-300 mb-2" />
            <p>Bé chưa có lịch học cố định hoặc đã hoàn thành khóa học.</p>
          </div>
        ) : (
          <div className="space-y-1.5 max-h-96 overflow-y-auto pr-0.5 scrollbar-thin">
            {upcomingSchedule.map((lesson) => {
              const [, m, d] = lesson.date.split("-").map(Number);
              const dateLabel = `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}`;
              const isReported = lesson.isReported;

              return (
                <div
                  key={lesson.id}
                  className={`p-3 rounded-2xl border transition flex items-center justify-between gap-3 ${
                    lesson.isToday
                      ? "bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800"
                      : isReported
                        ? "bg-slate-50/70 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 opacity-80"
                        : "bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 shadow-2xs hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex flex-col items-center justify-center font-bold text-xs shrink-0 ${
                        lesson.isToday
                          ? "bg-emerald-600 text-white shadow-xs"
                          : isReported
                            ? "bg-slate-200 dark:bg-slate-700 text-slate-500"
                            : "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-900/40"
                      }`}
                    >
                      <span className="text-[10px] uppercase font-black tracking-tight">
                        {lesson.dayName === "Chủ Nhật" ? "CN" : lesson.dayName.replace("Thứ ", "T")}
                      </span>
                      <span className="text-[11px] font-black leading-none">{dateLabel}</span>
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-extrabold text-xs text-slate-900 dark:text-white">
                          {lesson.dayName} · {lesson.date}
                        </span>
                        {lesson.isToday && (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-black bg-emerald-600 text-white">
                            HÔM NAY
                          </span>
                        )}
                        {isReported && (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-black bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                            {lesson.makeupItem?.status === "scheduled"
                              ? "ĐÃ XẾP BÙ"
                              : lesson.makeupItem?.status === "completed"
                                ? "ĐÃ HỌC BÙ"
                                : "ĐÃ BÁO NGHỈ"}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 text-[11px] text-slate-500 font-mono mt-0.5">
                        <span className="text-amber-700 dark:text-amber-400 font-bold">
                          {lesson.timeRange}
                        </span>
                        <span>•</span>
                        <span className="text-slate-600 dark:text-slate-300 font-sans">
                          {lesson.subjectName}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    {isReported ? (
                      <span className="text-[11px] text-slate-400 font-medium italic">
                        Giờ còn trong ví
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onOpenReportModal(lesson.id)}
                        className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/50 dark:hover:bg-amber-900/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 transition cursor-pointer active:scale-95"
                        title="Bấm để xin nghỉ buổi học này"
                      >
                        Báo nghỉ
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Lịch sử ví giờ */}
      {activeStudent.wallet_ledger && activeStudent.wallet_ledger.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-indigo-500" />
            <span>Lịch Sử Ví Giờ</span>
          </h3>
          <div className="space-y-1.5">
            {activeStudent.wallet_ledger.slice(0, 3).map((entry, idx) => (
              <div
                key={idx}
                className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-bold text-slate-800 dark:text-slate-200 truncate">
                    {entry.type === "GRANT"
                      ? "Cấp giờ khi đóng tiền"
                      : entry.type === "CONSUME"
                        ? "Học / trừ giờ"
                        : entry.type === "ADJUST"
                          ? "Điều chỉnh từ trung tâm"
                          : entry.type === "EXPIRE"
                            ? "Giờ hết hạn"
                            : entry.type}
                  </p>
                  {entry.note && (
                    <p className="text-[11px] text-slate-400 truncate">{entry.note}</p>
                  )}
                </div>
                <span
                  className={`font-mono font-black shrink-0 ${
                    entry.minutes >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-500"
                  }`}
                >
                  {entry.minutes > 0 ? "+" : ""}
                  {(() => {
                    const abs = Math.abs(entry.minutes);
                    const h = Math.floor(abs / 60);
                    const m = abs % 60;
                    return h > 0 ? `${h}h${m > 0 ? String(m).padStart(2, "0") : ""}` : `${m}p`;
                  })()}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Makeups Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <span>Danh Sách Buổi Báo Nghỉ & Học Bù</span>
          </h3>
        </div>

        {activeStudent.makeups.length === 0 && (
          <div className="p-6 text-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-slate-400 text-xs">
            <CalendarCheck className="w-8 h-8 mx-auto text-slate-300 mb-2" />
            <p>Bé đi học đầy đủ! Chưa có ngày nghỉ nào cần xếp lịch học bù.</p>
          </div>
        )}

        {activeStudent.makeups.map((mk) => (
          <div
            key={mk.id}
            className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-sm text-slate-900 dark:text-white">
                    Nghỉ ngày: {mk.absence_date}
                  </span>
                  {mk.status === "pending" && (
                    <span className="px-2 py-0.5 text-[11px] font-bold rounded-md bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200">
                      Chưa chọn ngày bù
                    </span>
                  )}
                  {mk.status === "scheduled" && (
                    <span className="px-2 py-0.5 text-[11px] font-bold rounded-md bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200">
                      Đã xếp lịch bù
                    </span>
                  )}
                  {mk.status === "completed" && (
                    <span className="px-2 py-0.5 text-[11px] font-bold rounded-md bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200">
                      Đã học xong
                    </span>
                  )}
                </div>
                {mk.absence_reason && (
                  <p className="text-xs text-slate-500 mt-1">Lý do: {mk.absence_reason}</p>
                )}
              </div>

              {mk.status === "pending" && (
                <button
                  onClick={() => onStartScheduleMakeup(mk)}
                  className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs shadow-xs transition shrink-0 cursor-pointer"
                >
                  Chọn Lịch Bù
                </button>
              )}
            </div>

            {mk.status === "scheduled" && (
              <div className="p-3 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/40 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-blue-900 dark:text-blue-200 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-blue-600" />
                    <span>Lịch học bù: {mk.makeup_date}</span>
                  </span>
                  {mk.makeup_time && (
                    <span className="text-blue-700 font-semibold">{mk.makeup_time}</span>
                  )}
                </div>
                {mk.note && <p className="text-slate-500 text-[11px]">Ghi chú: {mk.note}</p>}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
