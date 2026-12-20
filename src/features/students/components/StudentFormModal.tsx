"use client";

import React, { useState, useEffect } from "react";
import {
  Student,
  LevelSurcharge,
  TimeSlot,
  DiscountOption,
  Teacher,
  ScheduleItem,
  TuitionPackage,
  Subject,
  SchedulePreset,
  ClassRoom,
} from "@/lib/types";
import { calculateStudentTuition, formatVND, getTodayDateStr } from "@/lib/tuition";
import {
  checkClassCapacityForSchedule,
  serializeSessionClassOverrides,
} from "@/lib/shiftDetection";
import { PerSessionClassSelector } from "./PerSessionClassSelector";
import {
  normalizeDayOfWeek,
  parseExplicitTimeRangeMinutes,
  resolveFormScheduleEntries,
  sanitizeStudyTimeDetail,
} from "@/lib/scheduleDetailParser";
import { resolveStudentFormCatalogSelection } from "../utils/studentCatalogSelection";
import {
  FALLBACK_SCHEDULE_PRESETS,
  buildCreateScheduleState,
  buildEditScheduleState,
  buildTimeRangeWithDuration,
  extractClassDefaultSchedule,
} from "../utils/studentFormHelpers";
import { useToast } from "@/components/ui/Toast";
import {
  ZaloRecentChatsModal,
  RecentZaloChat,
} from "@/features/settings/components/tabs/ZaloBotTab";
import {
  User,
  Phone,
  MessageSquare,
  Layers,
  Percent,
  Save,
  Calendar,
  Check,
  ChevronDown,
  X,
  AlertTriangle,
  Package,
  CalendarDays,
  Sparkles,
  BookOpen,
  Building2,
  GraduationCap,
  Users,
  ShieldAlert,
  Lock,
  RefreshCw,
} from "lucide-react";

interface StudentFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
  studentToEdit?: Student | null;
  baseTuition: number;
  levels: LevelSurcharge[];
  timeSlots: TimeSlot[];
  teachers: Teacher[];
  discountPresets: DiscountOption[];
  tuitionPackages?: TuitionPackage[];
  subjects?: Subject[];
  classes?: ClassRoom[];
  students?: Student[];
  schedulePresets?: SchedulePreset[];
  schoolId?: string;
  initialTeacherId?: string;
  initialSubjectId?: string;
  initialClassId?: string;
  initialDay?: string;
  initialStartTime?: string;
  canManageTuition?: boolean;
  canViewTuition?: boolean;
}

export const StudentFormModal: React.FC<StudentFormModalProps> = ({
  isOpen,
  onClose,
  onSaved,
  studentToEdit,
  baseTuition,
  levels,
  timeSlots,
  teachers,
  discountPresets,
  tuitionPackages = [],
  subjects = [],
  classes = [],
  students = [],
  schedulePresets = [],
  schoolId,
  initialTeacherId,
  initialSubjectId,
  initialClassId,
  initialDay,
  initialStartTime,
  canManageTuition = true,
  canViewTuition = true,
}) => {
  const { showToast } = useToast();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [zaloChatId, setZaloChatId] = useState("");
  const [showZaloBotSection, setShowZaloBotSection] = useState(
    Boolean(studentToEdit?.zalo_chat_id)
  );
  const [levelId, setLevelId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [classId, setClassId] = useState("");
  const [timeSlotId, setTimeSlotId] = useState("");
  const [teacherId, setTeacherId] = useState("");
  const [tuitionPackageId, setTuitionPackageId] = useState("");
  const [startDate, setStartDate] = useState("");

  const [fixedSessionTime, setFixedSessionTime] = useState<string>("18:00 - 19:00");
  const [selectedDays, setSelectedDays] = useState<string[]>(["Thứ 2", "Thứ 4", "Thứ 6"]);
  const [sessionHours, setSessionHours] = useState<number>(1.5); // Thời lượng mỗi buổi theo kiểu lịch
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(null);
  const [selectedPresetName, setSelectedPresetName] = useState<string>("");
  const [sessionClassOverrides, setSessionClassOverrides] = useState<Record<string, string>>({});
  const [showPerSessionClassOverride, setShowPerSessionClassOverride] = useState(false);
  const [hasTouchedSchedule, setHasTouchedSchedule] = useState(false);
  const [allowOverCapacityOverride, setAllowOverCapacityOverride] = useState(false);
  const [initialScheduleBaseline, setInitialScheduleBaseline] = useState<{
    classId: string;
    daysKey: string;
    sessionTime: string;
    overridesKey: string;
  } | null>(null);

  // Discount
  const [isDiscountEnabled, setIsDiscountEnabled] = useState(false);
  const [discountPercentInput, setDiscountPercentInput] = useState<string>("");
  const discountPercent = Math.min(
    100,
    Math.max(0, Number(discountPercentInput.replace(",", ".")) || 0)
  );
  const [discountReason, setDiscountReason] = useState<string>("");
  const [isSaving, setIsSaving] = useState(false);
  const [isFetchingZaloChats, setIsFetchingZaloChats] = useState(false);
  const [zaloRecentChats, setZaloRecentChats] = useState<RecentZaloChat[]>([]);
  const [showZaloChatsModal, setShowZaloChatsModal] = useState(false);

  const handlePickZaloChatId = async () => {
    try {
      setIsFetchingZaloChats(true);
      showToast(
        "Đang lắng nghe Bot 20 giây — hãy nhờ phụ huynh nhắn 'Hi' cho Bot ngay bây giờ!",
        "info"
      );
      const token = typeof window !== "undefined" ? localStorage.getItem("admin_token") : null;
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token) headers["Authorization"] = `Bearer ${token}`;
      if (schoolId) headers["x-school-id"] = schoolId;

      const res = await fetch("/api/zalo-bot", {
        method: "POST",
        headers,
        body: JSON.stringify({
          action: "get_updates",
          school_id: schoolId || undefined,
          wait_seconds: 20,
        }),
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.recent_chats)) {
        if (data.recent_chats.length === 0) {
          showToast(
            data.message ||
              "Chưa thấy tin nhắn nào gửi tới Bot. Hãy nhờ phụ huynh nhắn 'Hi' cho Bot trước!",
            "info"
          );
        } else {
          setZaloRecentChats(data.recent_chats);
          setShowZaloChatsModal(true);
        }
      } else {
        showToast(data.message || "Không thể lấy danh sách Chat ID từ Zalo Bot!", "error");
      }
    } catch {
      showToast("Lỗi kết nối khi lấy Chat ID từ Zalo Bot!", "error");
    } finally {
      setIsFetchingZaloChats(false);
    }
  };

  // Lớp được chọn sẵn từ Sơ đồ lớp (giữ tham chiếu ổn định để effect không chạy lặp)
  const initialClassObj = React.useMemo(
    () => (initialClassId ? classes.find((c) => c.id === initialClassId) : undefined),
    [classes, initialClassId]
  );

  // Đồng bộ lựa chọn danh mục từ DB với danh mục hiện có của chi nhánh (tránh fallback ngầm làm lệch hiển thị & giá trị lưu)
  const resolvedCatalog = React.useMemo(
    () =>
      studentToEdit
        ? resolveStudentFormCatalogSelection(studentToEdit, {
            levels,
            subjects,
            tuitionPackages,
            classes,
          })
        : null,
    [studentToEdit, levels, subjects, tuitionPackages, classes]
  );

  const effectivePresets = React.useMemo(
    () =>
      schedulePresets && schedulePresets.length > 0 ? schedulePresets : FALLBACK_SCHEDULE_PRESETS,
    [schedulePresets]
  );

  const selectablePackages = React.useMemo(
    () =>
      tuitionPackages.filter(
        (pkg) => pkg.is_active !== 0 || (tuitionPackageId && pkg.id === tuitionPackageId)
      ),
    [tuitionPackages, tuitionPackageId]
  );

  useEffect(() => {
    if (studentToEdit) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Khởi tạo form một lần khi mount (modal remount bằng `key` mỗi lần mở/đổi học sinh).
      setName(studentToEdit.name || "");
      setPhone(studentToEdit.phone || "");
      setZaloChatId(studentToEdit.zalo_chat_id || "");
      setShowZaloBotSection(Boolean(studentToEdit.zalo_chat_id));
      setLevelId(resolvedCatalog?.levelId || (levels[0]?.id ?? ""));
      setSubjectId(resolvedCatalog?.subjectId || "");
      const effectiveClassId = resolvedCatalog?.classId || "";
      setClassId(effectiveClassId);
      setTimeSlotId(studentToEdit.time_slot_id || (timeSlots[0]?.id ?? ""));
      setTeacherId(effectiveClassId ? "" : studentToEdit.teacher_id || "");
      setTuitionPackageId(resolvedCatalog?.tuitionPackageId || "");
      setStartDate(studentToEdit.start_date || "");

      const sched = buildEditScheduleState(studentToEdit, effectivePresets);
      setSelectedDays(sched.selectedDays);
      setSessionHours(sched.sessionHours);
      setSelectedPresetId(sched.selectedPresetId);
      setSelectedPresetName(sched.selectedPresetName);
      setFixedSessionTime(sched.fixedSessionTime);
      setSessionClassOverrides(sched.sessionClassOverrides);
      setShowPerSessionClassOverride(Object.keys(sched.sessionClassOverrides).length > 0);
      setInitialScheduleBaseline({
        classId: effectiveClassId,
        daysKey: sched.selectedDays.join("|"),
        sessionTime: sched.fixedSessionTime.trim(),
        overridesKey: serializeSessionClassOverrides(sched.sessionClassOverrides, effectiveClassId),
      });

      setIsDiscountEnabled(Boolean(studentToEdit.is_discount_enabled));
      setDiscountPercentInput(
        studentToEdit.discount_percent ? String(studentToEdit.discount_percent) : ""
      );
      setDiscountReason(studentToEdit.discount_reason || "");
    } else {
      setName("");
      setPhone("");
      setZaloChatId("");
      setShowZaloBotSection(false);
      setLevelId(levels[0]?.id || "");
      setClassId(initialClassId || "");
      setTimeSlotId(timeSlots[0]?.id || "");

      let foundTeacher = initialTeacherId || "";
      let foundSubject = initialSubjectId || subjects[0]?.id || "";
      if (initialClassObj) {
        if (initialClassObj.subject_id) foundSubject = initialClassObj.subject_id;
        if (initialClassObj.teacher_id) foundTeacher = initialClassObj.teacher_id;
      }
      setSubjectId(foundSubject);
      // Không gán ngầm teachers[0] khi chưa chọn lớp & không truyền initialTeacherId
      setTeacherId(initialClassId ? "" : foundTeacher);
      const firstActivePkg = tuitionPackages.find((p) => p.is_active !== 0);
      setTuitionPackageId(canManageTuition ? firstActivePkg?.id || "" : "");
      setStartDate(getTodayDateStr());

      const sched = buildCreateScheduleState({
        initialDay,
        initialStartTime,
        initialClassObj,
        effectivePresets,
      });
      setSelectedDays(sched.selectedDays);
      setSessionHours(sched.sessionHours);
      setSelectedPresetId(sched.selectedPresetId);
      setSelectedPresetName(sched.selectedPresetName);
      setFixedSessionTime(sched.fixedSessionTime);
      setSessionClassOverrides({});
      setShowPerSessionClassOverride(false);
      setInitialScheduleBaseline(null);

      setIsDiscountEnabled(false);
      setDiscountPercentInput("");
      setDiscountReason("");
    }
  }, [
    studentToEdit,
    resolvedCatalog,
    isOpen,
    canManageTuition,
    levels,
    timeSlots,
    subjects,
    tuitionPackages,
    initialTeacherId,
    initialSubjectId,
    initialClassId,
    initialDay,
    initialStartTime,
    effectivePresets,
    initialClassObj,
  ]);

  // Compute live preview of tuition
  const selectedLevel = levels.find((l) => l.id === levelId);
  const activeFallbackLevel =
    !selectedLevel && resolvedCatalog?.fallbackLevelOption?.id === levelId
      ? resolvedCatalog.fallbackLevelOption
      : null;
  const selectedLevelSurcharge = selectedLevel
    ? selectedLevel.surcharge_amount
    : activeFallbackLevel
      ? activeFallbackLevel.surchargeAmount
      : 0;
  const selectedLevelSurchargeType =
    selectedLevel?.surcharge_type || activeFallbackLevel?.surchargeType || "fixed";
  const selectedPkg = tuitionPackages.find((p) => p.id === tuitionPackageId);
  const activeFallbackPkg =
    !selectedPkg && resolvedCatalog?.fallbackPackageOption?.id === tuitionPackageId
      ? resolvedCatalog.fallbackPackageOption
      : null;
  const liveBreakdown = calculateStudentTuition({
    packageAmount: selectedPkg
      ? selectedPkg.amount
      : activeFallbackPkg
        ? activeFallbackPkg.amount
        : null,
    packageName: selectedPkg ? selectedPkg.name : activeFallbackPkg ? activeFallbackPkg.name : null,
    baseTuition,
    levelSurcharge: selectedLevelSurcharge,
    levelSurchargeType: selectedLevelSurchargeType,
    levelName: selectedLevel?.level_name || activeFallbackLevel?.levelName,
    isDiscountEnabled,
    discountPercent,
  });
  const liveTuition = liveBreakdown.finalTuition;

  // Lịch học hiệu lực: tự động hợp nhất Thứ & khung giờ người dùng nhập trong ô Khung giờ với ngày theo kiểu lịch
  const effectiveSchedule = React.useMemo(
    () =>
      resolveFormScheduleEntries({
        sessionTimeStr: fixedSessionTime,
        fallbackDays: selectedDays,
        fallbackSessionHours: sessionHours,
      }),
    [fixedSessionTime, selectedDays, sessionHours]
  );

  // Chỉ đánh dấu kiểu lịch đang chọn nếu các ngày hiệu lực vẫn khớp kiểu lịch đó
  const activePresetId = React.useMemo(() => {
    const days = effectiveSchedule.effectiveDays;
    if (days.length === 0) return null;
    if (selectedPresetId) {
      const matched = effectivePresets.find((p) => p.id === selectedPresetId);
      if (matched) {
        const presetDays = (matched.days || []).map((d) => normalizeDayOfWeek(d)).filter(Boolean);
        if (presetDays.length === days.length && presetDays.every((d) => days.includes(d))) {
          return selectedPresetId;
        }
      }
    }
    const autoMatched = effectivePresets.find((p) => {
      const presetDays = (p.days || []).map((d) => normalizeDayOfWeek(d)).filter(Boolean);
      return presetDays.length === days.length && presetDays.every((d) => days.includes(d));
    });
    return autoMatched?.id || null;
  }, [selectedPresetId, effectiveSchedule, effectivePresets]);

  const isScheduleUnchanged = Boolean(
    studentToEdit?.id &&
    initialScheduleBaseline &&
    classId === initialScheduleBaseline.classId &&
    selectedDays.map((d) => normalizeDayOfWeek(d)).join("|") === initialScheduleBaseline.daysKey &&
    sanitizeStudyTimeDetail(fixedSessionTime) === initialScheduleBaseline.sessionTime &&
    serializeSessionClassOverrides(sessionClassOverrides, classId) ===
      initialScheduleBaseline.overridesKey
  );

  // Kiểm tra sĩ số thực tế theo ca & ngày hiệu lực của lớp học được chọn (hỗ trợ ghi đè lớp theo buổi)
  const classCapacityCheck = React.useMemo(() => {
    const hasOverrideClass = Object.values(sessionClassOverrides).some(Boolean);
    if (!classId && !hasOverrideClass) return null;
    return checkClassCapacityForSchedule({
      selectedClassId: classId,
      sessionClassOverrides,
      selectedDays,
      sessionTimeStr: fixedSessionTime,
      fallbackSessionHours: sessionHours,
      classes,
      allStudents: students,
      excludeStudentId: studentToEdit?.id,
      existingStudent: studentToEdit || undefined,
      isScheduleUnchanged,
    });
  }, [
    classId,
    sessionClassOverrides,
    selectedDays,
    fixedSessionTime,
    sessionHours,
    classes,
    students,
    studentToEdit,
    isScheduleUnchanged,
  ]);

  const handleApplyPreset = (preset: SchedulePreset) => {
    setHasTouchedSchedule(true);
    setAllowOverCapacityOverride(false);
    setSelectedPresetId(preset.id);
    setSelectedPresetName(preset.name);
    const days =
      preset.days && preset.days.length > 0
        ? preset.days.map((d) => normalizeDayOfWeek(d)).filter(Boolean)
        : ["Thứ 2"];
    setSelectedDays(days);
    const hPerSession = preset.hours_per_session || 1.5;
    setSessionHours(hPerSession);
    setFixedSessionTime(
      buildTimeRangeWithDuration(preset.default_start_time || "18:00", hPerSession)
    );
  };

  const isHardBlockedByCapacity = Boolean(
    classCapacityCheck && classCapacityCheck.isBlockingOverCapacity && !allowOverCapacityOverride
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast("Vui lòng nhập tên học sinh!", "error");
      return;
    }
    if (!levelId) {
      showToast("Vui lòng chọn Level cho học sinh!", "error");
      return;
    }

    if (hasTouchedSchedule && effectiveSchedule.hasInvalidTime) {
      showToast(
        effectiveSchedule.invalidTimeReason || "Khung giờ học không hợp lệ, vui lòng kiểm tra lại!",
        "error"
      );
      return;
    }

    const cleanedTimeStr = sanitizeStudyTimeDetail(fixedSessionTime);
    const isUnscheduledExisting =
      Boolean(studentToEdit?.id) &&
      !classId &&
      !cleanedTimeStr &&
      effectiveSchedule.effectiveDays.length === 0;
    if (!isUnscheduledExisting && effectiveSchedule.effectiveDays.length === 0) {
      showToast("Vui lòng chọn kiểu lịch hoặc nhập kèm Thứ học (VD: T2, T4 18h-19h30)!", "error");
      return;
    }

    if (isHardBlockedByCapacity) {
      showToast(
        classCapacityCheck?.warningMessage ||
          "Ca học của lớp đã đạt sĩ số tối đa, không thể lưu thêm học sinh!",
        "error"
      );
      return;
    }

    const finalStudyTimeDetail = isUnscheduledExisting ? "" : cleanedTimeStr || "18:00 - 19:00";
    const finalSessions = effectiveSchedule.totalSessions;
    const finalHours = effectiveSchedule.totalHoursPerWeek;
    const finalRegisteredDays = effectiveSchedule.effectiveDays.join(", ");

    const autoItems: ScheduleItem[] = effectiveSchedule.entries.map((entry, idx) => {
      const overrideCid = sessionClassOverrides[entry.day]?.trim();
      const extraClassId = overrideCid && overrideCid !== classId ? overrideCid : undefined;
      return {
        id: String(idx + 1),
        day: entry.day,
        start_time: entry.startTime,
        end_time: entry.endTime,
        hours: entry.hours,
        ...(extraClassId ? { class_id: extraClassId } : {}),
      };
    });

    const finalPresetName = activePresetId
      ? effectivePresets.find((p) => p.id === activePresetId)?.name || selectedPresetName || ""
      : "";

    try {
      setIsSaving(true);
      const isEdit = Boolean(studentToEdit?.id);
      const url = isEdit ? `/api/students/${studentToEdit?.id}` : "/api/students";
      const method = isEdit ? "PUT" : "POST";

      const token = typeof window !== "undefined" ? localStorage.getItem("admin_token") : null;
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token) headers["Authorization"] = `Bearer ${token}`;
      if (schoolId) headers["x-school-id"] = schoolId;

      const payload: Record<string, unknown> = {
        school_id: schoolId || undefined,
        name: name.trim(),
        phone: phone.trim(),
        zalo_chat_id: zaloChatId.trim(),
        level_id: levelId,
        subject_id: subjectId || null,
        class_id: classId || null,
        time_slot_id: timeSlotId || timeSlots[0]?.id || "",
        teacher_id: classId ? null : teacherId || null,
        start_date: startDate.trim() || null,
        duration_mode: "by_sessions",
        sessions_per_week: finalSessions,
        hours_per_week: finalHours,
        registered_days: finalRegisteredDays,
        study_time_detail: finalStudyTimeDetail,
        schedule_details_json: JSON.stringify(autoItems),
        schedule_preset_name: finalPresetName,
      };
      if (canManageTuition) {
        payload.tuition_package_id = tuitionPackageId || null;
        payload.is_discount_enabled = isDiscountEnabled ? 1 : 0;
        payload.discount_percent = isDiscountEnabled ? Number(discountPercent) || 0 : 0;
        payload.discount_reason = isDiscountEnabled ? discountReason.trim() : "";
      }

      const res = await fetch(url, {
        method,
        headers,
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (data.success) {
        showToast(
          isEdit ? "Cập nhật thông tin học sinh thành công!" : "Thêm học sinh mới thành công!",
          "success"
        );
        onSaved();
        onClose();
      } else {
        showToast(data.message || "Không thể lưu thông tin!", "error");
      }
    } catch {
      showToast("Lỗi kết nối tới máy chủ!", "error");
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto font-sans">
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl w-full max-w-2xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-6 py-4.5 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-950/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 flex items-center justify-center shadow-xs">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-slate-900 dark:text-white tracking-tight">
                {studentToEdit ? "Chỉnh Sửa Thông Tin Học Sinh" : "Thêm Học Sinh Mới"}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Điền thông tin liên lạc, xếp lớp, phân công giáo viên và thời lượng học
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4.5">
          {/* Full Name */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
              Họ và tên học sinh <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nhập họ và tên học sinh"
                className="w-full pl-10 pr-4 py-2.5 text-sm font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:ring-2 focus:ring-indigo-500 outline-none transition"
              />
            </div>
          </div>

          {/* Phone & Start Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                Số điện thoại phụ huynh
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0901234567 (Tùy chọn)"
                  className="w-full pl-10 pr-4 py-2.5 text-sm font-mono font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:ring-2 focus:ring-indigo-500 outline-none transition"
                />
              </div>
              <p className="text-[10px] text-slate-400 mt-1">
                Hệ thống tự tạo link mở Zalo từ số điện thoại này.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                Ngày bắt đầu học
              </label>
              <div className="flex items-center gap-2">
                <div className="relative flex-1 min-w-0">
                  <CalendarDays className="w-4 h-4 text-indigo-500 absolute left-3 top-3 pointer-events-none" />
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 text-sm font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:ring-2 focus:ring-indigo-500 outline-none transition"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setStartDate(getTodayDateStr())}
                  className="px-3 py-2.5 text-xs font-bold rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/70 text-indigo-700 dark:text-indigo-300 transition shrink-0 cursor-pointer"
                  title="Chọn ngày hôm nay"
                >
                  Hôm nay
                </button>
              </div>
            </div>
          </div>

          {/* Collapsible Zalo Bot Chat ID (Optional) */}
          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowZaloBotSection((p) => !p)}
              className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100/70 dark:hover:bg-slate-800/60 transition cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <MessageSquare className="w-3.5 h-3.5 text-indigo-500" />
                <span>Kết nối Zalo Bot (Tùy chọn)</span>
                {zaloChatId.trim() && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 font-mono">
                    {zaloChatId.trim()}
                  </span>
                )}
              </span>
              <ChevronDown
                className={`w-4 h-4 text-slate-400 transition-transform ${showZaloBotSection ? "rotate-180" : ""}`}
              />
            </button>

            {showZaloBotSection && (
              <div className="px-3.5 pb-3.5 pt-1 border-t border-slate-200/60 dark:border-slate-800 space-y-1.5">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={zaloChatId}
                    onChange={(e) => setZaloChatId(e.target.value)}
                    placeholder="Nhập hoặc dò dãy số Chat ID từ Bot"
                    className="flex-1 min-w-0 px-3 py-2 text-xs font-mono font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none transition"
                  />
                  <button
                    type="button"
                    disabled={isFetchingZaloChats}
                    onClick={handlePickZaloChatId}
                    className="px-3 py-2 text-xs font-bold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white shrink-0 transition flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                    title="Lấy nhanh Chat ID từ người vừa nhắn cho Bot"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${isFetchingZaloChats ? "animate-spin" : ""}`}
                    />
                    <span>{isFetchingZaloChats ? "Đang dò..." : "Lấy từ Bot"}</span>
                  </button>
                </div>
                <p className="text-[10px] text-slate-400">
                  Chỉ lấy được sau khi phụ huynh nhắn tin cho Bot của trung tâm.
                </p>
              </div>
            )}
          </div>

          {/* Class, Level & Subject (Hệ thống tự động xếp giáo viên theo ca của Lớp) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                Lớp học tham gia
              </label>
              <div className="relative">
                <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <select
                  value={classId}
                  onChange={(e) => {
                    const cId = e.target.value;
                    setClassId(cId);
                    setAllowOverCapacityOverride(false);
                    if (cId) {
                      setTeacherId("");
                    } else if (
                      studentToEdit &&
                      !studentToEdit.class_id &&
                      studentToEdit.teacher_id
                    ) {
                      setTeacherId(studentToEdit.teacher_id);
                    }
                    const matchedClass = classes.find((c) => c.id === cId);
                    if (matchedClass) {
                      if (matchedClass.subject_id) setSubjectId(matchedClass.subject_id);
                      if (!studentToEdit && !hasTouchedSchedule) {
                        const classSched = extractClassDefaultSchedule(matchedClass);
                        if (classSched) {
                          setSelectedDays(classSched.days);
                          setFixedSessionTime(classSched.timeRange);
                          setSessionHours(classSched.hours);
                        }
                      }
                    }
                  }}
                  className="w-full pl-10 pr-4 py-2.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 outline-none hover:border-slate-300 transition"
                >
                  <option value="">-- Chưa gán lớp --</option>
                  {resolvedCatalog?.fallbackClassOption && (
                    <option value={resolvedCatalog.fallbackClassOption.id}>
                      {resolvedCatalog.fallbackClassOption.label}
                    </option>
                  )}
                  {classes.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      {cls.name} {cls.room ? `(${cls.room})` : ""} - {cls.student_count || 0}/
                      {cls.max_students || 10} HS
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                Môn học đào tạo
              </label>
              <div className="relative">
                <BookOpen className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <select
                  value={subjectId}
                  onChange={(e) => setSubjectId(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 outline-none hover:border-slate-300 transition"
                >
                  <option value="">-- Mặc định / Chưa phân môn --</option>
                  {resolvedCatalog?.fallbackSubjectOption && (
                    <option value={resolvedCatalog.fallbackSubjectOption.id}>
                      {resolvedCatalog.fallbackSubjectOption.label}
                    </option>
                  )}
                  {subjects.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                Level / Trình độ <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Layers className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <select
                  value={levelId}
                  onChange={(e) => setLevelId(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 outline-none hover:border-slate-300 transition"
                >
                  {levels.length === 0 && !resolvedCatalog?.fallbackLevelOption ? (
                    <option value="">-- Chưa có Level nào (Vào Cài đặt để thêm) --</option>
                  ) : (
                    <>
                      {resolvedCatalog?.fallbackLevelOption && (
                        <option value={resolvedCatalog.fallbackLevelOption.id}>
                          {resolvedCatalog.fallbackLevelOption.label}
                          {canViewTuition && resolvedCatalog.fallbackLevelOption.surchargeAmount > 0
                            ? resolvedCatalog.fallbackLevelOption.surchargeType === "percent"
                              ? ` (+${resolvedCatalog.fallbackLevelOption.surchargeAmount}%)`
                              : ` (+${formatVND(resolvedCatalog.fallbackLevelOption.surchargeAmount)})`
                            : ""}
                        </option>
                      )}
                      {levels.map((lvl) => (
                        <option key={lvl.id} value={lvl.id}>
                          {lvl.level_name}
                          {canViewTuition && lvl.surcharge_amount > 0
                            ? lvl.surcharge_type === "percent"
                              ? ` (+${lvl.surcharge_amount}%)`
                              : ` (+${formatVND(lvl.surcharge_amount)})`
                            : ""}
                        </option>
                      ))}
                    </>
                  )}
                </select>
              </div>
            </div>
          </div>

          {!classId && (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                Giáo viên phụ trách (Khi chưa gán lớp)
              </label>
              <div className="relative">
                <GraduationCap className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <select
                  value={teacherId}
                  onChange={(e) => setTeacherId(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 outline-none hover:border-slate-300 transition"
                >
                  <option value="">-- Chưa phân công giáo viên --</option>
                  {teachers
                    .filter((tc) => tc.is_active !== 0 || tc.id === teacherId)
                    .map((tc) => (
                      <option key={tc.id} value={tc.id}>
                        {tc.name}
                      </option>
                    ))}
                </select>
              </div>
            </div>
          )}

          {/* Gói học phí áp dụng */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Gói Học Phí Áp Dụng
              </label>
              {!canManageTuition && (
                <span className="text-[10px] text-amber-600 dark:text-amber-400 font-bold flex items-center gap-1">
                  <Lock className="w-3 h-3" /> Cần quyền Học Phí để sửa
                </span>
              )}
            </div>
            <div className="relative">
              <Package className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <select
                disabled={!canManageTuition}
                value={tuitionPackageId}
                onChange={(e) => setTuitionPackageId(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 outline-none hover:border-slate-300 transition disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <option value="">-- Mặc định (Tính theo giá chuẩn cơ sở) --</option>
                {resolvedCatalog?.fallbackPackageOption && (
                  <option value={resolvedCatalog.fallbackPackageOption.id}>
                    {resolvedCatalog.fallbackPackageOption.label}
                    {canViewTuition && resolvedCatalog.fallbackPackageOption.amount > 0
                      ? ` (${formatVND(resolvedCatalog.fallbackPackageOption.amount)})`
                      : ""}
                  </option>
                )}
                {selectablePackages.map((pkg) => (
                  <option key={pkg.id} value={pkg.id}>
                    {pkg.name}
                    {pkg.is_active === 0 ? " (Đã tạm tắt)" : ""}
                    {canViewTuition
                      ? ` (${formatVND(pkg.amount)} • ${pkg.cycle_value} ${pkg.cycle_unit === "month" ? "tháng" : "tuần"})`
                      : ""}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* DURATION CONFIGURATION (KIỂU LỊCH HỌC & MA TRẬN TỰ TÍNH THEO SETTING) */}
          <div className="p-4.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
              <div>
                <span className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-indigo-600" />
                  Kiểu Lịch Học Áp Dụng (Theo Cấu Hình Cơ Sở)
                </span>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Chọn 1 trong các kiểu lịch mà cơ sở đã thiết lập. Ngày học và thời lượng buổi được
                  áp dụng tự động.
                </p>
              </div>
              <span className="self-start sm:self-auto text-[10px] text-indigo-600 dark:text-indigo-400 font-bold flex items-center gap-1 bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 rounded-md border border-indigo-200/60 dark:border-indigo-900/40">
                <Sparkles className="w-3 h-3" /> Chuẩn hóa từ Cài Đặt
              </span>
            </div>

            {/* Danh sách các kiểu lịch học dạng Cards để chọn trực tiếp */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
              {effectivePresets.map((preset) => {
                const isSelected = activePresetId === preset.id;
                const calcTotalH =
                  Math.round((preset.days?.length || 0) * (preset.hours_per_session || 1.5) * 10) /
                  10;
                return (
                  <div
                    key={preset.id}
                    onClick={() => handleApplyPreset(preset)}
                    className={`p-3.5 rounded-2xl border-2 transition cursor-pointer flex flex-col justify-between ${
                      isSelected
                        ? "border-indigo-600 bg-indigo-50/80 dark:bg-indigo-950/40 shadow-xs ring-2 ring-indigo-600/20"
                        : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs font-black text-slate-900 dark:text-white truncate">
                          {preset.name}
                        </span>
                        {isSelected ? (
                          <div className="w-4 h-4 rounded-full bg-indigo-600 text-white flex items-center justify-center shrink-0">
                            <Check className="w-3 h-3 stroke-[3]" />
                          </div>
                        ) : (
                          preset.is_default && (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 shrink-0">
                              Mặc định
                            </span>
                          )
                        )}
                      </div>

                      {/* Badges các ngày trong tuần của kiểu này */}
                      <div className="flex flex-wrap gap-1 my-2">
                        {(preset.days || []).map((d) => (
                          <span
                            key={d}
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                              isSelected
                                ? "bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 font-bold"
                                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                            }`}
                          >
                            {d}
                          </span>
                        ))}
                      </div>

                      <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        {preset.days?.length || 0} buổi × {preset.hours_per_session}h ={" "}
                        <strong className="text-indigo-600 dark:text-indigo-400 font-black">
                          {calcTotalH}h / tuần
                        </strong>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Khung giờ vào lớp & Ma trận chi tiết */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 block mb-1">
                  Khung giờ vào lớp mỗi buổi:
                </label>
                <input
                  type="text"
                  value={fixedSessionTime}
                  onChange={(e) => {
                    const val = e.target.value;
                    setHasTouchedSchedule(true);
                    setAllowOverCapacityOverride(false);
                    setFixedSessionTime(val);
                    const parsedRange = parseExplicitTimeRangeMinutes(val);
                    if (parsedRange) setSessionHours(parsedRange.hours);
                  }}
                  placeholder="18:00 - 19:30 hoặc T4, T5 (18h-19h30)"
                  className="w-full px-3 py-2 text-xs font-bold font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <span className="text-[10px] text-slate-400 mt-0.5 block">
                  Tự đồng bộ ngày & sĩ số thực tế khi đổi giờ hoặc nhập kèm thứ (VD: T4, T5
                  (18h-19h30))
                </span>
              </div>

              {/* Thẻ Ma Trận Tính Toán Tự Động */}
              <div className="p-3 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200/80 dark:border-indigo-900/50 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-indigo-700 dark:text-indigo-300 block">
                    Ma trận thời lượng tự động:
                  </span>
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-100 mt-0.5">
                    {effectiveSchedule.isUniformTime ? (
                      <>
                        {effectiveSchedule.totalSessions} buổi ×{" "}
                        {effectiveSchedule.avgHoursPerSession}h/buổi ={" "}
                      </>
                    ) : (
                      <>{effectiveSchedule.totalSessions} buổi = </>
                    )}
                    <span className="text-sm font-black text-indigo-600 dark:text-indigo-400">
                      {effectiveSchedule.totalHoursPerWeek} tiếng / tuần
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
                    Ngày học: {effectiveSchedule.effectiveDays.join(", ") || "Chưa chọn"}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] font-mono text-slate-500 block">Quy đổi:</span>
                  <span className="text-xs font-black text-indigo-700 dark:text-indigo-300 font-mono">
                    {Math.round(effectiveSchedule.totalHoursPerWeek * 60)} phút / tuần
                  </span>
                </div>
              </div>
            </div>

            {/* TÙY CHỌN GHI ĐÈ LỚP RIÊNG THEO TỪNG BUỔI */}
            <PerSessionClassSelector
              days={effectiveSchedule.effectiveDays}
              defaultClassId={classId}
              classes={classes}
              overrides={sessionClassOverrides}
              isOpen={showPerSessionClassOverride}
              onToggle={(nextOpen) => setShowPerSessionClassOverride(nextOpen)}
              onChangeOverride={(day, nextClassId) => {
                setAllowOverCapacityOverride(false);
                setSessionClassOverrides((prev) => {
                  const next = { ...prev };
                  if (!nextClassId || nextClassId === classId) delete next[day];
                  else next[day] = nextClassId;
                  return next;
                });
              }}
            />

            {/* CẢNH BÁO / THÔNG TIN SĨ SỐ CA HỌC CỦA LỚP */}
            {classCapacityCheck && (
              <div
                className={`p-3.5 rounded-2xl border transition ${
                  classCapacityCheck.isBlockingOverCapacity && !allowOverCapacityOverride
                    ? "bg-rose-50/90 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800"
                    : classCapacityCheck.isInclusiveFull ||
                        classCapacityCheck.isOverCapacity ||
                        classCapacityCheck.peakInclusiveCount >=
                          classCapacityCheck.maxCapacity * 0.8
                      ? "bg-amber-50/90 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800"
                      : "bg-emerald-50/90 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {classCapacityCheck.isBlockingOverCapacity && !allowOverCapacityOverride ? (
                      <div className="w-6 h-6 rounded-lg bg-rose-600 text-white flex items-center justify-center shrink-0">
                        <ShieldAlert className="w-3.5 h-3.5 stroke-[2.5]" />
                      </div>
                    ) : (
                      <div className="w-6 h-6 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
                        <Users className="w-3.5 h-3.5 stroke-[2.5]" />
                      </div>
                    )}
                    <div>
                      <span className="text-xs font-black uppercase tracking-wider block text-slate-900 dark:text-white">
                        Kiểm Tra Sĩ Số Ca Lớp Thực Tế
                      </span>
                      <span className="text-[11px] text-slate-600 dark:text-slate-300">
                        Khung giờ:{" "}
                        <strong>
                          {classCapacityCheck.timeRangeDisplay ||
                            fixedSessionTime ||
                            "18:00 - 19:30"}
                        </strong>{" "}
                        • Sĩ số tối đa: <strong>{classCapacityCheck.maxCapacity} HS / ca</strong>
                      </span>
                    </div>
                  </div>

                  <span
                    className={`text-[10px] font-black uppercase px-2.5 py-1 rounded-lg shrink-0 ${
                      classCapacityCheck.isBlockingOverCapacity && !allowOverCapacityOverride
                        ? "bg-rose-600 text-white shadow-xs"
                        : classCapacityCheck.isInclusiveFull ||
                            classCapacityCheck.isOverCapacity ||
                            classCapacityCheck.peakInclusiveCount >=
                              classCapacityCheck.maxCapacity * 0.8
                          ? "bg-amber-500 text-white"
                          : "bg-emerald-600 text-white"
                    }`}
                  >
                    {classCapacityCheck.isBlockingOverCapacity && !allowOverCapacityOverride
                      ? "⚠️ ĐÃ ĐẦY CA"
                      : classCapacityCheck.isBlockingOverCapacity && allowOverCapacityOverride
                        ? "ĐÃ MỞ KHÓA VƯỢT SĨ SỐ"
                        : classCapacityCheck.isInclusiveFull || classCapacityCheck.isOverCapacity
                          ? "CA ĐỦ CHỖ • VẪN LƯU ĐƯỢC"
                          : `SĨ SỐ CA: ${classCapacityCheck.peakInclusiveCount}/${classCapacityCheck.maxCapacity} HS`}
                  </span>
                </div>

                {/* Danh sách sĩ số từng ngày đã chọn */}
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 mt-2.5 pt-2 border-t border-slate-200/60 dark:border-slate-800">
                  {classCapacityCheck.dayDetails.map((dayItem, idx) => {
                    const displayCount = dayItem.isBlockingOverCapacity
                      ? dayItem.occupiedCount
                      : dayItem.inclusiveOccupiedCount;
                    const percent = Math.min(
                      100,
                      Math.round((displayCount / (dayItem.maxCapacity || 1)) * 100)
                    );
                    const dayIsFullNonBlocking =
                      !dayItem.isBlockingOverCapacity &&
                      (dayItem.isInclusiveFull || dayItem.isOverCapacity);
                    return (
                      <div
                        key={`${dayItem.day}-${dayItem.timeRangeDisplay || idx}`}
                        className={`p-2 rounded-xl border text-[11px] flex flex-col justify-between ${
                          dayItem.isBlockingOverCapacity && !allowOverCapacityOverride
                            ? "bg-rose-100/70 dark:bg-rose-900/50 border-rose-300 dark:border-rose-700 text-rose-900 dark:text-rose-200"
                            : dayIsFullNonBlocking || dayItem.isBlockingOverCapacity
                              ? "bg-amber-100/60 dark:bg-amber-900/40 border-amber-300 dark:border-amber-700 text-amber-950 dark:text-amber-200"
                              : "bg-white/80 dark:bg-slate-900/80 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                        }`}
                      >
                        <div className="flex items-center justify-between font-bold mb-1 gap-1">
                          <span className="truncate">{dayItem.day}</span>
                          <span
                            className={`font-black shrink-0 ${
                              dayItem.isBlockingOverCapacity && !allowOverCapacityOverride
                                ? "text-rose-600 dark:text-rose-400"
                                : dayIsFullNonBlocking || dayItem.isBlockingOverCapacity
                                  ? "text-amber-600 dark:text-amber-400"
                                  : "text-indigo-600 dark:text-indigo-400"
                            }`}
                          >
                            {displayCount}/{dayItem.maxCapacity}
                          </span>
                        </div>
                        {classCapacityCheck.hasMultipleClasses && dayItem.className && (
                          <span className="text-[9.5px] font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50/90 dark:bg-indigo-950/60 px-1.5 py-0.5 rounded mb-1 block truncate">
                            {dayItem.className}
                          </span>
                        )}
                        {!effectiveSchedule.isUniformTime && dayItem.timeRangeDisplay && (
                          <span className="text-[9.5px] font-mono text-slate-500 dark:text-slate-400 mb-1 block">
                            {dayItem.timeRangeDisplay}
                          </span>
                        )}

                        {/* Thanh phần trăm sĩ số */}
                        <div className="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden mb-1">
                          <div
                            className={`h-full transition-all duration-300 rounded-full ${
                              dayItem.isBlockingOverCapacity && !allowOverCapacityOverride
                                ? "bg-rose-600"
                                : dayIsFullNonBlocking ||
                                    dayItem.isBlockingOverCapacity ||
                                    percent >= 80
                                  ? "bg-amber-500"
                                  : "bg-emerald-500"
                            }`}
                            style={{ width: `${percent}%` }}
                          />
                        </div>

                        <span className="text-[9px] text-slate-500 dark:text-slate-400 truncate">
                          {dayItem.isBlockingOverCapacity
                            ? "Hết chỗ nhận thêm"
                            : dayIsFullNonBlocking
                              ? "HS đang ở sẵn ca này"
                              : `Còn trống ${dayItem.remainingSlots} chỗ`}
                        </span>

                        {dayItem.overlappingStudents && dayItem.overlappingStudents.length > 0 && (
                          <div className="mt-1.5 pt-1.5 border-t border-slate-200/60 dark:border-slate-700/60 flex flex-wrap gap-1 max-h-16 overflow-y-auto scrollbar-none">
                            {dayItem.overlappingStudents.map((st) => (
                              <span
                                key={st.id}
                                className="text-[9.5px] font-semibold px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 truncate max-w-full"
                                title={`${st.name} (${st.timeDetail || ""})`}
                              >
                                {st.name}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {classCapacityCheck.warningMessage && (
                  <p
                    className={`text-[11px] font-bold mt-2 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border ${
                      classCapacityCheck.isBlockingOverCapacity && !allowOverCapacityOverride
                        ? "text-rose-600 dark:text-rose-400 bg-rose-100/50 dark:bg-rose-900/30 border-rose-200 dark:border-rose-800/50"
                        : "text-amber-800 dark:text-amber-300 bg-amber-100/60 dark:bg-amber-900/30 border-amber-200 dark:border-amber-800/50"
                    }`}
                  >
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>{classCapacityCheck.warningMessage}</span>
                  </p>
                )}

                {classCapacityCheck.isBlockingOverCapacity && (
                  <label className="mt-2 flex items-center gap-2 text-[11px] font-bold text-slate-800 dark:text-slate-200 cursor-pointer select-none px-2.5 py-1.5 rounded-lg bg-white/80 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700">
                    <input
                      type="checkbox"
                      checked={allowOverCapacityOverride}
                      onChange={(e) => setAllowOverCapacityOverride(e.target.checked)}
                      className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                    />
                    <span>Vẫn cho phép lưu vượt sĩ số tối đa của ca (Quản lý xác nhận)</span>
                  </label>
                )}
              </div>
            )}
          </div>

          {/* Discount Section */}
          <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-800/40 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5 uppercase tracking-wider">
                  <Percent className="w-4 h-4 text-indigo-500" />
                  Áp Dụng Chiết Khấu / Giảm Giá
                </span>
                {!canManageTuition && (
                  <span className="text-[10px] text-amber-600 dark:text-amber-400 font-bold flex items-center gap-1 mt-0.5">
                    <Lock className="w-3 h-3" /> Cần quyền Học Phí để sửa
                  </span>
                )}
              </div>
              <label
                className={`relative inline-flex items-center ${canManageTuition ? "cursor-pointer" : "cursor-not-allowed opacity-60"}`}
              >
                <input
                  type="checkbox"
                  disabled={!canManageTuition}
                  checked={isDiscountEnabled}
                  onChange={(e) => setIsDiscountEnabled(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-10 h-5.5 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[3px] after:left-[3px] after:bg-white after:rounded-full after:h-4.5 after:w-4.5 after:transition-all peer-checked:bg-indigo-600"></div>
              </label>
            </div>

            {isDiscountEnabled && (
              <div className="space-y-2.5 pt-1 animate-in fade-in duration-150">
                <div className="flex flex-wrap gap-1.5">
                  {discountPresets.map((preset) => (
                    <button
                      type="button"
                      key={preset.id}
                      disabled={!canManageTuition}
                      onClick={() => {
                        setDiscountPercentInput(String(preset.percentage));
                        if (preset.label && !preset.label.startsWith("Giảm ") && !discountReason) {
                          setDiscountReason(preset.label);
                        }
                      }}
                      className={`px-3 py-1 text-xs font-bold rounded-xl border transition ${
                        discountPercent === preset.percentage
                          ? "bg-indigo-600 text-white border-indigo-600 shadow-2xs"
                          : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700"
                      } disabled:opacity-50 disabled:cursor-not-allowed`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <span className="text-xs font-semibold text-slate-500">Hoặc tự nhập:</span>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="any"
                    inputMode="decimal"
                    disabled={!canManageTuition}
                    value={discountPercentInput}
                    onChange={(e) => setDiscountPercentInput(e.target.value)}
                    placeholder="0"
                    className="w-20 px-2.5 py-1 text-xs font-black rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-center outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
                  />
                  <span className="text-xs font-bold text-slate-500">%</span>
                </div>

                <div className="pt-1">
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                    Lý do được giảm học phí:
                  </label>
                  <input
                    type="text"
                    disabled={!canManageTuition}
                    value={discountReason}
                    onChange={(e) => setDiscountReason(e.target.value)}
                    placeholder="VD: Anh em ruột cùng học, Học sinh có hoàn cảnh khó khăn, Đăng ký sớm..."
                    className="w-full px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-indigo-500 outline-none transition disabled:opacity-50 disabled:cursor-not-allowed"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Standard Tuition Live Preview */}
          <div className="p-4 rounded-2xl bg-gradient-to-tr from-indigo-50 to-purple-50 dark:from-indigo-950/40 dark:to-purple-950/30 border border-indigo-100 dark:border-indigo-900/60 flex items-center justify-between">
            <div className="space-y-0.5">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                {selectedPkg || activeFallbackPkg
                  ? `Học phí dự tính (${selectedPkg?.name || activeFallbackPkg?.name}):`
                  : "Học phí chuẩn tự tính (Mặc định):"}
              </span>
              <span className="text-[11px] text-slate-600 dark:text-slate-400 font-medium block">
                Công thức:{" "}
                <strong className="text-indigo-600 dark:text-indigo-400">
                  {!canViewTuition ? "••••••" : liveBreakdown.formulaText}
                </strong>
              </span>
              {selectedPkg && (
                <span className="text-[10px] text-purple-600 dark:text-purple-400 font-bold block">
                  Chu kỳ: {selectedPkg.cycle_value}{" "}
                  {selectedPkg.cycle_unit === "month" ? "tháng" : "tuần"}
                </span>
              )}
            </div>
            <div className="text-right shrink-0 pl-3">
              <span className="text-lg font-black text-indigo-700 dark:text-indigo-300 block">
                {!canViewTuition ? (
                  <span className="font-mono tracking-widest text-slate-400">•••••• đ</span>
                ) : (
                  formatVND(liveTuition)
                )}
              </span>
              <span className="text-[10px] font-bold text-slate-400">/ chu kỳ</span>
            </div>
          </div>

          {/* Form Actions */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold rounded-xl text-slate-600 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              Hủy bỏ
            </button>
            <button
              type="submit"
              disabled={isSaving || isHardBlockedByCapacity}
              className="flex items-center gap-1.5 px-5 py-2.5 text-xs font-black uppercase tracking-wider text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-md shadow-indigo-600/25 transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Save className="w-4 h-4 stroke-[2.5]" />
              {isSaving
                ? "Đang lưu..."
                : isHardBlockedByCapacity
                  ? "Ca học đã đầy"
                  : studentToEdit
                    ? "Lưu thay đổi"
                    : "Tạo học sinh"}
            </button>
          </div>
        </form>
      </div>

      <ZaloRecentChatsModal
        isOpen={showZaloChatsModal}
        recentChatsList={zaloRecentChats}
        onClose={() => setShowZaloChatsModal(false)}
        onSelectChat={(chatId, fromName) => {
          setZaloChatId(chatId);
          setShowZaloChatsModal(false);
          showToast(`Đã chọn Chat ID của ${fromName}!`, "success");
        }}
      />
    </div>
  );
};
