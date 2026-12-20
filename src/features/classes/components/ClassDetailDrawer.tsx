"use client";

import React, { useMemo, useState } from "react";
import { ClassRoom, Student } from "@/lib/types";
import {
  ClassSummaryMetric,
  ShiftSlotMetric,
  getColorMeta,
} from "@/features/classes/components/classMetrics";
import {
  AlertTriangle,
  CalendarDays,
  Clock,
  Edit2,
  GraduationCap,
  MapPin,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";

interface ClassDetailDrawerProps {
  metric: ClassSummaryMetric | null;
  crowdedThreshold: number;
  onClose: () => void;
  onEdit: (cls: ClassRoom) => void;
  onDelete: (cls: ClassRoom) => void;
  onSelectStudent?: (student: Student) => void;
}

const ShiftProgressRow: React.FC<{
  slot: ShiftSlotMetric;
  titleLeft: React.ReactNode;
  subtitle?: string;
}> = ({ slot, titleLeft, subtitle }) => {
  return (
    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
          {titleLeft}
          {subtitle && (
            <span className="text-[11px] text-slate-500 dark:text-slate-400">({subtitle})</span>
          )}
          {slot.isMissingTeacher && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800">
              <AlertTriangle className="w-3 h-3" /> Cần gán lại GV
            </span>
          )}
        </div>

        <span
          className={`text-[11px] font-bold px-2 py-0.5 rounded-lg border shrink-0 tabular-nums ${
            slot.isFull
              ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-900"
              : slot.isCrowded
                ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900"
                : slot.studentCount > 0
                  ? "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-900"
                  : "bg-white text-slate-500 border-slate-200 dark:bg-slate-900 dark:text-slate-400 dark:border-slate-700"
          }`}
        >
          {slot.studentCount}/{slot.maxStudents} HS
        </span>
      </div>

      <div className="flex items-center gap-2">
        <div className="flex-1 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
          <div
            style={{ width: `${slot.percent}%` }}
            className={`h-full rounded-full transition-all duration-300 ${
              slot.isFull
                ? "bg-rose-500"
                : slot.isCrowded
                  ? "bg-amber-500"
                  : slot.percent > 0
                    ? "bg-indigo-600"
                    : "bg-transparent"
            }`}
          />
        </div>
        <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 font-mono w-8 text-right tabular-nums">
          {slot.percent}%
        </span>
      </div>
    </div>
  );
};

/** Ngăn kéo xem chi tiết ca dạy và học viên theo lớp. */
export const ClassDetailDrawer: React.FC<ClassDetailDrawerProps> = ({
  metric,
  crowdedThreshold,
  onClose,
  onEdit,
  onDelete,
  onSelectStudent,
}) => {
  const [activeTab, setActiveTab] = useState<"shifts" | "students">("shifts");
  const [shiftViewMode, setShiftViewMode] = useState<"by_day" | "by_teacher">("by_day");
  const [studentQuery, setStudentQuery] = useState("");

  const filteredStudents = useMemo(() => {
    if (!metric) return [];
    const q = studentQuery.trim().toLowerCase();
    if (!q) return metric.enrolledStudents;
    return metric.enrolledStudents.filter(
      (st) =>
        st.name.toLowerCase().includes(q) ||
        (st.phone && st.phone.toLowerCase().includes(q)) ||
        (st.student_code && st.student_code.toLowerCase().includes(q))
    );
  }, [metric, studentQuery]);

  if (!metric) return null;

  const { cls } = metric;
  const colorMeta = getColorMeta(cls.color);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex justify-end font-sans"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col ui-fade-in">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={`w-11 h-11 rounded-xl text-white font-black text-sm flex items-center justify-center shrink-0 ${colorMeta.bg}`}
            >
              {cls.code || "L"}
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                  {cls.name}
                </h3>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                    cls.status === "closed"
                      ? "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700"
                      : "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800"
                  }`}
                >
                  {cls.status === "closed" ? "Đã đóng" : "Đang mở"}
                </span>
              </div>
              <div className="flex items-center gap-2 flex-wrap text-xs text-slate-500 dark:text-slate-400">
                {cls.subject_name && (
                  <span className="px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                    {cls.subject_name}
                  </span>
                )}
                {cls.room && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium">
                    <MapPin className="w-3 h-3" /> {cls.room}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onEdit(cls)}
              className="px-2.5 py-1.5 text-xs font-bold rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300 dark:hover:bg-indigo-900/70 transition flex items-center gap-1 cursor-pointer"
            >
              <Edit2 className="w-3.5 h-3.5" />
              <span>Sửa</span>
            </button>
            <button
              type="button"
              onClick={() => onDelete(cls)}
              aria-label="Xóa lớp học"
              className="p-2 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Summary Strip & Opening Hours */}
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 space-y-3 bg-white dark:bg-slate-900 shrink-0">
          <div className="grid grid-cols-3 gap-2.5">
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-800">
              <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                Học viên lớp
              </div>
              <div className="text-base font-bold text-slate-900 dark:text-white tabular-nums">
                {metric.studentCount}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-800">
              <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                Tối đa / ca
              </div>
              <div className="text-base font-bold text-slate-900 dark:text-white tabular-nums">
                {metric.maxStudents} HS
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-800">
              <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                Tải ca cao nhất
              </div>
              <div
                className={`text-base font-bold tabular-nums ${
                  metric.hasFullShift
                    ? "text-rose-600 dark:text-rose-400"
                    : metric.hasCrowdedShift
                      ? "text-amber-600 dark:text-amber-400"
                      : "text-indigo-600 dark:text-indigo-400"
                }`}
              >
                {metric.peakCount}/{metric.maxStudents} ({metric.peakPercent}%)
              </div>
            </div>
          </div>

          {metric.compactSchedule.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap text-xs">
              <Clock className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
              <span className="font-semibold text-slate-600 dark:text-slate-400">Mở cửa:</span>
              {metric.compactSchedule.map((txt, idx) => (
                <span
                  key={idx}
                  className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-900/50"
                >
                  {txt}
                </span>
              ))}
            </div>
          )}

          {/* Drawer Tabs */}
          <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setActiveTab("shifts")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                  activeTab === "shifts"
                    ? "bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs"
                    : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5" />
                <span>Ca dạy ({metric.shiftCount})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("students")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                  activeTab === "students"
                    ? "bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs"
                    : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Học viên ({metric.enrolledStudents.length})</span>
              </button>
            </div>

            {activeTab === "shifts" && metric.shiftCount > 0 && (
              <div className="flex items-center p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setShiftViewMode("by_day")}
                  className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                    shiftViewMode === "by_day"
                      ? "bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs"
                      : "text-slate-600 dark:text-slate-300"
                  }`}
                >
                  Theo thứ
                </button>
                <button
                  type="button"
                  onClick={() => setShiftViewMode("by_teacher")}
                  className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                    shiftViewMode === "by_teacher"
                      ? "bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-2xs"
                      : "text-slate-600 dark:text-slate-300"
                  }`}
                >
                  Theo GV
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-3">
          {activeTab === "shifts" ? (
            metric.shiftCount === 0 ? (
              <div className="text-center py-12 text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
                Lớp chưa phân công giáo viên đứng ca. Bấm &quot;Sửa&quot; để thêm ca dạy.
              </div>
            ) : shiftViewMode === "by_day" ? (
              metric.shiftsByDay.map((dayGroup) => (
                <div
                  key={dayGroup.dayName}
                  className="p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs pb-1 border-b border-slate-100 dark:border-slate-800">
                    <span className="font-bold text-indigo-700 dark:text-indigo-400 flex items-center gap-1.5">
                      <CalendarDays className="w-3.5 h-3.5" />
                      {dayGroup.dayName} ({dayGroup.shifts.length} ca)
                    </span>
                    <span className="text-[11px] text-slate-400">
                      Cảnh báo lớp đông ≥ {crowdedThreshold}%
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {dayGroup.shifts.map((slot) => (
                      <ShiftProgressRow
                        key={slot.key}
                        slot={slot}
                        subtitle={slot.role}
                        titleLeft={
                          <>
                            <span className="font-mono text-[11px] font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                              {slot.startTime} - {slot.endTime}
                            </span>
                            <span className="font-bold text-xs text-slate-900 dark:text-white truncate">
                              {slot.teacherName}
                            </span>
                          </>
                        }
                      />
                    ))}
                  </div>
                </div>
              ))
            ) : (
              metric.shiftsByTeacher.map((group) => (
                <div
                  key={group.key}
                  className="p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs pb-1.5 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 flex items-center justify-center font-bold text-xs shrink-0">
                        {group.teacherName.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-xs text-slate-900 dark:text-white truncate">
                          {group.teacherName}
                        </div>
                        {group.teacherSpecialty && (
                          <div className="text-[10px] text-slate-500 dark:text-slate-400">
                            {group.teacherSpecialty}
                          </div>
                        )}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 shrink-0">
                      {group.shifts.length} ca dạy
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {group.shifts.map((slot) => (
                      <ShiftProgressRow
                        key={slot.key}
                        slot={slot}
                        subtitle={slot.role}
                        titleLeft={
                          <>
                            <span className="font-bold text-[11px] text-indigo-700 dark:text-indigo-400">
                              {slot.dayLabel}
                            </span>
                            <span className="font-mono text-[11px] font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                              {slot.startTime} - {slot.endTime}
                            </span>
                          </>
                        }
                      />
                    ))}
                  </div>
                </div>
              ))
            )
          ) : (
            <div className="space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                <input
                  type="text"
                  value={studentQuery}
                  onChange={(e) => setStudentQuery(e.target.value)}
                  placeholder="Tìm tên, mã HS hoặc SĐT trong lớp..."
                  className="w-full pl-9 pr-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:ring-2 focus:ring-indigo-500 outline-none"
                />
              </div>

              {filteredStudents.length === 0 ? (
                <div className="text-center py-10 text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
                  Không có học viên nào khớp bộ lọc trong lớp này.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900">
                  {filteredStudents.map((st) => (
                    <div
                      key={st.id}
                      onClick={() => {
                        if (onSelectStudent) onSelectStudent(st);
                      }}
                      className={`px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs ${
                        onSelectStudent
                          ? "cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60 transition"
                          : ""
                      }`}
                      title={onSelectStudent ? `Mở hồ sơ ${st.name}` : undefined}
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 dark:text-white truncate flex items-center gap-1.5 flex-wrap">
                          <span className="truncate">{st.name}</span>
                          {st.student_code && (
                            <span className="font-mono text-[10px] font-semibold text-indigo-600 dark:text-indigo-400">
                              ({st.student_code})
                            </span>
                          )}
                          {st.class_id !== cls.id && (
                            <span className="px-1.5 py-0.5 rounded text-[9.5px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800">
                              Học ghép theo buổi
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {st.phone || "Chưa có SĐT"}
                          {(st.study_time_detail || st.registered_days) &&
                            ` • ${st.study_time_detail || st.registered_days}`}
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 border ${
                          st.status === "reserved"
                            ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800"
                            : "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800"
                        }`}
                      >
                        {st.status === "reserved" ? "Bảo lưu" : "Đang học"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
