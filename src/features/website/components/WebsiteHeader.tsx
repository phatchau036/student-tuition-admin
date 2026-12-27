"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ChevronDown,
  Clock,
  Eye,
  GraduationCap,
  MapPin,
  Menu,
  Phone,
  ShieldCheck,
  UserCheck,
  X,
} from "lucide-react";
import type { PublicSchoolWebsiteData, WebsiteSiteSection } from "@/types/website";
import {
  buildDisciplinesTicker,
  buildSiteHref,
  type SiteRouteContext,
} from "@/lib/websiteDefaults";
import type { WebsiteThemeMeta } from "./websiteTheme";
import { AcademyCrestLogo } from "./WebsiteArtworks";

interface WebsiteHeaderProps {
  data: PublicSchoolWebsiteData;
  theme: WebsiteThemeMeta;
  activeSection: WebsiteSiteSection;
  routeCtx: SiteRouteContext;
}

export const WebsiteHeader: React.FC<WebsiteHeaderProps> = ({
  data,
  theme,
  activeSection,
  routeCtx,
}) => {
  const { school, branches, subjects, profile, programs } = data;
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileAboutOpen, setMobileAboutOpen] = useState(false);
  const [aboutMenuOpen, setAboutMenuOpen] = useState(false);
  const aboutOpenedByHoverRef = useRef(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAboutMenuOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const disciplinesTicker = buildDisciplinesTicker(
    profile.disciplines_bar,
    programs.map((p) => p.title),
    subjects
  );

  const hrefFor = (sec: WebsiteSiteSection, hash?: string) => buildSiteHref(sec, routeCtx, hash);
  const ctaHref = profile.show_trial_form
    ? hrefFor("contact", "dang-ky-hoc-thu")
    : hrefFor("contact");
  const ctaText = profile.show_trial_form ? "Đăng ký học thử" : "Liên hệ tư vấn";
  const hasGallery = profile.show_gallery && profile.gallery.length > 0;

  const primaryAddress =
    school.address ||
    branches.find((b) => b.address)?.address ||
    "Hệ thống cơ sở đào tạo chính quy";
  const primaryPhone = school.phone || branches.find((b) => b.phone)?.phone || "";

  const navItems: Array<{
    id: WebsiteSiteSection;
    label: string;
    href: string;
    hasDropdown?: boolean;
  }> = [
    { id: "home", label: "TRANG CHỦ", href: hrefFor("home") },
    { id: "about", label: "GIỚI THIỆU", href: hrefFor("about"), hasDropdown: true },
    { id: "programs", label: "CHƯƠNG TRÌNH", href: hrefFor("programs") },
    { id: "teachers", label: "ĐỘI NGŨ GIẢNG VIÊN", href: hrefFor("teachers") },
    { id: "news", label: "TIN TỨC & SỰ KIỆN", href: hrefFor("news") },
    { id: "contact", label: "LIÊN HỆ", href: hrefFor("contact") },
  ];

  return (
    <>
      {/* PREVIEW RIBBON */}
      {routeCtx.isPreview && (
        <div className="bg-slate-900 text-amber-300 px-4 py-2 text-xs font-semibold flex flex-wrap items-center justify-center gap-2 text-center border-b border-amber-500/30">
          <Eye className="w-3.5 h-3.5 shrink-0" />
          <span>
            Chế độ xem trước Website thương mại của{" "}
            <strong className="text-white">{school.name}</strong>
            {!school.website_enabled
              ? " — Website đang TẮT công khai (vào Quản trị cơ sở ➔ Website Trung Tâm để bật)."
              : ""}
          </span>
        </div>
      )}

      {/* 1. TOP ANNOUNCEMENT BAR */}
      <div className={`${theme.announcementBg} ${theme.announcementText} text-[11px] sm:text-xs`}>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2 flex flex-col sm:flex-row items-center justify-between gap-1.5">
          <div className="font-bold tracking-tight truncate max-w-full">
            {profile.announcement_text || `Chào mừng đến với ${school.name}!`}
          </div>
          <div className="hidden md:block font-extrabold tracking-wider text-[10px] opacity-90 truncate max-w-[56%]">
            {disciplinesTicker}
          </div>
        </div>
      </div>

      {/* 2. UTILITY BRAND HEADER (STRICT LIGHT COMMERCIAL) */}
      <div className="bg-white border-b border-slate-200/90 text-slate-900">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
          <Link href={hrefFor("home")} className="flex items-center gap-3 min-w-0 group shrink-0">
            {profile.logo_url ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={profile.logo_url}
                  alt={school.name}
                  className="w-12 h-12 sm:w-14 sm:h-14 rounded-sm object-contain bg-white p-1 border border-slate-200 shrink-0 shadow-xs"
                />
              </>
            ) : (
              <AcademyCrestLogo
                name={school.name}
                sizeClass="w-12 h-12 sm:w-13 sm:h-13"
                bgClass={theme.crestBg}
              />
            )}
            <div className="min-w-0">
              <div className="font-extrabold text-base sm:text-lg text-slate-900 tracking-tight truncate leading-tight group-hover:opacity-85 transition">
                {school.name}
              </div>
              {profile.tagline && (
                <div
                  title={profile.tagline}
                  className="text-[11px] text-slate-500 leading-snug mt-0.5 max-w-[235px] sm:max-w-[300px] xl:max-w-[270px] line-clamp-1"
                >
                  {profile.tagline}
                </div>
              )}
            </div>
          </Link>

          {/* 3 Icon-Paired Commercial Contact Info Blocks (Desktop) */}
          <div className="hidden xl:flex items-center gap-4 text-xs text-slate-600 min-w-0">
            {primaryPhone && (
              <div className="flex items-center gap-2 shrink-0">
                <span
                  className={`w-8 h-8 rounded-full ${theme.softBg} ${theme.accentText} flex items-center justify-center shrink-0`}
                >
                  <Phone className="w-4 h-4" />
                </span>
                <div className="leading-tight">
                  <a
                    href={`tel:${primaryPhone.replace(/\s+/g, "")}`}
                    className="font-extrabold text-slate-900 hover:underline block whitespace-nowrap"
                  >
                    {primaryPhone}
                  </a>
                  <span className="text-[11px] text-slate-500 truncate max-w-[145px] block">
                    {profile.contact_email || "Tư vấn ghi danh"}
                  </span>
                </div>
              </div>
            )}

            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`w-8 h-8 rounded-full ${theme.softBg} ${theme.accentText} flex items-center justify-center shrink-0`}
              >
                <MapPin className="w-4 h-4" />
              </span>
              <div className="leading-tight max-w-[275px]" title={primaryAddress}>
                <div className="font-bold text-slate-900 text-[11.5px] line-clamp-1">
                  {primaryAddress}
                </div>
                <div className="text-[11px] text-slate-500 truncate">
                  {branches.length > 1
                    ? `Hệ thống ${branches.length} cơ sở đào tạo`
                    : "Cơ sở đào tạo chính quy"}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span
                className={`w-8 h-8 rounded-full ${theme.softBg} ${theme.accentText} flex items-center justify-center shrink-0`}
              >
                <Clock className="w-4 h-4" />
              </span>
              <div className="leading-tight max-w-[175px]">
                <div className="font-bold text-slate-900 text-[11.5px] truncate">Giờ hoạt động</div>
                <div className="text-[11px] text-slate-500 truncate">
                  {profile.working_hours || "Thứ 2 - CN: 08:00 - 20:30"}
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href={ctaHref}
              className={`hidden sm:inline-flex items-center justify-center px-4 py-2.5 rounded-sm text-xs font-extrabold uppercase tracking-wider shadow-sm transition whitespace-nowrap ${theme.ctaBtn}`}
            >
              {ctaText}
            </Link>
          </div>
        </div>
      </div>

      {/* 3. FULL-WIDTH STICKY BRANDED NAVIGATION BAR */}
      <header className={`sticky top-0 z-40 ${theme.navBg} text-white shadow-md`}>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-12 flex items-center justify-between gap-3">
          {/* Desktop Main Menu */}
          <nav className="hidden lg:flex items-center h-full" aria-label="Điều hướng chính">
            {navItems.map((item, idx) => {
              const isActive = activeSection === item.id;
              return (
                <React.Fragment key={item.id}>
                  {idx > 0 && (
                    <span className="text-white/35 text-[9px] px-1 select-none" aria-hidden="true">
                      ✦
                    </span>
                  )}
                  {item.hasDropdown ? (
                    <div
                      className="relative h-full flex items-center"
                      onMouseEnter={() => {
                        if (!aboutMenuOpen) aboutOpenedByHoverRef.current = true;
                        setAboutMenuOpen(true);
                      }}
                      onMouseLeave={() => {
                        aboutOpenedByHoverRef.current = false;
                        setAboutMenuOpen(false);
                      }}
                      onBlur={(e) => {
                        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                          aboutOpenedByHoverRef.current = false;
                          setAboutMenuOpen(false);
                        }
                      }}
                    >
                      <Link
                        href={item.href}
                        className={`h-full pl-3.5 pr-1.5 inline-flex items-center text-[12px] font-bold tracking-wide whitespace-nowrap transition focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-inset ${
                          isActive ? theme.navActiveBg : theme.navHoverBg
                        }`}
                      >
                        {item.label}
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          if (aboutMenuOpen && aboutOpenedByHoverRef.current) {
                            aboutOpenedByHoverRef.current = false;
                            return;
                          }
                          aboutOpenedByHoverRef.current = false;
                          setAboutMenuOpen((v) => !v);
                        }}
                        aria-expanded={aboutMenuOpen}
                        aria-haspopup="menu"
                        aria-label="Mở menu con Giới thiệu"
                        className={`h-full pr-2.5 pl-1 inline-flex items-center cursor-pointer transition focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-inset ${
                          isActive ? theme.navActiveBg : theme.navHoverBg
                        }`}
                      >
                        <ChevronDown
                          className={`w-3.5 h-3.5 opacity-90 transition-transform ${
                            aboutMenuOpen ? "rotate-180" : ""
                          }`}
                        />
                      </button>

                      {aboutMenuOpen && (
                        <div
                          role="menu"
                          className={`absolute left-0 top-full w-64 ${theme.navBg} shadow-xl border-t border-white/15 py-1.5 z-50`}
                        >
                          <Link
                            role="menuitem"
                            href={hrefFor("about")}
                            onClick={() => setAboutMenuOpen(false)}
                            className={`block px-4 py-2.5 text-xs font-semibold border-b border-white/10 ${theme.navHoverBg}`}
                          >
                            Về chúng tôi (Sứ mệnh &amp; Tầm nhìn)
                          </Link>
                          <Link
                            role="menuitem"
                            href={hrefFor("teachers")}
                            onClick={() => setAboutMenuOpen(false)}
                            className={`block px-4 py-2.5 text-xs font-semibold border-b border-white/10 ${theme.navHoverBg}`}
                          >
                            Đội ngũ giảng viên
                          </Link>
                          <Link
                            role="menuitem"
                            href={hrefFor("programs")}
                            onClick={() => setAboutMenuOpen(false)}
                            className={`block px-4 py-2.5 text-xs font-semibold ${
                              hasGallery ? "border-b border-white/10" : ""
                            } ${theme.navHoverBg}`}
                          >
                            Chương trình đào tạo
                          </Link>
                          {hasGallery && (
                            <Link
                              role="menuitem"
                              href={hrefFor("home", "thu-vien")}
                              onClick={() => setAboutMenuOpen(false)}
                              className={`block px-4 py-2.5 text-xs font-semibold ${theme.navHoverBg}`}
                            >
                              Thư viện hình ảnh &amp; Biểu diễn
                            </Link>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <Link
                      href={item.href}
                      className={`h-full px-3.5 inline-flex items-center text-[12px] font-bold tracking-wide whitespace-nowrap transition ${
                        isActive ? theme.navActiveBg : theme.navHoverBg
                      }`}
                    >
                      {item.label}
                    </Link>
                  )}
                </React.Fragment>
              );
            })}
          </nav>

          {/* Mobile/Tablet Sticky Bar: Always-accessible Hamburger + Active Section Title */}
          <div className="lg:hidden flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? "Đóng menu điều hướng" : "Mở menu điều hướng"}
              className="p-1.5 -ml-1 rounded-sm bg-white/15 hover:bg-white/25 text-white cursor-pointer shrink-0"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <span className="text-xs font-extrabold tracking-wide uppercase truncate">
              {navItems.find((n) => n.id === activeSection)?.label || school.name}
            </span>
          </div>

          {/* Right Quick Portal Access (Phụ huynh & Giáo viên) */}
          <div className="flex items-center gap-1.5 shrink-0">
            <Link
              href="/phu-huynh"
              className="px-2.5 py-1.5 rounded-sm bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition"
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>Phụ huynh</span>
            </Link>
            <Link
              href="/giao-vien"
              className="hidden sm:inline-flex px-2.5 py-1.5 rounded-sm bg-black/20 hover:bg-black/30 text-white text-[11px] font-bold items-center gap-1.5 whitespace-nowrap transition"
            >
              <GraduationCap className="w-3.5 h-3.5" />
              <span>Giáo viên</span>
            </Link>
          </div>
        </div>

        {/* Mobile Dropdown Navigation Drawer (Scrollable inside viewport, Light Commercial) */}
        {mobileMenuOpen && (
          <div className="lg:hidden max-h-[calc(100dvh-3rem)] overflow-y-auto bg-white text-slate-900 border-b border-slate-200 px-4 py-4 space-y-3 shadow-xl">
            <div className="flex flex-col divide-y divide-slate-100">
              {navItems.map((item) =>
                item.hasDropdown ? (
                  <div key={item.id} className="py-1">
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        href={item.href}
                        onClick={() => setMobileMenuOpen(false)}
                        className={`py-1.5 flex-1 text-xs font-extrabold tracking-wide ${
                          activeSection === item.id ? theme.accentText : "text-slate-700"
                        }`}
                      >
                        {item.label}
                      </Link>
                      <button
                        type="button"
                        onClick={() => setMobileAboutOpen((v) => !v)}
                        aria-expanded={mobileAboutOpen}
                        aria-label="Mở rộng menu con Giới thiệu"
                        className="p-1.5 rounded-sm text-slate-500 hover:bg-slate-100 cursor-pointer"
                      >
                        <ChevronDown
                          className={`w-4 h-4 transition-transform ${
                            mobileAboutOpen ? "rotate-180" : ""
                          }`}
                        />
                      </button>
                    </div>
                    {mobileAboutOpen && (
                      <div className="pl-3 pb-1.5 flex flex-col gap-1 border-l-2 border-slate-200 ml-1">
                        <Link
                          href={hrefFor("about")}
                          onClick={() => setMobileMenuOpen(false)}
                          className="py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
                        >
                          Về chúng tôi (Sứ mệnh &amp; Tầm nhìn)
                        </Link>
                        <Link
                          href={hrefFor("teachers")}
                          onClick={() => setMobileMenuOpen(false)}
                          className="py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
                        >
                          Đội ngũ giảng viên
                        </Link>
                        <Link
                          href={hrefFor("programs")}
                          onClick={() => setMobileMenuOpen(false)}
                          className="py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
                        >
                          Chương trình đào tạo
                        </Link>
                      </div>
                    )}
                  </div>
                ) : (
                  <Link
                    key={item.id}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`py-2.5 text-xs font-extrabold tracking-wide ${
                      activeSection === item.id ? theme.accentText : "text-slate-700"
                    }`}
                  >
                    {item.label}
                  </Link>
                )
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100">
              <Link
                href="/phu-huynh"
                className="px-2.5 py-2 rounded-sm text-[11px] font-bold text-slate-700 text-center border border-slate-200 hover:bg-slate-50 flex items-center justify-center gap-1"
              >
                <UserCheck className="w-3.5 h-3.5" /> Phụ huynh
              </Link>
              <Link
                href="/giao-vien"
                className="px-2.5 py-2 rounded-sm text-[11px] font-bold text-slate-700 text-center border border-slate-200 hover:bg-slate-50 flex items-center justify-center gap-1"
              >
                <GraduationCap className="w-3.5 h-3.5" /> Giáo viên
              </Link>
              <Link
                href="/admin"
                className="px-2.5 py-2 rounded-sm text-[11px] font-bold text-slate-700 text-center border border-slate-200 hover:bg-slate-50 flex items-center justify-center gap-1"
              >
                <ShieldCheck className="w-3.5 h-3.5" /> Quản trị
              </Link>
            </div>

            <Link
              href={ctaHref}
              onClick={() => setMobileMenuOpen(false)}
              className={`block w-full py-3 rounded-sm text-center text-xs font-extrabold uppercase tracking-wider shadow-sm ${theme.ctaBtn}`}
            >
              {ctaText}
            </Link>
          </div>
        )}
      </header>
    </>
  );
};
