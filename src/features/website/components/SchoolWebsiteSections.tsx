"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  Calendar,
  Gift,
  GraduationCap,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
} from "lucide-react";
import type { PublicSchoolWebsiteData } from "@/types/website";
import { buildPostHref, buildSiteHref, type SiteRouteContext } from "@/lib/websiteDefaults";
import { POST_CATEGORY_LABELS, splitPostDateBadge, type WebsiteThemeMeta } from "./websiteTheme";
import { EditorialCardBackdrop } from "./WebsiteArtworks";

interface SchoolWebsiteSectionsProps {
  data: PublicSchoolWebsiteData;
  theme: WebsiteThemeMeta;
  routeCtx: SiteRouteContext;
}

function renderDiffIcon(iconKey: string) {
  const cls = "w-7 h-7 stroke-[1.5]";
  switch (iconKey) {
    case "users":
      return <Users className={cls} />;
    case "building":
      return <Building2 className={cls} />;
    case "gift":
      return <Gift className={cls} />;
    case "smartphone":
      return <Smartphone className={cls} />;
    case "award":
      return <Award className={cls} />;
    case "shield":
      return <ShieldCheck className={cls} />;
    case "sparkles":
      return <Sparkles className={cls} />;
    default:
      return <BookOpen className={cls} />;
  }
}

export const SchoolWebsiteSections: React.FC<SchoolWebsiteSectionsProps> = ({
  data,
  theme,
  routeCtx,
}) => {
  const { school, profile, teachers, posts } = data;
  const hrefFor = (
    sec: "home" | "about" | "programs" | "teachers" | "news" | "contact",
    hash?: string
  ) => buildSiteHref(sec, routeCtx, hash);

  const pinnedOrNoticePosts = posts.filter(
    (p) => p.is_pinned || p.category === "notice" || p.category === "enrollment"
  );
  const sidebarEvents = (pinnedOrNoticePosts.length > 0 ? pinnedOrNoticePosts : posts).slice(0, 4);
  const articleCards = posts.slice(0, 3);
  const articleGridCls =
    articleCards.length === 1
      ? "grid-cols-1 max-w-md"
      : articleCards.length === 2
        ? "grid-cols-1 sm:grid-cols-2"
        : "grid-cols-1 sm:grid-cols-2 md:grid-cols-3";

  return (
    <>
      {/* 7. SIX ACADEMY DIFFERENTIATORS GRID */}
      {profile.differentiators.length > 0 && (
        <section className="py-14 bg-white dark:bg-slate-950">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
            <div className="text-center space-y-2">
              <h2 className="text-xl sm:text-2xl font-extrabold uppercase tracking-wide text-slate-900 dark:text-white">
                Vì sao phụ huynh tin chọn {school.name}?
              </h2>
              <div className={`w-12 h-0.5 ${theme.accentBg} mx-auto`} />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {profile.differentiators.slice(0, 6).map((item, idx) => (
                <div
                  key={idx}
                  className="p-6 rounded-sm border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 hover:shadow-md hover:border-slate-300 dark:hover:border-slate-700 transition flex items-start gap-4"
                >
                  <div className="text-slate-600 dark:text-slate-300 shrink-0 mt-0.5">
                    {renderDiffIcon(item.icon)}
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                      {item.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 8. DARK CHARCOAL BAND: TIN TỨC & BÀI HỌC (72%) + THÔNG BÁO & SỰ KIỆN MỚI NHẤT (28%) */}
      {profile.show_events && posts.length > 0 && (
        <section id="su-kien" className="py-14 sm:py-16 bg-[#31353B] text-white scroll-mt-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
            <div className="text-center space-y-2.5">
              <h2 className="text-xl sm:text-2xl font-extrabold uppercase tracking-wider text-white">
                Tin tức &amp; Bài học mới nhất
              </h2>
              <div className={`w-12 h-0.5 ${theme.accentBg} mx-auto`} />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
              {/* Left 8 cols: Responsive 1/2/3 Article Cards with Floating Brand Date Badges */}
              <div className={`lg:col-span-8 grid ${articleGridCls} gap-5`}>
                {articleCards.map((post) => {
                  const dateBadge = splitPostDateBadge(post.event_date || post.created_at);
                  const cat = POST_CATEGORY_LABELS[post.category] || POST_CATEGORY_LABELS.event;
                  return (
                    <Link
                      key={post.id}
                      href={buildPostHref(post.slug, routeCtx)}
                      className="group flex flex-col space-y-3"
                    >
                      <div className="relative aspect-[16/10] bg-slate-800 overflow-hidden rounded-sm">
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
                            accentGradient={theme.heroGradient}
                            subtitle={cat.label}
                          />
                        )}

                        <div
                          className={`absolute top-2.5 left-2.5 ${theme.accentBg} text-white px-2.5 py-1.5 text-center shadow-md min-w-[66px]`}
                        >
                          <div className="text-[9px] font-bold uppercase tracking-wider border-b border-white/35 pb-0.5">
                            {dateBadge.monthLabel}
                          </div>
                          <div className="text-base font-black leading-tight pt-0.5">
                            {dateBadge.dayLabel}
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2 flex-1 flex flex-col justify-between">
                        <div className="space-y-1.5">
                          <h3
                            className={`text-xs sm:text-sm font-extrabold uppercase leading-snug text-white group-hover:underline transition line-clamp-2`}
                          >
                            {post.title}
                          </h3>
                          <div className={`text-[11px] font-semibold ${theme.darkSurfaceAccent}`}>
                            {cat.label} • {school.name}
                          </div>
                          <p className="text-xs text-slate-300/90 leading-relaxed line-clamp-3">
                            {post.summary || post.content}
                          </p>
                        </div>
                        <span
                          className={`text-xs font-bold text-white/95 ${theme.darkSurfaceHover} inline-flex items-center gap-1 pt-1`}
                        >
                          Đọc tiếp <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>

              {/* Right 4 cols: THÔNG BÁO & SỰ KIỆN MỚI NHẤT Panel */}
              <div className="lg:col-span-4 bg-[#262A2F] border border-white/10 rounded-sm overflow-hidden shadow-lg">
                <div className={`${theme.accentBg} px-4 py-3.5 flex items-center gap-2.5`}>
                  <Calendar className="w-5 h-5 text-white shrink-0" />
                  <h3 className="text-xs sm:text-sm font-extrabold uppercase tracking-wide text-white">
                    Thông báo &amp; Sự kiện mới nhất
                  </h3>
                </div>
                <div className="divide-y divide-white/10">
                  {sidebarEvents.map((ev) => {
                    const badge = splitPostDateBadge(ev.event_date || ev.created_at);
                    return (
                      <Link
                        key={ev.id}
                        href={buildPostHref(ev.slug, routeCtx)}
                        className="flex items-start gap-3.5 p-4 hover:bg-white/5 transition group"
                      >
                        <div className="text-center shrink-0 min-w-[54px] pr-2 border-r border-white/10">
                          <div className="text-[10px] font-semibold text-slate-400">
                            {badge.monthLabel}
                          </div>
                          <div className="text-lg font-black text-white leading-none mt-0.5">
                            {badge.dayLabel}
                          </div>
                        </div>
                        <div className="min-w-0 space-y-1">
                          <div className="text-xs font-bold text-white group-hover:underline leading-snug line-clamp-2">
                            {ev.title}
                          </div>
                          {ev.event_location && (
                            <div className="text-[11px] text-slate-400 truncate">
                              {ev.event_location}
                            </div>
                          )}
                        </div>
                      </Link>
                    );
                  })}
                </div>
                <div className="px-4 py-3.5 border-t border-white/10">
                  <Link
                    href={hrefFor("news")}
                    className={`text-xs font-bold ${theme.darkSurfaceAccent} ${theme.darkSurfaceHover} inline-flex items-center gap-1.5`}
                  >
                    <span>Xem tất cả sự kiện</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 9. ĐỘI NGŨ GIẢNG VIÊN TIÊU BIỂU */}
      {profile.show_teachers && teachers.length > 0 && (
        <section
          id="doi-ngu-giao-vien"
          className="py-14 bg-white dark:bg-slate-950 border-b border-slate-200/80 dark:border-slate-800 scroll-mt-16"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h2 className="text-xl sm:text-2xl font-extrabold uppercase tracking-wide text-slate-900 dark:text-white">
                  Đội ngũ giảng viên chuyên môn
                </h2>
                <div className={`w-12 h-0.5 ${theme.accentBg} mt-2.5`} />
              </div>
              <Link
                href={hrefFor("teachers")}
                className={`inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider ${theme.accentText} hover:underline`}
              >
                <span>Xem hồ sơ toàn bộ giảng viên</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-7">
              {teachers.slice(0, 4).map((tc) => (
                <div key={tc.id} className="group space-y-4">
                  <div className="relative pr-3 pb-3">
                    <div
                      className={`absolute right-0 bottom-0 top-3 left-3 ${theme.portraitOffsetBg} rounded-xs`}
                      aria-hidden="true"
                    />
                    <div className="relative z-10 aspect-[4/4.2] bg-slate-100 dark:bg-slate-800 overflow-hidden border border-slate-200 dark:border-slate-700">
                      {tc.avatar_url ? (
                        <>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={tc.avatar_url}
                            alt={tc.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                          />
                        </>
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-800 dark:to-slate-900 text-slate-500 dark:text-slate-400 gap-2">
                          <GraduationCap className="w-10 h-10 opacity-60" />
                          <span className="font-serif text-xl font-bold text-slate-700 dark:text-slate-200">
                            {tc.name.trim().charAt(0).toUpperCase()}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <h3 className="text-sm font-extrabold uppercase tracking-wide text-slate-900 dark:text-white">
                      {tc.name}
                    </h3>
                    <div className={`text-xs font-bold ${theme.accentText}`}>
                      {tc.public_title || tc.specialty || "Giảng viên chuyên môn"}
                    </div>
                    {tc.public_bio && (
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-3 pt-1">
                        {tc.public_bio}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 10. FULL-WIDTH PROMO BANNER + CENTERED TRIAL INVITATION */}
      {profile.promo_banner_text && (
        <section className={`${theme.promoBannerBg} text-white py-5 sm:py-6`}>
          <div className="max-w-5xl mx-auto px-4 sm:px-6 text-center">
            <p className="text-sm sm:text-lg font-extrabold tracking-wide leading-snug">
              {profile.promo_banner_text}
            </p>
          </div>
        </section>
      )}

      {profile.show_trial_form && (
        <section className="py-12 sm:py-14 bg-[#FAFAFA] dark:bg-slate-900/40">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center space-y-4">
            <div className="flex items-center justify-center gap-4">
              <span className="hidden sm:block h-px w-20 bg-slate-300 dark:bg-slate-700" />
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
                Hãy tham gia và trải nghiệm buổi học thử miễn phí!
              </h2>
              <span className="hidden sm:block h-px w-20 bg-slate-300 dark:bg-slate-700" />
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-2xl mx-auto leading-relaxed">
              Nếu Quý phụ huynh cần tư vấn môn học phù hợp với độ tuổi hoặc muốn cho bé trực tiếp
              trải nghiệm phương pháp giảng dạy tại {school.name}, hãy đăng ký ngay hôm nay!
            </p>
            <div className="pt-1">
              <a
                href="#dang-ky-hoc-thu"
                className={`inline-block px-7 py-2.5 rounded-sm border-2 text-xs sm:text-sm font-extrabold uppercase tracking-wider transition ${theme.ctaOutline}`}
              >
                Đăng ký ngay!
              </a>
            </div>
          </div>
        </section>
      )}
    </>
  );
};
