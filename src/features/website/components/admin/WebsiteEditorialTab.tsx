"use client";

import React, { useState } from "react";
import { Plus, Save, Trash2 } from "lucide-react";
import type {
  SchoolSiteProfile,
  WebsiteCoreValue,
  WebsiteDifferentiatorItem,
  WebsitePillarItem,
  WebsiteStatItem,
  WebsiteValueBadgeColor,
} from "@/types/website";
import { ImageUploadField } from "./ImageUploadField";
import { WebsiteMediaAndFaqEditors } from "./WebsiteMediaAndFaqEditors";

interface WebsiteEditorialTabProps {
  schoolId: string;
  initialProfile: SchoolSiteProfile;
  saving: boolean;
  onSave: (payload: Partial<SchoolSiteProfile>) => Promise<void>;
}

const VALUE_COLOR_OPTIONS: Array<{ id: WebsiteValueBadgeColor; label: string }> = [
  { id: "crimson", label: "Đỏ son" },
  { id: "amber", label: "Vàng ấm" },
  { id: "sky", label: "Xanh ngọc lam" },
  { id: "charcoal", label: "Xám than" },
  { id: "emerald", label: "Xanh lục bảo" },
  { id: "indigo", label: "Chàm" },
];

const DIFF_ICON_OPTIONS = [
  { id: "book", label: "Giáo trình" },
  { id: "users", label: "Giảng viên" },
  { id: "building", label: "Cơ sở vật chất" },
  { id: "gift", label: "Ưu đãi" },
  { id: "smartphone", label: "Công nghệ / Cổng PH" },
  { id: "award", label: "Chứng chỉ & Giải thưởng" },
  { id: "shield", label: "An toàn & Uy tín" },
  { id: "sparkles", label: "Sáng tạo" },
];

const PILLAR_TARGET_OPTIONS = [
  { id: "programs", label: "Trang Chương trình" },
  { id: "about", label: "Trang Về chúng tôi" },
  { id: "teachers", label: "Trang Đội ngũ GV" },
  { id: "news", label: "Trang Tin tức & Sự kiện" },
  { id: "contact", label: "Trang Liên hệ" },
];

export const WebsiteEditorialTab: React.FC<WebsiteEditorialTabProps> = ({
  schoolId,
  initialProfile,
  saving,
  onSave,
}) => {
  const [profile, setProfile] = useState<SchoolSiteProfile>(initialProfile);
  const patch = (p: Partial<SchoolSiteProfile>) => setProfile((prev) => ({ ...prev, ...p }));

  const updateCoreValue = (idx: number, field: keyof WebsiteCoreValue, val: string) => {
    const next = [...profile.core_values];
    next[idx] = { ...next[idx], [field]: val };
    patch({ core_values: next });
  };

  const updatePillar = (idx: number, field: keyof WebsitePillarItem, val: string) => {
    const next = [...profile.pillars];
    next[idx] = { ...next[idx], [field]: val };
    patch({ pillars: next });
  };

  const updateDiff = (idx: number, field: keyof WebsiteDifferentiatorItem, val: string) => {
    const next = [...profile.differentiators];
    next[idx] = { ...next[idx], [field]: val };
    patch({ differentiators: next });
  };

  const updateStat = (idx: number, field: keyof WebsiteStatItem, val: string) => {
    const next = [...profile.stats];
    next[idx] = { ...next[idx], [field]: val };
    patch({ stats: next });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSave({
      about_title: profile.about_title,
      about_content: profile.about_content,
      about_image_url: profile.about_image_url,
      about_secondary_image_url: profile.about_secondary_image_url,
      mission_text: profile.mission_text,
      vision_text: profile.vision_text,
      core_values: profile.core_values,
      pillars: profile.pillars,
      differentiators: profile.differentiators,
      philosophy_quote: profile.philosophy_quote,
      philosophy_author: profile.philosophy_author,
      stats: profile.stats,
      gallery: profile.gallery,
      testimonials: profile.testimonials,
      faqs: profile.faqs,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* 1. Trang Về Chúng Tôi: Sứ mệnh, Tầm nhìn & Câu chuyện */}
      <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
        <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
          1. Trang &ldquo;Về chúng tôi&rdquo; — Sứ mệnh, Tầm nhìn &amp; Câu chuyện thương hiệu
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <ImageUploadField
            label="Ảnh nổi bật #1 trang Về chúng tôi (Khung tròn Sứ mệnh)"
            value={profile.about_image_url}
            schoolId={schoolId}
            maxWidth={1024}
            aspectHint="Hình vuông / chân dung học viên"
            onChange={(url) => patch({ about_image_url: url })}
          />
          <ImageUploadField
            label="Ảnh nổi bật #2 trang Về chúng tôi (Khung tròn Tầm nhìn)"
            value={profile.about_secondary_image_url}
            schoolId={schoolId}
            maxWidth={1024}
            aspectHint="Hình vuông / không gian lớp học"
            onChange={(url) => patch({ about_secondary_image_url: url })}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Sứ mệnh (Mission)
            </label>
            <textarea
              rows={4}
              value={profile.mission_text}
              onChange={(e) => patch({ mission_text: e.target.value })}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Tầm nhìn (Vision)
            </label>
            <textarea
              rows={4}
              value={profile.vision_text}
              onChange={(e) => patch({ vision_text: e.target.value })}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
            Tiêu đề Câu chuyện trung tâm
          </label>
          <input
            type="text"
            value={profile.about_title}
            onChange={(e) => patch({ about_title: e.target.value })}
            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
            Nội dung giới thiệu chi tiết (tự chia đoạn theo dòng trống)
          </label>
          <textarea
            rows={4}
            value={profile.about_content}
            onChange={(e) => patch({ about_content: e.target.value })}
            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Câu trích dẫn triết lý giáo dục (hiển thị nổi bật giữa Trang chủ &amp; Chân trang)
            </label>
            <input
              type="text"
              value={profile.philosophy_quote}
              onChange={(e) => patch({ philosophy_quote: e.target.value })}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Tác giả trích dẫn
            </label>
            <input
              type="text"
              value={profile.philosophy_author}
              onChange={(e) => patch({ philosophy_author: e.target.value })}
              placeholder="VD: Yo-Yo-Ma / Tên trung tâm"
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
        </div>
      </div>

      {/* 2. Giá trị cốt lõi (4 huy hiệu màu) */}
      <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
            2. Giá trị cốt lõi ({profile.core_values.length})
          </h3>
          <button
            type="button"
            disabled={profile.core_values.length >= 6}
            onClick={() =>
              patch({
                core_values: [
                  ...profile.core_values,
                  {
                    title: "",
                    description: "",
                    color: "crimson" as WebsiteValueBadgeColor,
                  },
                ].slice(0, 6),
              })
            }
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 cursor-pointer disabled:opacity-40"
          >
            <Plus className="w-3 h-3" /> Thêm giá trị ({profile.core_values.length}/6)
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {profile.core_values.map((cv, idx) => (
            <div
              key={idx}
              className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2"
            >
              <div className="flex gap-2">
                <input
                  type="text"
                  value={cv.title}
                  onChange={(e) => updateCoreValue(idx, "title", e.target.value)}
                  placeholder="VD: TÔN TRỌNG"
                  className="flex-1 px-2.5 py-1.5 text-xs font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
                <select
                  value={cv.color}
                  onChange={(e) => updateCoreValue(idx, "color", e.target.value)}
                  className="px-2 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  {VALUE_COLOR_OPTIONS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() =>
                    patch({ core_values: profile.core_values.filter((_, i) => i !== idx) })
                  }
                  className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <textarea
                rows={2}
                value={cv.description}
                onChange={(e) => updateCoreValue(idx, "description", e.target.value)}
                placeholder="Diễn giải ngắn giá trị này..."
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
          ))}
        </div>
      </div>

      {/* 3. Ba trụ cột & Sáu điểm khác biệt & Con số nổi bật */}
      <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
        <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
          3. Trụ cột đào tạo, Điểm khác biệt &amp; Con số nổi bật
        </h3>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
              3 Trụ cột nổi bật trên Trang chủ ({profile.pillars.length}/4)
            </span>
            <button
              type="button"
              disabled={profile.pillars.length >= 4}
              onClick={() =>
                patch({
                  pillars: [
                    ...profile.pillars,
                    { title: "", description: "", target_section: "programs" as const },
                  ].slice(0, 4),
                })
              }
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 cursor-pointer disabled:opacity-40"
            >
              <Plus className="w-3 h-3" /> Thêm trụ cột
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {profile.pillars.map((pl, idx) => (
              <div
                key={idx}
                className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1.5"
              >
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={pl.title}
                    onChange={(e) => updatePillar(idx, "title", e.target.value)}
                    placeholder="VD: Chương trình chuẩn mực"
                    className="flex-1 px-2.5 py-1 text-xs font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                  <button
                    type="button"
                    onClick={() => patch({ pillars: profile.pillars.filter((_, i) => i !== idx) })}
                    className="p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={pl.description}
                  onChange={(e) => updatePillar(idx, "description", e.target.value)}
                  placeholder="Mô tả ngắn gọn trụ cột..."
                  className="w-full px-2.5 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
                <select
                  value={pl.target_section || "programs"}
                  onChange={(e) => updatePillar(idx, "target_section", e.target.value)}
                  className="w-full px-2 py-1 text-[11px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  {PILLAR_TARGET_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      Liên kết tới: {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
              Điểm khác biệt — lưới 3×2 ({profile.differentiators.length}/8)
            </span>
            <button
              type="button"
              disabled={profile.differentiators.length >= 8}
              onClick={() =>
                patch({
                  differentiators: [
                    ...profile.differentiators,
                    { icon: "book", title: "", description: "" },
                  ].slice(0, 8),
                })
              }
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 cursor-pointer disabled:opacity-40"
            >
              <Plus className="w-3 h-3" /> Thêm mục
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {profile.differentiators.map((df, idx) => (
              <div
                key={idx}
                className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1.5"
              >
                <div className="flex gap-2">
                  <select
                    value={df.icon || "book"}
                    onChange={(e) => updateDiff(idx, "icon", e.target.value)}
                    className="px-2 py-1 text-[11px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    {DIFF_ICON_OPTIONS.map((ic) => (
                      <option key={ic.id} value={ic.id}>
                        {ic.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={df.title}
                    onChange={(e) => updateDiff(idx, "title", e.target.value)}
                    placeholder="Tiêu đề điểm mạnh"
                    className="flex-1 px-2.5 py-1 text-xs font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      patch({
                        differentiators: profile.differentiators.filter((_, i) => i !== idx),
                      })
                    }
                    className="p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={df.description}
                  onChange={(e) => updateDiff(idx, "description", e.target.value)}
                  placeholder="Mô tả ngắn gọn..."
                  className="w-full px-2.5 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Con số nổi bật */}
        <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
              4. Con số nổi bật ({profile.stats.length}/6)
            </span>
            <button
              type="button"
              disabled={profile.stats.length >= 6}
              onClick={() =>
                patch({ stats: [...profile.stats, { value: "", label: "" }].slice(0, 6) })
              }
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 cursor-pointer disabled:opacity-40"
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

      {/* 5, 6, 7: Thư viện ảnh, Cảm nhận phụ huynh, FAQ */}
      <WebsiteMediaAndFaqEditors schoolId={schoolId} profile={profile} onPatch={patch} />

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider shadow-md inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? "Đang lưu..." : "Lưu nội dung Về chúng tôi & FAQ"}</span>
        </button>
      </div>
    </form>
  );
};
