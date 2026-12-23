/**
 * site-page-loader.ts — Helper Server-only hỗ trợ SSR & SEO `generateMetadata`
 * cho tất cả các trang con của Website Trung Tâm (Custom Domain & `/truong/[slug]/[section]`).
 */
import type { Metadata } from "next";
import { isRootPortalHost, resolveSchoolIdByHost } from "@/lib/authHelper";
import {
  loadPublicSchoolWebsite,
  resolveSchoolIdBySiteSlug,
} from "@/server/services/site-public.service";
import type { PublicSchoolWebsiteData, WebsiteSiteSection } from "@/types/website";

const SECTION_TITLES: Record<WebsiteSiteSection, string> = {
  home: "Trang chủ",
  about: "Về chúng tôi",
  programs: "Chương trình đào tạo",
  teachers: "Đội ngũ giảng viên",
  news: "Tin tức & Sự kiện",
  contact: "Liên hệ & Đăng ký học thử",
};

export async function resolveWebsiteForDomainRequest(params: {
  rawHost: string;
  schoolQuery?: string | null;
}): Promise<{ site: PublicSchoolWebsiteData; isSlugRoute: boolean } | null> {
  if (params.schoolQuery) {
    const id = await resolveSchoolIdBySiteSlug(params.schoolQuery);
    if (!id) return null;
    const site = await loadPublicSchoolWebsite(id);
    if (!site) return null;
    return { site, isSlugRoute: true };
  }
  if (!params.rawHost || isRootPortalHost(params.rawHost)) return null;
  const schoolId = await resolveSchoolIdByHost(params.rawHost);
  if (!schoolId) return null;
  const site = await loadPublicSchoolWebsite(schoolId);
  if (!site) return null;
  return { site, isSlugRoute: false };
}

export function buildSectionMetadata(
  site: PublicSchoolWebsiteData | null,
  section: WebsiteSiteSection
): Metadata {
  if (!site) {
    return { title: SECTION_TITLES[section] || "Giới Thiệu Trung Tâm" };
  }
  const sectionName = SECTION_TITLES[section];
  const title =
    section === "home"
      ? site.profile.tagline
        ? `${site.school.name} — ${site.profile.tagline}`
        : site.school.name
      : `${sectionName} | ${site.school.name}`;
  const description =
    section === "about"
      ? site.profile.mission_text.slice(0, 160)
      : site.profile.hero_subtitle || site.profile.about_content.slice(0, 160);
  const ogImg = site.profile.hero_image_url || site.profile.logo_url;
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      ...(ogImg ? { images: [{ url: ogImg }] } : {}),
    },
  };
}
