"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import type { Subject } from "@/lib/types";
import { BookOpen, Check, Plus, Trash2 } from "lucide-react";

const SUBJECT_COLOR_SWATCHES: {
  id: string;
  label: string;
  dotClass: string;
  badgeClass: string;
}[] = [
  {
    id: "indigo",
    label: "Indigo",
    dotClass: "bg-indigo-600",
    badgeClass:
      "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800",
  },
  {
    id: "purple",
    label: "Tím",
    dotClass: "bg-purple-600",
    badgeClass:
      "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/50 dark:text-purple-300 dark:border-purple-800",
  },
  {
    id: "emerald",
    label: "Xanh lá",
    dotClass: "bg-emerald-600",
    badgeClass:
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800",
  },
  {
    id: "amber",
    label: "Cam",
    dotClass: "bg-amber-500",
    badgeClass:
      "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800",
  },
  {
    id: "rose",
    label: "Đỏ",
    dotClass: "bg-rose-600",
    badgeClass:
      "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800",
  },
  {
    id: "sky",
    label: "Xanh biển",
    dotClass: "bg-sky-500",
    badgeClass:
      "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800",
  },
];

interface SubjectCatalogSectionProps {
  subjects: Subject[];
  newSubjectName: string;
  newSubjectColor: string;
  isAddingSubject: boolean;
  onNewSubjectNameChange: (val: string) => void;
  onNewSubjectColorChange: (val: string) => void;
  onAddSubject: (e: FormEvent<HTMLFormElement>) => void;
  onDeleteSubject: (id: string) => void;
}

/** Danh mục Môn học lưu tức thì với chọn màu trực quan và xác nhận xóa 2 bước. */
export function SubjectCatalogSection({
  subjects,
  newSubjectName,
  newSubjectColor,
  isAddingSubject,
  onNewSubjectNameChange,
  onNewSubjectColorChange,
  onAddSubject,
  onDeleteSubject,
}: SubjectCatalogSectionProps) {
  const [confirmDeleteSubjectId, setConfirmDeleteSubjectId] = useState<string | null>(null);

  return (
    <section className="p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Danh mục Môn học ({subjects.length})
            </h3>
            <span className="px-2 py-0.5 text-[11px] font-medium rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800">
              Tự động lưu
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Các bộ môn giảng dạy dùng cho lớp học, giáo viên và hồ sơ học sinh.
          </p>
        </div>
      </div>

      <form
        onSubmit={onAddSubject}
        className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
      >
        <input
          type="text"
          required
          placeholder="Nhập tên môn mới (VD: Piano, IELTS, Toán...)"
          value={newSubjectName}
          onChange={(e) => onNewSubjectNameChange(e.target.value)}
          className="flex-1 px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-900 dark:text-white outline-none focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-indigo-500 min-h-[44px]"
        />

        <div className="flex items-center justify-between sm:justify-start gap-2">
          <div
            className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60"
            role="radiogroup"
            aria-label="Chọn màu môn học"
          >
            {SUBJECT_COLOR_SWATCHES.map((swatch) => {
              const selected = newSubjectColor === swatch.id;
              return (
                <button
                  key={swatch.id}
                  type="button"
                  onClick={() => onNewSubjectColorChange(swatch.id)}
                  title={swatch.label}
                  aria-label={swatch.label}
                  className={`w-6 h-6 rounded-full ${swatch.dotClass} transition cursor-pointer flex items-center justify-center ${
                    selected
                      ? "ring-2 ring-offset-2 ring-slate-900 dark:ring-white dark:ring-offset-slate-900 scale-105"
                      : "opacity-75 hover:opacity-100"
                  }`}
                >
                  {selected && <Check className="w-3 h-3 text-white stroke-[3]" />}
                </button>
              );
            })}
          </div>

          <button
            type="submit"
            disabled={isAddingSubject}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white transition shrink-0 disabled:opacity-50 cursor-pointer min-h-[44px]"
          >
            <Plus className="w-4 h-4" />
            <span>{isAddingSubject ? "Đang thêm..." : "Thêm môn"}</span>
          </button>
        </div>
      </form>

      {subjects.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {subjects.map((sub) => {
            const swatch =
              SUBJECT_COLOR_SWATCHES.find((s) => s.id === sub.color) || SUBJECT_COLOR_SWATCHES[0];
            const isConfirming = confirmDeleteSubjectId === sub.id;
            return (
              <div
                key={sub.id}
                className={`inline-flex items-center gap-2 pl-3 pr-1.5 py-1.5 rounded-xl border text-xs font-medium transition ${swatch.badgeClass}`}
              >
                <span className={`w-2 h-2 rounded-full shrink-0 ${swatch.dotClass}`} />
                <span className="font-semibold">{sub.name}</span>
                {isConfirming ? (
                  <div className="inline-flex items-center gap-1 ml-1">
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteSubject(sub.id);
                        setConfirmDeleteSubjectId(null);
                      }}
                      className="px-2 py-1 text-[11px] font-semibold rounded-lg bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
                    >
                      Xóa
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteSubjectId(null)}
                      className="px-1.5 py-1 text-[11px] font-medium rounded-lg hover:bg-white/60 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      Hủy
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteSubjectId(sub.id)}
                    className="p-1.5 rounded-lg opacity-60 hover:opacity-100 hover:bg-rose-100 hover:text-rose-700 dark:hover:bg-rose-950/60 dark:hover:text-rose-300 transition cursor-pointer"
                    title={`Xóa môn ${sub.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="py-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
          Chưa có bộ môn nào. Thêm môn học đầu tiên ở ô phía trên.
        </div>
      )}
    </section>
  );
}
