"use client";

import React, { useState, useEffect, useRef } from "react";
import { getTodayDateStr } from "@/lib/tuition";
import { TeacherDaySchedule, TeacherLeave, DbRow } from "@/lib/types";
import {
  GraduationCap,
  Clock,
  MessageCircle,
  AlertCircle,
  CheckCircle2,
  Building2,
  Search,
  UserCheck,
  CalendarDays,
  LogOut,
  Sun,
  Moon,
  X,
  CalendarX,
  KeyRound,
} from "lucide-react";
import { useTheme } from "@/lib/ThemeContext";
import { useToast } from "@/components/ui/Toast";
import { DEFAULT_MINUTES_PER_SESSION } from "@/lib/constants";
import {
  TeacherProfile,
  TeacherStudent,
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
  const { showToast } = useToast();
  const { theme, toggleTheme } = useTheme();
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isRestoringSession, setIsRestoringSession] = useState(true);
  const [inputPhone, setInputPhone] = useState("");
  const [inputPassword, setInputPassword] = useState("");
  const [activeTeacher, setActiveTeacher] = useState<TeacherProfile | null>(null);

  const [students, setStudents] = useState<TeacherStudent[]>([]);
  const [weeklySchedule, setWeeklySchedule] = useState<TeacherDaySchedule[]>([]);
  const [makeups, setMakeups] = useState<TeacherMakeupItem[]>([]);
  const [levels, setLevels] = useState<TeacherLevelOption[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // 4 consolidated top-level tabs + inner sub-switch on Học viên & Bù
  const [activeTab, setActiveTab] = useState<"attendance" | "schedule" | "students" | "leave">(
    "attendance"
  );
  const [studentsSubTab, setStudentsSubTab] = useState<"all" | "makeups">("all");
  const [selectedDayFilter, setSelectedDayFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Attendance state with honest saved vs unsaved tracking
  const [selectedAttendanceDate, setSelectedAttendanceDate] = useState<string>("");
  const [todayDateStr, setTodayDateStr] = useState<string>("");
  const [attendanceRecords, setAttendanceRecords] = useState<Record<string, AttendanceRecordState>>(
    {}
  );
  const [savedRecordKeys, setSavedRecordKeys] = useState<Set<string>>(() => new Set());
  const [dirtyRecordKeys, setDirtyRecordKeys] = useState<Set<string>>(() => new Set());
  const [isSavingAttendance, setIsSavingAttendance] = useState(false);
  const [savedSuccessShiftId, setSavedSuccessShiftId] = useState<string | null>(null);
  const [loadingAiKey, setLoadingAiKey] = useState<string | null>(null);

  // Leave request state
  const [teacherLeaves, setTeacherLeaves] = useState<TeacherLeave[]>([]);
  const [leaveDate, setLeaveDate] = useState<string>("");
  const [leaveShiftDesc, setLeaveShiftDesc] = useState<string>("Cả ngày");
  const [leaveReason, setLeaveReason] = useState<string>("");
  const [leaveSubstituteTeacherId, setLeaveSubstituteTeacherId] = useState<string>("");
  const [allSchoolTeachers, setAllSchoolTeachers] = useState<{ id: string; name: string }[]>([]);
  const [isSubmittingLeave, setIsSubmittingLeave] = useState<boolean>(false);
  const hasLoadedTeachersRef = useRef(false);
  const attendanceReqSeqRef = useRef(0);

  // Level Upgrade Modal
  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);
  const [targetStudent, setTargetStudent] = useState<TeacherStudent | TeacherMakeupItem | null>(
    null
  );
  const [newLevelId, setNewLevelId] = useState("");
  const [isSubmittingLevel, setIsSubmittingLevel] = useState(false);

  // Password & Zalo Modals
  const [isChangePasswordModalOpen, setIsChangePasswordModalOpen] = useState(false);
  const [isZaloModalOpen, setIsZaloModalOpen] = useState(false);
  const [zaloChatIdInput, setZaloChatIdInput] = useState("");
  const [isSubmittingZalo, setIsSubmittingZalo] = useState(false);
  const [zaloBotName, setZaloBotName] = useState("");
  const [isBotConfigured, setIsBotConfigured] = useState(false);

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

  const handleTeacherUnauthorized = (res: Response): boolean => {
    if (res.status === 401) {
      clearTeacherSessionStorage();
      hasLoadedTeachersRef.current = false;
      setIsLoggedIn(false);
      setActiveTeacher(null);
      showToast("Phiên đăng nhập giáo viên đã hết hạn! Vui lòng đăng nhập lại.", "error");
      return true;
    }
    return false;
  };

  const applyTeacherPayload = (data: {
    teacher: TeacherProfile;
    students?: TeacherStudent[];
    weekly_schedule?: TeacherDaySchedule[];
    makeups?: TeacherMakeupItem[];
    levels?: TeacherLevelOption[];
    zalo_bot_name?: string;
    is_bot_configured?: boolean;
    leaves?: TeacherLeave[];
  }) => {
    setActiveTeacher(data.teacher);
    setStudents(data.students || []);
    setWeeklySchedule(data.weekly_schedule || []);
    setMakeups(data.makeups || []);
    setLevels(data.levels || []);
    setZaloBotName(data.zalo_bot_name || "");
    setIsBotConfigured(Boolean(data.is_bot_configured));
    setTeacherLeaves(data.leaves || []);
    setZaloChatIdInput(data.teacher?.zalo_chat_id || "");
  };

  const loadAllSchoolTeachers = async () => {
    try {
      const res = await fetch("/api/teacher", { headers: getTeacherHeaders(false) });
      if (handleTeacherUnauthorized(res)) return;
      const json = await res.json();
      if (json.success && json.data?.teachers) {
        hasLoadedTeachersRef.current = true;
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

  // Restore token session & initialize today dates safely
  useEffect(() => {
    let active = true;
    const today = getTodayDateStr();

    const restoreSession = async () => {
      await Promise.resolve();
      if (!active) return;
      setTodayDateStr(today);
      setSelectedAttendanceDate(today);
      setLeaveDate(today);

      if (typeof window === "undefined") {
        setIsRestoringSession(false);
        return;
      }

      const savedPhone = localStorage.getItem("teacher_phone");
      if (savedPhone) setInputPhone(savedPhone);

      const savedToken = localStorage.getItem("teacher_token");
      if (!savedToken) {
        setIsRestoringSession(false);
        return;
      }

      try {
        const res = await fetch("/api/teacher?teacher_id=me", {
          headers: getTeacherHeaders(false),
        });
        const json = await res.json();
        if (!active) return;
        if (json.success && json.data?.teacher) {
          applyTeacherPayload(json.data);
          setIsLoggedIn(true);
        } else if (res.status === 401 || res.status === 403 || !json.success) {
          clearTeacherSessionStorage();
          setIsLoggedIn(false);
        }
      } catch {
        if (active) setIsLoggedIn(false);
      } finally {
        if (active) setIsRestoringSession(false);
      }
    };

    restoreSession();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (isLoggedIn && activeTab === "leave" && !hasLoadedTeachersRef.current) {
      loadAllSchoolTeachers();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Tải danh sách giáo viên dạy thay theo nhu cầu khi mở tab Xin nghỉ.
  }, [isLoggedIn, activeTab]);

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
          if (data.token) localStorage.setItem("teacher_token", data.token);
          localStorage.setItem("teacher_phone", phoneToAuth.trim());
          localStorage.setItem("active_teacher_id", data.teacher.id);
        }
        setActiveTeacher(data.teacher);
        setIsLoggedIn(true);
        setInputPassword("");
        await loadTeacherDetails("me");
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

  const handleChangePassword = async (
    currentPassword: string,
    newPassword: string
  ): Promise<boolean> => {
    if (!activeTeacher?.id) return false;
    try {
      const res = await fetch("/api/teacher", {
        method: "POST",
        headers: getTeacherHeaders(true),
        body: JSON.stringify({
          action: "change_password",
          teacher_id: activeTeacher.id,
          current_password: currentPassword,
          new_password: newPassword,
          confirm_password: newPassword,
        }),
      });
      if (handleTeacherUnauthorized(res)) return false;
      const data = await res.json();
      if (data.success) {
        if (data.token && typeof window !== "undefined") {
          localStorage.setItem("teacher_token", data.token);
        }
        showToast(data.message || "Đổi mật khẩu thành công!", "success");
        return true;
      }
      showToast(data.message || "Đổi mật khẩu thất bại!", "error");
      return false;
    } catch {
      showToast("Lỗi kết nối máy chủ!", "error");
      return false;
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
    hasLoadedTeachersRef.current = false;
    setIsLoggedIn(false);
    setActiveTeacher(null);
    setStudents([]);
    setWeeklySchedule([]);
    setMakeups([]);
    setTeacherLeaves([]);
    setAllSchoolTeachers([]);
    setAttendanceRecords({});
    setSavedRecordKeys(new Set());
    setDirtyRecordKeys(new Set());
    setZaloChatIdInput("");
    setInputPhone("");
    setInputPassword("");
    showToast("Đã đăng xuất khỏi Cổng Giáo Viên", "success");
  };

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

  const loadAttendanceForDate = async (teacherId: string, dateStr: string) => {
    const reqId = ++attendanceReqSeqRef.current;
    try {
      const res = await fetch(
        `/api/teacher?teacher_id=${encodeURIComponent(teacherId)}&date=${encodeURIComponent(dateStr)}`,
        { headers: getTeacherHeaders(false) }
      );
      if (reqId !== attendanceReqSeqRef.current) return;
      if (handleTeacherUnauthorized(res)) return;
      const json = await res.json();
      if (reqId !== attendanceReqSeqRef.current) return;
      if (json.success && json.data) {
        if (Array.isArray(json.data.students)) setStudents(json.data.students);
        if (Array.isArray(json.data.makeups)) setMakeups(json.data.makeups);
      }
      if (json.success && json.data?.lessons_on_date) {
        const recordsMap: Record<string, AttendanceRecordState> = {};
        const keys = new Set<string>();
        for (const [key, lesson] of Object.entries(json.data.lessons_on_date as DbRow)) {
          keys.add(key);
          recordsMap[key] = {
            status: (lesson.status as AttendanceRecordState["status"]) || "attended",
            teacher_notes: lesson.teacher_notes || "",
            homework: lesson.homework || "",
            rating: lesson.rating || 5,
          };
        }
        setAttendanceRecords(recordsMap);
        setSavedRecordKeys(keys);
        setDirtyRecordKeys(new Set());
      } else {
        setAttendanceRecords({});
        setSavedRecordKeys(new Set());
        setDirtyRecordKeys(new Set());
      }
    } catch {
      /* Bỏ qua lỗi phụ khi tải điểm danh theo ngày */
    }
  };

  useEffect(() => {
    if (isLoggedIn && activeTeacher?.id && selectedAttendanceDate) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Xóa dữ liệu điểm danh ngày cũ trước khi tải ngày mới.
      setAttendanceRecords({});
      setSavedRecordKeys(new Set());
      setDirtyRecordKeys(new Set());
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
      return { ...prev, [key]: { ...current, [field]: value } };
    });
    setDirtyRecordKeys((prev) => {
      const next = new Set(prev);
      next.add(key);
      return next;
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
      if (handleTeacherUnauthorized(res)) return;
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
        setDirtyRecordKeys((prev) => {
          const next = new Set(prev);
          next.add(recordKey);
          return next;
        });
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
      const getRecordKey = (st: AttendanceShiftStudentInput) => {
        const effectiveStartTime = st.start_time || shiftStartTime;
        return st.is_makeup && st.makeup_id
          ? `mk_${st.makeup_id}`
          : `${st.id}_${effectiveStartTime}`;
      };
      const recordsToSave = shiftStudents.map((st) => {
        const effectiveStartTime = st.start_time || shiftStartTime;
        const key = getRecordKey(st);
        const rec = attendanceRecords[key] || {
          status: "attended",
          teacher_notes: "",
          homework: "",
          rating: 5,
        };
        return {
          student_id: st.id,
          class_id: shiftClassId || null,
          start_time: effectiveStartTime,
          planned_minutes: st.planned_minutes || DEFAULT_MINUTES_PER_SESSION,
          status: rec.status,
          teacher_notes: rec.teacher_notes,
          homework: rec.homework,
          rating: rec.rating,
          is_makeup: Boolean(st.is_makeup),
          makeup_id: st.makeup_id || null,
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
      if (handleTeacherUnauthorized(res)) return;

      const data = await res.json();
      if (data.success) {
        showToast(data.message, "success");
        setSavedRecordKeys((prev) => {
          const next = new Set(prev);
          for (const st of shiftStudents) next.add(getRecordKey(st));
          return next;
        });
        setDirtyRecordKeys((prev) => {
          const next = new Set(prev);
          for (const st of shiftStudents) next.delete(getRecordKey(st));
          return next;
        });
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
    const base = selectedAttendanceDate || todayDateStr || getTodayDateStr();
    const [cy, cm, cd] = base.split("-").map(Number);
    const cur = new Date(cy, (cm || 1) - 1, (cd || 1) + offsetDays);
    const y = cur.getFullYear();
    const m = String(cur.getMonth() + 1).padStart(2, "0");
    const d = String(cur.getDate()).padStart(2, "0");
    setSelectedAttendanceDate(`${y}-${m}-${d}`);
  };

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
      if (handleTeacherUnauthorized(res)) return;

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
      if (handleTeacherUnauthorized(res)) return;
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
      if (handleTeacherUnauthorized(res)) return;
      const data = await res.json();
      if (data.success) {
        showToast(data.message, "success");
        setIsUpgradeModalOpen(false);
        if (activeTeacher) loadTeacherDetails("me");
      } else {
        showToast(data.message || "Cập nhật thất bại", "error");
      }
    } catch {
      showToast("Lỗi kết nối mạng", "error");
    } finally {
      setIsSubmittingLevel(false);
    }
  };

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
      if (handleTeacherUnauthorized(res)) return;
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

  const pendingLeavesCount = teacherLeaves.filter((l) => l.status === "pending").length;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans pb-safe">
      {/* Slim SaaS Top Bar */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <GraduationCap className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  Cổng Giáo Viên
                </span>
                {activeTeacher?.school_name && (
                  <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 truncate max-w-[180px]">
                    <Building2 className="w-3 h-3 shrink-0" />
                    <span className="truncate">{activeTeacher.school_name}</span>
                  </span>
                )}
              </div>
              <h1 className="text-sm font-bold text-slate-900 dark:text-white leading-tight truncate">
                {isLoggedIn && activeTeacher
                  ? `Thầy/Cô: ${activeTeacher.name}`
                  : "Đăng Nhập Giảng Dạy"}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
              aria-label={theme === "dark" ? "Chế độ Sáng" : "Chế độ Tối"}
              title={theme === "dark" ? "Chế độ Sáng" : "Chế độ Tối"}
            >
              {theme === "dark" ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-slate-600" />
              )}
            </button>

            {isLoggedIn && activeTeacher && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setZaloChatIdInput(activeTeacher.zalo_chat_id || "");
                    setIsZaloModalOpen(true);
                  }}
                  className={`min-h-[44px] flex items-center gap-1.5 px-2.5 sm:px-3 rounded-xl text-xs font-semibold transition cursor-pointer ${
                    activeTeacher.zalo_chat_id
                      ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-900/60 border border-emerald-200/80 dark:border-emerald-800/60"
                      : "bg-amber-50 text-amber-700 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-300 dark:hover:bg-amber-900/60 border border-amber-200/80 dark:border-amber-800/60"
                  }`}
                  title={
                    activeTeacher.zalo_chat_id
                      ? "Đã kết nối Zalo — bấm để xem hoặc cập nhật"
                      : "Kết nối Zalo nhận lịch dạy"
                  }
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span className="hidden sm:inline">
                    {activeTeacher.zalo_chat_id ? "Zalo ✓" : "Zalo"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsChangePasswordModalOpen(true)}
                  className="min-h-[44px] flex items-center gap-1.5 px-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-xs font-semibold transition cursor-pointer"
                  title="Đổi mật khẩu tài khoản giáo viên"
                >
                  <KeyRound className="w-4 h-4" />
                  <span className="hidden sm:inline">Đổi mật khẩu</span>
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="min-h-[44px] flex items-center gap-1.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 text-xs font-semibold transition cursor-pointer"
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
      <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-5 space-y-4">
        {isRestoringSession ? (
          <div className="mt-6 p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-center space-y-3 ui-fade-in">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 mx-auto flex items-center justify-center animate-spin">
              <Clock className="w-5 h-5" />
            </div>
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              Đang khôi phục phiên giảng dạy...
            </p>
          </div>
        ) : !isLoggedIn ? (
          <TeacherLoginScreen
            inputPhone={inputPhone}
            onInputPhoneChange={setInputPhone}
            inputPassword={inputPassword}
            onInputPasswordChange={setInputPassword}
            isLoading={isLoading}
            onSubmit={handleLoginWithPhone}
          />
        ) : (
          <div className="space-y-4 ui-fade-in">
            {/* Slim Zalo Prompt Banner (shown only when Zalo Chat ID is not linked) */}
            {activeTeacher && !activeTeacher.zalo_chat_id && (
              <div className="p-3.5 rounded-2xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-amber-800 dark:text-amber-300 min-w-0">
                  <AlertCircle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  <span className="font-medium">
                    Chưa kết nối Zalo nhận lịch dạy &amp; thông báo học bù.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setZaloChatIdInput("");
                    setIsZaloModalOpen(true);
                  }}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shrink-0 transition cursor-pointer"
                >
                  Kết nối ngay
                </button>
              </div>
            )}

            {/* Consolidated 4 Primary Navigation Tabs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-2xl bg-slate-200/70 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setActiveTab("attendance")}
                className={`min-h-[44px] px-2.5 rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeTab === "attendance"
                    ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                }`}
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Điểm danh</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("schedule")}
                className={`min-h-[44px] px-2.5 rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeTab === "schedule"
                    ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                }`}
              >
                <CalendarDays className="w-4 h-4 shrink-0" />
                <span>Lịch dạy</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("students")}
                className={`min-h-[44px] px-2.5 rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeTab === "students"
                    ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                }`}
              >
                <UserCheck className="w-4 h-4 shrink-0" />
                <span>Học viên &amp; Bù</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("leave")}
                className={`min-h-[44px] px-2.5 rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeTab === "leave"
                    ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                }`}
              >
                <CalendarX className="w-4 h-4 shrink-0" />
                <span>Xin nghỉ{pendingLeavesCount > 0 ? ` (${pendingLeavesCount})` : ""}</span>
              </button>
            </div>

            {activeTab === "attendance" && (
              <TeacherAttendanceTab
                selectedAttendanceDate={selectedAttendanceDate}
                todayDateStr={todayDateStr}
                weeklySchedule={weeklySchedule}
                makeups={makeups}
                attendanceRecords={attendanceRecords}
                savedRecordKeys={savedRecordKeys}
                dirtyRecordKeys={dirtyRecordKeys}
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

            {activeTab === "students" && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 text-xs font-semibold self-start">
                    <button
                      type="button"
                      onClick={() => setStudentsSubTab("all")}
                      className={`min-h-[44px] px-3.5 py-2 rounded-lg transition cursor-pointer ${
                        studentsSubTab === "all"
                          ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xs"
                          : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                      }`}
                    >
                      Học sinh ({students.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setStudentsSubTab("makeups")}
                      className={`min-h-[44px] px-3.5 py-2 rounded-lg transition cursor-pointer ${
                        studentsSubTab === "makeups"
                          ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xs"
                          : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                      }`}
                    >
                      Lịch bù ({makeups.length})
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="relative">
                    <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Tìm theo tên học sinh, SĐT, trình độ..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full min-h-[44px] pl-10 pr-12 py-2 text-sm rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery("")}
                        aria-label="Xóa tìm kiếm"
                        className="min-w-[44px] min-h-[44px] flex items-center justify-center absolute right-0.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  {searchQuery && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 px-1 font-medium">
                      Hiển thị{" "}
                      {studentsSubTab === "all" ? filteredStudents.length : filteredMakeups.length}{" "}
                      kết quả phù hợp.
                    </p>
                  )}
                </div>

                <TeacherStudentsMakeupsTab
                  mode={studentsSubTab}
                  filteredStudents={filteredStudents}
                  filteredMakeups={filteredMakeups}
                  hasSearchQuery={Boolean(searchQuery.trim())}
                  onOpenUpgrade={handleOpenUpgrade}
                />
              </div>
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
        onChangePasswordSubmit={handleChangePassword}
      />
    </div>
  );
}
