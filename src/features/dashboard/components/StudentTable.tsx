"use client";

import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { Student, SchedulePreset, MonthFormat, AppLanguage } from "@/lib/types";
import { formatVND, formatMonthDisplay, detectStudentPresetName } from "@/lib/tuition";
import type { Translations } from "@/lib/i18n";
import {
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  Users,
  Phone,
  Send,
  PauseCircle,
  UserX,
  Layers,
  GraduationCap,
  BookOpen,
  Package,
  Calendar,
  Hourglass,
  Clock,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  MoreHorizontal,
  MessageSquare,
  DollarSign,
  CalendarCheck,
  Edit2,
  Trash2,
} from "lucide-react";

interface StudentTableProps {
  t: Translations;
  language: AppLanguage;
  isLoading: boolean;
  filteredStudents: Student[];
  schedulePresets: SchedulePreset[];
  selectedMonth: string;
  monthFormat: MonthFormat;
  isRangeValid: boolean;
  periodDisplayLabel: string;
  periodShortLabel: string;
  sortField: "default" | "name" | "level" | "status" | "teacher" | "tuition";
  sortOrder: "asc" | "desc";
  onHeaderSort: (field: "name" | "level" | "status" | "teacher" | "tuition") => void;
  selectedStudentIds: string[];
  isAllFilteredSelected: boolean;
  onToggleSelectAll: () => void;
  onToggleSelectStudent: (studentId: string) => void;
  canViewTuition: boolean;
  hasPerm: (permKey: string) => boolean;
  onOpenStudentDetail: (student: Student) => void;
  onOpenMakeup: (studentId: string) => void;
  onOpenStatusChange: (student: Student) => void;
  onOpenQuickAudit: (student: Student) => void;
  onOpenZaloReminder: (student: Student) => void;
  onOpenMonthlyOverride: (student: Student) => void;
  onOpenEditStudent: (student: Student) => void;
  onRequestDeleteStudent: (student: Student) => void;
}

export const StudentTable: React.FC<StudentTableProps> = ({
  t,
  language,
  isLoading,
  filteredStudents,
  schedulePresets,
  selectedMonth,
  monthFormat,
  isRangeValid,
  periodDisplayLabel,
  periodShortLabel,
  sortField,
  sortOrder,
  onHeaderSort,
  selectedStudentIds,
  isAllFilteredSelected,
  onToggleSelectAll,
  onToggleSelectStudent,
  canViewTuition,
  hasPerm,
  onOpenStudentDetail,
  onOpenMakeup,
  onOpenStatusChange,
  onOpenQuickAudit,
  onOpenZaloReminder,
  onOpenMonthlyOverride,
  onOpenEditStudent,
  onRequestDeleteStudent,
}) => {
  const [openRowActionStudent, setOpenRowActionStudent] = useState<Student | null>(null);
  const [actionMenuPosition, setActionMenuPosition] = useState<{
    top: number;
    right: number;
    openUpward: boolean;
  } | null>(null);

  useEffect(() => {
    if (!openRowActionStudent) return;
    const handleCloseMenu = () => {
      setOpenRowActionStudent(null);
      setActionMenuPosition(null);
    };
    window.addEventListener("scroll", handleCloseMenu, true);
    window.addEventListener("resize", handleCloseMenu);
    return () => {
      window.removeEventListener("scroll", handleCloseMenu, true);
      window.removeEventListener("resize", handleCloseMenu);
    };
  }, [openRowActionStudent]);

  return (
    <>
      <div
        key="table_view"
        className="animate-in fade-in duration-200 ease-out bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm relative"
      >
        <div className="overflow-x-auto overflow-y-visible pb-6">
          <table className="w-full min-w-[1240px] text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200/80 dark:border-slate-800 text-[11px] font-black uppercase tracking-wider text-slate-400">
                {/* Select All Checkbox Column */}
                <th className="py-3 px-3 sm:px-4 w-12 text-center">
                  <input
                    type="checkbox"
                    checked={isAllFilteredSelected}
                    onChange={onToggleSelectAll}
                    className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                    title={
                      isAllFilteredSelected
                        ? "Bỏ chọn tất cả"
                        : "Chọn tất cả học sinh đang hiển thị"
                    }
                  />
                </th>
                <th className="py-3 px-3 min-w-[240px]">
                  <button
                    type="button"
                    onClick={() => onHeaderSort("name")}
                    className="inline-flex items-center gap-1.5 hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer font-black transition"
                    title="Sắp xếp theo Tên học sinh"
                  >
                    <span>{t.col_student}</span>
                    {sortField === "name" ? (
                      sortOrder === "asc" ? (
                        <ArrowUp className="w-3 h-3 text-indigo-600" />
                      ) : (
                        <ArrowDown className="w-3 h-3 text-indigo-600" />
                      )
                    ) : (
                      <ArrowUpDown className="w-2.5 h-2.5 opacity-40 hover:opacity-100" />
                    )}
                  </button>
                </th>

                <th className="py-3 px-3 min-w-[110px] whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => onHeaderSort("status")}
                    className="inline-flex items-center gap-1.5 hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer font-black transition"
                    title="Sắp xếp theo Trạng thái học sinh"
                  >
                    <span>{t.col_status}</span>
                    {sortField === "status" ? (
                      sortOrder === "asc" ? (
                        <ArrowUp className="w-3 h-3 text-indigo-600" />
                      ) : (
                        <ArrowDown className="w-3 h-3 text-indigo-600" />
                      )
                    ) : (
                      <ArrowUpDown className="w-2.5 h-2.5 opacity-40 hover:opacity-100" />
                    )}
                  </button>
                </th>

                {/* Class Column */}
                <th className="py-3 px-3 hidden lg:table-cell min-w-[180px]">
                  <button
                    type="button"
                    onClick={() => onHeaderSort("teacher")}
                    className="inline-flex items-center gap-1.5 hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer font-black transition"
                    title="Sắp xếp theo Lớp học & Giáo viên phụ trách"
                  >
                    <span>Lớp học</span>
                    {sortField === "teacher" ? (
                      sortOrder === "asc" ? (
                        <ArrowUp className="w-3 h-3 text-indigo-600" />
                      ) : (
                        <ArrowDown className="w-3 h-3 text-indigo-600" />
                      )
                    ) : (
                      <ArrowUpDown className="w-2.5 h-2.5 opacity-40 hover:opacity-100" />
                    )}
                  </button>
                </th>

                <th className="py-3 px-3 hidden xl:table-cell min-w-[120px] whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => onHeaderSort("level")}
                    className="inline-flex items-center gap-1.5 hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer font-black transition group"
                    title="Sắp xếp theo Thứ Tự Cài Đặt Level (Grade 1 trước Grade 7...)"
                  >
                    <span
                      className={
                        sortField === "level"
                          ? "text-indigo-600 dark:text-indigo-400 font-extrabold"
                          : ""
                      }
                    >
                      {t.col_level_surcharge}
                    </span>
                    {sortField === "level" ? (
                      sortOrder === "asc" ? (
                        <ArrowUp className="w-3 h-3 text-indigo-600" />
                      ) : (
                        <ArrowDown className="w-3 h-3 text-indigo-600" />
                      )
                    ) : (
                      <ArrowUpDown className="w-2.5 h-2.5 opacity-40 group-hover:opacity-100" />
                    )}
                  </button>
                </th>

                <th className="py-3 px-3 min-w-[190px] max-w-[260px]">{t.col_package_schedule}</th>
                <th className="py-3 px-3 text-center hidden xl:table-cell min-w-[100px] whitespace-nowrap">
                  {t.col_discount}
                </th>

                <th className="py-3 px-3 min-w-[175px]">
                  <button
                    type="button"
                    onClick={() => onHeaderSort("tuition")}
                    className="inline-flex items-center gap-1.5 hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer font-black transition"
                    title="Sắp xếp theo Mức học phí"
                  >
                    <span title={isRangeValid ? periodDisplayLabel : undefined}>
                      {t.col_tuition}{" "}
                      {isRangeValid
                        ? `KỲ ${periodShortLabel}`
                        : formatMonthDisplay(selectedMonth, monthFormat)}
                    </span>
                    {sortField === "tuition" ? (
                      sortOrder === "asc" ? (
                        <ArrowUp className="w-3 h-3 text-indigo-600" />
                      ) : (
                        <ArrowDown className="w-3 h-3 text-indigo-600" />
                      )
                    ) : (
                      <ArrowUpDown className="w-2.5 h-2.5 opacity-40 hover:opacity-100" />
                    )}
                  </button>
                </th>

                <th className="py-3 px-3 text-center hidden md:table-cell min-w-[145px] whitespace-nowrap">
                  {t.col_reconciliation}
                </th>
                <th className="py-3 px-3 text-center w-16 whitespace-nowrap">{t.col_actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-sm">
              {isLoading ? (
                <tr>
                  <td colSpan={10} className="text-center py-14 text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <div className="w-6 h-6 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                      <span className="font-semibold text-xs">{t.loading_students}</span>
                    </div>
                  </td>
                </tr>
              ) : filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={10} className="text-center py-14 text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2 max-w-sm mx-auto">
                      <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 mb-1">
                        <Users className="w-6 h-6" />
                      </div>
                      <span className="font-bold text-sm text-slate-700 dark:text-slate-300">
                        {t.no_students_found}
                      </span>
                      <p className="text-xs text-slate-400 leading-relaxed">{t.no_students_hint}</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredStudents.map((student) => {
                  const isCustom = Boolean(student.monthly_override);
                  const presetLabel = detectStudentPresetName(student, schedulePresets);
                  const initialChar = student.name
                    ? student.name.trim().charAt(0).toUpperCase()
                    : "H";
                  const isSelected = selectedStudentIds.includes(student.id);

                  return (
                    <tr
                      key={student.id}
                      onClick={(e) => {
                        if ((e.target as HTMLElement).closest("button, a, input")) return;
                        onOpenStudentDetail(student);
                      }}
                      className={`transition cursor-pointer group ${
                        isSelected
                          ? "bg-indigo-50/60 dark:bg-indigo-950/40"
                          : "hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                      }`}
                    >
                      {/* Checkbox Column */}
                      <td className="py-2 px-3 sm:px-4 text-center">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => onToggleSelectStudent(student.id)}
                          className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                        />
                      </td>

                      {/* Student Name, Avatar & Phone */}
                      <td className="py-2 px-2 sm:px-3 overflow-hidden">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-indigo-500 to-indigo-600 text-white font-black text-xs flex items-center justify-center shrink-0 shadow-xs">
                            {initialChar}
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5 flex-wrap">
                              <span
                                className="shrink-0 font-mono text-[10px] px-1.5 py-0.2 rounded font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700"
                                title="Mã học sinh đối soát SePay"
                              >
                                {student.student_code || `HS${student.id.slice(-4).toUpperCase()}`}
                              </span>
                              <button
                                type="button"
                                onClick={() => onOpenStudentDetail(student)}
                                className="font-bold text-slate-800 dark:text-slate-100 hover:text-indigo-600 dark:hover:text-indigo-400 transition whitespace-nowrap text-left"
                                title="Bấm để xem hồ sơ chi tiết học sinh"
                              >
                                {student.name}
                              </button>
                              {(() => {
                                const avail = Number(student.available_minutes ?? 0);
                                if (avail === 0) return null;
                                const isNegative = avail < 0;
                                const abs = Math.abs(avail);
                                const h = Math.floor(abs / 60);
                                const m = abs % 60;
                                const label =
                                  h > 0
                                    ? `${h}h${m > 0 ? String(m).padStart(2, "0") : ""}`
                                    : `${m}p`;
                                return (
                                  <button
                                    onClick={() => onOpenMakeup(student.id)}
                                    className={`px-1.5 py-0.5 rounded-full text-[9px] font-black transition shadow-2xs whitespace-nowrap ${
                                      isNegative
                                        ? "bg-rose-600 text-white animate-pulse hover:bg-rose-700"
                                        : avail >= 180
                                          ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200 dark:bg-emerald-950 dark:text-emerald-300"
                                          : "bg-amber-100 text-amber-800 hover:bg-amber-200 dark:bg-amber-950 dark:text-amber-300"
                                    }`}
                                    title={`Quỹ giờ học bù: ${label} (bấm để mở Quản lý Báo Nghỉ & Quỹ Giờ Bù)`}
                                  >
                                    ⏱️ {isNegative ? `Thiếu ${label}` : `Quỹ bù: ${label}`}
                                  </button>
                                );
                              })()}
                            </div>
                            <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                              {student.phone ? (
                                <span className="font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1 whitespace-nowrap">
                                  <Phone className="w-3 h-3 text-slate-400" />
                                  {student.phone}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60">
                                  ⚠️ Chưa có SĐT
                                </span>
                              )}
                              {student.start_date && (
                                <span
                                  className="hidden xl:flex text-[10px] font-medium text-slate-400 dark:text-slate-500 whitespace-nowrap items-center gap-0.5"
                                  title="Ngày bắt đầu nhập học"
                                >
                                  • Bắt đầu: {student.start_date}
                                </span>
                              )}
                              {student.zalo_link && (
                                <a
                                  href={student.zalo_link}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-1.5 py-0.2 text-[9px] font-bold rounded bg-blue-50 text-blue-600 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-400 transition whitespace-nowrap"
                                  title="Nhắn tin nhanh qua Zalo"
                                >
                                  <Send className="w-2.5 h-2.5" /> Zalo
                                </a>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {student.status === "reserved" ? (
                          <button
                            type="button"
                            onClick={() => onOpenStatusChange(student)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-amber-100 text-amber-800 hover:bg-amber-200 dark:bg-amber-950 dark:text-amber-300 transition shadow-2xs cursor-pointer"
                            title={`Bảo lưu từ: ${student.status_date || ""}. Bấm để đổi trạng thái`}
                          >
                            <PauseCircle className="w-3 h-3" />
                            <span>{t.status_reserved}</span>
                          </button>
                        ) : student.status === "dropped" ? (
                          <button
                            type="button"
                            onClick={() => onOpenStatusChange(student)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-rose-100 text-rose-800 hover:bg-rose-200 dark:bg-rose-950 dark:text-rose-300 transition shadow-2xs cursor-pointer"
                            title={`Nghỉ học từ: ${student.status_date || ""}. Bấm để đổi trạng thái`}
                          >
                            <UserX className="w-3 h-3" />
                            <span>{t.status_dropped}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onOpenStatusChange(student)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 hover:bg-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 transition shadow-2xs cursor-pointer"
                            title="Đang học. Bấm để bảo lưu hoặc nghỉ học"
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                            <span>{t.status_studying}</span>
                          </button>
                        )}
                      </td>

                      {/* Class & Assigned Teachers */}
                      <td className="py-2.5 px-3 hidden lg:table-cell">
                        <div className="flex flex-col items-start gap-1">
                          {student.class_name ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-black uppercase rounded-lg bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 shadow-2xs whitespace-nowrap">
                              <Layers className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                              <span>
                                {student.class_name}{" "}
                                {student.class_room ? `(${student.class_room})` : ""}
                              </span>
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400 font-medium italic">
                              Chưa gán lớp
                            </span>
                          )}

                          {student.teacher_name && student.teacher_name !== "Chưa gán GV" && (
                            <div className="flex items-center gap-1 flex-wrap">
                              {student.teacher_name.includes(" & ") ? (
                                student.teacher_name.split(" & ").map((tName, i) => (
                                  <span
                                    key={i}
                                    className="inline-flex items-center gap-1 px-1.5 py-0.2 text-[10px] font-bold rounded-md bg-indigo-50/80 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-900/40 whitespace-nowrap"
                                    title="Giáo viên phụ trách theo ca"
                                  >
                                    <GraduationCap className="w-2.5 h-2.5 text-indigo-500 shrink-0" />
                                    <span>{tName.trim()}</span>
                                  </span>
                                ))
                              ) : (
                                <span
                                  className="inline-flex items-center gap-1 px-1.5 py-0.2 text-[10px] font-bold rounded-md bg-indigo-50/80 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-900/40 whitespace-nowrap"
                                  title="Giáo viên phụ trách theo ca"
                                >
                                  <GraduationCap className="w-2.5 h-2.5 text-indigo-500 shrink-0" />
                                  <span>{student.teacher_name}</span>
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Level & Subject & Surcharge */}
                      <td className="py-2.5 px-3 hidden xl:table-cell whitespace-nowrap">
                        <div className="flex flex-col items-start gap-1">
                          {student.subject_name && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-black uppercase rounded-md bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 whitespace-nowrap">
                              <BookOpen className="w-2.5 h-2.5 shrink-0" />
                              <span>{student.subject_name}</span>
                            </span>
                          )}
                          <span className="inline-block px-2 py-0.5 text-xs font-bold rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {student.level_name}
                          </span>
                          {student.level_surcharge && student.level_surcharge > 0 ? (
                            <span className="block text-[10px] text-emerald-600 dark:text-emerald-400 font-bold whitespace-nowrap">
                              +{formatVND(student.level_surcharge)}
                            </span>
                          ) : null}
                        </div>
                      </td>

                      {/* Package & Weekly Schedule */}
                      <td className="py-2.5 px-3 max-w-[260px]">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {student.tuition_package_name ? (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300 flex items-center gap-1 whitespace-nowrap border border-purple-200 dark:border-purple-800">
                              <Package className="w-2.5 h-2.5 text-purple-600" />
                              {student.tuition_package_name}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 whitespace-nowrap">
                              {t.monthly_package}
                            </span>
                          )}

                          {presetLabel && (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300 flex items-center gap-1 whitespace-nowrap border border-indigo-200/80 dark:border-indigo-800/60 shadow-2xs">
                              <Calendar className="w-2.5 h-2.5 text-indigo-600 dark:text-indigo-400" />
                              {presetLabel}
                            </span>
                          )}

                          <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 flex items-center gap-1 whitespace-nowrap">
                            <Hourglass className="w-2.5 h-2.5 text-slate-500" />
                            {student.hours_per_week || 3}
                            {t.hours_per_week_unit}
                          </span>
                        </div>

                        <div className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5 font-medium min-w-0">
                          <Clock className="w-3 h-3 text-indigo-500 shrink-0" />
                          <span className="font-mono truncate" title={student.study_time_detail}>
                            {student.study_time_detail || t.flexible_hours_slot}
                          </span>
                        </div>
                      </td>

                      {/* Discount */}
                      <td className="py-2.5 px-3 text-center hidden xl:table-cell whitespace-nowrap">
                        {!canViewTuition ? (
                          <span className="text-xs font-medium text-slate-400">—</span>
                        ) : student.is_discount_enabled && student.discount_percent > 0 ? (
                          <div className="flex flex-col items-center">
                            <span
                              className="inline-block px-2 py-0.5 text-[11px] font-black rounded bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 whitespace-nowrap"
                              title={
                                student.discount_reason
                                  ? `Lý do giảm: ${student.discount_reason}`
                                  : undefined
                              }
                            >
                              -{student.discount_percent}%
                            </span>
                            {student.discount_reason && (
                              <span
                                className="text-[10px] text-slate-500 dark:text-slate-400 font-medium whitespace-nowrap block mt-0.5"
                                title={student.discount_reason}
                              >
                                {student.discount_reason}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs font-medium text-slate-400">0%</span>
                        )}
                      </td>

                      {/* Monthly Tuition */}
                      <td className="py-2.5 px-3">
                        {!canViewTuition ? (
                          <span
                            className="text-sm font-black text-slate-400 dark:text-slate-500 font-mono tracking-widest select-none"
                            title="Bạn không có quyền xem thông tin học phí"
                          >
                            ••••••
                          </span>
                        ) : (
                          <div className="flex flex-col min-w-0">
                            <button
                              type="button"
                              onClick={() => onOpenStudentDetail(student)}
                              className={`text-sm font-black text-left hover:underline cursor-pointer flex items-center gap-1 whitespace-nowrap ${
                                student.is_overdue
                                  ? "text-rose-600 dark:text-rose-400"
                                  : isCustom
                                    ? "text-amber-600 dark:text-amber-400"
                                    : "text-slate-900 dark:text-slate-100"
                              }`}
                              title="Bấm để xem bảng kê chi tiết các khoản cộng/trừ ra số tiền này"
                            >
                              <span>{formatVND(student.current_tuition)}</span>
                            </button>

                            {student.tuition_formula_text ? (
                              <span
                                onClick={() => onOpenStudentDetail(student)}
                                className="text-[10px] text-slate-500 dark:text-slate-400 font-mono whitespace-nowrap hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer block mt-0.5"
                                title={`Công thức tính: ${student.tuition_formula_text}. Bấm để xem chi tiết`}
                              >
                                {student.level_surcharge && student.level_surcharge > 0 ? (
                                  <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                                    + {formatVND(student.level_surcharge)} level
                                  </span>
                                ) : isCustom ? (
                                  <span className="text-amber-600 dark:text-amber-400 font-bold">
                                    Tùy chỉnh tháng
                                  </span>
                                ) : (
                                  <span className="text-slate-400">{t.default_standard}</span>
                                )}
                              </span>
                            ) : null}

                            {student.is_overdue && student.previous_debt_amount ? (
                              <div className="mt-1 flex flex-col items-start gap-0.5 min-w-0 whitespace-nowrap">
                                <span
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-black bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border border-rose-300 dark:border-rose-800 animate-pulse"
                                  title={t.past_debt_label
                                    .replace("{months}", String(student.unpaid_months_count))
                                    .replace("{amount}", formatVND(student.previous_debt_amount))}
                                >
                                  <AlertTriangle className="w-3 h-3 text-rose-600 shrink-0" />
                                  <span>
                                    {t.past_debt_label
                                      .replace("{months}", String(student.unpaid_months_count))
                                      .replace("{amount}", formatVND(student.previous_debt_amount))}
                                  </span>
                                </span>
                                <span
                                  className="text-[10px] font-black text-rose-600 dark:text-rose-400"
                                  title={`${t.total_due}: ${formatVND(student.total_tuition_due)}`}
                                >
                                  {t.total_due}: {formatVND(student.total_tuition_due)}
                                </span>
                              </div>
                            ) : isCustom ? (
                              <div className="mt-0.5 flex flex-col items-start gap-0.5 whitespace-nowrap">
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300">
                                  <Sparkles className="w-2.5 h-2.5" />
                                  {t.custom_override}
                                </span>
                                {student.monthly_override?.note && (
                                  <span
                                    className="text-[10px] text-slate-500 italic truncate max-w-[160px]"
                                    title={student.monthly_override.note}
                                  >
                                    &ldquo;{student.monthly_override.note}&rdquo;
                                  </span>
                                )}
                              </div>
                            ) : !student.tuition_formula_text ? (
                              <span className="text-[10px] font-medium text-slate-400">
                                {t.default_standard}
                              </span>
                            ) : null}
                          </div>
                        )}
                      </td>

                      {/* Đối Soát Phí */}
                      <td className="py-2.5 px-3 text-center hidden md:table-cell whitespace-nowrap">
                        {!canViewTuition ? (
                          <span
                            className="text-xs font-medium text-slate-400"
                            title="Bạn không có quyền xem công nợ học phí"
                          >
                            —
                          </span>
                        ) : (
                          <div className="inline-flex flex-col items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onOpenQuickAudit(student)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-extrabold border transition shadow-2xs hover:scale-105 active:scale-95 cursor-pointer whitespace-nowrap ${
                                student.payment_status === "paid"
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800"
                                  : student.is_overdue
                                    ? "bg-rose-600 text-white border-rose-700 hover:bg-rose-700 shadow-sm animate-pulse"
                                    : "bg-rose-50 text-rose-700 border-rose-300 hover:bg-rose-100 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800"
                              }`}
                              title="Bấm để mở bảng đối soát học phí chi tiết (chọn Đã đóng/Chưa đóng hoặc tick từng tháng)"
                            >
                              {student.payment_status === "paid" ? (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                  <span>{t.reconciliation_paid_badge}</span>
                                </>
                              ) : (
                                <>
                                  <AlertCircle
                                    className={`w-3.5 h-3.5 ${student.is_overdue ? "text-white" : "text-rose-600"}`}
                                  />
                                  <span>
                                    {student.is_overdue
                                      ? `${t.overdue_badge} ${student.unpaid_months_count} ${language === "vi" ? "tháng" : "mos"}`
                                      : t.reconciliation_unpaid_badge}
                                  </span>
                                </>
                              )}
                            </button>
                            {student.payment_period_desc && (
                              <span
                                className="text-[9px] text-slate-400 font-mono whitespace-nowrap"
                                title={student.payment_period_desc}
                              >
                                {student.payment_period_desc}
                              </span>
                            )}
                          </div>
                        )}
                      </td>

                      {/* Consolidated Modern Action Column */}
                      <td className="py-2 px-3 text-center whitespace-nowrap">
                        <div className="inline-flex items-center justify-center relative">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (openRowActionStudent?.id === student.id) {
                                setOpenRowActionStudent(null);
                                setActionMenuPosition(null);
                              } else {
                                const rect = e.currentTarget.getBoundingClientRect();
                                const menuHeight = 240;
                                const spaceBelow = window.innerHeight - rect.bottom;
                                const openUpward = spaceBelow < menuHeight && rect.top > menuHeight;

                                setActionMenuPosition({
                                  top: openUpward ? rect.top - 6 : rect.bottom + 6,
                                  right: window.innerWidth - rect.right,
                                  openUpward,
                                });
                                setOpenRowActionStudent(student);
                              }
                            }}
                            className={`p-1.5 rounded-xl border transition shadow-2xs ${
                              openRowActionStudent?.id === student.id
                                ? "bg-indigo-600 text-white border-indigo-600"
                                : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
                            }`}
                            title={t.action_all}
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Global Action Menu Portal */}
      {typeof document !== "undefined" &&
        openRowActionStudent &&
        actionMenuPosition &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-50 bg-transparent"
              onClick={() => {
                setOpenRowActionStudent(null);
                setActionMenuPosition(null);
              }}
            />
            <div
              style={{
                position: "fixed",
                top: actionMenuPosition.openUpward ? undefined : `${actionMenuPosition.top}px`,
                bottom: actionMenuPosition.openUpward
                  ? `${window.innerHeight - actionMenuPosition.top}px`
                  : undefined,
                right: `${actionMenuPosition.right}px`,
              }}
              className="w-52 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl z-50 p-1.5 space-y-0.5 text-left animate-in fade-in zoom-in-95 duration-100 font-sans"
              onClick={(e) => e.stopPropagation()}
            >
              {(hasPerm("tuition.remind") || hasPerm("tuition.view")) && (
                <button
                  type="button"
                  onClick={() => {
                    const st = openRowActionStudent;
                    setOpenRowActionStudent(null);
                    setActionMenuPosition(null);
                    onOpenZaloReminder(st);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-xl text-slate-700 dark:text-slate-200 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-950/50 dark:hover:text-blue-300 transition cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-blue-500" />
                  <span>{t.action_zalo_reminder}</span>
                </button>
              )}

              {hasPerm("tuition.override") && (
                <button
                  type="button"
                  onClick={() => {
                    const st = openRowActionStudent;
                    setOpenRowActionStudent(null);
                    setActionMenuPosition(null);
                    onOpenMonthlyOverride(st);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-xl text-slate-700 dark:text-slate-200 hover:bg-amber-50 hover:text-amber-700 dark:hover:bg-amber-950/50 dark:hover:text-amber-300 transition cursor-pointer"
                >
                  <DollarSign className="w-3.5 h-3.5 text-amber-500" />
                  <span>{t.action_edit_fee}</span>
                </button>
              )}

              {hasPerm("makeups.manage") && (
                <button
                  type="button"
                  onClick={() => {
                    const st = openRowActionStudent;
                    setOpenRowActionStudent(null);
                    setActionMenuPosition(null);
                    onOpenMakeup(st.id);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-xl text-slate-700 dark:text-slate-200 hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-950/50 dark:hover:text-indigo-300 transition cursor-pointer"
                >
                  <CalendarCheck className="w-3.5 h-3.5 text-indigo-500" />
                  <span>{t.action_makeup}</span>
                </button>
              )}

              {hasPerm("students.status") && (
                <button
                  type="button"
                  onClick={() => {
                    const st = openRowActionStudent;
                    setOpenRowActionStudent(null);
                    setActionMenuPosition(null);
                    onOpenStatusChange(st);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  <PauseCircle className="w-3.5 h-3.5 text-amber-600" />
                  <span>
                    {openRowActionStudent.status === "reserved"
                      ? t.action_resume
                      : t.action_reserve}
                  </span>
                </button>
              )}

              {hasPerm("students.edit") && (
                <button
                  type="button"
                  onClick={() => {
                    const st = openRowActionStudent;
                    setOpenRowActionStudent(null);
                    setActionMenuPosition(null);
                    onOpenEditStudent(st);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  <Edit2 className="w-3.5 h-3.5 text-slate-500" />
                  <span>{t.action_edit_info}</span>
                </button>
              )}

              {hasPerm("students.delete") && (
                <>
                  <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                  <button
                    type="button"
                    onClick={() => {
                      const st = openRowActionStudent;
                      setOpenRowActionStudent(null);
                      setActionMenuPosition(null);
                      onRequestDeleteStudent(st);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t.action_delete_student}</span>
                  </button>
                </>
              )}
            </div>
          </>,
          document.body
        )}
    </>
  );
};
