"use client";

import React, { useState, useEffect } from "react";
import { Sparkles, Send, X, Terminal, ImageIcon, Upload, Trash2, Maximize2 } from "lucide-react";
import { SystemFeedback } from "@/lib/types";
import { useToast } from "@/components/ui/Toast";
import { createLogger } from "@/lib/logger";
import { APP_VERSION } from "@/lib/constants";

const log = createLogger("ui/AppInfoModal");

interface AppInfoModalProps {
  isOpen: boolean;
  onClose: () => void;
  schoolId?: string;
  schoolName?: string;
  schoolCode?: string;
}

/** Cửa sổ Hỗ trợ & Báo lỗi kỹ thuật gửi trực tiếp cho đội ngũ phát triển. */
export const AppInfoModal: React.FC<AppInfoModalProps> = ({
  isOpen,
  onClose,
  schoolId = "school-default",
  schoolName = "Trung tâm đào tạo",
  schoolCode = "TT",
}) => {
  const { showToast } = useToast();

  const [fbTitle, setFbTitle] = useState("");
  const [fbCategory, setFbCategory] = useState<
    "feature_request" | "bug_report" | "ui_ux" | "performance" | "other"
  >("bug_report");
  const [fbPriority, setFbPriority] = useState<"low" | "medium" | "high">("medium");
  const [fbContent, setFbContent] = useState("");
  const [fbSenderContact, setFbSenderContact] = useState("");
  const [fbImages, setFbImages] = useState<string[]>([]);
  const [isSubmittingTpTeam, setIsSubmittingTpTeam] = useState(false);
  const [systemFeedbacks, setSystemFeedbacks] = useState<SystemFeedback[]>([]);
  const [isLoadingSystemFb, setIsLoadingSystemFb] = useState(false);
  const [previewImageModal, setPreviewImageModal] = useState<string | null>(null);

  const getAuthHeaders = (): Record<string, string> => {
    const token = typeof window !== "undefined" ? localStorage.getItem("admin_token") : null;
    const headers: Record<string, string> = {};
    if (token) headers["Authorization"] = `Bearer ${token}`;
    if (schoolId) headers["x-school-id"] = schoolId;
    return headers;
  };

  async function loadSystemFeedbacks() {
    try {
      setIsLoadingSystemFb(true);
      const res = await fetch(`/api/feedbacks/system?school_id=${schoolId}`, {
        headers: getAuthHeaders(),
      });
      const json = await res.json();
      if (json.success) {
        setSystemFeedbacks(json.data || []);
      }
    } catch {
      log.error("Lỗi tải góp ý hệ thống");
    } finally {
      setIsLoadingSystemFb(false);
    }
  }

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    const syncFeedbacks = async () => {
      await Promise.resolve();
      if (!active) return;
      await loadSystemFeedbacks();
    };
    syncFeedbacks();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Tải lịch sử góp ý mỗi lần mở cửa sổ hỗ trợ.
  }, [isOpen]);

  const processImageFile = (file: File) => {
    if (!file.type.startsWith("image/")) {
      showToast("Chỉ hỗ trợ file ảnh (PNG, JPG, JPEG, WebP)!", "error");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showToast("Dung lượng ảnh quá lớn (>10MB)!", "error");
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      if (!dataUrl) return;

      const img = new Image();
      img.onload = () => {
        const maxSide = 1200;
        let width = img.width;
        let height = img.height;

        if (width > maxSide || height > maxSide) {
          if (width > height) {
            height = Math.round((height * maxSide) / width);
            width = maxSide;
          } else {
            width = Math.round((width * maxSide) / height);
            height = maxSide;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          setFbImages((prev) => [...prev, canvas.toDataURL("image/jpeg", 0.75)]);
        } else {
          setFbImages((prev) => [...prev, dataUrl]);
        }
        showToast("Đã đính kèm ảnh thành công!", "success");
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handlePasteContent = (e: React.ClipboardEvent<HTMLElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type.includes("image")) {
        const file = item.getAsFile();
        if (file) processImageFile(file);
      }
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    Array.from(files).forEach((file) => processImageFile(file));
    e.target.value = "";
  };

  const handleSubmitToTpTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fbTitle.trim() || !fbContent.trim()) {
      showToast("Vui lòng điền tiêu đề và nội dung!", "error");
      return;
    }

    try {
      setIsSubmittingTpTeam(true);
      const res = await fetch("/api/feedbacks/system", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({
          school_id: schoolId,
          school_name: schoolName,
          school_code: schoolCode,
          sender_name: "",
          sender_contact: fbSenderContact.trim(),
          category: fbCategory,
          priority: fbPriority,
          title: fbTitle.trim(),
          content: fbContent.trim(),
          images: fbImages,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(data.message || "Đã gửi yêu cầu hỗ trợ thành công!", "success");
        setFbTitle("");
        setFbContent("");
        setFbImages([]);
        loadSystemFeedbacks();
      } else {
        showToast(data.message || "Không thể gửi yêu cầu hỗ trợ!", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ!", "error");
    } finally {
      setIsSubmittingTpTeam(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto font-sans"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl w-full max-w-4xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden ui-scale-in">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-950/40 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                  Hỗ Trợ &amp; Báo Lỗi Kỹ Thuật
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-950 dark:text-indigo-300 dark:border-indigo-800">
                  Phiên bản {APP_VERSION}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                Gửi góp ý, báo lỗi kỹ thuật kèm ảnh chụp màn hình tới đội ngũ phát triển TpTeam
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-5">
          <div className="p-3.5 rounded-2xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/40 flex items-start gap-3">
            <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
              <Terminal className="w-4 h-4" />
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Phát hiện lỗi phát sinh hoặc cần cải tiến tính năng cho{" "}
              <strong className="text-slate-900 dark:text-white">{schoolName}</strong>? Hãy mô tả
              chi tiết kèm ảnh chụp màn hình để đội ngũ TpTeam hỗ trợ nhanh nhất.
            </p>
          </div>

          <form
            onSubmit={handleSubmitToTpTeam}
            className="p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-800/40 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                  Phân loại
                </label>
                <select
                  value={fbCategory}
                  onChange={(e) =>
                    setFbCategory(
                      e.target.value as
                        "feature_request" | "bug_report" | "ui_ux" | "performance" | "other"
                    )
                  }
                  className="w-full px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 outline-none"
                >
                  <option value="bug_report">Báo lỗi hệ thống</option>
                  <option value="feature_request">Yêu cầu tính năng mới</option>
                  <option value="ui_ux">Cải tiến giao diện</option>
                  <option value="performance">Tốc độ &amp; Hiệu năng</option>
                  <option value="other">Ý kiến đóng góp khác</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                  Mức độ ưu tiên
                </label>
                <select
                  value={fbPriority}
                  onChange={(e) => setFbPriority(e.target.value as "low" | "medium" | "high")}
                  className="w-full px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 outline-none"
                >
                  <option value="low">Thấp (Cải thiện dần)</option>
                  <option value="medium">Bình thường</option>
                  <option value="high">Cao (Cần hỗ trợ sớm)</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                  Người gửi / Liên hệ
                </label>
                <input
                  type="text"
                  placeholder="VD: Cô Lan (0901234567)"
                  value={fbSenderContact}
                  onChange={(e) => setFbSenderContact(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                Tiêu đề <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="VD: Lỗi xuất file Excel báo cáo tháng..."
                value={fbTitle}
                onChange={(e) => setFbTitle(e.target.value)}
                className="w-full px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Nội dung chi tiết <span className="text-rose-500">*</span>
                </label>
                <span className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold flex items-center gap-1">
                  <ImageIcon className="w-3.5 h-3.5" /> Hỗ trợ Ctrl+V dán ảnh chụp màn hình
                </span>
              </div>
              <textarea
                rows={4}
                required
                placeholder="Mô tả bước tái hiện lỗi hoặc đề xuất cải tiến..."
                value={fbContent}
                onChange={(e) => setFbContent(e.target.value)}
                onPaste={handlePasteContent}
                className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:ring-2 focus:ring-indigo-500 outline-none resize-y transition"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-indigo-500" />
                  <span>Ảnh đính kèm ({fbImages.length})</span>
                </span>
                <label className="cursor-pointer text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Chọn ảnh từ máy</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={handleFileInputChange}
                  />
                </label>
              </div>

              {fbImages.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  {fbImages.map((imgUrl, idx) => (
                    <div
                      key={idx}
                      className="relative group rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-black/5 aspect-video flex items-center justify-center"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={imgUrl}
                        alt={`Đính kèm ${idx + 1}`}
                        className="w-full h-full object-cover cursor-pointer"
                        onClick={() => setPreviewImageModal(imgUrl)}
                      />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => setPreviewImageModal(imgUrl)}
                          className="p-1.5 bg-white/90 text-slate-900 rounded-lg cursor-pointer"
                          title="Xem ảnh to"
                        >
                          <Maximize2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setFbImages((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-1.5 bg-rose-600 text-white rounded-lg cursor-pointer"
                          title="Xóa ảnh này"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isSubmittingTpTeam}
                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm transition flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isSubmittingTpTeam ? "Đang gửi..." : "Gửi Báo Lỗi / Góp Ý"}</span>
              </button>
            </div>
          </form>

          {/* Lịch sử yêu cầu đã gửi */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Lịch Sử Hỗ Trợ Đã Gửi ({systemFeedbacks.length})
            </h4>

            {isLoadingSystemFb ? (
              <div className="py-6 text-center text-xs text-slate-400">Đang tải...</div>
            ) : systemFeedbacks.length === 0 ? (
              <div className="p-6 text-center rounded-2xl bg-slate-50 dark:bg-slate-800/40 text-xs text-slate-400">
                Trung tâm chưa gửi yêu cầu hỗ trợ nào.
              </div>
            ) : (
              <div className="space-y-2.5">
                {systemFeedbacks.map((fb) => (
                  <div
                    key={fb.id}
                    className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-800/40 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="font-bold text-xs text-slate-900 dark:text-white">
                        {fb.title}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          fb.status === "completed"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800"
                            : fb.status === "planned"
                              ? "bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800"
                              : fb.status === "in_review"
                                ? "bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800"
                                : "bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700"
                        }`}
                      >
                        {fb.status === "completed"
                          ? "Đã hoàn thành"
                          : fb.status === "planned"
                            ? "Đã lên kế hoạch"
                            : fb.status === "in_review"
                              ? "Đang xem xét"
                              : "Đã tiếp nhận"}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                      {fb.content}
                    </p>

                    {fb.images && fb.images.length > 0 && (
                      <div className="flex items-center gap-2 overflow-x-auto py-1">
                        {fb.images.map((imgUrl, i) => (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            key={i}
                            src={imgUrl}
                            alt="Đính kèm"
                            onClick={() => setPreviewImageModal(imgUrl)}
                            className="w-16 h-12 object-cover rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer hover:opacity-80 transition shrink-0"
                          />
                        ))}
                      </div>
                    )}

                    {fb.admin_reply && (
                      <div className="p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/50 text-xs text-indigo-900 dark:text-indigo-200">
                        <strong className="block text-[10px] uppercase text-indigo-600">
                          Phản hồi từ TpTeam:
                        </strong>
                        <p className="mt-0.5">{fb.admin_reply}</p>
                      </div>
                    )}

                    <div className="text-[10px] text-slate-400 pt-1">Gửi ngày: {fb.created_at}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {previewImageModal && (
        <div
          className="fixed inset-0 z-60 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4 ui-fade-in"
          onClick={() => setPreviewImageModal(null)}
        >
          <div className="relative max-w-4xl max-h-[90vh] flex flex-col items-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewImageModal}
              alt="Ảnh phóng to"
              className="max-w-full max-h-[85vh] object-contain rounded-2xl shadow-2xl border border-white/20"
              onClick={(e) => e.stopPropagation()}
            />
            <button
              type="button"
              onClick={() => setPreviewImageModal(null)}
              className="mt-3 px-4 py-1.5 rounded-full bg-white/20 hover:bg-white/30 text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
            >
              <X className="w-4 h-4" /> Đóng xem ảnh
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
