"use client";

import React, { useState } from "react";
import { Student, Subject, ClassRoom, Teacher, LevelSurcharge } from "@/lib/types";
import type { Translations } from "@/lib/i18n";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Filter,
  PauseCircle,
  RotateCcw,
  Search,
  Upload,
  UserX,
  X,
} from "lucide-react";

interface DashboardFilterBarProps {
  t: Translations;
  canViewTuition: boolean;
  canManageExcel: boolean;
  onOpenExcelImport: () => void;
  onExportExcel: () => void;
  students: Student[];
  selectedStatusFilter: "all" | "studying" | "reserved" | "dropped";
  onStatusFilterChange: (status: "all" | "studying" | "reserved" | "dropped") => void;
  selectedPaymentFilter: "all" | "paid" | "unpaid";
  onPaymentFilterChange: (payment: "all" | "paid" | "unpaid") => void;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  selectedSubjectFilter: string;
  onSubjectFilterChange: (val: string) => void;
  selectedClassFilter: string;
  onClassFilterChange: (val: string) => void;
  selectedTeacherFilter: string;
  onTeacherFilterChange: (val: string) => void;
  selectedLevelFilter: string;
  onLevelFilterChange: (val: string) => void;
  onResetAllFilters: () => void;
  subjects: Subject[];
  classes: ClassRoom[];
  teachers: Teacher[];
  levels: LevelSurcharge[];
}

export const DashboardFilterBar: React.FC<DashboardFilterBarProps> = ({
  t,
  canViewTuition,
  canManageExcel,
  onOpenExcelImport,
  onExportExcel,
  students,
  selectedStatusFilter,
  onStatusFilterChange,
  selectedPaymentFilter,
  onPaymentFilterChange,
  searchQuery,
  onSearchQueryChange,
  selectedSubjectFilter,
  onSubjectFilterChange,
  selectedClassFilter,
  onClassFilterChange,
  selectedTeacherFilter,
  onTeacherFilterChange,
  selectedLevelFilter,
  onLevelFilterChange,
  onResetAllFilters,
  subjects,
  classes,
  teachers,
  levels,
}) => {
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  const hasAdvancedActive =
    selectedSubjectFilter !== "all" ||
    selectedClassFilter !== "all" ||
    selectedTeacherFilter !== "all" ||
    selectedLevelFilter !== "all";

  const hasAnyFilterActive =
    selectedStatusFilter !== "all" ||
    selectedPaymentFilter !== "all" ||
    Boolean(searchQuery.trim()) ||
    hasAdvancedActive;

  const studyingCount = students.filter((s) => (s.status || "studying") === "studying").length;
  const reservedCount = students.filter((s) => s.status === "reserved").length;
  const droppedCount = students.filter((s) => s.status === "dropped").length;
  const unpaidCount = students.filter(
    (s) => (s.status || "studying") === "studying" && s.payment_status === "unpaid"
  ).length;
  const paidCount = students.filter((s) => s.payment_status === "paid").length;

  return (
    <div className="bg-white dark:bg-slate-900 p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-3">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        {/* Quick Status & Tuition Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 xl:pb-0 text-xs font-semibold scrollbar-none">
          <button
            type="button"
            onClick={() => {
              onStatusFilterChange("all");
              onPaymentFilterChange("all");
            }}
            className={`px-3 py-1.5 rounded-xl transition whitespace-nowrap cursor-pointer ${
              selectedStatusFilter === "all" && selectedPaymentFilter === "all"
                ? "bg-indigo-600 text-white"
                : "bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300"
            }`}
          >
            {t.all_tab || "Tất cả"} ({students.length})
          </button>

          <button
            type="button"
            onClick={() => {
              onStatusFilterChange("studying");
              onPaymentFilterChange("all");
            }}
            className={`px-3 py-1.5 rounded-xl transition whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
              selectedStatusFilter === "studying" && selectedPaymentFilter === "all"
                ? "bg-emerald-600 text-white"
                : "bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300"
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                selectedStatusFilter === "studying" && selectedPaymentFilter === "all"
                  ? "bg-white"
                  : "bg-emerald-500"
              }`}
            />
            <span>
              {t.enrolled_tab || "Đang học"} ({studyingCount})
            </span>
          </button>

          {canViewTuition && (
            <>
              <button
                type="button"
                onClick={() => {
                  onPaymentFilterChange("unpaid");
                  onStatusFilterChange("studying");
                }}
                className={`px-3 py-1.5 rounded-xl transition whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                  selectedPaymentFilter === "unpaid"
                    ? "bg-rose-600 text-white"
                    : "bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300"
                }`}
              >
                <AlertCircle
                  className={`w-3.5 h-3.5 ${
                    selectedPaymentFilter === "unpaid" ? "text-white" : "text-rose-500"
                  }`}
                />
                <span>
                  {t.unpaid_tab || "Chưa đóng"} ({unpaidCount})
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onPaymentFilterChange("paid");
                  onStatusFilterChange("all");
                }}
                className={`px-3 py-1.5 rounded-xl transition whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                  selectedPaymentFilter === "paid"
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300"
                }`}
              >
                <CheckCircle2
                  className={`w-3.5 h-3.5 ${
                    selectedPaymentFilter === "paid" ? "text-white" : "text-emerald-500"
                  }`}
                />
                <span>
                  {t.paid_tab || "Đã nộp"} ({paidCount})
                </span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => {
              onStatusFilterChange("reserved");
              onPaymentFilterChange("all");
            }}
            className={`px-3 py-1.5 rounded-xl transition whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
              selectedStatusFilter === "reserved" && selectedPaymentFilter === "all"
                ? "bg-amber-600 text-white"
                : "bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300"
            }`}
          >
            <PauseCircle
              className={`w-3.5 h-3.5 ${
                selectedStatusFilter === "reserved" ? "text-white" : "text-amber-500"
              }`}
            />
            <span>
              {t.reserved_tab || "Bảo lưu"} ({reservedCount})
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onStatusFilterChange("dropped");
              onPaymentFilterChange("all");
            }}
            className={`px-3 py-1.5 rounded-xl transition whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
              selectedStatusFilter === "dropped" && selectedPaymentFilter === "all"
                ? "bg-slate-700 text-white dark:bg-slate-600"
                : "bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300"
            }`}
          >
            <UserX
              className={`w-3.5 h-3.5 ${
                selectedStatusFilter === "dropped" ? "text-white" : "text-slate-500"
              }`}
            />
            <span>Nghỉ học ({droppedCount})</span>
          </button>
        </div>

        {/* Right Side: Search, Advanced Filters, Reset, Excel */}
        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder={t.search_input_placeholder || "Tìm tên, mã HS, SĐT..."}
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              className="w-full pl-9 pr-8 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800 text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:ring-2 focus:ring-indigo-500 outline-none transition"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchQueryChange("")}
                aria-label="Xóa tìm kiếm"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowAdvancedFilters((p) => !p)}
            className={`px-3 py-2 text-xs font-semibold rounded-xl border transition flex items-center gap-1.5 shrink-0 cursor-pointer ${
              showAdvancedFilters || hasAdvancedActive
                ? "bg-indigo-50 border-indigo-200 text-indigo-700 dark:bg-indigo-950/60 dark:border-indigo-800 dark:text-indigo-300"
                : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            <span>{t.advanced_filter || "Bộ lọc"}</span>
            {hasAdvancedActive && <span className="w-2 h-2 rounded-full bg-indigo-600" />}
          </button>

          {hasAnyFilterActive && (
            <button
              type="button"
              onClick={onResetAllFilters}
              title="Đặt lại tất cả bộ lọc"
              className="px-2.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition flex items-center gap-1 cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Đặt lại</span>
            </button>
          )}

          {canManageExcel && (
            <div className="flex items-center gap-1.5 border-l border-slate-200 dark:border-slate-700 pl-2">
              <button
                type="button"
                onClick={onOpenExcelImport}
                title="Nhập danh sách học sinh từ Excel (.xlsx)"
                className="px-2.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-slate-500" />
                <span className="hidden md:inline">Nhập Excel</span>
              </button>
              <button
                type="button"
                onClick={onExportExcel}
                title="Xuất danh sách đang lọc ra Excel (.xlsx)"
                className="px-2.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-slate-500" />
                <span className="hidden md:inline">Xuất Excel</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Expandable 5-Select Drawer */}
      {showAdvancedFilters && (
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 ui-fade-in">
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
              {t.filter_subject || "Bộ môn"}
            </label>
            <select
              value={selectedSubjectFilter}
              onChange={(e) => onSubjectFilterChange(e.target.value)}
              className="w-full px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 outline-none"
            >
              <option value="all">{t.filter_all_subjects || "Tất cả môn học"}</option>
              <option value="__unassigned__">-- Chưa phân môn --</option>
              {subjects.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
              Lớp học
            </label>
            <select
              value={selectedClassFilter}
              onChange={(e) => onClassFilterChange(e.target.value)}
              className="w-full px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 outline-none"
            >
              <option value="all">Tất cả lớp ({classes.length})</option>
              <option value="__unassigned__">-- Chưa gán lớp --</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.room ? `(${c.room})` : ""}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
              {t.filter_teacher || "Giáo viên"}
            </label>
            <select
              value={selectedTeacherFilter}
              onChange={(e) => onTeacherFilterChange(e.target.value)}
              className="w-full px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 outline-none"
            >
              <option value="all">{t.filter_all_teachers || "Tất cả giáo viên"}</option>
              <option value="__unassigned__">-- Chưa phân công GV --</option>
              {teachers.map((tc) => (
                <option key={tc.id} value={tc.id}>
                  {tc.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
              {t.filter_level || "Trình độ"}
            </label>
            <select
              value={selectedLevelFilter}
              onChange={(e) => onLevelFilterChange(e.target.value)}
              className="w-full px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 outline-none"
            >
              <option value="all">{t.filter_all_levels || "Tất cả trình độ"}</option>
              {levels.map((lvl) => (
                <option key={lvl.id} value={lvl.id}>
                  {lvl.level_name}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}
    </div>
  );
};
