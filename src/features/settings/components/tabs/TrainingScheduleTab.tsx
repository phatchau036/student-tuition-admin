"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import type { SchedulePreset, Subject, TimeSlot } from "@/lib/types";
import { DAYS_OF_WEEK } from "@/lib/types";
import { Calendar, ChevronDown, Clock, Edit2, Plus, Trash2, Users, X } from "lucide-react";
import { SubjectCatalogSection } from "./SubjectCatalogSection";
import { OperatingHoursSection } from "./OperatingHoursSection";
import { BranchInfoSection } from "./BranchInfoSection";
import type { SchoolBranchSummary } from "../../types";

interface TrainingScheduleTabProps {
  schoolId?: string;
  branches?: SchoolBranchSummary[];
  onEditBranch?: (branch: SchoolBranchSummary) => void;
  onCreateBranch?: () => void;

  subjects: Subject[];
  newSubjectName: string;
  newSubjectColor: string;
  isAddingSubject: boolean;
  onNewSubjectNameChange: (val: string) => void;
  onNewSubjectColorChange: (val: string) => void;
  onAddSubject: (e: FormEvent<HTMLFormElement>) => void;
  onDeleteSubject: (id: string) => void;

  defaultMinutesPerSession: number;
  onDefaultMinutesPerSessionChange: (val: number) => void;
  crowdedThreshold: number;
  onCrowdedThresholdChange: (val: number) => void;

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

  timeSlots: TimeSlot[];
  onAddSlot: () => void;
  onUpdateSlot: (index: number, field: keyof TimeSlot, value: string | number) => void;
  onRemoveSlot: (index: number) => void;
}

/** Tab 1: Đào tạo & Lịch học (Bộ môn, Ví Giờ Học & Ngưỡng lớp đông, Kiểu lịch học, Giờ mở cửa cơ sở). */
export function TrainingScheduleTab(props: TrainingScheduleTabProps) {
  const {
    defaultMinutesPerSession,
    onDefaultMinutesPerSessionChange,
    crowdedThreshold,
    onCrowdedThresholdChange,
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
    timeSlots,
  } = props;

  const [confirmDeletePresetId, setConfirmDeletePresetId] = useState<string | null>(null);
  const [showOperatingHours, setShowOperatingHours] = useState(false);

  const activeSlotsCount = timeSlots.filter((s) => Number(s.is_active) === 1).length;

  return (
    <div className="space-y-5 w-full">
      {/* Card 0: Thông tin cơ sở & Chi nhánh (Đổi tên, mã, địa chỉ, hotline) */}
      {props.branches && props.branches.length > 0 && props.onEditBranch && (
        <BranchInfoSection
          branches={props.branches}
          currentSchoolId={props.schoolId}
          onEditBranch={props.onEditBranch}
          onCreateBranch={props.onCreateBranch}
        />
      )}

      {/* Card 1: Danh mục Môn học */}
      <SubjectCatalogSection
        subjects={props.subjects}
        newSubjectName={props.newSubjectName}
        newSubjectColor={props.newSubjectColor}
        isAddingSubject={props.isAddingSubject}
        onNewSubjectNameChange={props.onNewSubjectNameChange}
        onNewSubjectColorChange={props.onNewSubjectColorChange}
        onAddSubject={props.onAddSubject}
        onDeleteSubject={props.onDeleteSubject}
      />

      {/* Card 2: Quy tắc vận hành (Thời lượng buổi + Ngưỡng lớp đông) & Kiểu lịch học */}
      <section className="p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
          {/* Thời lượng 1 buổi học chuẩn (Ví Giờ Học) */}
          <div className="space-y-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Clock className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span>Thời lượng 1 buổi học chuẩn (Ví Giờ Học)</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Số phút mặc định khi điểm danh và quy đổi thời lượng trong ví giờ của học sinh.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                {[45, 60, 90, 120].map((min) => (
                  <button
                    key={min}
                    type="button"
                    onClick={() => onDefaultMinutesPerSessionChange(min)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      defaultMinutesPerSession === min
                        ? "bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs"
                        : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    {min}p
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min="15"
                  max="480"
                  step="5"
                  value={defaultMinutesPerSession === 0 ? "" : defaultMinutesPerSession}
                  onChange={(e) =>
                    onDefaultMinutesPerSessionChange(
                      e.target.value === "" ? 0 : Number(e.target.value)
                    )
                  }
                  onBlur={() => {
                    if (defaultMinutesPerSession < 15) onDefaultMinutesPerSessionChange(90);
                  }}
                  className="w-20 px-2.5 py-2 text-xs font-semibold text-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  phút (
                  {(defaultMinutesPerSession / 60).toFixed(
                    defaultMinutesPerSession % 60 === 0 ? 0 : 1
                  )}
                  h)
                </span>
              </div>
            </div>
          </div>

          {/* Ngưỡng cảnh báo lớp đông (%) */}
          <div className="space-y-2 lg:pl-4 lg:border-l lg:border-slate-100 lg:dark:border-slate-800">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <span>Ngưỡng cảnh báo lớp đông (%)</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Cảnh báo lớp sắp đầy khi số học sinh đạt từ mức % này so với sĩ số tối đa của lớp.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative w-32">
                <input
                  type="number"
                  min="10"
                  max="100"
                  value={crowdedThreshold === 0 ? "" : crowdedThreshold}
                  onChange={(e) =>
                    onCrowdedThresholdChange(e.target.value === "" ? 0 : Number(e.target.value))
                  }
                  onBlur={() => {
                    if (crowdedThreshold < 10) onCrowdedThresholdChange(80);
                    else if (crowdedThreshold > 100) onCrowdedThresholdChange(100);
                  }}
                  className="w-full px-3 py-2 pr-8 text-sm font-bold text-amber-700 dark:text-amber-400 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none focus:ring-2 focus:ring-amber-500"
                />
                <span className="absolute right-3 top-2.5 text-xs font-semibold text-slate-400">
                  %
                </span>
              </div>
              <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                {[70, 80, 90].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => onCrowdedThresholdChange(pct)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      crowdedThreshold === pct
                        ? "bg-white dark:bg-slate-900 text-amber-600 dark:text-amber-400 shadow-2xs"
                        : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    {pct}%
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Kiểu lịch học mẫu */}
        <div className="space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Calendar className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span>Kiểu lịch học mẫu ({schedulePresets.length})</span>
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Chọn nhanh khi tạo học sinh để tự động tính số buổi và tổng giờ mỗi tuần.
              </p>
            </div>
            {!isEditingPreset && (
              <button
                type="button"
                onClick={onOpenAddPreset}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition cursor-pointer min-h-[40px]"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Thêm kiểu lịch</span>
              </button>
            )}
          </div>

          {isEditingPreset && (
            <div className="p-4 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/40 dark:bg-indigo-950/20 space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-indigo-700 dark:text-indigo-300">
                  {editingPresetId ? "Chỉnh sửa kiểu lịch học" : "Tạo kiểu lịch học mới"}
                </span>
                <button
                  type="button"
                  onClick={onCancelPresetEdit}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300 block mb-1">
                    Tên kiểu lịch *
                  </label>
                  <input
                    type="text"
                    value={presetFormName}
                    onChange={(e) => onPresetFormNameChange(e.target.value)}
                    placeholder="VD: Thứ chẵn (2-4-6), Cuối tuần..."
                    className="w-full px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300 block mb-1">
                    Giờ vào lớp gợi ý
                  </label>
                  <input
                    type="time"
                    value={presetFormStartTime}
                    onChange={(e) => onPresetFormStartTimeChange(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300 block mb-1.5">
                  Các ngày học trong tuần ({presetFormDays.length} ngày)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {DAYS_OF_WEEK.map((day) => {
                    const checked = presetFormDays.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => onTogglePresetDay(day)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                          checked
                            ? "bg-indigo-600 text-white"
                            : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-slate-300"
                        }`}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Thời lượng/buổi:
                  </span>
                  <input
                    type="number"
                    min="0.5"
                    max="8"
                    step="0.5"
                    value={presetFormHours === 0 ? "" : presetFormHours}
                    onChange={(e) =>
                      onPresetFormHoursChange(e.target.value === "" ? 0 : Number(e.target.value))
                    }
                    onBlur={() => {
                      if (presetFormHours <= 0) onPresetFormHoursChange(1);
                    }}
                    className="w-20 px-2.5 py-1.5 text-xs font-semibold text-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  {[1, 1.5, 2].map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => onPresetFormHoursChange(h)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium border cursor-pointer ${
                        presetFormHours === h
                          ? "bg-indigo-600 text-white border-indigo-600"
                          : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                      }`}
                    >
                      {h}h
                    </button>
                  ))}
                  <span className="text-xs text-indigo-600 dark:text-indigo-400 font-semibold">
                    → {Math.round(presetFormDays.length * presetFormHours * 10) / 10}h/tuần
                  </span>
                </div>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={onCancelPresetEdit}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    onClick={onSavePresetForm}
                    className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
                  >
                    {editingPresetId ? "Cập nhật kiểu" : "Áp dụng kiểu mới"}
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {schedulePresets.map((preset) => {
              const totalHours =
                Math.round((preset.days?.length || 0) * (preset.hours_per_session || 1.5) * 10) /
                10;
              const isConfirming = confirmDeletePresetId === preset.id;

              return (
                <div
                  key={preset.id}
                  className={`p-3.5 rounded-xl border transition flex flex-col justify-between gap-2.5 ${
                    preset.is_default
                      ? "border-indigo-500 bg-indigo-50/40 dark:bg-indigo-950/20"
                      : "border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30"
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                        {preset.name}
                      </span>
                      {preset.is_default ? (
                        <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-indigo-600 text-white shrink-0">
                          Mặc định
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onSetDefaultPreset(preset.id)}
                          className="text-[11px] font-medium text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 shrink-0 cursor-pointer"
                        >
                          Đặt mặc định
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1">
                      {(preset.days || []).map((d) => (
                        <span
                          key={d}
                          className="px-1.5 py-0.5 text-[11px] font-medium rounded-md bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                        >
                          {d}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300 tabular-nums">
                      {preset.days?.length || 0} buổi × {preset.hours_per_session}h ={" "}
                      <strong className="text-indigo-600 dark:text-indigo-400">
                        {totalHours}h/tuần
                      </strong>
                    </span>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onOpenEditPreset(preset)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-white dark:hover:bg-slate-800 transition cursor-pointer"
                        title="Sửa kiểu lịch"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      {schedulePresets.length > 1 &&
                        (isConfirming ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                onDeletePreset(preset.id);
                                setConfirmDeletePresetId(null);
                              }}
                              className="px-2 py-1 text-[11px] font-semibold rounded-md bg-rose-600 text-white cursor-pointer"
                            >
                              Xóa
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeletePresetId(null)}
                              className="px-1.5 py-1 text-[11px] text-slate-500 cursor-pointer"
                            >
                              Hủy
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeletePresetId(preset.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
                            title="Xóa kiểu lịch"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Card 3: Giờ mở cửa cơ sở (Độc lập với lịch & sĩ số của từng lớp học) */}
      <section className="p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900">
        <button
          type="button"
          onClick={() => setShowOperatingHours((prev) => !prev)}
          aria-expanded={showOperatingHours}
          className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
        >
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
              <span>Giờ mở cửa cơ sở</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              {activeSlotsCount} khung giờ đang mở • Dùng dựng trục giờ phòng học &amp; khung giờ
              hoạt động chung
            </p>
          </div>
          <ChevronDown
            className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
              showOperatingHours ? "rotate-180" : ""
            }`}
          />
        </button>

        {showOperatingHours && (
          <div className="mt-4">
            <OperatingHoursSection
              weekdays={DAYS_OF_WEEK}
              timeSlots={props.timeSlots}
              onAddSlot={props.onAddSlot}
              onUpdateSlot={props.onUpdateSlot}
              onRemoveSlot={props.onRemoveSlot}
            />
          </div>
        )}
      </section>
    </div>
  );
}
