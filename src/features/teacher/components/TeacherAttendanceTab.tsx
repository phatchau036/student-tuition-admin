"use client";

import React from "react";
import { TeacherDaySchedule } from "@/lib/types";
import { getDayNameVi, getTodayDateStr } from "@/lib/tuition";
import {
  TeacherMakeupItem,
  AttendanceRecordState,
  AttendanceShiftStudentInput,
} from "./teacherTypes";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  Clock,
  Check,
  Star,
  X,
  Sparkles,
  Save,
} from "lucide-react";

interface TeacherAttendanceTabProps {
  selectedAttendanceDate: string;
  todayDateStr: string;
  weeklySchedule: TeacherDaySchedule[];
  makeups: TeacherMakeupItem[];
  attendanceRecords: Record<string, AttendanceRecordState>;
  loadingAiKey: string | null;
  isSavingAttendance: boolean;
  savedSuccessShiftId: string | null;
  onShiftDate: (offsetDays: number) => void;
  onSelectDate: (date: string) => void;
  onGoToScheduleTab: () => void;
  onUpdateRecord: (key: string, field: string, value: string | number) => void;
  onAiSuggest: (recordKey: string, studentName: string, subjectName?: string) => void;
  onSaveAttendance: (
    shiftId: string,
    shiftStartTime: string,
    shiftClassId: string | undefined,
    shiftStudents: AttendanceShiftStudentInput[]
  ) => void;
}

export const TeacherAttendanceTab: React.FC<TeacherAttendanceTabProps> = ({
  selectedAttendanceDate,
  todayDateStr,
  weeklySchedule,
  makeups,
  attendanceRecords,
  loadingAiKey,
  isSavingAttendance,
  savedSuccessShiftId,
  onShiftDate,
  onSelectDate,
  onGoToScheduleTab,
  onUpdateRecord,
  onAiSuggest,
  onSaveAttendance,
}) => {
  const dateToUse = selectedAttendanceDate || todayDateStr || getTodayDateStr();
  const dayNameForAttendance = getDayNameVi(dateToUse);
  const daySchForAttendance = weeklySchedule.find((d) => d.day === dayNameForAttendance);
  const shiftsForDate = daySchForAttendance ? daySchForAttendance.shifts : [];
  const makeupsForDate = makeups.filter(
    (m) => m.makeup_date === dateToUse && m.status !== "cancelled"
  );
  const isToday = Boolean(todayDateStr && dateToUse === todayDateStr);
  const [sy, sm, sd] = dateToUse.split("-");

  return (
    <div className="space-y-4">
      {/* Thanh điều hướng chọn ngày điểm danh */}
      <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400 flex items-center justify-center font-bold">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                {dayNameForAttendance}, ngày {sd}/{sm}/{sy}
              </h3>
              <p className="text-[11px] text-slate-400">
                {shiftsForDate.length} ca dạy • Điểm danh học viên & ghi nhận xét bài học
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onShiftDate(-1)}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition"
              title="Lùi 1 ngày"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <input
              type="date"
              value={dateToUse}
              onChange={(e) => {
                if (e.target.value) onSelectDate(e.target.value);
              }}
              className="px-2.5 py-1.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 outline-none"
            />

            <button
              type="button"
              onClick={() => onShiftDate(1)}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition"
              title="Tiến 1 ngày"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            {!isToday && todayDateStr && (
              <button
                type="button"
                onClick={() => onSelectDate(todayDateStr)}
                className="px-2.5 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 text-xs font-bold hover:bg-emerald-100 transition cursor-pointer"
              >
                Hôm nay
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Danh sách ca dạy trong ngày */}
      {shiftsForDate.length === 0 ? (
        <div className="py-12 text-center text-slate-400 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 space-y-2">
          <CalendarDays className="w-8 h-8 mx-auto text-slate-300" />
          <p className="text-xs font-medium">
            Hôm nay ({dayNameForAttendance}) giáo viên không có ca dạy nào.
          </p>
          <button
            type="button"
            onClick={onGoToScheduleTab}
            className="text-xs font-bold text-blue-600 hover:underline"
          >
            Xem lịch dạy các ngày khác trong tuần →
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {shiftsForDate.map((shift) => {
            const shiftStudents: AttendanceShiftStudentInput[] = [
              ...shift.students.map((st) => ({ ...st, is_makeup: false })),
              ...makeupsForDate
                .filter((m) => !shift.students.some((st) => st.id === m.student_id))
                .map((m) => ({
                  id: m.student_id,
                  name: m.student_name,
                  phone: m.student_phone,
                  student_code: undefined,
                  level_name: m.level_name,
                  time_label: m.makeup_time || "Học bù",
                  is_makeup: true,
                })),
            ];

            const isSavedThisShift = savedSuccessShiftId === shift.id;

            return (
              <div
                key={shift.id}
                className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs space-y-4"
              >
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 gap-2 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2.5 py-1 rounded-xl text-xs font-black bg-blue-600 text-white flex items-center gap-1 shadow-xs">
                      <Clock className="w-3.5 h-3.5" />
                      {shift.start_time} - {shift.end_time}
                    </span>
                    <strong className="text-sm font-extrabold text-slate-900 dark:text-white">
                      {shift.class_name}
                    </strong>
                    {shift.room && (
                      <span className="text-xs text-slate-500 font-medium">📍 {shift.room}</span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-500">
                      Sĩ số: {shiftStudents.length} học viên
                    </span>
                  </div>
                </div>

                {shiftStudents.length === 0 ? (
                  <p className="text-xs text-slate-400 italic py-2">
                    Chưa có học sinh nào trong ca học này.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {shiftStudents.map((st) => {
                      const recordKey = `${st.id}_${shift.start_time}`;
                      const currentRecord = attendanceRecords[recordKey] || {
                        status: "attended",
                        teacher_notes: "",
                        homework: "",
                        rating: 5,
                      };

                      return (
                        <div
                          key={st.id}
                          className="p-3.5 rounded-2xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700/70 space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-2 flex-wrap">
                              <div className="w-7 h-7 rounded-xl bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300 font-black flex items-center justify-center text-xs">
                                {st.name.slice(0, 1).toUpperCase()}
                              </div>
                              <div>
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <strong className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
                                    {st.name}
                                  </strong>
                                  {st.student_code && (
                                    <code className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 border border-slate-200 dark:border-slate-700">
                                      {st.student_code}
                                    </code>
                                  )}
                                  {st.is_makeup && (
                                    <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-amber-500 text-white">
                                      [HỌC BÙ]
                                    </span>
                                  )}
                                  {Boolean(attendanceRecords[recordKey]) ? (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300">
                                      <Check className="w-3 h-3" />
                                      <span>
                                        Đã điểm danh:{" "}
                                        {currentRecord.status === "attended"
                                          ? "Có mặt"
                                          : currentRecord.status === "absent_excused"
                                            ? "Vắng có phép"
                                            : "Không phép"}
                                      </span>
                                    </span>
                                  ) : (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-400">
                                      Chưa điểm danh
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-slate-400">
                                  ⏰ {st.time_label}{" "}
                                  {st.level_name && `• Trình độ: ${st.level_name}`}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-1">
                              <span className="text-[11px] text-slate-400 font-medium mr-1 hidden sm:inline">
                                Đánh giá:
                              </span>
                              {[1, 2, 3, 4, 5].map((star) => (
                                <button
                                  key={star}
                                  type="button"
                                  onClick={() => onUpdateRecord(recordKey, "rating", star)}
                                  className="p-0.5 transition hover:scale-110 cursor-pointer"
                                >
                                  <Star
                                    className={`w-4 h-4 ${
                                      star <= currentRecord.rating
                                        ? "text-amber-400 fill-amber-400"
                                        : "text-slate-300 dark:text-slate-600"
                                    }`}
                                  />
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-1.5 pt-1">
                            <button
                              type="button"
                              onClick={() => onUpdateRecord(recordKey, "status", "attended")}
                              className={`py-1.5 px-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 border cursor-pointer ${
                                currentRecord.status === "attended"
                                  ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                                  : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-emerald-50"
                              }`}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Có mặt</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => onUpdateRecord(recordKey, "status", "absent_excused")}
                              className={`py-1.5 px-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 border cursor-pointer ${
                                currentRecord.status === "absent_excused"
                                  ? "bg-amber-500 text-white border-amber-500 shadow-sm"
                                  : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-amber-50"
                              }`}
                            >
                              <Clock className="w-3.5 h-3.5" />
                              <span>Vắng có phép</span>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                onUpdateRecord(recordKey, "status", "absent_unexcused")
                              }
                              className={`py-1.5 px-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 border cursor-pointer ${
                                currentRecord.status === "absent_unexcused"
                                  ? "bg-rose-600 text-white border-rose-600 shadow-sm"
                                  : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-rose-50"
                              }`}
                            >
                              <X className="w-3.5 h-3.5" />
                              <span>Không phép</span>
                            </button>
                          </div>

                          <div className="flex items-center justify-between pt-1">
                            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                              Nhận xét & Dặn dò bài tập:
                            </span>
                            <button
                              type="button"
                              disabled={loadingAiKey === recordKey}
                              onClick={() => onAiSuggest(recordKey, st.name, shift.subject_name)}
                              className="flex items-center gap-1 px-2.5 py-0.5 text-[10.5px] font-bold rounded-lg bg-gradient-to-r from-purple-50 to-indigo-50 dark:from-purple-950/40 dark:to-indigo-950/40 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800/80 hover:from-purple-100 hover:to-indigo-100 transition shadow-2xs cursor-pointer active:scale-95 disabled:opacity-50"
                              title="Bấm để AI tự động soạn nhận xét sư phạm và dặn dò bài tập về nhà"
                            >
                              <Sparkles
                                className={`w-3 h-3 text-amber-500 ${loadingAiKey === recordKey ? "animate-spin" : ""}`}
                              />
                              <span>
                                {loadingAiKey === recordKey ? "AI đang viết..." : "✨ AI Gợi ý"}
                              </span>
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
                            <div>
                              <input
                                type="text"
                                value={currentRecord.teacher_notes}
                                onChange={(e) =>
                                  onUpdateRecord(recordKey, "teacher_notes", e.target.value)
                                }
                                placeholder="Nhận xét buổi học (VD: Em đánh tốt bài mới, tay trái chuẩn...)"
                                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 focus:ring-2 focus:ring-emerald-500 outline-none"
                              />
                            </div>

                            <div>
                              <input
                                type="text"
                                value={currentRecord.homework}
                                onChange={(e) =>
                                  onUpdateRecord(recordKey, "homework", e.target.value)
                                }
                                placeholder="Bài tập về nhà (VD: Ôn lại trang 14, luyện ngón 15 phút...)"
                                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 focus:ring-2 focus:ring-emerald-500 outline-none"
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {shiftStudents.length > 0 && (
                  <div className="pt-2 flex items-center justify-between border-t border-slate-100 dark:border-slate-800">
                    <div>
                      {isSavedThisShift && (
                        <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 animate-in fade-in">
                          <Check className="w-4 h-4" /> Đã lưu điểm danh ca này thành công!
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={isSavingAttendance}
                      onClick={() =>
                        onSaveAttendance(shift.id, shift.start_time, shift.class_id, shiftStudents)
                      }
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-600/20 disabled:opacity-50 transition cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{isSavingAttendance ? "Đang lưu..." : "Lưu Điểm Danh & Nhận Xét"}</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
