"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  GraduationCap,
  Pause,
  Play,
  Users,
} from "lucide-react";
import type { PublicSchoolWebsiteData, WebsiteHeroSlide } from "@/types/website";
import {
  buildPostHref,
  buildSiteHref,
  resolveSlideHref,
  stripMarkdownForPreview,
  type SiteRouteContext,
} from "@/lib/websiteDefaults";
import { stripOuterQuotes, WEBSITE_PRESET_IMAGES, type WebsiteThemeMeta } from "./websiteTheme";
import { EditorialCardBackdrop } from "./WebsiteArtworks";
import { WebsiteGalleryLightbox } from "./WebsiteGalleryLightbox";

interface SchoolWebsiteHomeProps {
  data: PublicSchoolWebsiteData;
  theme: WebsiteThemeMeta;
  routeCtx: SiteRouteContext;
  onSelectProgramForTrial: (title: string) => void;
}

export const SchoolWebsiteHome: React.FC<SchoolWebsiteHomeProps> = ({
  data,
  theme,
  routeCtx,
  onSelectProgramForTrial,
}) => {
  const { school, branches, subjects, profile, programs, posts } = data;
  const [slideIdx, setSlideIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const slides: WebsiteHeroSlide[] =
    profile.hero_slides.length > 0
      ? profile.hero_slides
      : [
          {
            image_url: profile.hero_image_url,
            title: profile.hero_title || `Phát triển tài năng cùng ${school.name}`,
            subtitle:
              profile.hero_subtitle ||
              "Môi trường đào tạo chuẩn mực, lộ trình cá nhân hóa theo năng lực cùng đội ngũ giảng viên tận tâm.",
            cta_label: profile.show_trial_form ? "Hỗ trợ & Tư vấn" : "Liên hệ ngay",
            cta_href: profile.show_trial_form ? "#dang-ky-hoc-thu" : "/lien-he",
          },
        ];

  useEffect(() => {
    if (slides.length <= 1 || paused) return;
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % slides.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [slides.length, paused]);

  const currentSlide = slides[slideIdx % slides.length];
  const slideImage = currentSlide.image_url || profile.hero_image_url || WEBSITE_PRESET_IMAGES.hero;
  const resolvedCta = resolveSlideHref(currentSlide.cta_href, routeCtx, profile.show_trial_form);
  const aboutSpotlightText = stripMarkdownForPreview(profile.about_content)
    .split(/(?<=[.!?])\s+/)
    .slice(0, 3)
    .join(" ");
  const programGridCols =
    programs.length === 1
      ? "grid-cols-1 max-w-lg"
      : programs.length === 2 || programs.length === 4
        ? "grid-cols-1 md:grid-cols-2"
        : "grid-cols-1 md:grid-cols-2 lg:grid-cols-3";
  const hrefFor = (
    sec: "home" | "about" | "programs" | "teachers" | "news" | "contact",
    hash?: string,
    extraParams?: Record<string, string | undefined>
  ) => buildSiteHref(sec, routeCtx, hash, extraParams);

  const gallery = profile.gallery;
  const galleryGridCols =
    gallery.length === 1
      ? "grid-cols-1 max-w-2xl mx-auto"
      : gallery.length === 2
        ? "grid-cols-1 sm:grid-cols-2"
        : gallery.length === 3
          ? "grid-cols-1 sm:grid-cols-3"
          : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-6";

  const statsDisplay =
    profile.stats.length > 0
      ? profile.stats
      : [
          { value: "100%", label: "Lộ trình cá nhân hóa" },
          {
            value: branches.length > 1 ? `${branches.length} Cơ sở` : "Chính quy",
            label: "Không gian đào tạo",
          },
          {
            value: subjects.length > 0 ? `${subjects.length}+ Môn` : "Đa bộ môn",
            label: "Chương trình phong phú",
          },
          { value: "4.9/5", label: "Phụ huynh hài lòng" },
        ];

  return (
    <>
      {/* 1. FULL-BLEED COMMERCIAL HERO SLIDER / CONSERVATORY BANNER */}
      <section className="relative bg-[#141A22] text-white overflow-hidden">
        <div className="relative min-h-[430px] sm:min-h-[480px] lg:min-h-[520px] flex items-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={slideImage}
            alt={currentSlide.title || school.name}
            className="absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-500"
          />
          <div className={`absolute inset-0 bg-gradient-to-br ${theme.heroGradient} opacity-45`} />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0F1622]/90 via-[#0F1622]/68 to-[#0F1622]/25" />

          <div className="relative z-10 max-w-6xl mx-auto w-full px-4 sm:px-14 pt-12 pb-16 sm:py-20">
            <div className="max-w-2xl space-y-5">
              {profile.tagline && (
                <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-amber-300">
                  <span className="w-6 h-0.5 bg-amber-300 shrink-0" />
                  <span>{profile.tagline}</span>
                </div>
              )}

              <h1 className="text-3xl sm:text-4xl lg:text-[46px] font-extrabold leading-[1.16] tracking-tight text-white drop-shadow-sm">
                {currentSlide.title || profile.hero_title || school.name}
              </h1>

              <p className="text-sm sm:text-base lg:text-lg text-white/90 leading-relaxed max-w-xl font-normal">
                {currentSlide.subtitle || profile.hero_subtitle}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                {resolvedCta.external ? (
                  <a
                    href={resolvedCta.href}
                    target="_blank"
                    rel="noreferrer"
                    className={`px-7 py-3.5 rounded-sm text-xs sm:text-sm font-extrabold uppercase tracking-wider shadow-lg transition inline-flex items-center gap-2 ${theme.ctaBtn}`}
                  >
                    <span>{currentSlide.cta_label || "Hỗ trợ & Tư vấn"}</span>
                    <ArrowRight className="w-4 h-4" />
                  </a>
                ) : resolvedCta.href.startsWith("#") ? (
                  <a
                    href={resolvedCta.href}
                    className={`px-7 py-3.5 rounded-sm text-xs sm:text-sm font-extrabold uppercase tracking-wider shadow-lg transition inline-flex items-center gap-2 ${theme.ctaBtn}`}
                  >
                    <span>{currentSlide.cta_label || "Hỗ trợ & Tư vấn"}</span>
                    <ArrowRight className="w-4 h-4" />
                  </a>
                ) : (
                  <Link
                    href={resolvedCta.href}
                    className={`px-7 py-3.5 rounded-sm text-xs sm:text-sm font-extrabold uppercase tracking-wider shadow-lg transition inline-flex items-center gap-2 ${theme.ctaBtn}`}
                  >
                    <span>{currentSlide.cta_label || "Hỗ trợ & Tư vấn"}</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                )}

                <Link
                  href={hrefFor("programs")}
                  className="px-7 py-3.5 rounded-sm text-xs sm:text-sm font-extrabold uppercase tracking-wider bg-white text-slate-900 hover:bg-slate-100 shadow-lg transition inline-flex items-center gap-2"
                >
                  <span>Chương trình</span>
                </Link>
              </div>
            </div>
          </div>

          {/* Slider Controls: Desktop side arrows, Mobile bottom-row flanking dots so hero text is never overlapped */}
          {slides.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => setSlideIdx((i) => (i - 1 + slides.length) % slides.length)}
                aria-label="Slide trước"
                className="hidden sm:flex absolute left-3 lg:left-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-black/40 hover:bg-black/65 text-white items-center justify-center transition cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => setSlideIdx((i) => (i + 1) % slides.length)}
                aria-label="Slide tiếp theo"
                className="hidden sm:flex absolute right-3 lg:right-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-black/40 hover:bg-black/65 text-white items-center justify-center transition cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
              <div className="absolute bottom-3 inset-x-0 z-20 flex items-center justify-center gap-0.5 sm:gap-1">
                <button
                  type="button"
                  onClick={() => setSlideIdx((i) => (i - 1 + slides.length) % slides.length)}
                  aria-label="Slide trước"
                  className="sm:hidden mr-1 w-8 h-8 rounded-full bg-black/45 text-white flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                {slides.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSlideIdx(idx)}
                    aria-label={`Chọn slide ${idx + 1}`}
                    className="p-1.5 sm:p-2 cursor-pointer"
                  >
                    <span
                      className={`block h-2 rounded-full transition-all ${
                        idx === slideIdx % slides.length
                          ? "w-6 sm:w-7 bg-white"
                          : "w-2 bg-white/50 hover:bg-white/80"
                      }`}
                    />
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setSlideIdx((i) => (i + 1) % slides.length)}
                  aria-label="Slide tiếp theo"
                  className="sm:hidden ml-1 w-8 h-8 rounded-full bg-black/45 text-white flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setPaused((p) => !p)}
                  aria-label={paused ? "Tiếp tục chuyển ảnh" : "Tạm dừng chuyển ảnh"}
                  className="ml-1.5 w-8 h-8 sm:w-7 sm:h-7 rounded-full bg-black/45 text-white flex items-center justify-center cursor-pointer"
                >
                  {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                </button>
              </div>
            </>
          )}
        </div>
      </section>

      {/* 2. EDITORIAL SPOTLIGHT (40/60 ASYMMETRIC SPLIT) */}
      <section className="py-12 sm:py-16 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-4">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight leading-snug">
                {profile.about_title || `Về ${school.name}`}
              </h2>
              <div className={`w-12 h-0.5 ${theme.accentBg}`} />
              <p className="text-sm text-slate-600 leading-relaxed">{aboutSpotlightText}</p>
              <Link
                href={hrefFor("about")}
                className={`inline-flex items-center gap-1.5 text-sm font-bold ${theme.accentText} hover:underline pt-1`}
              >
                <span>Tìm hiểu Sứ mệnh &amp; Tầm nhìn</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {/* Right ~58%: Show 4 Blog Thumbnails ONLY when >= 3 posts exist, else show Stats cleanly without duplication */}
            <div className="lg:col-span-7">
              {posts.length >= 3 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  {posts.slice(0, 4).map((post) => (
                    <Link
                      key={post.id}
                      href={buildPostHref(post.slug, routeCtx)}
                      className="group flex gap-3.5 items-start p-2 -m-2 rounded-sm hover:bg-slate-50 transition"
                    >
                      <div className="w-24 h-20 rounded-sm overflow-hidden shrink-0 bg-slate-100 border border-slate-200/80">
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
                          />
                        )}
                      </div>
                      <div className="min-w-0 space-y-1">
                        <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 leading-snug line-clamp-2 group-hover:underline">
                          {post.title}
                        </h3>
                        <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                          {stripMarkdownForPreview(post.summary || post.content)}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-4">
                  {statsDisplay.map((st, idx) => (
                    <div
                      key={idx}
                      className="p-5 rounded-sm border border-slate-200 bg-[#F9FAFB] space-y-1 shadow-2xs"
                    >
                      <div
                        className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${theme.accentText}`}
                      >
                        {st.value}
                      </div>
                      <div className="text-xs font-bold text-slate-700">{st.label}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* 3. THREE CORE PILLAR CARDS */}
          {profile.pillars.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {profile.pillars.slice(0, 3).map((pillar, idx) => (
                <Link
                  key={idx}
                  href={hrefFor(pillar.target_section || "programs")}
                  className="group p-6 rounded-sm border border-slate-200/90 bg-white hover:border-slate-300 hover:shadow-md transition flex items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <h3 className="text-sm sm:text-base font-extrabold text-slate-900 group-hover:opacity-85">
                      {pillar.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {pillar.description}
                    </p>
                  </div>
                  <ChevronRight className="w-5 h-5 text-slate-400 group-hover:translate-x-1 group-hover:text-slate-700 transition shrink-0" />
                </Link>
              ))}
            </div>
          )}

          {/* 4. CENTERED EDITORIAL PHILOSOPHY QUOTE + HARMONIC DOTS */}
          {profile.philosophy_quote && (
            <div className="pt-6 border-t border-slate-200/80 text-center max-w-3xl mx-auto space-y-3.5">
              <div className={`w-10 h-0.5 ${theme.accentBg} mx-auto`} />
              <h2 className="text-xl sm:text-2xl lg:text-[28px] font-extrabold tracking-tight text-slate-900 leading-snug">
                &ldquo;{stripOuterQuotes(profile.philosophy_quote)}&rdquo;
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
                {profile.tagline} — Đồng hành khơi mở tư duy sáng tạo, bản lĩnh sân khấu và niềm vui
                học tập bền vững cho mỗi học viên tại {school.name}.
              </p>
              <div className="flex items-center justify-center gap-1.5 pt-2" aria-hidden="true">
                <span className="w-2 h-2 rounded-full bg-slate-900" />
                <span className="w-2 h-2 rounded-full bg-[#B81014]" />
                <span className="w-2 h-2 rounded-full bg-[#0F7C58]" />
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                <span className="w-2 h-2 rounded-full bg-slate-600" />
                <span className="w-2 h-2 rounded-full bg-[#0F7C58]" />
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 5. UNIFORM-ROW MOSAIC GALLERY */}
      {profile.show_gallery && gallery.length > 0 && (
        <section id="thu-vien" className="pb-14 bg-white scroll-mt-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className={`grid ${galleryGridCols} gap-2.5`}>
              {gallery.map((item, idx) => {
                const isWideTile = gallery.length >= 4 && (idx === 0 || idx === 3);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setLightboxIdx(idx)}
                    className={`group relative overflow-hidden bg-slate-100 border border-slate-200/80 h-44 sm:h-52 cursor-pointer ${
                      isWideTile ? "col-span-2" : "col-span-1"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.url}
                      alt={item.caption || `Khoảnh khắc tại ${school.name}`}
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                    />
                    {item.caption && (
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-2.5 text-left opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition">
                        <span className="text-[11px] font-semibold text-white line-clamp-1">
                          {item.caption}
                        </span>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* 6. CHƯƠNG TRÌNH ĐÀO TẠO NỔI BẬT */}
      {profile.show_programs && (programs.length > 0 || subjects.length > 0) && (
        <section
          id="chuong-trinh"
          className="py-14 bg-[#F7F8FA] border-y border-slate-200/80 scroll-mt-16"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h2 className="text-xl sm:text-2xl font-extrabold uppercase tracking-wide text-slate-900">
                  Chương trình đào tạo nổi bật
                </h2>
                <div className={`w-12 h-0.5 ${theme.accentBg} mt-2.5`} />
              </div>
              <Link
                href={hrefFor("programs")}
                className={`inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider ${theme.accentText} hover:underline`}
              >
                <span>Xem toàn bộ chương trình</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {programs.length > 0 ? (
              <div className={`grid ${programGridCols} gap-6 items-stretch`}>
                {programs.slice(0, 6).map((prog) => (
                  <article
                    key={prog.id}
                    className="group bg-white border border-slate-200/90 rounded-sm overflow-hidden flex flex-col h-full hover:shadow-lg transition"
                  >
                    <div className="relative aspect-[16/10] bg-slate-100 overflow-hidden">
                      {prog.image_url ? (
                        <>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={prog.image_url}
                            alt={prog.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                          />
                        </>
                      ) : (
                        <EditorialCardBackdrop
                          title={prog.title}
                          subtitle="Chương trình đào tạo"
                          accentGradient={theme.heroGradient}
                        />
                      )}
                      {prog.badge && (
                        <span
                          className={`absolute top-3 left-3 px-2.5 py-1 rounded-sm text-[10px] font-extrabold uppercase tracking-wider shadow-sm ${theme.ctaBtn}`}
                        >
                          {prog.badge}
                        </span>
                      )}
                    </div>

                    <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                      <div className="space-y-2.5">
                        <h3
                          className={`text-base font-extrabold uppercase tracking-tight ${theme.headingAccentText}`}
                        >
                          {prog.title}
                        </h3>
                        {prog.subtitle && (
                          <p className="text-xs font-bold text-slate-700">{prog.subtitle}</p>
                        )}
                        <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                          {prog.description}
                        </p>

                        <div className="flex flex-wrap gap-2 pt-1 text-[11px] font-semibold text-slate-600">
                          {prog.target_audience && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-slate-100 rounded-sm">
                              <Users className="w-3 h-3" /> {prog.target_audience}
                            </span>
                          )}
                          {prog.duration_text && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-slate-100 rounded-sm">
                              <Clock className="w-3 h-3" /> {prog.duration_text}
                            </span>
                          )}
                        </div>

                        {prog.highlights.length > 0 && (
                          <ul className="space-y-1 pt-1">
                            {prog.highlights.slice(0, 3).map((hl, i) => (
                              <li
                                key={i}
                                className="flex items-start gap-1.5 text-xs text-slate-600"
                              >
                                <CheckCircle2
                                  className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${theme.accentText}`}
                                />
                                <span>{hl}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <div className="pt-3.5 border-t border-slate-100 flex items-center justify-between gap-2">
                        <div className="text-xs font-extrabold text-slate-900 truncate">
                          {prog.tuition_text || "Liên hệ tư vấn"}
                        </div>
                        {profile.show_trial_form ? (
                          <button
                            type="button"
                            onClick={() => onSelectProgramForTrial(prog.title)}
                            className={`px-3.5 py-2 rounded-sm text-[11px] font-extrabold uppercase tracking-wider transition cursor-pointer shrink-0 ${theme.primaryBtn}`}
                          >
                            Học thử
                          </button>
                        ) : (
                          <Link
                            href={hrefFor("programs", `prog-${prog.id}`)}
                            className={`px-3.5 py-2 rounded-sm text-[11px] font-extrabold uppercase tracking-wider transition shrink-0 ${theme.primaryBtn}`}
                          >
                            Chi tiết
                          </Link>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {subjects.map((subj) => (
                  <article
                    key={subj}
                    className="group bg-white border border-slate-200/90 rounded-sm overflow-hidden flex flex-col hover:shadow-md transition"
                  >
                    <div className="relative h-32 overflow-hidden">
                      <EditorialCardBackdrop
                        title={subj}
                        subtitle="Bộ môn đào tạo chính quy"
                        accentGradient={theme.heroGradient}
                      />
                    </div>
                    <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-7 h-7 rounded-sm ${theme.softBg} ${theme.accentText} flex items-center justify-center shrink-0`}
                          >
                            <GraduationCap className="w-4 h-4" />
                          </span>
                          <h3 className="text-sm font-extrabold uppercase tracking-tight text-slate-900 truncate">
                            Khóa học {subj}
                          </h3>
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          Giáo trình bài bản từ căn bản đến nâng cao tại {school.name}, cá nhân hóa
                          lộ trình theo lứa tuổi và mục tiêu biểu diễn của học viên.
                        </p>
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-slate-500">
                          Lớp 1-1 &amp; Nhóm nhỏ
                        </span>
                        {profile.show_trial_form ? (
                          <button
                            type="button"
                            onClick={() => onSelectProgramForTrial(subj)}
                            className={`px-3.5 py-1.5 rounded-sm text-[11px] font-extrabold uppercase tracking-wider shrink-0 cursor-pointer transition ${theme.primaryBtn}`}
                          >
                            Học thử
                          </button>
                        ) : (
                          <Link
                            href={hrefFor("contact", undefined, { program: subj })}
                            className={`px-3.5 py-1.5 rounded-sm text-[11px] font-extrabold uppercase tracking-wider shrink-0 transition ${theme.primaryBtn}`}
                          >
                            Tư vấn
                          </Link>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* ACCESSIBLE LIGHTBOX */}
      {lightboxIdx !== null && (
        <WebsiteGalleryLightbox
          gallery={gallery}
          activeIdx={lightboxIdx}
          schoolName={school.name}
          onChangeIdx={setLightboxIdx}
          onClose={() => setLightboxIdx(null)}
        />
      )}
    </>
  );
};
