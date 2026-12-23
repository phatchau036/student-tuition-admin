"use client";

import React, { useState } from "react";
import { GraduationCap, Save } from "lucide-react";
import type { SchoolPublicTeacher } from "@/types/website";
import { ImageUploadField } from "./ImageUploadField";

interface WebsiteTeachersTabProps {
  schoolId: string;
  teachers: SchoolPublicTeacher[];
  saving: boolean;
  onSaveTeacher: (payload: {
    teacher_id: string;
    avatar_url: string;
    public_title: string;
    public_bio: string;
    show_on_website: boolean;
    website_sort_order: number;
  }) => Promise<void>;
}

const TeacherPublicCard: React.FC<{
  schoolId: string;
  teacher: SchoolPublicTeacher;
  saving: boolean;
  onSave: WebsiteTeachersTabProps["onSaveTeacher"];
}> = ({ schoolId, teacher, saving, onSave }) => {
  const [avatarUrl, setAvatarUrl] = useState(teacher.avatar_url);
  const [publicTitle, setPublicTitle] = useState(teacher.public_title || teacher.specialty || "");
  const [publicBio, setPublicBio] = useState(teacher.public_bio);
  const [showOnWebsite, setShowOnWebsite] = useState(teacher.show_on_website);
  const [sortOrder, setSortOrder] = useState(teacher.website_sort_order || 0);

  return (
    <div
      className={`p-4 rounded-2xl border transition space-y-3 ${
        showOnWebsite
          ? "border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-900"
          : "border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="font-bold text-sm text-slate-900 dark:text-white">{teacher.name}</div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            {teacher.specialty || "Giáo viên"}
            {teacher.school_name ? ` • ${teacher.school_name}` : ""}
          </div>
        </div>
        <label className="inline-flex items-center gap-2 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={showOnWebsite}
            onChange={(e) => setShowOnWebsite(e.target.checked)}
            className="rounded text-indigo-600 focus:ring-indigo-500"
          />
          <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
            Hiện lên Website
          </span>
        </label>
      </div>

      <ImageUploadField
        label="Ảnh chân dung giáo viên"
        value={avatarUrl}
        schoolId={schoolId}
        maxWidth={600}
        aspectHint="Ảnh vuông 1:1"
        onChange={setAvatarUrl}
      />

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
        <div className="sm:col-span-3">
          <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
            Chức danh / Học vị hiển thị
          </label>
          <input
            type="text"
            value={publicTitle}
            onChange={(e) => setPublicTitle(e.target.value)}
            placeholder="VD: Thạc sĩ Piano • 8 năm kinh nghiệm giảng dạy"
            className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
            Thứ tự
          </label>
          <input
            type="number"
            value={sortOrder}
            onChange={(e) => setSortOrder(Number(e.target.value || 0))}
            className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
          />
        </div>
      </div>

      <div>
        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
          Giới thiệu ngắn (kinh nghiệm, thành tích, phong cách dạy)
        </label>
        <textarea
          rows={2}
          value={publicBio}
          onChange={(e) => setPublicBio(e.target.value)}
          placeholder="Tốt nghiệp Nhạc viện TP.HCM, giàu kinh nghiệm đào tạo thiếu nhi..."
          className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
        />
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          disabled={saving}
          onClick={() =>
            void onSave({
              teacher_id: teacher.id,
              avatar_url: avatarUrl,
              public_title: publicTitle,
              public_bio: publicBio,
              show_on_website: showOnWebsite,
              website_sort_order: sortOrder,
            })
          }
          className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
        >
          <Save className="w-3.5 h-3.5" /> Lưu hồ sơ GV
        </button>
      </div>
    </div>
  );
};

export const WebsiteTeachersTab: React.FC<WebsiteTeachersTabProps> = ({
  schoolId,
  teachers,
  saving,
  onSaveTeacher,
}) => {
  const visibleCount = teachers.filter((t) => t.show_on_website).length;

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-black text-slate-900 dark:text-white">
          Đội ngũ Giáo viên công khai ({visibleCount}/{teachers.length} đang hiển thị)
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Danh sách tự đồng bộ từ mục Nhân sự &amp; Giáo viên của toàn hệ thống cơ sở — bạn chỉ cần
          up ảnh, viết giới thiệu ngắn và tích <strong>Hiện lên Website</strong>.
        </p>
      </div>

      {teachers.length === 0 ? (
        <div className="py-12 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-400">
          <GraduationCap className="w-7 h-7 mx-auto mb-2 opacity-40" />
          Chưa có giáo viên nào trong danh sách nhân sự.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {teachers.map((tc) => (
            <TeacherPublicCard
              key={tc.id}
              schoolId={schoolId}
              teacher={tc}
              saving={saving}
              onSave={onSaveTeacher}
            />
          ))}
        </div>
      )}
    </div>
  );
};
