import React, { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SchoolWebsiteView } from "@/features/website/components/SchoolWebsiteView";
import {
  loadPublicSchoolWebsite,
  resolveSchoolIdBySiteSlug,
} from "@/server/services/site-public.service";

type PageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ preview?: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  try {
    const { slug } = await params;
    const schoolId = await resolveSchoolIdBySiteSlug(slug);
    if (!schoolId) return { title: "Không tìm thấy trung tâm" };
    const site = await loadPublicSchoolWebsite(schoolId);
    if (!site) return { title: "Không tìm thấy trung tâm" };
    const title = site.profile.tagline
      ? `${site.school.name} — ${site.profile.tagline}`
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
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50 dark:bg-slate-950 font-sans">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 text-center space-y-4 shadow-sm">
          <h1 className="text-xl font-black text-slate-900 dark:text-white">{site.school.name}</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Trang giới thiệu công khai của trung tâm hiện đang tạm đóng. Phụ huynh &amp; giáo viên
            vẫn có thể truy cập cổng tra cứu bình thường.
          </p>
          <div className="flex items-center justify-center gap-2.5 pt-2">
            <Link
              href="/phu-huynh"
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition"
            >
              Cổng Phụ huynh
            </Link>
            <Link
              href="/giao-vien"
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              Cổng Giáo viên
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <SchoolWebsiteView data={site} isPreview={isPreview} isSlugRoute />;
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
