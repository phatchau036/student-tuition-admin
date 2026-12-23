"use client";

import React, { useState } from "react";
import { BookOpen, Edit2, Plus, Save, Trash2, X } from "lucide-react";
import type { SchoolProgramItem } from "@/types/website";
import { ImageUploadField } from "./ImageUploadField";

interface WebsiteProgramsTabProps {
  schoolId: string;
  programs: SchoolProgramItem[];
  saving: boolean;
  onSaveProgram: (payload: Record<string, unknown>) => Promise<boolean>;
  onDeleteProgram: (id: string) => Promise<void>;
}

const EMPTY_FORM = {
  id: "",
  title: "",
  subtitle: "",
  badge: "",
  target_audience: "",
  duration_text: "",
  tuition_text: "",
  image_url: "",
  description: "",
  highlightsText: "",
  sort_order: 0,
  is_published: true,
};

export const WebsiteProgramsTab: React.FC<WebsiteProgramsTabProps> = ({
  schoolId,
  programs,
  saving,
  onSaveProgram,
  onDeleteProgram,
}) => {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const openCreate = () => {
    setForm({ ...EMPTY_FORM, sort_order: programs.length + 1 });
    setEditing(true);
  };

  const openEdit = (prog: SchoolProgramItem) => {
    setForm({
      id: prog.id,
      title: prog.title,
      subtitle: prog.subtitle,
      badge: prog.badge,
      target_audience: prog.target_audience,
      duration_text: prog.duration_text,
      tuition_text: prog.tuition_text,
      image_url: prog.image_url,
      description: prog.description,
      highlightsText: prog.highlights.join("\n"),
      sort_order: prog.sort_order,
      is_published: prog.is_published,
    });
    setEditing(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await onSaveProgram({
      id: form.id || undefined,
      title: form.title,
      subtitle: form.subtitle,
      badge: form.badge,
      target_audience: form.target_audience,
      duration_text: form.duration_text,
      tuition_text: form.tuition_text,
      image_url: form.image_url,
      description: form.description,
      highlights: form.highlightsText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      sort_order: Number(form.sort_order || 0),
      is_published: form.is_published,
    });
    if (ok) {
      setEditing(false);
      setForm(EMPTY_FORM);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-black text-slate-900 dark:text-white">
            Chương trình giảng dạy &amp; Khóa học ({programs.length})
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Đăng các khóa học, lộ trình và mức học phí tham khảo hiển thị trên Website.
          </p>
        </div>
        {!editing && (
          <button
            type="button"
            onClick={openCreate}
            className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Thêm khóa học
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
              {form.id ? "Chỉnh sửa chương trình học" : "Thêm chương trình học mới"}
            </span>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold mb-1">Tên chương trình / Khóa học *</label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="VD: Piano Cơ Bản & Nâng Cao"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Nhãn nổi bật (Badge)</label>
              <input
                type="text"
                value={form.badge}
                onChange={(e) => setForm({ ...form, badge: e.target.value })}
                placeholder="VD: Phổ biến nhất / Chứng chỉ quốc tế"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Phụ đề ngắn</label>
              <input
                type="text"
                value={form.subtitle}
                onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
                placeholder="VD: Lộ trình chuẩn LCM / ABRSM"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Độ tuổi / Đối tượng</label>
              <input
                type="text"
                value={form.target_audience}
                onChange={(e) => setForm({ ...form, target_audience: e.target.value })}
                placeholder="VD: Trẻ từ 5 tuổi & người lớn"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Thời lượng / Lịch mẫu</label>
              <input
                type="text"
                value={form.duration_text}
                onChange={(e) => setForm({ ...form, duration_text: e.target.value })}
                placeholder="VD: 2-3 buổi/tuần • 90 phút/buổi"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Học phí tham khảo (tùy chọn)</label>
              <input
                type="text"
                value={form.tuition_text}
                onChange={(e) => setForm({ ...form, tuition_text: e.target.value })}
                placeholder="VD: Từ 1.000.000đ / tháng"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
          </div>

          <ImageUploadField
            label="Ảnh đại diện khóa học"
            value={form.image_url}
            schoolId={schoolId}
            maxWidth={1200}
            onChange={(url) => setForm({ ...form, image_url: url })}
          />

          <div>
            <label className="block text-xs font-bold mb-1">Mô tả chi tiết khóa học</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Mô tả phương pháp giảng dạy, mục tiêu đầu ra..."
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">
              Điểm nổi bật (mỗi dòng 1 gạch đầu dòng)
            </label>
            <textarea
              rows={3}
              value={form.highlightsText}
              onChange={(e) => setForm({ ...form, highlightsText: e.target.value })}
              placeholder={
                "Sĩ số tối đa 7 học viên/ca\nGiáo trình quốc tế chuẩn hóa\nBáo cáo tiến độ cho phụ huynh hàng tuần"
              }
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={form.is_published}
                onChange={(e) => setForm({ ...form, is_published: e.target.checked })}
                className="rounded text-indigo-600"
              />
              <span>Hiển thị công khai trên Website</span>
            </label>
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
                <Save className="w-3.5 h-3.5" /> {saving ? "Đang lưu..." : "Lưu khóa học"}
              </button>
            </div>
          </div>
        </form>
      )}

      {programs.length === 0 ? (
        <div className="py-12 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-400">
          <BookOpen className="w-7 h-7 mx-auto mb-2 opacity-40" />
          Chưa có chương trình giảng dạy nào. Bấm <strong>Thêm khóa học</strong> để bắt đầu.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {programs.map((prog) => (
            <div
              key={prog.id}
              className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex gap-3.5 items-start"
            >
              <div className="w-20 h-16 rounded-xl bg-slate-100 dark:bg-slate-800 overflow-hidden shrink-0 flex items-center justify-center">
                {prog.image_url ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={prog.image_url}
                      alt={prog.title}
                      className="w-full h-full object-cover"
                    />
                  </>
                ) : (
                  <BookOpen className="w-5 h-5 text-slate-400" />
                )}
              </div>
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-slate-900 dark:text-white truncate">
                      {prog.title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {[prog.target_audience, prog.duration_text, prog.tuition_text]
                        .filter(Boolean)
                        .join(" • ") || prog.subtitle}
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                      prog.is_published
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                        : "bg-slate-100 text-slate-500 dark:bg-slate-800"
                    }`}
                  >
                    {prog.is_published ? "Công khai" : "Đang ẩn"}
                  </span>
                </div>
                <div className="flex items-center gap-2 pt-1.5">
                  <button
                    type="button"
                    onClick={() => openEdit(prog)}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Edit2 className="w-3 h-3" /> Sửa
                  </button>
                  {confirmDeleteId === prog.id ? (
                    <button
                      type="button"
                      onClick={async () => {
                        await onDeleteProgram(prog.id);
                        setConfirmDeleteId(null);
                      }}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-rose-600 text-white cursor-pointer"
                    >
                      Xác nhận xóa
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(prog.id)}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" /> Xóa
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
