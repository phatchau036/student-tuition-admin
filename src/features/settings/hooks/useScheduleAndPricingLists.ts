"use client";

import { useState } from "react";
import type { Dispatch, SetStateAction, DragEvent } from "react";
import {
  TimeSlot,
  LevelSurcharge,
  DiscountOption,
  SchedulePreset,
  DAYS_OF_WEEK,
} from "@/lib/types";

interface UseScheduleAndPricingListsParams {
  schedulePresets: SchedulePreset[];
  setSchedulePresets: Dispatch<SetStateAction<SchedulePreset[]>>;
  timeSlots: TimeSlot[];
  setTimeSlots: Dispatch<SetStateAction<TimeSlot[]>>;
  levels: LevelSurcharge[];
  setLevels: Dispatch<SetStateAction<LevelSurcharge[]>>;
  setDiscounts: Dispatch<SetStateAction<DiscountOption[]>>;
  maxStudents: number;
  setDefaultHours: Dispatch<SetStateAction<number>>;
  setDefaultSessions: Dispatch<SetStateAction<number>>;
  showToast: (message: string, type: "success" | "error" | "info") => void;
}

/** Tách các thao tác chỉnh sửa cục bộ (staged) cho Kiểu lịch, Khung giờ, Level và Chiết khấu. */
export function useScheduleAndPricingLists({
  schedulePresets,
  setSchedulePresets,
  timeSlots,
  setTimeSlots,
  levels,
  setLevels,
  setDiscounts,
  maxStudents,
  setDefaultHours,
  setDefaultSessions,
  showToast,
}: UseScheduleAndPricingListsParams) {
  const [isEditingPreset, setIsEditingPreset] = useState(false);
  const [editingPresetId, setEditingPresetId] = useState<string | null>(null);
  const [presetFormName, setPresetFormName] = useState("");
  const [presetFormDays, setPresetFormDays] = useState<string[]>(["Thứ 2", "Thứ 4", "Thứ 6"]);
  const [presetFormHours, setPresetFormHours] = useState<number>(1.5);
  const [presetFormStartTime, setPresetFormStartTime] = useState("18:00");

  // Schedule Presets
  const handleOpenAddPreset = () => {
    setEditingPresetId(null);
    setPresetFormName("");
    setPresetFormDays(["Thứ 2", "Thứ 4", "Thứ 6"]);
    setPresetFormHours(1.5);
    setPresetFormStartTime("18:00");
    setIsEditingPreset(true);
  };

  const handleOpenEditPreset = (preset: SchedulePreset) => {
    setEditingPresetId(preset.id);
    setPresetFormName(preset.name);
    setPresetFormDays(preset.days?.length ? preset.days : ["Thứ 2"]);
    setPresetFormHours(preset.hours_per_session || 1.5);
    setPresetFormStartTime(preset.default_start_time || "18:00");
    setIsEditingPreset(true);
  };

  const handleCancelPresetEdit = () => {
    setIsEditingPreset(false);
    setEditingPresetId(null);
  };

  const handleTogglePresetDay = (day: string) => {
    if (presetFormDays.includes(day)) {
      if (presetFormDays.length === 1) {
        showToast("Kiểu lịch phải có ít nhất 1 ngày học trong tuần!", "error");
        return;
      }
      setPresetFormDays((prev) => prev.filter((d) => d !== day));
    } else {
      setPresetFormDays((prev) =>
        [...prev, day].sort((a, b) => DAYS_OF_WEEK.indexOf(a) - DAYS_OF_WEEK.indexOf(b))
      );
    }
  };

  const handleSavePresetForm = () => {
    if (!presetFormName.trim() || !presetFormDays.length || presetFormHours <= 0) {
      showToast("Vui lòng nhập đầy đủ tên, ngày học và thời lượng hợp lệ!", "error");
      return;
    }
    if (editingPresetId) {
      setSchedulePresets((prev) =>
        prev.map((p) =>
          p.id === editingPresetId
            ? {
                ...p,
                name: presetFormName.trim(),
                days: presetFormDays,
                hours_per_session: presetFormHours,
                default_start_time: presetFormStartTime.trim() || "18:00",
              }
            : p
        )
      );
      showToast("Đã cập nhật kiểu lịch. Nhớ bấm Lưu thay đổi!", "info");
    } else {
      setSchedulePresets((prev) => [
        ...prev,
        {
          id: `preset-${Date.now()}`,
          name: presetFormName.trim(),
          days: presetFormDays,
          hours_per_session: presetFormHours,
          default_start_time: presetFormStartTime.trim() || "18:00",
          is_default: prev.length === 0,
        },
      ]);
      showToast("Đã thêm kiểu lịch mới. Nhớ bấm Lưu thay đổi!", "info");
    }
    setIsEditingPreset(false);
    setEditingPresetId(null);
  };

  const handleSetDefaultPreset = (id: string) => {
    setSchedulePresets((prev) => prev.map((p) => ({ ...p, is_default: p.id === id })));
    const target = schedulePresets.find((p) => p.id === id);
    if (target) {
      setDefaultSessions(target.days.length);
      setDefaultHours(Math.round(target.days.length * target.hours_per_session * 10) / 10);
    }
  };

  const handleDeletePreset = (id: string) => {
    if (schedulePresets.length <= 1) {
      showToast("Cần giữ lại ít nhất 1 kiểu lịch học!", "error");
      return;
    }
    setSchedulePresets((prev) => {
      const filtered = prev.filter((p) => p.id !== id);
      if (!filtered.some((p) => p.is_default) && filtered.length > 0) {
        filtered[0] = { ...filtered[0], is_default: true };
      }
      return filtered;
    });
  };

  // Time Slots
  const handleAddTimeSlot = () => {
    const idx = timeSlots.length + 1;
    setTimeSlots((prev) => [
      ...prev,
      {
        id: `slot-${Date.now()}`,
        name: `Ca ${idx} (17:00 - 20:00)`,
        from_day: "Thứ 2",
        to_day: "Thứ 7",
        days: "Thứ 2 – Thứ 7",
        start_time: "17:00",
        end_time: "20:00",
        max_students: maxStudents || 10,
        is_active: 1,
      },
    ]);
  };

  const handleUpdateTimeSlot = (index: number, field: keyof TimeSlot, value: string | number) => {
    setTimeSlots((prev) => {
      const updated = [...prev];
      const current = { ...updated[index], [field]: value };
      if (field === "from_day" || field === "to_day") {
        const from = field === "from_day" ? value : current.from_day || "Thứ 2";
        const to = field === "to_day" ? value : current.to_day || "Thứ 7";
        current.days = String(from) === String(to) ? String(from) : `${from} – ${to}`;
      }
      if (
        field === "start_time" ||
        field === "end_time" ||
        field === "from_day" ||
        field === "to_day"
      ) {
        const prevName = current.name || "";
        if (!prevName || prevName.startsWith("Ca ") || prevName.includes("Khung giờ")) {
          const start = field === "start_time" ? value : current.start_time;
          const end = field === "end_time" ? value : current.end_time;
          if (start && end) current.name = `Ca ${index + 1} (${start} - ${end})`;
        }
      }
      updated[index] = current;
      return updated;
    });
  };

  const handleRemoveTimeSlot = (index: number) => {
    setTimeSlots((prev) => prev.filter((_, i) => i !== index));
  };

  // Levels & Discounts
  const handleAddLevel = () => {
    setLevels((prev) => [
      ...prev,
      {
        id: `lvl-${Date.now()}`,
        level_name: "Trình độ mới",
        surcharge_amount: 100000,
        surcharge_type: "fixed",
        sort_order: prev.length + 1,
      },
    ]);
  };

  const handleUpdateLevel = (
    index: number,
    field: keyof LevelSurcharge,
    value: string | number
  ) => {
    setLevels((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const handleMoveLevel = (index: number, direction: "up" | "down") => {
    const target = direction === "up" ? index - 1 : index + 1;
    if (target < 0 || target >= levels.length) return;
    setLevels((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next.map((l, i) => ({ ...l, sort_order: i + 1 }));
    });
  };

  const handleDragStartLevel = (e: DragEvent, index: number) => {
    e.dataTransfer.setData("text/plain", String(index));
  };

  const handleDropLevel = (e: DragEvent, dropIndex: number) => {
    e.preventDefault();
    const dragIndex = parseInt(e.dataTransfer.getData("text/plain"), 10);
    if (isNaN(dragIndex) || dragIndex === dropIndex) return;
    setLevels((prev) => {
      const next = [...prev];
      const [moved] = next.splice(dragIndex, 1);
      next.splice(dropIndex, 0, moved);
      return next.map((l, i) => ({ ...l, sort_order: i + 1 }));
    });
  };

  const handleRemoveLevel = (index: number) => {
    setLevels((prev) =>
      prev.filter((_, i) => i !== index).map((l, i) => ({ ...l, sort_order: i + 1 }))
    );
  };

  const handleAddDiscount = () => {
    setDiscounts((prev) => [
      ...prev,
      { id: `disc-${Date.now()}`, percentage: 10, label: "Giảm 10%" },
    ]);
  };

  const handleUpdateDiscount = (
    index: number,
    field: "percentage" | "label",
    val: string | number
  ) => {
    setDiscounts((prev) => {
      const updated = [...prev];
      if (field === "percentage") {
        const numVal = Math.max(0, Math.min(100, Number(val) || 0));
        const prevLabel = updated[index].label;
        const isAutoLabel = !prevLabel || prevLabel.startsWith("Giảm ");
        updated[index] = {
          ...updated[index],
          percentage: numVal,
          label: isAutoLabel ? `Giảm ${numVal}%` : prevLabel,
        };
      } else {
        updated[index] = { ...updated[index], label: String(val) };
      }
      return updated;
    });
  };

  const handleRemoveDiscount = (index: number) => {
    setDiscounts((prev) => prev.filter((_, i) => i !== index));
  };

  return {
    isEditingPreset,
    editingPresetId,
    presetFormName,
    setPresetFormName,
    presetFormDays,
    presetFormHours,
    setPresetFormHours,
    presetFormStartTime,
    setPresetFormStartTime,
    handleOpenAddPreset,
    handleOpenEditPreset,
    handleCancelPresetEdit,
    handleTogglePresetDay,
    handleSavePresetForm,
    handleSetDefaultPreset,
    handleDeletePreset,
    handleAddTimeSlot,
    handleUpdateTimeSlot,
    handleRemoveTimeSlot,
    handleAddLevel,
    handleUpdateLevel,
    handleMoveLevel,
    handleDragStartLevel,
    handleDropLevel,
    handleRemoveLevel,
    handleAddDiscount,
    handleUpdateDiscount,
    handleRemoveDiscount,
  };
}
