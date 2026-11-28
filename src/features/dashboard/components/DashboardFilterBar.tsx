"use client";

import React, { useState } from "react";
import { Student, Subject, ClassRoom, Teacher, LevelSurcharge, TimeSlot } from "@/lib/types";
import { formatTimeSlotLabel } from "@/lib/tuition";
import type { Translations } from "@/lib/i18n";
import {
  Users,
  CalendarCheck,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  PauseCircle,
  Search,
  X,
  Filter,
} from "lucide-react";

interface DashboardFilterBarProps {
  t: Translations;
  mainViewMode: "table" | "schedule_matrix";
  onMainViewModeChange: (mode: "table" | "schedule_matrix") => void;
  canConsultSchedule: boolean;
  onOpenAvailabilityModal: () => void;
  canViewTuition: boolean;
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
  selectedSlotFilter: string;
  onSlotFilterChange: (val: string) => void;
  subjects: Subject[];
  classes: ClassRoom[];
  teachers: Teacher[];
  levels: LevelSurcharge[];
  timeSlots: TimeSlot[];
}

export const DashboardFilterBar: React.FC<DashboardFilterBarProps> = ({
  t,
  mainViewMode,
  onMainViewModeChange,
  canConsultSchedule,
  onOpenAvailabilityModal,
  canViewTuition,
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
  selectedSlotFilter,
  onSlotFilterChange,
  subjects,
  classes,
  teachers,
  levels,
  timeSlots,
}) => {
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  return (
    <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-3">
      {/* Top Switcher: Bảng Danh Sách vs Sơ Đồ Lớp Học với viên thuốc trượt mềm mại */}
      <div className="pb-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 flex-wrap">
        <div className="relative p-1 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center text-xs font-bold w-full sm:w-[480px] overflow-hidden select-none">
          {/* Sliding Pill Background Indicator */}
          <div
            className="absolute top-1 bottom-1 rounded-xl bg-indigo-600 shadow-sm transition-all duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] pointer-events-none"
            style={{
              left: mainViewMode === "table" ? "4px" : "calc(50% + 2px)",
              width: "calc(50% - 6px)",
            }}
          />

          <button
            type="button"
            onClick={() => onMainViewModeChange("table")}
            className={`relative z-10 flex-1 px-4 py-2 rounded-xl transition-colors duration-200 flex items-center justify-center gap-2 cursor-pointer ${
              mainViewMode === "table"
                ? "text-white font-black"
                : "text-slate-600 dark:text-slate-300 hover:text-slate-900"
            }`}
          >
            <Users className="w-4 h-4" />
            <span>📋 Bảng Danh Sách Học Sinh</span>
          </button>

          <button
            type="button"
            onClick={() => onMainViewModeChange("schedule_matrix")}
            className={`relative z-10 flex-1 px-4 py-2 rounded-xl transition-colors duration-200 flex items-center justify-center gap-2 cursor-pointer ${
              mainViewMode === "schedule_matrix"
                ? "text-white font-black"
                : "text-slate-600 dark:text-slate-300 hover:text-slate-900"
            }`}
          >
            <CalendarCheck className="w-4 h-4" />
            <span>📅 Sơ Đồ Lớp Học (Theo Thầy Cô & Giờ)</span>
          </button>
        </div>

        {mainViewMode === "schedule_matrix" && (
          <div className="flex items-center gap-2 flex-wrap">
            {canConsultSchedule && (
              <button
                type="button"
                onClick={onOpenAvailabilityModal}
                className="text-xs font-bold px-3 py-1.5 rounded-xl border border-amber-200 dark:border-amber-800/80 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 text-amber-900 dark:text-amber-300 flex items-center gap-1.5 transition cursor-pointer active:scale-95 shadow-2xs"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                <span>⚡ Tư Vấn Ca Trống</span>
              </button>
            )}
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/60 px-3 py-1.5 rounded-xl border border-slate-200/80 dark:border-slate-700/80 hidden sm:inline-flex items-center gap-1.5">
              <CalendarCheck className="w-3.5 h-3.5 text-indigo-500" />
              <span>Lưới 7 ngày toàn tuần đồng bộ, nhấn vào ô trống để thêm nhanh</span>
            </span>
          </div>
        )}
      </div>

      {mainViewMode === "table" && (
        <div className="flex flex-col lg:flex-row items-center justify-between gap-3">
          {/* Quick Status Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto w-full lg:w-auto pb-1 lg:pb-0 text-xs font-bold scrollbar-none">
            <button
              type="button"
              onClick={() => {
                onStatusFilterChange("all");
                onPaymentFilterChange("all");
              }}
              className={`px-3 py-1.5 rounded-xl transition whitespace-nowrap ${
                selectedStatusFilter === "all" && selectedPaymentFilter === "all"
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300"
              }`}
            >
              {t.all_tab} ({students.length})
            </button>

            <button
              type="button"
              onClick={() => {
                onStatusFilterChange("studying");
                onPaymentFilterChange("all");
              }}
              className={`px-3 py-1.5 rounded-xl transition whitespace-nowrap flex items-center gap-1.5 ${
                selectedStatusFilter === "studying" && selectedPaymentFilter === "all"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300"
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span>
                {t.enrolled_tab} (
                {students.filter((s) => (s.status || "studying") === "studying").length})
              </span>
            </button>

            {canViewTuition && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onPaymentFilterChange("unpaid");
                    onStatusFilterChange("all");
                  }}
                  className={`px-3 py-1.5 rounded-xl transition whitespace-nowrap flex items-center gap-1.5 ${
                    selectedPaymentFilter === "unpaid"
                      ? "bg-rose-600 text-white shadow-xs"
                      : "bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300"
                  }`}
                >
                  <AlertCircle className="w-3.5 h-3.5 text-rose-500" />
                  <span>
                    {t.unpaid_tab} ({students.filter((s) => s.payment_status === "unpaid").length})
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onPaymentFilterChange("paid");
                    onStatusFilterChange("all");
                  }}
                  className={`px-3 py-1.5 rounded-xl transition whitespace-nowrap flex items-center gap-1.5 ${
                    selectedPaymentFilter === "paid"
                      ? "bg-indigo-600 text-white shadow-xs"
                      : "bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300"
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                  <span>
                    {t.paid_tab} ({students.filter((s) => s.payment_status === "paid").length})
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
              className={`px-3 py-1.5 rounded-xl transition whitespace-nowrap flex items-center gap-1.5 ${
                selectedStatusFilter === "reserved"
                  ? "bg-amber-600 text-white shadow-xs"
                  : "bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300"
              }`}
            >
              <PauseCircle className="w-3.5 h-3.5 text-amber-500" />
              <span>
                {t.reserved_tab} ({students.filter((s) => s.status === "reserved").length})
              </span>
            </button>
          </div>

          {/* Right Side: Search & Advanced Filters Toggle */}
          <div className="flex items-center gap-2 w-full lg:w-auto">
            <div className="relative flex-1 lg:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
              <input
                type="text"
                placeholder={t.search_input_placeholder}
                value={searchQuery}
                onChange={(e) => onSearchQueryChange(e.target.value)}
                className="w-full pl-9 pr-8 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 focus:bg-white focus:ring-2 focus:ring-indigo-500 outline-none transition"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchQueryChange("")}
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
              className={`px-3 py-2 text-xs font-bold rounded-xl border transition flex items-center gap-1.5 shrink-0 ${
                showAdvancedFilters ||
                selectedTeacherFilter !== "all" ||
                selectedLevelFilter !== "all" ||
                selectedSlotFilter !== "all"
                  ? "bg-indigo-50 border-indigo-200 text-indigo-700 dark:bg-indigo-950/60 dark:border-indigo-800 dark:text-indigo-300"
                  : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50"
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
              <span>{t.advanced_filter}</span>
              {(selectedTeacherFilter !== "all" ||
                selectedLevelFilter !== "all" ||
                selectedSlotFilter !== "all") && (
                <span className="w-2 h-2 rounded-full bg-indigo-600" />
              )}
            </button>
          </div>
        </div>
      )}

      {/* Advanced Filters Expandable Drawer */}
      {mainViewMode === "table" && showAdvancedFilters && (
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-4 gap-2.5 animate-in fade-in duration-150">
          {/* Filter by Subject */}
          <div>
            <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">
              {t.filter_subject}
            </label>
            <select
              value={selectedSubjectFilter}
              onChange={(e) => onSubjectFilterChange(e.target.value)}
              className="w-full px-3 py-1.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 outline-none"
            >
              <option value="all">{t.filter_all_subjects}</option>
              {subjects.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.name}
                </option>
              ))}
            </select>
          </div>

          {/* Filter by Class */}
          <div>
            <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">
              Lớp học
            </label>
            <select
              value={selectedClassFilter}
              onChange={(e) => onClassFilterChange(e.target.value)}
              className="w-full px-3 py-1.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 outline-none"
            >
              <option value="all">-- Tất cả lớp ({classes.length}) --</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.room ? `(${c.room})` : ""}
                </option>
              ))}
            </select>
          </div>

          {/* Filter by Teacher */}
          <div>
            <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">
              {t.filter_teacher}
            </label>
            <select
              value={selectedTeacherFilter}
              onChange={(e) => onTeacherFilterChange(e.target.value)}
              className="w-full px-3 py-1.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 outline-none"
            >
              <option value="all">-- {t.filter_all_teachers} --</option>
              {teachers.map((tc) => (
                <option key={tc.id} value={tc.id}>
                  {tc.name}
                </option>
              ))}
            </select>
          </div>

          {/* Filter by Level */}
          <div>
            <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">
              {t.filter_level}
            </label>
            <select
              value={selectedLevelFilter}
              onChange={(e) => onLevelFilterChange(e.target.value)}
              className="w-full px-3 py-1.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 outline-none"
            >
              <option value="all">-- {t.filter_all_levels} --</option>
              {levels.map((lvl) => (
                <option key={lvl.id} value={lvl.id}>
                  {lvl.level_name}
                </option>
              ))}
            </select>
          </div>

          {/* Filter by Slot */}
          <div>
            <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">
              {t.filter_slot}
            </label>
            <select
              value={selectedSlotFilter}
              onChange={(e) => onSlotFilterChange(e.target.value)}
              className="w-full px-3 py-1.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 outline-none"
            >
              <option value="all">-- {t.filter_all_slots} --</option>
              {timeSlots.map((slot) => (
                <option key={slot.id} value={slot.id}>
                  {formatTimeSlotLabel(slot)}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}
    </div>
  );
};
