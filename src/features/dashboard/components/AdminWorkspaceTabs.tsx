"use client";

import React from "react";

export type OperationsTab = "attendance" | "makeups" | "status_logs";
export type FinanceTab = "summary" | "reminders";
export type ManageTab = "classes" | "staff" | "settings" | "website";

export interface WorkspaceSubTabItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  visible: boolean;
  badge?: number;
}

interface AdminWorkspaceTabsProps {
  tabs: WorkspaceSubTabItem[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  rightSlot?: React.ReactNode;
}

export const AdminWorkspaceTabs: React.FC<AdminWorkspaceTabsProps> = ({
  tabs,
  activeTab,
  onSelectTab,
  rightSlot,
}) => {
  const visibleTabs = tabs.filter((tab) => tab.visible);
  if (visibleTabs.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div
        role="tablist"
        className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100/90 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800"
      >
        {visibleTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelectTab(tab.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                isActive
                  ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-white/50 dark:hover:bg-slate-800/50"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
              {tab.badge !== undefined && tab.badge > 0 && (
                <span
                  className={`px-1.5 py-0.5 text-[11px] font-bold rounded-full leading-none ${
                    isActive
                      ? "bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300"
                      : "bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {rightSlot && <div className="flex items-center gap-2">{rightSlot}</div>}
    </div>
  );
};
