"use client";

import React, { useMemo, useState } from "react";
import { ExternalLink, LayoutGrid, MapPin, Navigation, Phone } from "lucide-react";
import type { PublicSchoolBranch } from "@/types/website";
import { buildBranchDirectionsUrl, buildBranchMapEmbedUrl } from "@/lib/websiteDefaults";
import type { WebsiteThemeMeta } from "./websiteTheme";

interface BranchGoogleMapsPanelProps {
  branches: PublicSchoolBranch[];
  orgFallbackMapUrl?: string;
  schoolName: string;
  primaryPhone: string;
  theme: WebsiteThemeMeta;
}

interface ResolvedBranchMap {
  branch: PublicSchoolBranch;
  index: number;
  embedUrl: string;
  directionsUrl: string;
  isCustomEmbed: boolean;
}

/**
 * Khối bản đồ Google Maps đa chi nhánh cho trang Liên hệ:
 * - Tự động chọn chi nhánh đầu tiên có bản đồ/địa chỉ để tránh hiển thị khung trống.
 * - Hỗ trợ chuyển tab từng chi nhánh hoặc bật chế độ "Xem tất cả bản đồ" cùng lúc khi có >= 2 cơ sở có bản đồ.
 * - Có nút "Chỉ đường Google Maps" mở trực tiếp ứng dụng Google Maps / tab mới.
 */
export const BranchGoogleMapsPanel: React.FC<BranchGoogleMapsPanelProps> = ({
  branches,
  orgFallbackMapUrl,
  schoolName,
  primaryPhone,
  theme,
}) => {
  const resolvedList = useMemo<ResolvedBranchMap[]>(() => {
    return branches.map((branch, index) => {
      const custom = String(branch.map_embed_url || "").trim();
      const embedUrl = buildBranchMapEmbedUrl(branch, orgFallbackMapUrl);
      const directionsUrl = buildBranchDirectionsUrl(branch);
      return {
        branch,
        index,
        embedUrl,
        directionsUrl,
        isCustomEmbed: Boolean(custom),
      };
    });
  }, [branches, orgFallbackMapUrl]);

  const mappable = useMemo(() => resolvedList.filter((it) => Boolean(it.embedUrl)), [resolvedList]);
  const unmappedCount = branches.length - mappable.length;

  const [selectedId, setSelectedId] = useState<string>(() => mappable[0]?.branch.id || "");
  const [viewAll, setViewAll] = useState(false);

  if (mappable.length === 0) return null;

  const activeItem = mappable.find((it) => it.branch.id === selectedId) || mappable[0];
  const showingAll = viewAll && mappable.length >= 2;
  const branchBadgeLabel = (item: ResolvedBranchMap) =>
    branches.length > 1 ? `Cơ sở ${item.index + 1}` : "Trụ sở chính";

  return (
    <div
      id="ban-do-co-so"
      className="bg-white border border-slate-200 rounded-sm overflow-hidden shadow-2xs"
    >
      {/* Top Toolbar */}
      <div className="px-5 py-4 border-b border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-2">
            <MapPin className={`w-4 h-4 shrink-0 ${theme.accentText}`} />
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-900">
              Bản đồ hệ thống cơ sở ({mappable.length}/{branches.length})
            </h2>
          </div>
          <p className="text-xs text-slate-600">
            {unmappedCount > 0
              ? `Chọn cơ sở để xem vị trí và chỉ đường. ${unmappedCount} cơ sở khác chưa cập nhật địa chỉ cụ thể — vui lòng liên hệ hotline.`
              : branches.length > 1
                ? "Chọn từng chi nhánh hoặc mở chế độ xem tất cả bản đồ cùng lúc."
                : `Vị trí và hướng dẫn chỉ đường đến ${schoolName}.`}
          </p>
        </div>

        {mappable.length >= 2 && (
          <button
            type="button"
            onClick={() => setViewAll((v) => !v)}
            className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-sm text-xs font-bold border transition cursor-pointer shrink-0 ${
              showingAll
                ? `${theme.accentBg} text-white border-transparent`
                : "bg-slate-50 text-slate-800 border-slate-300 hover:bg-slate-100"
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>
              {showingAll ? "Xem theo từng cơ sở" : `Xem tất cả bản đồ (${mappable.length})`}
            </span>
          </button>
        )}
      </div>

      {/* Branch Switcher Tabs (single map mode when >= 2 mappable) */}
      {!showingAll && mappable.length >= 2 && (
        <div className="px-5 py-3 bg-[#F8F9FA] border-b border-slate-200 flex flex-wrap gap-2">
          {mappable.map((item) => {
            const isActive = item.branch.id === activeItem.branch.id;
            return (
              <button
                key={item.branch.id}
                type="button"
                onClick={() => setSelectedId(item.branch.id)}
                className={`px-3.5 py-2 rounded-sm text-xs font-bold transition cursor-pointer border inline-flex items-center gap-1.5 ${
                  isActive
                    ? `${theme.accentBg} text-white border-transparent shadow-2xs`
                    : "bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:text-slate-900"
                }`}
              >
                <span className={isActive ? "opacity-90" : "text-slate-500"}>
                  {branchBadgeLabel(item)}:
                </span>
                <span>{item.branch.name}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Map Body */}
      {showingAll ? (
        <div className="p-4 sm:p-5 bg-[#F8F9FA] grid grid-cols-1 md:grid-cols-2 gap-4">
          {mappable.map((item) => {
            const phone = item.branch.phone || primaryPhone;
            return (
              <div
                key={item.branch.id}
                className="bg-white border border-slate-200 rounded-sm overflow-hidden flex flex-col"
              >
                <div className="px-4 py-3 border-b border-slate-200 flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`px-1.5 py-0.5 rounded-sm text-[10px] font-extrabold uppercase text-white ${theme.accentBg}`}
                      >
                        {branchBadgeLabel(item)}
                      </span>
                      <span className="text-xs font-extrabold text-slate-900 truncate">
                        {item.branch.name}
                      </span>
                    </div>
                    {item.branch.address && (
                      <p className="text-[11px] text-slate-600 line-clamp-2">
                        {item.branch.address}
                      </p>
                    )}
                    {phone && (
                      <a
                        href={`tel:${phone.replace(/\s+/g, "")}`}
                        className={`inline-flex items-center gap-1 text-[11px] font-bold ${theme.accentText} hover:underline`}
                      >
                        <Phone className="w-3 h-3" />
                        <span>{phone}</span>
                      </a>
                    )}
                  </div>
                  {item.directionsUrl && (
                    <a
                      href={item.directionsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-sm text-[11px] font-bold border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 shrink-0 transition`}
                    >
                      <Navigation className="w-3 h-3" />
                      <span>Chỉ đường</span>
                    </a>
                  )}
                </div>
                <div className="h-64 bg-slate-100">
                  <iframe
                    src={item.embedUrl}
                    className="w-full h-full border-0"
                    loading="lazy"
                    allowFullScreen
                    referrerPolicy="no-referrer-when-downgrade"
                    title={`Bản đồ ${item.branch.name}`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div>
          <div className="px-5 py-3 bg-white border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`px-2 py-0.5 rounded-sm text-[10px] font-extrabold uppercase text-white ${theme.accentBg}`}
                >
                  {branchBadgeLabel(activeItem)}
                </span>
                <span className="text-xs sm:text-sm font-extrabold text-slate-900">
                  {activeItem.branch.name}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                {activeItem.branch.address && <span>{activeItem.branch.address}</span>}
                {(activeItem.branch.phone || primaryPhone) && (
                  <a
                    href={`tel:${(activeItem.branch.phone || primaryPhone).replace(/\s+/g, "")}`}
                    className={`inline-flex items-center gap-1 font-bold ${theme.accentText} hover:underline`}
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>{activeItem.branch.phone || primaryPhone}</span>
                  </a>
                )}
              </div>
            </div>

            {activeItem.directionsUrl && (
              <a
                href={activeItem.directionsUrl}
                target="_blank"
                rel="noreferrer"
                className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-sm text-xs font-extrabold uppercase tracking-wide shrink-0 transition ${theme.ctaBtn}`}
              >
                <Navigation className="w-3.5 h-3.5" />
                <span>Mở Google Maps</span>
                <ExternalLink className="w-3 h-3 opacity-80" />
              </a>
            )}
          </div>

          <div className="h-72 sm:h-96 bg-slate-100">
            <iframe
              key={activeItem.branch.id}
              src={activeItem.embedUrl}
              className="w-full h-full border-0"
              loading="lazy"
              allowFullScreen
              referrerPolicy="no-referrer-when-downgrade"
              title={`Bản đồ ${activeItem.branch.name}`}
            />
          </div>
        </div>
      )}
    </div>
  );
};
