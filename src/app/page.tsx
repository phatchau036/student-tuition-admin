import React, { Suspense } from "react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import ParentPortal from "@/features/parent/components/ParentPortal";
import { SchoolWebsiteView } from "@/features/website/components/SchoolWebsiteView";
import { isRootPortalHost, resolveSchoolIdByHost } from "@/lib/authHelper";
import { loadPublicSchoolWebsite } from "@/server/services/site-public.service";

async function resolveSiteForCurrentHost() {
  const hdrs = await headers();
  const rawHost = hdrs.get("x-forwarded-host") || hdrs.get("host") || "";
  if (!rawHost || isRootPortalHost(rawHost)) return null;
  const schoolId = await resolveSchoolIdByHost(rawHost);
  if (!schoolId) return null;
  const site = await loadPublicSchoolWebsite(schoolId);
  if (!site || !site.school.website_enabled) return null;
  return site;
}

export async function generateMetadata(): Promise<Metadata> {
  try {
    const site = await resolveSiteForCurrentHost();
    if (!site) {
      return {
        title: "Quản Lý Trung Tâm Đào Tạo",
        description: "Hệ thống quản lý học sinh, giáo viên, lịch học và học phí chuyên nghiệp",
      };
    }
    const title = site.profile.hero_title
      ? `${site.school.name} — ${site.profile.tagline || site.profile.hero_title}`
      : site.school.name;
    const description = site.profile.hero_subtitle || site.profile.about_content.slice(0, 160);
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
  } catch {
    return {
      title: "Quản Lý Trung Tâm Đào Tạo",
      description: "Hệ thống quản lý học sinh, giáo viên, lịch học và học phí chuyên nghiệp",
    };
  }
}

async function DomainAwareHome() {
  const site = await resolveSiteForCurrentHost();
  if (site) {
    return <SchoolWebsiteView data={site} />;
  }
  return <ParentPortal />;
}

export default function Home() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-xs font-semibold text-slate-500">
          Đang tải...
        </div>
      }
    >
      <DomainAwareHome />
    </Suspense>
  );
}
