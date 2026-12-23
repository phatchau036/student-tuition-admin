"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  Clock,
  GraduationCap,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Send,
  ShieldCheck,
  User,
  UserCheck,
} from "lucide-react";
import type { PublicSchoolWebsiteData, WebsiteSiteSection } from "@/types/website";
import { buildSiteHref, type SiteRouteContext } from "@/lib/websiteDefaults";
import type { WebsiteThemeMeta } from "./websiteTheme";
import { AcademyCrestLogo } from "./WebsiteArtworks";

interface WebsiteFooterAndDockProps {
  data: PublicSchoolWebsiteData;
  theme: WebsiteThemeMeta;
  routeCtx: SiteRouteContext;
  hideConsultBanner?: boolean;
}

export const WebsiteFooterAndDock: React.FC<WebsiteFooterAndDockProps> = ({
  data,
  theme,
  routeCtx,
  hideConsultBanner = false,
}) => {
  const { school, branches, subjects, profile, programs } = data;
  const hrefFor = (sec: WebsiteSiteSection, hash?: string) => buildSiteHref(sec, routeCtx, hash);
  const primaryPhone = school.phone || branches.find((b) => b.phone)?.phone || "";
  const ctaHref = profile.show_trial_form
    ? hrefFor("contact", "dang-ky-hoc-thu")
    : hrefFor("contact");
  const ctaLabel = profile.show_trial_form ? "Đăng ký học thử" : "Liên hệ tư vấn";

  const [quickName, setQuickName] = useState("");
  const [quickPhone, setQuickPhone] = useState("");
  const [quickProgram, setQuickProgram] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const programOptions =
    programs.length > 0 ? programs.map((p) => p.title) : subjects.length > 0 ? subjects : [];

  const handleQuickConsult = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    if (!quickName.trim() || !quickPhone.trim()) {
      setStatusMsg({ ok: false, text: "Vui lòng nhập họ tên và số điện thoại!" });
      return;
    }
    try {
      setSubmitting(true);
      const res = await fetch("/api/site/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          school_id: school.id,
          site_slug: school.site_slug,
          branch_school_id: branches[0]?.id || school.id,
          parent_name: quickName.trim(),
          phone: quickPhone.trim(),
          program_interest: quickProgram.trim(),
          note: "Đăng ký tư vấn nhanh từ thanh cuối trang",
        }),
      });
      const json = await res.json();
      if (json.success) {
        setStatusMsg({
          ok: true,
          text: "Đã gửi thông tin thành công! Bộ phận giáo vụ sẽ liên hệ tư vấn sớm nhất.",
        });
        setQuickName("");
        setQuickPhone("");
        setQuickProgram("");
      } else {
        setStatusMsg({ ok: false, text: json.message || "Không thể gửi thông tin lúc này!" });
      }
    } catch {
      setStatusMsg({ ok: false, text: "Lỗi kết nối máy chủ, vui lòng gọi hotline trực tiếp!" });
    } finally {
      setSubmitting(false);
    }
  };

  const scrollToTop = () => {
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const socialItems = [
    profile.facebook_url ? { label: "Facebook", href: profile.facebook_url, short: "FB" } : null,
    profile.zalo_url ? { label: "Zalo OA", href: profile.zalo_url, short: "Zalo" } : null,
    profile.youtube_url ? { label: "YouTube", href: profile.youtube_url, short: "YT" } : null,
    profile.tiktok_url ? { label: "TikTok", href: profile.tiktok_url, short: "TT" } : null,
  ].filter((x): x is { label: string; href: string; short: string } => x !== null);

  return (
    <>
      {/* SHARED HIGH-VISIBILITY CONSULTATION BANNER */}
      {!hideConsultBanner && profile.show_trial_form && (
        <section className="bg-white py-10 border-t border-slate-200/80">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-4">
            {profile.consult_banner_note && (
              <p className="text-center text-xs sm:text-sm font-bold text-slate-800">
                {profile.consult_banner_note}
              </p>
            )}
            <div
              className={`${theme.consultBannerBg} ${theme.consultBannerText} rounded-sm p-5 sm:p-7 border-2 border-dashed border-white/80 shadow-lg`}
            >
              <div className="text-center space-y-2 mb-5">
                <h2 className="text-base sm:text-xl font-extrabold uppercase tracking-wide">
                  {profile.consult_banner_title ||
                    `ĐĂNG KÝ NHẬN TƯ VẤN TỪ BỘ PHẬN GIÁO VỤ ${school.name.toUpperCase()}`}
                </h2>
                {primaryPhone && (
                  <div>
                    <a
                      href={`tel:${primaryPhone.replace(/\s+/g, "")}`}
                      className={`text-sm sm:text-base font-black hover:underline ${theme.consultHotlineClass}`}
                    >
                      HOTLINE: {primaryPhone}
                    </a>
                  </div>
                )}
              </div>

              {statusMsg?.ok ? (
                <div className="max-w-2xl mx-auto bg-white text-emerald-800 rounded-sm px-5 py-4 flex items-center justify-center gap-2.5 text-sm font-bold shadow-xs">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  <span>{statusMsg.text}</span>
                </div>
              ) : (
                <form
                  onSubmit={handleQuickConsult}
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-center"
                >
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      required
                      value={quickName}
                      onChange={(e) => setQuickName(e.target.value)}
                      placeholder="Nhập họ tên phụ huynh *"
                      className="w-full h-11 pl-9 pr-3 rounded-sm bg-white text-slate-900 placeholder:text-slate-400 text-xs font-medium outline-none focus:ring-2 focus:ring-slate-900/30"
                    />
                  </div>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="tel"
                      inputMode="numeric"
                      required
                      value={quickPhone}
                      onChange={(e) => setQuickPhone(e.target.value)}
                      placeholder="Nhập số điện thoại *"
                      className="w-full h-11 pl-9 pr-3 rounded-sm bg-white text-slate-900 placeholder:text-slate-400 text-xs font-medium outline-none focus:ring-2 focus:ring-slate-900/30"
                    />
                  </div>
                  <div className="relative">
                    <select
                      value={quickProgram}
                      onChange={(e) => setQuickProgram(e.target.value)}
                      aria-label="Lựa chọn khóa học"
                      className="appearance-none w-full h-11 pl-3.5 pr-9 rounded-sm bg-white text-slate-800 text-xs font-medium outline-none focus:ring-2 focus:ring-slate-900/30"
                    >
                      <option value="">-- Lựa chọn khóa học --</option>
                      {programOptions.map((title) => (
                        <option key={title} value={title}>
                          {title}
                        </option>
                      ))}
                      <option value="Tư vấn lộ trình phù hợp">Tư vấn lộ trình phù hợp</option>
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className={`w-full h-11 px-5 rounded-sm text-xs font-extrabold uppercase tracking-wider shadow-sm transition inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 ${theme.ctaBtn}`}
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{submitting ? "Đang gửi..." : "Gửi thông tin"}</span>
                  </button>
                </form>
              )}

              {statusMsg && !statusMsg.ok && (
                <p className="mt-2.5 text-center text-xs font-bold text-red-900 bg-white/95 rounded-sm py-1.5 px-3 max-w-md mx-auto">
                  {statusMsg.text}
                </p>
              )}
            </div>
          </div>
        </section>
      )}

      {/* 4-COLUMN DARK CHARCOAL COMMERCIAL FOOTER (pb-24 clears mobile/tablet sticky bar) */}
      <footer className="mt-auto bg-[#2B2F36] text-slate-300 border-t border-slate-700/80 pb-24 lg:pb-0">
        {/* Top Footer Utility Strip */}
        <div className="border-b border-white/10">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-wrap items-center justify-between gap-4">
            <Link href={hrefFor("home")} className="flex items-center gap-3">
              {profile.logo_url ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={profile.logo_url}
                    alt={school.name}
                    className="w-11 h-11 rounded-sm object-contain bg-white/95 p-0.5 border border-white/20"
                  />
                </>
              ) : (
                <AcademyCrestLogo
                  name={school.name}
                  sizeClass="w-11 h-11"
                  bgClass={theme.crestBg}
                />
              )}
              <div>
                <div className="font-extrabold text-base text-white tracking-tight leading-tight">
                  {school.name}
                </div>
                <div className="text-[11px] text-slate-400">{profile.tagline}</div>
              </div>
            </Link>

            <div className="flex flex-wrap items-center gap-5 text-xs font-bold">
              <Link
                href={ctaHref}
                className={`inline-flex items-center gap-1.5 text-white ${theme.darkSurfaceHover} transition`}
              >
                <MapPin className={`w-4 h-4 ${theme.darkSurfaceAccent}`} />
                <span>{ctaLabel}</span>
              </Link>
              <Link
                href={hrefFor("contact")}
                className={`inline-flex items-center gap-1.5 text-white ${theme.darkSurfaceHover} transition`}
              >
                <Mail className={`w-4 h-4 ${theme.darkSurfaceAccent}`} />
                <span>Liên hệ với chúng tôi</span>
              </Link>
              <Link
                href="/phu-huynh"
                className={`inline-flex items-center gap-1.5 text-white ${theme.darkSurfaceHover} transition`}
              >
                <UserCheck className={`w-4 h-4 ${theme.darkSurfaceAccent}`} />
                <span>Cổng Phụ huynh</span>
              </Link>
              <Link
                href="/giao-vien"
                className={`inline-flex items-center gap-1.5 text-white ${theme.darkSurfaceHover} transition`}
              >
                <GraduationCap className={`w-4 h-4 ${theme.darkSurfaceAccent}`} />
                <span>Cổng Giáo viên</span>
              </Link>
            </div>
          </div>
        </div>

        {/* 4 Columns */}
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-11 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 text-xs leading-relaxed">
          {/* Col 1: Giới thiệu */}
          <div className="space-y-4">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-white">
              Giới thiệu
            </h3>
            <p className="text-slate-300/90 line-clamp-5">
              {profile.hero_subtitle || profile.about_content}
            </p>
            <Link
              href={hrefFor("about")}
              className={`inline-block px-5 py-2.5 rounded-sm text-xs font-bold uppercase tracking-wider transition ${theme.ctaBtn}`}
            >
              Tìm hiểu thêm
            </Link>
          </div>

          {/* Col 2: Liên kết nhanh */}
          <div className="space-y-3.5">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-white">
              Liên kết nhanh
            </h3>
            <ul className="space-y-2.5 font-semibold">
              <li>
                <Link
                  href={hrefFor("about")}
                  className={`${theme.darkSurfaceAccent} ${theme.darkSurfaceHover} transition`}
                >
                  Về chúng tôi — Sứ mệnh &amp; Tầm nhìn
                </Link>
              </li>
              <li>
                <Link
                  href={hrefFor("programs")}
                  className={`${theme.darkSurfaceAccent} ${theme.darkSurfaceHover} transition`}
                >
                  Chương trình đào tạo
                </Link>
              </li>
              <li>
                <Link
                  href={hrefFor("teachers")}
                  className={`${theme.darkSurfaceAccent} ${theme.darkSurfaceHover} transition`}
                >
                  Đội ngũ giảng viên
                </Link>
              </li>
              <li>
                <Link
                  href={hrefFor("news")}
                  className={`${theme.darkSurfaceAccent} ${theme.darkSurfaceHover} transition`}
                >
                  Tin tức, Biểu diễn &amp; Sự kiện
                </Link>
              </li>
              <li>
                <Link
                  href={hrefFor("contact")}
                  className={`${theme.darkSurfaceAccent} ${theme.darkSurfaceHover} transition`}
                >
                  {ctaLabel}
                </Link>
              </li>
              <li className="pt-1 border-t border-white/10">
                <Link
                  href="/admin"
                  className="text-slate-400 hover:text-white inline-flex items-center gap-1.5 transition"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Đăng nhập Quản trị cơ sở</span>
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 3: Triết lý giáo dục */}
          <div className="space-y-4">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-white">
              Triết lý giáo dục
            </h3>
            <blockquote className="space-y-1.5">
              <p className="italic text-slate-200 leading-relaxed">
                &ldquo;{profile.philosophy_quote}&rdquo;
              </p>
              <cite className={`block not-italic ${theme.darkSurfaceAccent} font-semibold`}>
                — {profile.philosophy_author || school.name}
              </cite>
            </blockquote>
            <blockquote className="space-y-1.5 pt-2 border-t border-white/10">
              <p className="italic text-slate-300/90 leading-relaxed">
                &ldquo;Mỗi buổi học chỉn chu là một bước trưởng thành vững vàng trên hành trình nuôi
                dưỡng đam mê và bản lĩnh sân khấu.&rdquo;
              </p>
              <cite className={`block not-italic ${theme.darkSurfaceAccent} font-semibold`}>
                — Ban Chuyên Môn
              </cite>
            </blockquote>
          </div>

          {/* Col 4: Hệ thống cơ sở & Giờ làm việc */}
          <div className="space-y-4">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-white">
              Liên hệ với chúng tôi
            </h3>
            <div className="space-y-2.5">
              <div className={`font-bold ${theme.darkSurfaceAccent} flex items-center gap-1.5`}>
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span>Hệ thống cơ sở</span>
              </div>
              <div className="space-y-2 text-slate-300">
                {branches.map((br, idx) => {
                  const branchPhone = br.phone || (idx === 0 ? primaryPhone : "");
                  return (
                    <div key={br.id} className="leading-snug">
                      <span className="font-bold text-white">
                        {branches.length > 1 ? `CS${idx + 1} — ${br.name}: ` : `${br.name}: `}
                      </span>
                      <span>
                        {br.address || "Trụ sở điều hành chính — Tư vấn & ghi danh trực tiếp"}
                      </span>
                      {branchPhone && (
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          Hotline: {branchPhone}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {profile.working_hours && (
              <div className="space-y-1 pt-2 border-t border-white/10">
                <div className={`font-bold ${theme.darkSurfaceAccent} flex items-center gap-1.5`}>
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>Thời gian làm việc</span>
                </div>
                <p className="text-slate-300">{profile.working_hours}</p>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Copyright & Social Bar */}
        <div className="bg-white text-slate-600 border-t border-slate-200">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            <p>
              © {new Date().getFullYear()} <strong className="text-slate-900">{school.name}</strong>
              . Bảo lưu mọi quyền.
            </p>
            {socialItems.length > 0 && (
              <div className="flex items-center gap-2">
                {socialItems.map((s) => (
                  <a
                    key={s.label}
                    href={s.href}
                    target="_blank"
                    rel="noreferrer"
                    title={s.label}
                    className={`px-2.5 py-1 rounded-sm text-[11px] font-bold text-white transition ${theme.accentBg} hover:opacity-90`}
                  >
                    {s.short}
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>
      </footer>

      {/* DESKTOP FLOATING CONVERSION DOCK (xl+ only so it never covers CTAs inside 1152px container) */}
      <div className="hidden xl:flex fixed right-4 bottom-6 z-40 flex-col items-center gap-2.5">
        {primaryPhone && (
          <a
            href={`tel:${primaryPhone.replace(/\s+/g, "")}`}
            title={`Gọi Hotline: ${primaryPhone}`}
            className="w-11 h-11 rounded-full bg-[#D62828] hover:bg-[#B21F1F] text-white shadow-lg flex items-center justify-center transition hover:scale-105"
          >
            <Phone className="w-5 h-5" />
          </a>
        )}
        {profile.zalo_url && (
          <a
            href={profile.zalo_url}
            target="_blank"
            rel="noreferrer"
            title="Nhắn tin Zalo tư vấn"
            className="w-11 h-11 rounded-full bg-[#0068FF] hover:bg-[#0055D4] text-white shadow-lg flex items-center justify-center text-[11px] font-black transition hover:scale-105"
          >
            Zalo
          </a>
        )}
        <Link
          href={ctaHref}
          title={ctaLabel}
          className={`w-11 h-11 rounded-full ${theme.accentBg} text-white shadow-lg flex items-center justify-center transition hover:scale-105`}
        >
          <MessageCircle className="w-5 h-5" />
        </Link>
        <button
          type="button"
          onClick={scrollToTop}
          title="Lên đầu trang"
          className="w-10 h-10 rounded-full bg-slate-700/90 hover:bg-slate-800 text-white shadow-md flex items-center justify-center transition cursor-pointer"
        >
          <ArrowUp className="w-4 h-4" />
        </button>
      </div>

      {/* MOBILE / TABLET STICKY BOTTOM CONVERSION BAR WITH SAFE-AREA INSET */}
      <div className="lg:hidden fixed inset-x-0 bottom-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] flex items-center gap-2 shadow-2xl">
        {primaryPhone && (
          <a
            href={`tel:${primaryPhone.replace(/\s+/g, "")}`}
            className="flex-1 h-10 rounded-sm bg-[#D62828] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
          >
            <Phone className="w-3.5 h-3.5" />
            <span>Gọi ngay</span>
          </a>
        )}
        {profile.zalo_url && (
          <a
            href={profile.zalo_url}
            target="_blank"
            rel="noreferrer"
            className="flex-1 h-10 rounded-sm bg-[#0068FF] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
          >
            <span>Chat Zalo</span>
          </a>
        )}
        <Link
          href={ctaHref}
          className={`flex-[1.3] h-10 rounded-sm text-xs font-extrabold uppercase tracking-wide inline-flex items-center justify-center ${theme.accentBg} text-white`}
        >
          {ctaLabel}
        </Link>
      </div>
    </>
  );
};
