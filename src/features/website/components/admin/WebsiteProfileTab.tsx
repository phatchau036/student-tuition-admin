"use client";

import React, { useState } from "react";
import { Globe, Plus, Save, Trash2 } from "lucide-react";
import type { SchoolSiteProfile, WebsiteHeroSlide, WebsiteThemeColor } from "@/types/website";
import { WEBSITE_THEMES } from "../websiteTheme";
import { ImageUploadField } from "./ImageUploadField";

interface WebsiteProfileTabProps {
  schoolId: string;
  websiteEnabled: boolean;
  initialProfile: SchoolSiteProfile;
  saving: boolean;
  onSave: (payload: Partial<SchoolSiteProfile> & { website_enabled: boolean }) => Promise<void>;
}

export const WebsiteProfileTab: React.FC<WebsiteProfileTabProps> = ({
  schoolId,
  websiteEnabled: initialEnabled,
  initialProfile,
  saving,
  onSave,
}) => {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [profile, setProfile] = useState<SchoolSiteProfile>(initialProfile);

  const patch = (p: Partial<SchoolSiteProfile>) => setProfile((prev) => ({ ...prev, ...p }));

  const updateSlide = (idx: number, field: keyof WebsiteHeroSlide, val: string) => {
    const next = [...profile.hero_slides];
    next[idx] = { ...next[idx], [field]: val };
    patch({ hero_slides: next });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSave({
      website_enabled: enabled,
      theme_color: profile.theme_color,
      logo_url: profile.logo_url,
      hero_image_url: profile.hero_image_url,
      hero_slides: profile.hero_slides,
      tagline: profile.tagline,
      announcement_text: profile.announcement_text,
      disciplines_bar: profile.disciplines_bar,
      hero_title: profile.hero_title,
      hero_subtitle: profile.hero_subtitle,
      promo_banner_text: profile.promo_banner_text,
      consult_banner_title: profile.consult_banner_title,
      consult_banner_note: profile.consult_banner_note,
      working_hours: profile.working_hours,
      contact_email: profile.contact_email,
      zalo_url: profile.zalo_url,
      facebook_url: profile.facebook_url,
      youtube_url: profile.youtube_url,
      tiktok_url: profile.tiktok_url,
      map_embed_url: profile.map_embed_url,
      show_programs: profile.show_programs,
      show_teachers: profile.show_teachers,
      show_events: profile.show_events,
      show_gallery: profile.show_gallery,
      show_testimonials: profile.show_testimonials,
      show_trial_form: profile.show_trial_form,
    });
  };

  const themeList = Object.values(WEBSITE_THEMES);

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Trạng thái Bật/Tắt Website */}
      <div className="p-4 rounded-2xl border border-indigo-200/80 dark:border-indigo-900/60 bg-indigo-50/60 dark:bg-indigo-950/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
            <Globe className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-black text-slate-900 dark:text-white">
              Kích hoạt Website Thương Mại Công Khai
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              Khi bật, khách vào tên miền riêng của trung tâm sẽ thấy đầy đủ Website đa trang (Trang
              chủ, Về chúng tôi, Chương trình, Giảng viên, Tin tức, Liên hệ) kèm nút truy cập Cổng
              Phụ Huynh &amp; Giáo Viên.
            </p>
          </div>
        </div>
        <label className="inline-flex items-center gap-2.5 cursor-pointer shrink-0 select-none">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            className="sr-only peer"
          />
          <div className="w-11 h-6 bg-slate-300 dark:bg-slate-700 rounded-full peer peer-checked:bg-emerald-600 relative after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-5" />
          <span className="text-xs font-black text-slate-800 dark:text-slate-100">
            {enabled ? "Đang BẬT" : "Đang TẮT"}
          </span>
        </label>
      </div>

      {/* 1. Thương hiệu & Tông màu */}
      <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
        <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
          1. Bảng màu thương hiệu, Logo &amp; Thanh thông báo đầu trang
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {themeList.map((t) => {
            const selected = profile.theme_color === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => patch({ theme_color: t.id as WebsiteThemeColor })}
                className={`p-3 rounded-xl text-left border transition cursor-pointer flex items-start gap-2.5 ${
                  selected
                    ? "border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/40 ring-1 ring-indigo-600"
                    : "border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40 hover:border-slate-300 dark:hover:border-slate-600"
                }`}
              >
                <span className={`w-4 h-4 rounded-full mt-0.5 shrink-0 ${t.swatch}`} />
                <div className="min-w-0">
                  <div className="text-xs font-black text-slate-900 dark:text-white leading-tight">
                    {t.label}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                    {t.description}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <ImageUploadField
            label="Logo trung tâm"
            value={profile.logo_url}
            schoolId={schoolId}
            maxWidth={512}
            aspectHint="Hình vuông (VD: 400×400)"
            onChange={(url) => patch({ logo_url: url })}
          />
          <ImageUploadField
            label="Ảnh bìa đầu trang chính (Hero Banner)"
            value={profile.hero_image_url}
            schoolId={schoolId}
            maxWidth={1600}
            aspectHint="Ngang toàn màn hình (VD: 1600×700)"
            onChange={(url) => patch({ hero_image_url: url })}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Lời chào thanh vàng trên cùng
            </label>
            <input
              type="text"
              value={profile.announcement_text}
              onChange={(e) => patch({ announcement_text: e.target.value })}
              placeholder="VD: Trung Tâm Âm Nhạc Hồng Ân xin chào Quý phụ huynh!"
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Dải bộ môn trên cùng (để trống sẽ tự lấy theo môn học của trường)
            </label>
            <input
              type="text"
              value={profile.disciplines_bar}
              onChange={(e) => patch({ disciplines_bar: e.target.value })}
              placeholder="VD: PIANO · VIOLIN · GUITAR · THANH NHẠC · ABRSM"
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Khẩu hiệu ngắn (Tagline dưới Logo)
            </label>
            <input
              type="text"
              value={profile.tagline}
              onChange={(e) => patch({ tagline: e.target.value })}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Tiêu đề lớn đầu trang (Hero Title)
            </label>
            <input
              type="text"
              value={profile.hero_title}
              onChange={(e) => patch({ hero_title: e.target.value })}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
            Mô tả ngắn dưới tiêu đề đầu trang
          </label>
          <textarea
            rows={2}
            value={profile.hero_subtitle}
            onChange={(e) => patch({ hero_subtitle: e.target.value })}
            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          />
        </div>

        {/* Slider nhiều ảnh Hero (tùy chọn) */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
              Slider ảnh bìa chuyển động ({profile.hero_slides.length} slide — tùy chọn)
            </span>
            <button
              type="button"
              disabled={profile.hero_slides.length >= 6}
              onClick={() =>
                patch({
                  hero_slides: [
                    ...profile.hero_slides,
                    {
                      image_url: "",
                      title: "",
                      subtitle: "",
                      cta_label: "Hỗ trợ & Tư vấn",
                      cta_href: "#dang-ky-hoc-thu",
                    },
                  ].slice(0, 6),
                })
              }
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 cursor-pointer disabled:opacity-40"
            >
              <Plus className="w-3 h-3" /> Thêm slide ({profile.hero_slides.length}/6)
            </button>
          </div>
          {profile.hero_slides.map((sl, idx) => (
            <div
              key={idx}
              className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2"
            >
              <div className="flex justify-between items-center">
                <span className="text-[11px] font-bold text-slate-500">Slide #{idx + 1}</span>
                <button
                  type="button"
                  onClick={() =>
                    patch({ hero_slides: profile.hero_slides.filter((_, i) => i !== idx) })
                  }
                  className="text-rose-500 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" /> Xóa
                </button>
              </div>
              <ImageUploadField
                label="Ảnh slide"
                value={sl.image_url}
                schoolId={schoolId}
                maxWidth={1600}
                onChange={(url) => updateSlide(idx, "image_url", url)}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={sl.title}
                  onChange={(e) => updateSlide(idx, "title", e.target.value)}
                  placeholder="Tiêu đề trên slide"
                  className="px-2.5 py-1.5 text-xs font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
                <input
                  type="text"
                  value={sl.subtitle}
                  onChange={(e) => updateSlide(idx, "subtitle", e.target.value)}
                  placeholder="Mô tả ngắn trên slide"
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
                <input
                  type="text"
                  value={sl.cta_label || ""}
                  onChange={(e) => updateSlide(idx, "cta_label", e.target.value)}
                  placeholder="Nhãn nút (VD: Hỗ trợ & Tư vấn)"
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
                <input
                  type="text"
                  value={sl.cta_href || ""}
                  onChange={(e) => updateSlide(idx, "cta_href", e.target.value)}
                  placeholder="Link nút (VD: #dang-ky-hoc-thu hoặc /chuong-trinh)"
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 2. Dải ưu đãi & Thanh tư vấn cuối trang */}
      <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3.5">
        <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
          2. Banner Ưu đãi &amp; Khung tư vấn nhanh cuối trang
        </h3>
        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
            Dải thông báo ưu đãi nổi bật (Promo Strip)
          </label>
          <input
            type="text"
            value={profile.promo_banner_text}
            onChange={(e) => patch({ promo_banner_text: e.target.value })}
            placeholder="VD: Hỗ trợ học thử 1-1 miễn phí & ưu đãi học phí khi đăng ký theo khóa!"
            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Tiêu đề khung tư vấn màu vàng cuối trang
            </label>
            <input
              type="text"
              value={profile.consult_banner_title}
              onChange={(e) => patch({ consult_banner_title: e.target.value })}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Ghi chú phía trên khung tư vấn
            </label>
            <input
              type="text"
              value={profile.consult_banner_note}
              onChange={(e) => patch({ consult_banner_note: e.target.value })}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
        </div>
      </div>

      {/* 3. Liên hệ, MXH & Công tắc các mục */}
      <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
        <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
          3. Liên hệ, Mạng xã hội, Bản đồ &amp; Hiển thị các mục
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Giờ mở cửa
            </label>
            <input
              type="text"
              value={profile.working_hours}
              onChange={(e) => patch({ working_hours: e.target.value })}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Email liên hệ
            </label>
            <input
              type="email"
              value={profile.contact_email}
              onChange={(e) => patch({ contact_email: e.target.value })}
              placeholder="contact@trungtam.vn"
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Link Zalo OA / Tư vấn (hiện ở nút nổi bên phải &amp; Mobile)
            </label>
            <input
              type="url"
              value={profile.zalo_url}
              onChange={(e) => patch({ zalo_url: e.target.value })}
              placeholder="https://zalo.me/..."
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Link Fanpage Facebook
            </label>
            <input
              type="url"
              value={profile.facebook_url}
              onChange={(e) => patch({ facebook_url: e.target.value })}
              placeholder="https://facebook.com/..."
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Link kênh YouTube
            </label>
            <input
              type="url"
              value={profile.youtube_url}
              onChange={(e) => patch({ youtube_url: e.target.value })}
              placeholder="https://youtube.com/..."
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Link TikTok
            </label>
            <input
              type="url"
              value={profile.tiktok_url}
              onChange={(e) => patch({ tiktok_url: e.target.value })}
              placeholder="https://tiktok.com/@..."
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
            Link nhúng Google Maps dự phòng cho Trụ sở chính (dán URL embed hoặc thẻ &lt;iframe&gt;)
          </label>
          <input
            type="text"
            value={profile.map_embed_url}
            onChange={(e) => patch({ map_embed_url: e.target.value })}
            placeholder="https://www.google.com/maps/embed?pb=..."
            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          />
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Để gắn bản đồ riêng cho từng chi nhánh, vào{" "}
            <strong>Cài đặt cơ sở ➔ Sửa từng chi nhánh</strong> (nếu để trống, Website tự động định
            vị Google Maps theo địa chỉ của từng chi nhánh).
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-2">
          {[
            { key: "show_programs", label: "Chương trình học" },
            { key: "show_teachers", label: "Đội ngũ giáo viên" },
            { key: "show_events", label: "Tin tức & Sự kiện" },
            { key: "show_gallery", label: "Thư viện hình ảnh" },
            { key: "show_testimonials", label: "Cảm nhận phụ huynh" },
            { key: "show_trial_form", label: "Form đăng ký học thử" },
          ].map((item) => {
            const k = item.key as keyof SchoolSiteProfile;
            return (
              <label
                key={item.key}
                className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 text-xs font-semibold cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={Boolean(profile[k])}
                  onChange={(e) => patch({ [k]: e.target.checked })}
                  className="rounded text-indigo-600 focus:ring-indigo-500"
                />
                <span>{item.label}</span>
              </label>
            );
          })}
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider shadow-md inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? "Đang lưu..." : "Lưu Giao diện & Liên hệ"}</span>
        </button>
      </div>
    </form>
  );
};
