import React, { Suspense } from "react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { EventDetailView } from "@/features/website/components/EventDetailView";
import { isRootPortalHost, resolveSchoolIdByHost } from "@/lib/authHelper";
import { buildSiteHref, stripMarkdownForPreview } from "@/lib/websiteDefaults";
import { loadPublicPostDetail } from "@/server/services/site-public.service";

type PageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ school?: string; preview?: string }>;
};

export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
  try {
    const [{ slug }, query, hdrs] = await Promise.all([params, searchParams, headers()]);
    const rawHost = hdrs.get("x-forwarded-host") || hdrs.get("host") || "";
    const isPreview = query.preview === "1" || query.preview === "true";
    const detail = await loadPublicPostDetail({
      postSlug: slug,
      host: rawHost,
      schoolSlug: query.school || null,
    });
    if (!detail || (!detail.site.school.website_enabled && !isPreview)) {
      return { title: "Tin tức & Sự kiện" };
    }
    const title = `${detail.post.title} | ${detail.site.school.name}`;
    const description = stripMarkdownForPreview(detail.post.summary || detail.post.content).slice(
      0,
      160
    );
    const ogImg = detail.post.cover_image_url || detail.site.profile.hero_image_url;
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
    return { title: "Tin tức & Sự kiện" };
  }
}

async function EventDetailContent({ params, searchParams }: PageProps) {
  const [{ slug }, query, hdrs] = await Promise.all([params, searchParams, headers()]);
  const rawHost = hdrs.get("x-forwarded-host") || hdrs.get("host") || "";
  const isPreview = query.preview === "1" || query.preview === "true";
  const detail = await loadPublicPostDetail({
    postSlug: slug,
    host: rawHost,
    schoolSlug: query.school || null,
  });
  if (!detail) notFound();
  if (!detail.site.school.website_enabled && !isPreview) notFound();

  const hostSchoolId = !isRootPortalHost(rawHost) ? await resolveSchoolIdByHost(rawHost) : null;
  const onCustomDomain = Boolean(hostSchoolId) && !isRootPortalHost(rawHost);
  const backHref = buildSiteHref("news", {
    isSlugRoute: !onCustomDomain,
    siteSlug: detail.site.school.site_slug,
    isPreview,
  });

  return (
    <EventDetailView
      site={detail.site}
      post={detail.post}
      backHref={backHref}
      isSlugRoute={!onCustomDomain}
      isPreview={isPreview}
    />
  );
}

export default function EventDetailPage({ params, searchParams }: PageProps) {
  return (
    <Suspense
      fallback={
        <div className="website-commercial min-h-screen flex items-center justify-center bg-white text-xs font-semibold text-slate-500">
          Đang tải bài viết...
        </div>
      }
    >
      <EventDetailContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
