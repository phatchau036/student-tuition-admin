"use client";

import React from "react";
import { MonthFormat, DbRow, StudentPayment } from "@/lib/types";
import { formatVND, formatMonthDisplay } from "@/lib/tuition";
import { buildSepayTransferContent, buildVietQrImageUrl } from "@/lib/sepayWebhookParser";
import { createLogger } from "@/lib/logger";
import { StudentData } from "./parentTypes";
import { CreditCard, CheckCircle2, AlertCircle, QrCode, Copy, ExternalLink } from "lucide-react";

const log = createLogger("ui/ParentTuitionTab");

interface ParentTuitionTabProps {
  activeStudent: StudentData;
  monthFormat: MonthFormat;
  bankInfo: {
    bank_name: string;
    account_number: string;
    prefix: string;
    is_configured?: boolean;
    reconciliation_mode?: string;
  };
  onCopyText: (value: string, successMessage: string) => void;
  onOpenReceipt: (record: StudentPayment) => void;
}

export const ParentTuitionTab: React.FC<ParentTuitionTabProps> = ({
  activeStudent,
  monthFormat,
  bankInfo,
  onCopyText,
  onOpenReceipt,
}) => {
  const isFullyPaid = Boolean(
    activeStudent.is_paid &&
    !(activeStudent.previous_debt_amount && activeStudent.previous_debt_amount > 0)
  );
  const effectiveAmount =
    activeStudent.is_overdue && activeStudent.total_tuition_due
      ? activeStudent.total_tuition_due
      : activeStudent.current_tuition;
  const transferContent = buildSepayTransferContent({
    prefix: bankInfo.prefix || "HP",
    studentCodeOrPhone: activeStudent.student_code || activeStudent.phone || "",
    month: activeStudent.current_month,
    includeMonth: !activeStudent.is_overdue,
  });
  const vietQrUrl = buildVietQrImageUrl({
    bankName: bankInfo.bank_name,
    accountNumber: bankInfo.account_number,
    amount: effectiveAmount,
    addInfo: transferContent,
    accountName: activeStudent.school_name || "TRUNG TAM",
  });

  return (
    <div className="space-y-3.5 ui-fade-in">
      <div
        className={`p-5 rounded-2xl border shadow-xs transition space-y-4 ${
          isFullyPaid
            ? "bg-white dark:bg-slate-900 border-emerald-200/80 dark:border-emerald-800/60"
            : activeStudent.is_overdue
              ? "bg-white dark:bg-slate-900 border-rose-200/80 dark:border-rose-800/70"
              : "bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                isFullyPaid
                  ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400"
                  : "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400"
              }`}
            >
              <CreditCard className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Học Phí {formatMonthDisplay(activeStudent.current_month, monthFormat)}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {activeStudent.tuition_package_name
                  ? `Gói: ${activeStudent.tuition_package_name}`
                  : "Học phí chuẩn hàng tháng"}
              </p>
            </div>
          </div>

          {isFullyPaid ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Đã thanh toán
            </span>
          ) : (
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                activeStudent.is_overdue
                  ? "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800/70"
                  : "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800/70"
              }`}
            >
              <AlertCircle className="w-3.5 h-3.5" />
              {activeStudent.is_overdue
                ? activeStudent.is_paid
                  ? `Còn nợ ${activeStudent.unpaid_months_count || 1} tháng cũ`
                  : `Nợ ${activeStudent.unpaid_months_count} tháng`
                : "Chờ thanh toán"}
            </span>
          )}
        </div>

        {/* Financial Breakdown */}
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 space-y-2 text-xs">
          <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
            <span>
              {activeStudent.tuition_package_name
                ? `Gói học phí (${activeStudent.tuition_package_name})`
                : "Học phí chuẩn"}
              :
            </span>
            <span className="font-semibold text-slate-900 dark:text-white tabular-nums">
              {formatVND(
                activeStudent.tuition_base_amount ??
                  (activeStudent.standard_tuition !== undefined
                    ? activeStudent.standard_tuition - (activeStudent.level_surcharge || 0)
                    : activeStudent.current_tuition)
              )}
            </span>
          </div>

          {activeStudent.level_surcharge && activeStudent.level_surcharge > 0 ? (
            <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400 font-medium">
              <span>+ Phụ thu Level ({activeStudent.level_name}):</span>
              <span className="font-semibold tabular-nums">
                +{formatVND(activeStudent.level_surcharge)}
              </span>
            </div>
          ) : null}

          {activeStudent.is_discount_enabled && activeStudent.discount_percent ? (
            <div className="flex items-center justify-between text-amber-600 dark:text-amber-400 font-medium">
              <span>- Chiết khấu ({activeStudent.discount_reason || "Ưu đãi"}):</span>
              <span>-{activeStudent.discount_percent}%</span>
            </div>
          ) : null}

          {(() => {
            let items: DbRow[] = [];
            try {
              const parsed = JSON.parse(activeStudent.override_items_json || "[]");
              if (Array.isArray(parsed)) items = parsed;
            } catch (err) {
              log.debug("Bỏ qua lỗi đọc JSON điều chỉnh học phí", { error: err });
            }
            const ovNote = activeStudent.override_note?.trim() || "";
            if (items.length > 0) {
              const autoNote = items
                .map(
                  (i: DbRow) =>
                    `${i.type === "add" ? "+" : "-"}${formatVND(Number(i.amount) || 0)} (${String(i.name || "")})`
                )
                .join(", ");
              const showExtraNote = Boolean(ovNote && ovNote !== autoNote);
              return (
                <>
                  {items.map((it: DbRow, idx: number) => (
                    <div
                      key={it.id || idx}
                      className={`flex items-center justify-between text-xs font-medium pl-2 border-l-2 ${
                        it.type === "add"
                          ? "border-amber-400 text-amber-700 dark:text-amber-400"
                          : "border-indigo-400 text-indigo-700 dark:text-indigo-400"
                      }`}
                    >
                      <span>
                        {it.type === "add" ? "+" : "-"} {it.name}:
                      </span>
                      <span className="tabular-nums">
                        {it.type === "add" ? "+" : "-"}
                        {formatVND(it.amount)}
                      </span>
                    </div>
                  ))}
                  {showExtraNote && (
                    <div className="text-[11px] italic text-amber-700 dark:text-amber-400 pl-2">
                      Ghi chú: {ovNote}
                    </div>
                  )}
                </>
              );
            }
            if (activeStudent.is_override) {
              const diff = activeStudent.current_tuition - activeStudent.standard_tuition;
              return (
                <div
                  className={`flex items-center justify-between text-xs font-medium pl-2 border-l-2 ${
                    diff >= 0
                      ? "border-amber-400 text-amber-700 dark:text-amber-400"
                      : "border-indigo-400 text-indigo-700 dark:text-indigo-400"
                  }`}
                >
                  <span>Điều chỉnh tháng ({ovNote || "Tùy chỉnh riêng"}):</span>
                  <span className="tabular-nums">
                    {diff >= 0 ? "+" : "-"}
                    {formatVND(Math.abs(diff))}
                  </span>
                </div>
              );
            }
            return null;
          })()}

          {activeStudent.is_paid &&
          activeStudent.previous_debt_amount &&
          activeStudent.previous_debt_amount > 0 ? (
            <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400 font-medium">
              <span>- Đã đóng kỳ này:</span>
              <span className="tabular-nums">-{formatVND(activeStudent.current_tuition)}</span>
            </div>
          ) : null}

          {activeStudent.is_overdue && activeStudent.previous_debt_amount ? (
            <div className="flex items-center justify-between text-rose-600 dark:text-rose-400 font-semibold border-t border-slate-200 dark:border-slate-700 pt-2">
              <span>
                Nợ tích lũy (
                {activeStudent.is_paid
                  ? Math.max(1, activeStudent.unpaid_months_count || 1)
                  : Math.max(1, (activeStudent.unpaid_months_count || 2) - 1)}{" "}
                tháng trước):
              </span>
              <span className="tabular-nums">+{formatVND(activeStudent.previous_debt_amount)}</span>
            </div>
          ) : null}

          <div className="flex items-center justify-between font-bold text-sm pt-2 border-t border-slate-200 dark:border-slate-700">
            <span className="text-slate-900 dark:text-white">Tổng số tiền cần nộp:</span>
            <span
              className={`tabular-nums ${
                activeStudent.is_paid && !activeStudent.previous_debt_amount
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-rose-600 dark:text-rose-400"
              }`}
            >
              {activeStudent.is_paid && !activeStudent.previous_debt_amount
                ? "0 đ (Đã hoàn tất)"
                : activeStudent.is_overdue && activeStudent.total_tuition_due
                  ? formatVND(activeStudent.total_tuition_due)
                  : formatVND(activeStudent.current_tuition)}
            </span>
          </div>
        </div>

        {/* VietQR or Receipt */}
        {!isFullyPaid && (
          <div className="space-y-3">
            {bankInfo.account_number && bankInfo.bank_name ? (
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 flex flex-col sm:flex-row items-center gap-4">
                {vietQrUrl && (
                  <div className="w-32 h-32 rounded-xl bg-white p-1.5 border border-slate-200 shrink-0 flex items-center justify-center">
                    {/* eslint-disable-next-line @next/next/no-img-element -- Ảnh QR sinh động từ VietQR, không thể tối ưu qua next/image. */}
                    <img
                      src={vietQrUrl}
                      alt="Mã QR Chuyển Khoản Học Phí"
                      className="w-full h-full object-contain"
                    />
                  </div>
                )}

                <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300 flex-1 w-full">
                  <p className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <QrCode className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    <span>Quét mã VietQR chuyển khoản</span>
                  </p>
                  <div className="flex items-center justify-between bg-white dark:bg-slate-900 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700">
                    <span>
                      Ngân hàng:{" "}
                      <strong className="text-slate-900 dark:text-white uppercase">
                        {bankInfo.bank_name}
                      </strong>
                    </span>
                  </div>

                  <div className="flex items-center justify-between bg-white dark:bg-slate-900 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700">
                    <span>
                      STK:{" "}
                      <strong className="text-slate-900 dark:text-white font-mono">
                        {bankInfo.account_number}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => onCopyText(bankInfo.account_number, "Đã copy số tài khoản!")}
                      className="min-h-[36px] px-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 flex items-center gap-1 rounded-lg hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between bg-white dark:bg-slate-900 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 gap-2">
                    <span className="truncate">
                      Cú pháp:{" "}
                      <strong className="text-indigo-600 dark:text-indigo-400 font-mono font-bold">
                        {transferContent}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => onCopyText(transferContent, "Đã copy cú pháp chuyển khoản!")}
                      className="min-h-[36px] px-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 flex items-center gap-1 rounded-lg hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition shrink-0 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </button>
                  </div>

                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {bankInfo.reconciliation_mode === "auto"
                      ? "Hệ thống tự động ghi nhận học phí ngay khi chuyển khoản đúng cú pháp trên."
                      : "Vui lòng chuyển khoản đúng cú pháp trên. Trung tâm sẽ đối soát và xác nhận biên lai cho quý phụ huynh."}
                  </p>
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-semibold">
                    Quý Phụ Huynh vui lòng thanh toán trực tiếp tại văn phòng trung tâm.
                  </p>
                  <p className="text-[11px] opacity-90 leading-relaxed">
                    Liên hệ bộ phận lễ tân hoặc kế toán để hoàn tất học phí cho học viên.
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
        {activeStudent.is_paid && activeStudent.current_payment_record && (
          <button
            type="button"
            onClick={() => {
              if (activeStudent.current_payment_record) {
                onOpenReceipt(activeStudent.current_payment_record);
              }
            }}
            className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 font-semibold text-xs border border-indigo-200 dark:border-indigo-900/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition cursor-pointer"
          >
            <ExternalLink className="w-4 h-4" />
            <span>Xem &amp; Tải Ảnh Biên Lai Thanh Toán</span>
          </button>
        )}
      </div>
    </div>
  );
};
