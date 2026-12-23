/**
 * WebsiteArtworks.tsx — Minh họa SVG học viện tinh gọn dùng làm nền nghệ thuật chuẩn thương mại
 * khi trung tâm chưa tải ảnh riêng (100% offline, sắc nét ở mọi độ phân giải).
 */
import React from "react";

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
      <span className="font-serif font-bold text-lg leading-none tracking-tight relative z-10">
        {monogram}
      </span>
      <span className="text-[7px] uppercase tracking-[0.22em] opacity-85 mt-0.5 relative z-10 font-semibold">
        ACADEMY
      </span>
    </div>
  );
};

/** Họa tiết khuông nhạc + phím đàn nghệ thuật phủ mờ trên Hero Banner khi chưa upload ảnh bìa */
export const ConservatoryHeroArtwork: React.FC = () => (
  <svg
    viewBox="0 0 1440 540"
    preserveAspectRatio="xMidYMid slice"
    className="absolute inset-0 w-full h-full pointer-events-none select-none"
    aria-hidden="true"
  >
    <defs>
      <radialGradient id="heroWarmGlow" cx="76%" cy="38%" r="52%">
        <stop offset="0%" stopColor="#F5C451" stopOpacity="0.24" />
        <stop offset="55%" stopColor="#15966B" stopOpacity="0.1" />
        <stop offset="100%" stopColor="#0F172A" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="pianoFade" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.16" />
        <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.03" />
      </linearGradient>
    </defs>

    <rect width="1440" height="540" fill="url(#heroWarmGlow)" />

    {/* Sweeping acoustic staff waves */}
    <g stroke="#FFFFFF" strokeOpacity="0.11" fill="none" strokeWidth="1.2">
      {[0, 14, 28, 42, 56].map((dy) => (
        <path
          key={dy}
          d={`M -40 ${310 + dy} C 320 ${190 + dy}, 720 ${440 + dy}, 1480 ${220 + dy}`}
        />
      ))}
    </g>

    {/* Stylized grand piano keys silhouette on the right */}
    <g transform="translate(860, 70) rotate(-14)">
      <rect
        x="0"
        y="0"
        width="540"
        height="340"
        rx="14"
        fill="url(#pianoFade)"
        stroke="#FFFFFF"
        strokeOpacity="0.14"
      />
      {Array.from({ length: 12 }).map((_, i) => (
        <rect
          key={`w-${i}`}
          x={24 + i * 41}
          y="24"
          width="36"
          height="290"
          rx="4"
          fill="#FFFFFF"
          fillOpacity="0.12"
        />
      ))}
      {[0, 1, 3, 4, 5, 7, 8, 10].map((i) => (
        <rect
          key={`b-${i}`}
          x={48 + i * 41}
          y="24"
          width="24"
          height="176"
          rx="3"
          fill="#0B1220"
          fillOpacity="0.65"
          stroke="#F5C451"
          strokeOpacity="0.22"
        />
      ))}
    </g>

    {/* Subtle golden rings & treble accent */}
    <circle cx="1220" cy="110" r="140" fill="none" stroke="#F5C451" strokeOpacity="0.12" />
    <circle cx="1220" cy="110" r="92" fill="none" stroke="#FFFFFF" strokeOpacity="0.08" />
  </svg>
);

/** Họa tiết tinh tế cho Subpage Breadcrumb Hero Banner (gợi cảm hứng phím đàn & đường cong violin) */
export const SubpageHeaderArtwork: React.FC = () => (
  <svg
    viewBox="0 0 1200 220"
    preserveAspectRatio="xMaxYMid slice"
    className="absolute inset-0 w-full h-full pointer-events-none select-none"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="subHeroWarm" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#1E2329" stopOpacity="1" />
        <stop offset="52%" stopColor="#262C34" stopOpacity="0.82" />
        <stop offset="100%" stopColor="#5C3B22" stopOpacity="0.35" />
      </linearGradient>
    </defs>
    <rect width="1200" height="220" fill="url(#subHeroWarm)" />

    {/* Curved acoustic instrument silhouette + staff lines on the right */}
    <g transform="translate(650, -35) rotate(12)" opacity="0.22">
      {Array.from({ length: 11 }).map((_, idx) => (
        <rect
          key={idx}
          x={idx * 42}
          y="30"
          width="36"
          height="230"
          rx="3"
          fill="#FFFFFF"
          fillOpacity="0.22"
        />
      ))}
      {[0, 1, 3, 4, 5, 7, 8].map((idx) => (
        <rect
          key={`bk-${idx}`}
          x={25 + idx * 42}
          y="30"
          width="22"
          height="135"
          rx="2"
          fill="#0F172A"
          fillOpacity="0.85"
        />
      ))}
    </g>

    <g stroke="#F5C451" strokeOpacity="0.22" fill="none" strokeWidth="1.5">
      <path d="M520 190 C 700 40, 920 200, 1220 55" />
      <path d="M540 205 C 720 60, 940 215, 1220 75" />
      <ellipse cx="860" cy="115" rx="150" ry="62" transform="rotate(-15 860 115)" />
    </g>
  </svg>
);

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

/** Nền minh họa nghệ thuật cho thẻ Chương trình / Bài viết khi chưa upload ảnh */
export const EditorialCardBackdrop: React.FC<{
  title: string;
  accentGradient: string;
  subtitle?: string;
}> = ({ title, accentGradient, subtitle }) => (
  <div
    className={`w-full h-full bg-gradient-to-br ${accentGradient} relative overflow-hidden flex flex-col justify-end p-5 text-white`}
  >
    <SheetMusicWatermark className="text-white opacity-15" />
    <div className="relative z-10 space-y-1">
      {subtitle && (
        <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/80">
          {subtitle}
        </div>
      )}
      <div className="font-serif text-xl font-bold leading-snug line-clamp-2 drop-shadow-xs">
        {title}
      </div>
    </div>
  </div>
);
