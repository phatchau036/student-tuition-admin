"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import {
  Phone,
  User,
  Calendar,
  Building2,
  LogOut,
  ChevronRight,
  MessageSquareHeart,
  Sun,
  Moon,
  CreditCard,
  BookOpen,
  Clock,
  GraduationCap,
} from "lucide-react";
import {
  formatVND,
  formatMonthDisplay,
  generateUpcomingStudentSchedule,
  getTodayDateStr,
  UpcomingLessonSession,
} from "@/lib/tuition";
import { MonthFormat, StudentPayment } from "@/lib/types";
import { useTheme } from "@/lib/ThemeContext";
import { useToast } from "@/components/ui/Toast";
import { createLogger } from "@/lib/logger";
import { StudentData, MakeupItem, SlotOccupancy, ParentClassOccupancy } from "./parentTypes";
import { ParentScheduleTab } from "./ParentScheduleTab";
import { ParentDiaryTab } from "./ParentDiaryTab";
import { ParentTuitionTab } from "./ParentTuitionTab";
import { ParentContactTab } from "./ParentContactTab";
import { ParentModals } from "./ParentModals";

const log = createLogger("ui/ParentPortal");

function formatWalletLabel(minutesVal: number | undefined): string {
  const avail = Number(minutesVal ?? 0);
  const abs = Math.abs(avail);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  const label =
    avail === 0 ? "0 giờ" : h > 0 ? `${h}h${m > 0 ? String(m).padStart(2, "0") : ""}` : `${m} phút`;
  return avail < 0 ? `Thiếu ${label}` : label;
}

export default function ParentPortal() {
  const { showToast } = useToast();
  const { theme, toggleTheme } = useTheme();
  const [phoneNumber, setPhoneNumber] = useState("");
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isRestoringSession, setIsRestoringSession] = useState(true);
  const [students, setStudents] = useState<StudentData[]>([]);
  const [monthFormat, setMonthFormat] = useState<MonthFormat>("vietnamese");
  const [activeStudentIndex, setActiveStudentIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [todayDateStr, setTodayDateStr] = useState("");

  // Absence modal
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [selectedLessonDate, setSelectedLessonDate] = useState<string>("");
  const [absenceReason, setAbsenceReason] = useState("");
  const [isSubmittingAbsence, setIsSubmittingAbsence] = useState(false);

  // Makeup scheduling modal
  const [schedulingItem, setSchedulingItem] = useState<MakeupItem | null>(null);
  const [makeupDate, setMakeupDate] = useState("");
  const [selectedSlotId, setSelectedSlotId] = useState("");
  const [selectedClassId, setSelectedClassId] = useState("");
  const [makeupStartTime, setMakeupStartTime] = useState("18:00");
  const [makeupEndTime, setMakeupEndTime] = useState("19:00");
  const [makeupMinutes, setMakeupMinutes] = useState(60);
  const makeupMinutesRef = useRef(60);
  const [makeupNote, setMakeupNote] = useState("");
  const [occupancySlots, setOccupancySlots] = useState<SlotOccupancy[]>([]);
  const [occupancyClasses, setOccupancyClasses] = useState<ParentClassOccupancy[]>([]);
  const [isLoadingOccupancy, setIsLoadingOccupancy] = useState(false);
  const [dayNameVi, setDayNameVi] = useState("");
  const [isSubmittingMakeup, setIsSubmittingMakeup] = useState(false);

  useEffect(() => {
    makeupMinutesRef.current = makeupMinutes;
  }, [makeupMinutes]);

  const handleUpdateMakeupTimes = (start: string, minutes: number) => {
    setMakeupStartTime(start);
    setMakeupMinutes(minutes);
    makeupMinutesRef.current = minutes;
    const [sh, sm] = start.split(":").map(Number);
    if (!isNaN(sh)) {
      const totalM = Math.min(23 * 60 + 59, sh * 60 + (sm || 0) + minutes);
      const eh = Math.floor(totalM / 60);
      const em = totalM % 60;
      setMakeupEndTime(`${String(eh).padStart(2, "0")}:${String(em).padStart(2, "0")}`);
    }
  };

  // Feedback modal for parents
  const [isFeedbackModalOpen, setIsFeedbackModalOpen] = useState(false);
  const [feedbackCategory, setFeedbackCategory] = useState<
    "teaching" | "facility" | "tuition" | "schedule" | "other"
  >("teaching");
  const [feedbackRating, setFeedbackRating] = useState<number>(5);
  const [feedbackContent, setFeedbackContent] = useState("");
  const [parentNameInput, setParentNameInput] = useState("");
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false);

  // Bank Info & Zalo Bot Info from API
  const [bankInfo, setBankInfo] = useState<{
    bank_name: string;
    account_number: string;
    prefix: string;
    is_configured?: boolean;
    reconciliation_mode?: string;
  }>({
    bank_name: "",
    account_number: "",
    prefix: "HP",
    is_configured: false,
    reconciliation_mode: "manual",
  });
  const [zaloBotInfo, setZaloBotInfo] = useState<{ name: string; is_configured: boolean }>({
    name: "",
    is_configured: false,
  });

  // Zalo Connection Modal State for Student
  const [isZaloModalOpen, setIsZaloModalOpen] = useState(false);
  const [studentZaloChatIdInput, setStudentZaloChatIdInput] = useState("");
  const [isSubmittingZalo, setIsSubmittingZalo] = useState(false);

  // Receipt Modal State
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);
  const [receiptPaymentRecord, setReceiptPaymentRecord] = useState<StudentPayment | null>(null);

  // Active Tab for Parent Portal
  const [activeParentTab, setActiveParentTab] = useState<
    "schedule" | "diary" | "tuition" | "contact"
  >("schedule");

  const getParentHeaders = (jsonContentType = false): Record<string, string> => {
    const token = typeof window !== "undefined" ? localStorage.getItem("parent_token") : null;
    const headers: Record<string, string> = {};
    if (jsonContentType) headers["Content-Type"] = "application/json";
    if (token) headers["Authorization"] = `Bearer ${token}`;
    return headers;
  };

  const handleParentUnauthorized = (res: Response): boolean => {
    if (res.status === 401) {
      localStorage.removeItem("parent_token");
      localStorage.removeItem("parent_phone");
      localStorage.removeItem("parent_active_student_id");
      setIsLoggedIn(false);
      setStudents([]);
      showToast("Phiên tra cứu đã hết hạn! Vui lòng đăng nhập lại.", "error");
      return true;
    }
    return false;
  };

  async function handleLoginWithPhone(
    phoneToAuth: string,
    isAutoRestore = false,
    preserveStudentId?: string
  ) {
    if (!phoneToAuth || !phoneToAuth.trim()) {
      showToast("Vui lòng nhập số điện thoại hoặc mã học viên!", "error");
      return;
    }

    try {
      setIsLoading(true);
      const res = await fetch("/api/parent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "login", phone: phoneToAuth.trim() }),
      });
      const data = await res.json();
      if (data.success) {
        if (data.token) {
          localStorage.setItem("parent_token", data.token);
        }
        localStorage.setItem("parent_phone", phoneToAuth.trim());
        const nextStudents: StudentData[] = data.data.students || [];
        setStudents(nextStudents);
        const preferredId =
          preserveStudentId || localStorage.getItem("parent_active_student_id") || "";
        const preservedIdx = preferredId ? nextStudents.findIndex((s) => s.id === preferredId) : -1;
        const resolvedIdx = preservedIdx >= 0 ? preservedIdx : 0;
        setActiveStudentIndex(resolvedIdx);
        if (nextStudents[resolvedIdx]?.id) {
          localStorage.setItem("parent_active_student_id", nextStudents[resolvedIdx].id);
        }
        if (data.data.month_format) setMonthFormat(data.data.month_format);
        if (data.data.bank_info) setBankInfo(data.data.bank_info);
        if (data.data.zalo_bot) setZaloBotInfo(data.data.zalo_bot);
        setIsLoggedIn(true);
      } else if (isAutoRestore) {
        localStorage.removeItem("parent_token");
        localStorage.removeItem("parent_phone");
      } else {
        showToast(data.message || "Không tìm thấy học viên với thông tin này!", "error");
      }
    } catch {
      if (!isAutoRestore) {
        showToast("Lỗi kết nối đến máy chủ!", "error");
      }
    } finally {
      setIsLoading(false);
    }
  }

  // Restore session cleanly without SSR hydration mismatch or login-card flash
  useEffect(() => {
    let active = true;
    const restoreSession = async () => {
      await Promise.resolve();
      if (!active || typeof window === "undefined") return;
      setTodayDateStr(getTodayDateStr());
      const savedPhone = localStorage.getItem("parent_phone");
      const savedStudentId = localStorage.getItem("parent_active_student_id") || undefined;
      if (!savedPhone) {
        setIsRestoringSession(false);
        return;
      }
      setPhoneNumber(savedPhone);
      await handleLoginWithPhone(savedPhone, true, savedStudentId);
      if (active) setIsRestoringSession(false);
    };
    restoreSession();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Chỉ khôi phục phiên một lần khi mount.
  }, []);

  const handleLogout = async () => {
    try {
      await fetch("/api/parent", {
        method: "POST",
        headers: getParentHeaders(true),
        body: JSON.stringify({ action: "logout" }),
      });
    } catch (err) {
      log.debug("Bỏ qua lỗi khi đăng xuất Cổng Phụ Huynh", { error: err });
    }
    localStorage.removeItem("parent_token");
    localStorage.removeItem("parent_phone");
    localStorage.removeItem("parent_active_student_id");
    setIsLoggedIn(false);
    setStudents([]);
    setPhoneNumber("");
    setIsReceiptOpen(false);
    setReceiptPaymentRecord(null);
    showToast("Đã đăng xuất khỏi Cổng Phụ Huynh", "success");
  };

  const activeStudent = students[activeStudentIndex] || null;
  const isActiveStudentFullyPaid = Boolean(
    activeStudent?.is_paid &&
    !(activeStudent?.previous_debt_amount && activeStudent.previous_debt_amount > 0)
  );
  const effectiveBankInfo = activeStudent?.bank_info || bankInfo;
  const effectiveZaloBotInfo = activeStudent?.zalo_bot || zaloBotInfo;

  const upcomingSchedule = useMemo(() => {
    if (!activeStudent) return [] as UpcomingLessonSession[];
    return generateUpcomingStudentSchedule(
      {
        schedule_details_json: activeStudent.schedule_details_json,
        study_time_detail: activeStudent.study_time_detail,
        registered_days: activeStudent.registered_days,
        sessions_per_week: activeStudent.sessions_per_week,
        subject_name: activeStudent.subject_name || undefined,
        teacher_name: activeStudent.teacher_name,
        makeups: activeStudent.makeups,
      },
      30
    );
  }, [activeStudent]);

  const refreshStudentData = async () => {
    if (phoneNumber) {
      await handleLoginWithPhone(phoneNumber, false, activeStudent?.id);
    }
  };

  const handleSaveStudentZalo = async (newId: string | null) => {
    if (!activeStudent) return;
    try {
      setIsSubmittingZalo(true);
      const res = await fetch("/api/parent", {
        method: "POST",
        headers: getParentHeaders(true),
        body: JSON.stringify({
          action: "update_student_zalo_chat_id",
          student_id: activeStudent.id,
          zalo_chat_id: newId,
        }),
      });
      if (handleParentUnauthorized(res)) return;
      const data = await res.json();
      if (data.success) {
        showToast(data.message, "success");
        setIsZaloModalOpen(false);
        setStudents((prev) =>
          prev.map((s, idx) =>
            idx === activeStudentIndex ? { ...s, zalo_chat_id: newId || undefined } : s
          )
        );
      } else {
        showToast(data.message || "Không thể lưu kết nối Zalo!", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ!", "error");
    } finally {
      setIsSubmittingZalo(false);
    }
  };

  const handleReportAbsence = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStudent || !selectedLessonDate) {
      showToast("Vui lòng chọn buổi học cần nghỉ trong danh sách!", "error");
      return;
    }
    const chosenLesson = upcomingSchedule.find((l) => l.id === selectedLessonDate);
    if (!chosenLesson) {
      showToast("Không tìm thấy buổi học đã chọn!", "error");
      return;
    }
    if (chosenLesson.isPast) {
      showToast("Không thể báo nghỉ cho buổi đã qua!", "error");
      return;
    }
    if (chosenLesson.isReported) {
      showToast("Buổi này đã được báo nghỉ trước đó rồi!", "error");
      return;
    }

    try {
      setIsSubmittingAbsence(true);
      let sessionMin = 90;
      let startStr = "18:00";
      let endStr = "19:30";
      if (chosenLesson.timeRange && chosenLesson.timeRange.includes("-")) {
        const [start, end] = chosenLesson.timeRange.split("-").map((s) => s.trim());
        if (start) startStr = start;
        if (end) endStr = end;
        const [sh, sm] = start.split(":").map(Number);
        const [eh, em] = end.split(":").map(Number);
        const diff = eh * 60 + (em || 0) - (sh * 60 + (sm || 0));
        if (diff > 0) sessionMin = diff;
      } else if (chosenLesson.timeRange) {
        startStr = chosenLesson.timeRange.trim() || "18:00";
      }

      const res = await fetch("/api/makeups", {
        method: "POST",
        headers: getParentHeaders(true),
        body: JSON.stringify({
          action: "report_absence",
          student_id: activeStudent.id,
          absence_date: chosenLesson.date,
          absence_reason: absenceReason.trim(),
          minutes: sessionMin,
          time_range: chosenLesson.timeRange,
          start_time: startStr,
          absence_start_time: startStr,
          absence_end_time: endStr,
        }),
      });
      if (handleParentUnauthorized(res)) return;
      const data = await res.json();
      if (data.success) {
        showToast(
          data.message ||
            `Đã báo nghỉ thành công! +${sessionMin} phút được bảo lưu trong Ví giờ học bù.`,
          "success"
        );
        setIsReportModalOpen(false);
        setSelectedLessonDate("");
        setAbsenceReason("");
        await refreshStudentData();
      } else {
        showToast(data.message || "Báo nghỉ thất bại", "error");
      }
    } catch {
      showToast("Lỗi kết nối mạng", "error");
    } finally {
      setIsSubmittingAbsence(false);
    }
  };

  // Query occupancy only when date or school changes — never reset user's chosen class/time when changing duration
  useEffect(() => {
    if (!makeupDate) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Xóa danh sách khung giờ cũ khi reset ngày học bù.
      setOccupancySlots([]);
      setOccupancyClasses([]);
      setSelectedSlotId("");
      return;
    }

    const fetchOccupancy = async () => {
      try {
        setIsLoadingOccupancy(true);
        const schoolQuery = activeStudent?.school_id ? `&school_id=${activeStudent.school_id}` : "";
        const res = await fetch(`/api/classes/occupancy?date=${makeupDate}${schoolQuery}`, {
          headers: getParentHeaders(false),
        });
        const json = await res.json();
        if (json.success) {
          const supportedSlots = (json.data.slots as SlotOccupancy[]).filter(
            (s) => s.is_day_supported
          );
          const classesList = (json.data.classes as ParentClassOccupancy[]) || [];
          setOccupancySlots(supportedSlots);
          setOccupancyClasses(classesList);
          setDayNameVi(json.data.day_name || "");

          const currentMins = makeupMinutesRef.current;
          if (classesList.length > 0) {
            const firstClassAvail = classesList.find((c) => !c.is_full);
            if (!firstClassAvail) {
              setSelectedClassId("");
              setSelectedSlotId("");
            } else {
              setSelectedClassId(firstClassAvail.class_id);

              let initStart = "18:00";
              if (firstClassAvail.shifts && firstClassAvail.shifts.length > 0) {
                const firstShift =
                  firstClassAvail.shifts.find((s) => !s.is_full) || firstClassAvail.shifts[0];
                initStart = firstShift.start_time || "18:00";
              }
              handleUpdateMakeupTimes(initStart, currentMins);

              const matchedSlot =
                supportedSlots.find((s) => {
                  if (firstClassAvail.shifts && firstClassAvail.shifts.length > 0) {
                    const sStart = firstClassAvail.shifts[0].start_time;
                    const sEnd = firstClassAvail.shifts[firstClassAvail.shifts.length - 1].end_time;
                    const slotS = s.start_time || s.time_range.split("-")[0]?.trim() || "";
                    const slotE = s.end_time || s.time_range.split("-")[1]?.trim() || "";
                    return slotS <= sStart && slotE >= sEnd;
                  }
                  return false;
                }) ||
                supportedSlots.find((s) => !s.is_full) ||
                supportedSlots[0];

              if (matchedSlot) setSelectedSlotId(matchedSlot.slot_id);
            }
          } else {
            setSelectedClassId("");
            const firstNonFull = supportedSlots.find((s) => !s.is_full);
            if (firstNonFull) {
              setSelectedSlotId(firstNonFull.slot_id);
              handleUpdateMakeupTimes(firstNonFull.start_time || "18:00", currentMins);
            } else {
              setSelectedSlotId("");
            }
          }
        }
      } catch {
        log.error("Failed to load occupancy");
      } finally {
        setIsLoadingOccupancy(false);
      }
    };

    fetchOccupancy();
  }, [makeupDate, activeStudent?.school_id]);

  const handleScheduleMakeup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schedulingItem || !makeupDate) {
      showToast("Vui lòng chọn ngày học bù!", "error");
      return;
    }

    try {
      setIsSubmittingMakeup(true);
      const res = await fetch("/api/makeups", {
        method: "POST",
        headers: getParentHeaders(true),
        body: JSON.stringify({
          action: "schedule_makeup",
          makeup_id: schedulingItem.id,
          makeup_date: makeupDate,
          time_slot_id: selectedSlotId || null,
          class_id: selectedClassId || null,
          makeup_time: `${makeupStartTime} - ${makeupEndTime}`,
          makeup_start_time: makeupStartTime,
          makeup_end_time: makeupEndTime,
          makeup_minutes: makeupMinutes,
          note: makeupNote.trim(),
        }),
      });
      if (handleParentUnauthorized(res)) return;
      const data = await res.json();
      if (data.success) {
        showToast(data.message, "success");
        setSchedulingItem(null);
        setMakeupDate("");
        setSelectedSlotId("");
        setMakeupNote("");
        await refreshStudentData();
      } else {
        showToast(data.message || "Xếp lịch học bù thất bại", "error");
      }
    } catch {
      showToast("Lỗi kết nối mạng", "error");
    } finally {
      setIsSubmittingMakeup(false);
    }
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackContent.trim()) {
      showToast("Vui lòng nhập nội dung góp ý!", "error");
      return;
    }

    try {
      setIsSubmittingFeedback(true);
      const res = await fetch("/api/feedbacks/parent", {
        method: "POST",
        headers: getParentHeaders(true),
        body: JSON.stringify({
          school_id: activeStudent?.school_id || "school-default",
          student_id: activeStudent?.id || "",
          student_name: activeStudent?.name || "",
          parent_name: parentNameInput.trim() || undefined,
          parent_phone: activeStudent?.phone || phoneNumber || "",
          category: feedbackCategory,
          rating: feedbackRating,
          content: feedbackContent.trim(),
        }),
      });
      if (handleParentUnauthorized(res)) return;
      const data = await res.json();
      if (data.success) {
        showToast(
          "Cảm ơn quý phụ huynh! Ý kiến đóng góp đã được gửi tới Ban Quản Trị trung tâm.",
          "success"
        );
        setFeedbackContent("");
        setFeedbackRating(5);
        setIsFeedbackModalOpen(false);
      } else {
        showToast(data.message || "Không thể gửi góp ý!", "error");
      }
    } catch {
      showToast("Lỗi kết nối mạng!", "error");
    } finally {
      setIsSubmittingFeedback(false);
    }
  };

  const handleSelectClassForMakeup = (cls: ParentClassOccupancy) => {
    setSelectedClassId(cls.class_id);
    if (cls.shifts && cls.shifts.length > 0) {
      const availShift = cls.shifts.find((s) => !s.is_full) || cls.shifts[0];
      if (availShift?.start_time) {
        handleUpdateMakeupTimes(availShift.start_time, makeupMinutesRef.current);
      }
    }
    const matchedSlot =
      occupancySlots.find((s) => {
        if (cls.shifts && cls.shifts.length > 0) {
          const sStart = cls.shifts[0].start_time;
          const sEnd = cls.shifts[cls.shifts.length - 1].end_time;
          const slotS = s.start_time || s.time_range.split("-")[0]?.trim() || "";
          const slotE = s.end_time || s.time_range.split("-")[1]?.trim() || "";
          return slotS <= sStart && slotE >= sEnd;
        }
        return false;
      }) || occupancySlots[0];
    if (matchedSlot) {
      setSelectedSlotId(matchedSlot.slot_id);
    }
  };

  const handlePickTeacherShift = (startTime: string) => {
    handleUpdateMakeupTimes(startTime, makeupMinutes);
    const matchedSlot =
      occupancySlots.find((s) => {
        const slotS = s.start_time || s.time_range.split("-")[0]?.trim() || "";
        const slotE = s.end_time || s.time_range.split("-")[1]?.trim() || "";
        return slotS <= startTime && slotE >= startTime;
      }) || occupancySlots[0];
    if (matchedSlot) setSelectedSlotId(matchedSlot.slot_id);
  };

  const handleCopyText = async (val: string, msg: string) => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(val);
        showToast(msg, "success");
        return;
      }
    } catch {
      // Fallback sang textarea copy khi truy cập qua HTTP/LAN
    }
    try {
      const ta = document.createElement("textarea");
      ta.value = val;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      if (ok) {
        showToast(msg, "success");
        return;
      }
    } catch {
      // ignore
    }
    showToast("Không thể sao chép tự động, vui lòng giữ và copy thủ công.", "error");
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans pb-safe">
      {/* Slim SaaS Topbar */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800">
        <div className="max-w-xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <User className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  Cổng Phụ Huynh
                </span>
                {activeStudent?.school_name && (
                  <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 truncate max-w-[180px]">
                    <Building2 className="w-3 h-3 shrink-0" />
                    <span className="truncate">{activeStudent.school_name}</span>
                  </span>
                )}
              </div>
              <h1 className="text-sm font-bold text-slate-900 dark:text-white leading-tight truncate">
                {isLoggedIn && activeStudent ? activeStudent.name : "Tra cứu lịch học & Học phí"}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
              aria-label={theme === "dark" ? "Chế độ Sáng" : "Chế độ Tối"}
              title={theme === "dark" ? "Chế độ Sáng" : "Chế độ Tối"}
            >
              {theme === "dark" ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-slate-600" />
              )}
            </button>

            {isLoggedIn && (
              <button
                type="button"
                onClick={handleLogout}
                className="min-h-[44px] flex items-center gap-1.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 text-xs font-semibold transition cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Đăng xuất</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-xl w-full mx-auto px-4 py-5 space-y-4">
        {isRestoringSession ? (
          <div className="mt-6 p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-center space-y-3 ui-fade-in">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 mx-auto flex items-center justify-center animate-spin">
              <Clock className="w-5 h-5" />
            </div>
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              Đang khôi phục thông tin học viên...
            </p>
          </div>
        ) : !isLoggedIn ? (
          <div className="mt-4 p-6 sm:p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-5 ui-fade-in">
            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 mx-auto flex items-center justify-center">
                <Phone className="w-6 h-6" />
              </div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                Tra Cứu Học Viên &amp; Học Bù
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Nhập <strong>Số điện thoại</strong> hoặc <strong>Mã học viên</strong> (VD: HS01) để
                xem lịch học, học phí và báo nghỉ giữ giờ học bù.
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleLoginWithPhone(phoneNumber);
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Số điện thoại hoặc Mã học viên
                </label>
                <input
                  type="text"
                  required
                  autoComplete="tel"
                  placeholder="Nhập SĐT hoặc Mã học viên (VD: HS01)"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  className="w-full min-h-[44px] px-4 py-2.5 text-sm font-semibold tracking-wide rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500 text-center uppercase placeholder:normal-case"
                />
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {isLoading ? (
                  <span>Đang tra cứu...</span>
                ) : (
                  <>
                    <span>Tra Cứu Lịch Học &amp; Học Bù</span>
                    <ChevronRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-center space-y-2">
              <p className="text-[11px] text-slate-400 dark:text-slate-500">
                Nếu cần hỗ trợ tra cứu, vui lòng liên hệ trực tiếp với văn phòng trung tâm.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs font-medium text-indigo-600 dark:text-indigo-400">
                <Link href="/" className="hover:underline">
                  ← Trang chủ
                </Link>
                <span className="text-slate-300 dark:text-slate-700">·</span>
                <Link href="/giao-vien" className="hover:underline">
                  Cổng Giáo viên
                </Link>
                <span className="text-slate-300 dark:text-slate-700">·</span>
                <Link href="/admin" className="hover:underline">
                  Quản trị
                </Link>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4 ui-fade-in">
            {students.length > 1 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {students.map((st, idx) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      setActiveStudentIndex(idx);
                      localStorage.setItem("parent_active_student_id", st.id);
                      setIsReportModalOpen(false);
                      setSchedulingItem(null);
                      setIsFeedbackModalOpen(false);
                      setIsZaloModalOpen(false);
                      setIsReceiptOpen(false);
                    }}
                    className={`min-h-[44px] px-3.5 py-2 text-xs font-semibold rounded-xl whitespace-nowrap transition cursor-pointer ${
                      activeStudentIndex === idx
                        ? "bg-indigo-600 text-white shadow-xs"
                        : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-indigo-300 dark:hover:border-indigo-700"
                    }`}
                  >
                    {st.name}
                  </button>
                ))}
              </div>
            )}

            {/* Compact Clickable Student Profile Strip */}
            {activeStudent && (
              <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight truncate">
                        {activeStudent.name}
                      </h2>
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800/60">
                        {activeStudent.level_name || "Chưa phân trình độ"}
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {activeStudent.student_code || activeStudent.phone}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveParentTab("tuition")}
                    className="min-h-[44px] px-2.5 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/70 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 text-right shrink-0 transition cursor-pointer"
                    title="Bấm để xem chi tiết học phí & QR thanh toán"
                  >
                    <p
                      className={`text-xs sm:text-sm font-bold tabular-nums leading-tight ${
                        isActiveStudentFullyPaid
                          ? "text-emerald-600 dark:text-emerald-400"
                          : activeStudent.is_overdue
                            ? "text-rose-600 dark:text-rose-400"
                            : "text-amber-600 dark:text-amber-400"
                      }`}
                    >
                      {isActiveStudentFullyPaid
                        ? "Đã thanh toán"
                        : activeStudent.is_overdue && activeStudent.total_tuition_due
                          ? formatVND(activeStudent.total_tuition_due)
                          : formatVND(activeStudent.current_tuition)}
                    </p>
                    <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 block">
                      {isActiveStudentFullyPaid
                        ? formatMonthDisplay(activeStudent.current_month, monthFormat)
                        : activeStudent.is_overdue
                          ? `Quá hạn (${activeStudent.unpaid_months_count}T) · Xem`
                          : "Chờ đóng · Xem QR"}
                    </span>
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 flex-wrap pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-medium truncate">
                    <GraduationCap className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                    <span className="truncate">GV: {activeStudent.teacher_name}</span>
                  </span>

                  <button
                    type="button"
                    onClick={() => setActiveParentTab("schedule")}
                    className="min-h-[36px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 hover:bg-indigo-50 dark:bg-slate-800/70 dark:hover:bg-indigo-950/40 border border-slate-200/80 dark:border-slate-700 font-semibold transition cursor-pointer"
                    title="Bấm để xem lịch học & Ví giờ bù"
                  >
                    <Clock className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                    <span className="text-slate-600 dark:text-slate-300 font-normal">
                      Ví giờ bù:
                    </span>
                    <span
                      className={
                        (activeStudent.available_minutes ?? 0) < 0
                          ? "text-rose-600 dark:text-rose-400"
                          : "text-emerald-600 dark:text-emerald-400"
                      }
                    >
                      {formatWalletLabel(activeStudent.available_minutes)}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {/* Segmented 4-Tab Navigation Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-2xl bg-slate-200/70 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setActiveParentTab("schedule")}
                className={`min-h-[44px] px-2 rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeParentTab === "schedule"
                    ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                }`}
              >
                <Calendar className="w-4 h-4 shrink-0" />
                <span className="truncate">Lịch &amp; Bù</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveParentTab("diary")}
                className={`min-h-[44px] px-2 rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeParentTab === "diary"
                    ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                }`}
              >
                <BookOpen className="w-4 h-4 shrink-0" />
                <span className="truncate">Sổ học tập</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveParentTab("tuition")}
                className={`min-h-[44px] px-2 rounded-xl transition flex items-center justify-center gap-1.5 relative cursor-pointer ${
                  activeParentTab === "tuition"
                    ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                }`}
              >
                <CreditCard className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {effectiveBankInfo.account_number && effectiveBankInfo.bank_name
                    ? "Học phí & QR"
                    : "Học phí"}
                </span>
                {activeStudent && !isActiveStudentFullyPaid && (
                  <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveParentTab("contact")}
                className={`min-h-[44px] px-2 rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeParentTab === "contact"
                    ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                }`}
              >
                <MessageSquareHeart className="w-4 h-4 shrink-0" />
                <span className="truncate">Liên hệ &amp; Zalo</span>
              </button>
            </div>

            {activeParentTab === "schedule" && activeStudent && (
              <ParentScheduleTab
                activeStudent={activeStudent}
                upcomingSchedule={upcomingSchedule}
                onOpenReportModal={(lessonId) => {
                  setSelectedLessonDate(lessonId || "");
                  setIsReportModalOpen(true);
                }}
                onStartScheduleMakeup={(mk) => {
                  setSchedulingItem(mk);
                  setMakeupDate("");
                  const initialMin =
                    mk.absence_minutes && mk.absence_minutes > 0 ? mk.absence_minutes : 60;
                  handleUpdateMakeupTimes("18:00", initialMin);
                }}
              />
            )}

            {activeParentTab === "diary" && activeStudent && (
              <ParentDiaryTab activeStudent={activeStudent} />
            )}

            {activeParentTab === "tuition" && activeStudent && (
              <ParentTuitionTab
                activeStudent={activeStudent}
                monthFormat={monthFormat}
                bankInfo={effectiveBankInfo}
                onCopyText={handleCopyText}
                onOpenReceipt={(record) => {
                  setReceiptPaymentRecord(record);
                  setIsReceiptOpen(true);
                }}
              />
            )}

            {activeParentTab === "contact" && activeStudent && (
              <ParentContactTab
                activeStudent={activeStudent}
                onOpenZaloConnect={() => {
                  setStudentZaloChatIdInput(activeStudent.zalo_chat_id || "");
                  setIsZaloModalOpen(true);
                }}
                onOpenFeedbackModal={() => setIsFeedbackModalOpen(true)}
              />
            )}
          </div>
        )}
      </main>

      <ParentModals
        activeStudent={activeStudent}
        monthFormat={monthFormat}
        todayDateStr={todayDateStr}
        upcomingSchedule={upcomingSchedule}
        isReportModalOpen={isReportModalOpen}
        onCloseReportModal={() => setIsReportModalOpen(false)}
        selectedLessonDate={selectedLessonDate}
        onSelectLessonDate={setSelectedLessonDate}
        absenceReason={absenceReason}
        onAbsenceReasonChange={setAbsenceReason}
        isSubmittingAbsence={isSubmittingAbsence}
        onSubmitReportAbsence={handleReportAbsence}
        schedulingItem={schedulingItem}
        onCloseSchedulingModal={() => setSchedulingItem(null)}
        makeupDate={makeupDate}
        onMakeupDateChange={setMakeupDate}
        selectedClassId={selectedClassId}
        onSelectClass={handleSelectClassForMakeup}
        occupancyClasses={occupancyClasses}
        occupancySlots={occupancySlots}
        isLoadingOccupancy={isLoadingOccupancy}
        dayNameVi={dayNameVi}
        makeupStartTime={makeupStartTime}
        makeupEndTime={makeupEndTime}
        makeupMinutes={makeupMinutes}
        onUpdateMakeupTimes={handleUpdateMakeupTimes}
        onPickTeacherShift={handlePickTeacherShift}
        makeupNote={makeupNote}
        onMakeupNoteChange={setMakeupNote}
        isSubmittingMakeup={isSubmittingMakeup}
        onSubmitScheduleMakeup={handleScheduleMakeup}
        isFeedbackModalOpen={isFeedbackModalOpen}
        onCloseFeedbackModal={() => setIsFeedbackModalOpen(false)}
        feedbackCategory={feedbackCategory}
        onFeedbackCategoryChange={setFeedbackCategory}
        feedbackRating={feedbackRating}
        onFeedbackRatingChange={setFeedbackRating}
        parentNameInput={parentNameInput}
        onParentNameInputChange={setParentNameInput}
        feedbackContent={feedbackContent}
        onFeedbackContentChange={setFeedbackContent}
        isSubmittingFeedback={isSubmittingFeedback}
        onSubmitFeedback={handleSubmitFeedback}
        isZaloModalOpen={isZaloModalOpen}
        onCloseZaloModal={() => setIsZaloModalOpen(false)}
        zaloBotInfo={effectiveZaloBotInfo}
        studentZaloChatIdInput={studentZaloChatIdInput}
        onStudentZaloChatIdInputChange={setStudentZaloChatIdInput}
        isSubmittingZalo={isSubmittingZalo}
        onSaveStudentZalo={handleSaveStudentZalo}
        isReceiptOpen={isReceiptOpen}
        receiptPaymentRecord={receiptPaymentRecord}
        onCloseReceipt={() => setIsReceiptOpen(false)}
      />
    </div>
  );
}
