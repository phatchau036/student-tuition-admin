"use client";

import { useState } from "react";
import type { TimeSlot } from "@/lib/types";
import { Plus, Trash2 } from "lucide-react";

interface OperatingHoursSectionProps {
  weekdays: string[];
  timeSlots: TimeSlot[];
  onAddSlot: () => void;
  onUpdateSlot: (index: number, field: keyof TimeSlot, value: string | number) => void;
  onRemoveSlot: (index: number) => void;
}

/** Khung giờ mở cửa chung của cơ sở (độc lập với lịch và sĩ số của từng lớp học). */
export function OperatingHoursSection({
  weekdays,
  timeSlots,
  onAddSlot,
  onUpdateSlot,
  onRemoveSlot,
}: OperatingHoursSectionProps) {
  const [confirmDeleteIdx, setConfirmDeleteIdx] = useState<number | null>(null);

  return (
    <div className="pt-4 border-t border-slate-200/80 dark:border-slate-800 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Quy định các khung giờ trung tâm mở cửa đón học viên (độc lập với lịch và sĩ số tối đa của
          từng lớp học).
        </p>
        <button
          type="button"
          onClick={onAddSlot}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl transition cursor-pointer min-h-[40px] shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Thêm khung giờ</span>
        </button>
      </div>

      <div className="space-y-2.5">
        {timeSlots.map((slot, index) => {
          const isConfirming = confirmDeleteIdx === index;
          return (
            <div
              key={slot.id || index}
              className="p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex flex-col lg:flex-row lg:items-end gap-3"
            >
              <div className="flex-1 grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                <div className="col-span-2 sm:col-span-1">
                  <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block mb-1">
                    Tên khung giờ
                  </label>
                  <input
                    type="text"
                    value={slot.name}
                    onChange={(e) => onUpdateSlot(index, "name", e.target.value)}
                    placeholder="Ca Sáng T7"
                    className="w-full px-2.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block mb-1">
                    Từ thứ
                  </label>
                  <select
                    value={slot.from_day || "Thứ 2"}
                    onChange={(e) => onUpdateSlot(index, "from_day", e.target.value)}
                    className="w-full px-2 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                  >
                    {weekdays.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block mb-1">
                    Đến thứ
                  </label>
                  <select
                    value={slot.to_day || "Thứ 7"}
                    onChange={(e) => onUpdateSlot(index, "to_day", e.target.value)}
                    className="w-full px-2 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                  >
                    {weekdays.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block mb-1">
                    Giờ mở
                  </label>
                  <input
                    type="time"
                    value={slot.start_time}
                    onChange={(e) => onUpdateSlot(index, "start_time", e.target.value)}
                    className="w-full px-2 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block mb-1">
                    Giờ đóng
                  </label>
                  <input
                    type="time"
                    value={slot.end_time}
                    onChange={(e) => onUpdateSlot(index, "end_time", e.target.value)}
                    className="w-full px-2 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between lg:justify-end gap-2.5 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-200/70 dark:border-slate-700/60 shrink-0">
                <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-medium text-slate-600 dark:text-slate-300 min-h-[36px]">
                  <input
                    type="checkbox"
                    checked={Boolean(slot.is_active)}
                    onChange={(e) => onUpdateSlot(index, "is_active", e.target.checked ? 1 : 0)}
                    className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                  />
                  <span>Mở</span>
                </label>

                {isConfirming ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        onRemoveSlot(index);
                        setConfirmDeleteIdx(null);
                      }}
                      className="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-rose-600 hover:bg-rose-700 text-white transition cursor-pointer"
                    >
                      Xóa
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteIdx(null)}
                      className="px-2 py-1.5 text-xs font-medium rounded-lg text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 transition cursor-pointer"
                    >
                      Hủy
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteIdx(index)}
                    className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition cursor-pointer"
                    title="Xóa khung giờ"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {timeSlots.length === 0 && (
          <div className="py-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
            Chưa có khung giờ mở cửa nào. Bấm &quot;Thêm khung giờ&quot; để thiết lập.
          </div>
        )}
      </div>
    </div>
  );
}
