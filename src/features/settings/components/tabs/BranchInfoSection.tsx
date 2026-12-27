"use client";

import React from "react";
import { Building2, MapPin, Navigation, Pencil, Phone, Plus } from "lucide-react";
import { buildBranchDirectionsUrl } from "@/lib/websiteDefaults";
import type { SchoolBranchSummary } from "../../types";

interface BranchInfoSectionProps {
  branches: SchoolBranchSummary[];
  currentSchoolId?: string;
  onEditBranch: (branch: SchoolBranchSummary) => void;
  onCreateBranch?: () => void;
}

/** Khối hiển thị và chỉnh sửa thông tin (tên, mã, địa chỉ, hotline) toàn bộ cơ sở/chi nhánh. */
export const BranchInfoSection: React.FC<BranchInfoSectionProps> = ({
  branches,
  currentSchoolId,
  onEditBranch,
  onCreateBranch,
}) => {
  if (branches.length === 0) return null;

  return (
    <section className="p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Building2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <span>Thông tin cơ sở &amp; Chi nhánh ({branches.length})</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Đổi tên, mã cơ sở, địa chỉ và hotline cho từng chi nhánh — đồng bộ lên Website &amp;
            biên lai.
          </p>
        </div>
        {onCreateBranch && (
          <button
            type="button"
            onClick={onCreateBranch}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-950/70 text-xs font-semibold transition cursor-pointer min-h-[40px]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Thêm chi nhánh</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {branches.map((br, idx) => {
          const isCurrent = currentSchoolId === br.id;
          return (
            <div
              key={br.id}
              className={`p-4 rounded-xl border flex flex-col justify-between gap-3 transition ${
                isCurrent
                  ? "border-indigo-300 dark:border-indigo-700 bg-indigo-50/40 dark:bg-indigo-950/20"
                  : "border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40"
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold font-mono uppercase bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                        {br.code}
                      </span>
                      {branches.length > 1 && (
                        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          Cơ sở {idx + 1}
                        </span>
                      )}
                      {isCurrent && (
                        <span className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-indigo-600 text-white">
                          Đang chọn
                        </span>
                      )}
                    </div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white mt-1 truncate">
                      {br.name}
                    </h4>
                  </div>

                  <button
                    type="button"
                    onClick={() => onEditBranch(br)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition cursor-pointer shrink-0 min-h-[36px]"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Sửa</span>
                  </button>
                </div>

                <div className="space-y-1 text-xs">
                  <div className="flex items-start gap-2">
                    <MapPin className="w-3.5 h-3.5 mt-0.5 text-slate-400 shrink-0" />
                    {br.address ? (
                      <span className="text-slate-600 dark:text-slate-300 leading-relaxed">
                        {br.address}
                      </span>
                    ) : (
                      <span className="text-amber-600 dark:text-amber-400 font-medium">
                        Chưa nhập địa chỉ — bấm Sửa để bổ sung
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      {br.phone ? (
                        <span className="font-mono text-slate-600 dark:text-slate-300">
                          {br.phone}
                        </span>
                      ) : (
                        <span className="text-slate-400">Chưa nhập hotline</span>
                      )}
                    </div>
                    {(() => {
                      const dirUrl = buildBranchDirectionsUrl(br);
                      if (!dirUrl) return null;
                      return (
                        <a
                          href={dirUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                        >
                          <Navigation className="w-3 h-3" />
                          <span>{br.map_embed_url ? "Bản đồ tùy chỉnh" : "Xem Google Maps"}</span>
                        </a>
                      );
                    })()}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
