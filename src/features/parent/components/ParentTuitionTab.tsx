"use client";

import React from "react";
import { MonthFormat, DbRow, StudentPayment } from "@/lib/types";
import { formatVND, formatMonthDisplay } from "@/lib/tuition";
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
  return (
    <div className="space-y-3.5 animate-in fade-in duration-150">
      <div
        className={`p-4.5 rounded-3xl border shadow-sm transition space-y-3.5 ${
          activeStudent.is_paid
            ? "bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/60"
            : activeStudent.is_overdue
              ? "bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/80"
              : "bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800"
        }`}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div
              className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold ${
                activeStudent.is_paid
                  ? "bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-300"
                  : "bg-amber-100 dark:bg-amber-900 text-amber-700 dark:text-amber-300"
              }`}
            >
              <CreditCard className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Học Phí {formatMonthDisplay(activeStudent.current_month, monthFormat)}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {activeStudent.tuition_package_name
                  ? `Gói: ${activeStudent.tuition_package_name}`
                  : "Học phí chuẩn hàng tháng"}
              </p>
            </div>
          </div>

          {activeStudent.is_paid ? (
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-black bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              ĐÃ THANH TOÁN
            </span>
          ) : (
            <span
              className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-black border ${
                activeStudent.is_overdue
                  ? "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border-rose-300 dark:border-rose-700"
                  : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border-amber-300 dark:border-amber-700"
              }`}
            >
              <AlertCircle className="w-3.5 h-3.5" />
              {activeStudent.is_overdue
                ? `Nợ ${activeStudent.unpaid_months_count} tháng`
                : "CẦN ĐÓNG TIỀN"}
            </span>
          )}
        </div>

        {/* Financial Breakdown */}
        <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/60 space-y-2 text-xs">
          <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
            <span>
              {activeStudent.tuition_package_name
                ? `Gói học phí (${activeStudent.tuition_package_name})`
                : "Học phí chuẩn"}
              :
            </span>
            <span className="font-bold text-slate-900 dark:text-white">
              {formatVND(
                activeStudent.tuition_base_amount ||
                  (activeStudent.standard_tuition
                    ? activeStudent.standard_tuition - (activeStudent.level_surcharge || 0)
                    : activeStudent.current_tuition)
              )}
            </span>
          </div>

          {activeStudent.level_surcharge && activeStudent.level_surcharge > 0 ? (
            <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400 font-semibold">
              <span>+ Phụ thu Level ({activeStudent.level_name}):</span>
              <span className="font-bold">+{formatVND(activeStudent.level_surcharge)}</span>
            </div>
          ) : null}

          {activeStudent.is_discount_enabled && activeStudent.discount_percent ? (
            <div className="flex items-center justify-between text-amber-600 dark:text-amber-400 font-semibold">
              <span>- Chiết khấu ({activeStudent.discount_reason || "Ưu đãi"}):</span>
              <span>-{activeStudent.discount_percent}%</span>
            </div>
          ) : null}

          {(() => {
            try {
              const items = JSON.parse(activeStudent.override_items_json || "[]");
              if (Array.isArray(items) && items.length > 0) {
                return items.map((it: DbRow, idx: number) => (
                  <div
                    key={it.id || idx}
                    className={`flex items-center justify-between text-xs font-semibold pl-2 border-l-2 ${
                      it.type === "add"
                        ? "border-amber-400 text-amber-700 dark:text-amber-400"
                        : "border-blue-400 text-blue-700 dark:text-blue-400"
                    }`}
                  >
                    <span>
                      {it.type === "add" ? "+" : "-"} {it.name}:
                    </span>
                    <span>
                      {it.type === "add" ? "+" : "-"}
                      {formatVND(it.amount)}
                    </span>
                  </div>
                ));
              }
            } catch (err) {
              log.debug("Bỏ qua lỗi đọc JSON điều chỉnh học phí", { error: err });
            }
            return null;
          })()}

          {activeStudent.is_overdue && activeStudent.previous_debt_amount ? (
            <div className="flex items-center justify-between text-rose-600 dark:text-rose-400 font-bold border-t border-slate-100 dark:border-slate-700 pt-1.5">
              <span>Nợ tích lũy ({activeStudent.unpaid_months_count} tháng trước):</span>
              <span>+{formatVND(activeStudent.previous_debt_amount)}</span>
            </div>
          ) : null}

          <div className="flex items-center justify-between font-black text-sm pt-2 border-t border-slate-100 dark:border-slate-700">
            <span className="text-slate-900 dark:text-white">Tổng số tiền cần nộp:</span>
            <span
              className={
                activeStudent.is_paid
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-rose-600 dark:text-rose-400"
              }
            >
              {activeStudent.is_paid
                ? "0 đ (Đã hoàn tất)"
                : activeStudent.is_overdue && activeStudent.total_tuition_due
                  ? formatVND(activeStudent.total_tuition_due)
                  : formatVND(activeStudent.current_tuition)}
            </span>
          </div>
        </div>

        {/* VietQR hoặc Biên lai */}
        {!activeStudent.is_paid ? (
          <div className="space-y-3 pt-1">
            {bankInfo.account_number && bankInfo.bank_name ? (
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 flex flex-col sm:flex-row items-center gap-3.5">
                <div className="w-32 h-32 rounded-xl bg-white p-1.5 shadow-xs border border-slate-200 shrink-0 flex items-center justify-center">
                  {/* eslint-disable-next-line @next/next/no-img-element -- Ảnh QR sinh động từ VietQR, không thể tối ưu qua next/image. */}
                  <img
                    src={`https://img.vietqr.io/image/${bankInfo.bank_name.trim().toLowerCase()}-${bankInfo.account_number.trim()}-compact2.png?amount=${activeStudent.is_overdue && activeStudent.total_tuition_due ? activeStudent.total_tuition_due : activeStudent.current_tuition}&addInfo=${bankInfo.prefix || "HP"}+${activeStudent.student_code || activeStudent.phone}&accountName=${encodeURIComponent(activeStudent.school_name || "TRUNG TAM")}`}
                    alt="Mã QR Chuyển Khoản Học Phí"
                    className="w-full h-full object-contain"
                  />
                </div>

                <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300 flex-1 w-full">
                  <p className="font-bold text-slate-900 dark:text-white flex items-center gap-1 text-xs">
                    <QrCode className="w-3.5 h-3.5 text-emerald-600" /> Quét mã VietQR chuyển khoản
                    (Tự động đối soát):
                  </p>
                  <div className="flex items-center justify-between bg-white dark:bg-slate-900 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700">
                    <span>
                      Ngân hàng:{" "}
                      <strong className="text-slate-900 dark:text-white uppercase">
                        {bankInfo.bank_name}
                      </strong>
                    </span>
                  </div>

                  <div className="flex items-center justify-between bg-white dark:bg-slate-900 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700">
                    <span>
                      STK:{" "}
                      <strong className="text-slate-900 dark:text-white font-mono">
                        {bankInfo.account_number}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => onCopyText(bankInfo.account_number, "Đã copy số tài khoản!")}
                      className="text-[11px] font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-1"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between bg-white dark:bg-slate-900 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700">
                    <span className="truncate mr-1">
                      Cú pháp:{" "}
                      <strong className="text-emerald-700 dark:text-emerald-400 font-mono font-black">
                        {bankInfo.prefix || "HP"}{" "}
                        {activeStudent.student_code || activeStudent.phone}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onCopyText(
                          `${bankInfo.prefix || "HP"} ${activeStudent.student_code || activeStudent.phone}`,
                          "Đã copy cú pháp chuyển khoản!"
                        )
                      }
                      className="text-[11px] font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1 shrink-0"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </button>
                  </div>

                  <p className="text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold italic">
                    Hệ thống tự động ghi nhận học phí ngay khi chuyển khoản đúng cú pháp trên.
                  </p>
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-bold">
                    Quý Phụ Huynh vui lòng đóng học phí cho bé tại văn phòng trung tâm:
                  </p>
                  <p className="text-[11px] opacity-90 leading-relaxed">
                    Quý Phụ Huynh có thể đóng trực tiếp bằng tiền mặt hoặc liên hệ bộ phận kế toán
                    trung tâm để hoàn tất học phí cho bé.
                  </p>
                </div>
              </div>
            )}
          </div>
        ) : activeStudent.current_payment_record ? (
          <div className="pt-2">
            <button
              type="button"
              onClick={() => {
                if (activeStudent.current_payment_record) {
                  onOpenReceipt(activeStudent.current_payment_record);
                }
              }}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 font-bold text-xs border border-indigo-200 dark:border-indigo-900/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 transition cursor-pointer"
            >
              <ExternalLink className="w-4 h-4" />
              <span>Xem & Tải Ảnh Biên Lai Thanh Toán</span>
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
};
