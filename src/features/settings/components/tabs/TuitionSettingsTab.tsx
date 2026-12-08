"use client";

import { useState } from "react";
import type { DragEvent, FormEvent } from "react";
import type { DiscountOption, LevelSurcharge, TuitionPackage } from "@/lib/types";
import { ArrowDown, ArrowUp, GripVertical, Layers, Percent, Plus, Trash2 } from "lucide-react";
import { TuitionPackagesSection } from "./TuitionPackagesSection";

interface TuitionSettingsTabProps {
  baseTuition: number;
  onBaseTuitionChange: (val: number) => void;

  packages: TuitionPackage[];
  isPackageFormOpen: boolean;
  isSavingPackage: boolean;
  isEditingPkgId: string | null;
  newPkgName: string;
  newPkgAmount: number;
  newPkgOriginalAmount: number;
  newPkgCycleUnit: "month" | "week";
  newPkgCycleValue: number;
  newPkgDiscountType: "none" | "percent" | "amount";
  newPkgDiscountValue: number;
  newPkgBenefits: string;
  onNewPkgNameChange: (val: string) => void;
  onNewPkgAmountChange: (val: number) => void;
  onNewPkgOriginalAmountChange: (val: number) => void;
  onNewPkgCycleUnitChange: (val: "month" | "week") => void;
  onNewPkgCycleValueChange: (val: number) => void;
  onNewPkgDiscountTypeChange: (val: "none" | "percent" | "amount") => void;
  onNewPkgDiscountValueChange: (val: number) => void;
  onNewPkgBenefitsChange: (val: string) => void;
  onOpenAddPackage: () => void;
  onStartEditPackage: (pkg: TuitionPackage) => void;
  onCancelEditPackage: () => void;
  onSubmitPackage: (e: FormEvent<HTMLFormElement>) => void;
  onTogglePackageActive: (pkgId: string) => void;
  onDeletePackage: (pkgId: string) => void;

  levels: LevelSurcharge[];
  onAddLevel: () => void;
  onUpdateLevel: (index: number, field: keyof LevelSurcharge, value: string | number) => void;
  onRemoveLevel: (index: number) => void;
  onMoveLevel: (index: number, direction: "up" | "down") => void;
  onDragStartLevel: (event: DragEvent, index: number) => void;
  onDropLevel: (event: DragEvent, dropIndex: number) => void;

  discounts: DiscountOption[];
  onAddDiscount: () => void;
  onUpdateDiscount: (index: number, field: "percentage" | "label", val: string | number) => void;
  onRemoveDiscount: (index: number) => void;
  formatMoney: (amount: number) => string;
}

/** Tab 2: Học phí & Ưu đãi (Học phí chuẩn, Gói học phí, Phụ thu Level, Chiết khấu nhanh). */
export function TuitionSettingsTab(props: TuitionSettingsTabProps) {
  const {
    levels,
    onAddLevel,
    onUpdateLevel,
    onRemoveLevel,
    onMoveLevel,
    onDragStartLevel,
    onDropLevel,
    discounts,
    onAddDiscount,
    onUpdateDiscount,
    onRemoveDiscount,
    formatMoney,
  } = props;

  const [confirmDeleteLevelIdx, setConfirmDeleteLevelIdx] = useState<number | null>(null);
  const [confirmDeleteDiscIdx, setConfirmDeleteDiscIdx] = useState<number | null>(null);

  return (
    <div className="space-y-5 w-full">
      {/* Card 1: Học phí chuẩn & Gói học phí */}
      <TuitionPackagesSection
        packages={props.packages}
        baseTuition={props.baseTuition}
        isPackageFormOpen={props.isPackageFormOpen}
        isSavingPackage={props.isSavingPackage}
        isEditingPkgId={props.isEditingPkgId}
        newPkgName={props.newPkgName}
        newPkgAmount={props.newPkgAmount}
        newPkgOriginalAmount={props.newPkgOriginalAmount}
        newPkgCycleUnit={props.newPkgCycleUnit}
        newPkgCycleValue={props.newPkgCycleValue}
        newPkgDiscountType={props.newPkgDiscountType}
        newPkgDiscountValue={props.newPkgDiscountValue}
        newPkgBenefits={props.newPkgBenefits}
        onBaseTuitionChange={props.onBaseTuitionChange}
        onNewPkgNameChange={props.onNewPkgNameChange}
        onNewPkgAmountChange={props.onNewPkgAmountChange}
        onNewPkgOriginalAmountChange={props.onNewPkgOriginalAmountChange}
        onNewPkgCycleUnitChange={props.onNewPkgCycleUnitChange}
        onNewPkgCycleValueChange={props.onNewPkgCycleValueChange}
        onNewPkgDiscountTypeChange={props.onNewPkgDiscountTypeChange}
        onNewPkgDiscountValueChange={props.onNewPkgDiscountValueChange}
        onNewPkgBenefitsChange={props.onNewPkgBenefitsChange}
        onOpenAddPackage={props.onOpenAddPackage}
        onStartEditPackage={props.onStartEditPackage}
        onCancelEditPackage={props.onCancelEditPackage}
        onSubmit={props.onSubmitPackage}
        onToggleActive={props.onTogglePackageActive}
        onDelete={props.onDeletePackage}
        formatMoney={formatMoney}
      />

      {/* Card 2: Phụ thu theo Trình độ */}
      <section className="p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>Phụ thu theo Trình độ ({levels.length})</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Cộng thêm vào học phí khi học sinh học trình độ cao hơn (kéo thả để sắp xếp thứ tự).
            </p>
          </div>
          <button
            type="button"
            onClick={onAddLevel}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl transition cursor-pointer min-h-[40px]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Thêm trình độ</span>
          </button>
        </div>

        <div className="space-y-2.5">
          {levels.map((lvl, index) => {
            const isConfirming = confirmDeleteLevelIdx === index;
            return (
              <div
                key={lvl.id || index}
                draggable
                onDragStart={(e) => onDragStartLevel(e, index)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => onDropLevel(e, index)}
                className="p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex flex-wrap sm:flex-nowrap items-center gap-2.5 hover:border-indigo-300 dark:hover:border-indigo-700/70 transition group"
              >
                <div className="flex items-center gap-1 shrink-0">
                  <GripVertical className="w-4 h-4 text-slate-300 group-hover:text-indigo-500 cursor-grab" />
                  <div className="flex flex-col">
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => onMoveLevel(index, "up")}
                      className="p-0.5 text-slate-400 hover:text-indigo-600 disabled:opacity-20 cursor-pointer"
                      title="Lên"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={index === levels.length - 1}
                      onClick={() => onMoveLevel(index, "down")}
                      className="p-0.5 text-slate-400 hover:text-indigo-600 disabled:opacity-20 cursor-pointer"
                      title="Xuống"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                  </div>
                  <span className="w-7 h-7 rounded-lg bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 font-bold text-xs flex items-center justify-center">
                    {index + 1}
                  </span>
                </div>

                <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-2.5 min-w-0">
                  <input
                    type="text"
                    value={lvl.level_name}
                    onChange={(e) => onUpdateLevel(index, "level_name", e.target.value)}
                    placeholder="Tên trình độ (Vỡ lòng, Grade 1...)"
                    className="w-full px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                  />

                  <select
                    value={lvl.surcharge_type || "fixed"}
                    onChange={(e) => onUpdateLevel(index, "surcharge_type", e.target.value)}
                    className="w-full px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                  >
                    <option value="fixed">Cộng cố định (VNĐ)</option>
                    <option value="percent">Cộng phần trăm (%)</option>
                  </select>

                  <div className="relative">
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={lvl.surcharge_amount === 0 ? "" : lvl.surcharge_amount}
                      onChange={(e) =>
                        onUpdateLevel(
                          index,
                          "surcharge_amount",
                          e.target.value === "" ? 0 : Number(e.target.value)
                        )
                      }
                      placeholder="0"
                      className="w-full px-3 py-2 pr-20 text-xs font-bold text-emerald-600 dark:text-emerald-400 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <span className="absolute right-2.5 top-2 text-[11px] font-medium text-slate-400">
                      {lvl.surcharge_type === "percent" ? "%" : formatMoney(lvl.surcharge_amount)}
                    </span>
                  </div>
                </div>

                {isConfirming ? (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onRemoveLevel(index);
                        setConfirmDeleteLevelIdx(null);
                      }}
                      className="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-rose-600 text-white cursor-pointer"
                    >
                      Xóa
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteLevelIdx(null)}
                      className="px-2 py-1.5 text-xs text-slate-500 cursor-pointer"
                    >
                      Hủy
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteLevelIdx(index)}
                    className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition shrink-0 cursor-pointer"
                    title="Xóa trình độ"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            );
          })}

          {levels.length === 0 && (
            <div className="py-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
              Chưa có trình độ nào. Bấm &quot;Thêm trình độ&quot; để thiết lập.
            </div>
          )}
        </div>
      </section>

      {/* Card 3: Mức chiết khấu nhanh */}
      <section className="p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Percent className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <span>Mức chiết khấu nhanh ({discounts.length})</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Các mốc giảm học phí chọn nhanh khi thêm/sửa học sinh (VD: Anh em ruột, Đăng ký sớm).
            </p>
          </div>
          <button
            type="button"
            onClick={onAddDiscount}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl transition cursor-pointer min-h-[40px]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Thêm mức giảm</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {discounts.map((disc, index) => {
            const isConfirming = confirmDeleteDiscIdx === index;
            return (
              <div
                key={disc.id || index}
                className="p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex items-center gap-2"
              >
                <div className="flex items-center gap-1 shrink-0">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="any"
                    inputMode="decimal"
                    value={disc.percentage}
                    onChange={(e) => onUpdateDiscount(index, "percentage", e.target.value)}
                    className="w-20 px-2 py-1.5 text-xs font-bold text-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <span className="text-xs font-bold text-slate-500">%</span>
                </div>

                <input
                  type="text"
                  value={disc.label || ""}
                  onChange={(e) => onUpdateDiscount(index, "label", e.target.value)}
                  placeholder="Lý do giảm..."
                  className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                />

                {isConfirming ? (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onRemoveDiscount(index);
                        setConfirmDeleteDiscIdx(null);
                      }}
                      className="px-2 py-1 text-[11px] font-semibold rounded-md bg-rose-600 text-white cursor-pointer"
                    >
                      Xóa
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteDiscIdx(null)}
                      className="px-1 py-1 text-[11px] text-slate-500 cursor-pointer"
                    >
                      Hủy
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteDiscIdx(index)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition shrink-0 cursor-pointer"
                    title="Xóa mức giảm"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}

          {discounts.length === 0 && (
            <div className="col-span-full py-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
              Chưa có mốc chiết khấu nhanh nào.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
