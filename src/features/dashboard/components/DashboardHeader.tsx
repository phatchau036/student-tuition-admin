"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  Inbox,
  KeyRound,
  LogOut,
  Menu,
  Moon,
  Plus,
  Sparkles,
  Sun,
  UserCircle2,
} from "lucide-react";
import { MonthFormat, SchoolAdmin } from "@/lib/types";
import { getCurrentMonthStr } from "@/lib/tuition";
import type { Translations } from "@/lib/i18n";
import { MonthPicker } from "@/components/ui/MonthPicker";

export interface DashboardSchoolBranch {
  id: string;
  name: string;
  code: string;
  address?: string;
  phone?: string;
  map_embed_url?: string;
  active_student_count?: number;
  teacher_count?: number;
}

interface DashboardHeaderProps {
  t: Translations;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  adminUser: SchoolAdmin | null;
  hasPerm: (permKey: string) => boolean;
  sectionTitle: string;
  sectionSubtitle: string;
  onOpenMobileMenu: () => void;
  selectedMonth: string;
  onSelectMonth: (month: string) => void;
  monthFormat: MonthFormat;
  showMonthPicker?: boolean;
  parentFeedbackUnreadCount: number;
  onOpenParentInbox: () => void;
  onOpenAiAssistant: () => void;
  onOpenAddStudentModal: () => void;
  onOpenChangePassword: () => void;
  onLogout: () => void;
}

export const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  t,
  theme,
  onToggleTheme,
  adminUser,
  hasPerm,
  sectionTitle,
  sectionSubtitle,
  onOpenMobileMenu,
  selectedMonth,
  onSelectMonth,
  monthFormat,
  showMonthPicker = true,
  parentFeedbackUnreadCount,
  onOpenParentInbox,
  onOpenAiAssistant,
  onOpenAddStudentModal,
  onOpenChangePassword,
  onLogout,
}) => {
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!accountOpen) return;
    const onOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (accountRef.current && !accountRef.current.contains(target)) setAccountOpen(false);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAccountOpen(false);
      }
    };
    window.addEventListener("mousedown", onOutside);
    window.addEventListener("keydown", onEsc);
    return () => {
      window.removeEventListener("mousedown", onOutside);
      window.removeEventListener("keydown", onEsc);
    };
  }, [accountOpen]);

  const initialName = (adminUser?.full_name || adminUser?.username || "A").charAt(0).toUpperCase();

  return (
    <header className="sticky top-0 z-20 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800">
      <div className="px-3 sm:px-6 h-14 flex items-center justify-between gap-2 sm:gap-4">
        {/* Left: Mobile drawer trigger & Current Workspace Title */}
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Mở menu điều hướng"
            className="lg:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <Menu className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight truncate">
              {sectionTitle}
            </h1>
            <p className="hidden md:block text-xs text-slate-500 dark:text-slate-400 truncate">
              {sectionSubtitle}
            </p>
          </div>
        </div>

        {/* Right: Period Controls, Primary CTA, AI, Inbox, Account */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Compact Period Selector */}
          {showMonthPicker && (
            <div className="hidden sm:flex items-center">
              <MonthPicker
                value={selectedMonth}
                onChange={onSelectMonth}
                monthFormat={monthFormat}
              />
            </div>
          )}

          {hasPerm("students.create") && (
            <button
              type="button"
              onClick={onOpenAddStudentModal}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition cursor-pointer"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span className="hidden md:inline">{t.add_student || "Thêm học sinh"}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenAiAssistant}
            title="Trợ lý AI quản trị cơ sở"
            className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/80 text-slate-700 dark:text-slate-200 text-xs font-semibold transition cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
            <span className="hidden xl:inline">Trợ lý AI</span>
          </button>

          {hasPerm("settings.manage") && (
            <button
              type="button"
              onClick={onOpenParentInbox}
              title="Hộp thư góp ý từ Phụ huynh"
              className="relative p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/80 text-slate-700 dark:text-slate-200 transition cursor-pointer"
            >
              <Inbox className="w-4 h-4" />
              {parentFeedbackUnreadCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
                  {parentFeedbackUnreadCount > 9 ? "9+" : parentFeedbackUnreadCount}
                </span>
              )}
            </button>
          )}

          {/* Account Menu */}
          <div className="relative" ref={accountRef}>
            <button
              type="button"
              onClick={() => setAccountOpen((p) => !p)}
              className="flex items-center gap-2 pl-1.5 pr-2 py-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/80 transition cursor-pointer"
            >
              <div className="w-7 h-7 rounded-lg bg-indigo-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                {initialName}
              </div>
              <span className="hidden xl:block text-xs font-semibold text-slate-700 dark:text-slate-200 max-w-[120px] truncate">
                {adminUser?.full_name || adminUser?.username || "Quản trị"}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            {accountOpen && (
              <div className="absolute right-0 top-full mt-2 w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-2 space-y-1.5 z-50 ui-scale-in">
                <div className="px-2.5 py-2 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2.5">
                  <UserCircle2 className="w-8 h-8 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {adminUser?.full_name || adminUser?.username}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {adminUser?.is_owner === 1
                        ? "Chủ cơ sở (Toàn quyền)"
                        : adminUser?.role_name || "Nhân sự cơ sở"}
                    </p>
                  </div>
                </div>

                <div className="px-2.5 py-1 flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                    {theme === "dark" ? (
                      <Moon className="w-3.5 h-3.5" />
                    ) : (
                      <Sun className="w-3.5 h-3.5" />
                    )}
                    Giao diện
                  </span>
                  <button
                    type="button"
                    onClick={onToggleTheme}
                    className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    {theme === "dark" ? "Tối" : "Sáng"}
                  </button>
                </div>

                <div className="border-t border-slate-100 dark:border-slate-800 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      onOpenChangePassword();
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5 text-slate-400" />
                    <span>Đổi mật khẩu cá nhân</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      onLogout();
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Đăng xuất</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Compact Period Strip (< sm) */}
      {showMonthPicker && (
        <div className="sm:hidden px-3 py-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50/60 dark:bg-slate-900">
          <MonthPicker
            value={selectedMonth}
            onChange={onSelectMonth}
            monthFormat={monthFormat}
            className="flex-1"
          />
          <button
            type="button"
            onClick={() => onSelectMonth(getCurrentMonthStr())}
            className="px-2.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
          >
            Tháng này
          </button>
        </div>
      )}
    </header>
  );
};
