"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Bell,
  Bot,
  CheckCircle2,
  ChevronDown,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { ZaloAdminAssistantSection } from "./ZaloAdminAssistantSection";
export { ZaloRecentChatsModal } from "./ZaloRecentChatsModal";
export type { RecentZaloChat } from "./ZaloRecentChatsModal";

interface ZaloBotTabProps {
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
  isCheckingWebhook?: boolean;
  isDeletingWebhook?: boolean;
  isFetchingUpdates: boolean;
  listenCountdown?: number;
  isSendingAdminTest: boolean;
  webhookUrl: string;
  isLocalEnv?: boolean;
  webhookInfoUrl?: string | null;
  webhookConflictHint?: boolean;
  onTestBotConnection: () => void;
  onAutoSetWebhook: () => void;
  onCheckWebhookInfo?: () => void;
  onDeleteWebhook?: () => void;
  onFetchRecentChats: () => void;
  onCancelFetchRecentChats?: () => void;
  onTestAdminMessage: () => void;
  pollerRunning?: boolean;
  pollerHandledCount?: number;
  pollerLastError?: string | null;
  aiReadyForZalo?: boolean;
  isTogglingPoller?: boolean;
  onTogglePoller?: () => void;
  onCopyWebhookUrl: (url: string) => void;
}

/** Tab 4: Zalo Bot & Thông báo (Kết nối Bot, Tài khoản Admin + Trợ lý 24/7, Tùy chọn sự kiện). */
export function ZaloBotTab({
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
  isCheckingWebhook = false,
  isDeletingWebhook = false,
  isFetchingUpdates,
  listenCountdown = 0,
  isSendingAdminTest,
  webhookUrl,
  isLocalEnv = false,
  webhookInfoUrl = null,
  webhookConflictHint = false,
  onTestBotConnection,
  onAutoSetWebhook,
  onCheckWebhookInfo,
  onDeleteWebhook,
  onFetchRecentChats,
  onCancelFetchRecentChats,
  onTestAdminMessage,
  pollerRunning = false,
  pollerHandledCount = 0,
  pollerLastError = null,
  aiReadyForZalo = false,
  isTogglingPoller = false,
  onTogglePoller,
  onCopyWebhookUrl,
}: ZaloBotTabProps) {
  const [showBotToken, setShowBotToken] = useState(false);
  const [showWebhookTechOverride, setShowWebhookTechOverride] = useState<boolean | null>(null);

  const isBotConnected = Boolean(zaloBotName.trim());
  const showWebhookTech =
    showWebhookTechOverride ?? Boolean(webhookConflictHint || (isLocalEnv && webhookInfoUrl));

  const notifyOptions = [
    {
      id: "notify-payment",
      title: "Tiền học phí về tài khoản (SePay)",
      desc: "Báo khi nhận chuyển khoản và gạch nợ thành công",
      checked: zaloNotifyPayment,
      onChange: onZaloNotifyPaymentChange,
    },
    {
      id: "notify-absence",
      title: "Học sinh báo nghỉ trực tuyến",
      desc: "Báo ngay khi phụ huynh gửi đơn xin nghỉ trên cổng PH",
      checked: zaloNotifyStudentAbsence,
      onChange: onZaloNotifyStudentAbsenceChange,
    },
    {
      id: "notify-teacher",
      title: "Giáo viên xin nghỉ dạy",
      desc: "Báo khi giáo viên gửi đơn nghỉ và đề xuất người dạy thay",
      checked: zaloNotifyTeacherLeave,
      onChange: onZaloNotifyTeacherLeaveChange,
    },
    {
      id: "notify-feedback",
      title: "Phụ huynh gửi góp ý / đánh giá",
      desc: "Báo khi có nhận xét mới cần quản lý phản hồi",
      checked: zaloNotifyParentFeedback,
      onChange: onZaloNotifyParentFeedbackChange,
    },
  ];

  return (
    <div className="space-y-5 w-full">
      {/* Card 1: Kết nối Zalo Bot */}
      <section className="p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Bot className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>Kết nối Zalo Bot Platform</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Dùng để gửi thông báo học phí, đồng bộ tin nhắn và chạy Trợ lý Admin qua Zalo.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {zaloBotAccountName && (
              <a
                href={`https://zalo.me/${zaloBotAccountName}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                <span>@{zaloBotAccountName}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${
                isBotConnected
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800"
                  : "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700"
              }`}
            >
              {isBotConnected && <CheckCircle2 className="w-3.5 h-3.5" />}
              <span>{isBotConnected ? `Đã kết nối: ${zaloBotName}` : "Chưa kết nối"}</span>
            </span>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300 block">
            Zalo Bot Token *
          </label>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="relative flex-1">
              <input
                type={showBotToken ? "text" : "password"}
                placeholder="Dán Bot Token từ Zalo Bot Manager..."
                value={zaloBotToken}
                onChange={(e) => onZaloBotTokenChange(e.target.value)}
                className="w-full pl-3.5 pr-10 py-2.5 text-xs font-mono font-medium rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 focus:bg-white dark:focus:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500 min-h-[44px]"
              />
              <button
                type="button"
                onClick={() => setShowBotToken((prev) => !prev)}
                className="absolute right-2.5 top-3 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                aria-label={showBotToken ? "Ẩn Bot Token" : "Hiện Bot Token"}
              >
                {showBotToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            <button
              type="button"
              disabled={isTestingBot}
              onClick={onTestBotConnection}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white shrink-0 transition disabled:opacity-50 cursor-pointer min-h-[44px]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isTestingBot ? "animate-spin" : ""}`} />
              <span>{isTestingBot ? "Đang kiểm tra..." : "Kiểm tra & Kết nối"}</span>
            </button>
          </div>
          {!isBotConnected && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Mở app Zalo, tìm <strong>Zalo Bot Manager</strong> để tạo bot và lấy Bot Token.
            </p>
          )}
        </div>

        {/* Collapsible Technical Webhook / Localhost Panel */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setShowWebhookTechOverride(!showWebhookTech)}
            aria-expanded={showWebhookTech}
            className="w-full flex items-center justify-between gap-2 py-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <span>Cấu hình kỹ thuật (Webhook / Localhost)</span>
              {webhookConflictHint && (
                <span className="px-2 py-0.5 rounded-full text-[11px] bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                  Cần xử lý xung đột
                </span>
              )}
            </span>
            <ChevronDown
              className={`w-4 h-4 text-slate-400 transition-transform ${
                showWebhookTech ? "rotate-180" : ""
              }`}
            />
          </button>

          {showWebhookTech && (
            <div className="mt-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  Môi trường hiện tại:
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                    isLocalEnv
                      ? "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                      : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                  }`}
                >
                  {isLocalEnv ? "Localhost (Dùng Polling)" : "HTTPS công khai (Dùng Webhook)"}
                </span>
              </div>

              <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 font-mono text-xs text-slate-700 dark:text-slate-300 break-all select-all">
                {webhookUrl}
              </div>

              {webhookInfoUrl && (
                <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div className="break-all">
                    <strong>Webhook đang bật trên Zalo:</strong>{" "}
                    <span className="font-mono">{webhookInfoUrl}</span>
                    {isLocalEnv && (
                      <span className="block mt-0.5">
                        Trên Localhost, hãy bấm &quot;Tắt Webhook (Dùng Local)&quot; để dùng
                        Polling.
                      </span>
                    )}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onCopyWebhookUrl(webhookUrl)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Sao chép URL</span>
                </button>
                {!isLocalEnv && (
                  <button
                    type="button"
                    disabled={isSettingWebhook || !zaloBotToken.trim()}
                    onClick={onAutoSetWebhook}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${isSettingWebhook ? "animate-spin" : ""}`}
                    />
                    <span>{isSettingWebhook ? "Đang gắn..." : "Kích hoạt Webhook"}</span>
                  </button>
                )}
                {onCheckWebhookInfo && (
                  <button
                    type="button"
                    disabled={isCheckingWebhook || !zaloBotToken.trim()}
                    onClick={onCheckWebhookInfo}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                  >
                    <Search className={`w-3.5 h-3.5 ${isCheckingWebhook ? "animate-spin" : ""}`} />
                    <span>{isCheckingWebhook ? "Đang kiểm..." : "Kiểm tra Webhook"}</span>
                  </button>
                )}
                {onDeleteWebhook && (
                  <button
                    type="button"
                    disabled={isDeletingWebhook || !zaloBotToken.trim()}
                    onClick={onDeleteWebhook}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition disabled:opacity-50 cursor-pointer ${
                      webhookConflictHint || (isLocalEnv && webhookInfoUrl)
                        ? "bg-amber-600 hover:bg-amber-700 text-white"
                        : "bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    }`}
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>{isDeletingWebhook ? "Đang tắt..." : "Tắt Webhook (Dùng Local)"}</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Card 2: Tài khoản Admin & Trợ lý AI qua Zalo */}
      <ZaloAdminAssistantSection
        zaloBotToken={zaloBotToken}
        zaloBotName={zaloBotName}
        zaloBotAccountName={zaloBotAccountName}
        zaloAdminChatId={zaloAdminChatId}
        onZaloAdminChatIdChange={onZaloAdminChatIdChange}
        isFetchingUpdates={isFetchingUpdates}
        listenCountdown={listenCountdown}
        isSendingAdminTest={isSendingAdminTest}
        isLocalEnv={isLocalEnv}
        pollerRunning={pollerRunning}
        pollerHandledCount={pollerHandledCount}
        pollerLastError={pollerLastError}
        aiReadyForZalo={aiReadyForZalo}
        isTogglingPoller={isTogglingPoller}
        onFetchRecentChats={onFetchRecentChats}
        onCancelFetchRecentChats={onCancelFetchRecentChats}
        onTestAdminMessage={onTestAdminMessage}
        onTogglePoller={onTogglePoller}
      />

      {/* Card 3: Sự kiện nhận thông báo về Zalo */}
      <section className="p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3.5">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Bell className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          <span>Thông báo tự động về Zalo Admin</span>
        </h3>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {notifyOptions.map((item) => (
            <div
              key={item.id}
              className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-4"
            >
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  {item.title}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">{item.desc}</div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={item.checked}
                aria-label={item.title}
                onClick={() => item.onChange(!item.checked)}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                  item.checked ? "bg-indigo-600" : "bg-slate-300 dark:bg-slate-700"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-2xs transition-transform ${
                    item.checked ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
