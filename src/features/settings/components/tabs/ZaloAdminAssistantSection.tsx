"use client";

import { useState } from "react";
import { AlertTriangle, ChevronDown, ExternalLink, RefreshCw, Send } from "lucide-react";

interface ZaloAdminAssistantSectionProps {
  zaloBotToken: string;
  zaloBotName: string;
  zaloBotAccountName: string;
  zaloAdminChatId: string;
  onZaloAdminChatIdChange: (val: string) => void;
  isFetchingUpdates: boolean;
  listenCountdown: number;
  isSendingAdminTest: boolean;
  isLocalEnv: boolean;
  pollerRunning: boolean;
  pollerHandledCount: number;
  pollerLastError: string | null;
  aiReadyForZalo: boolean;
  isTogglingPoller: boolean;
  onFetchRecentChats: () => void;
  onCancelFetchRecentChats?: () => void;
  onTestAdminMessage: () => void;
  onTogglePoller?: () => void;
}

/** Card 2 trong ZaloBotTab: Chat ID Quản lý & Điều khiển Trợ lý AI 24/7 qua Zalo. */
export function ZaloAdminAssistantSection({
  zaloBotToken,
  zaloBotName,
  zaloBotAccountName,
  zaloAdminChatId,
  onZaloAdminChatIdChange,
  isFetchingUpdates,
  listenCountdown,
  isSendingAdminTest,
  isLocalEnv,
  pollerRunning,
  pollerHandledCount,
  pollerLastError,
  aiReadyForZalo,
  isTogglingPoller,
  onFetchRecentChats,
  onCancelFetchRecentChats,
  onTestAdminMessage,
  onTogglePoller,
}: ZaloAdminAssistantSectionProps) {
  const [showCommandsHelp, setShowCommandsHelp] = useState(false);

  return (
    <section className="p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
      <div>
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          Zalo Quản lý &amp; Trợ lý AI điều khiển qua Zalo
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Nhận cảnh báo tức thì và nhắn trực tiếp cho Bot để hỏi số liệu hoặc thao tác nghiệp vụ.
        </p>
      </div>

      <div className="space-y-2">
        <label className="text-xs font-medium text-slate-700 dark:text-slate-300 block">
          Zalo Chat ID của Quản lý / Admin *
        </label>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <input
            type="text"
            placeholder="VD: 123456789 (hoặc bấm Lấy Chat ID tự động)"
            value={zaloAdminChatId}
            onChange={(e) => onZaloAdminChatIdChange(e.target.value)}
            className="flex-1 px-3.5 py-2.5 text-xs font-mono font-medium rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 focus:bg-white dark:focus:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500 min-h-[44px]"
          />
          <button
            type="button"
            disabled={isFetchingUpdates}
            onClick={onFetchRecentChats}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white shrink-0 transition disabled:opacity-70 cursor-pointer min-h-[44px]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetchingUpdates ? "animate-spin" : ""}`} />
            <span>
              {isFetchingUpdates
                ? `Đang lắng nghe (${listenCountdown}s)...`
                : "Lấy Chat ID tự động"}
            </span>
          </button>
          <button
            type="button"
            disabled={isSendingAdminTest || !zaloAdminChatId.trim()}
            onClick={onTestAdminMessage}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 shrink-0 transition disabled:opacity-50 cursor-pointer min-h-[44px]"
          >
            <Send className={`w-3.5 h-3.5 ${isSendingAdminTest ? "animate-spin" : ""}`} />
            <span>{isSendingAdminTest ? "Đang gửi..." : "Gửi thử"}</span>
          </button>
        </div>

        {isFetchingUpdates && (
          <div className="p-3.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 text-xs text-slate-700 dark:text-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <p>
              Mở Zalo nhắn <strong>&quot;Hi&quot;</strong> cho bot{" "}
              <strong>{zaloBotName || "của trung tâm"}</strong> trong{" "}
              <strong>{listenCountdown}s</strong> tới để hệ thống tự bắt Chat ID.
            </p>
            <div className="flex items-center gap-2 shrink-0">
              {zaloBotAccountName && (
                <a
                  href={`https://zalo.me/${zaloBotAccountName}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-700 text-indigo-600 dark:text-indigo-400"
                >
                  <span>Mở chat Bot</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
              {onCancelFetchRecentChats && (
                <button
                  type="button"
                  onClick={onCancelFetchRecentChats}
                  className="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-700 dark:bg-rose-950 dark:text-rose-300 cursor-pointer"
                >
                  Hủy chờ
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Trợ lý Admin 24/7 Bar */}
      <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                Trợ lý AI điều khiển qua Zalo
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                  !isLocalEnv || pollerRunning
                    ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                    : "bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300"
                }`}
              >
                {isLocalEnv
                  ? pollerRunning
                    ? `Đang trực 24/7${pollerHandledCount > 0 ? ` (${pollerHandledCount} tin)` : ""}`
                    : "Đang tắt"
                  : "Tự động qua Webhook"}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                {aiReadyForZalo ? "AI ngôn ngữ tự nhiên" : "Lệnh nhanh (/menu)"}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Cho phép hỏi doanh thu, công nợ hoặc ra lệnh thêm học sinh, gạch nợ, xếp lịch bù ngay
              trên Zalo.
            </p>
          </div>

          {isLocalEnv && onTogglePoller && (
            <button
              type="button"
              disabled={isTogglingPoller || !zaloBotToken.trim() || !zaloAdminChatId.trim()}
              onClick={onTogglePoller}
              className={`px-3.5 py-2 text-xs font-semibold rounded-xl shrink-0 transition disabled:opacity-50 cursor-pointer min-h-[40px] ${
                pollerRunning
                  ? "bg-rose-600 hover:bg-rose-700 text-white"
                  : "bg-indigo-600 hover:bg-indigo-700 text-white"
              }`}
            >
              {isTogglingPoller
                ? "Đang xử lý..."
                : pollerRunning
                  ? "Tắt Trợ lý Zalo"
                  : "Bật Trợ lý Zalo"}
            </button>
          )}
        </div>

        {pollerLastError && isLocalEnv && (
          <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{pollerLastError}</span>
          </div>
        )}

        <div>
          <button
            type="button"
            onClick={() => setShowCommandsHelp((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
          >
            <span>{showCommandsHelp ? "Ẩn ví dụ câu lệnh" : "Xem ví dụ câu lệnh trên Zalo"}</span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform ${showCommandsHelp ? "rotate-180" : ""}`}
            />
          </button>

          {showCommandsHelp && (
            <div className="mt-2.5 pt-2.5 border-t border-slate-200/70 dark:border-slate-700/60 grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-600 dark:text-slate-300">
              <span>
                <code className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                  /doanhthu
                </code>{" "}
                — Báo cáo doanh thu &amp; sĩ số
              </span>
              <span>
                <code className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                  /chuadong
                </code>{" "}
                — Học sinh chưa đóng học phí
              </span>
              <span>
                <code className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                  /tim &lt;Tên&gt;
                </code>{" "}
                — Xem hồ sơ &amp; Ví Giờ Học
              </span>
              <span>
                <code className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                  /dongtien &lt;Mã/Tên&gt;
                </code>{" "}
                — Gạch nợ &amp; cấp giờ ví
              </span>
              <span className="sm:col-span-2 text-slate-500 dark:text-slate-400 pt-1">
                Hoặc nhắn tự nhiên: &quot;Thêm bé Minh Anh môn Piano trình độ Vỡ lòng SĐT
                0901234567&quot;, &quot;Đổi SePay sang MBBank số TK ...&quot;
              </span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
