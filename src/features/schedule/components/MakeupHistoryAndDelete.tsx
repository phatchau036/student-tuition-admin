"use client";

import React from "react";
import { RefreshCw, Trash2, TrendingDown, TrendingUp } from "lucide-react";
import type { LedgerHistoryItem } from "./makeupModalTypes";

interface MakeupLedgerHistoryTabProps {
  studentName: string;
  walletData: { balance_minutes: number; available_minutes: number } | null;
  isLoadingHistory: boolean;
  ledgerHistory: LedgerHistoryItem[];
  fmtHoursAndMinutes: (min: number) => string;
  fmtHoursShort: (min: number) => string;
}

export const MakeupLedgerHistoryTab: React.FC<MakeupLedgerHistoryTabProps> = ({
  studentName,
  walletData,
  isLoadingHistory,
  ledgerHistory,
  fmtHoursAndMinutes,
  fmtHoursShort,
}) => (
  <div className="max-w-3xl mx-auto space-y-4">
    <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 flex items-center justify-between">
      <div>
        <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">
          Sổ Cái Quỹ Giờ Học Bù: {studentName}
        </h3>
        <p className="text-xs text-slate-500 mt-0.5">
          Lưu vết toàn bộ lịch sử tích lũy (khi báo nghỉ) và khấu trừ (khi học bù)
        </p>
      </div>
      {walletData && (
        <div className="text-right">
          <span className="text-[10px] uppercase font-bold text-slate-400 block">
            Quỹ bù khả dụng
          </span>
          <span className="text-base font-black text-emerald-600">
            {fmtHoursAndMinutes(walletData.available_minutes)}
          </span>
        </div>
      )}
    </div>

    {isLoadingHistory ? (
      <div className="text-center py-12 text-slate-400 text-xs">
        <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-indigo-600" />
        Đang tải lịch sử biến động quỹ giờ...
      </div>
    ) : ledgerHistory.length === 0 ? (
      <div className="text-center py-12 bg-white dark:bg-slate-900 rounded-3xl border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-400">
        Chưa có biến động quỹ giờ nào được ghi nhận cho học viên này.
      </div>
    ) : (
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/90 dark:border-slate-800 overflow-hidden shadow-xs">
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {ledgerHistory.map((item) => {
            const isPositive = item.minutes > 0;
            return (
              <div key={item.id} className="p-3.5 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                      isPositive
                        ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60"
                        : "bg-rose-50 text-rose-600 dark:bg-rose-950/60"
                    }`}
                  >
                    {isPositive ? (
                      <TrendingUp className="w-4 h-4" />
                    ) : (
                      <TrendingDown className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold text-slate-800 dark:text-slate-200 truncate">
                      {item.note || (isPositive ? "Tích lũy giờ nghỉ" : "Khấu trừ học bù")}
                    </p>
                    <span className="text-[10px] text-slate-400 font-mono">{item.created_at}</span>
                  </div>
                </div>

                <span
                  className={`font-black font-mono text-sm shrink-0 ${
                    isPositive ? "text-emerald-600" : "text-rose-600"
                  }`}
                >
                  {isPositive
                    ? `+${fmtHoursShort(item.minutes)}`
                    : `-${fmtHoursShort(Math.abs(item.minutes))}`}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    )}
  </div>
);

interface MakeupDeleteConfirmModalProps {
  isDeleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export const MakeupDeleteConfirmModal: React.FC<MakeupDeleteConfirmModalProps> = ({
  isDeleting,
  onCancel,
  onConfirm,
}) => (
  <div className="fixed inset-0 z-60 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
    <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 animate-in fade-in zoom-in-95">
      <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 flex items-center justify-center mx-auto">
        <Trash2 className="w-6 h-6 stroke-[2.2]" />
      </div>
      <div className="text-center space-y-1">
        <h3 className="text-base font-bold text-slate-900 dark:text-white">
          Xác nhận xóa bản ghi?
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Bản ghi báo nghỉ hoặc học bù này sẽ bị xóa khỏi hệ thống.
        </p>
      </div>
      <div className="flex items-center gap-2 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 py-2.5 text-xs font-bold rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 transition cursor-pointer"
        >
          Hủy bỏ
        </button>
        <button
          type="button"
          disabled={isDeleting}
          onClick={onConfirm}
          className="flex-1 py-2.5 text-xs font-bold rounded-xl bg-rose-600 hover:bg-rose-700 text-white shadow-md shadow-rose-600/30 transition disabled:opacity-50 cursor-pointer"
        >
          {isDeleting ? "Đang xóa..." : "Xác nhận xóa"}
        </button>
      </div>
    </div>
  </div>
);
