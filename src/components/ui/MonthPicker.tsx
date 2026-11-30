"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { Calendar, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { MonthFormat } from "@/lib/types";
import { formatMonthDisplay } from "@/lib/tuition";
import { useLanguage } from "@/lib/i18n";

interface MonthPickerProps {
  value: string;
  onChange: (newMonth: string) => void;
  monthFormat?: MonthFormat;
  className?: string;
}

export const MonthPicker: React.FC<MonthPickerProps> = ({
  value,
  onChange,
  monthFormat = "vietnamese",
  className = "",
}) => {
  const { t } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);

  const currentYear = value && value.includes("-") ? parseInt(value.split("-")[0], 10) : 2026;
  const currentMonth = value && value.includes("-") ? parseInt(value.split("-")[1], 10) : 1;

  const [yearOverride, setYearOverride] = useState<number | null>(null);
  const [syncedValue, setSyncedValue] = useState(value);
  if (syncedValue !== value) {
    setSyncedValue(value);
    setYearOverride(null);
  }
  const displayYear = yearOverride ?? currentYear;
  const setDisplayYear = (next: number | ((prev: number) => number)) => {
    setYearOverride(typeof next === "function" ? next(displayYear) : next);
  };

  const updatePosition = useCallback(() => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect || typeof window === "undefined") return;
    const popupWidth = 256;
    const left = Math.max(
      12,
      Math.min(rect.right - popupWidth, window.innerWidth - popupWidth - 12)
    );
    const top = Math.min(rect.bottom + 6, window.innerHeight - 280);
    setCoords({ top, left });
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current &&
        !triggerRef.current.contains(target) &&
        popupRef.current &&
        !popupRef.current.contains(target)
      ) {
        setIsOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEsc);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEsc);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [isOpen, updatePosition]);

  const handleToggle = () => {
    if (!isOpen) updatePosition();
    setIsOpen((prev) => !prev);
  };

  const handleSelectMonth = (m: number) => {
    onChange(`${displayYear}-${String(m).padStart(2, "0")}`);
    setIsOpen(false);
  };

  const getMonthItemLabel = (m: number) => {
    if (monthFormat === "english") {
      return ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][
        m - 1
      ];
    }
    if (monthFormat === "chinese" || monthFormat === "japanese") return `${m}月`;
    return `Tháng ${m}`;
  };

  return (
    <div className={`${className.includes("w-full") ? "w-full" : "inline-block"} ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        onClick={handleToggle}
        className={`flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 text-slate-800 dark:text-slate-100 hover:border-indigo-400 dark:hover:border-indigo-500 transition cursor-pointer ${
          className.includes("w-full") ? "w-full justify-between" : ""
        }`}
      >
        <span className="flex items-center gap-2">
          <Calendar className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
          <span>{formatMonthDisplay(value, monthFormat)}</span>
        </span>
        <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
      </button>

      {isOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popupRef}
            style={{ top: coords.top, left: coords.left }}
            className="fixed z-[90] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-3 w-64 ui-scale-in"
          >
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setDisplayYear((prev) => prev - 1)}
                className="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                title="Năm trước"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-bold text-sm text-slate-900 dark:text-white">
                {displayYear}
              </span>
              <button
                type="button"
                onClick={() => setDisplayYear((prev) => prev + 1)}
                className="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                title="Năm sau"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => {
                const isSelected = displayYear === currentYear && m === currentMonth;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => handleSelectMonth(m)}
                    className={`py-2 px-1.5 text-xs font-semibold rounded-lg transition text-center cursor-pointer ${
                      isSelected
                        ? "bg-indigo-600 text-white"
                        : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    }`}
                  >
                    {getMonthItemLabel(m)}
                  </button>
                );
              })}
            </div>

            <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center text-xs">
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  onChange(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`);
                  setDisplayYear(now.getFullYear());
                  setIsOpen(false);
                }}
                className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline cursor-pointer"
              >
                {t.month_picker_current || "Tháng hiện tại"}
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 font-medium cursor-pointer"
              >
                {t.month_picker_close || "Đóng"}
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
