"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Building2,
  CalendarDays,
  Check,
  ChevronDown,
  ClipboardCheck,
  GraduationCap,
  HelpCircle,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
  Settings2,
  Users,
  Wallet,
  X,
} from "lucide-react";
import type { DashboardSchoolBranch } from "./DashboardHeader";

export type AdminSection = "students" | "schedule" | "operations" | "finance" | "manage";

interface DashboardSidebarProps {
  activeSection: AdminSection;
  onSelectSection: (section: AdminSection) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  currentSchool: DashboardSchoolBranch | null;
  availableSchools: DashboardSchoolBranch[];
  onSwitchBranch: (school: DashboardSchoolBranch) => void;
  onOpenCreateBranch: () => void;
  onOpenEditBranch?: (school: DashboardSchoolBranch) => void;
  onOpenAppInfoModal: () => void;
  hasPerm: (permKey: string) => boolean;
  isOwner: boolean;
  counts: {
    students: number;
    pendingMakeups: number;
    unpaid: number;
  };
}

export const DashboardSidebar: React.FC<DashboardSidebarProps> = ({
  activeSection,
  onSelectSection,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  currentSchool,
  availableSchools,
  onSwitchBranch,
  onOpenCreateBranch,
  onOpenEditBranch,
  onOpenAppInfoModal,
  hasPerm,
  isOwner,
  counts,
}) => {
  const [branchMenuOpen, setBranchMenuOpen] = useState(false);
  const branchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!branchMenuOpen && !mobileOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (branchRef.current && !branchRef.current.contains(e.target as Node)) {
        setBranchMenuOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setBranchMenuOpen(false);
        onCloseMobile();
      }
    };
    window.addEventListener("mousedown", onOutside);
    window.addEventListener("keydown", onEsc);
    return () => {
      window.removeEventListener("mousedown", onOutside);
      window.removeEventListener("keydown", onEsc);
    };
  }, [branchMenuOpen, mobileOpen, onCloseMobile]);

  const navItems: Array<{
    id: AdminSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    visible: boolean;
    badge?: number;
    badgeTone?: "neutral" | "amber" | "rose";
  }> = [
    {
      id: "students",
      label: "Học viên",
      icon: Users,
      visible: true,
      badge: counts.students,
      badgeTone: "neutral",
    },
    {
      id: "schedule",
      label: "Lịch học & Ca trống",
      icon: CalendarDays,
      visible: true,
    },
    {
      id: "operations",
      label: "Điểm danh & Học bù",
      icon: ClipboardCheck,
      visible:
        hasPerm("attendance.manage") || hasPerm("makeups.manage") || hasPerm("students.status"),
      badge: counts.pendingMakeups > 0 ? counts.pendingMakeups : undefined,
      badgeTone: "amber",
    },
    {
      id: "finance",
      label: "Học phí & Thu chi",
      icon: Wallet,
      visible: hasPerm("revenue.reports") || hasPerm("tuition.view") || hasPerm("tuition.remind"),
      badge: counts.unpaid > 0 ? counts.unpaid : undefined,
      badgeTone: "rose",
    },
    {
      id: "manage",
      label: "Quản trị cơ sở",
      icon: Settings2,
      visible:
        hasPerm("classes.manage") ||
        hasPerm("staff.manage") ||
        hasPerm("teachers.manage") ||
        hasPerm("settings.manage"),
    },
  ];

  const renderSidebarBody = (isMobileDrawer: boolean) => {
    const isCompact = !isMobileDrawer && collapsed;
    return (
      <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-r border-slate-200/80 dark:border-slate-800 select-none">
        {/* Brand & Collapse Row */}
        <div className="h-14 px-3.5 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
            {!isCompact && (
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 dark:text-white tracking-tight truncate">
                  EduAdmin
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  Quản trị trung tâm
                </p>
              </div>
            )}
          </div>
          {isMobileDrawer ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Đóng thanh điều hướng"
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              title={isCompact ? "Mở rộng thanh bên" : "Thu gọn thanh bên"}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer shrink-0"
            >
              {isCompact ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          )}
        </div>

        {/* Branch Switcher */}
        <div
          className="p-2.5 border-b border-slate-100 dark:border-slate-800/80 relative"
          ref={branchRef}
        >
          <button
            type="button"
            onClick={() => setBranchMenuOpen((p) => !p)}
            title={currentSchool?.name || "Chọn cơ sở"}
            className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 hover:border-indigo-300 dark:hover:border-indigo-700 transition cursor-pointer ${
              isCompact ? "justify-center" : "justify-between"
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Building2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
              {!isCompact && (
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                  {currentSchool?.name || "Cơ sở mặc định"}
                </span>
              )}
            </div>
            {!isCompact && <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />}
          </button>

          {branchMenuOpen && (
            <div
              className={`absolute top-full mt-1 z-50 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-1.5 space-y-1 ui-scale-in ${
                isCompact ? "left-2 w-64" : "left-2.5 right-2.5"
              }`}
            >
              <div className="px-2.5 py-1 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Chi nhánh ({availableSchools.length})
              </div>
              <div className="max-h-52 overflow-y-auto space-y-0.5">
                {availableSchools.map((sch) => {
                  const isActive = currentSchool?.id === sch.id;
                  const canManageBranches = isOwner || hasPerm("settings.manage");
                  return (
                    <div
                      key={sch.id}
                      className={`flex items-center gap-1 rounded-xl transition ${
                        isActive
                          ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                          : "text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setBranchMenuOpen(false);
                          onSwitchBranch(sch);
                        }}
                        className={`flex-1 min-w-0 flex items-center justify-between gap-2 px-2.5 py-2 text-xs text-left cursor-pointer ${
                          isActive ? "font-semibold" : ""
                        }`}
                      >
                        <span className="truncate">{sch.name}</span>
                        {isActive && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                      {canManageBranches && onOpenEditBranch && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setBranchMenuOpen(false);
                            onOpenEditBranch(sch);
                          }}
                          title={`Đổi tên & sửa địa chỉ "${sch.name}"`}
                          aria-label={`Sửa thông tin ${sch.name}`}
                          className="p-1.5 mr-1 rounded-lg text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-white/80 dark:hover:bg-slate-700/70 transition cursor-pointer shrink-0"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
              {(isOwner || hasPerm("settings.manage")) && (
                <>
                  <div className="border-t border-slate-100 dark:border-slate-800 my-1" />
                  <button
                    type="button"
                    onClick={() => {
                      setBranchMenuOpen(false);
                      onOpenCreateBranch();
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 transition cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 shrink-0" />
                    <span>Thêm chi nhánh mới</span>
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {/* 5 Primary Workspaces */}
        <nav className="flex-1 overflow-y-auto p-2.5 space-y-1">
          {!isCompact && (
            <div className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Không gian làm việc
            </div>
          )}
          {navItems
            .filter((item) => item.visible)
            .map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  title={isCompact ? item.label : undefined}
                  onClick={() => {
                    onSelectSection(item.id);
                    if (isMobileDrawer) onCloseMobile();
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                    isCompact ? "justify-center" : "justify-between"
                  } ${
                    isActive
                      ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800/60"
                      : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-white border border-transparent"
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? "text-indigo-600 dark:text-indigo-400" : "text-slate-400"
                      }`}
                    />
                    {!isCompact && <span className="truncate">{item.label}</span>}
                  </span>
                  {!isCompact && item.badge !== undefined && (
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[11px] font-semibold ${
                        item.badgeTone === "amber"
                          ? "bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300"
                          : item.badgeTone === "rose"
                            ? "bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300"
                            : isActive
                              ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/80 dark:text-indigo-200"
                              : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
        </nav>

        {/* Portals & Info Footer */}
        <div className="p-2.5 border-t border-slate-200/80 dark:border-slate-800 space-y-1 shrink-0">
          {!isCompact && (
            <div className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Cổng liên kết & Hỗ trợ
            </div>
          )}
          <Link
            href="/giao-vien"
            title={isCompact ? "Cổng Giáo viên" : undefined}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition ${
              isCompact ? "justify-center" : ""
            }`}
          >
            <GraduationCap className="w-4 h-4 text-slate-400 shrink-0" />
            {!isCompact && <span className="truncate">Cổng Giáo viên</span>}
          </Link>
          <Link
            href="/"
            title={isCompact ? "Cổng Phụ huynh" : undefined}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition ${
              isCompact ? "justify-center" : ""
            }`}
          >
            <Users className="w-4 h-4 text-slate-400 shrink-0" />
            {!isCompact && <span className="truncate">Cổng Phụ huynh</span>}
          </Link>
          {hasPerm("settings.manage") && (
            <button
              type="button"
              title={isCompact ? "Thông tin & Góp ý" : undefined}
              onClick={() => {
                onOpenAppInfoModal();
                if (isMobileDrawer) onCloseMobile();
              }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer ${
                isCompact ? "justify-center" : ""
              }`}
            >
              <HelpCircle className="w-4 h-4 text-slate-400 shrink-0" />
              {!isCompact && <span className="truncate">Thông tin & Hỗ trợ</span>}
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      <aside
        className={`hidden lg:block shrink-0 transition-[width] duration-200 sticky top-0 h-screen z-30 ${
          collapsed ? "w-[72px]" : "w-60"
        }`}
      >
        {renderSidebarBody(false)}
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-slate-950/60 backdrop-blur-xs flex ui-fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) onCloseMobile();
          }}
        >
          <div className="w-72 max-w-[85vw] h-full shadow-2xl">{renderSidebarBody(true)}</div>
        </div>
      )}
    </>
  );
};
