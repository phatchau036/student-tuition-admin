"use client";

import React, { useState, useEffect } from "react";
import { formatTimeSlotLabel, getTodayDateStr } from "@/lib/tuition";
import { TimeSlot, TeacherDaySchedule, TeacherLeave, DbRow } from "@/lib/types";
import {
  GraduationCap,
  Clock,
  MessageCircle,
  AlertCircle,
  CheckCircle2,
  Building2,
  Search,
  UserCheck,
  CalendarCheck,
  CalendarDays,
  Layers,
  LogOut,
  Sun,
  Moon,
  Check,
  X,
  CalendarX,
  KeyRound,
} from "lucide-react";
import { useTheme } from "@/lib/ThemeContext";
import { DEFAULT_MINUTES_PER_SESSION } from "@/lib/constants";
import {
  TeacherProfile,
  TeacherStudent,
  TeacherClassItem,
  TeacherMakeupItem,
  TeacherLevelOption,
  AttendanceRecordState,
  AttendanceShiftStudentInput,
} from "@/features/teacher/components/teacherTypes";
import { TeacherLoginScreen } from "@/features/teacher/components/TeacherLoginScreen";
import { TeacherAttendanceTab } from "@/features/teacher/components/TeacherAttendanceTab";
import { TeacherScheduleTab } from "@/features/teacher/components/TeacherScheduleTab";
import { TeacherStudentsMakeupsTab } from "@/features/teacher/components/TeacherStudentsMakeupsTab";
import { TeacherLeaveTab } from "@/features/teacher/components/TeacherLeaveTab";
import { TeacherModals } from "@/features/teacher/components/TeacherModals";

export default function TeacherPortal() {
  const { theme, toggleTheme } = useTheme();
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [inputPhone, setInputPhone] = useState("");
  const [activeTeacher, setActiveTeacher] = useState<TeacherProfile | null>(null);

  const [students, setStudents] = useState<TeacherStudent[]>([]);
  const [weeklySchedule, setWeeklySchedule] = useState<TeacherDaySchedule[]>([]);
  const [classes, setClasses] = useState<TeacherClassItem[]>([]);
  const [makeups, setMakeups] = useState<TeacherMakeupItem[]>([]);
  const [levels, setLevels] = useState<TeacherLevelOption[]>([]);
  const [timeSlots, setTimeSlots] = useState<TimeSlot[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<
    "attendance" | "schedule" | "classes" | "all" | "makeups" | "leave"
  >("attendance");
  const [selectedDayFilter, setSelectedDayFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Điểm danh & Nhận xét buổi học
  const [selectedAttendanceDate, setSelectedAttendanceDate] = useState<string>("");
  const [todayDateStr, setTodayDateStr] = useState<string>("");
  const [attendanceRecords, setAttendanceRecords] = useState<Record<string, AttendanceRecordState>>(
    {}
  );
  const [isSavingAttendance, setIsSavingAttendance] = useState(false);
  const [savedSuccessShiftId, setSavedSuccessShiftId] = useState<string | null>(null);
  const [loadingAiKey, setLoadingAiKey] = useState<string | null>(null);

  // Đơn xin nghỉ của giáo viên
  const [teacherLeaves, setTeacherLeaves] = useState<TeacherLeave[]>([]);
  const [leaveDate, setLeaveDate] = useState<string>("");
  const [leaveShiftDesc, setLeaveShiftDesc] = useState<string>("Cả ngày");
  const [leaveReason, setLeaveReason] = useState<string>("");
  const [leaveSubstituteTeacherId, setLeaveSubstituteTeacherId] = useState<string>("");
  const [allSchoolTeachers, setAllSchoolTeachers] = useState<{ id: string; name: string }[]>([]);
  const [isSubmittingLeave, setIsSubmittingLeave] = useState<boolean>(false);

  // Level Upgrade Modal State
  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);
  const [targetStudent, setTargetStudent] = useState<TeacherStudent | TeacherMakeupItem | null>(
    null
  );
  const [newLevelId, setNewLevelId] = useState("");
  const [isSubmittingLevel, setIsSubmittingLevel] = useState(false);

  // Mật khẩu & Đổi mật khẩu giáo viên
  const [inputPassword, setInputPassword] = useState("");
  const [isChangePasswordModalOpen, setIsChangePasswordModalOpen] = useState(false);
  const [currentPasswordInput, setCurrentPasswordInput] = useState("");
  const [newPasswordInput, setNewPasswordInput] = useState("");
  const [confirmPasswordInput, setConfirmPasswordInput] = useState("");
  const [isSubmittingChangePass, setIsSubmittingChangePass] = useState(false);

  // Zalo Connection Modal State
  const [isZaloModalOpen, setIsZaloModalOpen] = useState(false);
  const [zaloChatIdInput, setZaloChatIdInput] = useState("");
  const [isSubmittingZalo, setIsSubmittingZalo] = useState(false);
  const [zaloBotName, setZaloBotName] = useState("");
  const [isBotConfigured, setIsBotConfigured] = useState(false);

  // Toast
  const [toastMessage, setToastMessage] = useState<{
    text: string;
    type: "success" | "error";
  } | null>(null);

  const showToast = (text: string, type: "success" | "error" = "success") => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 3000);
  };

  const getTeacherHeaders = (jsonContentType = false): Record<string, string> => {
    const token = typeof window !== "undefined" ? localStorage.getItem("teacher_token") : null;
    const headers: Record<string, string> = {};
    if (jsonContentType) headers["Content-Type"] = "application/json";
    if (token) headers["Authorization"] = `Bearer ${token}`;
    return headers;
  };

  const clearTeacherSessionStorage = () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem("teacher_token");
      localStorage.removeItem("teacher_phone");
      localStorage.removeItem("active_teacher_id");
    }
  };

  const applyTeacherPayload = (data: {
    teacher: TeacherProfile;
    students?: TeacherStudent[];
    weekly_schedule?: TeacherDaySchedule[];
    classes?: TeacherClassItem[];
    makeups?: TeacherMakeupItem[];
    levels?: TeacherLevelOption[];
    time_slots?: TimeSlot[];
    zalo_bot_name?: string;
    is_bot_configured?: boolean;
    leaves?: TeacherLeave[];
  }) => {
    setActiveTeacher(data.teacher);
    setStudents(data.students || []);
    setWeeklySchedule(data.weekly_schedule || []);
    setClasses(data.classes || []);
    setMakeups(data.makeups || []);
    setLevels(data.levels || []);
    setTimeSlots(data.time_slots || []);
    setZaloBotName(data.zalo_bot_name || "");
    setIsBotConfigured(Boolean(data.is_bot_configured));
    setTeacherLeaves(data.leaves || []);
    if (data.teacher?.zalo_chat_id) {
      setZaloChatIdInput(data.teacher.zalo_chat_id);
    }
  };

  const loadAllSchoolTeachers = async () => {
    try {
      const res = await fetch("/api/teacher", {
        headers: getTeacherHeaders(false),
      });
      const json = await res.json();
      if (json.success && json.data?.teachers) {
        setAllSchoolTeachers(
          (json.data.teachers as DbRow[]).map((t) => ({
            id: String(t.id),
            name: String(t.name),
          }))
        );
      }
    } catch {
      /* Bỏ qua lỗi tải danh sách GV gợi ý dạy thay */
    }
  };

  // Restore saved token session on mount
  useEffect(() => {
    const today = getTodayDateStr();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Khởi tạo ngày hiện tại phía client để tránh SSR mismatch.
    setTodayDateStr(today);
    setSelectedAttendanceDate(today);
    setLeaveDate(today);

    const restoreSession = async () => {
      if (typeof window === "undefined") return;
      const savedPhone = localStorage.getItem("teacher_phone");
      if (savedPhone) setInputPhone(savedPhone);

      const savedToken = localStorage.getItem("teacher_token");
      if (!savedToken) return;

      try {
        setIsLoading(true);
        const res = await fetch("/api/teacher?teacher_id=me", {
          headers: getTeacherHeaders(false),
        });
        const json = await res.json();
        if (json.success && json.data?.teacher) {
          applyTeacherPayload(json.data);
          setIsLoggedIn(true);
          loadAllSchoolTeachers();
        } else if (res.status === 401 || res.status === 403 || !json.success) {
          clearTeacherSessionStorage();
          setIsLoggedIn(false);
        }
      } catch {
        setIsLoggedIn(false);
      } finally {
        setIsLoading(false);
      }
    };

    restoreSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Chỉ khôi phục phiên một lần khi mount.
  }, []);

  // Login with phone number & password
  async function handleLoginWithPhone(phoneToAuth: string, passToAuth?: string) {
    if (!phoneToAuth || !phoneToAuth.trim()) {
      showToast("Vui lòng nhập số điện thoại giáo viên!", "error");
      return;
    }

    try {
      setIsLoading(true);
      const res = await fetch("/api/teacher", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "login_by_phone",
          phone: phoneToAuth.trim(),
          password: passToAuth !== undefined ? passToAuth : inputPassword,
        }),
      });
      const data = await res.json();
      if (data.success && data.teacher) {
        if (typeof window !== "undefined") {
          if (data.token) {
            localStorage.setItem("teacher_token", data.token);
          }
          localStorage.setItem("teacher_phone", phoneToAuth.trim());
          localStorage.setItem("active_teacher_id", data.teacher.id);
        }
        setActiveTeacher(data.teacher);
        setIsLoggedIn(true);
        setInputPassword("");
        await Promise.all([loadTeacherDetails("me"), loadAllSchoolTeachers()]);
      } else {
        showToast(data.message || "Đăng nhập thất bại!", "error");
        setIsLoggedIn(false);
      }
    } catch {
      showToast("Lỗi kết nối máy chủ!", "error");
      setIsLoggedIn(false);
    } finally {
      setIsLoading(false);
    }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTeacher?.id) return;
    if (!currentPasswordInput || !newPasswordInput || !confirmPasswordInput) {
      showToast("Vui lòng điền đầy đủ các trường!", "error");
      return;
    }
    if (newPasswordInput !== confirmPasswordInput) {
      showToast("Mật khẩu mới và xác nhận mật khẩu không trùng khớp!", "error");
      return;
    }
    if (newPasswordInput.length < 6) {
      showToast("Mật khẩu mới phải có ít nhất 6 ký tự!", "error");
      return;
    }

    try {
      setIsSubmittingChangePass(true);
      const res = await fetch("/api/teacher", {
        method: "POST",
        headers: getTeacherHeaders(true),
        body: JSON.stringify({
          action: "change_password",
          teacher_id: activeTeacher.id,
          current_password: currentPasswordInput.trim(),
          new_password: newPasswordInput.trim(),
          confirm_password: confirmPasswordInput.trim(),
        }),
      });
      const data = await res.json();
      if (data.success) {
        if (data.token && typeof window !== "undefined") {
          localStorage.setItem("teacher_token", data.token);
        }
        showToast(data.message || "Đổi mật khẩu thành công!", "success");
        setIsChangePasswordModalOpen(false);
        setCurrentPasswordInput("");
        setNewPasswordInput("");
        setConfirmPasswordInput("");
      } else {
        showToast(data.message || "Đổi mật khẩu thất bại!", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ!", "error");
    } finally {
      setIsSubmittingChangePass(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/teacher", {
        method: "POST",
        headers: getTeacherHeaders(true),
        body: JSON.stringify({ action: "logout" }),
      });
    } catch {
      /* Bỏ qua lỗi mạng khi đăng xuất */
    }
    clearTeacherSessionStorage();
    setIsLoggedIn(false);
    setActiveTeacher(null);
    setStudents([]);
    setWeeklySchedule([]);
    setClasses([]);
    setMakeups([]);
    setTeacherLeaves([]);
    setAllSchoolTeachers([]);
    setInputPhone("");
    setInputPassword("");
    showToast("Đã đăng xuất khỏi Cổng Giáo Viên", "success");
  };

  // Load teacher details
  const loadTeacherDetails = async (teacherId: string) => {
    if (!teacherId) return;
    try {
      setIsLoading(true);
      const res = await fetch(`/api/teacher?teacher_id=${encodeURIComponent(teacherId)}`, {
        headers: getTeacherHeaders(false),
      });
      const json = await res.json();
      if (json.success && json.data?.teacher) {
        applyTeacherPayload(json.data);
      } else {
        if (res.status === 401 || res.status === 403) {
          clearTeacherSessionStorage();
          setIsLoggedIn(false);
        }
        showToast(json.message || "Lỗi tải thông tin giáo viên", "error");
      }
    } catch {
      showToast("Lỗi kết nối khi tải dữ liệu lớp học", "error");
    } finally {
      setIsLoading(false);
    }
  };

  // Load attendance for selected date
  const loadAttendanceForDate = async (teacherId: string, dateStr: string) => {
    try {
      const res = await fetch(
        `/api/teacher?teacher_id=${encodeURIComponent(teacherId)}&date=${encodeURIComponent(dateStr)}`,
        {
          headers: getTeacherHeaders(false),
        }
      );
      const json = await res.json();
      if (json.success && json.data?.lessons_on_date) {
        const recordsMap: Record<string, AttendanceRecordState> = {};
        for (const [key, lesson] of Object.entries(json.data.lessons_on_date as DbRow)) {
          recordsMap[key] = {
            status: (lesson.status as AttendanceRecordState["status"]) || "attended",
            teacher_notes: lesson.teacher_notes || "",
            homework: lesson.homework || "",
            rating: lesson.rating || 5,
          };
        }
        setAttendanceRecords(recordsMap);
      }
    } catch {
      /* Bỏ qua lỗi phụ khi tải điểm danh theo ngày */
    }
  };

  useEffect(() => {
    if (isLoggedIn && activeTeacher?.id && selectedAttendanceDate) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Tải danh sách điểm danh mỗi khi đổi ngày hoặc giáo viên đăng nhập.
      loadAttendanceForDate("me", selectedAttendanceDate);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Gọi khi phiên đăng nhập & ngày điểm danh thay đổi.
  }, [isLoggedIn, activeTeacher?.id, selectedAttendanceDate]);

  const handleUpdateRecord = (key: string, field: string, value: string | number) => {
    setAttendanceRecords((prev) => {
      const current = prev[key] || {
        status: "attended",
        teacher_notes: "",
        homework: "",
        rating: 5,
      };
      return {
        ...prev,
        [key]: {
          ...current,
          [field]: value,
        },
      };
    });
  };

  const handleAiSuggest = async (recordKey: string, studentName: string, subjectName?: string) => {
    const current = attendanceRecords[recordKey] || {
      status: "attended",
      teacher_notes: "",
      homework: "",
      rating: 5,
    };
    try {
      setLoadingAiKey(recordKey);
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: getTeacherHeaders(true),
        body: JSON.stringify({
          action: "suggest_feedback",
          student_name: studentName,
          subject_name: subjectName || "Âm nhạc",
          rating: current.rating || 5,
          keywords: current.teacher_notes,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setAttendanceRecords((prev) => ({
          ...prev,
          [recordKey]: {
            ...current,
            teacher_notes: data.teacher_notes || current.teacher_notes,
            homework: data.homework || current.homework,
          },
        }));
        showToast("AI đã gợi ý nhận xét và bài tập thành công!", "success");
      } else {
        showToast(data.message || "Chưa thể tạo gợi ý AI", "error");
      }
    } catch {
      showToast("Lỗi kết nối khi gọi AI", "error");
    } finally {
      setLoadingAiKey(null);
    }
  };

  const handleSaveAttendance = async (
    shiftId: string,
    shiftStartTime: string,
    shiftClassId: string | undefined,
    shiftStudents: AttendanceShiftStudentInput[]
  ) => {
    if (!activeTeacher || shiftStudents.length === 0) return;
    try {
      setIsSavingAttendance(true);
      const recordsToSave = shiftStudents.map((st) => {
        const key = `${st.id}_${shiftStartTime}`;
        const rec = attendanceRecords[key] || {
          status: "attended",
          teacher_notes: "",
          homework: "",
          rating: 5,
        };
        return {
          student_id: st.id,
          class_id: shiftClassId || null,
          start_time: shiftStartTime,
          planned_minutes: DEFAULT_MINUTES_PER_SESSION,
          status: rec.status,
          teacher_notes: rec.teacher_notes,
          homework: rec.homework,
          rating: rec.rating,
        };
      });

      const res = await fetch("/api/teacher", {
        method: "POST",
        headers: getTeacherHeaders(true),
        body: JSON.stringify({
          action: "save_attendance",
          teacher_id: activeTeacher.id,
          date: selectedAttendanceDate,
          records: recordsToSave,
        }),
      });

      const data = await res.json();
      if (data.success) {
        showToast(data.message, "success");
        setSavedSuccessShiftId(shiftId);
        setTimeout(() => setSavedSuccessShiftId(null), 3000);
        loadAttendanceForDate("me", selectedAttendanceDate);
      } else {
        showToast(data.message || "Lưu điểm danh thất bại!", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ!", "error");
    } finally {
      setIsSavingAttendance(false);
    }
  };

  const handleShiftDate = (offsetDays: number) => {
    const cur = new Date(selectedAttendanceDate);
    cur.setDate(cur.getDate() + offsetDays);
    const y = cur.getFullYear();
    const m = String(cur.getMonth() + 1).padStart(2, "0");
    const d = String(cur.getDate()).padStart(2, "0");
    setSelectedAttendanceDate(`${y}-${m}-${d}`);
  };

  // Gửi đơn xin nghỉ
  const handleSubmitLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTeacher || !leaveDate || !leaveReason.trim()) {
      showToast("Vui lòng chọn ngày nghỉ và nhập lý do xin nghỉ!", "error");
      return;
    }

    try {
      setIsSubmittingLeave(true);
      const res = await fetch("/api/teacher", {
        method: "POST",
        headers: getTeacherHeaders(true),
        body: JSON.stringify({
          action: "request_leave",
          teacher_id: activeTeacher.id,
          leave_date: leaveDate,
          shift_desc: leaveShiftDesc,
          reason: leaveReason.trim(),
          substitute_teacher_id: leaveSubstituteTeacherId || null,
        }),
      });

      const data = await res.json();
      if (data.success) {
        showToast(data.message, "success");
        setLeaveReason("");
        setLeaveSubstituteTeacherId("");
        loadTeacherDetails("me");
      } else {
        showToast(data.message || "Gửi đơn xin nghỉ thất bại!", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ!", "error");
    } finally {
      setIsSubmittingLeave(false);
    }
  };

  // Hủy đơn xin nghỉ đang chờ duyệt (xác nhận inline trong TeacherLeaveTab)
  const handleCancelLeave = async (leaveId: string) => {
    if (!activeTeacher) return;
    try {
      const res = await fetch("/api/teacher", {
        method: "POST",
        headers: getTeacherHeaders(true),
        body: JSON.stringify({
          action: "cancel_leave",
          leave_id: leaveId,
          teacher_id: activeTeacher.id,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(data.message, "success");
        loadTeacherDetails("me");
      } else {
        showToast(data.message || "Hủy đơn thất bại!", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ!", "error");
    }
  };

  // Handle Level Upgrade
  const handleOpenUpgrade = (st: TeacherStudent | TeacherMakeupItem) => {
    setTargetStudent(st);
    setNewLevelId(st.level_id || (levels[0]?.id ?? ""));
    setIsUpgradeModalOpen(true);
  };

  const handleSubmitLevelUpgrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetStudent || !newLevelId) return;

    try {
      setIsSubmittingLevel(true);
      const studentId = "student_id" in targetStudent ? targetStudent.student_id : targetStudent.id;
      const res = await fetch("/api/teacher", {
        method: "POST",
        headers: getTeacherHeaders(true),
        body: JSON.stringify({
          action: "update_level",
          student_id: studentId,
          new_level_id: newLevelId,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(data.message, "success");
        setIsUpgradeModalOpen(false);
        if (activeTeacher) {
          loadTeacherDetails("me");
        }
      } else {
        showToast(data.message || "Cập nhật thất bại", "error");
      }
    } catch {
      showToast("Lỗi kết nối mạng", "error");
    } finally {
      setIsSubmittingLevel(false);
    }
  };

  // Handle Save / Disconnect Zalo Chat ID
  const handleSaveZaloChatId = async (newId: string | null) => {
    if (!activeTeacher) return;
    try {
      setIsSubmittingZalo(true);
      const res = await fetch("/api/teacher", {
        method: "POST",
        headers: getTeacherHeaders(true),
        body: JSON.stringify({
          action: "update_zalo_chat_id",
          teacher_id: activeTeacher.id,
          zalo_chat_id: newId,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(data.message, "success");
        setIsZaloModalOpen(false);
        setActiveTeacher((prev) => (prev ? { ...prev, zalo_chat_id: newId || undefined } : null));
      } else {
        showToast(data.message || "Không thể cập nhật Zalo!", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ!", "error");
    } finally {
      setIsSubmittingZalo(false);
    }
  };

  // Filter students & makeups
  const filteredStudents = students.filter((s) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      (s.name && s.name.toLowerCase().includes(q)) ||
      (s.phone && s.phone.includes(q)) ||
      (s.level_name && s.level_name.toLowerCase().includes(q)) ||
      (s.class_name && s.class_name.toLowerCase().includes(q))
    );
  });

  const filteredMakeups = makeups.filter((m) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      (m.student_name && m.student_name.toLowerCase().includes(q)) ||
      (m.student_phone && m.student_phone.includes(q)) ||
      (m.level_name && m.level_name.toLowerCase().includes(q))
    );
  });

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 flex flex-col font-sans pb-16 sm:pb-8">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed top-4 right-4 left-4 sm:left-auto z-50 flex items-center gap-2 px-4 py-3 rounded-2xl bg-slate-900 text-white shadow-2xl border border-slate-700 animate-in fade-in slide-in-from-top-4">
          {toastMessage.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
          )}
          <span className="text-sm font-semibold">{toastMessage.text}</span>
        </div>
      )}

      {/* Mobile-Friendly Top Bar */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="max-w-md sm:max-w-2xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold shadow-md shadow-blue-600/30 shrink-0">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  Cổng Giáo Viên
                </span>
                {activeTeacher?.school_name && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                    <Building2 className="w-3 h-3" />
                    <span className="line-clamp-1">{activeTeacher.school_name}</span>
                  </span>
                )}
              </div>
              <h1 className="text-base font-bold text-slate-900 dark:text-white leading-tight">
                {isLoggedIn && activeTeacher
                  ? `Thầy/Cô: ${activeTeacher.name}`
                  : "Đăng Nhập Giảng Dạy"}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
              title={theme === "dark" ? "Chế độ Sáng" : "Chế độ Tối"}
            >
              {theme === "dark" ? (
                <Sun className="w-3.5 h-3.5 text-amber-400" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-slate-600" />
              )}
            </button>

            {isLoggedIn && (
              <>
                <button
                  type="button"
                  onClick={() => setIsChangePasswordModalOpen(true)}
                  className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 transition cursor-pointer"
                  title="Đổi mật khẩu tài khoản giáo viên"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Đổi Mật Khẩu</span>
                </button>
                <button
                  onClick={handleLogout}
                  className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300 transition cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Thoát</span>
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-md sm:max-w-2xl w-full mx-auto px-4 py-4 sm:py-6 space-y-4">
        {!isLoggedIn ? (
          <TeacherLoginScreen
            inputPhone={inputPhone}
            onInputPhoneChange={setInputPhone}
            inputPassword={inputPassword}
            onInputPasswordChange={setInputPassword}
            isLoading={isLoading}
            onSubmit={handleLoginWithPhone}
          />
        ) : (
          <div className="space-y-4">
            {/* Teacher Overview Card */}
            {activeTeacher && (
              <div className="p-4 sm:p-5 rounded-3xl bg-linear-to-br from-blue-600 to-indigo-700 text-white shadow-xl shadow-blue-600/20 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs uppercase tracking-wider font-semibold text-blue-100">
                      {activeTeacher.school_name || "Trung Tâm Đào Tạo"} • Mã:{" "}
                      {activeTeacher.school_code || "TT-01"}
                    </p>
                    <h2 className="text-xl sm:text-2xl font-black mt-0.5">{activeTeacher.name}</h2>
                    <p className="text-xs text-blue-100 flex items-center gap-2 mt-1">
                      <span>Chuyên môn: {activeTeacher.specialty || "Giáo viên trung tâm"}</span>
                      <span>•</span>
                      <span>SĐT: {activeTeacher.phone}</span>
                    </p>
                  </div>

                  <div className="w-14 h-14 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 flex flex-col items-center justify-center shrink-0">
                    <span className="text-2xl font-black leading-none">{students.length}</span>
                    <span className="text-[10px] uppercase font-bold tracking-tight text-blue-100">
                      Học sinh
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/20 text-xs">
                  <div className="bg-white/10 rounded-xl p-2.5 backdrop-blur-xs flex items-center justify-between">
                    <span className="text-blue-100">Lớp chính khóa:</span>
                    <span className="font-extrabold text-sm">{students.length} HS</span>
                  </div>
                  <div className="bg-white/10 rounded-xl p-2.5 backdrop-blur-xs flex items-center justify-between">
                    <span className="text-blue-100">Lịch học bù:</span>
                    <span className="font-extrabold text-sm text-amber-300">
                      {makeups.length} Buổi
                    </span>
                  </div>
                </div>

                {Array.isArray(activeTeacher.assigned_slot_ids) &&
                  activeTeacher.assigned_slot_ids.length > 0 && (
                    <div className="pt-2 border-t border-white/20 text-xs">
                      <span className="text-blue-200 block text-[10px] uppercase font-bold flex items-center gap-1">
                        <Clock className="w-3 h-3 text-blue-200" /> Ca dạy được phân công:
                      </span>
                      <div className="flex flex-wrap gap-1.5 mt-1">
                        {activeTeacher.assigned_slot_ids.map((sId) => {
                          const s = timeSlots.find((slot) => slot.id === sId);
                          if (!s) return null;
                          return (
                            <span
                              key={sId}
                              className="px-2.5 py-0.5 rounded-lg text-[11px] font-black bg-white/20 backdrop-blur-md text-white border border-white/30"
                            >
                              {formatTimeSlotLabel(s)}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  )}

                <div className="pt-2.5 border-t border-white/20 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs">
                    <MessageCircle className="w-4 h-4 text-emerald-300 shrink-0" />
                    {activeTeacher.zalo_chat_id ? (
                      <span className="text-emerald-200 font-bold flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" /> Đã kết nối nhận thông báo Zalo
                      </span>
                    ) : (
                      <span className="text-amber-200 font-semibold flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5" /> Chưa kết nối nhận thông báo Zalo
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setZaloChatIdInput(activeTeacher.zalo_chat_id || "");
                      setIsZaloModalOpen(true);
                    }}
                    className={`px-3 py-1 rounded-xl text-xs font-black transition shadow-xs flex items-center gap-1 shrink-0 ${
                      activeTeacher.zalo_chat_id
                        ? "bg-white/20 hover:bg-white/30 text-white border border-white/30"
                        : "bg-emerald-500 hover:bg-emerald-600 text-white border border-emerald-400 animate-pulse"
                    }`}
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>{activeTeacher.zalo_chat_id ? "Sửa kết nối" : "Kết nối Zalo ngay"}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Navigation Tabs */}
            <div className="flex items-center p-1 rounded-2xl bg-slate-200/80 dark:bg-slate-800/80 text-xs font-bold overflow-x-auto scrollbar-none gap-1">
              <button
                onClick={() => setActiveTab("attendance")}
                className={`py-2 px-3 rounded-xl transition flex items-center justify-center gap-1.5 shrink-0 ${
                  activeTab === "attendance"
                    ? "bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                }`}
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                <span>Điểm Danh & Nhận Xét</span>
              </button>

              <button
                onClick={() => setActiveTab("schedule")}
                className={`py-2 px-3 rounded-xl transition flex items-center justify-center gap-1.5 shrink-0 ${
                  activeTab === "schedule"
                    ? "bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                }`}
              >
                <CalendarDays className="w-4 h-4 text-blue-500" />
                <span>Lịch Dạy</span>
              </button>

              <button
                onClick={() => setActiveTab("classes")}
                className={`py-2 px-3 rounded-xl transition flex items-center justify-center gap-1.5 shrink-0 ${
                  activeTab === "classes"
                    ? "bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                }`}
              >
                <Layers className="w-4 h-4 text-indigo-500" />
                <span>Lớp Đứng ({classes.length})</span>
              </button>

              <button
                onClick={() => setActiveTab("all")}
                className={`py-2 px-3 rounded-xl transition flex items-center justify-center gap-1.5 shrink-0 ${
                  activeTab === "all"
                    ? "bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                }`}
              >
                <UserCheck className="w-4 h-4" />
                <span>Học Sinh ({students.length})</span>
              </button>

              <button
                onClick={() => setActiveTab("makeups")}
                className={`py-2 px-3 rounded-xl transition flex items-center justify-center gap-1.5 shrink-0 ${
                  activeTab === "makeups"
                    ? "bg-white dark:bg-slate-900 text-amber-600 dark:text-amber-400 shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                }`}
              >
                <CalendarCheck className="w-4 h-4 text-amber-500" />
                <span>Lịch Bù ({makeups.length})</span>
              </button>

              <button
                onClick={() => setActiveTab("leave")}
                className={`py-2 px-3 rounded-xl transition flex items-center justify-center gap-1.5 shrink-0 ${
                  activeTab === "leave"
                    ? "bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                }`}
              >
                <CalendarX className="w-4 h-4 text-rose-500" />
                <span>Báo Nghỉ ({teacherLeaves.length})</span>
              </button>
            </div>

            {activeTab !== "schedule" && activeTab !== "attendance" && activeTab !== "leave" && (
              <div className="space-y-1.5">
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Tìm theo tên học sinh, số điện thoại, trình độ..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-9 py-2 text-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
                {searchQuery && (
                  <p className="text-[11px] text-slate-400 px-1 font-medium">
                    Hiển thị{" "}
                    {activeTab === "all" ? filteredStudents.length : filteredMakeups.length} học
                    sinh phù hợp.
                  </p>
                )}
              </div>
            )}

            {activeTab === "attendance" && (
              <TeacherAttendanceTab
                selectedAttendanceDate={selectedAttendanceDate}
                todayDateStr={todayDateStr}
                weeklySchedule={weeklySchedule}
                makeups={makeups}
                attendanceRecords={attendanceRecords}
                loadingAiKey={loadingAiKey}
                isSavingAttendance={isSavingAttendance}
                savedSuccessShiftId={savedSuccessShiftId}
                onShiftDate={handleShiftDate}
                onSelectDate={setSelectedAttendanceDate}
                onGoToScheduleTab={() => setActiveTab("schedule")}
                onUpdateRecord={handleUpdateRecord}
                onAiSuggest={handleAiSuggest}
                onSaveAttendance={handleSaveAttendance}
              />
            )}

            {activeTab === "schedule" && (
              <TeacherScheduleTab
                selectedDayFilter={selectedDayFilter}
                onSelectDayFilter={setSelectedDayFilter}
                weeklySchedule={weeklySchedule}
              />
            )}

            {(activeTab === "classes" || activeTab === "all" || activeTab === "makeups") && (
              <TeacherStudentsMakeupsTab
                mode={activeTab}
                teacherId={activeTeacher?.id}
                students={students}
                filteredStudents={filteredStudents}
                classes={classes}
                filteredMakeups={filteredMakeups}
                onOpenUpgrade={handleOpenUpgrade}
              />
            )}

            {activeTab === "leave" && (
              <TeacherLeaveTab
                activeTeacherId={activeTeacher?.id}
                todayDateStr={todayDateStr}
                weeklySchedule={weeklySchedule}
                teacherLeaves={teacherLeaves}
                allSchoolTeachers={allSchoolTeachers}
                leaveDate={leaveDate}
                onLeaveDateChange={setLeaveDate}
                leaveShiftDesc={leaveShiftDesc}
                onLeaveShiftDescChange={setLeaveShiftDesc}
                leaveSubstituteTeacherId={leaveSubstituteTeacherId}
                onLeaveSubstituteTeacherIdChange={setLeaveSubstituteTeacherId}
                leaveReason={leaveReason}
                onLeaveReasonChange={setLeaveReason}
                isSubmittingLeave={isSubmittingLeave}
                onSubmitLeave={handleSubmitLeave}
                onCancelLeave={handleCancelLeave}
              />
            )}
          </div>
        )}
      </main>

      <TeacherModals
        activeTeacher={activeTeacher}
        levels={levels}
        isUpgradeModalOpen={isUpgradeModalOpen}
        onCloseUpgradeModal={() => setIsUpgradeModalOpen(false)}
        targetStudent={targetStudent}
        newLevelId={newLevelId}
        onNewLevelIdChange={setNewLevelId}
        isSubmittingLevel={isSubmittingLevel}
        onSubmitLevelUpgrade={handleSubmitLevelUpgrade}
        isZaloModalOpen={isZaloModalOpen}
        onCloseZaloModal={() => setIsZaloModalOpen(false)}
        isBotConfigured={isBotConfigured}
        zaloBotName={zaloBotName}
        zaloChatIdInput={zaloChatIdInput}
        onZaloChatIdInputChange={setZaloChatIdInput}
        isSubmittingZalo={isSubmittingZalo}
        onSaveZaloChatId={handleSaveZaloChatId}
        isChangePasswordModalOpen={isChangePasswordModalOpen}
        onCloseChangePasswordModal={() => setIsChangePasswordModalOpen(false)}
        currentPasswordInput={currentPasswordInput}
        onCurrentPasswordInputChange={setCurrentPasswordInput}
        newPasswordInput={newPasswordInput}
        onNewPasswordInputChange={setNewPasswordInput}
        confirmPasswordInput={confirmPasswordInput}
        onConfirmPasswordInputChange={setConfirmPasswordInput}
        isSubmittingChangePass={isSubmittingChangePass}
        onSubmitChangePassword={handleChangePassword}
      />
    </div>
  );
}
