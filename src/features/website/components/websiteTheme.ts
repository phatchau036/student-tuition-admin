/**
 * websiteTheme.ts — Bảng màu thương hiệu, nhãn sự kiện & helper hiển thị thuần client cho Website Trung Tâm.
 */
import type { WebsiteLeadStatus, WebsitePostCategory, WebsiteThemeColor } from "@/types/website";

export interface WebsiteThemeMeta {
  id: WebsiteThemeColor;
  label: string;
  swatch: string;
  primaryBtn: string;
  softBg: string;
  softText: string;
  softBorder: string;
  heroGradient: string;
  ring: string;
}

export const WEBSITE_THEMES: Record<WebsiteThemeColor, WebsiteThemeMeta> = {
  indigo: {
    id: "indigo",
    label: "Chàm học thuật",
    swatch: "bg-indigo-600",
    primaryBtn: "bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-600/25",
    softBg: "bg-indigo-50 dark:bg-indigo-950/50",
    softText: "text-indigo-700 dark:text-indigo-300",
    softBorder: "border-indigo-200 dark:border-indigo-800/80",
    heroGradient: "from-indigo-600 via-indigo-700 to-violet-700",
    ring: "focus:ring-indigo-500",
  },
  emerald: {
    id: "emerald",
    label: "Xanh ngọc năng động",
    swatch: "bg-emerald-600",
    primaryBtn: "bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/25",
    softBg: "bg-emerald-50 dark:bg-emerald-950/50",
    softText: "text-emerald-700 dark:text-emerald-300",
    softBorder: "border-emerald-200 dark:border-emerald-800/80",
    heroGradient: "from-emerald-600 via-teal-600 to-cyan-700",
    ring: "focus:ring-emerald-500",
  },
  rose: {
    id: "rose",
    label: "Đỏ nghệ thuật",
    swatch: "bg-rose-600",
    primaryBtn: "bg-rose-600 hover:bg-rose-700 text-white shadow-rose-600/25",
    softBg: "bg-rose-50 dark:bg-rose-950/50",
    softText: "text-rose-700 dark:text-rose-300",
    softBorder: "border-rose-200 dark:border-rose-800/80",
    heroGradient: "from-rose-600 via-pink-600 to-fuchsia-700",
    ring: "focus:ring-rose-500",
  },
  amber: {
    id: "amber",
    label: "Hổ phách ấm áp",
    swatch: "bg-amber-600",
    primaryBtn: "bg-amber-600 hover:bg-amber-700 text-white shadow-amber-600/25",
    softBg: "bg-amber-50 dark:bg-amber-950/50",
    softText: "text-amber-800 dark:text-amber-300",
    softBorder: "border-amber-200 dark:border-amber-800/80",
    heroGradient: "from-amber-500 via-orange-600 to-rose-600",
    ring: "focus:ring-amber-500",
  },
  sky: {
    id: "sky",
    label: "Xanh dương hiện đại",
    swatch: "bg-sky-600",
    primaryBtn: "bg-sky-600 hover:bg-sky-700 text-white shadow-sky-600/25",
    softBg: "bg-sky-50 dark:bg-sky-950/50",
    softText: "text-sky-700 dark:text-sky-300",
    softBorder: "border-sky-200 dark:border-sky-800/80",
    heroGradient: "from-sky-600 via-blue-600 to-indigo-700",
    ring: "focus:ring-sky-500",
  },
  violet: {
    id: "violet",
    label: "Tím sáng tạo",
    swatch: "bg-violet-600",
    primaryBtn: "bg-violet-600 hover:bg-violet-700 text-white shadow-violet-600/25",
    softBg: "bg-violet-50 dark:bg-violet-950/50",
    softText: "text-violet-700 dark:text-violet-300",
    softBorder: "border-violet-200 dark:border-violet-800/80",
    heroGradient: "from-violet-600 via-purple-600 to-indigo-700",
    ring: "focus:ring-violet-500",
  },
};

export const POST_CATEGORY_LABELS: Record<
  WebsitePostCategory,
  { label: string; badgeClass: string }
> = {
  event: {
    label: "Sự kiện",
    badgeClass:
      "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800",
  },
  enrollment: {
    label: "Tuyển sinh & Khai giảng",
    badgeClass:
      "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800",
  },
  recital: {
    label: "Biểu diễn & Cuộc thi",
    badgeClass:
      "bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300 border-rose-200 dark:border-rose-800",
  },
  news: {
    label: "Tin tức",
    badgeClass:
      "bg-sky-100 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300 border-sky-200 dark:border-sky-800",
  },
  notice: {
    label: "Thông báo",
    badgeClass:
      "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border-amber-200 dark:border-amber-800",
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
  return WEBSITE_THEMES[color || "indigo"] || WEBSITE_THEMES.indigo;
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
