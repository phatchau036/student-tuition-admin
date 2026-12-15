"use client";

import React, { useState, useEffect, useMemo } from "react";
import { Student, MonthFormat } from "@/lib/types";
import { formatVND, formatMonthDisplay } from "@/lib/tuition";
import { buildTuitionReminderMessage } from "@/lib/tuitionReminderTemplate";
import {
  X,
  MessageSquare,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Search,
  RefreshCw,
  Phone,
  Bot,
  Eye,
  Receipt,
} from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { MonthPicker } from "@/components/ui/MonthPicker";
import { ZaloReminderModal } from "@/features/tuition/components/ZaloReminderModal";
import { createLogger } from "@/lib/logger";

const log = createLogger("ui/TuitionReminderQueueModal");

interface TuitionReminderQueueModalProps {
  isOpen: boolean;
  onClose: () => void;
  inlineMode?: boolean;
  students: Student[];
  initialMonth: string;
  monthFormat?: MonthFormat;
  schoolId?: string;
  schoolName?: string;
  sepayBankName?: string;
  sepayAccountNumber?: string;
  sepayPrefix?: string;
  currentAdminName?: string;
  canRemind?: boolean;
  refreshVersion?: number;
  onOpenQuickAudit?: (student: Student) => void;
}

interface StudentReminderData {
  student_id: string;
  last_reminded_at: string;
  remind_count: number;
  is_reminded_today: boolean;
  last_channel: "zalo_bot" | "zalo_manual";
  last_reminded_by?: string;
}

export const TuitionReminderQueueModal: React.FC<TuitionReminderQueueModalProps> = ({
  isOpen,
  onClose,
  inlineMode = false,
  students,
  initialMonth,
  monthFormat = "vietnamese",
  schoolId = "school-default",
  schoolName = "Trung Tâm Đào Tạo",
  sepayBankName = "",
  sepayAccountNumber = "",
  sepayPrefix = "HP",
  currentAdminName = "Lễ tân",
  canRemind = true,
  refreshVersion = 0,
  onOpenQuickAudit,
}) => {
  const { showToast } = useToast();

  const getAuthHeaders = (): Record<string, string> => {
    const token = typeof window !== "undefined" ? localStorage.getItem("admin_token") : null;
    return {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(schoolId ? { "x-school-id": schoolId } : {}),
    };
  };

  const [selectedMonth, setSelectedMonth] = useState<string>(initialMonth);
  const [remindersMap, setRemindersMap] = useState<Record<string, StudentReminderData>>({});
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [activeFilter, setActiveFilter] = useState<
    "all" | "pending_today" | "reminded_today" | "overdue"
  >("all");

  // Modal xem trước & chỉnh sửa tin nhắn nhắc học phí dùng chung
  const [previewStudent, setPreviewStudent] = useState<Student | null>(null);
  const [isSendingBotSingle, setIsSendingBotSingle] = useState<string | null>(null);
  const [isSendingBotBatch, setIsSendingBotBatch] = useState<boolean>(false);
  const [confirmBatchSend, setConfirmBatchSend] = useState<boolean>(false);

  // Sync initial month
  useEffect(() => {
    if (initialMonth) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Khởi tạo/tải dữ liệu một lần khi mount; modal remount bằng `key` mỗi lần mở nên không đồng bộ theo prop.
      setSelectedMonth(initialMonth);
    }
  }, [initialMonth]);

  // Fetch reminder status from backend
  const fetchReminders = async (monthToFetch: string) => {
    try {
      setIsLoading(true);
      const res = await fetch(
        `/api/admin/tuition-reminders?month=${monthToFetch}&school_id=${schoolId}`,
        {
          headers: getAuthHeaders(),
        }
      );
      const json = await res.json();
      if (json.success && json.reminders_map) {
        setRemindersMap(json.reminders_map);
      }
    } catch (err: unknown) {
      log.error("Fetch reminders error:", { error: err });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen || inlineMode) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Khởi tạo/tải dữ liệu một lần khi mount; modal remount bằng `key` mỗi lần mở nên không đồng bộ theo prop.
      fetchReminders(selectedMonth);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Loader là hàm khai báo trong component, chỉ gọi khi mở modal/mount hoặc khi Dashboard làm mới dữ liệu.
  }, [isOpen, inlineMode, selectedMonth, refreshVersion]);

  // Lọc danh sách học sinh ĐANG HỌC cần đóng học phí > 0 (chưa đóng hoặc còn nợ cũ)
  const unpaidStudents = useMemo(() => {
    return students.filter((s) => {
      const isStudying = (s.status || "studying") === "studying";
      if (!isStudying) return false;
      const isUnpaid = s.payment_status === "unpaid" && (s.current_tuition ?? 0) > 0;
      const hasDebt = Boolean(s.previous_debt_amount && s.previous_debt_amount > 0);
      return isUnpaid || hasDebt;
    });
  }, [students]);

  // Thống kê nhanh
  const stats = useMemo(() => {
    let remindedToday = 0;
    let overdueCount = 0;
    let totalDebt = 0;
    let botAvailableCount = 0;

    for (const st of unpaidStudents) {
      const due =
        st.is_overdue && st.total_tuition_due ? st.total_tuition_due : st.current_tuition || 0;
      totalDebt += due;

      if (st.is_overdue) {
        overdueCount++;
      }
      if (st.zalo_chat_id) {
        botAvailableCount++;
      }
      if (remindersMap[st.id]?.is_reminded_today) {
        remindedToday++;
      }
    }

    return {
      totalUnpaid: unpaidStudents.length,
      remindedToday,
      pendingToday: unpaidStudents.length - remindedToday,
      overdueCount,
      totalDebt,
      botAvailableCount,
    };
  }, [unpaidStudents, remindersMap]);

  // Lọc theo tìm kiếm và tab
  const filteredStudents = useMemo(() => {
    return unpaidStudents.filter((st) => {
      const q = searchQuery.trim().toLowerCase();
      if (q) {
        const matchName = st.name.toLowerCase().includes(q);
        const matchPhone = (st.phone || "").includes(q);
        const matchCode = (st.student_code || "").toLowerCase().includes(q);
        const matchClass = (st.class_name || "").toLowerCase().includes(q);
        if (!matchName && !matchPhone && !matchCode && !matchClass) {
          return false;
        }
      }

      const reminder = remindersMap[st.id];
      const isRemindedToday = !!reminder?.is_reminded_today;

      if (activeFilter === "pending_today" && isRemindedToday) return false;
      if (activeFilter === "reminded_today" && !isRemindedToday) return false;
      if (activeFilter === "overdue" && !st.is_overdue) return false;

      return true;
    });
  }, [unpaidStudents, searchQuery, activeFilter, remindersMap]);

  const filteredBotCount = useMemo(
    () => filteredStudents.filter((st) => Boolean(st.zalo_chat_id)).length,
    [filteredStudents]
  );

  // Sử dụng mẫu tin nhắn & VietQR dùng chung (SSOT)
  const generateMessage = (student: Student) =>
    buildTuitionReminderMessage({
      student,
      month: selectedMonth,
      monthFormat,
      schoolName,
      sepayBankName,
      sepayAccountNumber,
      sepayPrefix,
    }).message;

  // Xử lý gửi Zalo thủ công (Nút bấm chính 2 giây)
  const handleSendZaloManual = async (student: Student, overrideText?: string) => {
    const message = overrideText || generateMessage(student);
    const amount =
      student.is_overdue && student.total_tuition_due
        ? student.total_tuition_due
        : student.current_tuition || 0;
    const rawPhone = student.phone ? student.phone.replace(/\D/g, "") : "";

    // 1. Sao chép nội dung vào clipboard
    try {
      await navigator.clipboard.writeText(message);
    } catch {
      // Fallback nếu browser chặn
      const textArea = document.createElement("textarea");
      textArea.value = message;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand("copy");
      document.body.removeChild(textArea);
    }

    // 2. Mở Zalo chat
    if (rawPhone) {
      window.open(`https://zalo.me/${rawPhone}`, "_blank");
    }

    // 3. Optimistic update trạng thái
    setRemindersMap((prev) => ({
      ...prev,
      [student.id]: {
        student_id: student.id,
        last_reminded_at: new Date().toISOString(),
        remind_count: (prev[student.id]?.remind_count || 0) + 1,
        is_reminded_today: true,
        last_channel: "zalo_manual",
        last_reminded_by: currentAdminName,
      },
    }));

    // 4. Lưu vết vào backend
    try {
      await fetch("/api/admin/tuition-reminders", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({
          action: "log",
          school_id: schoolId,
          student_id: student.id,
          month: selectedMonth,
          amount,
          channel: "zalo_manual",
          reminded_by: currentAdminName,
        }),
      });
    } catch (err) {
      log.error("Log reminder error:", { error: err });
    }

    showToast(`Đã sao chép tin nhắn & mở Zalo phụ huynh ${student.name}!`, "success");
    if (previewStudent?.id === student.id) {
      setPreviewStudent(null);
    }
  };

  // Xử lý gửi Zalo Bot cho 1 học sinh
  const handleSendZaloBotSingle = async (student: Student, overrideText?: string) => {
    if (!student.zalo_chat_id) {
      showToast("Học sinh này chưa có Zalo Chat ID!", "error");
      return;
    }

    const message = overrideText || generateMessage(student);
    const amount =
      student.is_overdue && student.total_tuition_due
        ? student.total_tuition_due
        : student.current_tuition || 0;

    try {
      setIsSendingBotSingle(student.id);
      const res = await fetch("/api/admin/tuition-reminders", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({
          action: "send_bot",
          school_id: schoolId,
          student_id: student.id,
          month: selectedMonth,
          amount,
          text: message,
          reminded_by: currentAdminName,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setRemindersMap((prev) => ({
          ...prev,
          [student.id]: {
            student_id: student.id,
            last_reminded_at: new Date().toISOString(),
            remind_count: (prev[student.id]?.remind_count || 0) + 1,
            is_reminded_today: true,
            last_channel: "zalo_bot",
            last_reminded_by: currentAdminName,
          },
        }));
        showToast(`Đã gửi tin nhắn qua Zalo Bot cho ${student.name}!`, "success");
        if (previewStudent?.id === student.id) {
          setPreviewStudent(null);
        }
      } else {
        showToast(data.message || "Gửi Bot thất bại!", "error");
      }
    } catch {
      showToast("Lỗi kết nối khi gửi Bot!", "error");
    } finally {
      setIsSendingBotSingle(null);
    }
  };

  // Xử lý gửi Bot hàng loạt cho tất cả các em có Chat ID trong danh sách đang xem
  const handleSendBotBatch = async () => {
    const candidates = filteredStudents.filter((st) => st.zalo_chat_id);
    if (candidates.length === 0) {
      showToast("Không có học sinh nào trong danh sách hiện tại có Zalo Chat ID!", "info");
      setConfirmBatchSend(false);
      return;
    }
    setConfirmBatchSend(false);

    try {
      setIsSendingBotBatch(true);
      const items = candidates.map((st) => {
        const amount =
          st.is_overdue && st.total_tuition_due ? st.total_tuition_due : st.current_tuition || 0;
        return {
          student_id: st.id,
          chat_id: st.zalo_chat_id,
          amount,
          text: generateMessage(st),
        };
      });

      const res = await fetch("/api/admin/tuition-reminders", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({
          action: "send_bot_batch",
          school_id: schoolId,
          month: selectedMonth,
          reminded_by: currentAdminName,
          items,
        }),
      });

      const data = await res.json();
      if (data.success) {
        const sentCount = Number(data.sent_count ?? 0);
        const failedCount = Number(data.failed_count ?? 0);
        const toastType =
          sentCount === 0 && failedCount > 0 ? "error" : failedCount > 0 ? "info" : "success";
        showToast(data.message || "Đã hoàn tất gửi tin nhắn qua Zalo Bot!", toastType);
        fetchReminders(selectedMonth);
      } else {
        showToast(data.message || "Gửi Bot hàng loạt thất bại!", "error");
      }
    } catch {
      showToast("Lỗi kết nối khi gửi Bot hàng loạt!", "error");
    } finally {
      setIsSendingBotBatch(false);
    }
  };

  // Format thời gian nhắc theo giờ Việt Nam (hỗ trợ cả chuỗi UTC SQLite lẫn ISO Z)
  const formatTimeAgo = (isoStr: string) => {
    try {
      const normalized = /^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}/.test(isoStr.trim())
        ? `${isoStr.trim().replace(" ", "T")}Z`
        : isoStr;
      const d = new Date(normalized);
      if (Number.isNaN(d.getTime())) return isoStr;
      const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Ho_Chi_Minh",
        hour: "2-digit",
        minute: "2-digit",
        day: "2-digit",
        month: "2-digit",
        hour12: false,
      }).formatToParts(d);
      const getPart = (t: string) => parts.find((p) => p.type === t)?.value || "00";
      return `${getPart("hour")}:${getPart("minute")} (${getPart("day")}/${getPart("month")})`;
    } catch {
      return isoStr;
    }
  };

  if (!isOpen && !inlineMode) return null;

  return (
    <div
      className={
        inlineMode
          ? "w-full font-sans"
          : "fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/60 backdrop-blur-xs"
      }
    >
      <div
        className={
          inlineMode
            ? "bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl w-full flex flex-col overflow-hidden ui-fade-in"
            : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden ui-scale-in"
        }
      >
        {/* HEADER */}
        {!inlineMode ? (
          <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                <MessageSquare className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                    Hàng Đợi Thu Phí &amp; Nhắc Zalo
                  </h2>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                    {unpaidStudents.length} em cần thu
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Tập trung học sinh chưa đóng &amp; nợ cũ, gửi nhắc Zalo kèm VietQR và ghi nhận thu
                  tiền ngay
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto">
              <div className="w-44">
                <MonthPicker
                  value={selectedMonth}
                  onChange={(m) => setSelectedMonth(m)}
                  monthFormat={monthFormat}
                />
              </div>

              <button
                type="button"
                onClick={() => fetchReminders(selectedMonth)}
                disabled={isLoading}
                className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 transition cursor-pointer"
                title="Làm mới trạng thái nhắc"
              >
                <RefreshCw
                  className={`w-4 h-4 ${isLoading ? "animate-spin text-indigo-600" : ""}`}
                />
              </button>

              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        ) : (
          <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/30 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                Kỳ {formatMonthDisplay(selectedMonth, monthFormat)}
              </span>
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {unpaidStudents.length} học sinh cần thu
              </span>
              {!canRemind && (
                <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                  (Chỉ xem nhật ký — cần quyền nhắc nợ để gửi)
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => fetchReminders(selectedMonth)}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition cursor-pointer"
              title="Làm mới trạng thái nhắc"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isLoading ? "animate-spin text-indigo-600" : ""}`}
              />
              <span>Làm mới</span>
            </button>
          </div>
        )}

        {/* 4 STAT CARDS */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 sm:p-4 bg-slate-100/50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800">
          <div className="bg-white dark:bg-slate-800/80 p-3 rounded-2xl border border-slate-200/70 dark:border-slate-700/60 shadow-2xs">
            <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider block">
              Tổng Học Sinh Cần Thu
            </span>
            <div className="flex items-baseline gap-1.5 mt-0.5">
              <span className="text-xl font-black text-slate-900 dark:text-white">
                {stats.totalUnpaid}
              </span>
              <span className="text-xs text-slate-500">học sinh</span>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-800/80 p-3 rounded-2xl border border-amber-200/70 dark:border-amber-900/40 shadow-2xs">
            <span className="text-[10px] font-black uppercase text-amber-600 dark:text-amber-400 tracking-wider block">
              Chưa Nhắc Hôm Nay
            </span>
            <div className="flex items-baseline gap-1.5 mt-0.5">
              <span className="text-xl font-black text-amber-600 dark:text-amber-400">
                {stats.pendingToday}
              </span>
              <span className="text-xs text-amber-600/70 font-semibold">em cần gửi</span>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-800/80 p-3 rounded-2xl border border-emerald-200/70 dark:border-emerald-900/40 shadow-2xs">
            <span className="text-[10px] font-black uppercase text-emerald-600 dark:text-emerald-400 tracking-wider block">
              Đã Nhắc Hôm Nay
            </span>
            <div className="flex items-baseline gap-1.5 mt-0.5">
              <span className="text-xl font-black text-emerald-600 dark:text-emerald-400">
                {stats.remindedToday}
              </span>
              <span className="text-xs text-emerald-600/70 font-semibold">em đã nhận</span>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-800/80 p-3 rounded-2xl border border-rose-200/70 dark:border-rose-900/40 shadow-2xs">
            <span className="text-[10px] font-black uppercase text-rose-600 dark:text-rose-400 tracking-wider block">
              Tổng Tiền Cần Thu
            </span>
            <div className="mt-0.5">
              <span className="text-base sm:text-lg font-black text-rose-600 dark:text-rose-400">
                {formatVND(stats.totalDebt)}
              </span>
            </div>
          </div>
        </div>

        {/* TOOLBAR & FILTER TABS */}
        <div className="p-3 sm:px-4 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row items-center justify-between gap-3">
          {/* Filter Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto scrollbar-none pb-1 md:pb-0">
            <button
              onClick={() => setActiveFilter("all")}
              className={`px-3 py-1.5 text-xs font-bold rounded-xl transition shrink-0 ${
                activeFilter === "all"
                  ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs"
                  : "bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
              }`}
            >
              Tất cả ({stats.totalUnpaid})
            </button>

            <button
              onClick={() => setActiveFilter("pending_today")}
              className={`px-3 py-1.5 text-xs font-bold rounded-xl transition shrink-0 flex items-center gap-1.5 ${
                activeFilter === "pending_today"
                  ? "bg-amber-600 text-white shadow-xs"
                  : "bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200/60 dark:border-amber-900/60"
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Chưa nhắc hôm nay ({stats.pendingToday})</span>
            </button>

            <button
              onClick={() => setActiveFilter("reminded_today")}
              className={`px-3 py-1.5 text-xs font-bold rounded-xl transition shrink-0 flex items-center gap-1.5 ${
                activeFilter === "reminded_today"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-900/60"
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Đã nhắc hôm nay ({stats.remindedToday})</span>
            </button>

            <button
              onClick={() => setActiveFilter("overdue")}
              className={`px-3 py-1.5 text-xs font-bold rounded-xl transition shrink-0 flex items-center gap-1.5 ${
                activeFilter === "overdue"
                  ? "bg-rose-600 text-white shadow-xs"
                  : "bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-200/60 dark:border-rose-900/60"
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Nợ dồn &gt; 1 tháng ({stats.overdueCount})</span>
            </button>
          </div>

          {/* Right Actions: Search & Batch Bot Button */}
          <div className="flex items-center gap-2 w-full md:w-auto">
            <div className="relative flex-1 md:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Tìm tên, SĐT, mã bé..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {canRemind &&
              filteredBotCount > 0 &&
              (confirmBatchSend ? (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleSendBotBatch}
                    disabled={isSendingBotBatch}
                    className="px-2.5 py-1.5 text-xs font-bold rounded-xl bg-blue-600 hover:bg-blue-700 text-white transition disabled:opacity-50"
                  >
                    {isSendingBotBatch ? "Đang gửi..." : `Xác nhận (${filteredBotCount} em)`}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmBatchSend(false)}
                    disabled={isSendingBotBatch}
                    className="px-2.5 py-1.5 text-xs font-bold rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition"
                  >
                    Hủy
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmBatchSend(true)}
                  disabled={isSendingBotBatch}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/40 dark:hover:bg-blue-950/70 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900 shrink-0 transition disabled:opacity-50"
                  title="Gửi tin nhắn qua Zalo Bot cho các em có Chat ID trong danh sách đang lọc"
                >
                  <Bot className="w-3.5 h-3.5 text-blue-600" />
                  <span>
                    {isSendingBotBatch ? "Đang gửi..." : `Gửi Bot (${filteredBotCount} em)`}
                  </span>
                </button>
              ))}
          </div>
        </div>

        {/* STUDENT LIST TABLE */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2">
          {filteredStudents.length === 0 ? (
            <div className="text-center py-12">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mx-auto mb-3">
                <CheckCircle2 className="w-6 h-6 text-emerald-500" />
              </div>
              <h4 className="text-sm font-bold text-slate-700 dark:text-slate-300">
                {activeFilter === "pending_today"
                  ? "Tuyệt vời! Tất cả học sinh cần thu đều đã được nhắc trong ngày hôm nay."
                  : "Không tìm thấy học sinh nào phù hợp với bộ lọc."}
              </h4>
              <p className="text-xs text-slate-500 mt-1">
                {activeFilter !== "all"
                  ? "Thử chuyển sang tab 'Tất cả' hoặc tìm từ khóa khác."
                  : "Toàn bộ học sinh đã hoàn tất học phí kỳ này."}
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {filteredStudents.map((st, idx) => {
                const reminder = remindersMap[st.id];
                const isRemindedToday = !!reminder?.is_reminded_today;
                const dueAmount =
                  st.is_overdue && st.total_tuition_due
                    ? st.total_tuition_due
                    : st.current_tuition || 0;
                const isOverdue = !!st.is_overdue;

                return (
                  <div
                    key={st.id}
                    className={`p-3 sm:p-4 rounded-2xl border transition flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                      isRemindedToday
                        ? "bg-slate-50/60 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 opacity-85 hover:opacity-100"
                        : "bg-white dark:bg-slate-800/90 border-amber-200/80 dark:border-amber-900/50 shadow-2xs hover:border-blue-400"
                    }`}
                  >
                    {/* Left: Info */}
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="text-xs font-black text-slate-400 w-6 pt-1 text-center shrink-0">
                        #{idx + 1}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-sm text-slate-900 dark:text-white">
                            {st.name}
                          </span>
                          {st.student_code && (
                            <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                              {st.student_code}
                            </span>
                          )}
                          {st.class_name && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800">
                              {st.class_name}
                            </span>
                          )}
                          {st.zalo_chat_id && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 flex items-center gap-1">
                              <Bot className="w-3 h-3" />
                              <span>Có Bot Chat ID</span>
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-3 mt-1 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
                          <span className="flex items-center gap-1 font-semibold">
                            <Phone className="w-3.5 h-3.5 text-slate-400" />
                            <span>{st.phone || "Chưa có SĐT"}</span>
                          </span>
                          {st.tuition_package_name && (
                            <span className="text-slate-400">• {st.tuition_package_name}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Middle: Amount & Status Badge */}
                    <div className="flex items-center justify-between md:justify-end gap-4 shrink-0 pl-9 md:pl-0">
                      <div className="text-left md:text-right">
                        <div className="text-sm font-black text-slate-900 dark:text-white">
                          {formatVND(dueAmount)}
                        </div>
                        {isOverdue && st.previous_debt_amount ? (
                          <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3 shrink-0" />
                            <span>
                              Nợ cũ{" "}
                              {st.payment_status === "paid"
                                ? st.unpaid_months_count || 1
                                : Math.max(1, (st.unpaid_months_count || 1) - 1)}{" "}
                              tháng ({formatVND(st.previous_debt_amount)})
                            </span>
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-400 font-semibold">
                            Kỳ {formatMonthDisplay(selectedMonth, monthFormat)}
                          </span>
                        )}
                      </div>

                      {/* Reminder status badge */}
                      <div className="w-36 text-right shrink-0">
                        {isRemindedToday ? (
                          <div className="inline-flex flex-col items-end">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              <span>Đã nhắc hôm nay</span>
                            </span>
                            <span className="text-[10px] text-slate-400 mt-0.5">
                              {formatTimeAgo(reminder.last_reminded_at)} ({reminder.remind_count}{" "}
                              lần)
                            </span>
                          </div>
                        ) : (
                          <div className="inline-flex flex-col items-end">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                              <Clock className="w-3 h-3 text-amber-600" />
                              <span>Chưa nhắc hôm nay</span>
                            </span>
                            {reminder && reminder.remind_count > 0 && (
                              <span className="text-[10px] text-slate-400 mt-0.5">
                                Đã nhắc {reminder.remind_count} lần trước đó
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Action buttons */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        {onOpenQuickAudit && (
                          <button
                            type="button"
                            onClick={() => onOpenQuickAudit(st)}
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 transition cursor-pointer"
                            title="Mở bảng đối soát thu học phí cho học sinh này"
                          >
                            <Receipt className="w-3.5 h-3.5" />
                            <span>Thu tiền</span>
                          </button>
                        )}
                        {/* Nút Gửi Zalo (Sao chép + Mở chat Zalo trong 2 giây) */}
                        {canRemind && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleSendZaloManual(st)}
                              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition shadow-xs cursor-pointer ${
                                isRemindedToday
                                  ? "bg-slate-100 hover:bg-blue-600 hover:text-white text-slate-700 dark:bg-slate-700 dark:text-slate-200"
                                  : "bg-blue-600 hover:bg-blue-700 text-white shadow-blue-600/20"
                              }`}
                              title="Sao chép tin nhắn chuẩn kèm VietQR và mở cửa sổ chat Zalo với phụ huynh"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                              <span>Gửi Zalo</span>
                            </button>

                            {/* Nút gửi Bot trực tiếp (nếu có Chat ID) */}
                            {st.zalo_chat_id && (
                              <button
                                type="button"
                                disabled={isSendingBotSingle === st.id}
                                onClick={() => handleSendZaloBotSingle(st)}
                                className="p-1.5 rounded-xl bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900 border border-blue-200 dark:border-blue-800 transition cursor-pointer"
                                title="Bắn tin nhắn tự động qua Zalo Bot"
                              >
                                <Bot
                                  className={`w-4 h-4 ${isSendingBotSingle === st.id ? "animate-spin" : ""}`}
                                />
                              </button>
                            )}

                            {/* Nút xem trước / sửa nội dung tin nhắn */}
                            <button
                              type="button"
                              onClick={() => setPreviewStudent(st)}
                              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
                              title="Xem trước & sửa lời nhắn"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* FOOTER */}
        {!inlineMode && (
          <div className="p-3 sm:px-5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/40 flex items-center justify-between text-xs text-slate-500">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span>
                Bấm <strong>&quot;Gửi Zalo&quot;</strong> để copy mẫu kèm VietQR và mở chat Zalo tới
                phụ huynh.
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              Đóng cửa sổ
            </button>
          </div>
        )}
      </div>

      <ZaloReminderModal
        key={
          previewStudent ? `queue-zalo-${previewStudent.id}-${selectedMonth}` : "queue-zalo-closed"
        }
        isOpen={Boolean(previewStudent)}
        onClose={() => setPreviewStudent(null)}
        student={previewStudent}
        selectedMonth={selectedMonth}
        monthFormat={monthFormat}
        schoolId={schoolId}
        schoolName={schoolName}
        sepayBankName={sepayBankName}
        sepayAccountNumber={sepayAccountNumber}
        sepayPrefix={sepayPrefix}
        currentAdminName={currentAdminName}
        onSent={() => fetchReminders(selectedMonth)}
      />
    </div>
  );
};
