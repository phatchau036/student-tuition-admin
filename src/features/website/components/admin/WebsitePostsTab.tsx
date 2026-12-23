"use client";

import React, { useState } from "react";
import { Calendar, Copy, Edit2, Newspaper, Pin, Plus, Save, Trash2, X } from "lucide-react";
import type { SchoolPostItem, WebsitePostCategory } from "@/types/website";
import { POST_CATEGORY_LABELS, formatPostDateVi } from "../websiteTheme";
import { ImageUploadField } from "./ImageUploadField";
import { useToast } from "@/components/ui/Toast";

interface WebsitePostsTabProps {
  schoolId: string;
  siteSlug: string;
  domain?: string;
  posts: SchoolPostItem[];
  saving: boolean;
  onSavePost: (payload: Record<string, unknown>) => Promise<boolean>;
  onDeletePost: (id: string) => Promise<void>;
}

const EMPTY_POST = {
  id: "",
  title: "",
  category: "event" as WebsitePostCategory,
  event_date: "",
  event_location: "",
  cover_image_url: "",
  video_url: "",
  summary: "",
  content: "",
  is_pinned: false,
  is_published: true,
};

export const WebsitePostsTab: React.FC<WebsitePostsTabProps> = ({
  schoolId,
  siteSlug,
  domain,
  posts,
  saving,
  onSavePost,
  onDeletePost,
}) => {
  const { showToast } = useToast();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(EMPTY_POST);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const openCreate = () => {
    setForm(EMPTY_POST);
    setEditing(true);
  };

  const openEdit = (post: SchoolPostItem) => {
    setForm({
      id: post.id,
      title: post.title,
      category: post.category,
      event_date: post.event_date,
      event_location: post.event_location,
      cover_image_url: post.cover_image_url,
      video_url: post.video_url,
      summary: post.summary,
      content: post.content,
      is_pinned: post.is_pinned,
      is_published: post.is_published,
    });
    setEditing(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await onSavePost({
      id: form.id || undefined,
      title: form.title,
      category: form.category,
      event_date: form.event_date,
      event_location: form.event_location,
      cover_image_url: form.cover_image_url,
      video_url: form.video_url,
      summary: form.summary,
      content: form.content,
      is_pinned: form.is_pinned,
      is_published: form.is_published,
    });
    if (ok) {
      setEditing(false);
      setForm(EMPTY_POST);
    }
  };

  const copyPostUrl = async (slug: string) => {
    try {
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const cleanDomain = String(domain || "").trim();
      const url = cleanDomain
        ? `https://${cleanDomain}/tin-tuc/${encodeURIComponent(slug)}`
        : `${origin}/tin-tuc/${encodeURIComponent(slug)}?school=${encodeURIComponent(siteSlug)}`;
      await navigator.clipboard.writeText(url);
      showToast("Đã copy link bài viết để chia sẻ lên Zalo/Facebook!", "success");
    } catch {
      showToast("Không thể copy tự động trên trình duyệt này.", "info");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-black text-slate-900 dark:text-white">
            Tin tức, Khai giảng &amp; Sự kiện ({posts.length})
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Đăng thông báo tuyển sinh, đêm nhạc biểu diễn, cuộc thi hoặc lịch nghỉ lễ của trường.
          </p>
        </div>
        {!editing && (
          <button
            type="button"
            onClick={openCreate}
            className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Đăng bài / Sự kiện
          </button>
        )}
      </div>

      {editing && (
        <form
          onSubmit={handleSubmit}
          className="p-5 rounded-2xl border-2 border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-900 space-y-3.5"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              {form.id ? "Chỉnh sửa bài viết / sự kiện" : "Đăng bài viết / sự kiện mới"}
            </span>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold mb-1">Tiêu đề bài viết / sự kiện *</label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="VD: Đêm Nhạc Biểu Diễn Tổng Kết Khóa Hè 2026"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Danh mục</label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm({ ...form, category: e.target.value as WebsitePostCategory })
                }
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                {Object.entries(POST_CATEGORY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Ngày diễn ra (tùy chọn)</label>
              <input
                type="date"
                value={form.event_date}
                onChange={(e) => setForm({ ...form, event_date: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold mb-1">Địa điểm tổ chức (tùy chọn)</label>
              <input
                type="text"
                value={form.event_location}
                onChange={(e) => setForm({ ...form, event_location: e.target.value })}
                placeholder="VD: Hội trường Cơ sở 1 - 123 Hiền Vương"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
          </div>

          <ImageUploadField
            label="Ảnh bìa sự kiện"
            value={form.cover_image_url}
            schoolId={schoolId}
            maxWidth={1400}
            onChange={(url) => setForm({ ...form, cover_image_url: url })}
          />

          <div>
            <label className="block text-xs font-bold mb-1">Link video YouTube (tùy chọn)</label>
            <input
              type="url"
              value={form.video_url}
              onChange={(e) => setForm({ ...form, video_url: e.target.value })}
              placeholder="https://www.youtube.com/watch?v=..."
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">Tóm tắt ngắn (hiện trên thẻ)</label>
            <textarea
              rows={2}
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
              placeholder="Tóm tắt 1-2 câu về sự kiện..."
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">Nội dung chi tiết *</label>
            <textarea
              rows={6}
              required
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
              placeholder="Viết đầy đủ nội dung sự kiện, thời gian, lưu ý dành cho phụ huynh & học viên..."
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_published}
                  onChange={(e) => setForm({ ...form, is_published: e.target.checked })}
                  className="rounded text-indigo-600"
                />
                <span>Công khai</span>
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_pinned}
                  onChange={(e) => setForm({ ...form, is_pinned: e.target.checked })}
                  className="rounded text-amber-500"
                />
                <span>Ghim lên đầu</span>
              </label>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" /> {saving ? "Đang lưu..." : "Lưu bài viết"}
              </button>
            </div>
          </div>
        </form>
      )}

      {posts.length === 0 ? (
        <div className="py-12 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-400">
          <Newspaper className="w-7 h-7 mx-auto mb-2 opacity-40" />
          Chưa có bài viết / sự kiện nào. Bấm <strong>Đăng bài / Sự kiện</strong> để tạo mới.
        </div>
      ) : (
        <div className="space-y-3">
          {posts.map((post) => {
            const cat = POST_CATEGORY_LABELS[post.category] || POST_CATEGORY_LABELS.event;
            return (
              <div
                key={post.id}
                className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col sm:flex-row gap-3.5 items-start"
              >
                <div className="w-full sm:w-28 h-20 rounded-xl bg-slate-100 dark:bg-slate-800 overflow-hidden shrink-0 flex items-center justify-center">
                  {post.cover_image_url ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={post.cover_image_url}
                        alt={post.title}
                        className="w-full h-full object-cover"
                      />
                    </>
                  ) : (
                    <Calendar className="w-5 h-5 text-slate-400" />
                  )}
                </div>
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${cat.badgeClass}`}
                    >
                      {cat.label}
                    </span>
                    {post.is_pinned && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                        <Pin className="w-2.5 h-2.5" /> Ghim
                      </span>
                    )}
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        post.is_published
                          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                          : "bg-slate-100 text-slate-500 dark:bg-slate-800"
                      }`}
                    >
                      {post.is_published ? "Công khai" : "Nháp"}
                    </span>
                    {post.event_date && (
                      <span className="text-[11px] text-slate-500">
                        • {formatPostDateVi(post.event_date)}
                      </span>
                    )}
                  </div>
                  <div className="font-bold text-sm text-slate-900 dark:text-white">
                    {post.title}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                    {post.summary || post.content}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => openEdit(post)}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Edit2 className="w-3 h-3" /> Sửa
                    </button>
                    <button
                      type="button"
                      onClick={() => void copyPostUrl(post.slug)}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" /> Copy link
                    </button>
                    {confirmDeleteId === post.id ? (
                      <button
                        type="button"
                        onClick={async () => {
                          await onDeletePost(post.id);
                          setConfirmDeleteId(null);
                        }}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-rose-600 text-white cursor-pointer"
                      >
                        Xác nhận xóa
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(post.id)}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" /> Xóa
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
