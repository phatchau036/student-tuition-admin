"use client";

import React, { useEffect, useState } from "react";
import { MonthFormat, StudentPayment } from "@/lib/types";
import { UpcomingLessonSession } from "@/lib/tuition";
import { detectShiftTeachers } from "@/lib/shiftDetection";
import { ReceiptModal } from "@/features/tuition/components/ReceiptModal";
import { ZaloConnectModal } from "@/components/ui/ZaloConnectModal";
import { StudentData, MakeupItem, SlotOccupancy, ParentClassOccupancy } from "./parentTypes";
import { buildStartTimeChips, computeMakeupRangeCapacity } from "./parentMakeupUtils";
import {
  CalendarCheck,
  CalendarDays,
  Clock,
  GraduationCap,
  AlertTriangle,
  MessageSquareHeart,
  Star,
  Send,
  X,
} from "lucide-react";

interface ParentModalsProps {
  activeStudent: StudentData | null;
  monthFormat: MonthFormat;
  todayDateStr?: string;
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
  todayDateStr = "",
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
  occupancySlots,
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
  const [expandedPickerValue, setExpandedPickerValue] = useState<string | null>(null);
  const hasAnyOccupancyOptions = occupancyClasses.length > 0 || occupancySlots.length > 0;

  useEffect(() => {
    if (!isReportModalOpen && !schedulingItem && !isFeedbackModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (isFeedbackModalOpen) {
        onCloseFeedbackModal();
      } else if (schedulingItem) {
        onCloseSchedulingModal();
      } else if (isReportModalOpen) {
        setExpandedPickerValue(null);
        onCloseReportModal();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    isReportModalOpen,
    schedulingItem,
    isFeedbackModalOpen,
    onCloseReportModal,
    onCloseSchedulingModal,
    onCloseFeedbackModal,
  ]);

  const handleCloseReport = () => {
    setExpandedPickerValue(null);
    onCloseReportModal();
  };

  const chosenReportLesson = upcomingSchedule.find(
    (l) => l.id === selectedLessonDate && !l.isPast && !l.isReported
  );
  const showReportPickerList =
    !chosenReportLesson || expandedPickerValue === (selectedLessonDate || "__empty__");

  const pickedMakeupClass = selectedClassId
    ? occupancyClasses.find((c) => c.class_id === selectedClassId)
    : undefined;
  const startTimeChips = buildStartTimeChips(pickedMakeupClass, occupancySlots);
  const rangeCapacity = computeMakeupRangeCapacity(
    pickedMakeupClass,
    makeupStartTime,
    makeupEndTime,
    occupancySlots,
    occupancyClasses.length > 0
  );
  const isMakeupSubmitDisabled =
    isSubmittingMakeup || !makeupDate || !hasAnyOccupancyOptions || rangeCapacity.isFull;

  return (
    <>
      {/* Modal: Báo nghỉ học */}
      {isReportModalOpen && activeStudent && (
        <div
          onClick={handleCloseReport}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs ui-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md shadow-2xl flex flex-col max-h-[90vh] overflow-hidden ui-scale-in"
          >
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-950/40 shrink-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <CalendarCheck className="w-5 h-5 text-amber-600" />
                <span>Báo Nghỉ Học</span>
              </h3>
              <button
                type="button"
                onClick={handleCloseReport}
                aria-label="Đóng"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto flex-1 space-y-4">
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Chọn{" "}
                <strong className="text-slate-700 dark:text-slate-200">buổi học cần nghỉ</strong>{" "}
                của{" "}
                <strong className="text-indigo-600 dark:text-indigo-400">
                  {activeStudent.name}
                </strong>
                . Thời lượng buổi nghỉ được bảo lưu nguyên vẹn trong{" "}
                <strong className="text-indigo-600 dark:text-indigo-400">Ví giờ học bù</strong>.
              </p>

              {upcomingSchedule.length === 0 ? (
                <div className="p-6 text-center rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-slate-400 text-xs space-y-2">
                  <CalendarDays className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
                  <p>Chưa tìm thấy buổi học nào trong 30 ngày tới.</p>
                  <p className="text-[11px]">Vui lòng liên hệ trung tâm để cập nhật lịch học.</p>
                </div>
              ) : !showReportPickerList && chosenReportLesson ? (
                <div className="p-3.5 rounded-xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/70 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 block">
                      Buổi học đã chọn
                    </span>
                    <p className="font-bold text-sm text-slate-900 dark:text-white mt-0.5">
                      {chosenReportLesson.isToday ? "Hôm nay" : chosenReportLesson.dayName} ·{" "}
                      {chosenReportLesson.date}
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 font-mono mt-0.5">
                      {chosenReportLesson.timeRange} · {chosenReportLesson.subjectName}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setExpandedPickerValue(selectedLessonDate || "__empty__")}
                    className="min-h-[44px] px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-700 text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition shrink-0 cursor-pointer"
                  >
                    Đổi buổi khác
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Lịch học 30 ngày tới ({upcomingSchedule.length} buổi)
                    </span>
                    {chosenReportLesson && (
                      <button
                        type="button"
                        onClick={() => setExpandedPickerValue(null)}
                        className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                      >
                        Thu gọn
                      </button>
                    )}
                  </div>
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
                        onClick={() => {
                          setExpandedPickerValue(null);
                          onSelectLessonDate(isSelected ? "" : lesson.id);
                        }}
                        className={`w-full min-h-[44px] p-3 rounded-xl border text-left transition flex items-center justify-between gap-3 ${
                          isDisabled
                            ? "opacity-45 bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 cursor-not-allowed"
                            : isSelected
                              ? "bg-indigo-50 dark:bg-indigo-950/40 border-indigo-500 ring-2 ring-indigo-500/20 cursor-pointer"
                              : "bg-white dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-700 cursor-pointer"
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-[18px] h-[18px] rounded-full border-2 flex items-center justify-center shrink-0 transition ${
                              isSelected
                                ? "border-indigo-600 bg-indigo-600"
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
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                                  HÔM NAY
                                </span>
                              )}
                              {lesson.isReported && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300">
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
                          <span className="text-[10px] font-semibold text-slate-400 shrink-0">
                            {lesson.isPast ? "Đã qua" : "Đã báo"}
                          </span>
                        ) : isSelected ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-600 text-white shrink-0">
                            Đã chọn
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
                  className="w-full min-h-[44px] px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 outline-none"
                />
              </div>
            </div>

            <div className="px-5 py-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2 bg-slate-50/70 dark:bg-slate-950/40 shrink-0">
              <button
                type="button"
                onClick={handleCloseReport}
                className="min-h-[44px] px-4 py-2 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 text-slate-700 transition cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={onSubmitReportAbsence}
                disabled={isSubmittingAbsence || !selectedLessonDate}
                className="min-h-[44px] px-5 py-2 text-xs font-semibold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm disabled:opacity-50 cursor-pointer transition"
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
        <div
          onClick={onCloseSchedulingModal}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs ui-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md shadow-2xl flex flex-col max-h-[90vh] overflow-hidden ui-scale-in"
          >
            {/* Sticky Header */}
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-950/40 shrink-0">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <CalendarCheck className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                  <span>Xếp Lịch Học Bù</span>
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Bù cho buổi nghỉ ngày{" "}
                  <strong className="text-slate-700 dark:text-slate-200">
                    {schedulingItem.absence_date}
                  </strong>
                </p>
              </div>
              <button
                type="button"
                onClick={onCloseSchedulingModal}
                aria-label="Đóng"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={onSubmitScheduleMakeup} className="flex flex-col flex-1 min-h-0">
              {/* Scrollable Body */}
              <div className="p-5 overflow-y-auto flex-1 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    1. Chọn ngày muốn học bù *
                  </label>
                  <input
                    type="date"
                    required
                    min={todayDateStr || undefined}
                    value={makeupDate}
                    onChange={(e) => onMakeupDateChange(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 outline-none dark:[color-scheme:dark]"
                  />
                </div>

                {makeupDate && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        2. Chọn lớp học ({dayNameVi}):
                      </label>
                      {dayNameVi && (
                        <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                          {dayNameVi}
                        </span>
                      )}
                    </div>

                    {isLoadingOccupancy ? (
                      <div className="py-3 text-center text-xs text-slate-400">
                        Đang kiểm tra sĩ số các lớp trong {dayNameVi} ({makeupDate})...
                      </div>
                    ) : !hasAnyOccupancyOptions ? (
                      <div className="p-3 text-xs text-center text-rose-700 dark:text-rose-300 bg-rose-50/60 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60 rounded-xl">
                        Trung tâm chưa có ca học hoặc lớp nào mở trong ngày {dayNameVi}. Vui lòng
                        chọn một ngày khác.
                      </div>
                    ) : occupancyClasses.length === 0 ? (
                      <div className="p-2.5 text-xs text-center text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl">
                        Không có lớp cố định theo tên trong ngày {dayNameVi}. Phụ huynh chọn giờ bên
                        dưới.
                      </div>
                    ) : (
                      <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                        {occupancyClasses.map((cls) => {
                          const isPicked = selectedClassId === cls.class_id;
                          return (
                            <div
                              key={cls.class_id}
                              onClick={() => {
                                if (!cls.is_full) onSelectClass(cls);
                              }}
                              className={`p-2.5 rounded-xl border text-xs transition flex flex-col gap-1 ${
                                cls.is_full
                                  ? "opacity-60 bg-rose-50/40 dark:bg-rose-950/20 border-rose-200 dark:border-rose-800/60 cursor-not-allowed select-none"
                                  : isPicked
                                    ? "bg-indigo-50 dark:bg-indigo-950/40 border-indigo-500 ring-2 ring-indigo-500/20 cursor-pointer"
                                    : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-700 cursor-pointer"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-slate-900 dark:text-white">
                                  {cls.class_name} ({cls.subject_name}{" "}
                                  {cls.room ? `• ${cls.room}` : ""})
                                </span>
                                <span
                                  className={`text-[11px] font-semibold shrink-0 ${
                                    cls.is_full
                                      ? "text-rose-600 dark:text-rose-400"
                                      : cls.is_crowded
                                        ? "text-amber-600 dark:text-amber-400"
                                        : "text-emerald-600 dark:text-emerald-400"
                                  }`}
                                >
                                  {cls.is_full
                                    ? `Hết chỗ (${cls.student_count}/${cls.max_capacity})`
                                    : cls.is_crowded
                                      ? `Sắp đầy (còn ${cls.remaining_slots} chỗ)`
                                      : `Còn ${cls.remaining_slots} chỗ`}
                                </span>
                              </div>

                              {cls.shifts && cls.shifts.length > 0 && (
                                <div className="flex items-center gap-1 flex-wrap text-[11px] text-slate-500 dark:text-slate-400">
                                  <span className="font-medium">Ca GV:</span>
                                  {cls.shifts.map((sh, idx) => (
                                    <span
                                      key={idx}
                                      className="bg-slate-100 dark:bg-slate-700 px-1.5 py-0.5 rounded font-medium text-slate-700 dark:text-slate-200"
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

                {makeupDate && hasAnyOccupancyOptions && (
                  <div className="space-y-3.5 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                        <span>3. Chọn khung giờ bù:</span>
                      </label>
                      <span className="text-[11px] font-mono font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 rounded-md">
                        {makeupStartTime} - {makeupEndTime} ({makeupMinutes}p)
                      </span>
                    </div>

                    {pickedMakeupClass &&
                      pickedMakeupClass.shifts &&
                      pickedMakeupClass.shifts.length > 0 && (
                        <div className="space-y-1.5">
                          <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400 block">
                            Chọn theo ca giáo viên trong lớp:
                          </span>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {pickedMakeupClass.shifts.map((sh, idx) => {
                              const isShiftPicked = makeupStartTime === sh.start_time;
                              return (
                                <button
                                  key={idx}
                                  type="button"
                                  disabled={sh.is_full}
                                  onClick={() => onPickTeacherShift(sh.start_time)}
                                  className={`min-h-[44px] p-2.5 rounded-xl border text-left transition flex items-center justify-between gap-2 ${
                                    sh.is_full
                                      ? "opacity-50 bg-rose-50/50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-800 cursor-not-allowed"
                                      : isShiftPicked
                                        ? "bg-indigo-50 dark:bg-indigo-950/50 border-indigo-500 ring-2 ring-indigo-500/20 text-indigo-900 dark:text-indigo-200 cursor-pointer"
                                        : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-indigo-400 cursor-pointer"
                                  }`}
                                >
                                  <div>
                                    <div className="text-[11px] font-bold flex items-center gap-1 text-slate-800 dark:text-white">
                                      <GraduationCap className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                                      <span>{sh.teacher_name}</span>
                                    </div>
                                    <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                                      {sh.start_time} - {sh.end_time}
                                    </div>
                                  </div>
                                  <span
                                    className={`text-[10px] font-semibold px-1.5 py-0.5 rounded shrink-0 ${
                                      sh.is_full
                                        ? "bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-200"
                                        : "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-200"
                                    }`}
                                  >
                                    {sh.is_full
                                      ? `Hết (${sh.student_count ?? 0}/${sh.max_capacity ?? 10})`
                                      : `Còn ${sh.remaining_slots ?? (sh.max_capacity ?? 10) - (sh.student_count || 0)}`}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                    <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-700/60">
                      <div>
                        <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                          Giờ bắt đầu vào học:
                        </label>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {startTimeChips.map((tChip) => (
                            <button
                              key={tChip}
                              type="button"
                              onClick={() => onUpdateMakeupTimes(tChip, makeupMinutes)}
                              className={`min-h-[44px] px-2.5 py-1.5 rounded-xl text-xs font-mono font-semibold transition cursor-pointer ${
                                makeupStartTime === tChip
                                  ? "bg-indigo-600 text-white shadow-xs"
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
                            className="min-h-[44px] px-2.5 py-1.5 text-xs font-mono font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500 dark:[color-scheme:dark]"
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 block">
                            Thời lượng buổi học bù:
                          </label>
                          <span className="text-[11px] text-indigo-600 dark:text-indigo-400 font-semibold">
                            Khấu trừ: -{makeupMinutes} phút
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {Array.from(
                            new Set([
                              45,
                              60,
                              90,
                              120,
                              ...(schedulingItem.absence_minutes &&
                              schedulingItem.absence_minutes > 0
                                ? [schedulingItem.absence_minutes]
                                : []),
                            ])
                          )
                            .sort((a, b) => a - b)
                            .map((min) => {
                              const isPicked = makeupMinutes === min;
                              return (
                                <button
                                  key={min}
                                  type="button"
                                  onClick={() => onUpdateMakeupTimes(makeupStartTime, min)}
                                  className={`flex-1 min-w-[64px] min-h-[44px] py-1.5 px-1 rounded-xl text-xs font-semibold border transition text-center cursor-pointer ${
                                    isPicked
                                      ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
                                      : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-700"
                                  }`}
                                >
                                  <div>{min}p</div>
                                  <div className="text-[10px] font-normal opacity-80">
                                    {Number((min / 60).toFixed(2))}h
                                  </div>
                                </button>
                              );
                            })}
                        </div>
                      </div>
                    </div>

                    {pickedMakeupClass && (
                      <div
                        className={`p-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                          rangeCapacity.isFull
                            ? "bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900/60 text-rose-800 dark:text-rose-200"
                            : "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-200"
                        }`}
                      >
                        <div>
                          <span className="font-semibold block">
                            Sĩ số ({makeupStartTime} - {makeupEndTime}):
                          </span>
                          <span className="text-[11px] opacity-90">
                            {rangeCapacity.overlapCount > 0
                              ? `Hiện có ${rangeCapacity.overlapCount} học sinh trùng giờ.`
                              : "Phòng còn trống nhiều chỗ."}
                          </span>
                        </div>
                        <span
                          className={`px-2 py-1 rounded-lg font-semibold text-[11px] shrink-0 ${
                            rangeCapacity.isFull
                              ? "bg-rose-200 dark:bg-rose-900 text-rose-900 dark:text-rose-100"
                              : "bg-emerald-200 dark:bg-emerald-900 text-emerald-900 dark:text-emerald-100"
                          }`}
                        >
                          {rangeCapacity.isFull
                            ? `Hết (${rangeCapacity.overlapCount}/${rangeCapacity.maxCap})`
                            : `Còn ${rangeCapacity.remaining} chỗ`}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {(() => {
                  if (
                    !makeupStartTime ||
                    !makeupEndTime ||
                    !pickedMakeupClass ||
                    !pickedMakeupClass.shifts ||
                    pickedMakeupClass.shifts.length === 0
                  ) {
                    return null;
                  }

                  const detection = detectShiftTeachers(
                    makeupStartTime,
                    makeupEndTime,
                    pickedMakeupClass.shifts
                  );

                  if (detection.hasMultipleTeachers) {
                    return (
                      <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2 ui-fade-in">
                        <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                        <div>
                          <strong className="block font-semibold">Lưu ý đổi ca giáo viên:</strong>
                          <p className="mt-0.5 leading-relaxed">{detection.alertMessage}</p>
                        </div>
                      </div>
                    );
                  }
                  if (detection.singleTeacherName) {
                    return (
                      <div className="p-2.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/40 text-xs text-indigo-900 dark:text-indigo-200 flex items-center gap-1.5">
                        <GraduationCap className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                        <span>
                          Giáo viên đứng lớp: <strong>{detection.singleTeacherName}</strong> (
                          {makeupStartTime} - {makeupEndTime})
                        </span>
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
                    className="w-full min-h-[44px] px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                </div>
              </div>

              {/* Sticky Footer */}
              <div className="px-5 py-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2 bg-slate-50/70 dark:bg-slate-950/40 shrink-0">
                <button
                  type="button"
                  onClick={onCloseSchedulingModal}
                  className="min-h-[44px] px-4 py-2 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 cursor-pointer transition"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isMakeupSubmitDisabled}
                  className="min-h-[44px] px-4 py-2 text-xs font-semibold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition"
                >
                  {isSubmittingMakeup
                    ? "Đang xếp lịch..."
                    : rangeCapacity.isFull
                      ? "Khung Giờ Đã Hết Chỗ"
                      : "Xác Nhận Lịch Học Bù"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Góp ý cho Trung Tâm từ Phụ Huynh */}
      {isFeedbackModalOpen && (
        <div
          onClick={onCloseFeedbackModal}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs ui-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl ui-scale-in"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <MessageSquareHeart className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                <span>Ý Kiến Đóng Góp Cho Trung Tâm</span>
              </h3>
              <button
                type="button"
                onClick={onCloseFeedbackModal}
                aria-label="Đóng"
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ý kiến của quý phụ huynh giúp trung tâm nâng cao chất lượng giảng dạy và phục vụ.
            </p>

            <form onSubmit={onSubmitFeedback} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Chủ đề góp ý
                </label>
                <select
                  value={feedbackCategory}
                  onChange={(e) =>
                    onFeedbackCategoryChange(
                      e.target.value as "teaching" | "facility" | "tuition" | "schedule" | "other"
                    )
                  }
                  className="w-full min-h-[44px] px-3 py-2 text-xs font-semibold rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="teaching">Chất lượng giảng dạy &amp; Giáo viên</option>
                  <option value="facility">Cơ sở vật chất &amp; Phòng học</option>
                  <option value="schedule">Lịch học, điểm danh &amp; Học bù</option>
                  <option value="tuition">Học phí &amp; Chính sách ưu đãi</option>
                  <option value="other">Ý kiến đóng góp khác</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Mức độ hài lòng
                </label>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      type="button"
                      key={star}
                      onClick={() => onFeedbackRatingChange(star)}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl transition hover:scale-105 cursor-pointer"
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
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-400 ml-1">
                    {feedbackRating}/5
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Họ tên phụ huynh (Tùy chọn)
                </label>
                <input
                  type="text"
                  placeholder="Để trống nếu muốn ẩn danh"
                  value={parentNameInput}
                  onChange={(e) => onParentNameInputChange(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nội dung đóng góp <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={4}
                  required
                  placeholder="Chia sẻ cụ thể để trung tâm hỗ trợ tốt nhất..."
                  value={feedbackContent}
                  onChange={(e) => onFeedbackContentChange(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={onCloseFeedbackModal}
                  className="min-h-[44px] px-4 py-2 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 cursor-pointer transition"
                >
                  Đóng
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingFeedback || !feedbackContent.trim()}
                  className="min-h-[44px] px-4 py-2 text-xs font-semibold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm flex items-center gap-1.5 disabled:opacity-50 cursor-pointer transition"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isSubmittingFeedback ? "Đang gửi..." : "Gửi Ý Kiến"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Shared Zalo Connection Modal */}
      {activeStudent && (
        <ZaloConnectModal
          key={`parent-zalo-${isZaloModalOpen ? "open" : "closed"}-${activeStudent.id}`}
          isOpen={isZaloModalOpen}
          onClose={onCloseZaloModal}
          title="Kết Nối Zalo Nhận Thông Báo"
          subtitle={`Học viên: ${activeStudent.name}`}
          botName={zaloBotInfo.is_configured ? zaloBotInfo.name : undefined}
          chatId={studentZaloChatIdInput}
          onChatIdChange={onStudentZaloChatIdInputChange}
          hasExistingConnection={Boolean(activeStudent.zalo_chat_id)}
          isSaving={isSubmittingZalo}
          onSave={() => onSaveStudentZalo(studentZaloChatIdInput.trim())}
          onDisconnect={() => onSaveStudentZalo(null)}
        />
      )}

      {/* Electronic Receipt Modal */}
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
