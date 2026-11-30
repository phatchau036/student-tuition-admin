"use client";

import { Check, Users, X } from "lucide-react";

export interface RecentZaloChat {
  chat_id: string;
  from_name: string;
  text: string;
  date: number;
}

interface ZaloRecentChatsModalProps {
  isOpen: boolean;
  recentChatsList: RecentZaloChat[];
  onClose: () => void;
  onSelectChat: (chatId: string, fromName: string) => void;
}

/** Popup chọn nhanh Zalo Chat ID từ tin nhắn gần đây với Bot (dùng chung cho Settings & StudentForm). */
export function ZaloRecentChatsModal({
  isOpen,
  recentChatsList,
  onClose,
  onSelectChat,
}: ZaloRecentChatsModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-3 bg-slate-950/65 backdrop-blur-xs">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col max-h-[85vh]">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>Chọn tài khoản Zalo gần đây</span>
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Danh sách người dùng vừa nhắn tin tới Bot
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 flex-1 overflow-y-auto space-y-2">
          {recentChatsList.map((chat, idx) => (
            <div
              key={`${chat.chat_id}-${idx}`}
              className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex items-center justify-between gap-3 hover:border-indigo-400 transition"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-sm text-slate-900 dark:text-white">
                    {chat.from_name}
                  </span>
                  <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                    ID: {chat.chat_id}
                  </span>
                  {chat.date > 0 && (
                    <span className="text-[11px] text-slate-400">
                      {new Date(chat.date).toLocaleString("vi-VN")}
                    </span>
                  )}
                </div>
                {chat.text && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    Tin nhắn: &quot;{chat.text}&quot;
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => onSelectChat(chat.chat_id, chat.from_name)}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shrink-0 transition cursor-pointer min-h-[38px]"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Chọn ID này</span>
              </button>
            </div>
          ))}
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
