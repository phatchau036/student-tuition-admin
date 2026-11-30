"use client";

import { useState } from "react";
import type { TuitionPackage } from "@/lib/types";
import { Edit2, Package, Plus, Power, Trash2 } from "lucide-react";
import { PackageEditorForm, type PackageEditorFormProps } from "./PackageEditorForm";

interface TuitionPackagesSectionProps extends Omit<PackageEditorFormProps, "onCancel"> {
  packages: TuitionPackage[];
  isPackageFormOpen: boolean;
  onBaseTuitionChange: (val: number) => void;
  onOpenAddPackage: () => void;
  onStartEditPackage: (pkg: TuitionPackage) => void;
  onCancelEditPackage: () => void;
  onToggleActive: (pkgId: string) => void;
  onDelete: (pkgId: string) => void;
}

/** Phần Học phí chuẩn 1 tháng & Danh mục Gói học phí của Tab Học phí. */
export function TuitionPackagesSection(props: TuitionPackagesSectionProps) {
  const {
    packages,
    baseTuition,
    isPackageFormOpen,
    onBaseTuitionChange,
    onOpenAddPackage,
    onStartEditPackage,
    onCancelEditPackage,
    onToggleActive,
    onDelete,
    formatMoney,
  } = props;

  const [confirmDeletePkgId, setConfirmDeletePkgId] = useState<string | null>(null);

  return (
    <div className="space-y-4">
      <section className="p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Học phí chuẩn mặc định (khi không chọn gói)
              </h3>
              <span className="px-2 py-0.5 text-[11px] font-medium rounded-full bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800">
                Lưu bằng nút Lưu thay đổi bên dưới
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Chỉ áp dụng khi học sinh để chế độ mặc định (không chọn gói học phí bên dưới).
            </p>
          </div>

          <div className="relative w-full sm:w-64 shrink-0">
            <input
              type="number"
              min="0"
              step="50000"
              value={baseTuition === 0 ? "" : baseTuition}
              onChange={(e) =>
                onBaseTuitionChange(e.target.value === "" ? 0 : Number(e.target.value))
              }
              className="w-full px-3.5 py-2.5 pr-24 text-sm font-bold text-slate-900 dark:text-white rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 focus:bg-white dark:focus:bg-slate-900 outline-none focus:ring-2 focus:ring-indigo-500 tabular-nums"
            />
            <span className="absolute right-3 top-2.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
              {formatMoney(baseTuition)}
            </span>
          </div>
        </div>
      </section>

      <section className="p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Package className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Các gói học phí đang áp dụng ({packages.length})
              </h4>
              <span className="px-2 py-0.5 text-[11px] font-medium rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800">
                Tự động lưu theo từng gói
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Đóng theo tháng, theo quý hoặc khóa dài hạn kèm mức ưu đãi riêng.
            </p>
          </div>

          {!isPackageFormOpen && (
            <button
              type="button"
              onClick={onOpenAddPackage}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white transition cursor-pointer min-h-[40px]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Thêm gói mới</span>
            </button>
          )}
        </div>

        {isPackageFormOpen && (
          <PackageEditorForm
            key={props.isEditingPkgId || "new-package"}
            isEditingPkgId={props.isEditingPkgId}
            baseTuition={props.baseTuition}
            newPkgName={props.newPkgName}
            newPkgAmount={props.newPkgAmount}
            newPkgOriginalAmount={props.newPkgOriginalAmount}
            newPkgCycleUnit={props.newPkgCycleUnit}
            newPkgCycleValue={props.newPkgCycleValue}
            newPkgDiscountType={props.newPkgDiscountType}
            newPkgDiscountValue={props.newPkgDiscountValue}
            newPkgBenefits={props.newPkgBenefits}
            isSavingPackage={props.isSavingPackage}
            onNewPkgNameChange={props.onNewPkgNameChange}
            onNewPkgAmountChange={props.onNewPkgAmountChange}
            onNewPkgOriginalAmountChange={props.onNewPkgOriginalAmountChange}
            onNewPkgCycleUnitChange={props.onNewPkgCycleUnitChange}
            onNewPkgCycleValueChange={props.onNewPkgCycleValueChange}
            onNewPkgDiscountTypeChange={props.onNewPkgDiscountTypeChange}
            onNewPkgDiscountValueChange={props.onNewPkgDiscountValueChange}
            onNewPkgBenefitsChange={props.onNewPkgBenefitsChange}
            onCancel={onCancelEditPackage}
            onSubmit={props.onSubmit}
            formatMoney={formatMoney}
          />
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {packages.map((pkg) => {
            const isConfirming = confirmDeletePkgId === pkg.id;
            return (
              <div
                key={pkg.id}
                className={`p-4 rounded-xl border transition flex flex-col justify-between gap-3 ${
                  pkg.is_active === 1
                    ? "bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800"
                    : "bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 opacity-65"
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                      {pkg.name}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${
                        pkg.is_active === 1
                          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                          : "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                      }`}
                    >
                      {pkg.is_active === 1 ? "Đang bật" : "Tạm tắt"}
                    </span>
                  </div>

                  <div className="flex items-baseline gap-2 flex-wrap">
                    <span className="text-base font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {formatMoney(pkg.amount)}
                    </span>
                    {pkg.original_amount && pkg.original_amount > pkg.amount ? (
                      <span className="text-xs text-slate-400 line-through tabular-nums">
                        {formatMoney(pkg.original_amount)}
                      </span>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap text-xs text-slate-500 dark:text-slate-400">
                    <span>
                      Chu kỳ:{" "}
                      <strong className="text-slate-700 dark:text-slate-200">
                        {pkg.cycle_value} {pkg.cycle_unit === "month" ? "tháng" : "tuần"}
                      </strong>
                    </span>
                    {pkg.discount_type === "percent" && pkg.discount_value ? (
                      <span className="px-1.5 py-0.5 rounded text-[11px] font-semibold bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300">
                        -{pkg.discount_value}%
                      </span>
                    ) : pkg.discount_type === "amount" && pkg.discount_value ? (
                      <span className="px-1.5 py-0.5 rounded text-[11px] font-semibold bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300">
                        -{formatMoney(pkg.discount_value)}
                      </span>
                    ) : null}
                  </div>

                  {pkg.benefits && (
                    <p className="text-xs text-indigo-700 dark:text-indigo-300 bg-indigo-50/60 dark:bg-indigo-950/30 px-2.5 py-1.5 rounded-lg mt-1">
                      {pkg.benefits}
                    </p>
                  )}
                </div>

                <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => onToggleActive(pkg.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer py-1"
                  >
                    <Power className="w-3.5 h-3.5" />
                    <span>{pkg.is_active === 1 ? "Tạm tắt" : "Bật lại"}</span>
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onStartEditPackage(pkg)}
                      className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition cursor-pointer"
                      title="Sửa gói"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    {isConfirming ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            onDelete(pkg.id);
                            setConfirmDeletePkgId(null);
                          }}
                          className="px-2 py-1 text-[11px] font-semibold rounded-md bg-rose-600 text-white cursor-pointer"
                        >
                          Xóa
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeletePkgId(null)}
                          className="px-1.5 py-1 text-[11px] text-slate-500 cursor-pointer"
                        >
                          Hủy
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeletePkgId(pkg.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition cursor-pointer"
                        title="Xóa gói"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {packages.length === 0 && (
            <div className="col-span-full py-10 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
              Chưa có gói học phí nào. Bấm &quot;Thêm gói mới&quot; để khởi tạo.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
