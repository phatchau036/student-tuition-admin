"use client";

import React from "react";
import { Subject, Teacher } from "@/lib/types";
import { LayoutGrid, List, RotateCcw, Search, Users, X } from "lucide-react";

export type StatusCapacityFilter =
  | "ALL"
  | "active"
  | "closed"
  | "full"
  | "crowded"
  | "crowded_or_full"
  | "available"
  | "missing_teacher";

export type SortMode = "name_asc" | "students_desc" | "load_desc" | "newest";

export interface ClassSummaryCounts {
  total: number;
  activeCount: number;
  closedCount: number;
  totalEnrolled: number;
  crowdedOrFullCount: number;
  missingTeacherCount: number;
}

interface ClassFilterBarProps {
  summary: ClassSummaryCounts;
  crowdedThreshold: number;
  searchQuery: string;
  selectedSubjectFilter: string;
  selectedTeacherFilter: string;
  statusCapacityFilter: StatusCapacityFilter;
  sortMode: SortMode;
  viewMode: "table" | "grid";
  hasActiveFilter: boolean;
  subjects: Subject[];
  teachers: Teacher[];
  onSearchChange: (val: string) => void;
  onSubjectChange: (val: string) => void;
  onTeacherChange: (val: string) => void;
  onStatusCapacityChange: (val: StatusCapacityFilter) => void;
  onSortChange: (val: SortMode) => void;
  onViewModeChange: (mode: "table" | "grid") => void;
  onResetFilters: () => void;
}

/** Thanh 4 thẻ KPI lọc nhanh và bộ lọc tìm kiếm/sắp xếp đa tiêu chí cho danh sách lớp học. */
export const ClassFilterBar: React.FC<ClassFilterBarProps> = ({
  summary,
  crowdedThreshold,
  searchQuery,
  selectedSubjectFilter,
  selectedTeacherFilter,
  statusCapacityFilter,
  sortMode,
  viewMode,
  hasActiveFilter,
  subjects,
  teachers,
  onSearchChange,
  onSubjectChange,
  onTeacherChange,
  onStatusCapacityChange,
  onSortChange,
  onViewModeChange,
  onResetFilters,
}) => {
  const selectClass =
    "px-2.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none cursor-pointer";

  return (
    <>
      <div className="px-4 sm:px-6 pt-4 grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={onResetFilters}
          className={`text-left p-3.5 rounded-2xl border transition cursor-pointer ${
            statusCapacityFilter === "ALL" && !hasActiveFilter
              ? "border-indigo-300 dark:border-indigo-800 bg-indigo-50/40 dark:bg-indigo-950/20"
              : "border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700"
          }`}
        >
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Tổng số lớp
          </div>
          <div className="text-xl font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
            {summary.total}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            {summary.activeCount} đang mở · {summary.closedCount} đã đóng
          </div>
        </button>

        <div className="p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1">
            <Users className="w-3.5 h-3.5 text-indigo-500" /> Học viên xếp lớp
          </div>
          <div className="text-xl font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
            {summary.totalEnrolled}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Đang theo học / bảo lưu
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            onStatusCapacityChange(
              statusCapacityFilter === "crowded_or_full" ? "ALL" : "crowded_or_full"
            )
          }
          className={`text-left p-3.5 rounded-2xl border transition cursor-pointer ${
            statusCapacityFilter === "crowded_or_full"
              ? "border-rose-400 dark:border-rose-700 bg-rose-50/50 dark:bg-rose-950/30 ring-2 ring-rose-500/20"
              : "border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-rose-300 dark:hover:border-rose-800"
          }`}
        >
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Quá tải / Sắp đầy
          </div>
          <div
            className={`text-xl font-bold mt-0.5 tabular-nums ${
              summary.crowdedOrFullCount > 0
                ? "text-rose-600 dark:text-rose-400"
                : "text-slate-900 dark:text-white"
            }`}
          >
            {summary.crowdedOrFullCount}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Lớp có ca ≥ {crowdedThreshold}% sĩ số
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            onStatusCapacityChange(
              statusCapacityFilter === "missing_teacher" ? "ALL" : "missing_teacher"
            )
          }
          className={`text-left p-3.5 rounded-2xl border transition cursor-pointer ${
            statusCapacityFilter === "missing_teacher"
              ? "border-amber-400 dark:border-amber-700 bg-amber-50/50 dark:bg-amber-950/30 ring-2 ring-amber-500/20"
              : "border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-amber-300 dark:hover:border-amber-800"
          }`}
        >
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Cần phân công GV
          </div>
          <div
            className={`text-xl font-bold mt-0.5 tabular-nums ${
              summary.missingTeacherCount > 0
                ? "text-amber-600 dark:text-amber-400"
                : "text-slate-900 dark:text-white"
            }`}
          >
            {summary.missingTeacherCount}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Chưa gán hoặc thiếu GV
          </div>
        </button>
      </div>

      <div className="px-4 sm:px-6 py-3.5 flex flex-col lg:flex-row lg:items-center gap-2.5 border-b border-slate-200/80 dark:border-slate-800">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Tìm tên lớp, mã lớp, phòng, giáo viên..."
            className="w-full pl-9 pr-8 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:ring-2 focus:ring-indigo-500 outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              aria-label="Xóa từ khóa"
              className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={selectedSubjectFilter}
            onChange={(e) => onSubjectChange(e.target.value)}
            className={selectClass}
          >
            <option value="ALL">Tất cả bộ môn</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <select
            value={selectedTeacherFilter}
            onChange={(e) => onTeacherChange(e.target.value)}
            className={`${selectClass} max-w-[170px]`}
          >
            <option value="ALL">Tất cả giáo viên</option>
            {teachers.map((tc) => (
              <option key={tc.id} value={tc.id}>
                {tc.name}
              </option>
            ))}
          </select>

          <select
            value={statusCapacityFilter}
            onChange={(e) => onStatusCapacityChange(e.target.value as StatusCapacityFilter)}
            className={selectClass}
          >
            <option value="ALL">Mọi trạng thái &amp; tải</option>
            <option value="active">Đang mở</option>
            <option value="closed">Đã đóng</option>
            <option value="crowded_or_full">Quá tải / Sắp đầy</option>
            <option value="full">Đầy ca (100%)</option>
            <option value="crowded">Sắp đầy (≥ {crowdedThreshold}%)</option>
            <option value="available">Còn chỗ trống</option>
            <option value="missing_teacher">Cần phân công GV</option>
          </select>

          <select
            value={sortMode}
            onChange={(e) => onSortChange(e.target.value as SortMode)}
            className={selectClass}
          >
            <option value="name_asc">Tên A → Z</option>
            <option value="students_desc">Đông học viên nhất</option>
            <option value="load_desc">Tải ca cao nhất</option>
            <option value="newest">Mới nhất</option>
          </select>

          <div className="flex items-center p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => onViewModeChange("table")}
              title="Xem dạng bảng gọn"
              className={`p-1.5 rounded-lg transition cursor-pointer ${
                viewMode === "table"
                  ? "bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs"
                  : "text-slate-500 dark:text-slate-400"
              }`}
            >
              <List className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange("grid")}
              title="Xem dạng thẻ gọn"
              className={`p-1.5 rounded-lg transition cursor-pointer ${
                viewMode === "grid"
                  ? "bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs"
                  : "text-slate-500 dark:text-slate-400"
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
          </div>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={onResetFilters}
              className="px-2.5 py-2 text-xs font-bold rounded-xl text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 transition flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Đặt lại</span>
            </button>
          )}
        </div>
      </div>
    </>
  );
};
