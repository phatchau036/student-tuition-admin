"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { X } from "lucide-react";

export interface PackageEditorFormProps {
  isEditingPkgId: string | null;
  baseTuition: number;
  newPkgName: string;
  newPkgAmount: number;
  newPkgOriginalAmount: number;
  newPkgCycleUnit: "month" | "week";
  newPkgCycleValue: number;
  newPkgDiscountType: "none" | "percent" | "amount";
  newPkgDiscountValue: number;
  newPkgBenefits: string;
  isSavingPackage: boolean;
  onNewPkgNameChange: (val: string) => void;
  onNewPkgAmountChange: (val: number) => void;
  onNewPkgOriginalAmountChange: (val: number) => void;
  onNewPkgCycleUnitChange: (val: "month" | "week") => void;
  onNewPkgCycleValueChange: (val: number) => void;
  onNewPkgDiscountTypeChange: (val: "none" | "percent" | "amount") => void;
  onNewPkgDiscountValueChange: (val: number) => void;
  onNewPkgBenefitsChange: (val: string) => void;
  onCancel: () => void;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
  formatMoney: (amount: number) => string;
}

/** Form thêm/sửa gói học phí gọn gàng kèm phần mở rộng giá gốc & quà tặng. */
export function PackageEditorForm({
  isEditingPkgId,
  baseTuition,
  newPkgName,
  newPkgAmount,
  newPkgOriginalAmount,
  newPkgCycleUnit,
  newPkgCycleValue,
  newPkgDiscountType,
  newPkgDiscountValue,
  newPkgBenefits,
  isSavingPackage,
  onNewPkgNameChange,
  onNewPkgAmountChange,
  onNewPkgOriginalAmountChange,
  onNewPkgCycleUnitChange,
  onNewPkgCycleValueChange,
  onNewPkgDiscountTypeChange,
  onNewPkgDiscountValueChange,
  onNewPkgBenefitsChange,
  onCancel,
  onSubmit,
  formatMoney,
}: PackageEditorFormProps) {
  const hasExistingPromo = Boolean(
    newPkgOriginalAmount > newPkgAmount ||
    newPkgDiscountType !== "none" ||
    newPkgBenefits.trim().length > 0
  );
  const [showPromoFields, setShowPromoFields] = useState(hasExistingPromo);

  return (
    <form
      onSubmit={onSubmit}
      className="p-4 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/40 dark:bg-indigo-950/20 space-y-3.5"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-indigo-700 dark:text-indigo-300">
          {isEditingPkgId ? "Chỉnh sửa gói học phí" : "Thêm gói học phí mới"}
        </span>
        <button
          type="button"
          onClick={onCancel}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-5">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300 block mb-1">
            Tên gói học phí *
          </label>
          <input
            type="text"
            required
            value={newPkgName}
            onChange={(e) => onNewPkgNameChange(e.target.value)}
            placeholder="VD: Gói Quý (3 tháng)"
            className="w-full px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="sm:col-span-3">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300 block mb-1">
            Chu kỳ *
          </label>
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              min="1"
              max="200"
              required
              value={newPkgCycleValue === 0 ? "" : newPkgCycleValue}
              onChange={(e) => {
                const raw = e.target.value === "" ? 0 : Number(e.target.value);
                const val = Number.isFinite(raw) ? Math.max(0, raw) : 0;
                onNewPkgCycleValueChange(val);
                if (val >= 1 && baseTuition > 0 && newPkgCycleUnit === "month") {
                  const autoOrig = baseTuition * val;
                  onNewPkgOriginalAmountChange(autoOrig);
                  if (newPkgDiscountType === "percent" && newPkgDiscountValue > 0) {
                    const pct = Math.min(100, Math.max(0, newPkgDiscountValue));
                    onNewPkgAmountChange(Math.max(0, Math.round(autoOrig * (1 - pct / 100))));
                  } else if (newPkgDiscountType === "amount" && newPkgDiscountValue > 0) {
                    onNewPkgAmountChange(Math.max(0, autoOrig - newPkgDiscountValue));
                  } else {
                    onNewPkgAmountChange(autoOrig);
                  }
                }
              }}
              onBlur={() => {
                if (newPkgCycleValue < 1) onNewPkgCycleValueChange(1);
              }}
              className="w-16 px-2.5 py-2 text-xs font-semibold text-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <select
              value={newPkgCycleUnit}
              onChange={(e) => onNewPkgCycleUnitChange(e.target.value as "month" | "week")}
              className="flex-1 px-2.5 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
            >
              <option value="month">Tháng</option>
              <option value="week">Tuần</option>
            </select>
          </div>
        </div>

        <div className="sm:col-span-4">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300 block mb-1">
            Số tiền thực thu (VNĐ) *
          </label>
          <div className="relative">
            <input
              type="number"
              min="0"
              step="any"
              required
              value={newPkgAmount}
              onChange={(e) => {
                const raw = e.target.value === "" ? 0 : Number(e.target.value);
                const val = Number.isFinite(raw) ? Math.max(0, raw) : 0;
                onNewPkgAmountChange(val);
                if (!showPromoFields) {
                  onNewPkgOriginalAmountChange(val);
                }
              }}
              className="w-full px-3 py-2 text-xs font-bold text-emerald-700 dark:text-emerald-400 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-slate-900 outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <span className="absolute right-3 top-2 text-[11px] font-medium text-slate-400">
              {formatMoney(newPkgAmount)}
            </span>
          </div>
        </div>
      </div>

      <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
        <input
          type="checkbox"
          checked={showPromoFields}
          onChange={(e) => {
            const checked = e.target.checked;
            setShowPromoFields(checked);
            if (!checked) {
              onNewPkgOriginalAmountChange(newPkgAmount);
              onNewPkgDiscountTypeChange("none");
              onNewPkgDiscountValueChange(0);
              onNewPkgBenefitsChange("");
            }
          }}
          className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer"
        />
        <span>Thiết lập giá gốc, mức ưu đãi hoặc quà tặng kèm</span>
      </label>

      {showPromoFields && (
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-1">
          <div>
            <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block mb-1">
              Giá gốc trước giảm
            </label>
            <input
              type="number"
              min="0"
              step="any"
              value={newPkgOriginalAmount === 0 ? "" : newPkgOriginalAmount}
              onChange={(e) => {
                const val = e.target.value === "" ? 0 : Number(e.target.value);
                onNewPkgOriginalAmountChange(val);
                if (newPkgDiscountType === "percent" && newPkgDiscountValue > 0) {
                  const pct = Math.min(100, Math.max(0, newPkgDiscountValue));
                  onNewPkgAmountChange(Math.max(0, Math.round(val * (1 - pct / 100))));
                } else if (newPkgDiscountType === "amount" && newPkgDiscountValue > 0) {
                  onNewPkgAmountChange(Math.max(0, val - newPkgDiscountValue));
                }
              }}
              className="w-full px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block mb-1">
              Kiểu ưu đãi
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
                } else {
                  const disc = 200000;
                  onNewPkgDiscountValueChange(disc);
                  onNewPkgAmountChange(Math.max(0, newPkgOriginalAmount - disc));
                }
              }}
              className="w-full px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none cursor-pointer"
            >
              <option value="none">Không giảm</option>
              <option value="percent">Giảm theo %</option>
              <option value="amount">Giảm tiền (VNĐ)</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block mb-1">
              Mức giảm {newPkgDiscountType === "percent" ? "(%)" : "(VNĐ)"}
            </label>
            <input
              type="number"
              min="0"
              max={newPkgDiscountType === "percent" ? 100 : undefined}
              step="any"
              inputMode="decimal"
              disabled={newPkgDiscountType === "none"}
              value={newPkgDiscountValue}
              onChange={(e) => {
                const raw = Number(e.target.value);
                const val =
                  newPkgDiscountType === "percent"
                    ? Number.isFinite(raw)
                      ? Math.min(100, Math.max(0, raw))
                      : 0
                    : Number.isFinite(raw)
                      ? Math.max(0, raw)
                      : 0;
                onNewPkgDiscountValueChange(val);
                if (newPkgDiscountType === "percent") {
                  onNewPkgAmountChange(
                    Math.max(0, Math.round(newPkgOriginalAmount * (1 - val / 100)))
                  );
                } else if (newPkgDiscountType === "amount") {
                  onNewPkgAmountChange(Math.max(0, newPkgOriginalAmount - val));
                }
              }}
              className="w-full px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none disabled:opacity-50"
            />
          </div>

          <div>
            <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block mb-1">
              Quyền lợi tặng kèm
            </label>
            <input
              type="text"
              value={newPkgBenefits}
              onChange={(e) => onNewPkgBenefitsChange(e.target.value)}
              placeholder="VD: Tặng giáo trình + 1 buổi bù"
              className="w-full px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none"
            />
          </div>
        </div>
      )}

      <div className="flex items-center justify-end gap-2 pt-2 border-t border-indigo-200/60 dark:border-indigo-900/60">
        <button
          type="button"
          onClick={onCancel}
          className="px-3.5 py-2 text-xs font-medium rounded-xl text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
        >
          Hủy
        </button>
        <button
          type="submit"
          disabled={isSavingPackage}
          className="px-4 py-2 text-xs font-semibold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50 cursor-pointer"
        >
          {isSavingPackage ? "Đang lưu..." : isEditingPkgId ? "Lưu cập nhật" : "Tạo gói học phí"}
        </button>
      </div>
    </form>
  );
}
