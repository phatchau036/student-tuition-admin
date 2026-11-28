"use client";

import React from "react";
import { MonthFormat, StudentPayment } from "@/lib/types";
import { UpcomingLessonSession } from "@/lib/tuition";
import { detectShiftTeachers, isTimeOverlap } from "@/lib/shiftDetection";
import { ReceiptModal } from "@/features/tuition/components/ReceiptModal";
import { StudentData, MakeupItem, SlotOccupancy, ParentClassOccupancy } from "./parentTypes";
import {
  CalendarCheck,
  CalendarDays,
  Clock,
  GraduationCap,
  AlertTriangle,
  MessageSquareHeart,
  Star,
  Send,
  MessageCircle,
  X,
  CheckCircle2,
} from "lucide-react";

interface ParentModalsProps {
  activeStudent: StudentData | null;
  monthFormat: MonthFormat;
  upcomingSchedule: UpcomingLessonSession[];
  // Report absence modal
  isReportModalOpen: boolean;
  onCloseReportModal: () => void;
  selectedLessonDate: string;
  onSelectLessonDate: (lessonId: string) => void;
  absenceReason: string;
  onAbsenceReasonChange: (val: string) => void;
  isSubmittingAbsence: boolean;
  onSubmitReportAbsence: (e: React.FormEvent) => void;
  // Schedule makeup modal
  schedulingItem: MakeupItem | null;
  onCloseSchedulingModal: () => void;
  makeupDate: string;
  onMakeupDateChange: (val: string) => void;
  selectedClassId: string;
  onSelectClass: (cls: ParentClassOccupancy) => void;
  occupancyClasses: ParentClassOccupancy[];
  occupancySlots: SlotOccupancy[];
  isLoadingOccupancy: boolean;
  dayNameVi: string;
  makeupStartTime: string;
  makeupEndTime: string;
  makeupMinutes: number;
  onUpdateMakeupTimes: (start: string, minutes: number) => void;
  onPickTeacherShift: (startTime: string) => void;
  makeupNote: string;
  onMakeupNoteChange: (val: string) => void;
  isSubmittingMakeup: boolean;
  onSubmitScheduleMakeup: (e: React.FormEvent) => void;
  // Feedback modal
  isFeedbackModalOpen: boolean;
  onCloseFeedbackModal: () => void;
  feedbackCategory: "teaching" | "facility" | "tuition" | "schedule" | "other";
  onFeedbackCategoryChange: (
    val: "teaching" | "facility" | "tuition" | "schedule" | "other"
  ) => void;
  feedbackRating: number;
  onFeedbackRatingChange: (val: number) => void;
  parentNameInput: string;
  onParentNameInputChange: (val: string) => void;
  feedbackContent: string;
  onFeedbackContentChange: (val: string) => void;
  isSubmittingFeedback: boolean;
  onSubmitFeedback: (e: React.FormEvent) => void;
  // Zalo modal
  isZaloModalOpen: boolean;
  onCloseZaloModal: () => void;
  zaloBotInfo: { name: string; is_configured: boolean };
  studentZaloChatIdInput: string;
  onStudentZaloChatIdInputChange: (val: string) => void;
  isSubmittingZalo: boolean;
  onSaveStudentZalo: (newId: string | null) => void;
  // Receipt modal
  isReceiptOpen: boolean;
  receiptPaymentRecord: StudentPayment | null;
  onCloseReceipt: () => void;
}

export const ParentModals: React.FC<ParentModalsProps> = ({
  activeStudent,
  monthFormat,
  upcomingSchedule,
  isReportModalOpen,
  onCloseReportModal,
  selectedLessonDate,
  onSelectLessonDate,
  absenceReason,
  onAbsenceReasonChange,
  isSubmittingAbsence,
  onSubmitReportAbsence,
  schedulingItem,
  onCloseSchedulingModal,
  makeupDate,
  onMakeupDateChange,
  selectedClassId,
  onSelectClass,
  occupancyClasses,
  isLoadingOccupancy,
  dayNameVi,
  makeupStartTime,
  makeupEndTime,
  makeupMinutes,
  onUpdateMakeupTimes,
  onPickTeacherShift,
  makeupNote,
  onMakeupNoteChange,
  isSubmittingMakeup,
  onSubmitScheduleMakeup,
  isFeedbackModalOpen,
  onCloseFeedbackModal,
  feedbackCategory,
  onFeedbackCategoryChange,
  feedbackRating,
  onFeedbackRatingChange,
  parentNameInput,
  onParentNameInputChange,
  feedbackContent,
  onFeedbackContentChange,
  isSubmittingFeedback,
  onSubmitFeedback,
  isZaloModalOpen,
  onCloseZaloModal,
  zaloBotInfo,
  studentZaloChatIdInput,
  onStudentZaloChatIdInputChange,
  isSubmittingZalo,
  onSaveStudentZalo,
  isReceiptOpen,
  receiptPaymentRecord,
  onCloseReceipt,
}) => {
  return (
    <>
      {/* Modal: Báo nghỉ học */}
      {isReportModalOpen && activeStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-md shadow-2xl flex flex-col max-h-[90vh] overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-950/40 shrink-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <CalendarCheck className="w-5 h-5 text-amber-600" />
                <span>Báo Nghỉ Học</span>
              </h3>
              <button
                onClick={onCloseReportModal}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                ✕
              </button>
            </div>

            <div className="p-5 overflow-y-auto flex-1 space-y-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Chọn{" "}
                <strong className="text-slate-700 dark:text-slate-200">buổi học cần nghỉ</strong>{" "}
                trong lịch sắp tới của{" "}
                <strong className="text-emerald-700 dark:text-emerald-400">
                  {activeStudent.name}
                </strong>
                . Giờ của buổi đó{" "}
                <strong className="text-indigo-600 dark:text-indigo-400">
                  vẫn nằm trong Ví Giờ
                </strong>{" "}
                để xếp lịch học bù — không mất giờ!
              </p>

              {upcomingSchedule.length === 0 ? (
                <div className="p-6 text-center rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-slate-400 text-xs space-y-2">
                  <CalendarDays className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-700" />
                  <p>Chưa tìm thấy buổi học nào trong 30 ngày tới.</p>
                  <p className="text-[11px]">Vui lòng liên hệ trung tâm để cập nhật lịch học.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
                    Lịch học 30 ngày tới ({upcomingSchedule.length} buổi)
                  </span>
                  {upcomingSchedule.map((lesson) => {
                    const isSelected = selectedLessonDate === lesson.id;
                    const isDisabled = lesson.isPast || lesson.isReported;
                    const [, m, d] = lesson.date.split("-").map(Number);
                    const dateLabel = `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}`;
                    const dayPrefix = lesson.isToday ? "Hôm nay" : lesson.dayName;

                    return (
                      <button
                        key={lesson.id}
                        type="button"
                        disabled={isDisabled}
                        onClick={() => onSelectLessonDate(isSelected ? "" : lesson.id)}
                        className={`w-full p-3 rounded-2xl border text-left transition flex items-center justify-between gap-3 ${
                          isDisabled
                            ? "opacity-45 bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 cursor-not-allowed"
                            : isSelected
                              ? "bg-amber-50 dark:bg-amber-950/40 border-amber-500 ring-2 ring-amber-500/20 cursor-pointer active:scale-[0.99]"
                              : "bg-white dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 hover:border-amber-300 cursor-pointer active:scale-[0.99]"
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-[18px] h-[18px] rounded-full border-2 flex items-center justify-center shrink-0 transition ${
                              isSelected
                                ? "border-amber-500 bg-amber-500"
                                : isDisabled
                                  ? "border-slate-200 dark:border-slate-700"
                                  : "border-slate-300 dark:border-slate-600"
                            }`}
                          >
                            {isSelected && <div className="w-1.5 h-1.5 bg-white rounded-full" />}
                          </div>

                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className={`font-bold text-sm ${
                                  isDisabled ? "text-slate-400" : "text-slate-900 dark:text-white"
                                }`}
                              >
                                {dayPrefix} · {dateLabel}
                              </span>
                              {lesson.isToday && (
                                <span className="px-1.5 py-0.2 rounded text-[9px] font-black bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                                  HÔM NAY
                                </span>
                              )}
                              {lesson.isReported && (
                                <span className="px-1.5 py-0.2 rounded text-[9px] font-black bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                                  ĐÃ BÁO NGHỈ
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                              {lesson.timeRange} · {lesson.subjectName}
                            </p>
                          </div>
                        </div>

                        {isDisabled ? (
                          <span className="text-[10px] font-bold text-slate-400 shrink-0">
                            {lesson.isPast ? "Đã qua" : "Đã báo"}
                          </span>
                        ) : isSelected ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500 text-white shrink-0">
                            Chọn nghỉ
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Lý do xin nghỉ (không bắt buộc)
                </label>
                <input
                  type="text"
                  placeholder="VD: Bé ốm, đi thăm họ hàng..."
                  value={absenceReason}
                  onChange={(e) => onAbsenceReasonChange(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>
            </div>

            <div className="px-5 py-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2 bg-slate-50/70 dark:bg-slate-950/40 shrink-0">
              <button
                type="button"
                onClick={onCloseReportModal}
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 text-slate-700 transition cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={onSubmitReportAbsence}
                disabled={isSubmittingAbsence || !selectedLessonDate}
                className="px-5 py-2.5 text-xs font-bold rounded-xl bg-amber-600 hover:bg-amber-700 active:scale-95 text-white shadow-md shadow-amber-600/30 disabled:opacity-50 cursor-pointer transition"
              >
                {isSubmittingAbsence
                  ? "Đang lưu..."
                  : (() => {
                      const sel = upcomingSchedule.find((l) => l.id === selectedLessonDate);
                      if (!sel) return "Chọn buổi học trước";
                      const [, m, d] = sel.date.split("-").map(Number);
                      return `Xác Nhận Nghỉ ${sel.dayName} (${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")})`;
                    })()}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Chọn Lịch Học Bù */}
      {schedulingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-md p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <CalendarCheck className="w-5 h-5 text-amber-600" />
                <span>Xếp Lịch Học Bù</span>
              </h3>
              <button
                onClick={onCloseSchedulingModal}
                className="text-slate-400 hover:text-slate-600 text-lg font-bold"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-500">
              Bù cho buổi nghỉ ngày:{" "}
              <span className="font-bold text-slate-800 dark:text-white">
                {schedulingItem.absence_date}
              </span>
            </p>

            <form onSubmit={onSubmitScheduleMakeup} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  1. Chọn ngày muốn học bù *
                </label>
                <input
                  type="date"
                  required
                  value={makeupDate}
                  onChange={(e) => onMakeupDateChange(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500"
                />
              </div>

              {makeupDate && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      2. Chọn lớp học ({dayNameVi}):
                    </label>
                    {dayNameVi && (
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-black bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300">
                        {dayNameVi}
                      </span>
                    )}
                  </div>

                  {isLoadingOccupancy ? (
                    <div className="py-3 text-center text-xs text-slate-400">
                      Đang kiểm tra sĩ số các lớp trong {dayNameVi} ({makeupDate})...
                    </div>
                  ) : occupancyClasses.length === 0 ? (
                    <div className="p-2.5 text-xs text-center text-slate-500 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl">
                      Chưa có lớp học cố định trong ngày {dayNameVi}. Phụ huynh chọn ca mở cửa bên
                      dưới.
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                      {occupancyClasses.map((cls) => {
                        const isPicked = selectedClassId === cls.class_id;
                        return (
                          <div
                            key={cls.class_id}
                            onClick={() => {
                              if (!cls.is_full) {
                                onSelectClass(cls);
                              }
                            }}
                            className={`p-2.5 rounded-xl border text-xs transition cursor-pointer flex flex-col gap-1 ${
                              cls.is_full
                                ? "opacity-60 bg-rose-50/40 dark:bg-rose-950/20 border-rose-200 cursor-not-allowed select-none"
                                : isPicked
                                  ? "bg-amber-50 dark:bg-amber-950/40 border-amber-500 ring-2 ring-amber-500/20"
                                  : "bg-white dark:bg-slate-800 border-slate-200 hover:border-amber-300"
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-slate-900 dark:text-white">
                                {cls.class_name} ({cls.subject_name}{" "}
                                {cls.room ? `• ${cls.room}` : ""})
                              </span>
                              <span
                                className={`text-[10px] font-bold ${cls.is_full ? "text-rose-600" : "text-emerald-600"}`}
                              >
                                {cls.is_full
                                  ? `Hết chỗ (${cls.student_count}/${cls.max_capacity})`
                                  : `Còn ${cls.remaining_slots} chỗ`}
                              </span>
                            </div>

                            {cls.shifts && cls.shifts.length > 0 && (
                              <div className="flex items-center gap-1 flex-wrap text-[10px] text-slate-500 dark:text-slate-400">
                                <span className="font-medium text-slate-400">Ca GV:</span>
                                {cls.shifts.map((sh, idx) => (
                                  <span
                                    key={idx}
                                    className="bg-slate-100 dark:bg-slate-700 px-1.5 py-0.2 rounded font-semibold text-slate-700 dark:text-slate-200"
                                  >
                                    {sh.teacher_name} ({sh.start_time} - {sh.end_time})
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {makeupDate && (
                <div className="space-y-3.5 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-amber-600" />
                      <span>3. Chọn giờ học bù cụ thể:</span>
                    </label>
                    <span className="text-[11px] font-mono font-bold text-amber-700 dark:text-amber-400 bg-amber-100 dark:bg-amber-950/60 px-2 py-0.5 rounded-md">
                      {makeupStartTime} - {makeupEndTime} ({makeupMinutes} phút)
                    </span>
                  </div>

                  {(() => {
                    const pickedClass =
                      occupancyClasses.find((c) => c.class_id === selectedClassId) ||
                      occupancyClasses[0];
                    if (!pickedClass || !pickedClass.shifts || pickedClass.shifts.length === 0)
                      return null;
                    return (
                      <div className="space-y-1.5">
                        <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 block">
                          Chọn nhanh theo ca giáo viên trong lớp:
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {pickedClass.shifts.map((sh, idx) => {
                            const isShiftPicked = makeupStartTime === sh.start_time;
                            return (
                              <button
                                key={idx}
                                type="button"
                                disabled={sh.is_full}
                                onClick={() => onPickTeacherShift(sh.start_time)}
                                className={`p-2.5 rounded-xl border text-left transition flex items-center justify-between gap-2 cursor-pointer ${
                                  sh.is_full
                                    ? "opacity-50 bg-rose-50/50 dark:bg-rose-950/20 border-rose-200 cursor-not-allowed"
                                    : isShiftPicked
                                      ? "bg-amber-100/80 dark:bg-amber-950/60 border-amber-500 ring-2 ring-amber-500/30 text-amber-900 dark:text-amber-200"
                                      : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-amber-400"
                                }`}
                              >
                                <div>
                                  <div className="text-[11px] font-bold flex items-center gap-1 text-slate-800 dark:text-white">
                                    <GraduationCap className="w-3.5 h-3.5 text-amber-600" />
                                    <span>{sh.teacher_name}</span>
                                  </div>
                                  <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                                    {sh.start_time} - {sh.end_time}
                                  </div>
                                </div>
                                <div className="text-right">
                                  <span
                                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                      sh.is_full
                                        ? "bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-200"
                                        : "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-200"
                                    }`}
                                  >
                                    {sh.is_full
                                      ? `Hết chỗ (${sh.student_count ?? 0}/${sh.max_capacity ?? 10})`
                                      : `Còn ${sh.remaining_slots ?? (sh.max_capacity ?? 10) - (sh.student_count || 0)} chỗ`}
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}

                  <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-700/60">
                    <div>
                      <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                        Hoặc chọn giờ bắt đầu vào học:
                      </label>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {["17:00", "17:30", "18:00", "18:30", "19:00"].map((tChip) => (
                          <button
                            key={tChip}
                            type="button"
                            onClick={() => onUpdateMakeupTimes(tChip, makeupMinutes)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition cursor-pointer ${
                              makeupStartTime === tChip
                                ? "bg-amber-600 text-white shadow-xs"
                                : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                            }`}
                          >
                            {tChip}
                          </button>
                        ))}
                        <input
                          type="time"
                          value={makeupStartTime}
                          onChange={(e) => onUpdateMakeupTimes(e.target.value, makeupMinutes)}
                          className="px-2.5 py-1 text-xs font-mono font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-amber-500"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 block">
                          Thời lượng buổi học bù:
                        </label>
                        <span className="text-[10px] text-indigo-600 dark:text-indigo-400 font-bold">
                          Khấu trừ: -{makeupMinutes} phút
                        </span>
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {[45, 60, 90, 120].map((min) => {
                          const isPicked = makeupMinutes === min;
                          return (
                            <button
                              key={min}
                              type="button"
                              onClick={() => onUpdateMakeupTimes(makeupStartTime, min)}
                              className={`py-1.5 px-1 rounded-xl text-xs font-bold border transition text-center cursor-pointer ${
                                isPicked
                                  ? "bg-amber-600 text-white border-amber-600 shadow-xs"
                                  : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-amber-300"
                              }`}
                            >
                              <div>{min} phút</div>
                              <div className="text-[9px] font-normal opacity-80">
                                {min / 60} tiếng
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {(() => {
                    const pickedClass =
                      occupancyClasses.find((c) => c.class_id === selectedClassId) ||
                      occupancyClasses[0];
                    if (!pickedClass) return null;
                    const overlappingStudents = (pickedClass.students_in_day || []).filter((st) =>
                      isTimeOverlap(makeupStartTime, makeupEndTime, st.start_time, st.end_time)
                    );
                    const currentOverlapCount = overlappingStudents.length;
                    const activeShift = (pickedClass.shifts || []).find((sh) =>
                      isTimeOverlap(makeupStartTime, makeupEndTime, sh.start_time, sh.end_time)
                    );
                    const currentMaxCap =
                      activeShift?.max_capacity || pickedClass.max_capacity || 15;
                    const currentRemaining = Math.max(0, currentMaxCap - currentOverlapCount);
                    const isTimeRangeFull = currentOverlapCount >= currentMaxCap;

                    return (
                      <div
                        className={`p-2.5 rounded-xl border text-xs flex items-center justify-between ${
                          isTimeRangeFull
                            ? "bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900/60 text-rose-800 dark:text-rose-200"
                            : "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-200"
                        }`}
                      >
                        <div>
                          <span className="font-bold block">
                            Sĩ số thực tế ({makeupStartTime} - {makeupEndTime}):
                          </span>
                          <span className="text-[11px] opacity-90">
                            {currentOverlapCount > 0
                              ? `Hiện có ${currentOverlapCount} học sinh học trong khoảng giờ này.`
                              : "Chưa có học sinh nào trùng giờ, phòng học còn rất nhiều chỗ."}
                          </span>
                        </div>
                        <div className="text-right shrink-0">
                          <span
                            className={`px-2.5 py-1 rounded-lg font-bold text-xs ${
                              isTimeRangeFull
                                ? "bg-rose-200 dark:bg-rose-900 text-rose-900 dark:text-rose-100"
                                : "bg-emerald-200 dark:bg-emerald-900 text-emerald-900 dark:text-emerald-100"
                            }`}
                          >
                            {isTimeRangeFull
                              ? `Hết chỗ (${currentOverlapCount}/${currentMaxCap})`
                              : `Còn ${currentRemaining} chỗ (${currentOverlapCount}/${currentMaxCap})`}
                          </span>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}

              {(() => {
                if (!makeupStartTime || !makeupEndTime) return null;
                const pickedClass =
                  occupancyClasses.find((c) => c.class_id === selectedClassId) ||
                  occupancyClasses[0];
                if (!pickedClass || !pickedClass.shifts || pickedClass.shifts.length === 0)
                  return null;

                const detection = detectShiftTeachers(
                  makeupStartTime,
                  makeupEndTime,
                  pickedClass.shifts
                );

                if (detection.hasMultipleTeachers) {
                  return (
                    <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2 animate-in fade-in">
                      <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                      <div>
                        <strong className="block font-bold">Lưu ý đổi ca giáo viên:</strong>
                        <p className="mt-0.5 leading-relaxed">{detection.alertMessage}</p>
                      </div>
                    </div>
                  );
                } else if (detection.singleTeacherName) {
                  return (
                    <div className="p-2.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/40 text-xs text-indigo-900 dark:text-indigo-200 flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <GraduationCap className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                        <span>
                          Giáo viên đứng lớp: <strong>{detection.singleTeacherName}</strong> (
                          {makeupStartTime} - {makeupEndTime})
                        </span>
                      </div>
                    </div>
                  );
                }
                return null;
              })()}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Ghi chú cho giáo viên (tùy chọn)
                </label>
                <input
                  type="text"
                  placeholder="Ghi chú nội dung muốn học bù..."
                  value={makeupNote}
                  onChange={(e) => onMakeupNoteChange(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onCloseSchedulingModal}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300 cursor-pointer"
                >
                  Hủy
                </button>
                {(() => {
                  const pickedClass = occupancyClasses.find((c) => c.class_id === selectedClassId);
                  let isRangeFull = false;
                  if (pickedClass) {
                    const overlappingStudents = (pickedClass.students_in_day || []).filter((st) =>
                      isTimeOverlap(makeupStartTime, makeupEndTime, st.start_time, st.end_time)
                    );
                    const activeShift = (pickedClass.shifts || []).find((sh) =>
                      isTimeOverlap(makeupStartTime, makeupEndTime, sh.start_time, sh.end_time)
                    );
                    const currentMaxCap =
                      activeShift?.max_capacity || pickedClass.max_capacity || 15;
                    isRangeFull = overlappingStudents.length >= currentMaxCap;
                  }
                  const isSubmitDisabled = isSubmittingMakeup || !makeupDate || isRangeFull;

                  return (
                    <button
                      type="submit"
                      disabled={isSubmitDisabled}
                      className="px-4 py-2 text-xs font-bold rounded-xl bg-amber-600 hover:bg-amber-700 text-white shadow-md shadow-amber-600/30 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    >
                      {isSubmittingMakeup
                        ? "Đang xếp lịch..."
                        : isRangeFull
                          ? "Khung Giờ Đã Hết Chỗ"
                          : "Xác Nhận Lịch Học Bù"}
                    </button>
                  );
                })()}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Góp ý cho Trung Tâm từ Phụ Huynh */}
      {isFeedbackModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-md p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <MessageSquareHeart className="w-5 h-5 text-rose-600" />
                <span>Ý Kiến Đóng Góp Cho Trung Tâm</span>
              </h3>
              <button
                onClick={onCloseFeedbackModal}
                className="text-slate-400 hover:text-slate-600 text-lg font-bold"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-500">
              Mọi ý kiến của quý phụ huynh về giáo viên, cơ sở vật chất, lịch học hoặc học phí đều
              giúp trung tâm nâng cao chất lượng phục vụ các bé tốt hơn.
            </p>

            <form onSubmit={onSubmitFeedback} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Chủ đề góp ý:
                </label>
                <select
                  value={feedbackCategory}
                  onChange={(e) =>
                    onFeedbackCategoryChange(
                      e.target.value as "teaching" | "facility" | "tuition" | "schedule" | "other"
                    )
                  }
                  className="w-full px-3 py-2 text-xs font-bold rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-rose-500"
                >
                  <option value="teaching">Chất lượng giảng dạy & Giáo viên</option>
                  <option value="facility">Cơ sở vật chất & Phòng học</option>
                  <option value="schedule">Lịch học, điểm danh & Học bù</option>
                  <option value="tuition">Học phí & Chính sách ưu đãi</option>
                  <option value="other">Ý kiến đóng góp khác</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Đánh giá mức độ hài lòng:
                </label>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      type="button"
                      key={star}
                      onClick={() => onFeedbackRatingChange(star)}
                      className="p-1 transition hover:scale-110"
                    >
                      <Star
                        className={`w-6 h-6 ${
                          star <= feedbackRating
                            ? "text-amber-400 fill-amber-400"
                            : "text-slate-300 dark:text-slate-700"
                        }`}
                      />
                    </button>
                  ))}
                  <span className="text-xs font-bold text-slate-600 dark:text-slate-400 ml-1">
                    {feedbackRating === 5
                      ? "Rất hài lòng (5/5)"
                      : feedbackRating === 4
                        ? "Hài lòng (4/5)"
                        : feedbackRating === 3
                          ? "Bình thường (3/5)"
                          : feedbackRating === 2
                            ? "Chưa hài lòng (2/5)"
                            : "Cần cải thiện (1/5)"}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Họ tên phụ huynh (Tùy chọn):
                </label>
                <input
                  type="text"
                  placeholder="Để trống nếu muốn ẩn danh"
                  value={parentNameInput}
                  onChange={(e) => onParentNameInputChange(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Nội dung đóng góp ý kiến <span className="text-rose-500">*</span>:
                </label>
                <textarea
                  rows={4}
                  required
                  placeholder="Kính mong quý phụ huynh chia sẻ cụ thể để trung tâm hỗ trợ tốt nhất..."
                  value={feedbackContent}
                  onChange={(e) => onFeedbackContentChange(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-rose-500 resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={onCloseFeedbackModal}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >
                  Đóng
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingFeedback || !feedbackContent.trim()}
                  className="px-4 py-2 text-xs font-bold rounded-xl bg-rose-600 hover:bg-rose-700 text-white shadow-md shadow-rose-600/30 flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isSubmittingFeedback ? "Đang gửi..." : "Gửi Ý Kiến"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Kết Nối Zalo */}
      {isZaloModalOpen && activeStudent && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in font-sans">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 flex items-center justify-center">
                  <MessageCircle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900 dark:text-white">
                    Kết Nối Zalo Nhận Thông Báo
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Học sinh: <strong>{activeStudent.name}</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onCloseZaloModal}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              {zaloBotInfo.is_configured && zaloBotInfo.name && (
                <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300 font-medium flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold">Bot Zalo trung tâm:</span> {zaloBotInfo.name}
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-0.5">
                      Phụ huynh mở ứng dụng Zalo, tìm bot <strong>{zaloBotInfo.name}</strong> và gửi
                      tin nhắn để kích hoạt nhận lịch học, báo nghỉ và nhắc học phí tự động.
                    </p>
                  </div>
                </div>
              )}

              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 text-xs space-y-2">
                <span className="font-bold text-slate-800 dark:text-slate-200 block text-[11px] uppercase tracking-wider">
                  Hướng dẫn kết nối nhanh:
                </span>
                <ol className="list-decimal list-inside space-y-1 text-slate-600 dark:text-slate-400 text-[11px]">
                  <li>Mở Zalo và tìm kiếm Bot trung tâm (hoặc số Zalo trung tâm).</li>
                  <li>Gửi tin nhắn chào Bot để nhận mã cuộc trò chuyện (Chat ID).</li>
                  <li>
                    Nhập mã <strong>Chat ID</strong> hoặc số điện thoại Zalo của phụ huynh vào ô
                    dưới.
                  </li>
                </ol>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Mã Zalo Chat ID (hoặc SĐT Zalo của Phụ Huynh):
                </label>
                <input
                  type="text"
                  placeholder="Ví dụ: 894726482103 hoặc số điện thoại Zalo"
                  value={studentZaloChatIdInput}
                  onChange={(e) => onStudentZaloChatIdInputChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs font-mono font-bold rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                {activeStudent.zalo_chat_id ? (
                  <button
                    type="button"
                    disabled={isSubmittingZalo}
                    onClick={() => onSaveStudentZalo(null)}
                    className="px-3 py-2 text-xs font-bold text-rose-600 hover:text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl transition"
                  >
                    Hủy kết nối
                  </button>
                ) : (
                  <div></div>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onCloseZaloModal}
                    className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  >
                    Đóng
                  </button>
                  <button
                    type="button"
                    disabled={isSubmittingZalo}
                    onClick={() => onSaveStudentZalo(studentZaloChatIdInput.trim())}
                    className="px-4 py-2 text-xs font-bold rounded-xl bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-600/30 disabled:opacity-50 flex items-center gap-1.5"
                  >
                    {isSubmittingZalo ? "Đang lưu..." : "Lưu Kết Nối"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Biên Lai Điện Tử */}
      {activeStudent && (
        <ReceiptModal
          key={`parent-receipt-${isReceiptOpen ? "open" : "closed"}-${receiptPaymentRecord?.id || "none"}`}
          isOpen={isReceiptOpen}
          onClose={onCloseReceipt}
          student={activeStudent}
          paymentRecord={receiptPaymentRecord}
          monthFormat={monthFormat}
          centerInfo={{
            name: activeStudent.school_name,
            address: activeStudent.school_address,
            phone: activeStudent.school_phone,
          }}
        />
      )}
    </>
  );
};
