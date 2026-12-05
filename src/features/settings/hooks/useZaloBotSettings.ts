"use client";

import { useState, useEffect, useCallback } from "react";
import { isLocalhostUrl } from "@/lib/zaloBotPayload";
import { createLogger } from "@/lib/logger";

const log = createLogger("settings/useZaloBotSettings");

interface UseZaloBotSettingsParams {
  isOpen: boolean;
  isZaloTabActive: boolean;
  schoolId?: string;
  zaloBotToken: string;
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
        "Môi trường hiện tại không phải HTTPS công khai nên dùng chế độ Polling: hãy bấm 'Bật Trợ lý Zalo' để lắng nghe và tự gửi Chat ID!",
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
        onZaloPersisted({ zaloBotToken: trimmedToken });
      } else {
        showToast(data.message || "Không thể kích hoạt Webhook!", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ khi kích hoạt Webhook!", "error");
    } finally {
      setIsSettingWebhook(false);
    }
  }, [zaloBotToken, currentWebhookUrl, getRequestHeaders, onZaloPersisted, showToast]);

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

  const handleTestAdminMessage = useCallback(async () => {
    const cleanChatId = zaloAdminChatId.trim();
    const cleanToken = zaloBotToken.trim();
    if (!cleanChatId) {
      showToast("Vui lòng nhập Zalo Chat ID của Admin trước khi thử!", "error");
      return;
    }
    if (!cleanToken) {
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
          bot_token: cleanToken,
          admin_chat_id: cleanChatId,
        }),
      });
      const data = await res.json();
      if (data.success) {
        onZaloPersisted({ zaloBotToken: cleanToken, zaloAdminChatId: cleanChatId });
        showToast(data.message, "success");
      } else {
        showToast(data.message || "Gửi thử thất bại!", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ Zalo Bot!", "error");
    } finally {
      setIsSendingAdminTest(false);
    }
  }, [zaloAdminChatId, zaloBotToken, getRequestHeaders, onZaloPersisted, showToast]);

  const handleToggleZaloAssistantPoller = useCallback(async () => {
    const cleanToken = zaloBotToken.trim();
    const cleanChatId = zaloAdminChatId.trim();
    if (!pollerRunning && !cleanToken) {
      showToast("Vui lòng nhập Zalo Bot Token trước!", "error");
      return;
    }
    try {
      setIsTogglingPoller(true);
      const action = pollerRunning ? "stop_assistant_poller" : "start_assistant_poller";
      const res = await fetch("/api/zalo-bot", {
        method: "POST",
        headers: getRequestHeaders(),
        body: JSON.stringify({
          action,
          bot_token: cleanToken,
          ...(cleanChatId ? { admin_chat_id: cleanChatId } : {}),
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
            zaloBotToken: cleanToken,
            ...(cleanChatId ? { zaloAdminChatId: cleanChatId } : {}),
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
    handleTestAdminMessage,
    handleToggleZaloAssistantPoller,
  };
}
