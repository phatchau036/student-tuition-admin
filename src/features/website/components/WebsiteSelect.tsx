"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

export interface WebsiteSelectOption {
  value: string;
  label: string;
}

interface WebsiteSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: WebsiteSelectOption[];
  placeholder?: string;
  ariaLabel?: string;
  buttonClassName?: string;
}

/**
 * Dropdown chọn tùy biến chuẩn thương mại (Light-first, đồng nhất chiều cao & mũi tên đơn
 * trên mọi trình duyệt Desktop/Mobile, hỗ trợ bàn phím Escape & bấm ngoài để đóng).
 */
export const WebsiteSelect: React.FC<WebsiteSelectProps> = ({
  value,
  onChange,
  options,
  placeholder = "-- Lựa chọn --",
  ariaLabel,
  buttonClassName = "w-full h-10 px-3.5 rounded-sm border border-slate-200 bg-[#F7F8FA] text-slate-900 text-xs sm:text-sm",
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return;
    const onMouseDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onMouseDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const activeOption = options.find((opt) => opt.value === value);
  const displayLabel = activeOption ? activeOption.label : placeholder;

  return (
    <div ref={rootRef} className="relative w-full">
      <button
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={ariaLabel}
        onClick={() => setOpen((v) => !v)}
        className={`${buttonClassName} flex items-center justify-between gap-2 text-left cursor-pointer transition`}
      >
        <span className={`truncate ${activeOption ? "text-slate-900" : "text-slate-500"}`}>
          {displayLabel}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-slate-500 shrink-0 transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <ul
          id={listId}
          role="listbox"
          className="absolute left-0 right-0 top-full mt-1 z-50 max-h-60 overflow-y-auto rounded-sm border border-slate-200 bg-white shadow-xl py-1 text-slate-800"
        >
          {placeholder && (
            <li role="option" aria-selected={value === ""}>
              <button
                type="button"
                onClick={() => {
                  onChange("");
                  setOpen(false);
                }}
                className={`w-full px-3.5 py-2 text-left text-xs flex items-center justify-between gap-2 cursor-pointer transition ${
                  value === ""
                    ? "bg-slate-100 font-bold text-slate-900"
                    : "text-slate-500 hover:bg-slate-50"
                }`}
              >
                <span className="truncate">{placeholder}</span>
                {value === "" && <Check className="w-3.5 h-3.5 text-slate-700 shrink-0" />}
              </button>
            </li>
          )}
          {options.map((opt) => {
            const selected = opt.value === value;
            return (
              <li key={opt.value} role="option" aria-selected={selected}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`w-full px-3.5 py-2 text-left text-xs flex items-center justify-between gap-2 cursor-pointer transition ${
                    selected
                      ? "bg-slate-100 font-bold text-slate-900"
                      : "text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <span className="leading-snug text-left">{opt.label}</span>
                  {selected && <Check className="w-3.5 h-3.5 text-slate-700 shrink-0" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
