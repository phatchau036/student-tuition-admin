"use client";

import React from "react";
import { TuitionPackage } from "@/lib/types";
import { Package, Edit2, Plus, Power, Trash2 } from "lucide-react";

interface PackagesTabProps {
  packages: TuitionPackage[];
  baseTuition: number;
  newPkgName: string;
  newPkgAmount: number;
  newPkgOriginalAmount: number;
  newPkgCycleUnit: "month" | "week";
  newPkgCycleValue: number;
  newPkgDiscountType: "none" | "percent" | "amount";
  newPkgDiscountValue: number;
  newPkgBenefits: string;
  isEditingPkgId: string | null;
  onNewPkgNameChange: (val: string) => void;
  onNewPkgAmountChange: (val: number) => void;
  onNewPkgOriginalAmountChange: (val: number) => void;
  onNewPkgCycleUnitChange: (val: "month" | "week") => void;
  onNewPkgCycleValueChange: (val: number) => void;
  onNewPkgDiscountTypeChange: (val: "none" | "percent" | "amount") => void;
  onNewPkgDiscountValueChange: (val: number) => void;
  onNewPkgBenefitsChange: (val: string) => void;
  onCancelEditPackage: () => void;
  onStartEditPackage: (pkg: TuitionPackage) => void;
  onSubmit: (e: React.FormEvent) => void;
  onToggleActive: (pkgId: string) => void;
  onDelete: (pkgId: string) => void;
  formatMoney: (amount: number) => string;
}

export const PackagesTab: React.FC<PackagesTabProps> = ({
  packages,
  baseTuition,
  newPkgName,
  newPkgAmount,
  newPkgOriginalAmount,
  newPkgCycleUnit,
  newPkgCycleValue,
  newPkgDiscountType,
  newPkgDiscountValue,
  newPkgBenefits,
  isEditingPkgId,
  onNewPkgNameChange,
  onNewPkgAmountChange,
  onNewPkgOriginalAmountChange,
  onNewPkgCycleUnitChange,
  onNewPkgCycleValueChange,
  onNewPkgDiscountTypeChange,
  onNewPkgDiscountValueChange,
  onNewPkgBenefitsChange,
  onCancelEditPackage,
  onStartEditPackage,
  onSubmit,
  onToggleActive,
  onDelete,
  formatMoney,
}) => {
  return (
    <div className="space-y-6 w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Package className="w-5 h-5 text-indigo-600" />
            <span>Danh Mục Gói Học Phí Cơ Sở</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Tạo gói theo tháng (1 tháng, 3 tháng...) hoặc theo tuần (24 tuần...) để gán cho học sinh
          </p>
        </div>
      </div>

      {/* Form Tạo / Sửa gói */}
      <form
        onSubmit={onSubmit}
        className="p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-4 shadow-xs"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-black uppercase tracking-wider text-indigo-600 flex items-center gap-1.5">
            {isEditingPkgId ? <Edit2 className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {isEditingPkgId ? "Chỉnh Sửa Gói Học Phí" : "Thêm Gói Học Phí Mới"}
          </span>
          {isEditingPkgId && (
            <button
              type="button"
              onClick={onCancelEditPackage}
              className="text-xs font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              Hủy sửa
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div className="sm:col-span-2">
            <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1">
              Tên gói học phí *
            </label>
            <input
              type="text"
              required
              value={newPkgName}
              onChange={(e) => onNewPkgNameChange(e.target.value)}
              placeholder="VD: Theo quý - 3 tháng, Khóa 6 tháng..."
              className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-indigo-500 outline-none"
            />
          </div>

          <div className="sm:col-span-1">
            <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1">
              Đơn vị chu kỳ *
            </label>
            <select
              value={newPkgCycleUnit}
              onChange={(e) => onNewPkgCycleUnitChange(e.target.value as "month" | "week")}
              className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-indigo-500 outline-none"
            >
              <option value="month">Tháng (Khóa theo tháng/quý)</option>
              <option value="week">Tuần (Khóa theo tuần)</option>
            </select>
          </div>

          <div className="sm:col-span-1">
            <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1">
              Số {newPkgCycleUnit === "month" ? "Tháng" : "Tuần"} *
            </label>
            <input
              type="number"
              min="1"
              max="200"
              required
              value={newPkgCycleValue}
              onChange={(e) => {
                const val = Number(e.target.value) || 1;
                onNewPkgCycleValueChange(val);
                // Auto estimate original amount based on base tuition
                if (baseTuition > 0 && newPkgCycleUnit === "month") {
                  const autoOrig = baseTuition * val;
                  onNewPkgOriginalAmountChange(autoOrig);
                  if (newPkgDiscountType === "percent" && newPkgDiscountValue > 0) {
                    onNewPkgAmountChange(Math.round(autoOrig * (1 - newPkgDiscountValue / 100)));
                  } else if (newPkgDiscountType === "amount" && newPkgDiscountValue > 0) {
                    onNewPkgAmountChange(Math.max(0, autoOrig - newPkgDiscountValue));
                  } else {
                    onNewPkgAmountChange(autoOrig);
                  }
                }
              }}
              className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-indigo-500 outline-none"
            />
          </div>

          {/* Giá gốc ban đầu */}
          <div className="sm:col-span-2">
            <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1">
              Giá gốc ban đầu (VNĐ)
            </label>
            <div className="relative">
              <input
                type="number"
                min="0"
                step="any"
                value={newPkgOriginalAmount === 0 ? "" : newPkgOriginalAmount}
                onChange={(e) => {
                  const val = e.target.value === "" ? 0 : Number(e.target.value);
                  onNewPkgOriginalAmountChange(val);
                  if (newPkgDiscountType === "percent" && newPkgDiscountValue > 0) {
                    onNewPkgAmountChange(Math.round(val * (1 - newPkgDiscountValue / 100)));
                  } else if (newPkgDiscountType === "amount" && newPkgDiscountValue > 0) {
                    onNewPkgAmountChange(Math.max(0, val - newPkgDiscountValue));
                  } else if (newPkgDiscountType === "none") {
                    onNewPkgAmountChange(val);
                  }
                }}
                className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-indigo-500 outline-none"
              />
              <span className="absolute right-3 top-2 text-[10px] font-bold text-slate-400">
                {formatMoney(newPkgOriginalAmount)}
              </span>
            </div>
          </div>

          {/* Loại ưu đãi */}
          <div className="sm:col-span-1">
            <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1">
              Ưu đãi / Giảm giá
            </label>
            <select
              value={newPkgDiscountType}
              onChange={(e) => {
                const dt = e.target.value as "none" | "percent" | "amount";
                onNewPkgDiscountTypeChange(dt);
                if (dt === "none") {
                  onNewPkgDiscountValueChange(0);
                  onNewPkgAmountChange(newPkgOriginalAmount);
                } else if (dt === "percent") {
                  const disc = 10;
                  onNewPkgDiscountValueChange(disc);
                  onNewPkgAmountChange(Math.round(newPkgOriginalAmount * (1 - disc / 100)));
                } else if (dt === "amount") {
                  const disc = 200000;
                  onNewPkgDiscountValueChange(disc);
                  onNewPkgAmountChange(Math.max(0, newPkgOriginalAmount - disc));
                }
              }}
              className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-indigo-500 outline-none"
            >
              <option value="none">Không giảm</option>
              <option value="percent">Giảm theo %</option>
              <option value="amount">Giảm tiền mặt (VNĐ)</option>
            </select>
          </div>

          {/* Giá trị giảm */}
          <div className="sm:col-span-1">
            <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1">
              Mức giảm {newPkgDiscountType === "percent" ? "(%)" : "(VNĐ)"}
            </label>
            <input
              type="number"
              min="0"
              disabled={newPkgDiscountType === "none"}
              value={newPkgDiscountValue}
              onChange={(e) => {
                const val = Number(e.target.value) || 0;
                onNewPkgDiscountValueChange(val);
                if (newPkgDiscountType === "percent") {
                  onNewPkgAmountChange(Math.round(newPkgOriginalAmount * (1 - val / 100)));
                } else if (newPkgDiscountType === "amount") {
                  onNewPkgAmountChange(Math.max(0, newPkgOriginalAmount - val));
                }
              }}
              className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-indigo-500 outline-none disabled:opacity-50"
            />
          </div>

          {/* Số tiền thực thu (Sau ưu đãi) */}
          <div className="sm:col-span-2">
            <label className="text-[10px] font-black uppercase tracking-wider text-emerald-600 block mb-1 flex items-center justify-between">
              <span>Số tiền thực thu (Sau ưu đãi) *</span>
              {newPkgOriginalAmount > newPkgAmount && (
                <span className="text-rose-500 font-bold">
                  Tiết kiệm: {formatMoney(newPkgOriginalAmount - newPkgAmount)}
                </span>
              )}
            </label>
            <div className="relative">
              <input
                type="number"
                min="0"
                step="any"
                required
                value={newPkgAmount === 0 ? "" : newPkgAmount}
                onChange={(e) =>
                  onNewPkgAmountChange(e.target.value === "" ? 0 : Number(e.target.value))
                }
                className="w-full px-3 py-2 text-xs font-black text-emerald-600 dark:text-emerald-400 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50/30 dark:bg-emerald-950/20 focus:ring-2 focus:ring-emerald-500 outline-none"
              />
              <span className="absolute right-3 top-2 text-[10px] font-bold text-slate-400">
                {formatMoney(newPkgAmount)}
              </span>
            </div>
          </div>

          {/* Quyền lợi / Ưu đãi tặng kèm */}
          <div className="sm:col-span-2">
            <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1">
              Ưu đãi & Quà tặng kèm (Tùy chọn)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newPkgBenefits}
                onChange={(e) => onNewPkgBenefitsChange(e.target.value)}
                placeholder="VD: Tặng 1 buổi học bù + Bộ giáo trình chuyên sâu"
                className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-indigo-500 outline-none"
              />
              <button
                type="submit"
                className="px-4 py-2 text-xs font-black uppercase tracking-wider text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm shadow-indigo-600/25 transition shrink-0"
              >
                {isEditingPkgId ? "Cập Nhật" : "Thêm Gói"}
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Danh sách các gói hiện có */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {packages.map((pkg) => (
          <div
            key={pkg.id}
            className={`p-4 rounded-2xl border transition flex flex-col justify-between space-y-3 ${
              pkg.is_active === 1
                ? "bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 shadow-xs"
                : "bg-slate-100/60 dark:bg-slate-800/60 border-slate-200 dark:border-slate-800 opacity-60"
            }`}
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <span className="font-extrabold text-sm text-slate-900 dark:text-white leading-snug">
                  {pkg.name}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase shrink-0 ${
                    pkg.is_active === 1
                      ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                      : "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                  }`}
                >
                  {pkg.is_active === 1 ? "Hoạt động" : "Tạm tắt"}
                </span>
              </div>

              <div className="mt-2 flex items-baseline gap-2 flex-wrap">
                <span className="text-lg font-black text-emerald-600 dark:text-emerald-400">
                  {formatMoney(pkg.amount)}
                </span>
                {pkg.original_amount && pkg.original_amount > pkg.amount && (
                  <span className="text-xs font-semibold text-slate-400 line-through">
                    {formatMoney(pkg.original_amount)}
                  </span>
                )}
              </div>

              <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                <span className="text-xs text-slate-500 font-medium">
                  Chu kỳ:{" "}
                  <strong>
                    {pkg.cycle_value} {pkg.cycle_unit === "month" ? "Tháng" : "Tuần"}
                  </strong>
                </span>
                {pkg.discount_type === "percent" && pkg.discount_value && pkg.discount_value > 0 ? (
                  <span className="px-1.5 py-0.2 rounded text-[10px] font-black bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                    -{pkg.discount_value}%
                  </span>
                ) : pkg.discount_type === "amount" &&
                  pkg.discount_value &&
                  pkg.discount_value > 0 ? (
                  <span className="px-1.5 py-0.2 rounded text-[10px] font-black bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                    -{formatMoney(pkg.discount_value)}
                  </span>
                ) : null}
              </div>

              {pkg.benefits && (
                <div className="mt-2 p-2 rounded-xl bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/40 text-[11px] text-indigo-800 dark:text-indigo-300">
                  <span className="font-bold block text-[10px] uppercase text-indigo-500">
                    Ưu đãi tặng kèm:
                  </span>
                  <p className="mt-0.5 leading-relaxed">{pkg.benefits}</p>
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => onToggleActive(pkg.id)}
                className="text-[11px] font-bold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 flex items-center gap-1"
              >
                <Power className="w-3.5 h-3.5" />
                <span>{pkg.is_active === 1 ? "Tắt gói" : "Bật lại"}</span>
              </button>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onStartEditPackage(pkg)}
                  className="p-1 text-slate-400 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition"
                  title="Sửa thông tin gói"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(pkg.id)}
                  className="p-1 text-rose-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition"
                  title="Xóa gói này"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}

        {packages.length === 0 && (
          <div className="col-span-full py-12 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
            Chưa có gói học phí nào. Vui lòng thêm gói học phí ở form trên.
          </div>
        )}
      </div>
    </div>
  );
};
