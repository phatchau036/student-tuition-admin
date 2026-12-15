"use client";

import React, { useMemo, useState } from "react";
import { formatVND } from "@/lib/tuition";
import type { SePayTransaction } from "@/lib/types";
import { useToast } from "@/components/ui/Toast";
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Link2,
  RefreshCw,
  RotateCcw,
  Search,
} from "lucide-react";

export interface SummaryStudentOption {
  id: string;
  student_code: string;
  name: string;
  phone: string;
  status: string;
  is_paid: boolean;
  fee: number;
}

interface SepayTransactionsPanelProps {
  transactions: SePayTransaction[];
  students: SummaryStudentOption[];
  selectedMonth: string;
  schoolId?: string;
  canAuditTuition: boolean;
  onReload: () => void;
  onPaymentUpdated?: () => void;
}

type StatusFilter = "all" | "unmatched" | "matched" | "ignored";

/** Bảng lịch sử & đối soát thủ công các giao dịch SePay (Khớp / Chưa khớp / Bỏ qua). */
export const SepayTransactionsPanel: React.FC<SepayTransactionsPanelProps> = ({
  transactions,
  students,
  selectedMonth,
  schoolId,
  canAuditTuition,
  onReload,
  onPaymentUpdated,
}) => {
  const { showToast } = useToast();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [assigningTxId, setAssigningTxId] = useState<string | null>(null);
  const [studentSearch, setStudentSearch] = useState("");
  const [targetStudentId, setTargetStudentId] = useState("");
  const [targetMonth, setTargetMonth] = useState(selectedMonth);
  const [conflictTxId, setConflictTxId] = useState<string | null>(null);
  const [conflictMessage, setConflictMessage] = useState("");
  const [busyTxId, setBusyTxId] = useState<string | null>(null);

  const counts = useMemo(() => {
    let matched = 0;
    let unmatched = 0;
    let ignored = 0;
    for (const tx of transactions) {
      if (tx.status === "matched") matched += 1;
      else if (tx.status === "ignored") ignored += 1;
      else unmatched += 1;
    }
    return { all: transactions.length, matched, unmatched, ignored };
  }, [transactions]);

  const filteredTx = useMemo(() => {
    if (statusFilter === "all") return transactions;
    return transactions.filter((tx) => tx.status === statusFilter);
  }, [transactions, statusFilter]);

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    const sorted = [...students].sort((a, b) => {
      const aUnpaid = a.is_paid ? 1 : 0;
      const bUnpaid = b.is_paid ? 1 : 0;
      if (aUnpaid !== bUnpaid) return aUnpaid - bUnpaid;
      return a.name.localeCompare(b.name, "vi");
    });
    const baseList = !q
      ? sorted.slice(0, 80)
      : sorted
          .filter(
            (s) =>
              s.name.toLowerCase().includes(q) ||
              s.student_code.toLowerCase().includes(q) ||
              s.phone.includes(q)
          )
          .slice(0, 80);

    if (targetStudentId && !baseList.some((s) => s.id === targetStudentId)) {
      const selectedStudent = students.find((s) => s.id === targetStudentId);
      if (selectedStudent) return [selectedStudent, ...baseList];
    }
    return baseList;
  }, [students, studentSearch, targetStudentId]);

  const getHeaders = (): Record<string, string> => {
    const token = typeof window !== "undefined" ? localStorage.getItem("admin_token") : null;
    return {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(schoolId ? { "x-school-id": schoolId } : {}),
    };
  };

  const openAssignForm = (tx: SePayTransaction) => {
    setAssigningTxId(tx.id);
    setTargetStudentId(tx.student_id || "");
    setTargetMonth(
      tx.matched_period && /^\d{4}-\d{2}$/.test(tx.matched_period)
        ? tx.matched_period
        : selectedMonth
    );
    setStudentSearch("");
    setConflictTxId(null);
    setConflictMessage("");
  };

  const submitAssign = async (txId: string, forceOverwrite = false) => {
    if (!targetStudentId || !/^\d{4}-\d{2}$/.test(targetMonth)) {
      showToast("Vui lòng chọn học sinh và nhập kỳ đóng hợp lệ (YYYY-MM).", "error");
      return;
    }
    try {
      setBusyTxId(txId);
      const res = await fetch("/api/reconciliation/summary", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          action: "assign_transaction",
          school_id: schoolId,
          transaction_id: txId,
          student_id: targetStudentId,
          month: targetMonth,
          force_overwrite: forceOverwrite,
        }),
      });
      const json = await res.json();
      if (res.status === 409 && json.code === "already_paid") {
        setConflictTxId(txId);
        setConflictMessage(json.message || "Học sinh đã đóng kỳ này.");
        return;
      }
      if (!res.ok || !json.success) {
        showToast(json.message || "Không thể gán giao dịch!", "error");
        return;
      }
      showToast(json.message || "Đã gán giao dịch và gạch nợ thành công!", "success");
      setAssigningTxId(null);
      setConflictTxId(null);
      onReload();
      onPaymentUpdated?.();
    } catch {
      showToast("Lỗi kết nối khi gán giao dịch SePay!", "error");
    } finally {
      setBusyTxId(null);
    }
  };

  const submitStatusChange = async (
    txId: string,
    action: "ignore_transaction" | "reopen_transaction"
  ) => {
    try {
      setBusyTxId(txId);
      const res = await fetch("/api/reconciliation/summary", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          action,
          school_id: schoolId,
          transaction_id: txId,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showToast(json.message || "Cập nhật trạng thái thất bại!", "error");
        return;
      }
      showToast(json.message || "Cập nhật thành công!", "success");
      if (assigningTxId === txId) setAssigningTxId(null);
      onReload();
    } catch {
      showToast("Lỗi kết nối máy chủ!", "error");
    } finally {
      setBusyTxId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="p-3.5 rounded-2xl bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/40 text-xs text-indigo-900 dark:text-indigo-200 flex flex-wrap items-center justify-between gap-2">
        <span>
          Lịch sử giao dịch từ Webhook SePay. Các giao dịch <strong>Chưa khớp</strong> (thiếu mã,
          thiếu tiền, trùng kỳ hoặc trùng SĐT anh chị em) có thể gán thủ công ngay tại đây.
        </span>
        <button
          type="button"
          onClick={onReload}
          className="px-2.5 py-1.5 rounded-lg bg-indigo-600 text-white font-semibold flex items-center gap-1 hover:bg-indigo-700 transition cursor-pointer shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Làm mới</span>
        </button>
      </div>

      {/* Bộ lọc trạng thái */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { id: "all", label: `Tất cả (${counts.all})` },
            { id: "unmatched", label: `Chưa khớp (${counts.unmatched})` },
            { id: "matched", label: `Đã khớp (${counts.matched})` },
            { id: "ignored", label: `Đã bỏ qua (${counts.ignored})` },
          ] as const
        ).map((tab) => {
          const isActive = statusFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                isActive
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 font-bold uppercase text-slate-500 dark:text-slate-400">
              <th className="py-2.5 px-3">Thời gian</th>
              <th className="py-2.5 px-3">Ngân hàng &amp; Số tiền</th>
              <th className="py-2.5 px-3">Nội dung chuyển khoản</th>
              <th className="py-2.5 px-3">Học sinh &amp; Ghi chú</th>
              <th className="py-2.5 px-3 text-center">Trạng thái</th>
              {canAuditTuition && <th className="py-2.5 px-3 text-right">Thao tác</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredTx.length === 0 ? (
              <tr>
                <td colSpan={canAuditTuition ? 6 : 5} className="text-center py-12 text-slate-400">
                  Không có giao dịch SePay nào phù hợp bộ lọc trong tháng này.
                </td>
              </tr>
            ) : (
              filteredTx.map((tx) => {
                const isBusy = busyTxId === tx.id;
                const isAssigning = assigningTxId === tx.id;
                return (
                  <React.Fragment key={tx.id}>
                    <tr className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 align-top">
                      <td className="py-2.5 px-3 font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {tx.transaction_date || tx.created_at}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className="font-bold text-emerald-600 dark:text-emerald-400 block tabular-nums">
                          +{formatVND(tx.transfer_amount)}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {tx.gateway || "Ngân hàng"}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-700 dark:text-slate-300 max-w-xs break-words">
                        <div>{tx.content}</div>
                        {tx.reference_code && (
                          <div className="text-[10px] text-slate-400 mt-0.5">
                            Ref: {tx.reference_code}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 max-w-xs">
                        {tx.student_name ? (
                          <div className="font-semibold text-indigo-600 dark:text-indigo-400">
                            {tx.student_name}{" "}
                            {tx.matched_period && (
                              <span className="text-[11px] font-normal text-slate-400">
                                ({tx.matched_period})
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">Chưa gắn học sinh</span>
                        )}
                        {tx.match_note && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                            {tx.match_note}
                          </p>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                        {tx.status === "matched" ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Đã khớp</span>
                          </span>
                        ) : tx.status === "ignored" ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                            <Ban className="w-3 h-3" />
                            <span>Đã bỏ qua</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                            <AlertTriangle className="w-3 h-3" />
                            <span>Chưa khớp</span>
                          </span>
                        )}
                      </td>
                      {canAuditTuition && (
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          {tx.status === "unmatched" && (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  isAssigning ? setAssigningTxId(null) : openAssignForm(tx)
                                }
                                className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                              >
                                <Link2 className="w-3 h-3" />
                                <span>{isAssigning ? "Đóng" : "Gán HS"}</span>
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => submitStatusChange(tx.id, "ignore_transaction")}
                                className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 font-medium cursor-pointer disabled:opacity-50"
                              >
                                Bỏ qua
                              </button>
                            </div>
                          )}
                          {tx.status === "ignored" && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => submitStatusChange(tx.id, "reopen_transaction")}
                              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Khôi phục</span>
                            </button>
                          )}
                        </td>
                      )}
                    </tr>

                    {isAssigning && canAuditTuition && (
                      <tr className="bg-indigo-50/40 dark:bg-indigo-950/20">
                        <td colSpan={6} className="p-3.5">
                          <div className="flex flex-col lg:flex-row lg:items-end gap-3">
                            <div className="flex-1 min-w-[200px]">
                              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                                Tìm &amp; chọn học sinh gạch nợ
                              </label>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <div className="relative">
                                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                                  <input
                                    type="text"
                                    value={studentSearch}
                                    onChange={(e) => setStudentSearch(e.target.value)}
                                    placeholder="Lọc tên, mã HS, SĐT..."
                                    className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:bg-white dark:focus:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                                  />
                                </div>
                                <select
                                  value={targetStudentId}
                                  onChange={(e) => {
                                    setTargetStudentId(e.target.value);
                                    setConflictTxId(null);
                                  }}
                                  className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                                >
                                  <option value="">-- Chọn học sinh --</option>
                                  {filteredStudents.map((st) => (
                                    <option key={st.id} value={st.id}>
                                      [{st.student_code}] {st.name}
                                      {st.phone ? ` - ${st.phone}` : ""}
                                      {st.is_paid ? ` (Đã đóng ${selectedMonth})` : ""}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>

                            <div className="w-full sm:w-40">
                              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                                Kỳ đóng (YYYY-MM)
                              </label>
                              <input
                                type="month"
                                value={targetMonth}
                                onChange={(e) => {
                                  setTargetMonth(e.target.value);
                                  setConflictTxId(null);
                                }}
                                className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                              />
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => submitAssign(tx.id, false)}
                                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold cursor-pointer disabled:opacity-50"
                              >
                                {isBusy ? "Đang lưu..." : "Xác nhận gạch nợ"}
                              </button>
                            </div>
                          </div>

                          {conflictTxId === tx.id && (
                            <div className="mt-2.5 p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex flex-wrap items-center justify-between gap-2 text-amber-800 dark:text-amber-200">
                              <span>{conflictMessage}</span>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => submitAssign(tx.id, true)}
                                className="px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold cursor-pointer"
                              >
                                Xác nhận ghi đè biên lai cũ
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
