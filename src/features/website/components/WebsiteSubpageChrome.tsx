"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Phone, Quote, Star } from "lucide-react";
import type { PublicSchoolWebsiteData, WebsiteSiteSection } from "@/types/website";
import { buildFallbackSubjects, buildSiteHref, type SiteRouteContext } from "@/lib/websiteDefaults";
import type { WebsiteThemeMeta } from "./websiteTheme";
import { SubpageHeaderArtwork } from "./WebsiteArtworks";

interface SubpageHeroBannerProps {
  title: string;
  breadcrumbLabel: string;
  parentBreadcrumb?: { label: string; href: string };
  subtitle?: string;
  headingAs?: "h1" | "p";
  theme: WebsiteThemeMeta;
  routeCtx: SiteRouteContext;
  coverImageUrl?: string;
}

/** Subpage Breadcrumb Hero Banner chuẩn thương mại */
export const SubpageHeroBanner: React.FC<SubpageHeroBannerProps> = ({
  title,
  breadcrumbLabel,
  parentBreadcrumb,
  subtitle,
  headingAs = "h1",
  theme,
  routeCtx,
  coverImageUrl,
}) => {
  const HeadingTag = headingAs;
  return (
    <section className="relative bg-[#22272E] text-white overflow-hidden border-b border-slate-800">
      {coverImageUrl ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={coverImageUrl}
            alt={title}
            className="absolute inset-0 w-full h-full object-cover opacity-25"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#1D2228] via-[#1D2228]/90 to-[#1D2228]/55" />
        </>
      ) : (
        <SubpageHeaderArtwork />
      )}

      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        <div className="max-w-2xl space-y-2.5">
          <HeadingTag className="text-2xl sm:text-3xl lg:text-4xl font-extrabold uppercase tracking-wide text-white">
            {title}
          </HeadingTag>
          <div className={`w-12 h-0.5 ${theme.accentBg}`} />
          {subtitle && <p className="text-xs sm:text-sm text-slate-300 max-w-xl">{subtitle}</p>}
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-2 text-xs text-slate-300/90 pt-1"
          >
            <Link href={buildSiteHref("home", routeCtx)} className="hover:text-white transition">
              Trang chủ
            </Link>
            {parentBreadcrumb && (
              <>
                <span className="opacity-50">/</span>
                <Link href={parentBreadcrumb.href} className="hover:text-white transition">
                  {parentBreadcrumb.label}
                </Link>
              </>
            )}
            <span className="opacity-50">/</span>
            <span className="text-white font-semibold line-clamp-1">{breadcrumbLabel}</span>
          </nav>
        </div>
      </div>
    </section>
  );
};

interface WebsiteSidebarProps {
  data: PublicSchoolWebsiteData;
  theme: WebsiteThemeMeta;
  activeSection: WebsiteSiteSection;
  routeCtx: SiteRouteContext;
  activeProgramId?: string;
}

/** Cột Sidebar chuẩn thương mại (KHÓA HỌC + THÔNG TIN + ĐÁNH GIÁ PHỤ HUYNH Carousel + Hotline) */
export const WebsiteSidebar: React.FC<WebsiteSidebarProps> = ({
  data,
  theme,
  activeSection,
  routeCtx,
  activeProgramId,
}) => {
  const { school, branches, subjects, profile, programs } = data;
  const hrefFor = (sec: WebsiteSiteSection, hash?: string) => buildSiteHref(sec, routeCtx, hash);
  const primaryPhone = school.phone || branches.find((b) => b.phone)?.phone || "";
  const ctaHref = profile.show_trial_form
    ? hrefFor("contact", "dang-ky-hoc-thu")
    : hrefFor("contact");
  const ctaLabel = profile.show_trial_form ? "Đăng ký học thử" : "Liên hệ tư vấn";

  const fallbackSubjects = buildFallbackSubjects(subjects);

  const testimonials =
    profile.testimonials.length > 0
      ? profile.testimonials
      : [
          {
            title: "Chuyên nghiệp — Tận tâm",
            author: "Phụ huynh học viên",
            role: `Gia đình đồng hành cùng ${school.name}`,
            content: `Giảng viên tại ${school.name} rất tận tâm, lộ trình bài bản và minh bạch. Con luôn hào hứng mỗi buổi lên lớp và tiến bộ rõ rệt!`,
            rating: 5,
          },
        ];

  const [tIdx, setTIdx] = useState(0);
  const safeIdx = tIdx % testimonials.length;
  const activeReview = testimonials[safeIdx];

  const infoLinks: Array<{ section: WebsiteSiteSection; label: string; href: string }> = [
    { section: "about", label: "Về chúng tôi (Sứ mệnh & Tầm nhìn)", href: hrefFor("about") },
    { section: "teachers", label: "Đội ngũ giảng viên", href: hrefFor("teachers") },
    { section: "news", label: "Tin tức & Sự kiện nổi bật", href: hrefFor("news") },
    { section: "contact", label: ctaLabel, href: hrefFor("contact") },
  ];

  return (
    <aside className="space-y-8">
      {/* KHỐI 1: KHÓA HỌC */}
      <div>
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
          Khóa học &amp; Bộ môn
        </h3>
        <div className={`w-9 h-0.5 ${theme.accentBg} mt-2 mb-3.5`} />
        <div className="divide-y divide-slate-200/80 dark:divide-slate-800 border border-slate-200/80 dark:border-slate-800 bg-[#F4F5F6] dark:bg-slate-900">
          {programs.length > 0
            ? programs.map((prog) => {
                const isCurrent = activeProgramId === prog.id;
                return (
                  <Link
                    key={prog.id}
                    href={hrefFor("programs", `prog-${prog.id}`)}
                    className={`block px-4 py-3 text-xs font-semibold transition border-l-2 ${
                      isCurrent
                        ? `bg-white dark:bg-slate-950 ${theme.accentBorder} ${theme.accentText}`
                        : "border-transparent text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800/80 hover:text-slate-950 dark:hover:text-white"
                    }`}
                  >
                    {prog.title}
                  </Link>
                );
              })
            : fallbackSubjects.map((subj) => (
                <Link
                  key={subj.anchorId}
                  href={hrefFor("programs", subj.anchorId)}
                  className="block px-4 py-3 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800/80 transition border-l-2 border-transparent"
                >
                  {subj.name}
                </Link>
              ))}
        </div>
      </div>

      {/* KHỐI 2: THÔNG TIN */}
      <div>
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
          Thông tin trung tâm
        </h3>
        <div className={`w-9 h-0.5 ${theme.accentBg} mt-2 mb-3.5`} />
        <div className="divide-y divide-slate-200/80 dark:divide-slate-800 border border-slate-200/80 dark:border-slate-800 bg-[#F4F5F6] dark:bg-slate-900">
          {infoLinks.map((item) => {
            const active = activeSection === item.section;
            return (
              <Link
                key={item.section}
                href={item.href}
                className={`block px-4 py-3 text-xs font-semibold transition border-l-2 ${
                  active
                    ? `bg-white dark:bg-slate-950 ${theme.accentBorder} ${theme.accentText}`
                    : "border-transparent text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800/80"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          <Link
            href="/phu-huynh"
            className="block px-4 py-3 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800/80 border-l-2 border-transparent transition"
          >
            Tra cứu lịch học &amp; học phí (Phụ huynh)
          </Link>
        </div>
      </div>

      {/* KHỐI 3: ĐÁNH GIÁ PHỤ HUYNH (CAROUSEL) */}
      {profile.show_testimonials && activeReview && (
        <div>
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
                Đánh giá phụ huynh
              </h3>
              <div className={`w-9 h-0.5 ${theme.accentBg} mt-2`} />
            </div>
            {testimonials.length > 1 && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    setTIdx((i) => (i - 1 + testimonials.length) % testimonials.length)
                  }
                  aria-label="Đánh giá trước"
                  className="p-1 rounded-sm border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setTIdx((i) => (i + 1) % testimonials.length)}
                  aria-label="Đánh giá sau"
                  className="p-1 rounded-sm border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          <div className="mt-3.5 p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-3 shadow-2xs">
            <Quote className={`w-7 h-7 mx-auto ${theme.accentText} opacity-80`} />
            {activeReview.title && (
              <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                {activeReview.title}
              </div>
            )}
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              &ldquo;{activeReview.content}&rdquo;
            </p>
            <div className="flex items-center justify-center gap-0.5 text-amber-400">
              {Array.from({ length: activeReview.rating || 5 }).map((_, i) => (
                <Star key={i} className="w-3.5 h-3.5 fill-amber-400" />
              ))}
            </div>
            <div className="pt-2 flex flex-col items-center gap-1.5">
              {activeReview.avatar_url ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={activeReview.avatar_url}
                    alt={activeReview.author}
                    className="w-12 h-12 rounded-full object-cover border-2 border-slate-200 dark:border-slate-700"
                  />
                </>
              ) : (
                <div
                  className={`w-11 h-11 rounded-full ${theme.softBg} ${theme.softText} border ${theme.softBorder} flex items-center justify-center font-black text-sm`}
                >
                  {activeReview.author.trim().charAt(0).toUpperCase()}
                </div>
              )}
              <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                {activeReview.author}
              </div>
              {activeReview.role && (
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {activeReview.role}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* KHỐI 4: TƯ VẤN NHANH */}
      {primaryPhone && (
        <div className={`p-5 ${theme.navBg} text-white rounded-sm space-y-2.5 shadow-sm`}>
          <div className="text-[11px] font-bold uppercase tracking-widest text-white/80">
            Hỗ trợ tuyển sinh
          </div>
          <a
            href={`tel:${primaryPhone.replace(/\s+/g, "")}`}
            className="flex items-center gap-2 text-lg font-black hover:underline"
          >
            <Phone className="w-4 h-4 shrink-0" />
            <span>{primaryPhone}</span>
          </a>
          <p className="text-xs text-white/85 leading-relaxed">
            Đặt lịch kiểm tra năng lực &amp; tư vấn lộ trình học phù hợp cùng giảng viên.
          </p>
          <Link
            href={ctaHref}
            className={`mt-1 block w-full py-2.5 rounded-sm text-center text-xs font-extrabold uppercase tracking-wider ${theme.ctaBtn}`}
          >
            {ctaLabel}
          </Link>
        </div>
      )}
    </aside>
  );
};
