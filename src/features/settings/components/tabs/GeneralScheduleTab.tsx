"use client";

import React from "react";
import { SchedulePreset, CapacityMode } from "@/lib/types";
import {
  Calendar,
  Plus,
  Sparkles,
  X,
  Check,
  Save,
  Edit2,
  Trash2,
  Users,
  Clock,
  GraduationCap,
} from "lucide-react";

interface GeneralScheduleTabProps {
  weekdays: string[];
  schedulePresets: SchedulePreset[];
  isEditingPreset: boolean;
  editingPresetId: string | null;
  presetFormName: string;
  presetFormDays: string[];
  presetFormHours: number;
  presetFormStartTime: string;
  onOpenAddPreset: () => void;
  onOpenEditPreset: (preset: SchedulePreset) => void;
  onCancelPresetEdit: () => void;
  onPresetFormNameChange: (val: string) => void;
  onPresetFormStartTimeChange: (val: string) => void;
  onPresetFormHoursChange: (val: number) => void;
  onTogglePresetDay: (day: string) => void;
  onSavePresetForm: () => void;
  onSetDefaultPreset: (id: string) => void;
  onDeletePreset: (id: string) => void;
  capacityMode: CapacityMode;
  onCapacityModeChange: (mode: CapacityMode) => void;
  maxStudents: number;
  onMaxStudentsChange: (val: number) => void;
  crowdedThreshold: number;
  onCrowdedThresholdChange: (val: number) => void;
  defaultMinutesPerSession: number;
  onDefaultMinutesPerSessionChange: (val: number) => void;
}

export const GeneralScheduleTab: React.FC<GeneralScheduleTabProps> = ({
  weekdays,
  schedulePresets,
  isEditingPreset,
  editingPresetId,
  presetFormName,
  presetFormDays,
  presetFormHours,
  presetFormStartTime,
  onOpenAddPreset,
  onOpenEditPreset,
  onCancelPresetEdit,
  onPresetFormNameChange,
  onPresetFormStartTimeChange,
  onPresetFormHoursChange,
  onTogglePresetDay,
  onSavePresetForm,
  onSetDefaultPreset,
  onDeletePreset,
  capacityMode,
  onCapacityModeChange,
  maxStudents,
  onMaxStudentsChange,
  crowdedThreshold,
  onCrowdedThresholdChange,
  defaultMinutesPerSession,
  onDefaultMinutesPerSessionChange,
}) => {
  return (
    <div className="space-y-6 w-full">
      {/* QUẢN LÝ THỜI LƯỢNG & KIỂU LỊCH HỌC CƠ SỞ (MA TRẬN TÍNH TOÁN TỰ ĐỘNG) */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-indigo-600" />
              <h4 className="text-sm font-black text-slate-900 dark:text-white">
                Chế Độ Quản Lý Thời Lượng & Kiểu Lịch Học Cơ Sở
              </h4>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300">
                {schedulePresets.length} kiểu lịch
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Cố định các ca học theo lịch chuẩn (tên kiểu, các ngày trong tuần và số tiếng/buổi) để
              hệ thống tự động tính ma trận thời lượng tuần.
            </p>
          </div>

          {!isEditingPreset && (
            <button
              type="button"
              onClick={onOpenAddPreset}
              className="self-start sm:self-auto flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Thêm kiểu lịch mới</span>
            </button>
          )}
        </div>

        <div className="space-y-4">
          {/* FORM THÊM / SỬA KIỂU LỊCH */}
          {isEditingPreset && (
            <div className="p-4 rounded-2xl border-2 border-indigo-500/80 bg-indigo-50/30 dark:bg-indigo-950/20 space-y-3.5 animate-in fade-in duration-200">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-indigo-900 dark:text-indigo-200 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                  {editingPresetId ? "Chỉnh sửa kiểu lịch học" : "Tạo kiểu lịch học mới"}
                </span>
                <button
                  type="button"
                  onClick={onCancelPresetEdit}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-white dark:hover:bg-slate-800 transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Tên kiểu lịch */}
                <div className="sm:col-span-2">
                  <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 block mb-1">
                    Tên kiểu lịch:
                  </label>
                  <input
                    type="text"
                    value={presetFormName}
                    onChange={(e) => onPresetFormNameChange(e.target.value)}
                    placeholder="Ví dụ: Thứ chẵn (2-4-6), Thứ lẻ (3-5-7), Lớp cuối tuần..."
                    className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                {/* Giờ vào lớp mặc định */}
                <div>
                  <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 block mb-1">
                    Giờ vào lớp gợi ý:
                  </label>
                  <input
                    type="text"
                    value={presetFormStartTime}
                    onChange={(e) => onPresetFormStartTimeChange(e.target.value)}
                    placeholder="18:00"
                    className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500 text-center"
                  />
                </div>
              </div>

              {/* Chọn các ngày trong tuần */}
              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 block mb-1.5">
                  Chọn các ngày học trong tuần ({presetFormDays.length} ngày đã chọn):
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {weekdays.map((day) => {
                    const isChecked = presetFormDays.includes(day);
                    return (
                      <button
                        type="button"
                        key={day}
                        onClick={() => onTogglePresetDay(day)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1 ${
                          isChecked
                            ? "bg-indigo-600 text-white shadow-xs"
                            : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                        }`}
                      >
                        {isChecked && <Check className="w-3 h-3" />}
                        {day}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Thời lượng 1 buổi & Ma trận tính toán xem trước */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 block mb-1">
                    Thời lượng 1 buổi học:
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="0.5"
                      max="8"
                      step="0.5"
                      value={presetFormHours}
                      onChange={(e) => onPresetFormHoursChange(Number(e.target.value) || 1)}
                      className="w-24 px-3 py-2 text-xs font-black text-center rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <span className="text-xs font-bold text-slate-500">tiếng / buổi</span>
                    <div className="flex gap-1">
                      {[1, 1.5, 2].map((quickH) => (
                        <button
                          type="button"
                          key={quickH}
                          onClick={() => onPresetFormHoursChange(quickH)}
                          className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition ${
                            presetFormHours === quickH
                              ? "bg-indigo-600 text-white border-indigo-600"
                              : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          {quickH}h
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Card Ma trận tính toán xem trước */}
                <div className="p-2.5 rounded-xl bg-indigo-100/70 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-900/60 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-wider text-indigo-700 dark:text-indigo-300 block">
                      Ma trận tính toán tự động
                    </span>
                    <div className="text-xs font-black text-indigo-950 dark:text-indigo-100 mt-0.5">
                      {presetFormDays.length} buổi × {presetFormHours}h ={" "}
                      <span className="text-indigo-600 dark:text-indigo-400 text-sm">
                        {Math.round(presetFormDays.length * presetFormHours * 10) / 10} tiếng/tuần
                      </span>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-1 rounded-md bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 shadow-2xs">
                    {Math.round(presetFormDays.length * presetFormHours * 60)} phút/tuần
                  </span>
                </div>
              </div>

              {/* Nút hành động của form */}
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-indigo-100 dark:border-indigo-900/60">
                <button
                  type="button"
                  onClick={onCancelPresetEdit}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-slate-800 transition"
                >
                  Hủy bỏ
                </button>
                <button
                  type="button"
                  onClick={onSavePresetForm}
                  className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{editingPresetId ? "Lưu thay đổi kiểu" : "Tạo kiểu này"}</span>
                </button>
              </div>
            </div>
          )}

          {/* DANH SÁCH THẺ CÁC KIỂU LỊCH HỌC */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {schedulePresets.map((preset) => {
              const totalHours =
                Math.round((preset.days?.length || 0) * (preset.hours_per_session || 1.5) * 10) /
                10;
              const totalMinutes = Math.round(totalHours * 60);

              return (
                <div
                  key={preset.id}
                  className={`p-3.5 rounded-2xl border transition relative flex flex-col justify-between ${
                    preset.is_default
                      ? "border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/30 shadow-xs ring-1 ring-indigo-500/40"
                      : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300"
                  }`}
                >
                  <div>
                    {/* Header thẻ: Tên + Badge mặc định */}
                    <div className="flex items-start justify-between gap-1.5 mb-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Calendar className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                        <span className="text-xs font-black text-slate-900 dark:text-white truncate">
                          {preset.name}
                        </span>
                      </div>
                      {preset.is_default ? (
                        <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-indigo-600 text-white shrink-0">
                          Mặc định
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onSetDefaultPreset(preset.id)}
                          className="text-[10px] font-bold text-slate-400 hover:text-indigo-600 hover:underline shrink-0"
                        >
                          Đặt mặc định
                        </button>
                      )}
                    </div>

                    {/* Badges các ngày trong tuần */}
                    <div className="flex flex-wrap gap-1 my-2">
                      {(preset.days || []).map((d) => (
                        <span
                          key={d}
                          className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                        >
                          {d}
                        </span>
                      ))}
                    </div>

                    {/* Ma trận tính toán: số buổi × thời lượng = tổng tiếng */}
                    <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 text-[11px] space-y-0.5">
                      <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                        <span>Thời lượng:</span>
                        <strong className="text-slate-900 dark:text-white font-mono">
                          {preset.hours_per_session}h / buổi
                        </strong>
                      </div>
                      <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                        <span>Ma trận tuần:</span>
                        <strong className="text-indigo-600 dark:text-indigo-400 font-mono font-black">
                          {preset.days?.length || 0} buổi × {preset.hours_per_session}h ={" "}
                          {totalHours}h
                        </strong>
                      </div>
                    </div>
                  </div>

                  {/* Footer: Thao tác sửa / xóa */}
                  <div className="flex items-center justify-between pt-2.5 mt-2.5 border-t border-slate-100 dark:border-slate-800/80">
                    <span className="text-[10px] font-mono text-slate-400">
                      {totalMinutes} phút/tuần
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onOpenEditPreset(preset)}
                        className="p-1 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                        title="Chỉnh sửa kiểu lịch"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      {schedulePresets.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onDeletePreset(preset.id)}
                          className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                          title="Xóa kiểu lịch"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Class Capacity & Crowded Threshold Card */}
      <div className="bg-amber-50/50 dark:bg-amber-950/20 p-5 rounded-2xl border border-amber-200/80 dark:border-amber-900/40 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-amber-600" />
              Cấu Hình Sĩ Số Ca & Cảnh Báo Lớp Đông Khi Học Bù
            </h4>
            <p className="text-xs text-slate-500 mt-0.5">
              Lựa chọn cơ chế kiểm soát giới hạn học sinh để bảo vệ chất lượng giảng dạy
            </p>
          </div>
          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300">
            Bảo vệ lớp học
          </span>
        </div>

        {/* 2 LỰA CHỌN CƠ CHẾ: THEO LỚP/GIỜ MỞ CỬA vs THEO GIÁO VIÊN */}
        <div>
          <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-2">
            Cơ chế tính sĩ số & kiểm soát hết suất:
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Option 1: Theo Lớp / Giờ Mở Cửa */}
            <div
              onClick={() => onCapacityModeChange("by_slot")}
              className={`p-3.5 rounded-2xl border-2 transition cursor-pointer flex flex-col justify-between ${
                capacityMode === "by_slot"
                  ? "border-amber-500 bg-white dark:bg-slate-900 shadow-xs"
                  : "border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/40 opacity-70 hover:opacity-100"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-amber-600" />
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    1. Theo Lớp / Giờ Mở Cửa
                  </span>
                </div>
                {capacityMode === "by_slot" && (
                  <div className="w-4 h-4 rounded-full bg-amber-500 text-white flex items-center justify-center">
                    <Check className="w-3 h-3 stroke-[3]" />
                  </div>
                )}
              </div>
              <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                Sĩ số tính chung theo khung giờ mở cửa của cơ sở. Khi ca đạt giới hạn tối đa sẽ tự
                động khóa và hiển thị &quot;Hết suất&quot;.
              </p>
            </div>

            {/* Option 2: Theo Giáo Viên Đứng Lớp */}
            <div
              onClick={() => onCapacityModeChange("by_teacher")}
              className={`p-3.5 rounded-2xl border-2 transition cursor-pointer flex flex-col justify-between ${
                capacityMode === "by_teacher"
                  ? "border-indigo-600 bg-white dark:bg-slate-900 shadow-xs"
                  : "border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/40 opacity-70 hover:opacity-100"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <GraduationCap className="w-4 h-4 text-indigo-600" />
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    2. Theo Giáo Viên Đứng Lớp
                  </span>
                </div>
                {capacityMode === "by_teacher" && (
                  <div className="w-4 h-4 rounded-full bg-indigo-600 text-white flex items-center justify-center">
                    <Check className="w-3 h-3 stroke-[3]" />
                  </div>
                )}
              </div>
              <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                Sĩ số tính riêng theo từng giáo viên (cấu hình trong mục Giáo viên: GV nhận tối đa
                bao nhiêu học sinh, làm ca nào, tuần làm mấy buổi...).
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
              {capacityMode === "by_teacher"
                ? "Sĩ số chuẩn tối đa mặc định của Giáo viên"
                : "Sĩ số tối đa trong một ca / lớp"}
            </label>
            <div className="relative">
              <input
                type="number"
                min="1"
                max="100"
                value={maxStudents}
                onChange={(e) => onMaxStudentsChange(Number(e.target.value) || 10)}
                className="w-full px-3 py-2 text-sm font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none focus:ring-2 focus:ring-amber-500"
              />
              <span className="absolute right-3 top-2 text-xs text-slate-400 font-semibold">
                {capacityMode === "by_teacher" ? "học sinh / GV" : "học sinh / ca"}
              </span>
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
              Ngưỡng cảnh báo Lớp Đông (%)
            </label>
            <div className="relative">
              <input
                type="number"
                min="10"
                max="99"
                value={crowdedThreshold}
                onChange={(e) => onCrowdedThresholdChange(Number(e.target.value) || 80)}
                className="w-full px-3 py-2 text-sm font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none focus:ring-2 focus:ring-amber-500"
              />
              <span className="absolute right-3 top-2 text-xs text-slate-400 font-bold">%</span>
            </div>
          </div>
        </div>

        {/* ⭐ VÍ GIỜ HỌC: Thời lượng 1 buổi học mặc định */}
        <div className="pt-3 mt-3 border-t border-slate-200 dark:border-slate-800">
          <label className="text-xs font-black text-indigo-700 dark:text-indigo-400 uppercase tracking-wider block mb-1.5 flex items-center gap-1.5">
            ⏱️ Ví Giờ Học — Thời lượng 1 buổi mặc định
          </label>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-2">
            Số phút được cấp vào ví khi học sinh đóng tiền 1 buổi học. Giờ trừ theo phút học thật
            (điểm danh).
          </p>
          <div className="relative max-w-xs">
            <input
              type="number"
              min="15"
              max="480"
              step="5"
              value={defaultMinutesPerSession}
              onChange={(e) => onDefaultMinutesPerSessionChange(Number(e.target.value) || 90)}
              className="w-full px-3 py-2 text-sm font-bold rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/40 dark:bg-slate-900 text-indigo-700 dark:text-indigo-400 outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <span className="absolute right-3 top-2 text-xs text-indigo-400 font-bold">
              phút / buổi
            </span>
          </div>
          <div className="flex items-center gap-1.5 mt-2 flex-wrap">
            {[45, 60, 90, 120].map((min) => (
              <button
                key={min}
                type="button"
                onClick={() => onDefaultMinutesPerSessionChange(min)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                  defaultMinutesPerSession === min
                    ? "bg-indigo-600 text-white border-indigo-600"
                    : "bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-indigo-400"
                }`}
              >
                {min} phút
              </button>
            ))}
            <span className="text-[10px] text-slate-400 ml-1">
              ={" "}
              {(defaultMinutesPerSession / 60).toFixed(defaultMinutesPerSession % 60 === 0 ? 0 : 1)}{" "}
              tiếng/buổi
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
