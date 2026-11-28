"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AppLanguage, SchoolAdmin } from "@/lib/types";
import type { Translations } from "@/lib/i18n";
import {
  BookOpen,
  Building2,
  ChevronDown,
  Plus,
  SlidersHorizontal,
  ChevronRight,
  Sparkles,
  ShieldCheck,
  Layers,
  CheckCircle2,
  CalendarCheck,
  History,
  BarChart3,
  MessageSquare,
  Upload,
  Download,
  Settings,
  Info,
  GraduationCap,
  ExternalLink,
  Users,
  Sun,
  Moon,
  Globe,
  LogOut,
} from "lucide-react";

export interface DashboardSchoolBranch {
  id: string;
  name: string;
  code: string;
  address?: string;
  phone?: string;
  active_student_count?: number;
  teacher_count?: number;
}

interface DashboardHeaderProps {
  t: Translations;
  language: AppLanguage;
  onLanguageChange: (lang: AppLanguage) => void;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  adminUser: SchoolAdmin | null;
  hasPerm: (permKey: string) => boolean;
  currentSchool: DashboardSchoolBranch | null;
  availableSchools: DashboardSchoolBranch[];
  onSwitchBranch: (school: DashboardSchoolBranch) => void;
  onOpenCreateBranch: () => void;
  totalPendingMakeups: number;
  classesCount: number;
  unpaidCount: number;
  onOpenAiAssistant: () => void;
  onOpenStaffModal: () => void;
  onOpenClassModal: () => void;
  onOpenDailyAttendanceModal: () => void;
  onOpenMakeupModal: () => void;
  onOpenStatusLogModal: () => void;
  onOpenMonthlySummaryModal: () => void;
  onOpenTuitionQueueModal: () => void;
  onOpenExcelImportModal: () => void;
  onExportExcel: () => void;
  onOpenSettingsModal: () => void;
  onOpenAppInfoModal: () => void;
  onOpenAddStudentModal: () => void;
  onLogout: () => void;
}

export const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  t,
  language,
  onLanguageChange,
  theme,
  onToggleTheme,
  adminUser,
  hasPerm,
  currentSchool,
  availableSchools,
  onSwitchBranch,
  onOpenCreateBranch,
  totalPendingMakeups,
  classesCount,
  unpaidCount,
  onOpenAiAssistant,
  onOpenStaffModal,
  onOpenClassModal,
  onOpenDailyAttendanceModal,
  onOpenMakeupModal,
  onOpenStatusLogModal,
  onOpenMonthlySummaryModal,
  onOpenTuitionQueueModal,
  onOpenExcelImportModal,
  onExportExcel,
  onOpenSettingsModal,
  onOpenAppInfoModal,
  onOpenAddStudentModal,
  onLogout,
}) => {
  const [isBranchDropdownOpen, setIsBranchDropdownOpen] = useState(false);
  const [isManagementMenuOpen, setIsManagementMenuOpen] = useState(false);
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 shadow-xs">
      <div className="max-w-[1600px] mx-auto px-3 sm:px-6 py-2.5 flex items-center justify-between gap-2 sm:gap-4">
        {/* Logo & School Badge */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-indigo-500 flex items-center justify-center text-white shadow-md shadow-indigo-600/25 shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <h1 className="hidden sm:block text-base font-black text-slate-900 dark:text-white tracking-tight whitespace-nowrap">
                {t.school_portal}
              </h1>
              {currentSchool && (
                <div className="relative min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      setIsBranchDropdownOpen(!isBranchDropdownOpen);
                      setIsManagementMenuOpen(false);
                      setIsAccountMenuOpen(false);
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full text-xs font-black bg-indigo-50 hover:bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:hover:bg-indigo-900/60 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/80 transition cursor-pointer shadow-2xs group max-w-[190px] sm:max-w-none"
                    title="Bấm để chuyển đổi chi nhánh hoặc tạo thêm chi nhánh mới"
                  >
                    <Building2 className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                    <span className="max-w-[90px] sm:max-w-[170px] truncate">
                      {currentSchool.name}
                    </span>
                    <span className="hidden sm:inline font-mono text-[10px] bg-indigo-200/60 dark:bg-indigo-900 px-1.5 py-0.2 rounded-md font-bold shrink-0">
                      {currentSchool.code}
                    </span>
                    <ChevronDown
                      className={`w-3 h-3 text-indigo-400 group-hover:text-indigo-600 transition-transform shrink-0 ${isBranchDropdownOpen ? "rotate-180" : ""}`}
                    />
                  </button>

                  {/* Branch Switcher Dropdown Menu */}
                  {isBranchDropdownOpen && (
                    <div
                      className="absolute left-0 top-full mt-2 w-72 sm:w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl z-50 p-2 space-y-1.5 animate-in fade-in zoom-in-95"
                      onMouseLeave={() => setIsBranchDropdownOpen(false)}
                    >
                      <div className="px-3 py-1.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                        <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                          <Building2 className="w-3.5 h-3.5 text-indigo-500" />
                          Mạng Lưới Chi Nhánh ({availableSchools.length || 1})
                        </span>
                        <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/80 px-2 py-0.5 rounded-md">
                          Dùng chung tài khoản
                        </span>
                      </div>

                      {/* List of branches */}
                      <div className="max-h-60 overflow-y-auto space-y-1 pr-0.5">
                        {(availableSchools.length > 0
                          ? availableSchools
                          : currentSchool
                            ? [currentSchool]
                            : []
                        ).map((school) => {
                          const isCurrent = currentSchool.id === school.id;
                          return (
                            <button
                              key={school.id}
                              type="button"
                              onClick={() => {
                                setIsBranchDropdownOpen(false);
                                onSwitchBranch(school);
                              }}
                              className={`w-full flex items-center justify-between p-2.5 rounded-xl text-left transition cursor-pointer ${
                                isCurrent
                                  ? "bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/80 text-indigo-900 dark:text-indigo-200 font-black shadow-2xs"
                                  : "hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300 font-semibold"
                              }`}
                            >
                              <div className="space-y-0.5 min-w-0 pr-2">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-xs truncate">{school.name}</span>
                                  <span className="text-[10px] font-mono px-1 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 font-bold shrink-0">
                                    {school.code}
                                  </span>
                                </div>
                                {school.address && (
                                  <p className="text-[10px] text-slate-400 truncate">
                                    {school.address}
                                  </p>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {school.active_student_count !== undefined && (
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                                    {school.active_student_count} HS
                                  </span>
                                )}
                                {isCurrent && (
                                  <span className="w-4 h-4 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[10px]">
                                    ✓
                                  </span>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {/* Create new branch button */}
                      {(adminUser?.is_owner === 1 || hasPerm("settings.manage")) && (
                        <div className="pt-1.5 border-t border-slate-100 dark:border-slate-800">
                          <button
                            type="button"
                            onClick={() => {
                              setIsBranchDropdownOpen(false);
                              onOpenCreateBranch();
                            }}
                            className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 text-white text-xs font-bold shadow-md shadow-indigo-600/20 transition cursor-pointer active:scale-98"
                          >
                            <Plus className="w-4 h-4" />
                            <span>+ Thêm Chi Nhánh / Cơ Sở Mới</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
            <p className="hidden sm:block text-[11px] text-slate-500 dark:text-slate-400">
              {t.app_subtitle}
            </p>
          </div>
        </div>

        {/* Action Bar */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Menu Quản Lý Nghiệp Vụ Tập Trung (Consolidated Management Menu) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setIsManagementMenuOpen(!isManagementMenuOpen);
                setIsAccountMenuOpen(false);
                setIsBranchDropdownOpen(false);
              }}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition shadow-2xs shrink-0 cursor-pointer"
              title={t.branch_operations}
            >
              <SlidersHorizontal className="w-4 h-4 text-indigo-500" />
              <span className="hidden sm:inline">{t.branch_operations}</span>
              {totalPendingMakeups > 0 && (
                <span className="w-4 h-4 rounded-full bg-amber-500 text-white text-[10px] font-black flex items-center justify-center animate-pulse ml-0.5">
                  {totalPendingMakeups}
                </span>
              )}
              <ChevronRight
                className={`w-3.5 h-3.5 text-slate-400 transition-transform ${isManagementMenuOpen ? "rotate-90" : ""}`}
              />
            </button>

            {isManagementMenuOpen && (
              <div
                className="absolute right-0 top-full mt-2 w-72 max-h-[calc(100vh-90px)] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl z-50 p-1.5 space-y-1 animate-in fade-in zoom-in-95"
                onMouseLeave={() => setIsManagementMenuOpen(false)}
              >
                {/* Trợ lý AI */}
                <button
                  onClick={() => {
                    setIsManagementMenuOpen(false);
                    onOpenAiAssistant();
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 text-xs font-semibold rounded-xl text-purple-700 dark:text-purple-300 hover:bg-purple-50 dark:hover:bg-purple-950/40 transition text-left cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    <span>Trợ Lý AI</span>
                  </span>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300">
                    Hỏi đáp
                  </span>
                </button>

                <div className="my-1 border-t border-slate-100 dark:border-slate-800" />

                {/* Quản lý Nhân sự: Giáo viên, Nhân viên & Phân quyền */}
                {(hasPerm("staff.manage") || hasPerm("teachers.manage")) && (
                  <button
                    onClick={() => {
                      setIsManagementMenuOpen(false);
                      onOpenStaffModal();
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 text-xs font-semibold rounded-xl text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition text-left cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-indigo-600" />
                      <span>Tài Khoản & Phân Quyền</span>
                    </span>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300">
                      Nhân sự
                    </span>
                  </button>
                )}

                {/* Quản lý Lớp học & Sĩ số */}
                {hasPerm("classes.manage") && (
                  <button
                    onClick={() => {
                      setIsManagementMenuOpen(false);
                      onOpenClassModal();
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 text-xs font-semibold rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition text-left cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Layers className="w-4 h-4 text-emerald-600" />
                      <span>Quản Lý Lớp Học</span>
                    </span>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                      {classesCount} lớp
                    </span>
                  </button>
                )}

                {/* Điểm danh & Sổ bài học */}
                {(hasPerm("attendance.manage") || hasPerm("makeups.manage")) && (
                  <button
                    onClick={() => {
                      setIsManagementMenuOpen(false);
                      onOpenDailyAttendanceModal();
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 text-xs font-semibold rounded-xl text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition text-left cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>Điểm Danh & Sổ Bài Học</span>
                    </span>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                      Hôm nay
                    </span>
                  </button>
                )}

                {hasPerm("makeups.manage") && (
                  <button
                    onClick={() => {
                      setIsManagementMenuOpen(false);
                      onOpenMakeupModal();
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 text-xs font-semibold rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition text-left cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <CalendarCheck className="w-4 h-4 text-amber-600" />
                      <span>Báo Nghỉ & Quỹ Giờ Bù</span>
                    </span>
                    {totalPendingMakeups > 0 && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                        {totalPendingMakeups} ca chờ
                      </span>
                    )}
                  </button>
                )}

                {hasPerm("students.status") && (
                  <button
                    onClick={() => {
                      setIsManagementMenuOpen(false);
                      onOpenStatusLogModal();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition text-left cursor-pointer"
                  >
                    <History className="w-4 h-4 text-indigo-600" />
                    <span>{t.status_log}</span>
                  </button>
                )}

                {hasPerm("revenue.reports") && (
                  <button
                    onClick={() => {
                      setIsManagementMenuOpen(false);
                      onOpenMonthlySummaryModal();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition text-left cursor-pointer"
                  >
                    <BarChart3 className="w-4 h-4 text-emerald-600" />
                    <span>{t.monthly_summary}</span>
                  </button>
                )}

                {(hasPerm("tuition.remind") || hasPerm("tuition.view")) && (
                  <button
                    onClick={() => {
                      setIsManagementMenuOpen(false);
                      onOpenTuitionQueueModal();
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 text-xs font-semibold rounded-xl text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition text-left cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <MessageSquare className="w-4 h-4 text-blue-600" />
                      <span>Hàng Đợi Nhắc Học Phí</span>
                    </span>
                    {unpaidCount > 0 && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                        {unpaidCount}
                      </span>
                    )}
                  </button>
                )}

                {hasPerm("students.excel") && (
                  <>
                    <div className="my-1 border-t border-slate-100 dark:border-slate-800" />

                    {/* Smart Excel Import */}
                    <button
                      onClick={() => {
                        setIsManagementMenuOpen(false);
                        onOpenExcelImportModal();
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-xl text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition text-left cursor-pointer"
                    >
                      <Upload className="w-4 h-4 text-emerald-600" />
                      <span>{t.excel_import_btn}</span>
                    </button>

                    {/* Export Excel */}
                    <button
                      onClick={() => {
                        setIsManagementMenuOpen(false);
                        onExportExcel();
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-xl text-indigo-700 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition text-left cursor-pointer"
                    >
                      <Download className="w-4 h-4 text-indigo-600" />
                      <span>{t.excel_export_btn}</span>
                    </button>
                  </>
                )}

                <div className="my-1 border-t border-slate-100 dark:border-slate-800" />

                {hasPerm("settings.manage") && (
                  <button
                    onClick={() => {
                      setIsManagementMenuOpen(false);
                      onOpenSettingsModal();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition text-left cursor-pointer"
                  >
                    <Settings className="w-4 h-4 text-slate-500" />
                    <span>{t.settings}</span>
                  </button>
                )}

                <button
                  onClick={() => {
                    setIsManagementMenuOpen(false);
                    onOpenAppInfoModal();
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition text-left cursor-pointer"
                >
                  <Info className="w-4 h-4 text-indigo-600" />
                  <span>{t.app_info_feedback}</span>
                </button>

                {/* Cổng truy cập nhanh */}
                <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                <div className="px-3 pt-1 pb-0.5 text-[9.5px] font-black uppercase tracking-wider text-slate-400">
                  Cổng truy cập nhanh
                </div>
                <Link
                  href="/giao-vien"
                  onClick={() => setIsManagementMenuOpen(false)}
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-xl text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 hover:text-indigo-700 dark:hover:text-indigo-300 transition text-left cursor-pointer"
                >
                  <GraduationCap className="w-4 h-4 text-indigo-600" />
                  <span>{t.teacher_portal}</span>
                  <ExternalLink className="w-3 h-3 ml-auto text-slate-400" />
                </Link>
                <Link
                  href="/"
                  onClick={() => setIsManagementMenuOpen(false)}
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-xl text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:text-emerald-700 dark:hover:text-emerald-300 transition text-left cursor-pointer"
                >
                  <Users className="w-4 h-4 text-emerald-600" />
                  <span>{t.parent_portal}</span>
                  <ExternalLink className="w-3 h-3 ml-auto text-slate-400" />
                </Link>
              </div>
            )}
          </div>

          {/* Add Student Primary Action */}
          {hasPerm("students.create") && (
            <button
              onClick={onOpenAddStudentModal}
              className="flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 text-xs font-black rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98] text-white shadow-md shadow-indigo-600/25 transition shrink-0 cursor-pointer"
              title={t.add_student}
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span className="hidden sm:inline">{t.add_student}</span>
            </button>
          )}

          {/* Menu Tài Khoản & Tùy Chọn */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setIsAccountMenuOpen(!isAccountMenuOpen);
                setIsManagementMenuOpen(false);
                setIsBranchDropdownOpen(false);
              }}
              className="flex items-center gap-1.5 sm:gap-2 pl-1.5 pr-1.5 sm:pr-2.5 py-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 transition shadow-2xs shrink-0 cursor-pointer"
              title={`Tài khoản & tùy chọn • ${
                adminUser
                  ? `${adminUser.full_name || adminUser.username} (${adminUser.username})`
                  : "Quản trị viên"
              }`}
            >
              <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-indigo-600 to-indigo-500 text-white flex items-center justify-center font-black text-[11px] shadow-2xs shrink-0">
                {(adminUser?.full_name || adminUser?.username || "Q")
                  .trim()
                  .charAt(0)
                  .toUpperCase()}
              </div>
              <div className="hidden sm:flex flex-col text-left leading-tight max-w-[120px]">
                <span className="font-extrabold text-slate-800 dark:text-slate-100 text-[11px] truncate">
                  {adminUser?.full_name || adminUser?.username || "Quản trị viên"}
                </span>
                <span
                  className={`text-[9.5px] font-bold truncate ${
                    adminUser?.is_owner === 1
                      ? "text-amber-600 dark:text-amber-400"
                      : "text-indigo-600 dark:text-indigo-400"
                  }`}
                >
                  {adminUser?.is_owner === 1 ? "👑 Chủ Cơ Sở" : adminUser?.role_name || "Nhân viên"}
                </span>
              </div>
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                  isAccountMenuOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {isAccountMenuOpen && (
              <div
                className="absolute right-0 top-full mt-2 w-72 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl z-50 overflow-hidden animate-in fade-in zoom-in-95"
                onMouseLeave={() => setIsAccountMenuOpen(false)}
              >
                {/* Thông tin tài khoản */}
                <div className="px-3 py-3 bg-slate-50/80 dark:bg-slate-950/40 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 to-indigo-500 text-white flex items-center justify-center font-black text-sm shadow-sm shrink-0">
                      {(adminUser?.full_name || adminUser?.username || "Q")
                        .trim()
                        .charAt(0)
                        .toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="font-black text-xs text-slate-900 dark:text-white truncate">
                        {adminUser?.full_name || adminUser?.username || "Quản trị viên"}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                        @{adminUser?.username || "admin"} ·{" "}
                        <span
                          className={
                            adminUser?.is_owner === 1
                              ? "text-amber-600 dark:text-amber-400 font-bold"
                              : "text-indigo-600 dark:text-indigo-400 font-bold"
                          }
                        >
                          {adminUser?.is_owner === 1
                            ? "Chủ Cơ Sở (Toàn quyền)"
                            : adminUser?.role_name || "Nhân viên"}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Chuyển giao diện Sáng / Tối */}
                <div className="px-3 py-2.5 border-b border-slate-100 dark:border-slate-800">
                  <div className="text-[9.5px] font-black uppercase tracking-wider text-slate-400 mb-1.5 flex items-center gap-1">
                    <Sun className="w-3 h-3" />
                    Giao diện
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (theme === "dark") onToggleTheme();
                      }}
                      className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg border text-[10.5px] font-bold transition cursor-pointer ${
                        theme === "light"
                          ? "bg-indigo-50 dark:bg-indigo-950/50 border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300"
                          : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700"
                      }`}
                    >
                      <Sun className="w-3.5 h-3.5" />
                      Sáng
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (theme === "light") onToggleTheme();
                      }}
                      className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg border text-[10.5px] font-bold transition cursor-pointer ${
                        theme === "dark"
                          ? "bg-indigo-50 dark:bg-indigo-950/50 border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300"
                          : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700"
                      }`}
                    >
                      <Moon className="w-3.5 h-3.5" />
                      Tối
                    </button>
                  </div>
                </div>

                {/* Chọn ngôn ngữ giao diện */}
                <div className="px-3 py-2.5 border-b border-slate-100 dark:border-slate-800">
                  <div className="text-[9.5px] font-black uppercase tracking-wider text-slate-400 mb-1.5 flex items-center gap-1">
                    <Globe className="w-3 h-3" />
                    Ngôn ngữ
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {[
                      { code: "vi" as AppLanguage, flag: "🇻🇳", label: "VI" },
                      { code: "en" as AppLanguage, flag: "🇬🇧", label: "EN" },
                      { code: "zh" as AppLanguage, flag: "🇨🇳", label: "ZH" },
                      { code: "ja" as AppLanguage, flag: "🇯🇵", label: "JA" },
                    ].map((lang) => (
                      <button
                        key={lang.code}
                        type="button"
                        onClick={() => onLanguageChange(lang.code)}
                        className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-lg border text-[9.5px] font-bold transition cursor-pointer ${
                          language === lang.code
                            ? "bg-indigo-50 dark:bg-indigo-950/50 border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300"
                            : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700"
                        }`}
                        title={`Chuyển sang ${lang.label}`}
                      >
                        <span className="text-sm leading-none">{lang.flag}</span>
                        <span>{lang.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Đăng xuất */}
                <div className="p-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setIsAccountMenuOpen(false);
                      onLogout();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition text-left cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>{t.logout}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
