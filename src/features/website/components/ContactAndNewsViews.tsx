"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Calendar, Clock, Mail, MapPin, Phone } from "lucide-react";
import type { PublicSchoolWebsiteData, WebsitePostCategory } from "@/types/website";
import { buildPostHref, type SiteRouteContext } from "@/lib/websiteDefaults";
import { POST_CATEGORY_LABELS, splitPostDateBadge, type WebsiteThemeMeta } from "./websiteTheme";
import { EditorialCardBackdrop } from "./WebsiteArtworks";
import { SubpageHeroBanner, WebsiteSidebar } from "./WebsiteSubpageChrome";
import { TrialRegistrationSection } from "./TrialRegistrationSection";

interface SubpageBaseProps {
  data: PublicSchoolWebsiteData;
  theme: WebsiteThemeMeta;
  routeCtx: SiteRouteContext;
}

/* ============================================================================
 * 3. TIN TỨC & SỰ KIỆN (CATEGORY FILTERS + FLOATING DATE BADGE CARDS)
 * ========================================================================== */
export const NewsListPageView: React.FC<SubpageBaseProps> = ({ data, theme, routeCtx }) => {
  const { school, profile, posts } = data;
  const [catFilter, setCatFilter] = useState<"all" | WebsitePostCategory>("all");

  const filtered = catFilter === "all" ? posts : posts.filter((p) => p.category === catFilter);

  const filterTabs: Array<{ id: "all" | WebsitePostCategory; label: string }> = [
    { id: "all", label: `Tất cả (${posts.length})` },
    { id: "event", label: "Sự kiện" },
    { id: "enrollment", label: "Tuyển sinh" },
    { id: "recital", label: "Biểu diễn" },
    { id: "news", label: "Tin tức & Kiến thức" },
    { id: "notice", label: "Thông báo" },
  ];

  return (
    <>
      <SubpageHeroBanner
        title="Tin tức & Sự kiện"
        breadcrumbLabel="Tin tức & Sự kiện"
        subtitle={`Cập nhật hoạt động biểu diễn, lịch khai giảng và chia sẻ kiến thức từ ${school.name}`}
        theme={theme}
        routeCtx={routeCtx}
        coverImageUrl={profile.hero_image_url}
      />

      <section className="py-10 sm:py-14 bg-white dark:bg-slate-950">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-9 items-start">
          <div className="lg:col-span-8 space-y-6">
            <div className="flex flex-wrap gap-2 pb-4 border-b border-slate-200 dark:border-slate-800">
              {filterTabs.map((tab) => {
                const active = catFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCatFilter(tab.id)}
                    className={`px-3.5 py-2 rounded-sm text-xs font-bold transition cursor-pointer ${
                      active
                        ? `${theme.accentBg} text-white`
                        : "bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {filtered.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {filtered.map((post) => {
                  const dateBadge = splitPostDateBadge(post.event_date || post.created_at);
                  const catMeta = POST_CATEGORY_LABELS[post.category] || POST_CATEGORY_LABELS.event;
                  return (
                    <Link
                      key={post.id}
                      href={buildPostHref(post.slug, routeCtx)}
                      className="group bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-sm overflow-hidden flex flex-col hover:shadow-md transition"
                    >
                      <div className="relative aspect-[16/10] bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        {post.cover_image_url ? (
                          <>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={post.cover_image_url}
                              alt={post.title}
                              className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                            />
                          </>
                        ) : (
                          <EditorialCardBackdrop
                            title={post.title}
                            subtitle={catMeta.label}
                            accentGradient={theme.heroGradient}
                          />
                        )}
                        <div
                          className={`absolute top-2.5 left-2.5 ${theme.accentBg} text-white px-2.5 py-1.5 text-center shadow-md min-w-[64px]`}
                        >
                          <div className="text-[9px] font-bold uppercase tracking-wider border-b border-white/35 pb-0.5">
                            {dateBadge.monthLabel}
                          </div>
                          <div className="text-base font-black leading-tight pt-0.5">
                            {dateBadge.dayLabel}
                          </div>
                        </div>
                      </div>

                      <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                        <div className="space-y-2">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-sm text-[10px] font-bold border ${catMeta.badgeClass}`}
                          >
                            {catMeta.label}
                          </span>
                          <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white leading-snug line-clamp-2 group-hover:underline">
                            {post.title}
                          </h3>
                          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-3">
                            {post.summary || post.content}
                          </p>
                        </div>

                        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-bold">
                          <span className={theme.accentText}>Đọc chi tiết →</span>
                          {post.event_location && (
                            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate max-w-[140px]">
                              {post.event_location}
                            </span>
                          )}
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className="p-10 rounded-sm border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-3">
                <Calendar className="w-10 h-10 mx-auto text-slate-400" />
                <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                  Chưa có bài viết nào trong chuyên mục này
                </p>
                {catFilter !== "all" && posts.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setCatFilter("all")}
                    className={`px-4 py-2 rounded-sm text-xs font-bold cursor-pointer ${theme.primaryBtn}`}
                  >
                    Xem tất cả bài viết ({posts.length})
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="lg:col-span-4 lg:sticky lg:top-16">
            <WebsiteSidebar data={data} theme={theme} activeSection="news" routeCtx={routeCtx} />
          </div>
        </div>
      </section>
    </>
  );
};

/* ============================================================================
 * 4. LIÊN HỆ & ĐĂNG KÝ HỌC THỬ (BRANCH DIRECTORY + MAP + FAQ + TRIAL FORM)
 * ========================================================================== */
interface ContactPageViewProps extends SubpageBaseProps {
  initialProgram?: string;
}

export const ContactPageView: React.FC<ContactPageViewProps> = ({
  data,
  theme,
  routeCtx,
  initialProgram = "",
}) => {
  const { school, branches, profile } = data;
  const showHoursCard = Boolean(profile.working_hours || profile.contact_email);
  const totalCards = branches.length + (showHoursCard ? 1 : 0);
  const gridCols = totalCards <= 2 ? "md:grid-cols-2" : "md:grid-cols-3";

  return (
    <>
      <SubpageHeroBanner
        title={profile.show_trial_form ? "Liên hệ & Đăng ký học thử" : "Liên hệ trung tâm"}
        breadcrumbLabel="Liên hệ"
        subtitle={`Thông tin hệ thống cơ sở, bản đồ chỉ đường và tư vấn trực tuyến tại ${school.name}`}
        theme={theme}
        routeCtx={routeCtx}
        coverImageUrl={profile.hero_image_url}
      />

      <section className="py-10 sm:py-12 bg-[#F8F9FA] dark:bg-slate-900/40">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
          <div className={`grid grid-cols-1 ${gridCols} gap-5`}>
            {branches.map((br, idx) => (
              <div
                key={br.id}
                className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-sm space-y-3 shadow-2xs"
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-sm text-[10px] font-extrabold uppercase text-white ${theme.accentBg}`}
                  >
                    {branches.length > 1 ? `Cơ sở ${idx + 1}` : "Trụ sở chính"}
                  </span>
                  <h2 className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                    {br.name}
                  </h2>
                </div>
                {br.address && (
                  <div className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    <MapPin className="w-4 h-4 mt-0.5 shrink-0 text-slate-400" />
                    <span>{br.address}</span>
                  </div>
                )}
                {br.phone && (
                  <a
                    href={`tel:${br.phone.replace(/\s+/g, "")}`}
                    className={`flex items-center gap-2 text-xs font-extrabold ${theme.accentText} hover:underline`}
                  >
                    <Phone className="w-4 h-4 shrink-0" />
                    <span>{br.phone}</span>
                  </a>
                )}
              </div>
            ))}

            {showHoursCard && (
              <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-sm space-y-3 shadow-2xs">
                <div className="text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
                  Giờ làm việc &amp; Hỗ trợ
                </div>
                {profile.working_hours && (
                  <div className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
                    <Clock className={`w-4 h-4 shrink-0 mt-0.5 ${theme.accentText}`} />
                    <span>{profile.working_hours}</span>
                  </div>
                )}
                {profile.contact_email && (
                  <a
                    href={`mailto:${profile.contact_email}`}
                    className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:underline"
                  >
                    <Mail className={`w-4 h-4 shrink-0 ${theme.accentText}`} />
                    <span>{profile.contact_email}</span>
                  </a>
                )}
              </div>
            )}
          </div>

          {profile.map_embed_url && (
            <div className="rounded-sm overflow-hidden border border-slate-200 dark:border-slate-800 h-72 sm:h-80 bg-slate-100 dark:bg-slate-900">
              <iframe
                src={profile.map_embed_url}
                className="w-full h-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                title={`Bản đồ ${school.name}`}
              />
            </div>
          )}
        </div>
      </section>

      <TrialRegistrationSection
        data={data}
        theme={theme}
        preselectedProgram={initialProgram}
        showFaq
      />
    </>
  );
};
