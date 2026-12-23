"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Calendar, Check, MapPin, Share2 } from "lucide-react";
import type { PublicSchoolWebsiteData, SchoolPostItem } from "@/types/website";
import { buildPostHref, buildSiteHref, type SiteRouteContext } from "@/lib/websiteDefaults";
import {
  POST_CATEGORY_LABELS,
  extractYouTubeEmbedUrl,
  formatPostDateVi,
  getWebsiteTheme,
} from "./websiteTheme";
import { WebsiteHeader } from "./WebsiteHeader";
import { WebsiteFooterAndDock } from "./WebsiteFooterAndDock";
import { SubpageHeroBanner, WebsiteSidebar } from "./WebsiteSubpageChrome";

interface EventDetailViewProps {
  site: PublicSchoolWebsiteData;
  post: SchoolPostItem;
  backHref: string;
  isSlugRoute?: boolean;
  isPreview?: boolean;
}

export const EventDetailView: React.FC<EventDetailViewProps> = ({
  site,
  post,
  backHref,
  isSlugRoute = false,
  isPreview = false,
}) => {
  const theme = getWebsiteTheme(site.profile.theme_color);
  const catMeta = POST_CATEGORY_LABELS[post.category] || POST_CATEGORY_LABELS.event;
  const youtubeEmbed = extractYouTubeEmbedUrl(post.video_url);
  const [copied, setCopied] = useState(false);

  const routeCtx: SiteRouteContext = {
    isSlugRoute,
    siteSlug: site.school.site_slug,
    isPreview,
  };

  const newsHref = backHref || buildSiteHref("news", routeCtx);
  const ctaHref = site.profile.show_trial_form
    ? buildSiteHref("contact", routeCtx, "dang-ky-hoc-thu")
    : buildSiteHref("contact", routeCtx);
  const relatedPosts = site.posts.filter((p) => p.id !== post.id).slice(0, 3);

  const handleCopyShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* Bỏ qua nếu trình duyệt chặn clipboard */
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-sans">
      <WebsiteHeader data={site} theme={theme} activeSection="news" routeCtx={routeCtx} />

      <SubpageHeroBanner
        title={catMeta.label}
        headingAs="p"
        parentBreadcrumb={{ label: "Tin tức & Sự kiện", href: newsHref }}
        breadcrumbLabel={post.title}
        theme={theme}
        routeCtx={routeCtx}
        coverImageUrl={post.cover_image_url || site.profile.hero_image_url}
      />

      <main className="flex-1 py-10 sm:py-14">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-9 items-start">
          <div className="lg:col-span-8 space-y-8">
            <article className="bg-white dark:bg-slate-900 rounded-sm border border-slate-200/90 dark:border-slate-800 shadow-2xs overflow-hidden">
              {post.cover_image_url && (
                <div className="aspect-[16/9] bg-slate-100 dark:bg-slate-800">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={post.cover_image_url}
                    alt={post.title}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              <div className="p-6 sm:p-8 space-y-6">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span
                        className={`px-2.5 py-1 rounded-sm text-xs font-bold border ${catMeta.badgeClass}`}
                      >
                        {catMeta.label}
                      </span>
                      {post.event_date && (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                          <Calendar className="w-3.5 h-3.5" />
                          {formatPostDateVi(post.event_date)}
                        </span>
                      )}
                      {post.event_location && (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                          <MapPin className="w-3.5 h-3.5" />
                          {post.event_location}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={handleCopyShare}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm text-xs font-bold border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      {copied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                          <span>Đã copy link</span>
                        </>
                      ) : (
                        <>
                          <Share2 className="w-3.5 h-3.5" />
                          <span>Chia sẻ</span>
                        </>
                      )}
                    </button>
                  </div>

                  <h1 className="font-serif text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white leading-tight">
                    {post.title}
                  </h1>

                  {post.summary && (
                    <p
                      className={`text-sm sm:text-base font-medium text-slate-600 dark:text-slate-300 leading-relaxed bg-[#FAFBFB] dark:bg-slate-800/50 p-4 border-l-3 ${theme.accentBorder}`}
                    >
                      {post.summary}
                    </p>
                  )}
                </div>

                {youtubeEmbed && (
                  <div className="rounded-sm overflow-hidden aspect-video border border-slate-200 dark:border-slate-800 bg-black">
                    <iframe
                      src={youtubeEmbed}
                      className="w-full h-full border-0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      title={post.title}
                    />
                  </div>
                )}

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-sm sm:text-[15px] text-slate-700 dark:text-slate-200 leading-8 whitespace-pre-line">
                  {post.content}
                </div>

                <div className="pt-6 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <Link
                    href={newsHref}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 hover:underline"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Quay lại danh sách Tin tức &amp; Sự kiện</span>
                  </Link>
                  <Link
                    href={ctaHref}
                    className={`px-5 py-2.5 rounded-sm text-xs font-extrabold uppercase tracking-wider shadow-xs transition ${theme.ctaBtn}`}
                  >
                    {site.profile.show_trial_form
                      ? "Đăng ký tư vấn / học thử"
                      : "Liên hệ trung tâm"}
                  </Link>
                </div>
              </div>
            </article>

            {relatedPosts.length > 0 && (
              <div className="space-y-4">
                <h2 className="text-base font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
                  Bài viết &amp; Sự kiện liên quan
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {relatedPosts.map((rp) => (
                    <Link
                      key={rp.id}
                      href={buildPostHref(rp.slug, routeCtx)}
                      className="p-4 rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:shadow-sm transition space-y-1.5"
                    >
                      <div className={`text-[11px] font-bold ${theme.accentText}`}>
                        {formatPostDateVi(rp.event_date || rp.created_at) || "Tin mới"}
                      </div>
                      <div className="text-xs font-extrabold text-slate-900 dark:text-white line-clamp-2 leading-snug">
                        {rp.title}
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="lg:col-span-4 lg:sticky lg:top-16">
            <WebsiteSidebar data={site} theme={theme} activeSection="news" routeCtx={routeCtx} />
          </div>
        </div>
      </main>

      <WebsiteFooterAndDock data={site} theme={theme} routeCtx={routeCtx} />
    </div>
  );
};
