"use client";

import { useState } from "react";
import type { ReconciliationMode } from "@/lib/types";
import {
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  Eye,
  EyeOff,
  QrCode,
  RefreshCw,
} from "lucide-react";

const POPULAR_VN_BANKS = [
  "MBBank",
  "Vietcombank",
  "Techcombank",
  "ACB",
  "BIDV",
  "VietinBank",
  "TPBank",
  "VPBank",
  "Sacombank",
  "VIB",
  "OCB",
];

interface ReconciliationTabProps {
  reconciliationMode: ReconciliationMode;
  onReconciliationModeChange: (mode: ReconciliationMode) => void;
  sepayApiKey: string;
  onSepayApiKeyChange: (val: string) => void;
  sepayPrefix: string;
  onSepayPrefixChange: (val: string) => void;
  sepayAccountNumber: string;
  onSepayAccountNumberChange: (val: string) => void;
  sepayBankName: string;
  onSepayBankNameChange: (val: string) => void;
  isSimulatingSepay: boolean;
  onSimulateSepay: () => void;
  onCopyWebhookUrl: (url: string) => void;
}

/** Tab 3: Thanh toán & SePay (Tài khoản VietQR & Đối soát tự động SePay Webhook). */
export function ReconciliationTab({
  reconciliationMode,
  onReconciliationModeChange,
  sepayApiKey,
  onSepayApiKeyChange,
  sepayPrefix,
  onSepayPrefixChange,
  sepayAccountNumber,
  onSepayAccountNumberChange,
  sepayBankName,
  onSepayBankNameChange,
  isSimulatingSepay,
  onSimulateSepay,
  onCopyWebhookUrl,
}: ReconciliationTabProps) {
  const [showApiKey, setShowApiKey] = useState(false);

  const isBankConfigured = Boolean(sepayBankName.trim() && sepayAccountNumber.trim());
  const isAutoMode = reconciliationMode === "auto";
  const normalizedPrefix = sepayPrefix.trim().toUpperCase() || "HP";

  return (
    <div className="space-y-5 w-full">
      {/* Card 1: Tài khoản ngân hàng & VietQR */}
      <section className="p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <QrCode className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>Tài khoản ngân hàng &amp; VietQR</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Thông tin nhận học phí hiển thị trên mã VietQR và tin nhắn nhắc học phí gửi phụ huynh.
            </p>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${
              isBankConfigured
                ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800"
                : "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700"
            }`}
          >
            {isBankConfigured && <CheckCircle2 className="w-3.5 h-3.5" />}
            <span>{isBankConfigured ? "Sẵn sàng VietQR" : "Chưa cấu hình"}</span>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div>
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300 block mb-1">
              Tên ngân hàng
            </label>
            <input
              type="text"
              list="vn-banks-list"
              value={sepayBankName}
              onChange={(e) => onSepayBankNameChange(e.target.value)}
              placeholder="VD: Vietcombank, MBBank..."
              className="w-full px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 focus:bg-white dark:focus:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500 min-h-[42px]"
            />
            <datalist id="vn-banks-list">
              {POPULAR_VN_BANKS.map((bank) => (
                <option key={bank} value={bank} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300 block mb-1">
              Số tài khoản nhận tiền
            </label>
            <input
              type="text"
              value={sepayAccountNumber}
              onChange={(e) => onSepayAccountNumberChange(e.target.value)}
              placeholder="VD: 1017588888"
              className="w-full px-3 py-2 text-xs font-mono font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 focus:bg-white dark:focus:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500 min-h-[42px]"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300 block mb-1">
              Tiền tố nội dung CK
            </label>
            <input
              type="text"
              value={sepayPrefix}
              onChange={(e) => onSepayPrefixChange(e.target.value.toUpperCase())}
              placeholder="HP"
              className="w-full px-3 py-2 text-xs font-mono font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 focus:bg-white dark:focus:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500 min-h-[42px]"
            />
          </div>
        </div>

        <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-slate-500 dark:text-slate-400">
            Nội dung chuyển khoản mẫu trên VietQR:
          </span>
          <code className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono font-semibold text-indigo-600 dark:text-indigo-400">
            {normalizedPrefix} HS001
          </code>
        </div>
      </section>

      {/* Card 2: Đối soát tự động SePay Webhook */}
      <section className="p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
        <div className="flex items-start sm:items-center justify-between gap-4">
          <div className="space-y-0.5">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Đối soát tự động qua SePay Webhook</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isAutoMode
                ? "Hệ thống tự động khớp mã học sinh hoặc SĐT từ biến động số dư ngân hàng để gạch nợ tức thì."
                : "Đang bật chế độ Thủ công — Admin tự bấm xác nhận đã đóng tiền trên bảng học viên."}
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={isAutoMode}
            aria-label="Bật đối soát tự động SePay Webhook"
            onClick={() => onReconciliationModeChange(isAutoMode ? "manual" : "auto")}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
              isAutoMode ? "bg-emerald-600" : "bg-slate-300 dark:bg-slate-700"
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                isAutoMode ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </div>

        {isAutoMode && (
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  Webhook URL (dán vào SePay Platform)
                </span>
                <div className="flex items-center gap-3">
                  <a
                    href="https://docs.sepay.vn/tich-hop-webhooks.html"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400"
                  >
                    <span>Hướng dẫn SePay</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      const origin =
                        typeof window !== "undefined"
                          ? window.location.origin
                          : "https://your-domain.com";
                      onCopyWebhookUrl(`${origin}/api/sepay/webhook`);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Sao chép</span>
                  </button>
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 font-mono text-xs text-slate-700 dark:text-slate-300 break-all select-all">
                {typeof window !== "undefined"
                  ? `${window.location.origin}/api/sepay/webhook`
                  : "https://your-domain.com/api/sepay/webhook"}
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300 block mb-1">
                SePay API Key (Authentication Header)
              </label>
              <div className="relative max-w-md">
                <input
                  type={showApiKey ? "text" : "password"}
                  value={sepayApiKey}
                  onChange={(e) => onSepayApiKeyChange(e.target.value)}
                  placeholder="Nhập nếu bạn bật xác thực API Key trên SePay..."
                  className="w-full pl-3.5 pr-10 py-2 text-xs font-mono font-medium rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 focus:bg-white dark:focus:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500 min-h-[42px]"
                />
                <button
                  type="button"
                  onClick={() => setShowApiKey((prev) => !prev)}
                  className="absolute right-2.5 top-2.5 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  aria-label={showApiKey ? "Ẩn API Key" : "Hiện API Key"}
                >
                  {showApiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Gửi một giao dịch mẫu vào endpoint để kiểm tra khả năng nhận Webhook.
              </span>
              <button
                type="button"
                onClick={onSimulateSepay}
                disabled={isSimulatingSepay}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/70 transition shrink-0 cursor-pointer disabled:opacity-50 min-h-[40px]"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSimulatingSepay ? "animate-spin" : ""}`} />
                <span>{isSimulatingSepay ? "Đang kiểm thử..." : "Thử nghiệm Webhook"}</span>
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
