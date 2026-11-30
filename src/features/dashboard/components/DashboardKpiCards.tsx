import { AlertCircle, CheckCircle2, Lock, TrendingUp, Users } from "lucide-react";
import { formatMonthDisplay, formatVND } from "@/lib/tuition";
import type { MonthFormat } from "@/types/common";
import type { Translations } from "@/lib/i18n";

interface DashboardKpiCardsProps {
  t: Translations;
  selectedMonth: string;
  monthFormat: MonthFormat;
  totalRevenueThisMonth: number;
  studyingCount: number;
  reservedCount: number;
  droppedCount: number;
  paidCount: number;
  unpaidCount: number;
  collectedAmount: number;
  unpaidAmount: number;
  packageCount: number;
  overriddenCount: number;
  canViewRevenue: boolean;
  canViewTuition: boolean;
  onQuickFilter?: (filter: "studying" | "paid" | "unpaid" | "all") => void;
}

export function DashboardKpiCards({
  t,
  selectedMonth,
  monthFormat,
  totalRevenueThisMonth,
  studyingCount,
  reservedCount,
  droppedCount,
  paidCount,
  unpaidCount,
  collectedAmount,
  unpaidAmount,
  packageCount,
  overriddenCount,
  canViewRevenue,
  canViewTuition,
  onQuickFilter,
}: DashboardKpiCardsProps) {
  const actualCollected = collectedAmount;
  const actualPaidCount = paidCount;
  const collectPercent =
    totalRevenueThisMonth > 0
      ? Math.min(100, Math.round((actualCollected / totalRevenueThisMonth) * 100))
      : 0;
  const periodTag = formatMonthDisplay(selectedMonth, monthFormat);

  return (
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
      {/* 1. Sĩ số học viên */}
      <button
        type="button"
        onClick={() => onQuickFilter?.("studying")}
        className="text-left bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700 transition cursor-pointer flex flex-col justify-between gap-2"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Học viên đang học
          </span>
          <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <Users className="w-4 h-4" />
          </div>
        </div>
        <div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            {studyingCount}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
            {reservedCount} bảo lưu · {droppedCount} nghỉ học
          </p>
        </div>
      </button>

      {/* 2. Dự thu kỳ */}
      <button
        type="button"
        onClick={() => onQuickFilter?.("all")}
        className="text-left bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700 transition cursor-pointer flex flex-col justify-between gap-2"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 truncate">
            {t.expected_revenue || "Dự thu"} · {periodTag}
          </span>
          <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0">
            <TrendingUp className="w-4 h-4" />
          </div>
        </div>
        <div>
          <div className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight truncate">
            {canViewRevenue ? (
              formatVND(totalRevenueThisMonth)
            ) : (
              <span className="inline-flex items-center gap-1.5 text-slate-400 font-mono text-lg">
                <Lock className="w-4 h-4" /> •••••• đ
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
            {packageCount} gói phí · {overriddenCount} tùy chỉnh tháng
          </p>
        </div>
      </button>

      {/* 3. Thực thu & tỷ lệ */}
      <button
        type="button"
        onClick={() => canViewTuition && onQuickFilter?.("paid")}
        className="text-left bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-700 transition cursor-pointer flex flex-col justify-between gap-2"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Đã thu ({actualPaidCount} HS)
          </span>
          <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </div>
        </div>
        <div>
          <div className="text-xl sm:text-2xl font-bold text-emerald-600 dark:text-emerald-400 tracking-tight truncate">
            {canViewRevenue ? (
              formatVND(actualCollected)
            ) : (
              <span className="inline-flex items-center gap-1.5 text-slate-400 font-mono text-lg">
                <Lock className="w-4 h-4" /> •••••• đ
              </span>
            )}
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <div className="flex-1 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${canViewRevenue ? collectPercent : 0}%` }}
              />
            </div>
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {canViewRevenue ? `${collectPercent}%` : "—"}
            </span>
          </div>
        </div>
      </button>

      {/* 4. Cần thu / Chưa đóng */}
      <button
        type="button"
        onClick={() => canViewTuition && onQuickFilter?.("unpaid")}
        className="text-left bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 hover:border-rose-300 dark:hover:border-rose-700 transition cursor-pointer flex flex-col justify-between gap-2"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Cần thu học phí
          </span>
          <div className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
            <AlertCircle className="w-4 h-4" />
          </div>
        </div>
        <div>
          <div className="text-xl sm:text-2xl font-bold text-rose-600 dark:text-rose-400 tracking-tight truncate">
            {canViewTuition ? (
              `${unpaidCount} học sinh`
            ) : (
              <span className="inline-flex items-center gap-1.5 text-slate-400 font-mono text-lg">
                <Lock className="w-4 h-4" /> •••
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
            {canViewTuition ? `Tổng cần thu: ${formatVND(unpaidAmount)}` : "Không có quyền xem"}
          </p>
        </div>
      </button>
    </div>
  );
}
