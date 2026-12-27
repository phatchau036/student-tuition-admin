"use client";

import React from "react";
import type { PublicSchoolWebsiteData } from "@/types/website";

export type WebsiteSocialKey = "zalo" | "facebook" | "youtube" | "tiktok";

export interface WebsiteSocialChannel {
  key: WebsiteSocialKey;
  label: string;
  href: string;
  bgClass: string;
  hoverClass: string;
}

/** Chỉ trả về các kênh mạng xã hội mà trung tâm đã cấu hình URL hợp lệ. */
export function buildWebsiteSocialChannels(
  profile: Pick<
    PublicSchoolWebsiteData["profile"],
    "zalo_url" | "facebook_url" | "youtube_url" | "tiktok_url"
  >
): WebsiteSocialChannel[] {
  const candidates: Array<WebsiteSocialChannel | null> = [
    profile.zalo_url
      ? {
          key: "zalo",
          label: "Zalo",
          href: profile.zalo_url,
          bgClass: "bg-[#0068FF]",
          hoverClass: "hover:bg-[#0055D4]",
        }
      : null,
    profile.facebook_url
      ? {
          key: "facebook",
          label: "Facebook",
          href: profile.facebook_url,
          bgClass: "bg-[#1877F2]",
          hoverClass: "hover:bg-[#1464CC]",
        }
      : null,
    profile.youtube_url
      ? {
          key: "youtube",
          label: "YouTube",
          href: profile.youtube_url,
          bgClass: "bg-[#FF0000]",
          hoverClass: "hover:bg-[#D90000]",
        }
      : null,
    profile.tiktok_url
      ? {
          key: "tiktok",
          label: "TikTok",
          href: profile.tiktok_url,
          bgClass: "bg-[#0F172A]",
          hoverClass: "hover:bg-[#1E293B]",
        }
      : null,
  ];
  return candidates.filter((item): item is WebsiteSocialChannel => item !== null);
}

/** Icon logo thương hiệu SVG nội tuyến (100% offline, sắc nét trên mọi màn hình Retina). */
export const SocialBrandGlyph: React.FC<{ channel: WebsiteSocialKey; className?: string }> = ({
  channel,
  className = "w-5 h-5",
}) => {
  switch (channel) {
    case "zalo":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <path d="M12 2C6.48 2 2 6.03 2 11c0 2.75 1.38 5.21 3.55 6.86-.11 1.18-.57 2.47-1.26 3.52-.12.18.04.42.25.38 1.9-.37 3.74-1.08 4.94-1.91.81.19 1.66.29 2.52.29 5.52 0 10-4.03 10-9S17.52 2 12 2zm3.78 11.45H9.1a.62.62 0 0 1-.51-.97l4.26-5.23H9.32a.62.62 0 1 1 0-1.24h5.92c.52 0 .81.6.48 1l-4.23 5.2h4.29a.62.62 0 1 1 0 1.24z" />
        </svg>
      );
    case "facebook":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <path d="M14.12 21v-8.19h2.75l.41-3.2h-3.16V7.57c0-.93.26-1.56 1.59-1.56h1.69V3.15A22.7 22.7 0 0 0 14.93 3c-2.44 0-4.12 1.49-4.12 4.23v2.38H8.04v3.2h2.77V21h3.31z" />
        </svg>
      );
    case "youtube":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <path d="M21.58 7.19a2.5 2.5 0 0 0-1.76-1.77C18.25 5 12 5 12 5s-6.25 0-7.82.42a2.5 2.5 0 0 0-1.76 1.77C2 8.76 2 12 2 12s0 3.24.42 4.81a2.5 2.5 0 0 0 1.76 1.77C5.75 19 12 19 12 19s6.25 0 7.82-.42a2.5 2.5 0 0 0 1.76-1.77C22 15.24 22 12 22 12s0-3.24-.42-4.81zM10 15V9l5.2 3L10 15z" />
        </svg>
      );
    case "tiktok":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64c.298-.002.595.042.88.13V9.4a6.33 6.33 0 0 0-1-.08A6.34 6.34 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
        </svg>
      );
  }
};

export const WebsiteSocialLogoList: React.FC<{
  channels: WebsiteSocialChannel[];
  variant?: "dock" | "compact";
}> = ({ channels, variant = "compact" }) => {
  if (channels.length === 0) return null;

  if (variant === "dock") {
    return (
      <>
        {channels.map((item) => (
          <a
            key={item.key}
            href={item.href}
            target="_blank"
            rel="noreferrer"
            title={item.label}
            aria-label={item.label}
            className={`group relative w-11 h-11 rounded-full text-white shadow-lg flex items-center justify-center transition duration-150 hover:scale-105 ring-2 ring-white/25 ${item.bgClass} ${item.hoverClass}`}
          >
            <SocialBrandGlyph channel={item.key} className="w-5 h-5" />
            <span className="pointer-events-none opacity-0 group-hover:opacity-100 -translate-x-1 group-hover:translate-x-0 transition absolute right-full mr-2.5 px-2.5 py-1 rounded-sm bg-slate-900 text-white text-[11px] font-bold whitespace-nowrap shadow-md">
              {item.label}
            </span>
          </a>
        ))}
      </>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {channels.map((item) => (
        <a
          key={item.key}
          href={item.href}
          target="_blank"
          rel="noreferrer"
          title={item.label}
          aria-label={item.label}
          className={`w-9 h-9 rounded-full text-white shadow-xs flex items-center justify-center transition hover:scale-105 ring-1 ring-white/15 ${item.bgClass} ${item.hoverClass}`}
        >
          <SocialBrandGlyph channel={item.key} className="w-4 h-4" />
        </a>
      ))}
    </div>
  );
};
