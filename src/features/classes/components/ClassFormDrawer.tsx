"use client";

import React, { useState } from "react";
import {
  ClassRoom,
  ClassScheduleItem,
  ClassTeacherAssignment,
  DAYS_OF_WEEK,
  Subject,
  Teacher,
} from "@/lib/types";
import { timeToMinutes } from "@/lib/shiftDetection";
import { useToast } from "@/components/ui/Toast";
import {
  CLASS_SCHEDULE_PRESETS,
  COLOR_PRESETS,
  buildInitialClassAssignments,
  buildInitialClassSchedule,
} from "@/features/classes/components/classMetrics";
import { Check, Clock, Edit2, GraduationCap, Plus, Save, Trash2, X } from "lucide-react";

interface ClassFormDrawerProps {
  isOpen: boolean;
  editingClass: ClassRoom | null;
  teachers: Teacher[];
  subjects: Subject[];
  schoolId?: string;
  onClose: () => void;
  onSaved: () => void;
}

const INPUT_CLASS =
  "w-full px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:ring-2 focus:ring-indigo-500 outline-none transition";

const TIME_INPUT_CLASS =
  "px-2 py-0.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-bold outline-none";

/** Ngăn kéo thêm mới hoặc chỉnh sửa lớp học, remount theo key để khởi tạo state sạch. */
export const ClassFormDrawer: React.FC<ClassFormDrawerProps> = ({
  isOpen,
  editingClass,
  teachers,
  subjects,
  schoolId,
  onClose,
  onSaved,
}) => {
  const { showToast } = useToast();
  const isEditing = Boolean(editingClass);

  const [name, setName] = useState(() => editingClass?.name || "");
  const [code, setCode] = useState(() => editingClass?.code || "");
  const [subjectId, setSubjectId] = useState(() =>
    editingClass ? editingClass.subject_id || "" : subjects[0]?.id || ""
  );
  const [maxStudentsInput, setMaxStudentsInput] = useState<string>(() =>
    String(editingClass?.max_students || 15)
  );
  const maxStudents = Math.max(1, Number(maxStudentsInput) || 15);
  const [room, setRoom] = useState(() => (editingClass ? editingClass.room || "" : "Phòng 101"));
  const [color, setColor] = useState(() => editingClass?.color || "indigo");
  const [status, setStatus] = useState<"active" | "closed">(() => editingClass?.status || "active");
  const [scheduleItems, setScheduleItems] = useState<ClassScheduleItem[]>(() =>
    buildInitialClassSchedule(editingClass)
  );
  const [teacherAssignments, setTeacherAssignments] = useState<ClassTeacherAssignment[]>(() =>
    buildInitialClassAssignments(editingClass, teachers)
  );
  const [isSaving, setIsSaving] = useState(false);

  if (!isOpen) return null;

  const updateSchedule = (idx: number, field: keyof ClassScheduleItem, val: string) => {
    setScheduleItems((prev) => prev.map((it, i) => (i === idx ? { ...it, [field]: val } : it)));
  };

  const updateAssignment = (idx: number, field: keyof ClassTeacherAssignment, val: string) => {
    setTeacherAssignments((prev) =>
      prev.map((it, i) => {
        if (i !== idx) return it;
        const next: ClassTeacherAssignment = { ...it, [field]: val };
        if (field === "teacher_id") {
          next.teacher_name = teachers.find((t) => t.id === val)?.name || "";
        }
        return next;
      })
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast("Vui lòng nhập tên lớp học!", "error");
      return;
    }

    for (const sc of scheduleItems) {
      if (
        !sc.start_time ||
        !sc.end_time ||
        timeToMinutes(sc.end_time) <= timeToMinutes(sc.start_time)
      ) {
        showToast(
          `Khung giờ hoạt động (${sc.day}: ${sc.start_time} - ${sc.end_time}) không hợp lệ! Giờ kết thúc phải lớn hơn giờ bắt đầu.`,
          "error"
        );
        return;
      }
    }

    if (teacherAssignments.some((ta) => !ta.teacher_id)) {
      showToast(
        "Vui lòng chọn giáo viên cho tất cả các ca phân công (hoặc bấm thùng rác xóa ca trống)!",
        "error"
      );
      return;
    }

    for (const ta of teacherAssignments) {
      if (
        !ta.start_time ||
        !ta.end_time ||
        timeToMinutes(ta.end_time) <= timeToMinutes(ta.start_time)
      ) {
        showToast(
          `Ca giáo viên (${ta.day || "Tất cả"}: ${ta.start_time} - ${ta.end_time}) có giờ kết thúc nhỏ hơn hoặc bằng giờ bắt đầu!`,
          "error"
        );
        return;
      }
    }

    try {
      setIsSaving(true);
      const cleanedAssignments = teacherAssignments
        .filter((ta) => Boolean(ta.teacher_id))
        .map((ta) => ({
          ...ta,
          teacher_name: teachers.find((t) => t.id === ta.teacher_id)?.name || ta.teacher_name || "",
        }));

      const token = typeof window !== "undefined" ? localStorage.getItem("admin_token") : null;
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token) headers["Authorization"] = `Bearer ${token}`;
      if (schoolId) headers["x-school-id"] = schoolId;

      const res = await fetch("/api/classes", {
        method: "POST",
        headers,
        body: JSON.stringify({
          id: editingClass?.id,
          school_id: schoolId || undefined,
          name: name.trim(),
          code: code.trim().toUpperCase(),
          subject_id: subjectId || null,
          teacher_id: cleanedAssignments[0]?.teacher_id || null,
          max_students: Number(maxStudents) || 15,
          room: room.trim(),
          schedule_json: JSON.stringify(scheduleItems),
          teacher_assignments_json: JSON.stringify(cleanedAssignments),
          color,
          status,
        }),
      });

      const json = await res.json();
      if (json.success) {
        showToast(json.message || "Lưu lớp học thành công!", "success");
        onSaved();
        onClose();
      } else {
        showToast(json.message || "Không thể lưu lớp học!", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ!", "error");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex justify-end font-sans"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col ui-fade-in">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl text-white flex items-center justify-center shrink-0 ${
                isEditing ? "bg-amber-500" : "bg-indigo-600"
              }`}
            >
              {isEditing ? <Edit2 className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                {isEditing ? `Cập Nhật Lớp: ${editingClass?.name}` : "Thiết Lập Lớp Học Mới"}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Sĩ số tính theo từng ca của lớp • Hỗ trợ nhiều giáo viên đứng ca
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          id="class-drawer-form"
          onSubmit={handleSubmit}
          className="p-5 space-y-5 overflow-y-auto flex-1"
        >
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Tên lớp học <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="VD: Lớp Piano K1, Guitar Căn Bản..."
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Mã lớp
                </label>
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="PIANO-1"
                  className={`${INPUT_CLASS} font-mono uppercase`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Bộ môn
                </label>
                <select
                  value={subjectId}
                  onChange={(e) => setSubjectId(e.target.value)}
                  className={`${INPUT_CLASS} cursor-pointer`}
                >
                  <option value="">Chưa chọn môn</option>
                  {subjects.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Phòng học
                </label>
                <input
                  type="text"
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                  placeholder="Phòng 101"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Sĩ số tối đa / ca
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={maxStudentsInput}
                    onChange={(e) => setMaxStudentsInput(e.target.value)}
                    onBlur={() =>
                      setMaxStudentsInput(
                        String(Math.min(200, Math.max(1, Number(maxStudentsInput) || 15)))
                      )
                    }
                    className={`${INPUT_CLASS} text-center font-black tabular-nums`}
                  />
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 shrink-0">
                    HS
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1 flex-wrap">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Màu lớp:
                </span>
                {COLOR_PRESETS.map((c) => (
                  <button
                    key={c.val}
                    type="button"
                    onClick={() => setColor(c.val)}
                    title={c.name}
                    className={`w-6 h-6 rounded-lg ${c.bg} flex items-center justify-center text-white transition cursor-pointer ${
                      color === c.val
                        ? "ring-2 ring-indigo-500 ring-offset-2 dark:ring-offset-slate-900 scale-110"
                        : "opacity-65 hover:opacity-100"
                    }`}
                  >
                    {color === c.val && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Trạng thái:
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as "active" | "closed")}
                  className="px-2.5 py-1.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none cursor-pointer"
                >
                  <option value="active">Đang mở</option>
                  <option value="closed">Đã đóng</option>
                </select>
              </div>
            </div>
          </div>

          {/* Khung giờ hoạt động */}
          <div className="pt-4 border-t border-slate-200/80 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                Khung giờ hoạt động ({scheduleItems.length})
              </span>
              <div className="flex items-center gap-1.5 flex-wrap">
                {CLASS_SCHEDULE_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      const ts = Date.now();
                      setScheduleItems(
                        preset.days.map((day, idx) => ({
                          id: `sch-${ts}-${idx}`,
                          day,
                          start_time: preset.startTime,
                          end_time: preset.endTime,
                        }))
                      );
                    }}
                    className="px-2 py-1 text-[11px] font-semibold rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 hover:text-indigo-700 dark:hover:text-indigo-300 transition cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setScheduleItems((prev) => [
                      ...prev,
                      {
                        id: `sch-${Date.now()}`,
                        day: "Thứ 7",
                        start_time: "17:00",
                        end_time: "20:00",
                      },
                    ])
                  }
                  className="px-2.5 py-1 text-[11px] font-bold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950 dark:text-indigo-300 rounded-lg transition flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3 stroke-[3]" /> Thêm
                </button>
              </div>
            </div>

            <div className="space-y-1.5 max-h-44 overflow-y-auto p-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40">
              {scheduleItems.map((item, idx) => (
                <div
                  key={item.id || idx}
                  className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs"
                >
                  <select
                    value={item.day}
                    onChange={(e) => updateSchedule(idx, "day", e.target.value)}
                    className="px-2 py-1 text-xs font-bold rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white outline-none cursor-pointer"
                  >
                    {DAYS_OF_WEEK.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center gap-1.5 font-mono text-xs">
                    <input
                      type="time"
                      value={item.start_time}
                      onChange={(e) => updateSchedule(idx, "start_time", e.target.value)}
                      className={TIME_INPUT_CLASS}
                    />
                    <span className="text-slate-400 font-bold">-</span>
                    <input
                      type="time"
                      value={item.end_time}
                      onChange={(e) => updateSchedule(idx, "end_time", e.target.value)}
                      className={TIME_INPUT_CLASS}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setScheduleItems((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label="Xóa khung giờ"
                    className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              {scheduleItems.length === 0 && (
                <div className="text-center py-3 text-xs text-slate-400">
                  Chưa có khung giờ mở. Chọn preset hoặc bấm &quot;+ Thêm&quot;.
                </div>
              )}
            </div>
          </div>

          {/* Phân công giáo viên */}
          <div className="pt-4 border-t border-slate-200/80 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                  <GraduationCap className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  Phân công Giáo viên đứng ca ({teacherAssignments.length})
                </span>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Hỗ trợ nhiều ca nối tiếp hoặc đồng giảng trong cùng khung giờ
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const firstActiveTc = teachers.find((t) => t.is_active !== 0) || teachers[0];
                  setTeacherAssignments((prev) => [
                    ...prev,
                    {
                      id: `ta-${Date.now()}`,
                      teacher_id: firstActiveTc?.id || "",
                      teacher_name: firstActiveTc?.name || "",
                      day: "Tất cả các ngày",
                      start_time: "18:00",
                      end_time: "20:00",
                      role: "Đứng lớp",
                    },
                  ]);
                }}
                className="px-2.5 py-1.5 text-[11px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl transition flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5 stroke-[3]" /> Thêm ca GV
              </button>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto p-2.5 rounded-2xl border border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/20 dark:bg-emerald-950/15">
              {teacherAssignments.map((ta, idx) => {
                const existsInList =
                  !ta.teacher_id || teachers.some((tc) => tc.id === ta.teacher_id);
                return (
                  <div
                    key={ta.id || idx}
                    className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <select
                        value={ta.teacher_id}
                        onChange={(e) => updateAssignment(idx, "teacher_id", e.target.value)}
                        className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none"
                      >
                        <option value="">-- Chọn giáo viên --</option>
                        {!existsInList && (
                          <option value={ta.teacher_id}>
                            {ta.teacher_name
                              ? `${ta.teacher_name} (không còn trong DS)`
                              : "GV cũ (cần gán lại)"}
                          </option>
                        )}
                        {teachers
                          .filter((tc) => tc.is_active !== 0 || tc.id === ta.teacher_id)
                          .map((tc) => (
                            <option key={tc.id} value={tc.id}>
                              {tc.name} {tc.specialty ? `(${tc.specialty})` : ""}
                              {tc.is_active === 0 ? " [Đã khóa]" : ""}
                            </option>
                          ))}
                      </select>
                      <input
                        type="text"
                        value={ta.role || ""}
                        onChange={(e) => updateAssignment(idx, "role", e.target.value)}
                        placeholder="Vai trò..."
                        className="w-28 px-2.5 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-800 outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setTeacherAssignments((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label="Gỡ giáo viên khỏi ca"
                        className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg transition cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100 dark:border-slate-800 flex-wrap">
                      <select
                        value={ta.day || "Tất cả các ngày"}
                        onChange={(e) => updateAssignment(idx, "day", e.target.value)}
                        className="px-2 py-1 text-[11px] font-bold rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 outline-none"
                      >
                        <option value="Tất cả các ngày">Tất cả các ngày mở</option>
                        <optgroup label="Nhóm nhanh">
                          <option value="Thứ 2, Thứ 4, Thứ 6">Thứ 2, 4, 6</option>
                          <option value="Thứ 3, Thứ 5, Thứ 7">Thứ 3, 5, 7</option>
                          <option value="Thứ 7, Chủ Nhật">Cuối tuần (T7, CN)</option>
                        </optgroup>
                        <optgroup label="Từng thứ riêng">
                          {DAYS_OF_WEEK.map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </optgroup>
                      </select>
                      <div className="flex items-center gap-1.5 font-mono text-xs">
                        <input
                          type="time"
                          value={ta.start_time}
                          onChange={(e) => updateAssignment(idx, "start_time", e.target.value)}
                          className={TIME_INPUT_CLASS}
                        />
                        <span className="text-slate-400 font-bold">-</span>
                        <input
                          type="time"
                          value={ta.end_time}
                          onChange={(e) => updateAssignment(idx, "end_time", e.target.value)}
                          className={TIME_INPUT_CLASS}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
              {teacherAssignments.length === 0 && (
                <div className="text-center py-4 text-xs text-slate-400">
                  Chưa phân công giáo viên đứng ca. Bấm &quot;+ Thêm ca GV&quot; để gán Thầy/Cô.
                </div>
              )}
            </div>
          </div>
        </form>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/40 flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition cursor-pointer"
          >
            Hủy
          </button>
          <button
            type="submit"
            form="class-drawer-form"
            disabled={isSaving}
            className="px-5 py-2 text-xs font-bold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm transition flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>
              {isSaving ? "Đang lưu..." : isEditing ? "Lưu Cập Nhật Lớp" : "Lưu & Thêm Lớp Học"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
