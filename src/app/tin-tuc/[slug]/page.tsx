import React, { Suspense } from "react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { EventDetailView } from "@/features/website/components/EventDetailView";
import { isRootPortalHost } from "@/lib/authHelper";
import { loadPublicPostDetail } from "@/server/services/site-public.service";

type PageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ school?: string }>;
};

export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
  try {
    const [{ slug }, query, hdrs] = await Promise.all([params, searchParams, headers()]);
    const rawHost = hdrs.get("x-forwarded-host") || hdrs.get("host") || "";
    const detail = await loadPublicPostDetail({
      postSlug: slug,
      host: rawHost,
      schoolSlug: query.school || null,
    });
    if (!detail) return { title: "Tin tức & Sự kiện" };
    const title = `${detail.post.title} | ${detail.site.school.name}`;
    const description = detail.post.summary || detail.post.content.slice(0, 160);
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
  const detail = await loadPublicPostDetail({
    postSlug: slug,
    host: rawHost,
    schoolSlug: query.school || null,
  });
  if (!detail) notFound();

  const onCustomDomain = !isRootPortalHost(rawHost) && !query.school;
  const backHref = onCustomDomain
    ? "/"
    : `/truong/${encodeURIComponent(detail.site.school.site_slug)}`;

  return <EventDetailView site={detail.site} post={detail.post} backHref={backHref} />;
}

export default function EventDetailPage({ params, searchParams }: PageProps) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-xs font-semibold text-slate-500">
          Đang tải bài viết...
        </div>
      }
    >
      <EventDetailContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
