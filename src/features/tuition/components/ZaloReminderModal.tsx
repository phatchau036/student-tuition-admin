"use client";

import React, { useEffect, useState } from "react";
import { MonthFormat, Student } from "@/lib/types";
import { formatVND } from "@/lib/tuition";
import { buildTuitionReminderMessage } from "@/lib/tuitionReminderTemplate";
import {
  Bot,
  Check,
  Copy,
  ExternalLink,
  MessageSquare,
  QrCode,
  RefreshCw,
  Send,
  X,
} from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { createLogger } from "@/lib/logger";

const log = createLogger("ui/ZaloReminderModal");

interface ZaloReminderModalProps {
  isOpen: boolean;
  onClose: () => void;
  student: Student | null;
  selectedMonth: string;
  monthFormat?: MonthFormat;
  schoolId?: string;
  schoolName?: string;
  sepayBankName?: string;
  sepayAccountNumber?: string;
  sepayPrefix?: string;
  currentAdminName?: string;
  onSent?: () => void;
}

export const ZaloReminderModal: React.FC<ZaloReminderModalProps> = ({
  isOpen,
  onClose,
  student,
  selectedMonth,
  monthFormat = "vietnamese",
  schoolId,
  schoolName,
  sepayBankName,
  sepayAccountNumber,
  sepayPrefix,
  currentAdminName = "Quản trị viên",
  onSent,
}) => {
  const { showToast } = useToast();
  const [copied, setCopied] = useState(false);
  const [isSendingBot, setIsSendingBot] = useState(false);

  const built = student
    ? buildTuitionReminderMessage({
        student,
        month: selectedMonth,
        monthFormat,
        schoolName,
        sepayBankName,
        sepayAccountNumber,
        sepayPrefix,
      })
    : { amount: 0, vietQrUrl: "", message: "" };

  const [messageText, setMessageText] = useState(built.message);

  useEffect(() => {
    if (!isOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [isOpen, onClose]);

  if (!isOpen || !student) return null;

  const resolvedSchool = schoolId || student.school_id || "school-default";
  const getAuthHeaders = (): Record<string, string> => {
    const token = typeof window !== "undefined" ? localStorage.getItem("admin_token") : null;
    return {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      "x-school-id": resolvedSchool,
    };
  };

  const rawPhone = student.phone ? student.phone.replace(/\D/g, "") : "";
  const zaloChatUrl = `https://zalo.me/${rawPhone}`;

  const logManualReminder = async () => {
    try {
      await fetch("/api/admin/tuition-reminders", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({
          action: "log",
          school_id: resolvedSchool,
          student_id: student.id,
          month: selectedMonth,
          amount: built.amount,
          channel: "zalo_manual",
          reminded_by: currentAdminName,
        }),
      });
    } catch (err) {
      log.debug("Không thể ghi log nhắc học phí thủ công", { error: err });
    }
  };

  const handleCopy = async (shouldLog = false) => {
    try {
      await navigator.clipboard.writeText(messageText);
    } catch {
      const textArea = document.createElement("textarea");
      textArea.value = messageText;
      textArea.style.position = "fixed";
      textArea.style.opacity = "0";
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      try {
        document.execCommand("copy");
      } catch {
        /* Trình duyệt chặn hoàn toàn thao tác clipboard */
      }
      document.body.removeChild(textArea);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
    if (shouldLog) {
      await logManualReminder();
      onSent?.();
    }
    showToast(
      shouldLog
        ? "Đã copy nội dung, mở Zalo & ghi nhận đã nhắc hôm nay!"
        : "Đã sao chép nội dung nhắc học phí!",
      "success"
    );
  };

  const handleSendViaZaloBot = async () => {
    if (!student.zalo_chat_id) {
      showToast("Học sinh chưa liên kết Zalo Chat ID!", "error");
      return;
    }
    try {
      setIsSendingBot(true);
      const res = await fetch("/api/admin/tuition-reminders", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({
          action: "send_bot",
          school_id: resolvedSchool,
          student_id: student.id,
          month: selectedMonth,
          amount: built.amount,
          text: messageText,
          reminded_by: currentAdminName,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(data.message || "Đã gửi tin nhắn qua Zalo Bot và ghi nhận nhật ký!", "success");
        onSent?.();
        onClose();
      } else {
        showToast(data.message || "Gửi tin nhắn qua Bot thất bại!", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ Zalo Bot!", "error");
    } finally {
      setIsSendingBot(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl flex flex-col max-h-[90vh] overflow-hidden ui-scale-in"
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <MessageSquare className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                Nhắc học phí qua Zalo
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Đồng bộ VietQR & ghi nhận vào Hàng đợi nhắc học phí
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 flex items-center justify-between gap-3 text-xs">
            <div className="min-w-0">
              <div className="font-bold text-sm text-slate-900 dark:text-white truncate">
                {student.name}
              </div>
              <div className="font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                {student.phone || "Chưa có SĐT"}
              </div>
              {student.zalo_chat_id && (
                <div className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 mt-0.5">
                  Đã liên kết Zalo Bot ({student.zalo_chat_id})
                </div>
              )}
            </div>
            <div className="text-right shrink-0">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Tổng cần thu</div>
              <div className="font-bold text-base text-rose-600 dark:text-rose-400">
                {formatVND(built.amount)}
              </div>
              {built.vietQrUrl && (
                <span className="inline-flex items-center gap-1 text-[11px] text-indigo-600 dark:text-indigo-400 font-semibold">
                  <QrCode className="w-3 h-3" /> Có kèm VietQR
                </span>
              )}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Nội dung tin nhắn (có thể chỉnh sửa trước khi gửi)
              </label>
              <div className="flex items-center gap-3 shrink-0">
                {messageText !== built.message && (
                  <button
                    type="button"
                    onClick={() => setMessageText(built.message)}
                    className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Khôi phục mẫu gốc</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleCopy(false)}
                  className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? "Đã copy" : "Copy"}</span>
                </button>
              </div>
            </div>
            <textarea
              rows={7}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              className="w-full p-3 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none resize-y leading-relaxed focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {student.zalo_chat_id && (
            <div className="p-3 bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-xl flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <Bot className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="text-slate-700 dark:text-slate-300 font-medium">
                  Gửi trực tiếp qua Zalo Bot &amp; tự ghi nhận đã nhắc hôm nay
                </span>
              </div>
              <button
                type="button"
                disabled={isSendingBot}
                onClick={handleSendViaZaloBot}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shrink-0 transition disabled:opacity-50 cursor-pointer"
              >
                {isSendingBot ? "Đang gửi..." : "Gửi Bot"}
              </button>
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-900">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            Đóng
          </button>

          <div className="flex items-center gap-2">
            {rawPhone && (
              <a
                href={zaloChatUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => handleCopy(true)}
                className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl flex items-center gap-1.5 transition"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Mở Zalo &amp; Ghi log</span>
                <ExternalLink className="w-3 h-3 opacity-80" />
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
