"use client";

import React, { useMemo } from "react";
import { TeacherDaySchedule } from "@/lib/types";
import { getDayNameVi } from "@/lib/tuition";
import { isTimeOverlap } from "@/lib/shiftDetection";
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
  MapPin,
} from "lucide-react";

interface TeacherAttendanceTabProps {
  selectedAttendanceDate: string;
  todayDateStr: string;
  weeklySchedule: TeacherDaySchedule[];
  makeups: TeacherMakeupItem[];
  attendanceRecords: Record<string, AttendanceRecordState>;
  savedRecordKeys: Set<string>;
  dirtyRecordKeys: Set<string>;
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

function parseMakeupTimeBounds(mk: TeacherMakeupItem): { start: string; end: string } | null {
  if (mk.makeup_start_time && mk.makeup_end_time) {
    return { start: mk.makeup_start_time.trim(), end: mk.makeup_end_time.trim() };
  }
  if (mk.makeup_time && mk.makeup_time.includes("-")) {
    const [s, e] = mk.makeup_time.split("-").map((x) => x.trim());
    if (s && e) return { start: s, end: e };
  }
  if (mk.makeup_start_time) {
    return { start: mk.makeup_start_time.trim(), end: "23:59" };
  }
  return null;
}

export const TeacherAttendanceTab: React.FC<TeacherAttendanceTabProps> = ({
  selectedAttendanceDate,
  todayDateStr,
  weeklySchedule,
  makeups,
  attendanceRecords,
  savedRecordKeys,
  dirtyRecordKeys,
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
  const dateToUse = selectedAttendanceDate || todayDateStr;
  const dayNameForAttendance = dateToUse ? getDayNameVi(dateToUse) : "";
  const shiftsForDate = useMemo(() => {
    const daySch = weeklySchedule.find((d) => d.day === dayNameForAttendance);
    return daySch ? daySch.shifts : [];
  }, [weeklySchedule, dayNameForAttendance]);

  const makeupsForDate = useMemo(
    () => makeups.filter((m) => m.makeup_date === dateToUse && m.status !== "cancelled"),
    [makeups, dateToUse]
  );

  // Deduplicate makeups across shifts and preserve unmatched makeups in dedicated cards (even when off-day)
  const { shiftBuckets, standaloneMakeupGroups } = useMemo(() => {
    const claimedMakeupIds = new Set<string>();

    const buckets = shiftsForDate.map((shift) => {
      const regularIds = new Set(shift.students.map((st) => st.id));
      const matchedMakeups: TeacherMakeupItem[] = [];

      for (const m of makeupsForDate) {
        if (claimedMakeupIds.has(m.id)) continue;
        const bounds = parseMakeupTimeBounds(m);
        const classMatches = Boolean(m.class_id && shift.class_id && m.class_id === shift.class_id);
        const timeMatches = bounds
          ? isTimeOverlap(bounds.start, bounds.end, shift.start_time, shift.end_time)
          : false;

        const belongsHere = classMatches ? !bounds || timeMatches : !m.class_id && timeMatches;
        if (belongsHere) {
          claimedMakeupIds.add(m.id);
          if (!regularIds.has(m.student_id)) {
            matchedMakeups.push(m);
          }
        }
      }

      const shiftStudents: AttendanceShiftStudentInput[] = [
        ...shift.students.map((st) => ({ ...st, is_makeup: false })),
        ...matchedMakeups.map((m) => ({
          id: m.student_id,
          name: m.student_name,
          phone: m.student_phone,
          level_name: m.level_name,
          time_label: m.makeup_time || "Học bù",
          start_time: parseMakeupTimeBounds(m)?.start || shift.start_time,
          is_makeup: true,
          makeup_id: m.id,
        })),
      ];

      return { shift, shiftStudents };
    });

    const unmatched = makeupsForDate.filter((m) => !claimedMakeupIds.has(m.id));
    const groupedMap = new Map<
      string,
      {
        startTime: string;
        timeLabel: string;
        classId?: string;
        students: AttendanceShiftStudentInput[];
      }
    >();

    for (const m of unmatched) {
      const bounds = parseMakeupTimeBounds(m);
      const startTime = bounds?.start || "18:00";
      const timeLabel = m.makeup_time || (bounds ? `${bounds.start} - ${bounds.end}` : "Học bù");
      const groupKey = `${startTime}_${m.class_id || "none"}`;
      const existing = groupedMap.get(groupKey);
      const entry: AttendanceShiftStudentInput = {
        id: m.student_id,
        name: m.student_name,
        phone: m.student_phone,
        level_name: m.level_name,
        time_label: timeLabel,
        start_time: startTime,
        is_makeup: true,
        makeup_id: m.id,
      };
      if (existing) {
        if (!existing.students.some((s) => s.id === entry.id)) {
          existing.students.push(entry);
        }
      } else {
        groupedMap.set(groupKey, {
          startTime,
          timeLabel,
          classId: m.class_id,
          students: [entry],
        });
      }
    }

    return {
      shiftBuckets: buckets,
      standaloneMakeupGroups: Array.from(groupedMap.entries()).map(([key, val]) => ({
        id: `makeup-shift-${key}`,
        ...val,
      })),
    };
  }, [shiftsForDate, makeupsForDate]);

  const isToday = Boolean(todayDateStr && dateToUse === todayDateStr);
  const [sy = "", sm = "", sd = ""] = dateToUse ? dateToUse.split("-") : [];

  const renderStudentAttendanceRow = (
    st: AttendanceShiftStudentInput,
    shiftStartTime: string,
    subjectName?: string
  ) => {
    const effectiveStartTime = st.start_time || shiftStartTime;
    const recordKey = `${st.id}_${effectiveStartTime}`;
    const currentRecord = attendanceRecords[recordKey] || {
      status: "attended",
      teacher_notes: "",
      homework: "",
      rating: 5,
    };
    const isSaved = savedRecordKeys.has(recordKey);
    const isDirty = dirtyRecordKeys.has(recordKey);
    const isAbsent = currentRecord.status !== "attended";

    return (
      <div
        key={`${st.id}-${st.is_makeup ? "mk" : "reg"}`}
        className="p-3.5 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700/70 space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 font-bold flex items-center justify-center text-xs shrink-0">
              {st.name.slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <strong className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                  {st.name}
                </strong>
                {st.student_code && (
                  <code className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 border border-slate-200 dark:border-slate-700">
                    {st.student_code}
                  </code>
                )}
                {st.is_makeup && (
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-500 text-white">
                    HỌC BÙ
                  </span>
                )}
                {isDirty ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60">
                    Chưa lưu thay đổi
                  </span>
                ) : isSaved ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
                    <Check className="w-3 h-3" />
                    <span>
                      Đã lưu:{" "}
                      {currentRecord.status === "attended"
                        ? "Có mặt"
                        : currentRecord.status === "absent_excused"
                          ? "Vắng có phép"
                          : "Không phép"}
                    </span>
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                    Chưa điểm danh
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5 flex-wrap">
                <Clock className="w-3 h-3 text-slate-400" />
                <span>{st.time_label}</span>
                {st.level_name && <span>• Trình độ: {st.level_name}</span>}
              </p>
            </div>
          </div>

          {!isAbsent && (
            <div className="flex items-center gap-0.5">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mr-1 hidden sm:inline">
                Đánh giá:
              </span>
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => onUpdateRecord(recordKey, "rating", star)}
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg transition hover:scale-110 cursor-pointer"
                  aria-label={`Đánh giá ${star} sao`}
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
          )}
        </div>

        <div className="grid grid-cols-3 gap-1.5 pt-1">
          <button
            type="button"
            onClick={() => onUpdateRecord(recordKey, "status", "attended")}
            className={`min-h-[44px] py-1.5 px-2 rounded-xl text-xs font-semibold transition flex items-center justify-center gap-1 border cursor-pointer ${
              currentRecord.status === "attended"
                ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>Có mặt</span>
          </button>

          <button
            type="button"
            onClick={() => onUpdateRecord(recordKey, "status", "absent_excused")}
            className={`min-h-[44px] py-1.5 px-2 rounded-xl text-xs font-semibold transition flex items-center justify-center gap-1 border cursor-pointer ${
              currentRecord.status === "absent_excused"
                ? "bg-amber-500 text-white border-amber-500 shadow-xs"
                : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-amber-50 dark:hover:bg-amber-950/40"
            }`}
          >
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span>Có phép</span>
          </button>

          <button
            type="button"
            onClick={() => onUpdateRecord(recordKey, "status", "absent_unexcused")}
            className={`min-h-[44px] py-1.5 px-2 rounded-xl text-xs font-semibold transition flex items-center justify-center gap-1 border cursor-pointer ${
              currentRecord.status === "absent_unexcused"
                ? "bg-rose-600 text-white border-rose-600 shadow-xs"
                : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-950/40"
            }`}
          >
            <X className="w-3.5 h-3.5 shrink-0" />
            <span>Không phép</span>
          </button>
        </div>

        <div className="flex items-center justify-between pt-1">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            {isAbsent ? "Ghi chú lý do vắng (tùy chọn)" : "Nhận xét & Dặn dò bài tập"}
          </span>
          {!isAbsent && (
            <button
              type="button"
              disabled={loadingAiKey === recordKey}
              onClick={() => onAiSuggest(recordKey, st.name, subjectName)}
              className="min-h-[38px] flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/70 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition cursor-pointer disabled:opacity-50"
              title="AI tự động gợi ý nhận xét sư phạm và bài tập về nhà"
            >
              <Sparkles
                className={`w-3.5 h-3.5 ${loadingAiKey === recordKey ? "animate-spin" : ""}`}
              />
              <span>{loadingAiKey === recordKey ? "AI đang viết..." : "AI Gợi ý"}</span>
            </button>
          )}
        </div>

        <div className={`grid grid-cols-1 ${isAbsent ? "" : "sm:grid-cols-2"} gap-2`}>
          <input
            type="text"
            value={currentRecord.teacher_notes}
            onChange={(e) => onUpdateRecord(recordKey, "teacher_notes", e.target.value)}
            placeholder={isAbsent ? "Ghi chú vắng học (tùy chọn)..." : "Nhận xét buổi học..."}
            className="w-full min-h-[44px] px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 focus:ring-2 focus:ring-indigo-500 outline-none"
          />
          {!isAbsent && (
            <input
              type="text"
              value={currentRecord.homework}
              onChange={(e) => onUpdateRecord(recordKey, "homework", e.target.value)}
              placeholder="Bài tập về nhà..."
              className="w-full min-h-[44px] px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 focus:ring-2 focus:ring-indigo-500 outline-none"
            />
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4 ui-fade-in">
      {/* Date Navigation Bar */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {dayNameForAttendance}, ngày {sd}/{sm}/{sy}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {shiftsForDate.length} ca chính khóa
                {standaloneMakeupGroups.length > 0
                  ? ` • ${standaloneMakeupGroups.length} ca học bù`
                  : ""}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onShiftDate(-1)}
              aria-label="Lùi 1 ngày"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <input
              type="date"
              value={dateToUse}
              onChange={(e) => {
                if (e.target.value) onSelectDate(e.target.value);
              }}
              className="min-h-[44px] px-2.5 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 outline-none focus:ring-2 focus:ring-indigo-500 dark:[color-scheme:dark]"
            />

            <button
              type="button"
              onClick={() => onShiftDate(1)}
              aria-label="Tiến 1 ngày"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            {!isToday && todayDateStr && (
              <button
                type="button"
                onClick={() => onSelectDate(todayDateStr)}
                className="min-h-[44px] px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 text-xs font-semibold hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition cursor-pointer"
              >
                Hôm nay
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Shifts & Standalone Makeup Cards */}
      {shiftBuckets.length === 0 && standaloneMakeupGroups.length === 0 ? (
        <div className="py-12 text-center text-slate-400 dark:text-slate-500 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
          <CalendarDays className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
          <p className="text-xs font-medium">
            Hôm nay ({dayNameForAttendance}) giáo viên không có ca dạy hoặc lịch học bù nào.
          </p>
          <button
            type="button"
            onClick={onGoToScheduleTab}
            className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
          >
            Xem lịch dạy các ngày khác trong tuần
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {shiftBuckets.map(({ shift, shiftStudents }) => {
            const isSavedThisShift = savedSuccessShiftId === shift.id;
            return (
              <div
                key={shift.id}
                className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4"
              >
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 gap-2 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-indigo-600 text-white flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {shift.start_time} - {shift.end_time}
                    </span>
                    <strong className="text-sm font-bold text-slate-900 dark:text-white">
                      {shift.class_name}
                    </strong>
                    {shift.room && (
                      <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 font-medium">
                        <MapPin className="w-3.5 h-3.5 text-slate-400" />
                        <span>{shift.room}</span>
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Sĩ số: {shiftStudents.length} học viên
                  </span>
                </div>

                {shiftStudents.length === 0 ? (
                  <p className="text-xs text-slate-400 dark:text-slate-500 italic py-2">
                    Chưa có học sinh nào trong ca học này.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {shiftStudents.map((st) =>
                      renderStudentAttendanceRow(st, shift.start_time, shift.subject_name)
                    )}
                  </div>
                )}

                {shiftStudents.length > 0 && (
                  <div className="pt-2 flex items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 flex-wrap">
                    <div>
                      {isSavedThisShift && (
                        <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 ui-fade-in">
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
                      className="min-h-[44px] flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs disabled:opacity-50 transition cursor-pointer"
                    >
                      <Save className="w-4 h-4" />
                      <span>{isSavingAttendance ? "Đang lưu..." : "Lưu Điểm Danh & Nhận Xét"}</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}

          {standaloneMakeupGroups.map((group) => {
            const isSavedThisShift = savedSuccessShiftId === group.id;
            return (
              <div
                key={group.id}
                className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-amber-300/80 dark:border-amber-800/70 shadow-xs space-y-4"
              >
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 gap-2 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-500 text-white flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {group.timeLabel}
                    </span>
                    <strong className="text-sm font-bold text-slate-900 dark:text-white">
                      Ca học bù trong ngày
                    </strong>
                  </div>
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {group.students.length} học viên bù
                  </span>
                </div>

                <div className="space-y-3">
                  {group.students.map((st) => renderStudentAttendanceRow(st, group.startTime))}
                </div>

                <div className="pt-2 flex items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 flex-wrap">
                  <div>
                    {isSavedThisShift && (
                      <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 ui-fade-in">
                        <Check className="w-4 h-4" /> Đã lưu điểm danh ca bù!
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={isSavingAttendance}
                    onClick={() =>
                      onSaveAttendance(group.id, group.startTime, group.classId, group.students)
                    }
                    className="min-h-[44px] flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs disabled:opacity-50 transition cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>{isSavingAttendance ? "Đang lưu..." : "Lưu Điểm Danh Ca Bù"}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
