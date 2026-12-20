"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Student, SchedulePreset, MonthFormat, AppLanguage } from "@/lib/types";
import { formatVND, formatMonthDisplay, detectStudentPresetName } from "@/lib/tuition";
import type { Translations } from "@/lib/i18n";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CalendarCheck,
  CheckCircle2,
  Clock,
  DollarSign,
  Edit2,
  GraduationCap,
  Layers,
  MessageSquare,
  MoreHorizontal,
  PauseCircle,
  Phone,
  Receipt,
  Trash2,
  Users,
  UserX,
} from "lucide-react";

interface StudentTableProps {
  t: Translations;
  language: AppLanguage;
  isLoading: boolean;
  filteredStudents: Student[];
  schedulePresets: SchedulePreset[];
  selectedMonth: string;
  monthFormat: MonthFormat;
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

function formatWalletLabel(avail: number): { label: string; isNegative: boolean } {
  const isNegative = avail < 0;
  const abs = Math.abs(avail);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  const label = h > 0 ? `${h}h${m > 0 ? String(m).padStart(2, "0") : ""}` : `${m}p`;
  return { label, isNegative };
}

export const StudentTable: React.FC<StudentTableProps> = ({
  t,
  language,
  isLoading,
  filteredStudents,
  schedulePresets,
  selectedMonth,
  monthFormat,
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
  const [menuPos, setMenuPos] = useState<{ top: number; right: number; openUp: boolean } | null>(
    null
  );

  const canChangeStatus = hasPerm("students.status");
  const canManageMakeups = hasPerm("makeups.manage");

  useEffect(() => {
    if (!openRowActionStudent) return;
    const close = () => {
      setOpenRowActionStudent(null);
      setMenuPos(null);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    window.addEventListener("keydown", onEsc);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
      window.removeEventListener("keydown", onEsc);
    };
  }, [openRowActionStudent]);

  const openActionMenu = (e: React.MouseEvent<HTMLButtonElement>, st: Student) => {
    e.stopPropagation();
    if (openRowActionStudent?.id === st.id) {
      setOpenRowActionStudent(null);
      setMenuPos(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const menuHeight = 270;
    const openUp = window.innerHeight - rect.bottom < menuHeight && rect.top > menuHeight;
    setMenuPos({
      top: openUp ? rect.top - 6 : rect.bottom + 6,
      right: Math.max(12, window.innerWidth - rect.right),
      openUp,
    });
    setOpenRowActionStudent(st);
  };

  const renderSortIcon = (field: "name" | "level" | "status" | "teacher" | "tuition") => {
    if (sortField !== field) return <ArrowUpDown className="w-3 h-3 text-slate-400" />;
    return sortOrder === "asc" ? (
      <ArrowUp className="w-3 h-3 text-indigo-600 dark:text-indigo-400" />
    ) : (
      <ArrowDown className="w-3 h-3 text-indigo-600 dark:text-indigo-400" />
    );
  };

  const renderStatusPill = (student: Student) => {
    const base =
      student.status === "reserved"
        ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800"
        : student.status === "dropped"
          ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800"
          : "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800";

    const content =
      student.status === "reserved" ? (
        <>
          <PauseCircle className="w-3 h-3" />
          <span>{t.status_reserved || "Bảo lưu"}</span>
        </>
      ) : student.status === "dropped" ? (
        <>
          <UserX className="w-3 h-3" />
          <span>{t.status_dropped || "Nghỉ học"}</span>
        </>
      ) : (
        <>
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          <span>{t.status_studying || "Đang học"}</span>
        </>
      );

    if (!canChangeStatus) {
      return (
        <span
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${base}`}
        >
          {content}
        </span>
      );
    }

    return (
      <button
        type="button"
        onClick={() => onOpenStatusChange(student)}
        title="Đổi trạng thái học viên"
        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition hover:opacity-85 cursor-pointer ${base}`}
      >
        {content}
      </button>
    );
  };

  const renderPaymentButton = (student: Student) => {
    if (!canViewTuition) {
      return <span className="text-xs text-slate-400 font-mono">••••••</span>;
    }
    const canAudit = hasPerm("tuition.audit");
    const isPaid = student.payment_status === "paid";
    const hasPastDebtWhilePaid =
      isPaid && Boolean(student.is_overdue && (student.previous_debt_amount ?? 0) > 0);
    const isOverdue = !isPaid && Boolean(student.is_overdue);
    const pillClass = hasPastDebtWhilePaid
      ? "bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800"
      : isPaid
        ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800"
        : isOverdue
          ? "bg-rose-600 text-white border-rose-600 hover:bg-rose-700"
          : "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800";

    const label = hasPastDebtWhilePaid
      ? `Đã đóng • Nợ cũ`
      : isPaid
        ? t.reconciliation_paid_badge || "Đã đóng"
        : isOverdue
          ? `${t.overdue_badge || "Nợ"} ${student.unpaid_months_count} ${language === "vi" ? "tháng" : "mos"}`
          : t.reconciliation_unpaid_badge || "Cần đóng";

    const icon = hasPastDebtWhilePaid ? (
      <AlertCircle className="w-3.5 h-3.5" />
    ) : isPaid ? (
      <CheckCircle2 className="w-3.5 h-3.5" />
    ) : (
      <AlertCircle className="w-3.5 h-3.5" />
    );

    return (
      <div className="inline-flex flex-col items-start md:items-center gap-0.5">
        {canAudit ? (
          <button
            type="button"
            onClick={() => onOpenQuickAudit(student)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer whitespace-nowrap ${pillClass}`}
            title="Mở bảng đối soát & thu học phí"
          >
            {icon}
            <span>{label}</span>
          </button>
        ) : (
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border whitespace-nowrap ${pillClass}`}
          >
            {icon}
            <span>{label}</span>
          </span>
        )}
        {student.payment_period_desc && (
          <span className="text-[11px] text-slate-400 font-mono whitespace-nowrap">
            {student.payment_period_desc}
          </span>
        )}
      </div>
    );
  };

  if (isLoading) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 py-16 text-center text-slate-500 dark:text-slate-400">
        <div className="w-6 h-6 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-2.5" />
        <span className="text-xs font-semibold">
          {t.loading_students || "Đang tải danh sách..."}
        </span>
      </div>
    );
  }

  if (filteredStudents.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 py-14 px-4 text-center">
        <div className="w-11 h-11 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 mx-auto mb-2.5">
          <Users className="w-5 h-5" />
        </div>
        <p className="font-semibold text-sm text-slate-800 dark:text-slate-200">
          {t.no_students_found || "Không tìm thấy học sinh phù hợp"}
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          {t.no_students_hint || "Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc hiện tại."}
        </p>
      </div>
    );
  }

  return (
    <>
      {/* Mobile Card List (< md) */}
      <div className="md:hidden space-y-2.5 ui-fade-in">
        <div className="flex items-center justify-between px-3 py-2 bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 text-xs">
          <label className="flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={isAllFilteredSelected}
              onChange={onToggleSelectAll}
              className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
            />
            <span>Chọn tất cả ({filteredStudents.length})</span>
          </label>
          <span className="text-slate-500 dark:text-slate-400">Bấm vào thẻ để xem chi tiết</span>
        </div>

        {filteredStudents.map((student) => {
          const isSelected = selectedStudentIds.includes(student.id);
          const avail = Number(student.available_minutes ?? 0);
          const wallet = avail !== 0 ? formatWalletLabel(avail) : null;
          return (
            <div
              key={student.id}
              onClick={(e) => {
                if ((e.target as HTMLElement).closest("button, a, input")) return;
                onOpenStudentDetail(student);
              }}
              className={`bg-white dark:bg-slate-900 rounded-2xl border p-3.5 space-y-2.5 transition cursor-pointer ${
                isSelected
                  ? "border-indigo-400 bg-indigo-50/40 dark:bg-indigo-950/30 dark:border-indigo-700"
                  : "border-slate-200/80 dark:border-slate-800"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => onToggleSelectStudent(student.id)}
                    className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {student.student_code || `HS${student.id.slice(-4).toUpperCase()}`}
                      </span>
                      <span className="font-bold text-sm text-slate-900 dark:text-white truncate">
                        {student.name}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-2 flex-wrap">
                      <span>{student.phone || "Chưa có SĐT"}</span>
                      {student.class_name && <span>• {student.class_name}</span>}
                      {student.extra_class_summary && student.extra_class_summary.length > 0 && (
                        <span className="text-[10.5px] font-semibold text-indigo-600 dark:text-indigo-400">
                          +{" "}
                          {student.extra_class_summary
                            .map(
                              (ex) =>
                                `${ex.class_name} (${ex.days.map((d) => d.replace("Thứ ", "T").replace("Chủ Nhật", "CN")).join(", ")})`
                            )
                            .join(", ")}
                        </span>
                      )}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => openActionMenu(e, student)}
                  aria-label="Thao tác học sinh"
                  className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                >
                  <MoreHorizontal className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 flex-wrap pt-1 border-t border-slate-100 dark:border-slate-800/80">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {renderStatusPill(student)}
                  {wallet &&
                    (canManageMakeups ? (
                      <button
                        type="button"
                        onClick={() => onOpenMakeup(student.id)}
                        className={`px-2 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                          wallet.isNegative
                            ? "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                            : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        }`}
                      >
                        {wallet.isNegative ? `Thiếu ${wallet.label}` : `Quỹ bù: ${wallet.label}`}
                      </button>
                    ) : (
                      <span className="px-2 py-1 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {wallet.isNegative ? `Thiếu ${wallet.label}` : `Quỹ bù: ${wallet.label}`}
                      </span>
                    ))}
                </div>
                <div className="flex items-center gap-2">
                  {canViewTuition && (
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {formatVND(student.current_tuition)}
                    </span>
                  )}
                  {renderPaymentButton(student)}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop SaaS Table (>= md) */}
      <div className="hidden md:block bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden ui-fade-in">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/90 dark:bg-slate-800/50 border-b border-slate-200/80 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 w-11 text-center">
                  <input
                    type="checkbox"
                    checked={isAllFilteredSelected}
                    onChange={onToggleSelectAll}
                    aria-label="Chọn tất cả học sinh"
                    className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                  />
                </th>
                <th className="py-3 px-3 min-w-[230px]">
                  <button
                    type="button"
                    onClick={() => onHeaderSort("name")}
                    className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    <span>{t.col_student || "Học sinh"}</span>
                    {renderSortIcon("name")}
                  </button>
                </th>
                <th className="py-3 px-3 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => onHeaderSort("status")}
                    className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    <span>{t.col_status || "Trạng thái"}</span>
                    {renderSortIcon("status")}
                  </button>
                </th>
                <th className="py-3 px-3 hidden lg:table-cell min-w-[160px]">
                  <button
                    type="button"
                    onClick={() => onHeaderSort("teacher")}
                    className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    <span>Lớp & Giáo viên</span>
                    {renderSortIcon("teacher")}
                  </button>
                </th>
                <th className="py-3 px-3 hidden xl:table-cell whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => onHeaderSort("level")}
                    className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    <span>Môn & Trình độ</span>
                    {renderSortIcon("level")}
                  </button>
                </th>
                <th className="py-3 px-3 min-w-[180px]">
                  {t.col_package_schedule || "Gói & Lịch"}
                </th>
                <th className="py-3 px-3 min-w-[155px]">
                  {canViewTuition ? (
                    <button
                      type="button"
                      onClick={() => onHeaderSort("tuition")}
                      className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                    >
                      <span>
                        {t.col_tuition || "Học phí"}{" "}
                        {formatMonthDisplay(selectedMonth, monthFormat)}
                      </span>
                      {renderSortIcon("tuition")}
                    </button>
                  ) : (
                    <span>
                      {t.col_tuition || "Học phí"} {formatMonthDisplay(selectedMonth, monthFormat)}
                    </span>
                  )}
                </th>
                <th className="py-3 px-3 text-center whitespace-nowrap">
                  {t.col_reconciliation || "Đối soát"}
                </th>
                <th className="py-3 px-3 text-center w-14">{t.col_actions || "Thao tác"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-sm">
              {filteredStudents.map((student) => {
                const isCustom = Boolean(student.monthly_override);
                const presetLabel = detectStudentPresetName(student, schedulePresets);
                const initialChar = student.name
                  ? student.name.trim().charAt(0).toUpperCase()
                  : "H";
                const isSelected = selectedStudentIds.includes(student.id);
                const avail = Number(student.available_minutes ?? 0);
                const wallet = avail !== 0 ? formatWalletLabel(avail) : null;

                return (
                  <tr
                    key={student.id}
                    onClick={(e) => {
                      if ((e.target as HTMLElement).closest("button, a, input")) return;
                      onOpenStudentDetail(student);
                    }}
                    className={`transition cursor-pointer ${
                      isSelected
                        ? "bg-indigo-50/50 dark:bg-indigo-950/30"
                        : "hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    }`}
                  >
                    <td className="py-3 px-4 text-center">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => onToggleSelectStudent(student.id)}
                        className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                      />
                    </td>

                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-bold text-xs flex items-center justify-center shrink-0">
                          {initialChar}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                              {student.student_code || `HS${student.id.slice(-4).toUpperCase()}`}
                            </span>
                            <span className="font-semibold text-slate-900 dark:text-white truncate">
                              {student.name}
                            </span>
                            {wallet &&
                              (canManageMakeups ? (
                                <button
                                  type="button"
                                  onClick={() => onOpenMakeup(student.id)}
                                  className={`px-1.5 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                                    wallet.isNegative
                                      ? "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                                      : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                                  }`}
                                  title="Mở quản lý quỹ giờ bù"
                                >
                                  {wallet.isNegative
                                    ? `Thiếu ${wallet.label}`
                                    : `Bù ${wallet.label}`}
                                </button>
                              ) : (
                                <span className="px-1.5 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                  {wallet.isNegative
                                    ? `Thiếu ${wallet.label}`
                                    : `Bù ${wallet.label}`}
                                </span>
                              ))}
                          </div>
                          <div className="flex items-center gap-2 mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {student.phone ? (
                              <span className="font-mono inline-flex items-center gap-1">
                                <Phone className="w-3 h-3 text-slate-400" />
                                {student.phone}
                              </span>
                            ) : (
                              <span className="text-amber-600 dark:text-amber-400">
                                Chưa có SĐT
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">{renderStatusPill(student)}</td>

                    <td className="py-3 px-3 hidden lg:table-cell">
                      <div className="space-y-0.5 text-xs">
                        {student.class_name ? (
                          <div className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1">
                            <Layers className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>
                              {student.class_name}
                              {student.class_room ? ` (${student.class_room})` : ""}
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-400">Chưa gán lớp</span>
                        )}
                        {student.extra_class_summary && student.extra_class_summary.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {student.extra_class_summary.map((ex) => (
                              <span
                                key={ex.class_id}
                                className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200/80 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800"
                              >
                                +{ex.class_name} (
                                {ex.days
                                  .map((d) => d.replace("Thứ ", "T").replace("Chủ Nhật", "CN"))
                                  .join(", ")}
                                )
                              </span>
                            ))}
                          </div>
                        )}
                        {student.teacher_name && student.teacher_name !== "Chưa gán GV" && (
                          <div className="text-slate-500 dark:text-slate-400 flex items-center gap-1">
                            <GraduationCap className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate max-w-[160px]">{student.teacher_name}</span>
                          </div>
                        )}
                      </div>
                    </td>

                    <td className="py-3 px-3 hidden xl:table-cell whitespace-nowrap text-xs">
                      <div className="font-semibold text-slate-800 dark:text-slate-200">
                        {student.subject_name || "Cơ bản"}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400">
                        {student.level_name}
                        {student.level_surcharge && student.level_surcharge > 0
                          ? student.level_surcharge_type === "percent" &&
                            student.level_surcharge_raw
                            ? ` (+${student.level_surcharge_raw}% · ${formatVND(student.level_surcharge)})`
                            : ` (+${formatVND(student.level_surcharge)})`
                          : ""}
                      </div>
                    </td>

                    <td className="py-3 px-3 max-w-[230px] text-xs">
                      <div className="font-medium text-slate-800 dark:text-slate-200 truncate">
                        {student.tuition_package_name || t.monthly_package || "Học phí 1 tháng"}
                        {presetLabel ? ` · ${presetLabel}` : ""}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                        <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                        <span className="font-mono truncate">
                          {student.study_time_detail || t.flexible_hours_slot} ·{" "}
                          {student.hours_per_week ?? 0}h/tuần
                        </span>
                      </div>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      {!canViewTuition ? (
                        <span className="font-mono text-xs text-slate-400">••••••</span>
                      ) : (
                        <div>
                          <div
                            className={`text-sm font-bold ${
                              student.is_overdue
                                ? "text-rose-600 dark:text-rose-400"
                                : isCustom
                                  ? "text-amber-600 dark:text-amber-400"
                                  : "text-slate-900 dark:text-white"
                            }`}
                          >
                            {formatVND(student.current_tuition)}
                          </div>
                          {student.is_overdue && student.previous_debt_amount ? (
                            <div className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                              Tổng nợ: {formatVND(student.total_tuition_due)}
                            </div>
                          ) : student.is_discount_enabled && student.discount_percent > 0 ? (
                            <div className="text-[11px] text-amber-600 dark:text-amber-400">
                              Giảm {student.discount_percent}%
                            </div>
                          ) : null}
                          {isCustom && (
                            <div
                              className="text-[11px] text-amber-600 dark:text-amber-400 truncate max-w-[150px]"
                              title={student.monthly_override?.note || "Điều chỉnh tháng"}
                            >
                              {student.monthly_override?.note || "Điều chỉnh tháng"}
                            </div>
                          )}
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-3 text-center whitespace-nowrap">
                      {renderPaymentButton(student)}
                    </td>

                    <td className="py-3 px-3 text-center">
                      <button
                        type="button"
                        onClick={(e) => openActionMenu(e, student)}
                        title={t.action_all || "Thao tác"}
                        className={`p-1.5 rounded-lg border transition cursor-pointer ${
                          openRowActionStudent?.id === student.id
                            ? "bg-indigo-600 text-white border-indigo-600"
                            : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
                        }`}
                      >
                        <MoreHorizontal className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Row Action Menu Portal */}
      {typeof document !== "undefined" &&
        openRowActionStudent &&
        menuPos &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-50 bg-transparent"
              onClick={() => {
                setOpenRowActionStudent(null);
                setMenuPos(null);
              }}
            />
            <div
              style={{
                position: "fixed",
                top: menuPos.openUp ? undefined : `${menuPos.top}px`,
                bottom: menuPos.openUp ? `${window.innerHeight - menuPos.top}px` : undefined,
                right: `${menuPos.right}px`,
              }}
              className="w-56 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl z-50 p-1.5 space-y-0.5 text-left ui-scale-in font-sans"
              onClick={(e) => e.stopPropagation()}
            >
              {hasPerm("tuition.audit") && (
                <button
                  type="button"
                  onClick={() => {
                    const st = openRowActionStudent;
                    setOpenRowActionStudent(null);
                    setMenuPos(null);
                    onOpenQuickAudit(st);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold rounded-xl text-slate-700 dark:text-slate-200 hover:bg-emerald-50 hover:text-emerald-700 dark:hover:bg-emerald-950/50 dark:hover:text-emerald-300 transition cursor-pointer"
                >
                  <Receipt className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Đối soát / Thu học phí</span>
                </button>
              )}

              {hasPerm("tuition.remind") && (
                <button
                  type="button"
                  onClick={() => {
                    const st = openRowActionStudent;
                    setOpenRowActionStudent(null);
                    setMenuPos(null);
                    onOpenZaloReminder(st);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                  <span>{t.action_zalo_reminder || "Nhắc học phí Zalo"}</span>
                </button>
              )}

              {hasPerm("tuition.override") && (
                <button
                  type="button"
                  onClick={() => {
                    const st = openRowActionStudent;
                    setOpenRowActionStudent(null);
                    setMenuPos(null);
                    onOpenMonthlyOverride(st);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  <DollarSign className="w-3.5 h-3.5 text-amber-500" />
                  <span>{t.action_edit_fee || "Sửa học phí tháng"}</span>
                </button>
              )}

              {hasPerm("makeups.manage") && (
                <button
                  type="button"
                  onClick={() => {
                    const st = openRowActionStudent;
                    setOpenRowActionStudent(null);
                    setMenuPos(null);
                    onOpenMakeup(st.id);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  <CalendarCheck className="w-3.5 h-3.5 text-indigo-500" />
                  <span>{t.action_makeup || "Báo nghỉ & học bù"}</span>
                </button>
              )}

              {hasPerm("students.status") && (
                <button
                  type="button"
                  onClick={() => {
                    const st = openRowActionStudent;
                    setOpenRowActionStudent(null);
                    setMenuPos(null);
                    onOpenStatusChange(st);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  <PauseCircle className="w-3.5 h-3.5 text-amber-600" />
                  <span>
                    {openRowActionStudent.status === "reserved"
                      ? t.action_resume || "Cho học tiếp"
                      : t.action_reserve || "Đổi trạng thái học"}
                  </span>
                </button>
              )}

              {hasPerm("students.edit") && (
                <button
                  type="button"
                  onClick={() => {
                    const st = openRowActionStudent;
                    setOpenRowActionStudent(null);
                    setMenuPos(null);
                    onOpenEditStudent(st);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  <Edit2 className="w-3.5 h-3.5 text-slate-500" />
                  <span>{t.action_edit_info || "Sửa hồ sơ học sinh"}</span>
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
                      setMenuPos(null);
                      onRequestDeleteStudent(st);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t.action_delete_student || "Xóa học sinh"}</span>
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
