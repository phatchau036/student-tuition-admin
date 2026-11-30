"use client";

import React, { useState } from "react";
import { TeacherDaySchedule, TeacherLeave } from "@/lib/types";
import { getDayNameVi } from "@/lib/tuition";
import { CalendarX, CalendarCheck, Check, X, Clock, UserCheck } from "lucide-react";

interface TeacherLeaveTabProps {
  activeTeacherId?: string;
  todayDateStr: string;
  weeklySchedule: TeacherDaySchedule[];
  teacherLeaves: TeacherLeave[];
  allSchoolTeachers: Array<{ id: string; name: string }>;
  leaveDate: string;
  onLeaveDateChange: (val: string) => void;
  leaveShiftDesc: string;
  onLeaveShiftDescChange: (val: string) => void;
  leaveSubstituteTeacherId: string;
  onLeaveSubstituteTeacherIdChange: (val: string) => void;
  leaveReason: string;
  onLeaveReasonChange: (val: string) => void;
  isSubmittingLeave: boolean;
  onSubmitLeave: (e: React.FormEvent) => void;
  onCancelLeave: (leaveId: string) => Promise<void> | void;
}

export const TeacherLeaveTab: React.FC<TeacherLeaveTabProps> = ({
  activeTeacherId,
  todayDateStr,
  weeklySchedule,
  teacherLeaves,
  allSchoolTeachers,
  leaveDate,
  onLeaveDateChange,
  leaveShiftDesc,
  onLeaveShiftDescChange,
  leaveSubstituteTeacherId,
  onLeaveSubstituteTeacherIdChange,
  leaveReason,
  onLeaveReasonChange,
  isSubmittingLeave,
  onSubmitLeave,
  onCancelLeave,
}) => {
  const [confirmCancelLeaveId, setConfirmCancelLeaveId] = useState<string | null>(null);
  const dayNameOfLeave = getDayNameVi(leaveDate || todayDateStr);
  const shiftsOnLeaveDay = weeklySchedule.find((d) => d.day === dayNameOfLeave)?.shifts || [];

  return (
    <div className="space-y-4 ui-fade-in">
      {/* Leave request form */}
      <form
        onSubmit={onSubmitLeave}
        className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4"
      >
        <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
            <CalendarX className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Gửi Đơn Xin Nghỉ Dạy
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Báo nghỉ ca dạy để quản lý phê duyệt và sắp xếp giáo viên dạy thay
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Ngày xin nghỉ dạy *
            </label>
            <input
              type="date"
              required
              min={todayDateStr || undefined}
              value={leaveDate}
              onChange={(e) => {
                onLeaveDateChange(e.target.value);
                onLeaveShiftDescChange("Cả ngày");
              }}
              className="w-full min-h-[44px] px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500 dark:[color-scheme:dark]"
            />
            <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block">
              Thứ: <strong>{dayNameOfLeave || "---"}</strong>
            </span>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Ca dạy cần xin nghỉ *
            </label>
            <select
              value={leaveShiftDesc}
              onChange={(e) => onLeaveShiftDescChange(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
            >
              <option value="Cả ngày">Tất cả các ca trong ngày (Nghỉ cả ngày)</option>
              {shiftsOnLeaveDay.map((sh) => (
                <option key={sh.id} value={`${sh.start_time} - ${sh.end_time} (${sh.class_name})`}>
                  {sh.start_time} - {sh.end_time}: {sh.class_name}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Giáo viên dạy thay dự kiến (Tùy chọn)
            </label>
            <select
              value={leaveSubstituteTeacherId}
              onChange={(e) => onLeaveSubstituteTeacherIdChange(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
            >
              <option value="">-- Chưa có / Nhờ Ban Quản Lý sắp xếp --</option>
              {allSchoolTeachers
                .filter((t) => t.id !== activeTeacherId)
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    Thầy/Cô {t.name}
                  </option>
                ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Lý do xin nghỉ *
            </label>
            <textarea
              rows={2}
              required
              value={leaveReason}
              onChange={(e) => onLeaveReasonChange(e.target.value)}
              placeholder="Ví dụ: Bận việc gia đình đột xuất, bị ốm..."
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-indigo-500 resize-none font-medium"
            />
          </div>
        </div>

        <div className="pt-1 flex justify-end">
          <button
            type="submit"
            disabled={isSubmittingLeave}
            className="min-h-[44px] flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs shadow-xs disabled:opacity-50 transition cursor-pointer"
          >
            <CalendarX className="w-4 h-4" />
            <span>{isSubmittingLeave ? "Đang gửi đơn..." : "Gửi Đơn Xin Nghỉ"}</span>
          </button>
        </div>
      </form>

      {/* Submitted leave history */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            Lịch sử đơn xin nghỉ ({teacherLeaves.length})
          </h4>
        </div>

        {teacherLeaves.length === 0 ? (
          <div className="py-10 text-center text-slate-400 dark:text-slate-500 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-1.5">
            <CalendarCheck className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
            <p className="text-xs font-medium">Bạn chưa gửi đơn xin nghỉ nào.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {teacherLeaves.map((leave) => {
              const [ly, lm, ld] = leave.leave_date.split("-");
              const dayName = getDayNameVi(leave.leave_date);
              const isConfirming = confirmCancelLeaveId === leave.id;

              return (
                <div
                  key={leave.id}
                  className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3"
                >
                  <div className="flex items-start justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <strong className="text-sm font-bold text-slate-900 dark:text-white">
                          {dayName}, {ld}/{lm}/{ly}
                        </strong>
                        <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {leave.shift_desc || "Cả ngày"}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Lý do:{" "}
                        <strong className="text-slate-700 dark:text-slate-200">
                          {leave.reason}
                        </strong>
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      {leave.status === "approved" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
                          <Check className="w-3.5 h-3.5" /> Đã duyệt
                        </span>
                      ) : leave.status === "rejected" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60">
                          <X className="w-3.5 h-3.5" /> Từ chối
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60">
                          <Clock className="w-3.5 h-3.5" /> Chờ duyệt
                        </span>
                      )}
                    </div>
                  </div>

                  {(leave.substitute_teacher_name || leave.admin_note) && (
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/70 text-xs space-y-1">
                      {leave.substitute_teacher_name && (
                        <p className="text-indigo-700 dark:text-indigo-300 font-semibold flex items-center gap-1.5">
                          <UserCheck className="w-3.5 h-3.5 shrink-0" />
                          <span>Giáo viên dạy thay: {leave.substitute_teacher_name}</span>
                        </p>
                      )}
                      {leave.admin_note && (
                        <p className="text-slate-600 dark:text-slate-300 italic">
                          Phản hồi quản lý: &ldquo;{leave.admin_note}&rdquo;
                        </p>
                      )}
                    </div>
                  )}

                  {leave.status === "pending" && (
                    <div className="flex items-center justify-end gap-2 pt-1">
                      {isConfirming ? (
                        <>
                          <span className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                            Xác nhận hủy đơn?
                          </span>
                          <button
                            type="button"
                            onClick={() => setConfirmCancelLeaveId(null)}
                            className="min-h-[44px] px-3.5 py-1.5 text-xs font-semibold rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition cursor-pointer"
                          >
                            Giữ lại
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await onCancelLeave(leave.id);
                              setConfirmCancelLeaveId(null);
                            }}
                            className="min-h-[44px] px-3.5 py-1.5 text-xs font-semibold rounded-xl bg-rose-600 hover:bg-rose-700 text-white transition cursor-pointer"
                          >
                            Xác nhận hủy
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmCancelLeaveId(leave.id)}
                          className="min-h-[44px] px-3.5 py-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl transition cursor-pointer"
                        >
                          Hủy đơn này
                        </button>
                      )}
                    </div>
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
