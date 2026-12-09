"use client";

import React, { useState } from "react";
import { UpcomingLessonSession } from "@/lib/tuition";
import { StudentData, MakeupItem } from "./parentTypes";
import { Clock, CalendarCheck, CalendarDays, Calendar, Sparkles, ChevronDown } from "lucide-react";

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
  const [showAllUpcoming, setShowAllUpcoming] = useState(false);
  const [showLedger, setShowLedger] = useState(false);

  const ledger = activeStudent.wallet_ledger || [];
  const pendingMakeups = activeStudent.makeups.filter((m) => m.status === "pending");
  const displayedUpcoming = showAllUpcoming ? upcomingSchedule : upcomingSchedule.slice(0, 6);

  return (
    <div className="space-y-4 ui-fade-in">
      {/* Compact Single-Strip Fixed Schedule */}
      <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <Clock className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
          <div className="min-w-0">
            <span className="font-semibold text-slate-900 dark:text-white">
              {activeStudent.schedule_preset_name ||
                activeStudent.registered_days ||
                "Chưa chọn lịch"}
            </span>
            {activeStudent.study_time_detail && (
              <span className="text-slate-500 dark:text-slate-400 ml-1.5">
                • {activeStudent.study_time_detail}
              </span>
            )}
          </div>
        </div>
        <span className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 shrink-0">
          {activeStudent.duration_mode === "by_hours"
            ? `${activeStudent.hours_per_week} tiếng / tuần`
            : `${activeStudent.sessions_per_week} buổi / tuần`}
        </span>
      </div>

      {/* Hoisted CTA for pending makeup scheduling */}
      {pendingMakeups.length > 0 && (
        <div className="p-3.5 rounded-2xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 flex items-center justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <p className="text-xs font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
              <CalendarCheck className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>Có {pendingMakeups.length} buổi nghỉ chờ xếp lịch bù</span>
            </p>
            <p className="text-[11px] text-amber-800/90 dark:text-amber-300/90">
              Nghỉ ngày {pendingMakeups[0].absence_date} — bấm để chọn ca học bù trống chỗ.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onStartScheduleMakeup(pendingMakeups[0])}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs shrink-0 transition cursor-pointer"
          >
            Chọn lịch bù ngay
          </button>
        </div>
      )}

      {/* Upcoming Schedule (30 days) with expand toggle (no nested scroll trap) */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            <CalendarDays className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <span>Lịch Học Sắp Tới (30 ngày)</span>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/60">
              {upcomingSchedule.length} buổi
            </span>
          </h3>

          {upcomingSchedule.length > 0 && (
            <button
              type="button"
              onClick={() => onOpenReportModal()}
              className="min-h-[44px] px-3 py-1.5 rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-900/50 text-amber-800 dark:text-amber-300 text-xs font-semibold flex items-center gap-1 transition cursor-pointer shrink-0"
            >
              <CalendarCheck className="w-3.5 h-3.5" />
              <span>Báo nghỉ</span>
            </button>
          )}
        </div>

        {upcomingSchedule.length === 0 ? (
          <div className="p-6 text-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-slate-400 text-xs space-y-2">
            <Calendar className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
            <p>Học viên chưa có lịch học cố định trong 30 ngày tới.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {displayedUpcoming.map((lesson) => {
              const [, m, d] = lesson.date.split("-").map(Number);
              const dateLabel = `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}`;
              const isReported = lesson.isReported;
              const pendingMatchedMakeup =
                isReported && lesson.makeupItem?.status === "pending"
                  ? activeStudent.makeups.find((mk) => mk.id === lesson.makeupItem?.id) ||
                    pendingMakeups.find((mk) => mk.absence_date === lesson.date)
                  : undefined;

              return (
                <div
                  key={lesson.id}
                  className={`p-3 rounded-2xl border transition flex items-center justify-between gap-3 ${
                    lesson.isToday
                      ? "bg-indigo-50/60 dark:bg-indigo-950/30 border-indigo-200 dark:border-indigo-800/70"
                      : isReported
                        ? "bg-slate-50/70 dark:bg-slate-900/60 border-slate-200 dark:border-slate-800"
                        : "bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-xl flex flex-col items-center justify-center font-bold text-xs shrink-0 ${
                        lesson.isToday
                          ? "bg-indigo-600 text-white shadow-xs"
                          : isReported
                            ? "bg-slate-200 dark:bg-slate-800 text-slate-500"
                            : "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-900/50"
                      }`}
                    >
                      <span className="text-[10px] uppercase font-bold tracking-tight">
                        {lesson.dayName === "Chủ Nhật" ? "CN" : lesson.dayName.replace("Thứ ", "T")}
                      </span>
                      <span className="text-[11px] font-bold leading-none mt-0.5">{dateLabel}</span>
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-xs text-slate-900 dark:text-white">
                          {lesson.dayName} · {lesson.date}
                        </span>
                        {lesson.isToday && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-indigo-600 text-white">
                            HÔM NAY
                          </span>
                        )}
                        {isReported && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                            {lesson.makeupItem?.status === "scheduled"
                              ? "ĐÃ XẾP BÙ"
                              : lesson.makeupItem?.status === "completed"
                                ? "ĐÃ HỌC BÙ"
                                : "ĐÃ BÁO NGHỈ"}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                        <span className="text-amber-700 dark:text-amber-400 font-semibold">
                          {lesson.timeRange}
                        </span>
                        <span>•</span>
                        <span className="text-slate-600 dark:text-slate-300 font-sans truncate">
                          {lesson.subjectName}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    {pendingMatchedMakeup ? (
                      <button
                        type="button"
                        onClick={() => onStartScheduleMakeup(pendingMatchedMakeup)}
                        className="min-h-[44px] px-3 py-1.5 text-xs font-semibold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white transition cursor-pointer"
                      >
                        Chọn lịch bù
                      </button>
                    ) : isReported ? (
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                        {lesson.makeupItem?.status === "scheduled" && lesson.makeupItem.makeup_date
                          ? `Bù ${lesson.makeupItem.makeup_date}`
                          : lesson.makeupItem?.status === "completed"
                            ? "Đã học bù"
                            : "Trong Ví giờ bù"}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onOpenReportModal(lesson.id)}
                        className="min-h-[44px] px-3 py-1.5 text-xs font-semibold rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/50 dark:hover:bg-amber-900/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70 transition cursor-pointer"
                        title="Bấm để xin nghỉ buổi học này"
                      >
                        Báo nghỉ
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            {upcomingSchedule.length > 6 && (
              <button
                type="button"
                onClick={() => setShowAllUpcoming((prev) => !prev)}
                className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700 text-xs font-semibold text-indigo-600 dark:text-indigo-400 flex items-center justify-center gap-1 transition cursor-pointer"
              >
                <span>
                  {showAllUpcoming
                    ? "Thu gọn"
                    : `Xem thêm ${upcomingSchedule.length - 6} buổi sắp tới`}
                </span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${showAllUpcoming ? "rotate-180" : ""}`}
                />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Collapsed-by-default Wallet Ledger Accordion */}
      {ledger.length > 0 && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
          <button
            type="button"
            onClick={() => setShowLedger((prev) => !prev)}
            aria-expanded={showLedger}
            className="w-full min-h-[44px] px-4 py-3 flex items-center justify-between gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span>Chi tiết lịch sử Ví giờ học bù ({ledger.length} giao dịch)</span>
            </span>
            <ChevronDown
              className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${showLedger ? "rotate-180" : ""}`}
            />
          </button>

          {showLedger && (
            <div className="px-4 pb-3 pt-1 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
              {ledger.map((entry, idx) => {
                const abs = Math.abs(entry.minutes);
                const h = Math.floor(abs / 60);
                const m = abs % 60;
                const formatted =
                  h > 0 ? `${h}h${m > 0 ? String(m).padStart(2, "0") : ""}` : `${m}p`;

                return (
                  <div
                    key={idx}
                    className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                        {entry.type === "GRANT"
                          ? "Cấp giờ khi đóng tiền"
                          : entry.type === "REFUND"
                            ? "Bảo lưu giờ báo nghỉ"
                            : entry.type === "CONSUME"
                              ? "Học / trừ giờ"
                              : entry.type === "ADJUST"
                                ? "Điều chỉnh từ trung tâm"
                                : entry.type === "EXPIRE"
                                  ? "Giờ hết hạn"
                                  : entry.type}
                      </p>
                      {entry.note && (
                        <p className="text-[11px] text-slate-400 dark:text-slate-500 truncate">
                          {entry.note}
                        </p>
                      )}
                    </div>
                    <span
                      className={`font-mono font-bold shrink-0 ${
                        entry.minutes >= 0
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-rose-500 dark:text-rose-400"
                      }`}
                    >
                      {entry.minutes > 0 ? "+" : entry.minutes < 0 ? "-" : ""}
                      {formatted}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Makeups Section */}
      <div className="space-y-2.5">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
          <CalendarCheck className="w-4 h-4 text-amber-500" />
          <span>Buổi Báo Nghỉ &amp; Lịch Học Bù</span>
        </h3>

        {activeStudent.makeups.length === 0 && (
          <div className="p-6 text-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-slate-400 text-xs">
            <CalendarCheck className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
            <p>Học viên đi học đầy đủ, chưa có ngày nghỉ nào cần xếp lịch bù.</p>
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
                    <span className="px-2 py-0.5 text-[11px] font-semibold rounded-md bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60">
                      Chưa chọn ngày bù
                    </span>
                  )}
                  {mk.status === "scheduled" && (
                    <span className="px-2 py-0.5 text-[11px] font-semibold rounded-md bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60">
                      Đã xếp lịch bù
                    </span>
                  )}
                  {mk.status === "completed" && (
                    <span className="px-2 py-0.5 text-[11px] font-semibold rounded-md bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
                      Đã học xong
                    </span>
                  )}
                </div>
                {mk.absence_reason && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Lý do: {mk.absence_reason}
                  </p>
                )}
              </div>

              {mk.status === "pending" && (
                <button
                  type="button"
                  onClick={() => onStartScheduleMakeup(mk)}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs shadow-xs transition shrink-0 cursor-pointer"
                >
                  Chọn Lịch Bù
                </button>
              )}
            </div>

            {(mk.status === "scheduled" || mk.status === "completed") && mk.makeup_date && (
              <div
                className={`p-3 rounded-xl border text-xs space-y-1 ${
                  mk.status === "completed"
                    ? "bg-emerald-50/60 dark:bg-emerald-950/30 border-emerald-100 dark:border-emerald-900/40"
                    : "bg-indigo-50/60 dark:bg-indigo-950/30 border-indigo-100 dark:border-indigo-900/40"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-semibold flex items-center gap-1.5 ${
                      mk.status === "completed"
                        ? "text-emerald-900 dark:text-emerald-200"
                        : "text-indigo-900 dark:text-indigo-200"
                    }`}
                  >
                    <Calendar
                      className={`w-3.5 h-3.5 ${
                        mk.status === "completed"
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-indigo-600 dark:text-indigo-400"
                      }`}
                    />
                    <span>
                      {mk.status === "completed" ? "Đã học bù ngày:" : "Lịch học bù:"}{" "}
                      {mk.makeup_date}
                    </span>
                  </span>
                  {mk.makeup_time && (
                    <span
                      className={`font-semibold font-mono ${
                        mk.status === "completed"
                          ? "text-emerald-700 dark:text-emerald-300"
                          : "text-indigo-700 dark:text-indigo-300"
                      }`}
                    >
                      {mk.makeup_time}
                    </span>
                  )}
                </div>
                {mk.note && (
                  <p className="text-slate-500 dark:text-slate-400 text-[11px]">
                    Ghi chú: {mk.note}
                  </p>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
