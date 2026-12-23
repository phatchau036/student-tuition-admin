import React, { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { WebsiteDisabledSplash } from "@/app/_website/DomainWebsiteSectionPage";
import { SchoolWebsiteView } from "@/features/website/components/SchoolWebsiteView";
import { buildSectionMetadata } from "@/server/services/site-page-loader";
import {
  loadPublicSchoolWebsite,
  resolveSchoolIdBySiteSlug,
} from "@/server/services/site-public.service";

type PageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ preview?: string; program?: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  try {
    const { slug } = await params;
    const schoolId = await resolveSchoolIdBySiteSlug(slug);
    if (!schoolId) return { title: "Không tìm thấy trung tâm" };
    const site = await loadPublicSchoolWebsite(schoolId);
    return buildSectionMetadata(site, "home");
  } catch {
    return { title: "Giới Thiệu Trung Tâm" };
  }
}

async function SchoolSlugContent({ params, searchParams }: PageProps) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const schoolId = await resolveSchoolIdBySiteSlug(slug);
  if (!schoolId) notFound();

  const isPreview = query.preview === "1" || query.preview === "true";
  const site = await loadPublicSchoolWebsite(schoolId);
  if (!site) notFound();

  if (!site.school.website_enabled && !isPreview) {
    return <WebsiteDisabledSplash schoolName={site.school.name} />;
  }

  return (
    <SchoolWebsiteView
      data={site}
      isPreview={isPreview}
      isSlugRoute
      initialProgram={query.program || ""}
    />
  );
}

export default function SchoolPublicPage({ params, searchParams }: PageProps) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-xs font-semibold text-slate-500">
          Đang tải trang giới thiệu...
        </div>
      }
    >
      <SchoolSlugContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
