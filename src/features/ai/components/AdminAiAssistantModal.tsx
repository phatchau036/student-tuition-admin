"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Sparkles,
  X,
  Send,
  User,
  Copy,
  Check,
  RefreshCw,
  HelpCircle,
  BarChart3,
  BookOpen,
  MessageSquare,
} from "lucide-react";
import { useToast } from "@/components/ui/Toast";

/** Sinh ID duy nhất cho một tin nhắn chat (tách khỏi render để tránh impure call). */
function createChatId(prefix: "user" | "ai" | "err"): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

interface AdminAiAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
  schoolId?: string;
  schoolName?: string;
  adminName?: string;
  canViewRevenue?: boolean;
  canViewTuition?: boolean;
  onDataChanged?: () => void;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  requiresConfirmation?: boolean;
}

const DEFAULT_PROMPT_CHIPS = [
  {
    icon: BarChart3,
    label: "Doanh thu & ai chưa đóng?",
    query: "Doanh thu tháng này của trường là bao nhiêu và còn những ai chưa đóng tiền?",
    visibility: "revenue" as const,
  },
  {
    icon: BarChart3,
    label: "Ai chưa đóng học phí?",
    query: "Tháng này còn những học sinh nào chưa đóng tiền học phí?",
    visibility: "tuition_only" as const,
  },
  {
    icon: HelpCircle,
    label: "Lịch & chỗ trống lớp hôm nay",
    query: "Xem lịch học hôm nay và tình trạng sĩ số chỗ trống các lớp học hiện tại",
    visibility: "always" as const,
  },
  {
    icon: BookOpen,
    label: "Đơn nghỉ & việc chờ xử lý",
    query: "Kiểm tra các đơn xin nghỉ giáo viên, học bù và góp ý phụ huynh đang chờ xử lý",
    visibility: "always" as const,
  },
  {
    icon: MessageSquare,
    label: "Mẹo ra lệnh nhanh (/menu)",
    query: "/menu",
    visibility: "always" as const,
  },
];

function createWelcomeMessage(
  adminName: string,
  schoolName: string,
  canViewRevenue: boolean,
  canViewTuition: boolean
): ChatMessage {
  const queryLine = canViewRevenue
    ? "• Tra cứu & vận hành tức thì: Doanh thu, công nợ, giao dịch SePay, lớp học, lịch dạy..."
    : canViewTuition
      ? "• Tra cứu & vận hành tức thì: Học phí học sinh, công nợ chưa đóng, lớp học, lịch dạy..."
      : "• Tra cứu & vận hành tức thì: Học sinh, giáo viên, lớp học, lịch dạy, điểm danh & học bù...";
  return {
    id: "welcome",
    role: "assistant",
    content: `Xin chào ${adminName}! Em là Trợ Lý AI của ${schoolName}.\n\nEm có thể trực tiếp giúp anh/chị mọi nghiệp vụ tại cổng quản trị:\n${queryLine}\n• Thêm/sửa học sinh, giáo viên, lớp học, gói phí, trình độ, giờ mở cửa & gắn Zalo Chat ID.\n• Điểm danh, báo nghỉ, xếp/hoàn thành học bù, ghi nhận đóng tiền & nhắc học phí qua Zalo Bot.\n\nAnh/chị cần em thực hiện hoặc tra cứu điều gì hôm nay ạ?`,
    timestamp: new Date().toLocaleTimeString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
    }),
  };
}

export const AdminAiAssistantModal: React.FC<AdminAiAssistantModalProps> = ({
  isOpen,
  onClose,
  schoolId,
  schoolName = "Trung tâm",
  adminName = "Quản lý",
  canViewRevenue = true,
  canViewTuition = true,
  onDataChanged,
}) => {
  const { showToast } = useToast();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputMessage, setInputMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isReady, setIsReady] = useState<boolean | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto scroll to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  // Check AI ready status
  useEffect(() => {
    if (isOpen) {
      // eslint-disable-next-line react-hooks/immutability -- Hàm khai báo bằng function (được hoisting) gọi trong effect mount là an toàn; rule báo nhầm thứ tự khai báo.
      checkAiStatus();
      if (messages.length === 0) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- Khởi tạo/tải dữ liệu một lần khi mount; modal remount bằng `key` mỗi lần mở nên không đồng bộ theo prop.
        setMessages([createWelcomeMessage(adminName, schoolName, canViewRevenue, canViewTuition)]);
      }
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps -- Chỉ chạy khi mở modal; messages.length thay đổi sẽ reset hội thoại sai.
  }, [isOpen, adminName, schoolName]);

  async function checkAiStatus() {
    try {
      const token = typeof window !== "undefined" ? localStorage.getItem("admin_token") : null;
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(schoolId ? { "x-school-id": schoolId } : {}),
        },
        body: JSON.stringify({ action: "status", school_id: schoolId || undefined }),
      });
      const data = await res.json();
      setIsReady(Boolean(data.is_ready));
    } catch {
      setIsReady(false);
    }
  }

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputMessage).trim();
    if (!text || isLoading) return;

    const userMsg: ChatMessage = {
      id: createChatId("user"),
      role: "user",
      content: text,
      timestamp: new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputMessage("");
    setIsLoading(true);

    try {
      const historyPayload = messages
        .filter((m) => m.id !== "welcome")
        .slice(-10)
        .map((m) => ({ role: m.role, content: m.content }));

      const token = typeof window !== "undefined" ? localStorage.getItem("admin_token") : null;
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(schoolId ? { "x-school-id": schoolId } : {}),
        },
        body: JSON.stringify({
          action: "chat",
          school_id: schoolId || undefined,
          school_name: schoolName,
          message: text,
          history: historyPayload,
          sender_name: adminName,
        }),
      });

      const data = await res.json();
      const replyContent =
        data.answer || data.message || "Xin lỗi, em không thể xử lý câu trả lời lúc này.";

      if (data.mutated) {
        onDataChanged?.();
      }

      const aiMsg: ChatMessage = {
        id: createChatId("ai"),
        role: "assistant",
        content: replyContent,
        timestamp: new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }),
        requiresConfirmation: Boolean(data.requires_confirmation),
      };

      setMessages((prev) => [...prev, aiMsg]);
    } catch {
      const errorMsg: ChatMessage = {
        id: createChatId("err"),
        role: "assistant",
        content:
          "Không thể kết nối tới máy chủ Trợ lý AI. Vui lòng kiểm tra lại kết nối mạng hoặc thử lại sau ít giây.",
        timestamp: new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textArea = document.createElement("textarea");
      textArea.value = text;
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
    setCopiedId(id);
    showToast("Đã sao chép câu trả lời!", "success");
    setTimeout(() => setCopiedId(null), 2000);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-end sm:p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-3xl shadow-2xl w-full sm:w-[500px] h-[92vh] flex flex-col overflow-hidden animate-in slide-in-from-right duration-250">
        {/* HEADER */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-gradient-to-r from-purple-500/10 via-indigo-500/10 to-blue-500/10 dark:from-purple-950/30 dark:to-indigo-950/30 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-purple-600 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-purple-600/30">
              <Sparkles className="w-5 h-5 text-amber-300 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-black text-sm text-slate-900 dark:text-white">
                  Trợ Lý AI Quản Trị
                </h3>
                {isReady === true && (
                  <span
                    className="w-2 h-2 rounded-full bg-emerald-500 animate-ping"
                    title="AI sẵn sàng"
                  />
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {schoolName} • Phục vụ 24/7
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setMessages([
                  createWelcomeMessage(adminName, schoolName, canViewRevenue, canViewTuition),
                ]);
                const token =
                  typeof window !== "undefined" ? localStorage.getItem("admin_token") : null;
                void fetch("/api/ai/chat", {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json",
                    ...(token ? { Authorization: `Bearer ${token}` } : {}),
                    ...(schoolId ? { "x-school-id": schoolId } : {}),
                  },
                  body: JSON.stringify({ action: "reset", school_id: schoolId || undefined }),
                }).catch(() => {});
                showToast("Đã làm mới cuộc trò chuyện!", "info");
              }}
              className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              title="Xóa lịch sử chat"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {isReady === false && (
          <div className="px-4 py-2.5 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 font-medium">
            Trợ lý AI hiện chưa được kích hoạt hoặc kết nối AI đang ngoại tuyến. Vui lòng liên hệ kỹ
            thuật để kiểm tra cấu hình.
          </div>
        )}

        {/* CHAT MESSAGES BODY */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.map((m, idx) => {
            const isUser = m.role === "user";
            const showConfirmButtons =
              !isUser && Boolean(m.requiresConfirmation) && idx === messages.length - 1;

            return (
              <div
                key={m.id}
                className={`flex gap-2.5 ${isUser ? "flex-row-reverse" : "flex-row"}`}
              >
                {/* Avatar */}
                <div
                  className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 text-xs font-bold ${
                    isUser
                      ? "bg-indigo-600 text-white"
                      : "bg-gradient-to-br from-purple-600 to-indigo-600 text-white shadow-xs"
                  }`}
                >
                  {isUser ? (
                    <User className="w-3.5 h-3.5" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  )}
                </div>

                {/* Bubble */}
                <div className={`max-w-[85%] group ${isUser ? "text-right" : "text-left"}`}>
                  <div
                    className={`inline-block p-3.5 rounded-2xl text-xs leading-relaxed ${
                      isUser
                        ? "bg-indigo-600 text-white rounded-tr-xs"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 rounded-tl-xs whitespace-pre-line border border-slate-200/60 dark:border-slate-700/60"
                    }`}
                  >
                    {m.content}
                  </div>

                  {showConfirmButtons && (
                    <div className="flex items-center gap-2 mt-2">
                      <button
                        type="button"
                        disabled={isLoading}
                        onClick={() => handleSendMessage("OK")}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition cursor-pointer disabled:opacity-50"
                      >
                        ✅ OK, Xác nhận
                      </button>
                      <button
                        type="button"
                        disabled={isLoading}
                        onClick={() => handleSendMessage("Hủy")}
                        className="px-3 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-100 text-[11px] font-bold transition cursor-pointer disabled:opacity-50"
                      >
                        ❌ Hủy bỏ
                      </button>
                    </div>
                  )}

                  {/* Actions for Assistant */}
                  {!isUser && (
                    <div className="flex items-center gap-2 mt-1 px-1 text-[10px] text-slate-400">
                      <span>{m.timestamp}</span>
                      <button
                        type="button"
                        onClick={() => handleCopy(m.id, m.content)}
                        className="hover:text-slate-700 dark:hover:text-slate-200 flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition cursor-pointer"
                        title="Sao chép nội dung"
                      >
                        {copiedId === m.id ? (
                          <Check className="w-3 h-3 text-emerald-500" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>{copiedId === m.id ? "Đã copy" : "Copy"}</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {/* Typing Indicator */}
          {isLoading && (
            <div className="flex gap-2.5">
              <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-purple-600 to-indigo-600 text-white flex items-center justify-center shrink-0">
                <Sparkles className="w-3.5 h-3.5 text-amber-300 animate-spin" />
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800 rounded-tl-xs border border-slate-200/60 dark:border-slate-700/60 flex items-center gap-1.5 text-xs text-slate-500">
                <span className="w-2 h-2 rounded-full bg-purple-500 animate-bounce" />
                <span className="w-2 h-2 rounded-full bg-indigo-500 animate-bounce delay-100" />
                <span className="w-2 h-2 rounded-full bg-blue-500 animate-bounce delay-200" />
                <span className="ml-1 text-[11px] font-semibold">AI đang tra cứu dữ liệu...</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* PROMPT CHIPS */}
        <div className="px-3 pt-2 pb-1 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-950/30 overflow-x-auto scrollbar-none flex items-center gap-1.5">
          {DEFAULT_PROMPT_CHIPS.filter((c) => {
            if (c.visibility === "revenue") return canViewRevenue;
            if (c.visibility === "tuition_only") return !canViewRevenue && canViewTuition;
            return true;
          }).map((chip, idx) => {
            const IconComponent = chip.icon;
            return (
              <button
                key={idx}
                type="button"
                disabled={isLoading || isReady === false}
                onClick={() => handleSendMessage(chip.query)}
                className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-lg bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-purple-400 dark:hover:border-purple-500 transition shrink-0 shadow-2xs cursor-pointer active:scale-95 disabled:opacity-50"
              >
                <IconComponent className="w-3 h-3 text-purple-600 dark:text-purple-400" />
                <span>{chip.label}</span>
              </button>
            );
          })}
        </div>

        {/* INPUT FORM */}
        <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-1.5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              placeholder="Ra lệnh hoặc hỏi bất kỳ nghiệp vụ quản trị nào..."
              disabled={isLoading}
              className="flex-1 px-4 py-2.5 text-xs font-semibold rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-purple-500 transition"
            />
            <button
              type="submit"
              disabled={isLoading || !inputMessage.trim()}
              className="p-2.5 rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md shadow-purple-600/30 hover:opacity-95 transition disabled:opacity-40 cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>

          <p className="text-[10px] text-center text-slate-400">
            📱 Mẹo: Bạn cũng có thể nhắn tin hỏi trực tiếp các câu này cho <strong>Zalo Bot</strong>{" "}
            trên điện thoại!
          </p>
        </div>
      </div>
    </div>
  );
};
