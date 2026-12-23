"use client";

import React from "react";
import Link from "next/link";
import { Building2, Lightbulb, MapPin, Phone } from "lucide-react";
import type { PublicSchoolWebsiteData } from "@/types/website";
import { buildSiteHref, type SiteRouteContext } from "@/lib/websiteDefaults";
import { CORE_VALUE_BADGE_STYLES, type WebsiteThemeMeta } from "./websiteTheme";
import { AcademyCrestLogo, SheetMusicWatermark } from "./WebsiteArtworks";
import { SubpageHeroBanner, WebsiteSidebar } from "./WebsiteSubpageChrome";

interface AboutUsPageViewProps {
  data: PublicSchoolWebsiteData;
  theme: WebsiteThemeMeta;
  routeCtx: SiteRouteContext;
}

/**
 * Trang "VỀ CHÚNG TÔI" chuẩn thương mại (lấy cảm hứng từ sinfonia.vn/pages/ve-chung-toi,
 * tự thích ứng theo 6 bảng màu thương hiệu & đạt chuẩn tương phản WCAG AA).
 */
export const AboutUsPageView: React.FC<AboutUsPageViewProps> = ({ data, theme, routeCtx }) => {
  const { school, branches, profile } = data;
  const primaryPhoto =
    profile.about_image_url || profile.hero_image_url || profile.gallery[0]?.url || "";
  const secondaryPhoto =
    profile.about_secondary_image_url || profile.gallery[1]?.url || profile.gallery[0]?.url || "";
  const aboutParagraphs = profile.about_content
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <>
      <SubpageHeroBanner
        title="Về chúng tôi"
        breadcrumbLabel="Về chúng tôi"
        subtitle={`Sứ mệnh — Tầm nhìn — Giá trị cốt lõi của ${school.name}`}
        theme={theme}
        routeCtx={routeCtx}
        coverImageUrl={profile.hero_image_url}
      />

      <section className="py-10 sm:py-14 bg-white dark:bg-slate-950">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-9 items-start">
          {/* LEFT MAIN EDITORIAL COLUMN */}
          <div className="lg:col-span-8 space-y-7">
            {/* PANEL 1: EDITORIAL COVER BANNER */}
            <div className="relative overflow-hidden rounded-sm min-h-[280px] sm:min-h-[330px] bg-slate-900 text-white flex flex-col items-center justify-center p-8 sm:p-12 text-center shadow-md">
              {primaryPhoto && (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={primaryPhoto}
                    alt={school.name}
                    className="absolute inset-0 w-full h-full object-cover opacity-25 mix-blend-luminosity"
                  />
                </>
              )}
              <div className={`absolute inset-0 bg-gradient-to-br ${theme.aboutCoverBg}`} />

              <svg
                viewBox="0 0 120 120"
                className="absolute -top-6 -left-6 w-28 h-28 text-amber-300/40 pointer-events-none"
                aria-hidden="true"
              >
                {Array.from({ length: 10 }).map((_, i) => (
                  <line
                    key={i}
                    x1={i * 12}
                    y1="0"
                    x2="0"
                    y2={i * 12}
                    stroke="currentColor"
                    strokeWidth="2"
                  />
                ))}
              </svg>
              <svg
                viewBox="0 0 120 120"
                className="absolute -bottom-6 -right-6 w-28 h-28 text-white/25 pointer-events-none"
                aria-hidden="true"
              >
                {Array.from({ length: 10 }).map((_, i) => (
                  <line
                    key={i}
                    x1={120 - i * 12}
                    y1="120"
                    x2="120"
                    y2={120 - i * 12}
                    stroke="currentColor"
                    strokeWidth="2"
                  />
                ))}
              </svg>

              <div className="relative z-10 space-y-4 max-w-xl">
                <div className="flex justify-center">
                  {profile.logo_url ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={profile.logo_url}
                        alt={school.name}
                        className="w-16 h-16 rounded-sm object-contain bg-white/95 p-0.5 border-2 border-white/80 shadow-lg"
                      />
                    </>
                  ) : (
                    <AcademyCrestLogo
                      name={school.name}
                      sizeClass="w-16 h-16"
                      bgClass={theme.crestBg}
                    />
                  )}
                </div>

                <div className="space-y-1.5">
                  <h2 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight">
                    Về chúng tôi
                  </h2>
                  <p className="font-serif text-xl sm:text-2xl text-white/95">Sứ mệnh – Tầm Nhìn</p>
                  <div className="flex items-center justify-center gap-2.5 pt-1">
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-300 text-slate-950 text-[11px] font-black uppercase tracking-wider">
                      và
                    </span>
                    <span className="font-serif text-2xl sm:text-3xl font-bold">
                      Giá trị cốt lõi
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* PANEL 2: SỨ MỆNH & TẦM NHÌN SPLIT ARTWORK (WCAG AA CONTRAST >= 5.3:1) */}
            <div className="relative overflow-hidden rounded-sm bg-gradient-to-br from-[#8A7C34] via-[#9C8D3E] to-[#7A6D2D] text-white shadow-md">
              <SheetMusicWatermark className="text-white opacity-20" />

              <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-5 p-6 sm:p-8 items-center">
                <div
                  className={`md:col-span-5 ${theme.aboutMissionBg} rounded-[28px] p-6 shadow-lg space-y-3 border border-white/15`}
                >
                  <div className="text-center space-y-1.5">
                    <h3 className="font-serif text-2xl font-bold uppercase tracking-wide">
                      Sứ mệnh
                    </h3>
                    <div className="flex items-center justify-center gap-1.5" aria-hidden="true">
                      <span className="w-1.5 h-1.5 rounded-full border border-white/80" />
                      <span className="w-1.5 h-1.5 rounded-full border border-white/80" />
                      <span className="w-1.5 h-1.5 rounded-full border border-white/80" />
                      <span className="w-1.5 h-1.5 rounded-full border border-white/80" />
                    </div>
                  </div>
                  <p className="text-xs sm:text-[13px] leading-relaxed text-white text-justify">
                    {profile.mission_text}
                  </p>
                </div>

                {/* Center Medallions + Lightbulb Badge */}
                <div className="md:col-span-2 flex md:flex-col items-center justify-center gap-3 py-1">
                  <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full border-4 border-white overflow-hidden shadow-lg bg-slate-900 shrink-0">
                    {primaryPhoto ? (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={primaryPhoto}
                          alt="Học viên thực hành"
                          className="w-full h-full object-cover"
                        />
                      </>
                    ) : (
                      <div
                        className={`w-full h-full flex items-center justify-center bg-gradient-to-br ${theme.heroGradient} font-serif text-2xl font-bold`}
                      >
                        {school.name.charAt(0).toUpperCase()}
                      </div>
                    )}
                  </div>

                  <div className="w-11 h-11 rounded-full bg-[#F8E24B] text-slate-950 flex items-center justify-center shadow-md border-2 border-white -my-4 z-10 shrink-0">
                    <Lightbulb className="w-5 h-5" />
                  </div>

                  <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full border-4 border-white overflow-hidden shadow-lg bg-slate-900 shrink-0">
                    {secondaryPhoto ? (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={secondaryPhoto}
                          alt="Không gian học tập"
                          className="w-full h-full object-cover"
                        />
                      </>
                    ) : (
                      <div
                        className={`w-full h-full flex items-center justify-center ${theme.crestBg} font-serif text-xs font-bold uppercase tracking-widest px-2 text-center`}
                      >
                        {school.code || "ACADEMY"}
                      </div>
                    )}
                  </div>
                </div>

                <div
                  className={`md:col-span-5 ${theme.aboutVisionBg} rounded-[28px] p-6 shadow-lg space-y-3 border border-white/15`}
                >
                  <div className="text-center space-y-1.5">
                    <h3 className="font-serif text-2xl font-bold uppercase tracking-wide">
                      Tầm nhìn
                    </h3>
                    <div className="flex items-center justify-center gap-1.5" aria-hidden="true">
                      <span className="w-1.5 h-1.5 rounded-full border border-white/80" />
                      <span className="w-1.5 h-1.5 rounded-full border border-white/80" />
                      <span className="w-1.5 h-1.5 rounded-full border border-white/80" />
                      <span className="w-1.5 h-1.5 rounded-full border border-white/80" />
                    </div>
                  </div>
                  <p className="text-xs sm:text-[13px] leading-relaxed text-white text-justify">
                    {profile.vision_text}
                  </p>
                </div>
              </div>
            </div>

            {/* PANEL 3: GIÁ TRỊ CỐT LÕI (THEME GRADIENT + HIGH-CONTRAST PILL BADGES) */}
            {profile.core_values.length > 0 && (
              <div
                className={`relative overflow-hidden rounded-sm bg-gradient-to-br ${theme.aboutValuesGradient} text-white p-6 sm:p-8 shadow-md`}
              >
                <SheetMusicWatermark className="text-white opacity-15" />

                <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                  <div className="md:col-span-4 flex flex-col items-center">
                    <div className="relative">
                      <div className="w-40 h-40 sm:w-44 sm:h-44 rounded-full border-4 border-white/90 overflow-hidden shadow-xl bg-slate-900">
                        {primaryPhoto ? (
                          <>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={primaryPhoto}
                              alt={`Đội ngũ ${school.name}`}
                              className="w-full h-full object-cover grayscale contrast-110"
                            />
                          </>
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-slate-900/70">
                            <AcademyCrestLogo
                              name={school.name}
                              sizeClass="w-20 h-20"
                              bgClass={theme.crestBg}
                            />
                          </div>
                        )}
                      </div>
                      <div className="w-10 h-10 rounded-full bg-[#F8E24B] text-slate-950 flex items-center justify-center shadow-md border-2 border-white absolute -top-1 left-2">
                        <Lightbulb className="w-5 h-5" />
                      </div>
                    </div>
                  </div>

                  <div className="md:col-span-8 space-y-4">
                    <div className="space-y-1.5">
                      <h3 className="font-serif text-2xl sm:text-3xl font-bold uppercase tracking-wide">
                        Giá trị cốt lõi
                      </h3>
                      <div className="flex gap-1" aria-hidden="true">
                        {Array.from({ length: 14 }).map((_, i) => (
                          <span key={i} className="w-0.5 h-2.5 bg-amber-300/80 inline-block" />
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {profile.core_values.map((cv, idx) => (
                        <span
                          key={idx}
                          className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold uppercase tracking-wider shadow-sm ${
                            CORE_VALUE_BADGE_STYLES[cv.color] || CORE_VALUE_BADGE_STYLES.crimson
                          }`}
                        >
                          {cv.title}
                        </span>
                      ))}
                    </div>

                    <div className="space-y-2.5 pt-1">
                      {profile.core_values.map((cv, idx) => (
                        <p key={idx} className="text-xs sm:text-[13px] leading-relaxed text-white">
                          <strong className="uppercase text-white underline decoration-amber-300/90 underline-offset-4">
                            {cv.title}:
                          </strong>{" "}
                          {cv.description}
                        </p>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* PANEL 4: CÂU CHUYỆN TRUNG TÂM (WARM IVORY DROP-CAP EDITORIAL STORY) */}
            {aboutParagraphs.length > 0 && (
              <div className="p-6 sm:p-8 rounded-sm bg-[#FCFBF7] dark:bg-slate-900 border border-[#EAE5D8] dark:border-slate-800 space-y-5">
                <div className="space-y-2">
                  <div
                    className={`text-[11px] font-bold uppercase tracking-[0.2em] ${theme.accentText}`}
                  >
                    Câu chuyện &amp; Triết lý đào tạo
                  </div>
                  <h3 className="font-serif text-2xl font-bold text-slate-900 dark:text-white">
                    {profile.about_title || `Hành trình của ${school.name}`}
                  </h3>
                </div>

                <div className="space-y-4 text-sm text-slate-700 dark:text-slate-300 leading-7">
                  {aboutParagraphs.map((para, idx) => (
                    <p
                      key={idx}
                      className={
                        idx === 0
                          ? "first-letter:float-left first-letter:font-serif first-letter:text-5xl first-letter:font-bold first-letter:mr-3 first-letter:leading-none first-letter:text-slate-900 dark:first-letter:text-white"
                          : ""
                      }
                    >
                      {para}
                    </p>
                  ))}
                </div>

                {profile.stats.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-[#E8E2D4] dark:border-slate-800">
                    {profile.stats.map((st, idx) => (
                      <div
                        key={idx}
                        className="text-center p-3 bg-white dark:bg-slate-950 rounded-sm border border-slate-200/70 dark:border-slate-800"
                      >
                        <div className={`font-serif text-2xl font-bold ${theme.accentText}`}>
                          {st.value}
                        </div>
                        <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 mt-0.5">
                          {st.label}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* HỆ THỐNG CƠ SỞ ĐÀO TẠO */}
            <div className="p-6 rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <Building2 className={`w-5 h-5 ${theme.accentText}`} />
                  <h3 className="text-base font-extrabold uppercase tracking-wide text-slate-900 dark:text-white">
                    Hệ thống cơ sở đào tạo ({branches.length})
                  </h3>
                </div>
                <Link
                  href={buildSiteHref(
                    "contact",
                    routeCtx,
                    profile.show_trial_form ? "dang-ky-hoc-thu" : undefined
                  )}
                  className={`text-xs font-extrabold uppercase ${theme.accentText} hover:underline`}
                >
                  Đặt lịch tham quan cơ sở →
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {branches.map((br, idx) => (
                  <div
                    key={br.id}
                    className="p-4 rounded-sm bg-[#F8F9FA] dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-1.5"
                  >
                    <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                      {branches.length > 1 ? `Cơ sở ${idx + 1} — ${br.name}` : br.name}
                    </div>
                    {br.address && (
                      <div className="flex items-start gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                        <MapPin className="w-3.5 h-3.5 mt-0.5 shrink-0 text-slate-400" />
                        <span>{br.address}</span>
                      </div>
                    )}
                    {br.phone && (
                      <a
                        href={`tel:${br.phone.replace(/\s+/g, "")}`}
                        className={`inline-flex items-center gap-1.5 text-xs font-bold ${theme.accentText} hover:underline`}
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>{br.phone}</span>
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-4 lg:sticky lg:top-16">
            <WebsiteSidebar data={data} theme={theme} activeSection="about" routeCtx={routeCtx} />
          </div>
        </div>
      </section>
    </>
  );
};
