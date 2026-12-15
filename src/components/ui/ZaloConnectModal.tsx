"use client";

import React, { useEffect, useState } from "react";
import { AlertCircle, Bot, Link2, Unlink, X } from "lucide-react";
import { parseZaloChatIdInput } from "@/lib/zaloBotPayload";

interface ZaloConnectModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle: string;
  botName?: string;
  chatId: string;
  onChatIdChange: (value: string) => void;
  hasExistingConnection: boolean;
  isSaving: boolean;
  onSave: () => void;
  onDisconnect: () => void;
}

export const ZaloConnectModal: React.FC<ZaloConnectModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  botName,
  chatId,
  onChatIdChange,
  hasExistingConnection,
  isSaving,
  onSave,
  onDisconnect,
}) => {
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const parsedChatId = chatId.trim() ? parseZaloChatIdInput(chatId) : { ok: true, chatId: null };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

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
        className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden ui-scale-in"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Link2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                {title}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {botName && (
            <div className="p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/80 dark:border-indigo-800/60 flex items-center gap-2.5">
              <Bot className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <div className="text-xs text-slate-700 dark:text-slate-300">
                <span className="font-semibold text-slate-900 dark:text-white">
                  Bot trung tâm:{" "}
                </span>
                {botName}
              </div>
            </div>
          )}

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 space-y-1.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            <p className="font-semibold text-slate-900 dark:text-white">
              Hướng dẫn lấy Zalo Chat ID:
            </p>
            <p>
              {botName
                ? "1. Mở ứng dụng Zalo, tìm tên Bot của trung tâm ở trên."
                : "1. Mở ứng dụng Zalo, tìm tên Bot của trung tâm (liên hệ trung tâm nếu chưa có tên Bot)."}
            </p>
            <p>
              2. Nhấn Quan tâm và gửi chữ{" "}
              <code className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-indigo-600 dark:text-indigo-400">
                Hi
              </code>
              .
            </p>
            <p>3. Sao chép dãy số Chat ID mà Bot phản hồi và dán vào ô dưới đây.</p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Mã Zalo Chat ID cá nhân
            </label>
            <input
              type="text"
              inputMode="text"
              value={chatId}
              onChange={(e) => onChatIdChange(e.target.value)}
              placeholder="VD: 246845883529197922"
              className={`w-full min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm font-mono rounded-xl border bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 ${
                !parsedChatId.ok
                  ? "border-rose-400 dark:border-rose-600 focus:ring-rose-500"
                  : "border-slate-300 dark:border-slate-700 focus:ring-indigo-500 focus:border-indigo-500"
              }`}
            />
            {!parsedChatId.ok && parsedChatId.error && (
              <p className="mt-1.5 text-[11px] font-medium text-rose-600 dark:text-rose-400 flex items-start gap-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{parsedChatId.error}</span>
              </p>
            )}
          </div>

          {hasExistingConnection && (
            <div className="pt-1">
              {!confirmDisconnect ? (
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setConfirmDisconnect(true)}
                  className="min-h-[44px] inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer disabled:opacity-50"
                >
                  <Unlink className="w-3.5 h-3.5" />
                  Hủy kết nối Zalo hiện tại
                </button>
              ) : (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-rose-700 dark:text-rose-300">
                    Xác nhận ngắt kết nối?
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setConfirmDisconnect(false)}
                      className="min-h-[44px] px-3 py-1.5 text-xs font-semibold rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
                    >
                      Giữ lại
                    </button>
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => {
                        setConfirmDisconnect(false);
                        onDisconnect();
                      }}
                      className="min-h-[44px] px-3 py-1.5 text-xs font-semibold rounded-lg bg-rose-600 text-white hover:bg-rose-700 cursor-pointer disabled:opacity-50"
                    >
                      Ngắt kết nối
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5 bg-slate-50/70 dark:bg-slate-900">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 text-xs font-semibold rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            Đóng
          </button>
          <button
            type="button"
            disabled={isSaving || !chatId.trim() || !parsedChatId.ok}
            onClick={onSave}
            className="min-h-[44px] px-4 py-2 text-xs font-semibold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white transition disabled:opacity-50 cursor-pointer"
          >
            {isSaving ? "Đang lưu..." : "Lưu kết nối"}
          </button>
        </div>
      </div>
    </div>
  );
};
