"use client";

import React, { useState } from "react";
import { Globe, Plus, Save, Trash2 } from "lucide-react";
import type {
  SchoolSiteProfile,
  WebsiteGalleryItem,
  WebsiteStatItem,
  WebsiteTestimonialItem,
  WebsiteThemeColor,
} from "@/types/website";
import { WEBSITE_THEMES } from "../websiteTheme";
import { ImageUploadField } from "./ImageUploadField";

interface WebsiteProfileTabProps {
  schoolId: string;
  websiteEnabled: boolean;
  initialProfile: SchoolSiteProfile;
  saving: boolean;
  onSave: (payload: SchoolSiteProfile & { website_enabled: boolean }) => Promise<void>;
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

  const updateStat = (idx: number, field: keyof WebsiteStatItem, val: string) => {
    const next = [...profile.stats];
    next[idx] = { ...next[idx], [field]: val };
    patch({ stats: next });
  };

  const updateGallery = (idx: number, field: keyof WebsiteGalleryItem, val: string) => {
    const next = [...profile.gallery];
    next[idx] = { ...next[idx], [field]: val };
    patch({ gallery: next });
  };

  const updateTestimonial = (
    idx: number,
    field: keyof WebsiteTestimonialItem,
    val: string | number
  ) => {
    const next = [...profile.testimonials];
    next[idx] = { ...next[idx], [field]: val };
    patch({ testimonials: next });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSave({ ...profile, website_enabled: enabled });
  };

  const themeList = Object.values(WEBSITE_THEMES);

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Trạng thái Bật/Tắt Website */}
      <div className="p-4 rounded-2xl border border-indigo-200/80 dark:border-indigo-900/60 bg-indigo-50/60 dark:bg-indigo-950/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
            <Globe className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-black text-slate-900 dark:text-white">
              Kích hoạt Trang Giới Thiệu Trung Tâm
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              Khi bật, khách vào tên miền riêng của trung tâm (hoặc link giới thiệu) sẽ thấy trang
              web giới thiệu đầy đủ kèm nút tra cứu phụ huynh &amp; đăng ký học thử. Khi tắt, trang
              chủ mặc định mở thẳng Cổng Phụ Huynh.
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

      {/* Thương hiệu & Hero */}
      <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
        <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
          1. Thương hiệu, Màu sắc &amp; Banner đầu trang
        </h3>

        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
            Tông màu chủ đạo
          </label>
          <div className="flex flex-wrap gap-2">
            {themeList.map((t) => {
              const selected = profile.theme_color === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => patch({ theme_color: t.id as WebsiteThemeColor })}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    selected
                      ? "border-slate-900 dark:border-white bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                      : "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                  }`}
                >
                  <span className={`w-3 h-3 rounded-full ${t.swatch}`} />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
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
            label="Ảnh bìa đầu trang (Hero Banner)"
            value={profile.hero_image_url}
            schoolId={schoolId}
            maxWidth={1600}
            aspectHint="Ngang 16:10 (VD: 1200×750)"
            onChange={(url) => patch({ hero_image_url: url })}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Khẩu hiệu ngắn (Tagline)
            </label>
            <input
              type="text"
              value={profile.tagline}
              onChange={(e) => patch({ tagline: e.target.value })}
              placeholder="VD: Nơi khơi nguồn đam mê âm nhạc & nghệ thuật"
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Tiêu đề lớn (Hero Title)
            </label>
            <input
              type="text"
              value={profile.hero_title}
              onChange={(e) => patch({ hero_title: e.target.value })}
              placeholder="VD: Trung Tâm Âm Nhạc Hồng Ân"
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
            Mô tả ngắn dưới tiêu đề
          </label>
          <textarea
            rows={2}
            value={profile.hero_subtitle}
            onChange={(e) => patch({ hero_subtitle: e.target.value })}
            placeholder="Giới thiệu súc tích điểm mạnh của trung tâm trong 2-3 dòng..."
            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      </div>

      {/* Giới thiệu & Chỉ số nổi bật */}
      <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
        <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
          2. Giới thiệu Trung tâm &amp; Con số nổi bật
        </h3>
        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
            Tiêu đề mục Giới thiệu
          </label>
          <input
            type="text"
            value={profile.about_title}
            onChange={(e) => patch({ about_title: e.target.value })}
            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
            Nội dung giới thiệu (lịch sử, phương pháp, cơ sở vật chất)
          </label>
          <textarea
            rows={4}
            value={profile.about_content}
            onChange={(e) => patch({ about_content: e.target.value })}
            placeholder="Viết bài giới thiệu chi tiết về trung tâm của bạn..."
            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        {/* Con số nổi bật */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
              Con số nổi bật (VD: 10+ Năm kinh nghiệm, 300+ Học viên)
            </span>
            <button
              type="button"
              onClick={() =>
                patch({ stats: [...profile.stats, { value: "", label: "" }].slice(0, 4) })
              }
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 cursor-pointer"
            >
              <Plus className="w-3 h-3" /> Thêm chỉ số
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {profile.stats.map((st, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  type="text"
                  value={st.value}
                  onChange={(e) => updateStat(idx, "value", e.target.value)}
                  placeholder="10+"
                  className="w-24 px-2.5 py-1.5 text-xs font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
                <input
                  type="text"
                  value={st.label}
                  onChange={(e) => updateStat(idx, "label", e.target.value)}
                  placeholder="Năm kinh nghiệm"
                  className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
                <button
                  type="button"
                  onClick={() => patch({ stats: profile.stats.filter((_, i) => i !== idx) })}
                  className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Liên hệ, MXH & Công tắc các khối */}
      <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
        <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
          3. Liên hệ, Mạng xã hội &amp; Hiển thị các mục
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
              placeholder="Thứ 2 - Chủ Nhật: 08:00 - 20:30"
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
              Link Zalo OA / Tư vấn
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
            Link nhúng Google Maps (dán URL embed hoặc cả thẻ &lt;iframe&gt;)
          </label>
          <input
            type="text"
            value={profile.map_embed_url}
            onChange={(e) => patch({ map_embed_url: e.target.value })}
            placeholder="https://www.google.com/maps/embed?pb=..."
            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          />
        </div>

        {/* Công tắc bật tắt các phần */}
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

      {/* Thư viện ảnh & Cảm nhận phụ huynh */}
      <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-5">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
              4. Thư viện hình ảnh cơ sở vật chất / biểu diễn ({profile.gallery.length})
            </h3>
            <button
              type="button"
              onClick={() =>
                patch({ gallery: [...profile.gallery, { url: "", caption: "" }].slice(0, 12) })
              }
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 cursor-pointer"
            >
              <Plus className="w-3 h-3" /> Thêm ảnh
            </button>
          </div>
          {profile.gallery.map((g, idx) => (
            <div
              key={idx}
              className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2"
            >
              <div className="flex justify-between items-center">
                <span className="text-[11px] font-bold text-slate-500">Ảnh #{idx + 1}</span>
                <button
                  type="button"
                  onClick={() => patch({ gallery: profile.gallery.filter((_, i) => i !== idx) })}
                  className="text-rose-500 text-xs font-bold hover:underline cursor-pointer"
                >
                  Xóa
                </button>
              </div>
              <ImageUploadField
                label="Hình ảnh"
                value={g.url}
                schoolId={schoolId}
                maxWidth={1280}
                onChange={(url) => updateGallery(idx, "url", url)}
              />
              <input
                type="text"
                value={g.caption}
                onChange={(e) => updateGallery(idx, "caption", e.target.value)}
                placeholder="Chú thích ảnh (VD: Phòng học Piano chuẩn Nhật)"
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
          ))}
        </div>

        <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
              5. Cảm nhận phụ huynh ({profile.testimonials.length})
            </h3>
            <button
              type="button"
              onClick={() =>
                patch({
                  testimonials: [
                    ...profile.testimonials,
                    { author: "", role: "", content: "", rating: 5 },
                  ].slice(0, 8),
                })
              }
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 cursor-pointer"
            >
              <Plus className="w-3 h-3" /> Thêm cảm nhận
            </button>
          </div>
          {profile.testimonials.map((t, idx) => (
            <div
              key={idx}
              className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={t.author}
                  onChange={(e) => updateTestimonial(idx, "author", e.target.value)}
                  placeholder="Tên phụ huynh (VD: Chị Minh Hằng)"
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={t.role}
                    onChange={(e) => updateTestimonial(idx, "role", e.target.value)}
                    placeholder="VD: Phụ huynh bé Gia Bảo - Lớp Piano"
                    className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      patch({ testimonials: profile.testimonials.filter((_, i) => i !== idx) })
                    }
                    className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <textarea
                rows={2}
                value={t.content}
                onChange={(e) => updateTestimonial(idx, "content", e.target.value)}
                placeholder="Nội dung nhận xét của phụ huynh..."
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
          ))}
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider shadow-md inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? "Đang lưu..." : "Lưu cấu hình Website"}</span>
        </button>
      </div>
    </form>
  );
};
