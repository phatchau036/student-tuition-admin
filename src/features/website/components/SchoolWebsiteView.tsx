"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Building2,
  Eye,
  GraduationCap,
  Menu,
  Phone,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from "lucide-react";
import type { PublicSchoolWebsiteData } from "@/types/website";
import { getWebsiteTheme } from "./websiteTheme";
import { SchoolWebsiteSections } from "./SchoolWebsiteSections";
import { TrialRegistrationSection } from "./TrialRegistrationSection";

interface SchoolWebsiteViewProps {
  data: PublicSchoolWebsiteData;
  isPreview?: boolean;
  isSlugRoute?: boolean;
}

export const SchoolWebsiteView: React.FC<SchoolWebsiteViewProps> = ({
  data,
  isPreview = false,
  isSlugRoute = false,
}) => {
  const { school, branches, profile, programs, teachers, posts } = data;
  const theme = getWebsiteTheme(profile.theme_color);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedProgram, setSelectedProgram] = useState("");

  const postLinkQuery = isSlugRoute ? `?school=${encodeURIComponent(school.site_slug)}` : "";

  const handleSelectProgramForTrial = (title: string) => {
    setSelectedProgram(title);
    const el = document.getElementById("dang-ky-hoc-thu");
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  const navLinks = [
    profile.about_content ? { href: "#gioi-thieu", label: "Giới thiệu" } : null,
    profile.show_programs && programs.length > 0
      ? { href: "#chuong-trinh", label: "Chương trình học" }
      : null,
    profile.show_teachers && teachers.length > 0
      ? { href: "#doi-ngu-giao-vien", label: "Đội ngũ GV" }
      : null,
    profile.show_events && posts.length > 0
      ? { href: "#su-kien", label: "Tin tức & Sự kiện" }
      : null,
    { href: "#dang-ky-hoc-thu", label: "Liên hệ" },
  ].filter((x): x is { href: string; label: string } => x !== null);

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-sans">
      {isPreview && (
        <div className="bg-amber-500 text-slate-950 px-4 py-2 text-xs font-bold flex flex-wrap items-center justify-center gap-2 text-center">
          <Eye className="w-3.5 h-3.5 shrink-0" />
          <span>
            Chế độ xem trước Website của <strong>{school.name}</strong>
            {!school.website_enabled
              ? " (Website hiện đang TẮT — vào Quản trị cơ sở ➔ Website Trung Tâm để bật công khai)"
              : ""}
          </span>
        </div>
      )}

      {/* STICKY HEADER */}
      <header className="sticky top-0 z-40 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <a href="#top" className="flex items-center gap-2.5 min-w-0">
            {profile.logo_url ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={profile.logo_url}
                  alt={school.name}
                  className="w-10 h-10 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                />
              </>
            ) : (
              <div
                className={`w-10 h-10 rounded-xl bg-gradient-to-br ${theme.heroGradient} text-white flex items-center justify-center font-black text-base shadow-sm shrink-0`}
              >
                {school.name.trim().charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <div className="font-black text-sm sm:text-base text-slate-900 dark:text-white truncate leading-tight">
                {school.name}
              </div>
              {profile.tagline && (
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate hidden sm:block">
                  {profile.tagline}
                </div>
              )}
            </div>
          </a>

          {/* Desktop nav */}
          <nav className="hidden lg:flex items-center gap-6 text-xs font-bold text-slate-600 dark:text-slate-300">
            {navLinks.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="hover:text-slate-950 dark:hover:text-white transition"
              >
                {item.label}
              </a>
            ))}
          </nav>

          {/* Portal quick actions */}
          <div className="hidden md:flex items-center gap-2 shrink-0">
            <Link
              href="/phu-huynh"
              className="px-3 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition inline-flex items-center gap-1.5"
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>Phụ huynh</span>
            </Link>
            <Link
              href="/giao-vien"
              className="px-3 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition inline-flex items-center gap-1.5"
            >
              <GraduationCap className="w-3.5 h-3.5" />
              <span>Giáo viên</span>
            </Link>
            {profile.show_trial_form && (
              <a
                href="#dang-ky-hoc-thu"
                className={`px-4 py-2 rounded-xl text-xs font-black shadow-md transition ${theme.primaryBtn}`}
              >
                Đăng ký học thử
              </a>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Mở menu"
            className="md:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-4 py-4 space-y-3">
            <div className="flex flex-col gap-2 text-sm font-bold">
              {navLinks.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-1.5 text-slate-700 dark:text-slate-200"
                >
                  {item.label}
                </a>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <Link
                href="/phu-huynh"
                className="px-3 py-2.5 rounded-xl text-xs font-bold text-center border border-slate-200 dark:border-slate-700"
              >
                Cổng Phụ huynh
              </Link>
              <Link
                href="/giao-vien"
                className="px-3 py-2.5 rounded-xl text-xs font-bold text-center border border-slate-200 dark:border-slate-700"
              >
                Cổng Giáo viên
              </Link>
            </div>
            {profile.show_trial_form && (
              <a
                href="#dang-ky-hoc-thu"
                onClick={() => setMobileMenuOpen(false)}
                className={`block w-full py-2.5 rounded-xl text-center text-xs font-black shadow-md ${theme.primaryBtn}`}
              >
                Đăng ký học thử miễn phí
              </a>
            )}
          </div>
        )}
      </header>

      {/* HERO BANNER */}
      <section id="top" className="relative overflow-hidden py-14 sm:py-20 lg:py-24">
        <div className="absolute inset-0 bg-gradient-to-b from-slate-50 via-white to-white dark:from-slate-900/70 dark:via-slate-950 dark:to-slate-950 -z-10" />
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 space-y-6">
              {profile.tagline && (
                <span
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold border ${theme.softBg} ${theme.softText} ${theme.softBorder}`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{profile.tagline}</span>
                </span>
              )}

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-slate-900 dark:text-white tracking-tight leading-[1.15]">
                {profile.hero_title || school.name}
              </h1>

              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl whitespace-pre-line">
                {profile.hero_subtitle}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                {profile.show_trial_form && (
                  <a
                    href="#dang-ky-hoc-thu"
                    className={`inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl text-sm font-black shadow-lg transition ${theme.primaryBtn}`}
                  >
                    <span>Đăng ký học thử miễn phí</span>
                    <ArrowRight className="w-4 h-4" />
                  </a>
                )}
                <Link
                  href="/phu-huynh"
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl text-sm font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                >
                  <UserCheck className="w-4 h-4" />
                  <span>Tra cứu lịch &amp; học phí</span>
                </Link>
              </div>

              {school.phone && (
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <Phone className="w-3.5 h-3.5" />
                  <span>Hotline tư vấn trực tiếp:</span>
                  <a
                    href={`tel:${school.phone.replace(/\s+/g, "")}`}
                    className={`font-black ${theme.softText} hover:underline`}
                  >
                    {school.phone}
                  </a>
                </div>
              )}
            </div>

            <div className="lg:col-span-6">
              {profile.hero_image_url ? (
                <div className="relative rounded-3xl overflow-hidden border border-slate-200/90 dark:border-slate-800 shadow-2xl aspect-[16/11] bg-slate-100 dark:bg-slate-900">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={profile.hero_image_url}
                    alt={profile.hero_title || school.name}
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <div
                  className={`rounded-3xl bg-gradient-to-br ${theme.heroGradient} p-8 sm:p-10 text-white shadow-2xl space-y-6`}
                >
                  <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur-sm flex items-center justify-center">
                    <BookOpen className="w-6 h-6" />
                  </div>
                  <div className="space-y-2">
                    <div className="text-xs font-bold uppercase tracking-widest text-white/80">
                      Hệ thống đào tạo chuẩn mực
                    </div>
                    <div className="text-2xl sm:text-3xl font-black leading-snug">
                      {school.name}
                    </div>
                    {school.address && (
                      <p className="text-xs sm:text-sm text-white/85">{school.address}</p>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-3 pt-2">
                    <div className="p-3.5 rounded-2xl bg-white/10 backdrop-blur-xs border border-white/15">
                      <div className="text-xl font-black">{programs.length || "Đa dạng"}</div>
                      <div className="text-[11px] text-white/80">Chương trình học</div>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-white/10 backdrop-blur-xs border border-white/15">
                      <div className="text-xl font-black">
                        {branches.length > 1 ? `${branches.length} cơ sở` : "Chính quy"}
                      </div>
                      <div className="text-[11px] text-white/80">Lộ trình theo dõi sát sao</div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* STATS STRIP */}
          {profile.stats.length > 0 && (
            <div className="mt-12 grid grid-cols-2 md:grid-cols-4 gap-4">
              {profile.stats.map((st, idx) => (
                <div
                  key={idx}
                  className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs text-center"
                >
                  <div className={`text-2xl sm:text-3xl font-black ${theme.softText}`}>
                    {st.value}
                  </div>
                  <div className="text-xs font-semibold text-slate-600 dark:text-slate-400 mt-1">
                    {st.label}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* GIỚI THIỆU VỀ TRUNG TÂM */}
      {profile.about_content && (
        <section
          id="gioi-thieu"
          className="py-14 sm:py-16 bg-slate-50 dark:bg-slate-900/40 border-y border-slate-200/70 dark:border-slate-800/80"
        >
          <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center space-y-4">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${theme.softBg} ${theme.softText} ${theme.softBorder}`}
            >
              <Building2 className="w-3.5 h-3.5" />
              Về chúng tôi
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
              {profile.about_title || `Giới thiệu về ${school.name}`}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line text-left sm:text-center">
              {profile.about_content}
            </p>
          </div>
        </section>
      )}

      {/* CHƯƠNG TRÌNH, GIÁO VIÊN, SỰ KIỆN, THƯ VIỆN, CẢM NHẬN */}
      <SchoolWebsiteSections
        data={data}
        theme={theme}
        postLinkQuery={postLinkQuery}
        onSelectProgramForTrial={handleSelectProgramForTrial}
      />

      {/* LIÊN HỆ & ĐĂNG KÝ HỌC THỬ */}
      <TrialRegistrationSection data={data} theme={theme} preselectedProgram={selectedProgram} />

      {/* FOOTER */}
      <footer className="mt-auto bg-slate-950 text-slate-400 border-t border-slate-800 py-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-1">
            <div className="text-sm font-black text-white">{school.name}</div>
            {school.address && <p className="text-xs text-slate-400">{school.address}</p>}
            <p className="text-[11px] text-slate-500">
              © {new Date().getFullYear()} {school.name}. All rights reserved.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
            <Link href="/phu-huynh" className="hover:text-white transition">
              Cổng Phụ huynh
            </Link>
            <span className="text-slate-700">•</span>
            <Link href="/giao-vien" className="hover:text-white transition">
              Cổng Giáo viên
            </Link>
            <span className="text-slate-700">•</span>
            <Link
              href="/admin"
              className="hover:text-white transition inline-flex items-center gap-1"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Quản trị cơ sở</span>
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
