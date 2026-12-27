"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  CheckCircle2,
  Clock,
  GraduationCap,
  HeartHandshake,
  Users,
} from "lucide-react";
import type { PublicSchoolWebsiteData } from "@/types/website";
import { buildFallbackSubjects, buildSiteHref, type SiteRouteContext } from "@/lib/websiteDefaults";
import type { WebsiteThemeMeta } from "./websiteTheme";
import { EditorialCardBackdrop } from "./WebsiteArtworks";
import { SubpageHeroBanner, WebsiteSidebar } from "./WebsiteSubpageChrome";
import { WebsiteRichText } from "./WebsiteRichText";

interface SubpageProps {
  data: PublicSchoolWebsiteData;
  theme: WebsiteThemeMeta;
  routeCtx: SiteRouteContext;
}

/* ============================================================================
 * 1. CHƯƠNG TRÌNH ĐÀO TẠO (PROGRAMS PAGE — HUB + ALTERNATING EDITORIAL ROWS)
 * ========================================================================== */
export const ProgramsPageView: React.FC<SubpageProps> = ({ data, theme, routeCtx }) => {
  const { school, subjects, profile, programs } = data;
  const fallbackSubjects = buildFallbackSubjects(subjects);

  const buildProgramTrialHref = (programTitle: string) =>
    buildSiteHref("contact", routeCtx, profile.show_trial_form ? "dang-ky-hoc-thu" : undefined, {
      program: programTitle,
    });

  const hubPills =
    programs.length > 0
      ? programs.map((p) => ({ anchorId: `prog-${p.id}`, name: p.title }))
      : fallbackSubjects;

  return (
    <>
      <SubpageHeroBanner
        title="Chương trình đào tạo"
        breadcrumbLabel="Chương trình đào tạo"
        subtitle={`Hệ thống bộ môn và lộ trình đào tạo bài bản tại ${school.name}`}
        theme={theme}
        routeCtx={routeCtx}
        coverImageUrl={profile.hero_image_url}
      />

      <section className="py-10 sm:py-14 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-9 items-start">
          <div className="lg:col-span-8 space-y-10">
            {/* Discipline Overview Hub */}
            <div className="p-6 sm:p-8 rounded-sm bg-[#F8F9FA] border border-slate-200 space-y-4">
              <div className="text-center space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-600">
                  Tổng quan bộ môn
                </div>
                <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900">
                  Lộ trình giảng dạy đa dạng — Cá nhân hóa theo độ tuổi
                </h2>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                {hubPills.map((item) => (
                  <a
                    key={item.anchorId}
                    href={`#${item.anchorId}`}
                    className={`px-3.5 py-1.5 rounded-2xl max-w-full text-center text-[11px] sm:text-xs font-extrabold uppercase tracking-wide leading-snug border transition ${theme.softBg} ${theme.softText} ${theme.softBorder} hover:shadow-xs`}
                  >
                    {item.name}
                  </a>
                ))}
              </div>
            </div>

            {/* THÔNG TIN CHI TIẾT */}
            <div className="space-y-2 text-center">
              <h2 className="text-lg sm:text-xl font-extrabold uppercase tracking-wider text-slate-900">
                Thông tin chi tiết
              </h2>
              <div className={`w-12 h-0.5 ${theme.accentBg} mx-auto`} />
            </div>

            {programs.length > 0 ? (
              <div className="space-y-10 divide-y divide-slate-200">
                {programs.map((prog, idx) => (
                  <article
                    key={prog.id}
                    id={`prog-${prog.id}`}
                    className={`grid grid-cols-1 md:grid-cols-12 gap-6 items-start scroll-mt-20 ${
                      idx > 0 ? "pt-10" : ""
                    }`}
                  >
                    <div className={`md:col-span-5 ${idx % 2 === 1 ? "md:order-2" : ""}`}>
                      <div className="relative aspect-[4/3] rounded-sm overflow-hidden border border-slate-200 bg-slate-100 shadow-xs">
                        {prog.image_url ? (
                          <>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={prog.image_url}
                              alt={prog.title}
                              className="w-full h-full object-cover"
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
                            className={`absolute top-2.5 left-2.5 px-2.5 py-1 rounded-sm text-[10px] font-extrabold uppercase tracking-wider ${theme.ctaBtn}`}
                          >
                            {prog.badge}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className={`md:col-span-7 space-y-3 ${idx % 2 === 1 ? "md:order-1" : ""}`}>
                      <h3
                        className={`text-xl sm:text-2xl font-black uppercase tracking-tight ${theme.headingAccentText}`}
                      >
                        {prog.title}
                      </h3>
                      {prog.subtitle && (
                        <p className="text-xs sm:text-sm font-bold text-slate-800">
                          {prog.subtitle}
                        </p>
                      )}
                      <WebsiteRichText
                        content={prog.description}
                        theme={theme}
                        className="space-y-2 text-xs sm:text-sm text-slate-600 leading-7"
                      />

                      <div className="flex flex-wrap gap-2 text-xs font-semibold text-slate-600">
                        {prog.target_audience && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-100 rounded-sm">
                            <Users className="w-3.5 h-3.5" /> {prog.target_audience}
                          </span>
                        )}
                        {prog.duration_text && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-100 rounded-sm">
                            <Clock className="w-3.5 h-3.5" /> {prog.duration_text}
                          </span>
                        )}
                        {prog.tuition_text && (
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-sm font-bold ${theme.softBg} ${theme.softText}`}
                          >
                            Học phí: {prog.tuition_text}
                          </span>
                        )}
                      </div>

                      {prog.highlights.length > 0 && (
                        <ul className="space-y-1.5 pt-1">
                          {prog.highlights.map((hl, i) => (
                            <li
                              key={i}
                              className="flex items-start gap-2 text-xs sm:text-sm text-slate-700"
                            >
                              <CheckCircle2
                                className={`w-4 h-4 mt-0.5 shrink-0 ${theme.accentText}`}
                              />
                              <span>{hl}</span>
                            </li>
                          ))}
                        </ul>
                      )}

                      <div className="pt-2">
                        <Link
                          href={buildProgramTrialHref(prog.title)}
                          className={`inline-flex items-center gap-1.5 px-5 py-2.5 rounded-sm text-xs font-extrabold uppercase tracking-wider shadow-xs transition ${theme.primaryBtn}`}
                        >
                          <span>
                            {profile.show_trial_form
                              ? "Đăng ký học thử bộ môn này"
                              : "Liên hệ tư vấn bộ môn này"}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {fallbackSubjects.map((subj) => (
                  <article
                    key={subj.anchorId}
                    id={subj.anchorId}
                    className="rounded-sm border border-slate-200 bg-white overflow-hidden flex flex-col scroll-mt-20 shadow-2xs hover:shadow-md transition"
                  >
                    <div className="h-32 overflow-hidden">
                      <EditorialCardBackdrop
                        title={subj.name}
                        subtitle="Chương trình đào tạo"
                        accentGradient={theme.heroGradient}
                      />
                    </div>
                    <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                      <div className="space-y-2.5">
                        <h3 className={`text-lg font-black uppercase ${theme.headingAccentText}`}>
                          Khóa học {subj.name}
                        </h3>
                        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                          Lộ trình đào tạo {subj.name} chuẩn mực từ căn bản đến nâng cao tại{" "}
                          {school.name}, cá nhân hóa theo lứa tuổi và mục tiêu học viên.
                        </p>
                        <ul className="space-y-1.5 pt-1 text-xs text-slate-700">
                          <li className="flex items-center gap-2">
                            <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${theme.accentText}`} />
                            <span>Kiểm tra năng lực &amp; xếp lớp đúng trình độ</span>
                          </li>
                          <li className="flex items-center gap-2">
                            <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${theme.accentText}`} />
                            <span>Sĩ số tinh gọn, lịch học linh hoạt cuối tuần</span>
                          </li>
                        </ul>
                      </div>
                      <Link
                        href={buildProgramTrialHref(subj.name)}
                        className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-sm text-xs font-extrabold uppercase tracking-wider transition ${theme.primaryBtn}`}
                      >
                        <span>
                          {profile.show_trial_form ? "Đăng ký học thử" : "Liên hệ tư vấn"}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-4 lg:sticky lg:top-16">
            <WebsiteSidebar
              data={data}
              theme={theme}
              activeSection="programs"
              routeCtx={routeCtx}
            />
          </div>
        </div>
      </section>
    </>
  );
};

/* ============================================================================
 * 2. ĐỘI NGŨ GIẢNG VIÊN (CONSERVATORY OFFSET-FRAME PORTRAIT EDITORIAL)
 * ========================================================================== */
export const TeachersPageView: React.FC<SubpageProps> = ({ data, theme, routeCtx }) => {
  const { school, branches, profile, teachers } = data;

  return (
    <>
      <SubpageHeroBanner
        title="Đội ngũ giảng viên"
        breadcrumbLabel="Đội ngũ giảng viên"
        subtitle={`Giảng viên giàu chuyên môn sư phạm & tận tâm tại ${school.name}`}
        theme={theme}
        routeCtx={routeCtx}
        coverImageUrl={profile.hero_image_url}
      />

      <section className="py-10 sm:py-14 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-9 items-start">
          <div className="lg:col-span-8 space-y-8">
            <div className="space-y-3 pb-4 border-b border-slate-200">
              <h2 className="text-base font-extrabold uppercase tracking-wider text-slate-900">
                Đội ngũ giảng viên {school.name}
              </h2>
              <p className="text-sm text-slate-600 leading-7">
                Với cam kết chất lượng đào tạo tốt nhất, thấm nhuần phương pháp sư phạm và triết lý
                giáo dục &ldquo;lấy học viên làm trung tâm&rdquo;, đội ngũ giảng viên của{" "}
                <strong>{school.name}</strong> luôn tận tâm thấu hiểu tâm lý từng lứa tuổi để khơi
                dậy đam mê và mang lại sự tiến bộ rõ rệt sau mỗi buổi học.
              </p>
            </div>

            {teachers.length > 0 ? (
              <div className="space-y-10 divide-y divide-slate-200">
                {teachers.map((tc, idx) => {
                  const bioLines = tc.public_bio
                    .split(/\n+/)
                    .map((l) => l.replace(/^[•\-*]\s*/, "").trim())
                    .filter(Boolean);

                  return (
                    <article
                      key={tc.id}
                      className={`grid grid-cols-1 sm:grid-cols-12 gap-6 items-start ${
                        idx > 0 ? "pt-10" : ""
                      }`}
                    >
                      <div className="sm:col-span-5">
                        <div className="relative pr-4 pb-4 max-w-[280px]">
                          <div
                            className={`absolute right-0 bottom-0 top-4 left-4 ${theme.portraitOffsetBg} rounded-xs`}
                            aria-hidden="true"
                          />
                          <div className="relative z-10 aspect-square bg-slate-100 border border-slate-200 overflow-hidden shadow-md">
                            {tc.avatar_url ? (
                              <>
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={tc.avatar_url}
                                  alt={tc.name}
                                  className="w-full h-full object-cover"
                                />
                              </>
                            ) : (
                              <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 gap-2">
                                <GraduationCap className="w-12 h-12 text-slate-400" />
                                <span className="text-3xl font-extrabold text-slate-700">
                                  {tc.name.trim().charAt(0).toUpperCase()}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="sm:col-span-7 space-y-3">
                        <div>
                          <h3 className="text-lg sm:text-xl font-black uppercase tracking-wide text-slate-900">
                            Giảng viên {tc.name}
                          </h3>
                          <div className="flex flex-wrap items-center gap-2 mt-1.5">
                            <span
                              className={`px-2.5 py-0.5 rounded-sm text-xs font-bold ${theme.softBg} ${theme.softText}`}
                            >
                              {tc.public_title || tc.specialty || "Giảng viên chuyên môn"}
                            </span>
                            {tc.school_name && branches.length > 1 && (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
                                <Building2 className="w-3.5 h-3.5" /> {tc.school_name}
                              </span>
                            )}
                          </div>
                        </div>

                        {bioLines.length > 0 ? (
                          <ul className="space-y-2 text-xs sm:text-sm text-slate-600 leading-relaxed pt-1">
                            {bioLines.map((line, i) => (
                              <li key={i} className="flex items-start gap-2.5">
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${theme.accentBg} mt-2 shrink-0`}
                                />
                                <span>{line}</span>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                            Giảng viên chuyên môn bộ môn {tc.specialty || "đào tạo"} tại{" "}
                            {school.name}, đồng hành sát sao cùng từng học viên.
                          </p>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-6">
                {/* 4 Chuẩn Mực Đội Ngũ Giảng Viên */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {[
                    {
                      icon: <GraduationCap className="w-5 h-5" />,
                      title: "Chuyên môn đào tạo bài bản",
                      desc: "Đội ngũ giảng viên tốt nghiệp chuyên ngành nghệ thuật — sư phạm, vững kỹ thuật và giàu kinh nghiệm thực tiễn.",
                    },
                    {
                      icon: <HeartHandshake className="w-5 h-5" />,
                      title: "Thấu hiểu tâm lý từng lứa tuổi",
                      desc: "Kiên nhẫn đồng hành, truyền cảm hứng tích cực giúp học viên tự tin yêu thích bộ môn từ những buổi đầu tiên.",
                    },
                    {
                      icon: <BookOpen className="w-5 h-5" />,
                      title: "Đánh giá tiến độ sau từng buổi",
                      desc: "Ghi nhận nhận xét chi tiết và trao đổi sát sao cùng phụ huynh để điều chỉnh bài tập phù hợp năng lực từng bạn.",
                    },
                    {
                      icon: <Award className="w-5 h-5" />,
                      title: "Đồng hành biểu diễn & chứng chỉ",
                      desc: "Hướng dẫn trực tiếp học viên chuẩn bị cho các kỳ báo cáo định kỳ, đêm nhạc giao lưu và thi chứng chỉ chuyên môn.",
                    },
                  ].map((item, idx) => (
                    <div
                      key={idx}
                      className="p-5 rounded-sm border border-slate-200 bg-[#F8F9FA] space-y-2.5"
                    >
                      <span
                        className={`w-9 h-9 rounded-sm ${theme.softBg} ${theme.accentText} inline-flex items-center justify-center`}
                      >
                        {item.icon}
                      </span>
                      <h3 className="text-sm font-extrabold text-slate-900">{item.title}</h3>
                      <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
                    </div>
                  ))}
                </div>

                {/* Editorial Callout Banner */}
                <div className="p-6 sm:p-7 rounded-sm border border-slate-200 bg-[#FCFBF7] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <div
                      className={`text-[11px] font-extrabold uppercase tracking-widest ${theme.accentText}`}
                    >
                      Trải nghiệm phương pháp giảng dạy thực tế
                    </div>
                    <h3 className="text-base font-extrabold text-slate-900">
                      Gặp gỡ &amp; kiểm tra năng lực 1-1 cùng giảng viên {school.name}
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Quý phụ huynh có thể đặt lịch học thử miễn phí để bé trực tiếp làm quen lớp
                      học và nhận lộ trình cá nhân hóa.
                    </p>
                  </div>
                  <Link
                    href={buildSiteHref(
                      "contact",
                      routeCtx,
                      profile.show_trial_form ? "dang-ky-hoc-thu" : undefined
                    )}
                    className={`inline-flex items-center justify-center gap-1.5 px-5 py-3 rounded-sm text-xs font-extrabold uppercase tracking-wider shrink-0 transition ${theme.ctaBtn}`}
                  >
                    <span>{profile.show_trial_form ? "Đăng ký học thử" : "Liên hệ giáo vụ"}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                {routeCtx.isPreview && (
                  <div className="p-3.5 rounded-sm bg-amber-50 border border-amber-200 text-xs text-amber-900 font-medium">
                    Mẹo xem trước: Vào{" "}
                    <strong>Quản trị cơ sở ➔ Website Trung Tâm ➔ Đội ngũ GV</strong> để bật hiển thị
                    hồ sơ và chân dung từng giảng viên tại trang này.
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="lg:col-span-4 lg:sticky lg:top-16">
            <WebsiteSidebar
              data={data}
              theme={theme}
              activeSection="teachers"
              routeCtx={routeCtx}
            />
          </div>
        </div>
      </section>
    </>
  );
};
