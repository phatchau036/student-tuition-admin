"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { isLocalhostUrl } from "@/lib/zaloBotPayload";
import { createLogger } from "@/lib/logger";
import type { RecentZaloChat } from "../components/tabs/ZaloBotTab";

const log = createLogger("settings/useZaloBotSettings");

interface UseZaloBotSettingsParams {
  isOpen: boolean;
  isZaloTabActive: boolean;
  schoolId?: string;
  zaloBotToken: string;
  zaloBotName: string;
  zaloAdminChatId: string;
  getRequestHeaders: () => Record<string, string>;
  onBotNameAutoDetected: (name: string) => void;
  onZaloPersisted: (patch: {
    zaloBotToken?: string;
    zaloBotName?: string;
    zaloAdminChatId?: string;
  }) => void;
  showToast: (message: string, type: "success" | "error" | "info") => void;
}

/** Quản lý toàn bộ thao tác kết nối, Webhook và Local Poller cho Zalo Bot & Trợ lý AI. */
export function useZaloBotSettings({
  isOpen,
  isZaloTabActive,
  schoolId,
  zaloBotToken,
  zaloBotName,
  zaloAdminChatId,
  getRequestHeaders,
  onBotNameAutoDetected,
  onZaloPersisted,
  showToast,
}: UseZaloBotSettingsParams) {
  const [zaloBotAccountName, setZaloBotAccountName] = useState("");
  const [isTestingBot, setIsTestingBot] = useState(false);
  const [isSettingWebhook, setIsSettingWebhook] = useState(false);
  const [isCheckingWebhook, setIsCheckingWebhook] = useState(false);
  const [isDeletingWebhook, setIsDeletingWebhook] = useState(false);
  const [webhookInfoUrl, setWebhookInfoUrl] = useState<string | null>(null);
  const [webhookConflictHint, setWebhookConflictHint] = useState(false);

  const [isFetchingUpdates, setIsFetchingUpdates] = useState(false);
  const [listenCountdown, setListenCountdown] = useState(0);
  const fetchUpdatesAbortRef = useRef<AbortController | null>(null);
  const [recentChatsList, setRecentChatsList] = useState<RecentZaloChat[]>([]);
  const [showRecentChatsModal, setShowRecentChatsModal] = useState(false);

  const [isSendingAdminTest, setIsSendingAdminTest] = useState(false);
  const [pollerRunning, setPollerRunning] = useState(false);
  const [pollerHandledCount, setPollerHandledCount] = useState(0);
  const [pollerLastError, setPollerLastError] = useState<string | null>(null);
  const [aiReadyForZalo, setAiReadyForZalo] = useState(false);
  const [isTogglingPoller, setIsTogglingPoller] = useState(false);

  const currentWebhookUrl = (() => {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "https://your-domain.com";
    if (schoolId && schoolId !== "school-default") {
      return `${origin}/api/zalo-bot/webhook?school_id=${encodeURIComponent(schoolId)}`;
    }
    return `${origin}/api/zalo-bot/webhook`;
  })();

  const isLocalEnv = isLocalhostUrl(currentWebhookUrl);

  useEffect(() => {
    return () => {
      fetchUpdatesAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!isOpen || !isZaloTabActive) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/zalo-bot", {
          method: "POST",
          headers: getRequestHeaders(),
          body: JSON.stringify({ action: "assistant_poller_status" }),
        });
        const data = await res.json();
        if (cancelled || !data.success || !data.data) return;
        setPollerRunning(Boolean(data.data.running));
        setPollerHandledCount(Number(data.data.handled_count || 0));
        setPollerLastError(data.data.last_error ? String(data.data.last_error) : null);
        setAiReadyForZalo(Boolean(data.data.ai_ready));
      } catch (err) {
        log.debug("Bỏ qua lỗi mạng tạm thời khi kiểm tra trạng thái Zalo Poller", { error: err });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isOpen, isZaloTabActive, schoolId, getRequestHeaders]);

  const handleCopyWebhookUrl = useCallback(
    (url: string) => {
      navigator.clipboard.writeText(url);
      showToast("Đã sao chép URL vào bộ nhớ tạm!", "success");
    },
    [showToast]
  );

  const handleTestBotConnection = useCallback(async () => {
    const trimmedToken = zaloBotToken.trim();
    if (!trimmedToken) {
      showToast("Vui lòng nhập Zalo Bot Token trước khi kiểm tra!", "error");
      return;
    }
    try {
      setIsTestingBot(true);
      const res = await fetch("/api/zalo-bot", {
        method: "POST",
        headers: getRequestHeaders(),
        body: JSON.stringify({
          action: "test_connection",
          bot_token: trimmedToken,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(`${data.message} (Đã tự động lưu Bot Token)`, "success");
        const detectedName = String(
          data.data?.display_name ||
            data.data?.first_name ||
            data.data?.username ||
            data.data?.account_name ||
            ""
        ).trim();
        if (detectedName) {
          onBotNameAutoDetected(detectedName);
        }
        if (data.data?.account_name) {
          setZaloBotAccountName(String(data.data.account_name));
        }
        onZaloPersisted({
          zaloBotToken: trimmedToken,
          ...(detectedName ? { zaloBotName: detectedName } : {}),
        });
      } else {
        showToast(data.message || "Không thể kết nối tới Zalo Bot!", "error");
      }
    } catch {
      showToast("Lỗi kết nối tới máy chủ API!", "error");
    } finally {
      setIsTestingBot(false);
    }
  }, [zaloBotToken, getRequestHeaders, onBotNameAutoDetected, onZaloPersisted, showToast]);

  const handleAutoSetWebhook = useCallback(async () => {
    const trimmedToken = zaloBotToken.trim();
    if (!trimmedToken) {
      showToast("Vui lòng nhập Zalo Bot Token trước!", "error");
      return;
    }
    if (isLocalhostUrl(currentWebhookUrl)) {
      showToast(
        "Bạn đang chạy trên Localhost nên không cần kích hoạt Webhook. Hãy nhắn 'Hi' cho Bot rồi bấm 'Lấy Chat ID tự động'!",
        "info"
      );
      return;
    }
    try {
      setIsSettingWebhook(true);
      const res = await fetch("/api/zalo-bot", {
        method: "POST",
        headers: getRequestHeaders(),
        body: JSON.stringify({
          action: "set_webhook",
          bot_token: trimmedToken,
          webhook_url: currentWebhookUrl,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast("Đã kích hoạt Webhook thành công với Zalo Bot!", "success");
        setWebhookInfoUrl(currentWebhookUrl);
        setWebhookConflictHint(false);
      } else {
        showToast(data.message || "Không thể kích hoạt Webhook!", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ khi kích hoạt Webhook!", "error");
    } finally {
      setIsSettingWebhook(false);
    }
  }, [zaloBotToken, currentWebhookUrl, getRequestHeaders, showToast]);

  const handleCheckWebhookInfo = useCallback(async () => {
    const trimmedToken = zaloBotToken.trim();
    if (!trimmedToken) {
      showToast("Vui lòng nhập Zalo Bot Token trước!", "error");
      return;
    }
    try {
      setIsCheckingWebhook(true);
      const res = await fetch("/api/zalo-bot", {
        method: "POST",
        headers: getRequestHeaders(),
        body: JSON.stringify({
          action: "get_webhook_info",
          bot_token: trimmedToken,
        }),
      });
      const data = await res.json();
      if (data.success) {
        const registeredUrl = typeof data.data?.url === "string" ? data.data.url.trim() : "";
        setWebhookInfoUrl(registeredUrl);
        if (registeredUrl) {
          showToast(`Bot đang gắn Webhook: ${registeredUrl}`, "info");
        } else {
          setWebhookConflictHint(false);
          showToast(
            "Bot hiện chưa gắn Webhook nào — sẵn sàng lấy Chat ID trực tiếp trên Localhost!",
            "success"
          );
        }
      } else {
        showToast(data.message || "Không thể kiểm tra trạng thái Webhook!", "error");
      }
    } catch {
      showToast("Lỗi kết nối khi kiểm tra Webhook!", "error");
    } finally {
      setIsCheckingWebhook(false);
    }
  }, [zaloBotToken, getRequestHeaders, showToast]);

  const handleDeleteWebhook = useCallback(async () => {
    const trimmedToken = zaloBotToken.trim();
    if (!trimmedToken) {
      showToast("Vui lòng nhập Zalo Bot Token trước!", "error");
      return;
    }
    try {
      setIsDeletingWebhook(true);
      const res = await fetch("/api/zalo-bot", {
        method: "POST",
        headers: getRequestHeaders(),
        body: JSON.stringify({
          action: "delete_webhook",
          bot_token: trimmedToken,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setWebhookInfoUrl("");
        setWebhookConflictHint(false);
        showToast(data.message || "Đã tắt Webhook cũ thành công!", "success");
      } else {
        showToast(data.message || "Không thể tắt Webhook!", "error");
      }
    } catch {
      showToast("Lỗi kết nối khi tắt Webhook!", "error");
    } finally {
      setIsDeletingWebhook(false);
    }
  }, [zaloBotToken, getRequestHeaders, showToast]);

  const handleCancelFetchRecentChats = useCallback(() => {
    fetchUpdatesAbortRef.current?.abort();
  }, []);

  const handleFetchRecentChats = useCallback(async () => {
    const trimmedToken = zaloBotToken.trim();
    if (!trimmedToken) {
      showToast("Vui lòng nhập Zalo Bot Token trước!", "error");
      return;
    }
    fetchUpdatesAbortRef.current?.abort();
    const controller = new AbortController();
    fetchUpdatesAbortRef.current = controller;

    setIsFetchingUpdates(true);
    setListenCountdown(25);
    const countdownTimer = window.setInterval(() => {
      setListenCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    try {
      const res = await fetch("/api/zalo-bot", {
        method: "POST",
        headers: getRequestHeaders(),
        signal: controller.signal,
        body: JSON.stringify({
          action: "get_updates",
          bot_token: trimmedToken,
          wait_seconds: 25,
        }),
      });
      const data = await res.json();

      if (data.bot_info?.account_name) {
        setZaloBotAccountName(String(data.bot_info.account_name));
      }
      if (data.bot_info?.display_name && !zaloBotName) {
        onBotNameAutoDetected(String(data.bot_info.display_name));
      }
      if (data.webhook_conflict) {
        setWebhookConflictHint(true);
      } else if (data.success) {
        setWebhookConflictHint(false);
      }

      if (data.success && Array.isArray(data.recent_chats)) {
        setRecentChatsList(data.recent_chats);
        if (data.recent_chats.length === 0) {
          showToast(
            data.message ||
              "Hết thời gian chờ nhưng chưa thấy tin nhắn mới. Hãy bấm 'Lấy Chat ID tự động' TRƯỚC rồi nhắn 'Hi' cho Bot ngay lúc đang lắng nghe!",
            "info"
          );
        } else {
          setShowRecentChatsModal(true);
        }
      } else {
        showToast(data.message || "Không thể lấy tin nhắn từ Bot", "error");
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === "AbortError") {
        showToast("Đã dừng lắng nghe tin nhắn Bot.", "info");
      } else {
        showToast("Lỗi kết nối máy chủ Zalo Bot!", "error");
      }
    } finally {
      window.clearInterval(countdownTimer);
      setListenCountdown(0);
      fetchUpdatesAbortRef.current = null;
      setIsFetchingUpdates(false);
    }
  }, [zaloBotToken, zaloBotName, getRequestHeaders, onBotNameAutoDetected, showToast]);

  const handleTestAdminMessage = useCallback(async () => {
    if (!zaloAdminChatId.trim()) {
      showToast("Vui lòng nhập Zalo Chat ID của Admin trước khi thử!", "error");
      return;
    }
    if (!zaloBotToken.trim()) {
      showToast("Vui lòng nhập Zalo Bot Token trước!", "error");
      return;
    }
    try {
      setIsSendingAdminTest(true);
      const res = await fetch("/api/zalo-bot", {
        method: "POST",
        headers: getRequestHeaders(),
        body: JSON.stringify({
          action: "test_admin_message",
          bot_token: zaloBotToken.trim(),
          admin_chat_id: zaloAdminChatId.trim(),
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(data.message, "success");
      } else {
        showToast(data.message || "Gửi thử thất bại!", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ Zalo Bot!", "error");
    } finally {
      setIsSendingAdminTest(false);
    }
  }, [zaloAdminChatId, zaloBotToken, getRequestHeaders, showToast]);

  const handleToggleZaloAssistantPoller = useCallback(async () => {
    if (!pollerRunning) {
      if (!zaloBotToken.trim()) {
        showToast("Vui lòng nhập Zalo Bot Token trước!", "error");
        return;
      }
      if (!zaloAdminChatId.trim()) {
        showToast("Vui lòng lấy hoặc nhập Zalo Chat ID của Admin trước!", "error");
        return;
      }
    }
    try {
      setIsTogglingPoller(true);
      const action = pollerRunning ? "stop_assistant_poller" : "start_assistant_poller";
      const res = await fetch("/api/zalo-bot", {
        method: "POST",
        headers: getRequestHeaders(),
        body: JSON.stringify({
          action,
          bot_token: zaloBotToken.trim(),
          admin_chat_id: zaloAdminChatId.trim(),
        }),
      });
      const data = await res.json();
      if (data.webhook_conflict) {
        setWebhookConflictHint(true);
      }
      if (data.data) {
        setPollerRunning(Boolean(data.data.running));
        setPollerHandledCount(Number(data.data.handled_count || 0));
        setPollerLastError(data.data.last_error ? String(data.data.last_error) : null);
        setAiReadyForZalo(Boolean(data.data.ai_ready));
      } else if (action === "stop_assistant_poller" && data.success) {
        setPollerRunning(false);
      }

      if (data.success) {
        showToast(data.message, "success");
        setWebhookConflictHint(false);
        if (action === "start_assistant_poller") {
          onZaloPersisted({
            zaloBotToken: zaloBotToken.trim(),
            zaloAdminChatId: zaloAdminChatId.trim(),
          });
        }
      } else {
        showToast(data.message || "Không thể thay đổi trạng thái Trợ lý Zalo!", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ khi điều khiển Trợ lý Zalo!", "error");
    } finally {
      setIsTogglingPoller(false);
    }
  }, [pollerRunning, zaloBotToken, zaloAdminChatId, getRequestHeaders, onZaloPersisted, showToast]);

  return {
    zaloBotAccountName,
    isTestingBot,
    isSettingWebhook,
    isCheckingWebhook,
    isDeletingWebhook,
    webhookInfoUrl,
    webhookConflictHint,
    isFetchingUpdates,
    listenCountdown,
    recentChatsList,
    showRecentChatsModal,
    setShowRecentChatsModal,
    isSendingAdminTest,
    pollerRunning,
    pollerHandledCount,
    pollerLastError,
    aiReadyForZalo,
    isTogglingPoller,
    currentWebhookUrl,
    isLocalEnv,
    handleCopyWebhookUrl,
    handleTestBotConnection,
    handleAutoSetWebhook,
    handleCheckWebhookInfo,
    handleDeleteWebhook,
    handleFetchRecentChats,
    handleCancelFetchRecentChats,
    handleTestAdminMessage,
    handleToggleZaloAssistantPoller,
  };
}
