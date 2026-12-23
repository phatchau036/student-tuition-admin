/**
 * WebsiteArtworks.tsx — Minh họa SVG học viện tinh gọn dùng làm nền nghệ thuật chuẩn thương mại
 * khi trung tâm chưa tải ảnh riêng (100% offline, sắc nét ở mọi độ phân giải).
 */
import React from "react";
import { WEBSITE_PRESET_IMAGES } from "./websiteTheme";

export const AcademyCrestLogo: React.FC<{
  name: string;
  sizeClass?: string;
  bgClass?: string;
}> = ({ name, sizeClass = "w-12 h-12", bgClass = "bg-[#C81014]" }) => {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const monogram =
    words.length >= 2
      ? `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase()
      : name.trim().slice(0, 2).toUpperCase() || "TT";

  return (
    <div
      className={`${sizeClass} ${bgClass} text-white rounded-sm shadow-sm flex flex-col items-center justify-center relative overflow-hidden shrink-0 select-none border border-white/15`}
    >
      <svg
        viewBox="0 0 64 64"
        className="absolute inset-0 w-full h-full opacity-20 pointer-events-none"
        aria-hidden="true"
      >
        <circle cx="32" cy="32" r="26" fill="none" stroke="currentColor" strokeWidth="1.2" />
        <path d="M16 42 C24 22, 40 22, 48 42" fill="none" stroke="currentColor" strokeWidth="1.2" />
      </svg>
      <span className="font-extrabold text-base sm:text-lg leading-none tracking-tight relative z-10">
        {monogram}
      </span>
      <span className="text-[7px] uppercase tracking-[0.22em] opacity-85 mt-0.5 relative z-10 font-semibold">
        ACADEMY
      </span>
    </div>
  );
};

/** Họa tiết khuông nhạc chìm trên các panel biên tập Về Chúng Tôi */
export const SheetMusicWatermark: React.FC<{ className?: string }> = ({
  className = "opacity-15",
}) => (
  <svg
    viewBox="0 0 800 360"
    preserveAspectRatio="xMidYMid slice"
    className={`absolute inset-0 w-full h-full pointer-events-none select-none ${className}`}
    aria-hidden="true"
  >
    <g stroke="currentColor" fill="none" strokeWidth="1.2">
      {[55, 72, 89, 106, 123, 215, 232, 249, 266, 283].map((y) => (
        <path key={y} d={`M -20 ${y} Q 220 ${y - 26}, 420 ${y + 8} T 840 ${y - 14}`} />
      ))}
    </g>
    <g fill="currentColor" opacity="0.5">
      <circle cx="145" cy="96" r="7" />
      <rect x="150" y="54" width="2.5" height="42" />
      <circle cx="295" cy="79" r="7" />
      <rect x="300" y="38" width="2.5" height="41" />
      <circle cx="620" cy="242" r="7" />
      <rect x="625" y="200" width="2.5" height="42" />
      <circle cx="670" cy="230" r="7" />
      <rect x="675" y="188" width="2.5" height="42" />
      <path d="M626 200 L677 188 L677 195 L626 207 Z" />
    </g>
  </svg>
);

const CARD_PRESET_CYCLE = [
  WEBSITE_PRESET_IMAGES.aboutStudio,
  WEBSITE_PRESET_IMAGES.aboutMission,
  WEBSITE_PRESET_IMAGES.hero,
  WEBSITE_PRESET_IMAGES.subpageBanner,
] as const;

function pickPresetPhotoForTitle(title: string): string {
  const norm = title.toLowerCase();
  if (norm.includes("piano")) return WEBSITE_PRESET_IMAGES.hero;
  if (norm.includes("organ") || norm.includes("keyboard") || norm.includes("phím")) {
    return WEBSITE_PRESET_IMAGES.aboutMission;
  }
  if (norm.includes("guitar") || norm.includes("ukulele") || norm.includes("violin")) {
    return WEBSITE_PRESET_IMAGES.aboutStudio;
  }
  let hash = 0;
  for (let i = 0; i < norm.length; i++) hash = (hash * 31 + norm.charCodeAt(i)) % 997;
  return CARD_PRESET_CYCLE[hash % CARD_PRESET_CYCLE.length];
}

/** Nền nhiếp ảnh học viện phủ màu thương hiệu cho thẻ Chương trình / Bài viết khi chưa upload ảnh */
export const EditorialCardBackdrop: React.FC<{
  title: string;
  accentGradient: string;
  subtitle?: string;
}> = ({ title, accentGradient, subtitle }) => (
  <div
    className={`w-full h-full bg-gradient-to-br ${accentGradient} relative overflow-hidden flex flex-col justify-end p-5 text-white`}
  >
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img
      src={pickPresetPhotoForTitle(title)}
      alt=""
      aria-hidden="true"
      className="absolute inset-0 w-full h-full object-cover opacity-35 mix-blend-luminosity"
    />
    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-transparent" />
    <div className="relative z-10 space-y-1">
      {subtitle && (
        <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-300/95">
          {subtitle}
        </div>
      )}
      <div className="text-lg sm:text-xl font-extrabold leading-snug line-clamp-2 tracking-tight drop-shadow-xs">
        {title}
      </div>
    </div>
  </div>
);
