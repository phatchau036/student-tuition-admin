"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  Phone,
  User,
  Calendar,
  CheckCircle2,
  AlertCircle,
  Building2,
  LogOut,
  ChevronRight,
  MessageSquareHeart,
  Sun,
  Moon,
  CreditCard,
  BookOpen,
} from "lucide-react";
import {
  formatVND,
  formatMonthDisplay,
  generateUpcomingStudentSchedule,
  UpcomingLessonSession,
} from "@/lib/tuition";
import { MonthFormat, AppLanguage, StudentPayment } from "@/lib/types";
import { useLanguage } from "@/lib/i18n";
import { useTheme } from "@/lib/ThemeContext";
import { createLogger } from "@/lib/logger";
import { StudentData, MakeupItem, SlotOccupancy, ParentClassOccupancy } from "./parentTypes";
import { ParentScheduleTab } from "./ParentScheduleTab";
import { ParentDiaryTab } from "./ParentDiaryTab";
import { ParentTuitionTab } from "./ParentTuitionTab";
import { ParentContactTab } from "./ParentContactTab";
import { ParentModals } from "./ParentModals";

const log = createLogger("ui/ParentPortal");

export default function ParentPortal() {
  const { language, setLanguage, t } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const [phoneNumber, setPhoneNumber] = useState("");
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [students, setStudents] = useState<StudentData[]>([]);
  const [monthFormat, setMonthFormat] = useState<MonthFormat>("vietnamese");
  const [activeStudentIndex, setActiveStudentIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(false);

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
  const [makeupNote, setMakeupNote] = useState("");
  const [occupancySlots, setOccupancySlots] = useState<SlotOccupancy[]>([]);
  const [occupancyClasses, setOccupancyClasses] = useState<ParentClassOccupancy[]>([]);
  const [isLoadingOccupancy, setIsLoadingOccupancy] = useState(false);
  const [dayNameVi, setDayNameVi] = useState("");
  const [isSubmittingMakeup, setIsSubmittingMakeup] = useState(false);

  // Cập nhật giờ học bù và thời lượng
  const handleUpdateMakeupTimes = (start: string, minutes: number) => {
    setMakeupStartTime(start);
    setMakeupMinutes(minutes);
    const [sh, sm] = start.split(":").map(Number);
    if (!isNaN(sh)) {
      const totalM = sh * 60 + (sm || 0) + minutes;
      const eh = Math.floor(totalM / 60);
      const em = totalM % 60;
      const endStr = `${String(eh).padStart(2, "0")}:${String(em).padStart(2, "0")}`;
      setMakeupEndTime(endStr);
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

  // Toast
  const [toastMessage, setToastMessage] = useState<{
    text: string;
    type: "success" | "error";
  } | null>(null);

  const showToast = (text: string, type: "success" | "error" = "success") => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 3000);
  };

  const getParentHeaders = (jsonContentType = false): Record<string, string> => {
    const token = typeof window !== "undefined" ? localStorage.getItem("parent_token") : null;
    const headers: Record<string, string> = {};
    if (jsonContentType) headers["Content-Type"] = "application/json";
    if (token) headers["Authorization"] = `Bearer ${token}`;
    return headers;
  };

  // Check saved login on mount
  useEffect(() => {
    const savedPhone = localStorage.getItem("parent_phone");
    if (savedPhone) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Khôi phục phiên đăng nhập phụ huynh khi tải trang.
      setPhoneNumber(savedPhone);
      handleLoginWithPhone(savedPhone, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Chỉ khôi phục một lần khi mount.
  }, []);

  async function handleLoginWithPhone(phoneToAuth: string, isAutoRestore = false) {
    if (!phoneToAuth || !phoneToAuth.trim()) {
      showToast("Vui lòng nhập số điện thoại!", "error");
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
        setStudents(data.data.students || []);
        if (data.data.month_format) {
          setMonthFormat(data.data.month_format);
        }
        if (data.data.bank_info) {
          setBankInfo(data.data.bank_info);
        }
        if (data.data.zalo_bot) {
          setZaloBotInfo(data.data.zalo_bot);
        }
        setIsLoggedIn(true);
      } else {
        if (isAutoRestore) {
          localStorage.removeItem("parent_token");
          localStorage.removeItem("parent_phone");
        } else {
          showToast(data.message || "Không tìm thấy học sinh với số điện thoại này!", "error");
        }
      }
    } catch {
      if (!isAutoRestore) {
        showToast("Lỗi kết nối đến máy chủ!", "error");
      }
    } finally {
      setIsLoading(false);
    }
  }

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
    setIsLoggedIn(false);
    setStudents([]);
    setPhoneNumber("");
    setIsReceiptOpen(false);
    setReceiptPaymentRecord(null);
  };

  const activeStudent = students[activeStudentIndex] || null;

  // Lịch học còn lại 30 ngày tới
  const upcomingSchedule = useMemo(() => {
    if (!activeStudent) return [] as UpcomingLessonSession[];
    return generateUpcomingStudentSchedule(
      {
        schedule_details_json: activeStudent.schedule_details_json,
        study_time_detail: activeStudent.study_time_detail,
        registered_days: activeStudent.registered_days,
        sessions_per_week: activeStudent.sessions_per_week,
        subject_name: undefined,
        teacher_name: activeStudent.teacher_name,
        makeups: activeStudent.makeups,
      },
      30
    );
  }, [activeStudent]);

  // Refresh student data
  const refreshStudentData = async () => {
    if (phoneNumber) {
      await handleLoginWithPhone(phoneNumber);
    }
  };

  // Handle Save / Disconnect Student Zalo Chat ID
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

  // Handle report absence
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
      if (chosenLesson.timeRange && chosenLesson.timeRange.includes("-")) {
        const [start, end] = chosenLesson.timeRange.split("-").map((s) => s.trim());
        const [sh, sm] = start.split(":").map(Number);
        const [eh, em] = end.split(":").map(Number);
        const diff = eh * 60 + (em || 0) - (sh * 60 + (sm || 0));
        if (diff > 0) sessionMin = diff;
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
          start_time: chosenLesson.timeRange?.split("-")[0]?.trim() || "18:00",
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(
          data.message ||
            `Đã báo nghỉ thành công! +${sessionMin} phút đã được cộng vào Ví Giờ Học.`,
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

  // Query occupancy when makeup date changes
  useEffect(() => {
    if (!makeupDate) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Xóa danh sách khung giờ cũ khi reset ngày học bù.
      setOccupancySlots([]);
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

          if (classesList.length > 0) {
            const firstClassAvail = classesList.find((c) => !c.is_full) || classesList[0];
            setSelectedClassId(firstClassAvail.class_id);

            let initStart = "18:00";
            if (firstClassAvail.shifts && firstClassAvail.shifts.length > 0) {
              const firstShift =
                firstClassAvail.shifts.find((s) => !s.is_full) || firstClassAvail.shifts[0];
              initStart = firstShift.start_time || "18:00";
            }
            handleUpdateMakeupTimes(initStart, makeupMinutes);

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

            if (matchedSlot) {
              setSelectedSlotId(matchedSlot.slot_id);
            }
          } else {
            setSelectedClassId("");
            const firstNonFull = supportedSlots.find((s) => !s.is_full) || supportedSlots[0];
            if (firstNonFull) {
              setSelectedSlotId(firstNonFull.slot_id);
              handleUpdateMakeupTimes(firstNonFull.start_time || "18:00", makeupMinutes);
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
  }, [makeupDate, makeupMinutes, activeStudent?.school_id]);

  // Handle schedule makeup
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
      const data = await res.json();
      if (data.success) {
        showToast(data.message, "success");
        setSchedulingItem(null);
        setMakeupDate("");
        setSelectedSlotId("");
        setMakeupNote("");
        refreshStudentData();
      } else {
        showToast(data.message || "Xếp lịch học bù thất bại", "error");
      }
    } catch {
      showToast("Lỗi kết nối mạng", "error");
    } finally {
      setIsSubmittingMakeup(false);
    }
  };

  // Handle submit feedback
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
          student_name: activeStudent?.name || "",
          parent_name: parentNameInput.trim() || undefined,
          parent_phone: phoneNumber || "",
          category: feedbackCategory,
          rating: feedbackRating,
          content: feedbackContent.trim(),
        }),
      });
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

      {/* Header */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="max-w-md sm:max-w-xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold shadow-md shadow-emerald-600/30 shrink-0">
              <User className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  Cổng Phụ Huynh
                </span>
                {activeStudent?.school_name && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                    <Building2 className="w-3 h-3" />
                    <span className="line-clamp-1">{activeStudent.school_name}</span>
                  </span>
                )}
              </div>
              <h1 className="text-base font-bold text-slate-900 dark:text-white leading-tight">
                {isLoggedIn && activeStudent ? activeStudent.name : "Tra Cứu & Đăng Ký Học Bù"}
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

            <select
              value={language}
              onChange={(e) => {
                const newL = e.target.value as AppLanguage;
                setLanguage(newL);
                setMonthFormat(
                  newL === "vi"
                    ? "vietnamese"
                    : newL === "zh"
                      ? "chinese"
                      : newL === "ja"
                        ? "japanese"
                        : "english"
                );
              }}
              className="px-2 py-1 text-xs font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 outline-none"
            >
              <option value="vi">🇻🇳 VI</option>
              <option value="en">🇬🇧 EN</option>
              <option value="zh">🇨🇳 中文</option>
              <option value="ja">🇯🇵 日本語</option>
            </select>

            {isLoggedIn && (
              <button
                onClick={handleLogout}
                className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300 transition"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{t.logout}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-md sm:max-w-xl w-full mx-auto px-4 py-4 sm:py-6 space-y-4">
        {!isLoggedIn ? (
          <div className="mt-4 p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xl space-y-5">
            <div className="text-center space-y-2">
              <div className="w-16 h-16 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 mx-auto flex items-center justify-center">
                <Phone className="w-8 h-8" />
              </div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                Tra Cứu Học Viên & Học Bù
              </h2>
              <p className="text-xs text-slate-500">
                Nhập <strong>Số điện thoại</strong> hoặc <strong>Mã học viên</strong> (ví dụ: HS01,
                HS02...) để tra cứu lịch học, học phí và báo nghỉ học bù.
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
                  Số điện thoại HOẶC Mã học viên:
                </label>
                <input
                  type="text"
                  required
                  placeholder="Nhập SĐT hoặc Mã học viên (VD: HS01)"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  className="w-full px-4 py-3 text-base font-semibold tracking-wider rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500 text-center uppercase placeholder:normal-case"
                />
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3.5 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-lg shadow-emerald-600/30 transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isLoading ? (
                  <span>Đang tra cứu...</span>
                ) : (
                  <>
                    <span>Tra Cứu Lịch Học & Học Bù</span>
                    <ChevronRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            <div className="pt-2 text-center">
              <p className="text-[11px] text-slate-400">
                Nếu quý phụ huynh gặp khó khăn khi đăng nhập, vui lòng liên hệ hotline trung tâm.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {students.length > 1 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {students.map((st, idx) => (
                  <button
                    key={st.id}
                    onClick={() => setActiveStudentIndex(idx)}
                    className={`px-3 py-1.5 text-xs font-bold rounded-xl whitespace-nowrap transition ${
                      activeStudentIndex === idx
                        ? "bg-emerald-600 text-white shadow-xs"
                        : "bg-white dark:bg-slate-900 border border-slate-200 text-slate-700 dark:text-slate-300"
                    }`}
                  >
                    {st.name}
                  </button>
                ))}
              </div>
            )}

            {/* School & Student Profile Card */}
            {activeStudent && (
              <div className="p-4.5 rounded-3xl bg-linear-to-br from-emerald-600 to-teal-700 text-white shadow-xl shadow-emerald-600/20 space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[11px] uppercase tracking-wider font-bold text-emerald-100 flex items-center gap-1">
                      <Building2 className="w-3.5 h-3.5" />
                      {activeStudent.school_name}
                    </span>
                    <h2 className="text-xl font-black mt-0.5">{activeStudent.name}</h2>
                    <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-white/20 backdrop-blur-md">
                        Trình độ: {activeStudent.level_name}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-emerald-900/60 text-emerald-200 border border-emerald-500/40">
                        {activeStudent.student_code || activeStudent.phone}
                      </span>
                    </div>
                  </div>

                  <div className="text-right">
                    <p className="text-[11px] text-emerald-100">
                      {activeStudent.is_overdue
                        ? `Nợ (${activeStudent.unpaid_months_count} tháng)`
                        : `Học phí ${formatMonthDisplay(activeStudent.current_month, monthFormat)}`}
                    </p>
                    <p
                      className={`text-lg font-black ${activeStudent.is_overdue ? "text-amber-200" : "text-white"}`}
                    >
                      {activeStudent.is_paid
                        ? "Đã đóng"
                        : activeStudent.is_overdue && activeStudent.total_tuition_due
                          ? formatVND(activeStudent.total_tuition_due)
                          : formatVND(activeStudent.current_tuition)}
                    </p>
                    {activeStudent.is_paid ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-200 bg-white/10 px-2 py-0.5 rounded mt-0.5">
                        <CheckCircle2 className="w-3 h-3 text-emerald-300" /> Hoàn tất
                      </span>
                    ) : activeStudent.is_overdue ? (
                      <span className="text-[10px] text-rose-200 font-bold block bg-rose-900/60 px-2 py-0.5 rounded mt-0.5">
                        * Nợ quá hạn
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/20 text-xs">
                  <div className="bg-white/10 rounded-xl p-2.5 backdrop-blur-xs">
                    <p className="text-emerald-100 text-[11px]">Giáo viên phụ trách:</p>
                    <p className="font-bold mt-0.5">{activeStudent.teacher_name}</p>
                  </div>
                  <div className="bg-white/10 rounded-xl p-2.5 backdrop-blur-xs">
                    <p className="text-emerald-100 text-[11px]">⏱️ Quỹ giờ bù:</p>
                    <p
                      className={`font-extrabold mt-0.5 ${
                        (activeStudent.available_minutes ?? 0) < 0
                          ? "text-rose-300"
                          : "text-amber-300"
                      }`}
                    >
                      {(() => {
                        const avail = Number(activeStudent.available_minutes ?? 0);
                        const abs = Math.abs(avail);
                        const h = Math.floor(abs / 60);
                        const m = abs % 60;
                        const label =
                          avail === 0
                            ? "0 giờ"
                            : h > 0
                              ? `${h}h${m > 0 ? String(m).padStart(2, "0") : ""}`
                              : `${m} phút`;
                        return avail < 0 ? `Thiếu ${label}` : label;
                      })()}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Segmented 4-Tab Navigation Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-2xl bg-slate-200/80 dark:bg-slate-800/80 text-xs font-bold">
              <button
                type="button"
                onClick={() => setActiveParentTab("schedule")}
                className={`py-2 px-1 rounded-xl transition flex items-center justify-center gap-1.5 ${
                  activeParentTab === "schedule"
                    ? "bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span className="truncate">Lịch học & Bù</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveParentTab("diary")}
                className={`py-2 px-1 rounded-xl transition flex items-center justify-center gap-1.5 ${
                  activeParentTab === "diary"
                    ? "bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-400 shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                }`}
              >
                <BookOpen className="w-3.5 h-3.5 text-indigo-500" />
                <span className="truncate">Sổ Học Tập</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveParentTab("tuition")}
                className={`py-2 px-1 rounded-xl transition flex items-center justify-center gap-1.5 relative ${
                  activeParentTab === "tuition"
                    ? "bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                }`}
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span className="truncate">
                  {bankInfo.account_number && bankInfo.bank_name ? "Học phí & QR" : "Học phí"}
                </span>
                {activeStudent && !activeStudent.is_paid && (
                  <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse absolute top-1.5 right-1.5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveParentTab("contact")}
                className={`py-2 px-1 rounded-xl transition flex items-center justify-center gap-1.5 ${
                  activeParentTab === "contact"
                    ? "bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                }`}
              >
                <MessageSquareHeart className="w-3.5 h-3.5" />
                <span className="truncate">Góp ý</span>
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
                  const initialMin = mk.absence_minutes ? Math.min(mk.absence_minutes, 120) : 60;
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
                bankInfo={bankInfo}
                onCopyText={(val, msg) => {
                  navigator.clipboard.writeText(val);
                  showToast(msg, "success");
                }}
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
        zaloBotInfo={zaloBotInfo}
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
