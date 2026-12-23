import React, { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { SchoolWebsiteView } from "@/features/website/components/SchoolWebsiteView";
import {
  buildSectionMetadata,
  resolveWebsiteForDomainRequest,
} from "@/server/services/site-page-loader";
import type { WebsiteSiteSection } from "@/types/website";

export type DomainPageSearchParams = Promise<{
  school?: string;
  preview?: string;
  program?: string;
}>;

export function WebsiteDisabledSplash({ schoolName }: { schoolName: string }) {
  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50 dark:bg-slate-950 font-sans">
      <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-sm p-8 text-center space-y-4 shadow-sm">
        <h1 className="font-serif text-xl font-bold text-slate-900 dark:text-white">
          {schoolName}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
          Trang giới thiệu công khai của trung tâm hiện đang tạm đóng. Phụ huynh &amp; giáo viên vẫn
          có thể truy cập cổng tra cứu bình thường.
        </p>
        <div className="flex items-center justify-center gap-2.5 pt-2">
          <Link
            href="/phu-huynh"
            className="px-4 py-2.5 rounded-sm bg-[#0F7C58] hover:bg-[#0B6144] text-white text-xs font-bold transition"
          >
            Cổng Phụ huynh
          </Link>
          <Link
            href="/giao-vien"
            className="px-4 py-2.5 rounded-sm border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            Cổng Giáo viên
          </Link>
        </div>
      </div>
    </div>
  );
}

export async function generateDomainSectionMetadata(
  section: WebsiteSiteSection,
  searchParams: DomainPageSearchParams
): Promise<Metadata> {
  try {
    const [hdrs, query] = await Promise.all([headers(), searchParams]);
    const rawHost = hdrs.get("x-forwarded-host") || hdrs.get("host") || "";
    const resolved = await resolveWebsiteForDomainRequest({
      rawHost,
      schoolQuery: query.school || null,
    });
    return buildSectionMetadata(resolved?.site || null, section);
  } catch {
    return buildSectionMetadata(null, section);
  }
}

async function DomainSectionInner({
  section,
  searchParams,
}: {
  section: WebsiteSiteSection;
  searchParams: DomainPageSearchParams;
}) {
  const [hdrs, query] = await Promise.all([headers(), searchParams]);
  const rawHost = hdrs.get("x-forwarded-host") || hdrs.get("host") || "";
  const isPreview = query.preview === "1" || query.preview === "true";

  const resolved = await resolveWebsiteForDomainRequest({
    rawHost,
    schoolQuery: query.school || null,
  });
  if (!resolved) notFound();
  if (!resolved.site.school.website_enabled && !isPreview) notFound();

  return (
    <SchoolWebsiteView
      data={resolved.site}
      section={section}
      isPreview={isPreview}
      isSlugRoute={resolved.isSlugRoute}
      initialProgram={query.program || ""}
    />
  );
}

export function DomainWebsiteSectionPage({
  section,
  searchParams,
}: {
  section: WebsiteSiteSection;
  searchParams: DomainPageSearchParams;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-xs font-semibold text-slate-500">
          Đang tải trang...
        </div>
      }
    >
      <DomainSectionInner section={section} searchParams={searchParams} />
    </Suspense>
  );
}
