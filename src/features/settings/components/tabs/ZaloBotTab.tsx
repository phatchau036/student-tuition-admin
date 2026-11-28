"use client";

import React from "react";
import { ZaloReminderMode } from "@/lib/types";
import {
  MessageSquare,
  CheckCircle2,
  Bot,
  ExternalLink,
  Sparkles,
  Copy,
  RefreshCw,
  Bell,
  Send,
  Users,
  X,
  Check,
} from "lucide-react";

export interface RecentZaloChat {
  chat_id: string;
  from_name: string;
  text: string;
  date: number;
}

interface ZaloBotTabProps {
  zaloReminderMode: ZaloReminderMode;
  onZaloReminderModeChange: (mode: ZaloReminderMode) => void;
  zaloBotToken: string;
  onZaloBotTokenChange: (val: string) => void;
  zaloBotName: string;
  zaloBotAccountName: string;
  zaloAdminChatId: string;
  onZaloAdminChatIdChange: (val: string) => void;
  zaloNotifyPayment: boolean;
  onZaloNotifyPaymentChange: (val: boolean) => void;
  zaloNotifyStudentAbsence: boolean;
  onZaloNotifyStudentAbsenceChange: (val: boolean) => void;
  zaloNotifyTeacherLeave: boolean;
  onZaloNotifyTeacherLeaveChange: (val: boolean) => void;
  zaloNotifyParentFeedback: boolean;
  onZaloNotifyParentFeedbackChange: (val: boolean) => void;
  isTestingBot: boolean;
  isSettingWebhook: boolean;
  isFetchingUpdates: boolean;
  isSendingAdminTest: boolean;
  webhookUrl: string;
  onTestBotConnection: () => void;
  onAutoSetWebhook: () => void;
  onFetchRecentChats: () => void;
  onTestAdminMessage: () => void;
  onCopyWebhookUrl: (url: string) => void;
}

export const ZaloBotTab: React.FC<ZaloBotTabProps> = ({
  zaloReminderMode,
  onZaloReminderModeChange,
  zaloBotToken,
  onZaloBotTokenChange,
  zaloBotName,
  zaloBotAccountName,
  zaloAdminChatId,
  onZaloAdminChatIdChange,
  zaloNotifyPayment,
  onZaloNotifyPaymentChange,
  zaloNotifyStudentAbsence,
  onZaloNotifyStudentAbsenceChange,
  zaloNotifyTeacherLeave,
  onZaloNotifyTeacherLeaveChange,
  zaloNotifyParentFeedback,
  onZaloNotifyParentFeedbackChange,
  isTestingBot,
  isSettingWebhook,
  isFetchingUpdates,
  isSendingAdminTest,
  webhookUrl,
  onTestBotConnection,
  onAutoSetWebhook,
  onFetchRecentChats,
  onTestAdminMessage,
  onCopyWebhookUrl,
}) => {
  return (
    <div className="space-y-6 w-full">
      <div>
        <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-blue-600" />
          <span>Cấu Hình Phương Thức Nhắc Học Phí Qua Zalo</span>
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Lựa chọn hình thức gửi thông báo học phí đến phụ huynh và học sinh
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Option B: Nhắc học phí thủ công (Active) */}
        <div
          onClick={() => onZaloReminderModeChange("manual")}
          className={`p-5 rounded-2xl border-2 transition cursor-pointer flex flex-col justify-between ${
            zaloReminderMode === "manual"
              ? "border-blue-600 bg-blue-50/40 dark:bg-blue-950/30 shadow-xs"
              : "border-slate-200 dark:border-slate-700/80 bg-slate-50/50 dark:bg-slate-800/40 hover:border-slate-300"
          }`}
        >
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-black uppercase tracking-wider text-blue-600">
                Phương Thức B (Khuyên dùng)
              </span>
              {zaloReminderMode === "manual" && (
                <div className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                </div>
              )}
            </div>
            <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Nhắc Học Phí Thủ Công (Manual Assist)
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              Khi bấm vào học sinh, hệ thống mở cửa sổ mẫu tin nhắn nhắc học phí chuẩn soạn sẵn. Có
              sẵn <strong>Nút Copy</strong> và <strong>Nút Mở Zalo</strong> chuyển thẳng vào phòng
              chat với phụ huynh.
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center gap-2 text-xs font-bold text-blue-600">
            <span>Đang kích hoạt</span>
          </div>
        </div>

        {/* Option A: Tích hợp Bot Zalo Platform (Hoạt động) */}
        <div
          onClick={() => onZaloReminderModeChange("bot")}
          className={`p-5 rounded-2xl border-2 transition cursor-pointer flex flex-col justify-between ${
            zaloReminderMode === "bot"
              ? "border-blue-600 bg-blue-50/40 dark:bg-blue-950/30 shadow-xs"
              : "border-slate-200 dark:border-slate-700/80 bg-slate-50/50 dark:bg-slate-800/40 hover:border-slate-300"
          }`}
        >
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-black uppercase tracking-wider text-blue-600">
                Phương Thức A (Zalo Bot API)
              </span>
              {zaloReminderMode === "bot" && (
                <div className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                </div>
              )}
            </div>
            <h4 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Bot className="w-4 h-4 text-blue-600" />
              <span>Tích Hợp Zalo Bot Tự Động</span>
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              Sử dụng nền tảng <strong>Zalo Bot Platform</strong> (bot-api.zapps.me). Tự động gửi
              tin nhắn nhắc nợ học phí vào Zalo của phụ huynh khi đến hạn qua lệnh sendMessage.
            </p>

            {/* Form cấu hình Zalo Bot */}
            <div className="space-y-3 mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 text-left">
              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 block mb-1">
                  Zalo Bot Token *
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    placeholder="Nhập Bot Token từ Zalo Bot Creator..."
                    value={zaloBotToken}
                    onChange={(e) => onZaloBotTokenChange(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs font-mono font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button
                    type="button"
                    disabled={isTestingBot}
                    onClick={onTestBotConnection}
                    className="px-3 py-1.5 text-[11px] font-bold rounded-xl bg-blue-600 hover:bg-blue-700 text-white shrink-0 transition disabled:opacity-50"
                  >
                    {isTestingBot ? "Đang thử..." : "Test Bot"}
                  </button>
                </div>
              </div>

              {zaloBotName && (
                <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-[11px] text-emerald-800 dark:text-emerald-300 font-bold flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Đã kết nối: {zaloBotName}</span>
                  </div>
                  {zaloBotAccountName && (
                    <a
                      href={`https://zalo.me/${zaloBotAccountName}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 underline font-semibold"
                      title="Mở ứng dụng Zalo để chat ngay với Bot"
                    >
                      <span>Mở Chat Bot (@{zaloBotAccountName})</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              )}

              {/* KHU VỰC WEBHOOK URL & NÚT KÍCH HOẠT TỰ ĐỘNG */}
              <div className="p-3 rounded-2xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-black uppercase tracking-wider text-blue-900 dark:text-blue-200 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                    <span>Webhook URL Zalo Bot (Đồng bộ tức thì)</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onCopyWebhookUrl(webhookUrl)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-lg bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-300 border border-blue-300 dark:border-blue-700 hover:bg-blue-50 transition shadow-2xs"
                      title="Copy URL để dán vào Bot Zalo"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Copy URL</span>
                    </button>
                    <button
                      type="button"
                      disabled={isSettingWebhook || !zaloBotToken.trim()}
                      onClick={onAutoSetWebhook}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition shadow-2xs disabled:opacity-50"
                      title="Tự động gọi setWebhook qua API của Zalo"
                    >
                      <RefreshCw className={`w-3 h-3 ${isSettingWebhook ? "animate-spin" : ""}`} />
                      <span>{isSettingWebhook ? "Đang gắn..." : "Kích Hoạt Tự Động"}</span>
                    </button>
                  </div>
                </div>
                <div className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-blue-200/80 dark:border-blue-900/40 font-mono text-[11px] text-blue-800 dark:text-blue-300 break-all select-all">
                  {typeof window !== "undefined"
                    ? webhookUrl
                    : "https://domain.com/api/zalo-bot/webhook"}
                </div>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  💡 <strong>Cách dùng đơn giản:</strong> Bấm{" "}
                  <strong>&quot;Kích Hoạt Tự Động&quot;</strong> để hệ thống tự đăng ký Webhook với
                  Zalo Bot. Hoặc bấm <strong>&quot;Copy URL&quot;</strong> rồi gửi lệnh{" "}
                  <code>/setwebhook &lt;url&gt;</code> cho Bot trong Zalo.
                </p>
              </div>

              {/* Hướng dẫn tạo bot theo chuẩn tài liệu zaloplatforms */}
              <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-[11px] text-slate-600 dark:text-slate-400 space-y-1">
                <span className="font-bold text-slate-700 dark:text-slate-200 block text-[10px] uppercase">
                  Hướng dẫn kết nối Bot Zalo (3 bước nhanh):
                </span>
                <p>
                  1. Mở app Zalo, tìm kiếm <strong>&quot;Zalo Bot Manager&quot;</strong>.
                </p>
                <p>
                  2. Chọn <strong>&quot;Tạo bot&quot;</strong>, đặt tên bot có tiền tố <em>Bot</em>{" "}
                  (VD: <em>BotTrungTamHongAn</em>).
                </p>
                <p>
                  3. Dán mã <strong>Bot Token</strong> vào ô trên ➔ Bấm{" "}
                  <strong>&quot;Test Bot&quot;</strong> ➔ Bấm{" "}
                  <strong>&quot;Kích Hoạt Tự Động&quot;</strong> là xong!
                </p>
              </div>
            </div>
          </div>
          <div className="mt-3 pt-2 flex items-center gap-1.5 text-xs font-bold text-blue-600">
            <span>Hỗ trợ gửi tin nhắn tự động 1-click qua Bot</span>
          </div>
        </div>
      </div>

      {/* PHẦN MỚI: KÊNH THÔNG BÁO TỰ ĐỘNG VỀ ZALO CHO QUẢN LÝ / ADMIN */}
      <div className="p-5 rounded-2xl border-2 border-indigo-200 dark:border-indigo-900/60 bg-gradient-to-br from-indigo-50/50 via-white to-blue-50/40 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/40 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-indigo-100 dark:border-indigo-900/60 pb-3">
          <div>
            <h4 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Bell className="w-4 h-4 text-indigo-600" />
              <span>Kênh Thông Báo Tự Động Về Zalo Cho Quản Lý / Admin</span>
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Bot sẽ tự động gửi tin nhắn báo cáo tức thì về Zalo cá nhân của bạn khi có biến động
              tại trung tâm
            </p>
          </div>
          <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300 self-start sm:self-auto">
            Thời gian thực
          </span>
        </div>

        {/* Ô nhập Chat ID & nút Lấy Chat ID */}
        <div className="space-y-2">
          <label className="text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 block">
            Zalo Chat ID của Quản lý / Admin nhận thông báo *
          </label>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <input
              type="text"
              placeholder="Ví dụ: 123456789 (nhập mã hoặc bấm Lấy Chat ID)"
              value={zaloAdminChatId}
              onChange={(e) => onZaloAdminChatIdChange(e.target.value)}
              className="flex-1 px-3.5 py-2 text-xs font-mono font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <button
              type="button"
              disabled={isFetchingUpdates}
              onClick={onFetchRecentChats}
              className="flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white shrink-0 transition shadow-xs disabled:opacity-50"
              title="Lấy danh sách người vừa nhắn tin cho Bot để chọn nhanh Chat ID"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isFetchingUpdates ? "animate-spin" : ""}`} />
              <span>{isFetchingUpdates ? "Đang dò tìm..." : "Lấy Chat ID gần đây"}</span>
            </button>
            <button
              type="button"
              disabled={isSendingAdminTest || !zaloAdminChatId.trim()}
              onClick={onTestAdminMessage}
              className="flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shrink-0 transition shadow-xs disabled:opacity-50"
              title="Gửi 1 tin nhắn thử nghiệm tới Zalo Admin để kiểm tra chuông"
            >
              <Send className={`w-3.5 h-3.5 ${isSendingAdminTest ? "animate-spin" : ""}`} />
              <span>{isSendingAdminTest ? "Đang gửi..." : "Gửi Thử Tin Nhắn"}</span>
            </button>
          </div>
        </div>

        {/* Hướng dẫn 3 bước ngắn gọn */}
        <div className="p-3.5 rounded-xl bg-slate-100/80 dark:bg-slate-800/80 text-xs text-slate-600 dark:text-slate-300 space-y-1.5 border border-slate-200/60 dark:border-slate-700/60">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-800 dark:text-slate-200 block text-[10px] uppercase tracking-wider">
              Cách kết nối Zalo Admin trong 10 giây:
            </span>
            {zaloBotAccountName && (
              <a
                href={`https://zalo.me/${zaloBotAccountName}`}
                target="_blank"
                rel="noreferrer"
                className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline font-bold inline-flex items-center gap-1"
              >
                <span>Mở Zalo nhắn cho Bot</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
          <p>
            • <strong>Bước 1:</strong> Mở app Zalo trên điện thoại, tìm bot{" "}
            <strong className="text-indigo-600 dark:text-indigo-400">
              {zaloBotName || "của trung tâm"}{" "}
              {zaloBotAccountName ? `(@${zaloBotAccountName})` : ""}
            </strong>{" "}
            và nhắn tin chữ <em>&quot;Hi&quot;</em>.
          </p>
          <p>
            • <strong>Bước 2:</strong> Bấm nút <strong>&quot;Lấy Chat ID gần đây&quot;</strong> ở
            trên, hệ thống sẽ hiện tên bạn và tự động điền Chat ID.
          </p>
          <p>
            • <strong>Bước 3:</strong> Bấm <strong>&quot;Gửi Thử Tin Nhắn&quot;</strong>, điện thoại
            của bạn sẽ ting ting nhận tin nhắn xác nhận ngay lập tức!
          </p>
        </div>

        {/* 4 Checkbox lựa chọn nhận thông báo */}
        <div className="pt-2">
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-2">
            Tùy chọn sự kiện nhận thông báo trên Zalo:
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 cursor-pointer hover:border-indigo-400 transition">
              <input
                type="checkbox"
                checked={zaloNotifyPayment}
                onChange={(e) => onZaloNotifyPaymentChange(e.target.checked)}
                className="w-4 h-4 text-indigo-600 rounded-md focus:ring-indigo-500"
              />
              <div className="text-xs">
                <span className="font-bold text-slate-800 dark:text-slate-200 block">
                  💰 Tiền học phí về tài khoản (SePay)
                </span>
                <span className="text-[11px] text-slate-400">
                  Báo khi nhận chuyển khoản và gạch nợ thành công
                </span>
              </div>
            </label>

            <label className="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 cursor-pointer hover:border-indigo-400 transition">
              <input
                type="checkbox"
                checked={zaloNotifyStudentAbsence}
                onChange={(e) => onZaloNotifyStudentAbsenceChange(e.target.checked)}
                className="w-4 h-4 text-indigo-600 rounded-md focus:ring-indigo-500"
              />
              <div className="text-xs">
                <span className="font-bold text-slate-800 dark:text-slate-200 block">
                  🏥 Học sinh nộp đơn báo nghỉ học
                </span>
                <span className="text-[11px] text-slate-400">
                  Báo khi phụ huynh gửi báo nghỉ trực tuyến
                </span>
              </div>
            </label>

            <label className="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 cursor-pointer hover:border-indigo-400 transition">
              <input
                type="checkbox"
                checked={zaloNotifyTeacherLeave}
                onChange={(e) => onZaloNotifyTeacherLeaveChange(e.target.checked)}
                className="w-4 h-4 text-indigo-600 rounded-md focus:ring-indigo-500"
              />
              <div className="text-xs">
                <span className="font-bold text-slate-800 dark:text-slate-200 block">
                  👨‍🏫 Giáo viên gửi đơn xin nghỉ dạy
                </span>
                <span className="text-[11px] text-slate-400">
                  Báo khi giáo viên xin nghỉ và đề xuất người dạy thay
                </span>
              </div>
            </label>

            <label className="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 cursor-pointer hover:border-indigo-400 transition">
              <input
                type="checkbox"
                checked={zaloNotifyParentFeedback}
                onChange={(e) => onZaloNotifyParentFeedbackChange(e.target.checked)}
                className="w-4 h-4 text-indigo-600 rounded-md focus:ring-indigo-500"
              />
              <div className="text-xs">
                <span className="font-bold text-slate-800 dark:text-slate-200 block">
                  ⭐ Phụ huynh gửi góp ý / đánh giá
                </span>
                <span className="text-[11px] text-slate-400">
                  Báo khi nhận được nhận xét chất lượng giảng dạy
                </span>
              </div>
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};

interface ZaloRecentChatsModalProps {
  isOpen: boolean;
  recentChatsList: RecentZaloChat[];
  onClose: () => void;
  onSelectChat: (chatId: string, fromName: string) => void;
}

export const ZaloRecentChatsModal: React.FC<ZaloRecentChatsModalProps> = ({
  isOpen,
  recentChatsList,
  onClose,
  onSelectChat,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-3 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-150 flex flex-col max-h-[85vh]">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h4 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-indigo-600" />
              <span>Chọn Tài Khoản Zalo Của Bạn</span>
            </h4>
            <p className="text-xs text-slate-500 mt-0.5">
              Danh sách những người vừa nhắn tin cho Bot gần đây
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 flex-1 overflow-y-auto space-y-2">
          {recentChatsList.map((chat) => (
            <div
              key={chat.chat_id}
              className="p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/50 flex items-center justify-between gap-3 hover:border-indigo-400 transition"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm text-slate-900 dark:text-white">
                    {chat.from_name}
                  </span>
                  <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                    ID: {chat.chat_id}
                  </span>
                </div>
                {chat.text && (
                  <p className="text-xs text-slate-500 truncate mt-0.5">
                    Tin nhắn: &quot;{chat.text}&quot;
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => onSelectChat(chat.chat_id, chat.from_name)}
                className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shrink-0 transition"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Chọn ID này</span>
              </button>
            </div>
          ))}
        </div>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-bold rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
