"use client";

import React from "react";
import { Plus, Trash2 } from "lucide-react";
import type {
  SchoolSiteProfile,
  WebsiteFaqItem,
  WebsiteGalleryItem,
  WebsiteTestimonialItem,
} from "@/types/website";
import { ImageUploadField } from "./ImageUploadField";

interface WebsiteMediaAndFaqEditorsProps {
  schoolId: string;
  profile: SchoolSiteProfile;
  onPatch: (p: Partial<SchoolSiteProfile>) => void;
}

/** Khối biên tập Thư viện ảnh, Cảm nhận phụ huynh & Câu hỏi thường gặp (FAQ) cho CMS Website */
export const WebsiteMediaAndFaqEditors: React.FC<WebsiteMediaAndFaqEditorsProps> = ({
  schoolId,
  profile,
  onPatch,
}) => {
  const updateGallery = (idx: number, field: keyof WebsiteGalleryItem, val: string) => {
    const next = [...profile.gallery];
    next[idx] = { ...next[idx], [field]: val };
    onPatch({ gallery: next });
  };

  const updateTestimonial = (
    idx: number,
    field: keyof WebsiteTestimonialItem,
    val: string | number
  ) => {
    const next = [...profile.testimonials];
    next[idx] = { ...next[idx], [field]: val };
    onPatch({ testimonials: next });
  };

  const updateFaq = (idx: number, field: keyof WebsiteFaqItem, val: string) => {
    const next = [...profile.faqs];
    next[idx] = { ...next[idx], [field]: val };
    onPatch({ faqs: next });
  };

  return (
    <div className="space-y-5">
      {/* Thư viện hình ảnh */}
      <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
            5. Thư viện ảnh biểu diễn &amp; cơ sở vật chất ({profile.gallery.length})
          </h3>
          <button
            type="button"
            disabled={profile.gallery.length >= 16}
            onClick={() =>
              onPatch({ gallery: [...profile.gallery, { url: "", caption: "" }].slice(0, 16) })
            }
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 cursor-pointer disabled:opacity-40"
          >
            <Plus className="w-3 h-3" /> Thêm ảnh ({profile.gallery.length}/16)
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {profile.gallery.map((g, idx) => (
            <div
              key={idx}
              className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2"
            >
              <div className="flex justify-between items-center">
                <span className="text-[11px] font-bold text-slate-500">Ảnh #{idx + 1}</span>
                <button
                  type="button"
                  onClick={() => onPatch({ gallery: profile.gallery.filter((_, i) => i !== idx) })}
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
                placeholder="Chú thích ảnh (VD: Đêm nhạc biểu diễn học viên)"
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Cảm nhận phụ huynh */}
      <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
            6. Cảm nhận phụ huynh (hiện trên Sidebar các trang) ({profile.testimonials.length})
          </h3>
          <button
            type="button"
            disabled={profile.testimonials.length >= 12}
            onClick={() =>
              onPatch({
                testimonials: [
                  ...profile.testimonials,
                  {
                    title: "Chuyên nghiệp - Tận tâm",
                    author: "",
                    role: "",
                    content: "",
                    rating: 5,
                    avatar_url: "",
                  },
                ].slice(0, 12),
              })
            }
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 cursor-pointer disabled:opacity-40"
          >
            <Plus className="w-3 h-3" /> Thêm cảm nhận ({profile.testimonials.length}/12)
          </button>
        </div>

        <div className="space-y-3">
          {profile.testimonials.map((t, idx) => (
            <div
              key={idx}
              className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2"
            >
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <input
                  type="text"
                  value={t.title || ""}
                  onChange={(e) => updateTestimonial(idx, "title", e.target.value)}
                  placeholder="Tiêu đề ngắn (VD: Chuyên nghiệp - Tận tâm)"
                  className="px-2.5 py-1.5 text-xs font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
                <input
                  type="text"
                  value={t.author}
                  onChange={(e) => updateTestimonial(idx, "author", e.target.value)}
                  placeholder="Tên phụ huynh (VD: Chị Minh Hằng)"
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
                <input
                  type="text"
                  value={t.role}
                  onChange={(e) => updateTestimonial(idx, "role", e.target.value)}
                  placeholder="VD: Phụ huynh bé Gia Bảo"
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
                <div className="flex gap-2">
                  <select
                    value={t.rating || 5}
                    onChange={(e) => updateTestimonial(idx, "rating", Number(e.target.value))}
                    className="flex-1 px-2 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    {[5, 4, 3, 2, 1].map((r) => (
                      <option key={r} value={r}>
                        {r} sao
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      onPatch({ testimonials: profile.testimonials.filter((_, i) => i !== idx) })
                    }
                    className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <ImageUploadField
                label="Ảnh đại diện phụ huynh (tùy chọn)"
                value={t.avatar_url || ""}
                schoolId={schoolId}
                maxWidth={256}
                onChange={(url) => updateTestimonial(idx, "avatar_url", url)}
              />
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

      {/* Câu hỏi thường gặp (FAQ) */}
      <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
            7. Câu hỏi thường gặp — FAQ ({profile.faqs.length})
          </h3>
          <button
            type="button"
            disabled={profile.faqs.length >= 12}
            onClick={() =>
              onPatch({
                faqs: [...profile.faqs, { question: "", answer: "" }].slice(0, 12),
              })
            }
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 cursor-pointer disabled:opacity-40"
          >
            <Plus className="w-3 h-3" /> Thêm câu hỏi ({profile.faqs.length}/12)
          </button>
        </div>

        <div className="space-y-3">
          {profile.faqs.map((faq, idx) => (
            <div
              key={idx}
              className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2"
            >
              <div className="flex gap-2">
                <input
                  type="text"
                  value={faq.question}
                  onChange={(e) => updateFaq(idx, "question", e.target.value)}
                  placeholder="Câu hỏi phụ huynh hay hỏi..."
                  className="flex-1 px-2.5 py-1.5 text-xs font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
                <button
                  type="button"
                  onClick={() => onPatch({ faqs: profile.faqs.filter((_, i) => i !== idx) })}
                  className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <textarea
                rows={2}
                value={faq.answer}
                onChange={(e) => updateFaq(idx, "answer", e.target.value)}
                placeholder="Câu trả lời chi tiết, rõ ràng..."
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
