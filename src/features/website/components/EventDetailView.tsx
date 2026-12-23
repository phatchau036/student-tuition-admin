"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Calendar, Check, MapPin, Share2 } from "lucide-react";
import type { PublicSchoolWebsiteData, SchoolPostItem } from "@/types/website";
import {
  POST_CATEGORY_LABELS,
  extractYouTubeEmbedUrl,
  formatPostDateVi,
  getWebsiteTheme,
} from "./websiteTheme";

interface EventDetailViewProps {
  site: PublicSchoolWebsiteData;
  post: SchoolPostItem;
  backHref: string;
}

export const EventDetailView: React.FC<EventDetailViewProps> = ({ site, post, backHref }) => {
  const theme = getWebsiteTheme(site.profile.theme_color);
  const catMeta = POST_CATEGORY_LABELS[post.category] || POST_CATEGORY_LABELS.event;
  const youtubeEmbed = extractYouTubeEmbedUrl(post.video_url);
  const [copied, setCopied] = useState(false);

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
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-sans">
      <header className="sticky top-0 z-30 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-15 flex items-center justify-between gap-3">
          <Link
            href={backHref}
            className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Quay lại {site.school.name}</span>
          </Link>

          <button
            type="button"
            onClick={handleCopyShare}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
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
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <article className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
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

          <div className="p-6 sm:p-10 space-y-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold border ${catMeta.badgeClass}`}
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

              <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white leading-tight">
                {post.title}
              </h1>

              {post.summary && (
                <p className="text-sm sm:text-base font-medium text-slate-600 dark:text-slate-300 leading-relaxed">
                  {post.summary}
                </p>
              )}
            </div>

            {youtubeEmbed && (
              <div className="rounded-2xl overflow-hidden aspect-video border border-slate-200 dark:border-slate-800 bg-black">
                <iframe
                  src={youtubeEmbed}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  title={post.title}
                />
              </div>
            )}

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-sm sm:text-base text-slate-700 dark:text-slate-200 leading-8 whitespace-pre-line">
              {post.content}
            </div>

            <div className="pt-6 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <Link
                href={backHref}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 hover:underline"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Xem thêm tại trang chủ {site.school.name}</span>
              </Link>
              <Link
                href={`${backHref}#dang-ky-hoc-thu`}
                className={`px-5 py-2.5 rounded-xl text-xs font-black shadow-md transition ${theme.primaryBtn}`}
              >
                Đăng ký tư vấn / học thử
              </Link>
            </div>
          </div>
        </article>
      </main>
    </div>
  );
};
