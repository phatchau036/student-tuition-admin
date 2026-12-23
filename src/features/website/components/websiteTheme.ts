/**
 * websiteTheme.ts — Hệ thống Design Tokens thương mại chuẩn WCAG AA cho Website Trung Tâm (6 bảng màu học viện).
 */
import type {
  WebsiteLeadStatus,
  WebsitePostCategory,
  WebsiteThemeColor,
  WebsiteValueBadgeColor,
} from "@/types/website";

export interface WebsiteThemeMeta {
  id: WebsiteThemeColor;
  label: string;
  description: string;
  swatch: string;
  crestBg: string;
  announcementBg: string;
  announcementText: string;
  navBg: string;
  navHoverBg: string;
  navActiveBg: string;
  primaryBtn: string;
  ctaBtn: string;
  ctaOutline: string;
  accentBg: string;
  accentText: string;
  accentBorder: string;
  headingAccentText: string;
  darkSurfaceAccent: string;
  darkSurfaceHover: string;
  softBg: string;
  softText: string;
  softBorder: string;
  heroGradient: string;
  portraitOffsetBg: string;
  promoBannerBg: string;
  consultBannerBg: string;
  consultBannerText: string;
  consultHotlineClass: string;
  aboutCoverBg: string;
  aboutMissionBg: string;
  aboutVisionBg: string;
  aboutValuesGradient: string;
  ring: string;
}

export const WEBSITE_THEMES: Record<WebsiteThemeColor, WebsiteThemeMeta> = {
  emerald: {
    id: "emerald",
    label: "Học viện Cổ điển (Ngọc lục bảo & Đỏ son)",
    description: "Chuẩn trường âm nhạc — nghệ thuật thương mại: Xanh ngọc, Đỏ son & Vàng ấm",
    swatch: "bg-[#0F7C58]",
    crestBg: "bg-[#B81014]",
    announcementBg: "bg-[#F4B91A]",
    announcementText: "text-slate-950",
    navBg: "bg-[#0F7C58]",
    navHoverBg: "hover:bg-[#0B6346]",
    navActiveBg: "bg-[#09533A]",
    primaryBtn: "bg-[#0F7C58] hover:bg-[#0B6346] text-white shadow-[#0F7C58]/25",
    ctaBtn: "bg-[#B81014] hover:bg-[#960D10] text-white shadow-[#B81014]/25",
    ctaOutline:
      "border-[#B81014] text-[#B81014] hover:bg-[#B81014] hover:text-white dark:border-rose-400 dark:text-rose-300 dark:hover:bg-rose-600 dark:hover:text-white",
    accentBg: "bg-[#0F7C58]",
    accentText: "text-[#0D6E4E] dark:text-emerald-400",
    accentBorder: "border-[#0F7C58]",
    headingAccentText: "text-[#B81014] dark:text-rose-400",
    darkSurfaceAccent: "text-emerald-400",
    darkSurfaceHover: "hover:text-emerald-300",
    softBg: "bg-emerald-50 dark:bg-emerald-950/50",
    softText: "text-[#0D6E4E] dark:text-emerald-300",
    softBorder: "border-emerald-200 dark:border-emerald-800/80",
    heroGradient: "from-[#0A3E2D] via-[#0F6146] to-[#1A2430]",
    portraitOffsetBg: "bg-[#1B315E]",
    promoBannerBg: "bg-[#0F7C58]",
    consultBannerBg: "bg-[#F0A512]",
    consultBannerText: "text-slate-950",
    consultHotlineClass: "bg-white/95 text-[#A80D11] px-3 py-0.5 rounded-sm inline-block",
    aboutCoverBg: "from-[#6B111A]/90 via-[#57121C]/85 to-[#2D0A10]/95",
    aboutMissionBg: "bg-[#0B7443]/95",
    aboutVisionBg: "bg-[#B62E22]/95",
    aboutValuesGradient: "from-[#0C7847] via-[#0B6B46] to-[#085438]",
    ring: "focus:ring-emerald-500",
  },
  indigo: {
    id: "indigo",
    label: "Học thuật Hoàng gia (Chàm & Vàng kim)",
    description: "Trang trọng cho trung tâm ngoại ngữ, luyện thi & STEM",
    swatch: "bg-indigo-700",
    crestBg: "bg-indigo-800",
    announcementBg: "bg-amber-400",
    announcementText: "text-slate-950",
    navBg: "bg-indigo-800",
    navHoverBg: "hover:bg-indigo-900",
    navActiveBg: "bg-indigo-950",
    primaryBtn: "bg-indigo-700 hover:bg-indigo-800 text-white shadow-indigo-700/25",
    ctaBtn: "bg-rose-700 hover:bg-rose-800 text-white shadow-rose-700/25",
    ctaOutline:
      "border-indigo-700 text-indigo-700 hover:bg-indigo-700 hover:text-white dark:border-indigo-400 dark:text-indigo-300 dark:hover:bg-indigo-600 dark:hover:text-white",
    accentBg: "bg-indigo-700",
    accentText: "text-indigo-700 dark:text-indigo-300",
    accentBorder: "border-indigo-700",
    headingAccentText: "text-indigo-800 dark:text-indigo-300",
    darkSurfaceAccent: "text-indigo-300",
    darkSurfaceHover: "hover:text-indigo-200",
    softBg: "bg-indigo-50 dark:bg-indigo-950/50",
    softText: "text-indigo-700 dark:text-indigo-300",
    softBorder: "border-indigo-200 dark:border-indigo-800/80",
    heroGradient: "from-indigo-950 via-indigo-800 to-slate-900",
    portraitOffsetBg: "bg-indigo-900",
    promoBannerBg: "bg-indigo-800",
    consultBannerBg: "bg-amber-400",
    consultBannerText: "text-slate-950",
    consultHotlineClass: "bg-white/95 text-indigo-900 px-3 py-0.5 rounded-sm inline-block",
    aboutCoverBg: "from-indigo-950/92 via-indigo-900/88 to-slate-950/95",
    aboutMissionBg: "bg-indigo-800/95",
    aboutVisionBg: "bg-rose-800/95",
    aboutValuesGradient: "from-indigo-800 via-indigo-900 to-slate-900",
    ring: "focus:ring-indigo-500",
  },
  rose: {
    id: "rose",
    label: "Đỏ Đô Nghệ Thuật (Crimson & Vàng Champagne)",
    description: "Ấn tượng cho học viện thanh nhạc, múa & nghệ thuật biểu diễn",
    swatch: "bg-[#A81228]",
    crestBg: "bg-[#A81228]",
    announcementBg: "bg-[#F3C969]",
    announcementText: "text-slate-950",
    navBg: "bg-[#A81228]",
    navHoverBg: "hover:bg-[#8B0E20]",
    navActiveBg: "bg-[#730B1A]",
    primaryBtn: "bg-[#A81228] hover:bg-[#8B0E20] text-white shadow-rose-700/25",
    ctaBtn: "bg-[#1B315E] hover:bg-[#132447] text-white shadow-slate-900/25",
    ctaOutline:
      "border-[#A81228] text-[#A81228] hover:bg-[#A81228] hover:text-white dark:border-rose-400 dark:text-rose-300 dark:hover:bg-rose-600 dark:hover:text-white",
    accentBg: "bg-[#A81228]",
    accentText: "text-[#A81228] dark:text-rose-300",
    accentBorder: "border-[#A81228]",
    headingAccentText: "text-[#A81228] dark:text-rose-400",
    darkSurfaceAccent: "text-rose-300",
    darkSurfaceHover: "hover:text-rose-200",
    softBg: "bg-rose-50 dark:bg-rose-950/50",
    softText: "text-rose-700 dark:text-rose-300",
    softBorder: "border-rose-200 dark:border-rose-800/80",
    heroGradient: "from-[#4A0D18] via-[#881327] to-[#1E222B]",
    portraitOffsetBg: "bg-[#1B315E]",
    promoBannerBg: "bg-[#A81228]",
    consultBannerBg: "bg-[#F0B435]",
    consultBannerText: "text-slate-950",
    consultHotlineClass: "bg-white/95 text-[#8B0E20] px-3 py-0.5 rounded-sm inline-block",
    aboutCoverBg: "from-[#5E0A19]/92 via-[#7C1125]/88 to-[#22060B]/95",
    aboutMissionBg: "bg-[#1B315E]/95",
    aboutVisionBg: "bg-[#9E1429]/95",
    aboutValuesGradient: "from-[#8F1024] via-[#750D1E] to-[#4A0915]",
    ring: "focus:ring-rose-500",
  },
  amber: {
    id: "amber",
    label: "Hổ Phách Ấm Áp (Gỗ Đàn & Nâu Trầm)",
    description: "Gần gũi, tinh tế cho trung tâm kỹ năng & mỹ thuật thiếu nhi",
    swatch: "bg-amber-700",
    crestBg: "bg-amber-800",
    announcementBg: "bg-slate-900",
    announcementText: "text-amber-300",
    navBg: "bg-amber-800",
    navHoverBg: "hover:bg-amber-900",
    navActiveBg: "bg-amber-950",
    primaryBtn: "bg-amber-700 hover:bg-amber-800 text-white shadow-amber-700/25",
    ctaBtn: "bg-[#B81014] hover:bg-[#960D10] text-white shadow-rose-700/25",
    ctaOutline:
      "border-amber-700 text-amber-800 hover:bg-amber-700 hover:text-white dark:border-amber-400 dark:text-amber-300 dark:hover:bg-amber-600 dark:hover:text-white",
    accentBg: "bg-amber-700",
    accentText: "text-amber-800 dark:text-amber-300",
    accentBorder: "border-amber-700",
    headingAccentText: "text-amber-800 dark:text-amber-300",
    darkSurfaceAccent: "text-amber-300",
    darkSurfaceHover: "hover:text-amber-200",
    softBg: "bg-amber-50 dark:bg-amber-950/50",
    softText: "text-amber-800 dark:text-amber-300",
    softBorder: "border-amber-200 dark:border-amber-800/80",
    heroGradient: "from-amber-950 via-amber-800 to-stone-900",
    portraitOffsetBg: "bg-stone-800",
    promoBannerBg: "bg-amber-800",
    consultBannerBg: "bg-[#0F7C58]",
    consultBannerText: "text-white",
    consultHotlineClass: "bg-black/25 text-amber-200 px-3 py-0.5 rounded-sm inline-block",
    aboutCoverBg: "from-stone-900/92 via-amber-950/88 to-stone-950/95",
    aboutMissionBg: "bg-[#0B7443]/95",
    aboutVisionBg: "bg-amber-800/95",
    aboutValuesGradient: "from-amber-800 via-amber-900 to-stone-900",
    ring: "focus:ring-amber-500",
  },
  sky: {
    id: "sky",
    label: "Xanh Đại Dương (Hiện đại & Quốc tế)",
    description: "Sáng rõ cho học viện quốc tế, tin học & tiếng Anh",
    swatch: "bg-sky-700",
    crestBg: "bg-sky-800",
    announcementBg: "bg-amber-400",
    announcementText: "text-slate-950",
    navBg: "bg-sky-700",
    navHoverBg: "hover:bg-sky-800",
    navActiveBg: "bg-sky-900",
    primaryBtn: "bg-sky-700 hover:bg-sky-800 text-white shadow-sky-700/25",
    ctaBtn: "bg-orange-700 hover:bg-orange-800 text-white shadow-orange-700/25",
    ctaOutline:
      "border-sky-700 text-sky-700 hover:bg-sky-700 hover:text-white dark:border-sky-400 dark:text-sky-300 dark:hover:bg-sky-600 dark:hover:text-white",
    accentBg: "bg-sky-700",
    accentText: "text-sky-700 dark:text-sky-300",
    accentBorder: "border-sky-700",
    headingAccentText: "text-sky-800 dark:text-sky-300",
    darkSurfaceAccent: "text-sky-300",
    darkSurfaceHover: "hover:text-sky-200",
    softBg: "bg-sky-50 dark:bg-sky-950/50",
    softText: "text-sky-700 dark:text-sky-300",
    softBorder: "border-sky-200 dark:border-sky-800/80",
    heroGradient: "from-slate-900 via-sky-900 to-sky-700",
    portraitOffsetBg: "bg-sky-900",
    promoBannerBg: "bg-sky-700",
    consultBannerBg: "bg-amber-400",
    consultBannerText: "text-slate-950",
    consultHotlineClass: "bg-white/95 text-sky-900 px-3 py-0.5 rounded-sm inline-block",
    aboutCoverBg: "from-slate-950/92 via-sky-950/88 to-slate-900/95",
    aboutMissionBg: "bg-sky-800/95",
    aboutVisionBg: "bg-orange-700/95",
    aboutValuesGradient: "from-sky-800 via-sky-900 to-slate-900",
    ring: "focus:ring-sky-500",
  },
  violet: {
    id: "violet",
    label: "Tím Sáng Tạo (Hội họa & Tư duy)",
    description: "Trẻ trung cho lớp vẽ sáng tạo, tư duy & năng khiếu",
    swatch: "bg-violet-700",
    crestBg: "bg-violet-800",
    announcementBg: "bg-amber-400",
    announcementText: "text-slate-950",
    navBg: "bg-violet-700",
    navHoverBg: "hover:bg-violet-800",
    navActiveBg: "bg-violet-900",
    primaryBtn: "bg-violet-700 hover:bg-violet-800 text-white shadow-violet-700/25",
    ctaBtn: "bg-rose-700 hover:bg-rose-800 text-white shadow-rose-700/25",
    ctaOutline:
      "border-violet-700 text-violet-700 hover:bg-violet-700 hover:text-white dark:border-violet-400 dark:text-violet-300 dark:hover:bg-violet-600 dark:hover:text-white",
    accentBg: "bg-violet-700",
    accentText: "text-violet-700 dark:text-violet-300",
    accentBorder: "border-violet-700",
    headingAccentText: "text-violet-800 dark:text-violet-300",
    darkSurfaceAccent: "text-violet-300",
    darkSurfaceHover: "hover:text-violet-200",
    softBg: "bg-violet-50 dark:bg-violet-950/50",
    softText: "text-violet-700 dark:text-violet-300",
    softBorder: "border-violet-200 dark:border-violet-800/80",
    heroGradient: "from-slate-950 via-violet-900 to-indigo-900",
    portraitOffsetBg: "bg-violet-950",
    promoBannerBg: "bg-violet-700",
    consultBannerBg: "bg-amber-400",
    consultBannerText: "text-slate-950",
    consultHotlineClass: "bg-white/95 text-violet-900 px-3 py-0.5 rounded-sm inline-block",
    aboutCoverBg: "from-violet-950/92 via-purple-950/88 to-slate-950/95",
    aboutMissionBg: "bg-violet-800/95",
    aboutVisionBg: "bg-rose-700/95",
    aboutValuesGradient: "from-violet-800 via-purple-900 to-indigo-950",
    ring: "focus:ring-violet-500",
  },
};

export const CORE_VALUE_BADGE_STYLES: Record<WebsiteValueBadgeColor, string> = {
  crimson: "bg-[#B81014] text-white",
  amber: "bg-[#F4B91A] text-slate-950",
  sky: "bg-[#0369A1] text-white",
  charcoal: "bg-[#2C313A] text-white",
  emerald: "bg-[#0F7652] text-white",
  indigo: "bg-indigo-700 text-white",
};

export const POST_CATEGORY_LABELS: Record<
  WebsitePostCategory,
  { label: string; badgeClass: string }
> = {
  event: {
    label: "Sự kiện",
    badgeClass:
      "bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800",
  },
  enrollment: {
    label: "Tuyển sinh & Khai giảng",
    badgeClass:
      "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800",
  },
  recital: {
    label: "Biểu diễn & Cuộc thi",
    badgeClass:
      "bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300 border-rose-200 dark:border-rose-800",
  },
  news: {
    label: "Tin tức & Kiến thức",
    badgeClass:
      "bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300 border-sky-200 dark:border-sky-800",
  },
  notice: {
    label: "Thông báo",
    badgeClass:
      "bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-300 border-amber-200 dark:border-amber-800",
  },
};

export const LEAD_STATUS_META: Record<WebsiteLeadStatus, { label: string; badgeClass: string }> = {
  new: {
    label: "Mới đăng ký",
    badgeClass:
      "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800",
  },
  contacted: {
    label: "Đã liên hệ",
    badgeClass:
      "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800",
  },
  trial_scheduled: {
    label: "Đã hẹn học thử",
    badgeClass:
      "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
  },
  enrolled: {
    label: "Đã nhập học",
    badgeClass:
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
  },
  cancelled: {
    label: "Chưa phù hợp",
    badgeClass:
      "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700",
  },
};

export function getWebsiteTheme(color?: WebsiteThemeColor): WebsiteThemeMeta {
  return WEBSITE_THEMES[color || "emerald"] || WEBSITE_THEMES.emerald;
}

/** Chuyển link YouTube thông thường sang URL embed an toàn (chỉ youtube.com / youtu.be). */
export function extractYouTubeEmbedUrl(rawUrl?: string): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  const shortMatch = /^https?:\/\/(?:www\.)?youtu\.be\/([a-zA-Z0-9_-]{11})/.exec(trimmed);
  if (shortMatch) return `https://www.youtube.com/embed/${shortMatch[1]}`;
  const watchMatch =
    /^https?:\/\/(?:www\.|m\.)?youtube\.com\/(?:watch\?v=|embed\/|shorts\/)([a-zA-Z0-9_-]{11})/.exec(
      trimmed
    );
  if (watchMatch) return `https://www.youtube.com/embed/${watchMatch[1]}`;
  return null;
}

export function formatPostDateVi(raw?: string): string {
  if (!raw) return "";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw.trim());
  if (!match) return raw;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

/** Tách nhãn lịch nổi xác định (deterministic, tránh lệch SSR/CSR khi bài viết chưa gắn ngày). */
export function splitPostDateBadge(raw?: string): { monthLabel: string; dayLabel: string } {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(raw || "").trim());
  if (match) {
    return { monthLabel: `THÁNG ${match[2]}`, dayLabel: match[3] };
  }
  return { monthLabel: "TIN MỚI", dayLabel: "★" };
}
