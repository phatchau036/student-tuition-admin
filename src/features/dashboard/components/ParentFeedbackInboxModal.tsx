"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Inbox, RefreshCw, Star, X } from "lucide-react";
import type { ParentFeedback } from "@/lib/types";
import { useToast } from "@/components/ui/Toast";

interface ParentFeedbackInboxModalProps {
  isOpen: boolean;
  onClose: () => void;
  schoolId: string;
  onUnreadCountChange?: (count: number) => void;
}

const FEEDBACK_CATEGORY_LABELS: Record<string, string> = {
  teaching: "Giảng dạy",
  facility: "Cơ sở vật chất",
  tuition: "Học phí",
  schedule: "Lịch học",
  other: "Góp ý khác",
};

export const ParentFeedbackInboxModal: React.FC<ParentFeedbackInboxModalProps> = ({
  isOpen,
  onClose,
  schoolId,
  onUnreadCountChange,
}) => {
  const { showToast } = useToast();
  const [feedbacks, setFeedbacks] = useState<ParentFeedback[]>([]);
  const [isLoading, setIsLoading] = useState(isOpen);
  const [filter, setFilter] = useState<"all" | "pending" | "resolved">("all");
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const fetchFeedbacks = useCallback(async () => {
    try {
      setIsLoading(true);
      const token = typeof window !== "undefined" ? localStorage.getItem("admin_token") : null;
      const res = await fetch(`/api/feedbacks/parent?school_id=${schoolId}`, {
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(schoolId ? { "x-school-id": schoolId } : {}),
        },
      });
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        const list = json.data as ParentFeedback[];
        setFeedbacks(list);
        onUnreadCountChange?.(list.filter((f) => f.status === "pending").length);
      } else {
        showToast(json.message || "Không có quyền xem hộp thư phụ huynh!", "error");
      }
    } catch {
      showToast("Không thể tải hộp thư phụ huynh!", "error");
    } finally {
      setIsLoading(false);
    }
  }, [schoolId, onUnreadCountChange, showToast]);

  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => {
      void fetchFeedbacks();
    }, 0);
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onEsc);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", onEsc);
    };
  }, [isOpen, fetchFeedbacks, onClose]);

  if (!isOpen) return null;

  const handleUpdateStatus = async (id: string, status: "reviewed" | "resolved") => {
    try {
      setUpdatingId(id);
      const token = typeof window !== "undefined" ? localStorage.getItem("admin_token") : null;
      const res = await fetch("/api/feedbacks/parent", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(schoolId ? { "x-school-id": schoolId } : {}),
        },
        body: JSON.stringify({ id, status }),
      });
      const json = await res.json();
      if (json.success) {
        showToast(json.message || "Đã cập nhật trạng thái góp ý", "success");
        await fetchFeedbacks();
      } else {
        showToast(json.message || "Cập nhật thất bại", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ!", "error");
    } finally {
      setUpdatingId(null);
    }
  };

  const visibleList = feedbacks.filter((fb) => {
    if (filter === "pending") return fb.status !== "resolved";
    if (filter === "resolved") return fb.status === "resolved";
    return true;
  });

  const pendingCount = feedbacks.filter((f) => f.status !== "resolved").length;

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
        className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col max-h-[88vh] overflow-hidden ui-scale-in"
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Inbox className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Hộp thư Góp ý từ Phụ huynh
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Theo dõi đánh giá, phản hồi và xác nhận đã xử lý
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={fetchFeedbacks}
              disabled={isLoading}
              title="Làm mới"
              className="p-2 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="px-5 py-2.5 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2 bg-slate-50/70 dark:bg-slate-950/30">
          {[
            { id: "all" as const, label: `Tất cả (${feedbacks.length})` },
            { id: "pending" as const, label: `Cần xử lý (${pendingCount})` },
            { id: "resolved" as const, label: `Đã xong (${feedbacks.length - pendingCount})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                filter === tab.id
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-3">
          {isLoading ? (
            <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
              Đang tải danh sách góp ý...
            </div>
          ) : visibleList.length === 0 ? (
            <div className="p-10 text-center rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 space-y-2">
              <Inbox className="w-7 h-7 mx-auto text-slate-400" />
              <p>Chưa có phản hồi nào trong mục này.</p>
            </div>
          ) : (
            visibleList.map((fb) => (
              <div
                key={fb.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/40 space-y-2"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-sm text-slate-900 dark:text-white">
                      {fb.student_name
                        ? `Học sinh: ${fb.student_name}${fb.parent_name ? ` (PH: ${fb.parent_name})` : ""}`
                        : fb.parent_name || "Phụ huynh"}
                    </span>
                    {fb.category && (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                        {FEEDBACK_CATEGORY_LABELS[fb.category] || fb.category}
                      </span>
                    )}
                    {fb.parent_phone && (
                      <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                        {fb.parent_phone}
                      </span>
                    )}
                    <div className="flex items-center text-amber-400">
                      {Array.from({ length: fb.rating || 5 }).map((_, i) => (
                        <Star key={i} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      ))}
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                      fb.status === "resolved"
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800"
                        : fb.status === "reviewed"
                          ? "bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800"
                          : "bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800"
                    }`}
                  >
                    {fb.status === "resolved"
                      ? "Đã xử lý"
                      : fb.status === "reviewed"
                        ? "Đã xem"
                        : "Mới gửi"}
                  </span>
                </div>

                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                  {fb.content}
                </p>

                {fb.response_note && (
                  <div className="p-2.5 rounded-lg bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-800/60 text-xs text-indigo-900 dark:text-indigo-200">
                    <span className="font-semibold">Ghi chú phản hồi: </span>
                    <span>{fb.response_note}</span>
                  </div>
                )}

                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-1">
                  <span>{fb.created_at}</span>
                  <div className="flex items-center gap-2">
                    {fb.status === "pending" && (
                      <button
                        type="button"
                        disabled={updatingId === fb.id}
                        onClick={() => handleUpdateStatus(fb.id, "reviewed")}
                        className="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 transition cursor-pointer disabled:opacity-50"
                      >
                        Đánh dấu đã xem
                      </button>
                    )}
                    {fb.status !== "resolved" && (
                      <button
                        type="button"
                        disabled={updatingId === fb.id}
                        onClick={() => handleUpdateStatus(fb.id, "resolved")}
                        className="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition cursor-pointer disabled:opacity-50"
                      >
                        Đã xử lý xong
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
