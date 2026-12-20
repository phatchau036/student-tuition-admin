"use client";

import React from "react";
import type { ClassRoom } from "@/lib/types";
import { Building2, ChevronDown } from "lucide-react";

interface PerSessionClassSelectorProps {
  days: string[];
  defaultClassId: string;
  classes: ClassRoom[];
  overrides: Record<string, string>;
  isOpen: boolean;
  onToggle: (nextOpen: boolean) => void;
  onChangeOverride: (day: string, classId: string) => void;
}

export const PerSessionClassSelector: React.FC<PerSessionClassSelectorProps> = ({
  days,
  defaultClassId,
  classes,
  overrides,
  isOpen,
  onToggle,
  onChangeOverride,
}) => {
  const activeClasses = React.useMemo(
    () => classes.filter((c) => c.status !== "closed" || Object.values(overrides).includes(c.id)),
    [classes, overrides]
  );

  if (activeClasses.length < 2 || days.length === 0) return null;

  const defaultClass = classes.find((c) => c.id === defaultClassId);
  const overrideCount = days.filter(
    (d) => Boolean(overrides[d]) && overrides[d] !== defaultClassId
  ).length;

  return (
    <div className="rounded-2xl border border-slate-200/80 dark:border-slate-700/80 bg-white/80 dark:bg-slate-900/60 overflow-hidden">
      <button
        type="button"
        onClick={() => onToggle(!isOpen)}
        className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition cursor-pointer"
      >
        <span className="flex items-center gap-2 min-w-0">
          <Building2 className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
          <span className="truncate">Học khác lớp ở một số buổi (Tùy chọn)</span>
          {overrideCount > 0 && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 shrink-0">
              {overrideCount} buổi lớp riêng
            </span>
          )}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`}
        />
      </button>

      {isOpen && (
        <div className="px-3.5 pb-3.5 pt-2 border-t border-slate-200/70 dark:border-slate-800 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10.5px] text-slate-500 dark:text-slate-400">
              Để mặc định nếu học theo lớp chính (
              <strong>{defaultClass ? defaultClass.name : "Chưa gán lớp"}</strong>). Chỉ chọn lớp
              khác cho buổi học ghép (VD: Thứ 4 học Lớp Trên).
            </p>
            {overrideCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  days.forEach((d) => onChangeOverride(d, ""));
                }}
                className="text-[10px] font-bold text-rose-600 dark:text-rose-400 hover:underline shrink-0 cursor-pointer"
              >
                Đặt lại 1 lớp
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {days.map((day) => {
              const currentVal =
                overrides[day] && overrides[day] !== defaultClassId ? overrides[day] : "";
              return (
                <div
                  key={day}
                  className={`p-2 rounded-xl border transition ${
                    currentVal
                      ? "border-indigo-300 dark:border-indigo-700 bg-indigo-50/60 dark:bg-indigo-950/30"
                      : "border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40"
                  }`}
                >
                  <div className="text-[10px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
                    {day}
                  </div>
                  <select
                    aria-label={`Lớp học cho ${day}`}
                    value={currentVal}
                    onChange={(e) => onChangeOverride(day, e.target.value)}
                    className="w-full px-2 py-1.5 text-[11px] font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="">
                      Mặc định ({defaultClass ? defaultClass.name : "Chưa gán lớp"})
                    </option>
                    {activeClasses
                      .filter((c) => c.id !== defaultClassId)
                      .map((cls) => (
                        <option key={cls.id} value={cls.id}>
                          {cls.name}
                          {cls.room ? ` (${cls.room})` : ""}
                        </option>
                      ))}
                  </select>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
