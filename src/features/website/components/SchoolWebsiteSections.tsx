"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  GraduationCap,
  Image as ImageIcon,
  MapPin,
  Pin,
  Quote,
  Sparkles,
  Star,
  Users,
  X,
} from "lucide-react";
import type { PublicSchoolWebsiteData } from "@/types/website";
import { POST_CATEGORY_LABELS, formatPostDateVi, type WebsiteThemeMeta } from "./websiteTheme";

interface SchoolWebsiteSectionsProps {
  data: PublicSchoolWebsiteData;
  theme: WebsiteThemeMeta;
  postLinkQuery?: string;
  onSelectProgramForTrial: (programTitle: string) => void;
}

export const SchoolWebsiteSections: React.FC<SchoolWebsiteSectionsProps> = ({
  data,
  theme,
  postLinkQuery = "",
  onSelectProgramForTrial,
}) => {
  const { profile, programs, teachers, posts, branches } = data;
  const [lightboxImage, setLightboxImage] = useState<{ url: string; caption: string } | null>(null);

  return (
    <>
      {/* CHƯƠNG TRÌNH GIẢNG DẠY */}
      {profile.show_programs && programs.length > 0 && (
        <section id="chuong-trinh" className="py-16 sm:py-20 bg-white dark:bg-slate-950">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
            <div className="text-center max-w-2xl mx-auto space-y-2.5">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${theme.softBg} ${theme.softText} ${theme.softBorder}`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                Chương trình đào tạo
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                Lộ trình giảng dạy bài bản &amp; cá nhân hóa
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Các khóa học được thiết kế khoa học theo từng độ tuổi và mục tiêu, giúp học viên
                tiến bộ rõ rệt qua từng buổi học.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {programs.map((prog) => (
                <article
                  key={prog.id}
                  className="group rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs hover:shadow-xl hover:-translate-y-0.5 transition flex flex-col"
                >
                  <div className="relative aspect-[16/10] bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    {prog.image_url ? (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={prog.image_url}
                          alt={prog.title}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                        />
                      </>
                    ) : (
                      <div
                        className={`w-full h-full bg-gradient-to-br ${theme.heroGradient} flex items-center justify-center p-6`}
                      >
                        <BookOpen className="w-12 h-12 text-white/80" />
                      </div>
                    )}
                    {prog.badge && (
                      <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-[11px] font-black bg-white/95 dark:bg-slate-900/95 text-slate-900 dark:text-white shadow-sm">
                        {prog.badge}
                      </span>
                    )}
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                      <div>
                        <h3 className="text-lg font-black text-slate-900 dark:text-white leading-snug">
                          {prog.title}
                        </h3>
                        {prog.subtitle && (
                          <p className={`text-xs font-semibold mt-0.5 ${theme.softText}`}>
                            {prog.subtitle}
                          </p>
                        )}
                      </div>

                      {(prog.target_audience || prog.duration_text) && (
                        <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                          {prog.target_audience && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                              <Users className="w-3 h-3 text-slate-400" />
                              {prog.target_audience}
                            </span>
                          )}
                          {prog.duration_text && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                              <Clock className="w-3 h-3 text-slate-400" />
                              {prog.duration_text}
                            </span>
                          )}
                        </div>
                      )}

                      {prog.description && (
                        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed whitespace-pre-line">
                          {prog.description}
                        </p>
                      )}

                      {prog.highlights.length > 0 && (
                        <ul className="space-y-1.5 pt-1">
                          {prog.highlights.map((hl, idx) => (
                            <li
                              key={idx}
                              className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                              <span>{hl}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                      <div>
                        {prog.tuition_text && (
                          <span className="text-xs font-black text-slate-900 dark:text-white">
                            {prog.tuition_text}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectProgramForTrial(prog.title)}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${theme.softBg} ${theme.softText} hover:opacity-90`}
                      >
                        <span>Đăng ký tư vấn</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ĐỘI NGŨ GIÁO VIÊN */}
      {profile.show_teachers && teachers.length > 0 && (
        <section
          id="doi-ngu-giao-vien"
          className="py-16 sm:py-20 bg-slate-50 dark:bg-slate-900/40 border-y border-slate-200/70 dark:border-slate-800/80"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
            <div className="text-center max-w-2xl mx-auto space-y-2.5">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${theme.softBg} ${theme.softText} ${theme.softBorder}`}
              >
                <GraduationCap className="w-3.5 h-3.5" />
                Đội ngũ giảng viên
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                Thầy cô tận tâm &amp; giàu kinh nghiệm sư phạm
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Đồng hành sát sao cùng từng học viên từ nền tảng cơ bản đến biểu diễn chuyên nghiệp.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {teachers.map((tc) => (
                <div
                  key={tc.id}
                  className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs flex flex-col items-center text-center space-y-3.5"
                >
                  {tc.avatar_url ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={tc.avatar_url}
                        alt={tc.name}
                        loading="lazy"
                        className="w-24 h-24 rounded-full object-cover ring-4 ring-slate-100 dark:ring-slate-800 shadow-sm"
                      />
                    </>
                  ) : (
                    <div
                      className={`w-24 h-24 rounded-full bg-gradient-to-br ${theme.heroGradient} text-white flex items-center justify-center text-2xl font-black shadow-md`}
                    >
                      {tc.name.trim().charAt(0).toUpperCase()}
                    </div>
                  )}

                  <div className="space-y-1">
                    <h3 className="text-base font-black text-slate-900 dark:text-white">
                      {tc.name}
                    </h3>
                    <p className={`text-xs font-bold ${theme.softText}`}>
                      {tc.public_title || tc.specialty || "Giảng viên chuyên môn"}
                    </p>
                    {branches.length > 1 && tc.school_name && (
                      <span className="inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                        {tc.school_name}
                      </span>
                    )}
                  </div>

                  {tc.public_bio && (
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed whitespace-pre-line">
                      {tc.public_bio}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* TIN TỨC & SỰ KIỆN */}
      {profile.show_events && posts.length > 0 && (
        <section id="su-kien" className="py-16 sm:py-20 bg-white dark:bg-slate-950">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
            <div className="text-center max-w-2xl mx-auto space-y-2.5">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${theme.softBg} ${theme.softText} ${theme.softBorder}`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                Tin tức &amp; Sự kiện nổi bật
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                Hoạt động ngoại khóa, biểu diễn &amp; thông báo mới
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {posts.map((post) => {
                const catMeta = POST_CATEGORY_LABELS[post.category] || POST_CATEGORY_LABELS.event;
                const href = `/tin-tuc/${encodeURIComponent(post.slug)}${postLinkQuery}`;
                return (
                  <Link
                    key={post.id}
                    href={href}
                    className="group rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-2xs hover:shadow-xl hover:-translate-y-0.5 transition flex flex-col"
                  >
                    <div className="relative aspect-[16/10] bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      {post.cover_image_url ? (
                        <>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={post.cover_image_url}
                            alt={post.title}
                            loading="lazy"
                            className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                          />
                        </>
                      ) : (
                        <div
                          className={`w-full h-full bg-gradient-to-br ${theme.heroGradient} flex items-center justify-center`}
                        >
                          <Calendar className="w-10 h-10 text-white/80" />
                        </div>
                      )}
                      <div className="absolute top-3 left-3 flex items-center gap-1.5">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold border ${catMeta.badgeClass}`}
                        >
                          {catMeta.label}
                        </span>
                        {post.is_pinned && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500 text-white shadow-xs">
                            <Pin className="w-2.5 h-2.5" /> Ghim
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          {post.event_date && (
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="w-3.5 h-3.5" />
                              {formatPostDateVi(post.event_date)}
                            </span>
                          )}
                          {post.event_location && (
                            <span className="inline-flex items-center gap-1 truncate">
                              <MapPin className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">{post.event_location}</span>
                            </span>
                          )}
                        </div>
                        <h3 className="text-base font-black text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition line-clamp-2">
                          {post.title}
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-3 leading-relaxed">
                          {post.summary || post.content}
                        </p>
                      </div>

                      <span
                        className={`inline-flex items-center gap-1 text-xs font-bold ${theme.softText}`}
                      >
                        Xem chi tiết <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* THƯ VIỆN ẢNH */}
      {profile.show_gallery && profile.gallery.length > 0 && (
        <section className="py-14 sm:py-16 bg-slate-50 dark:bg-slate-900/40 border-t border-slate-200/70 dark:border-slate-800/80">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
            <div className="text-center max-w-xl mx-auto space-y-2">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${theme.softBg} ${theme.softText} ${theme.softBorder}`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                Không gian &amp; Hoạt động
              </span>
              <h2 className="text-2xl font-black text-slate-900 dark:text-white">
                Hình ảnh tại trung tâm
              </h2>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
              {profile.gallery.map((item, idx) => (
                <button
                  key={`${item.url}-${idx}`}
                  type="button"
                  onClick={() => setLightboxImage(item)}
                  className="group relative aspect-[4/3] rounded-2xl overflow-hidden bg-slate-200 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 cursor-pointer text-left"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.url}
                    alt={item.caption || "Hình ảnh hoạt động"}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                  />
                  {item.caption && (
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent p-2.5">
                      <p className="text-[11px] font-semibold text-white line-clamp-1">
                        {item.caption}
                      </p>
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* CẢM NHẬN PHỤ HUYNH */}
      {profile.show_testimonials && profile.testimonials.length > 0 && (
        <section className="py-14 sm:py-16 bg-white dark:bg-slate-950 border-t border-slate-200/70 dark:border-slate-800/80">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
            <div className="text-center max-w-xl mx-auto space-y-2">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${theme.softBg} ${theme.softText} ${theme.softBorder}`}
              >
                <Quote className="w-3.5 h-3.5" />
                Cảm nhận phụ huynh
              </span>
              <h2 className="text-2xl font-black text-slate-900 dark:text-white">
                Niềm tin từ gia đình học viên
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {profile.testimonials.map((t, idx) => (
                <div
                  key={idx}
                  className="p-6 rounded-3xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center gap-0.5 text-amber-400">
                      {Array.from({ length: Math.min(5, Math.max(1, t.rating || 5)) }).map(
                        (_, i) => (
                          <Star key={i} className="w-4 h-4 fill-current" />
                        )
                      )}
                    </div>
                    <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed italic">
                      &ldquo;{t.content}&rdquo;
                    </p>
                  </div>
                  <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800">
                    <div className="font-bold text-sm text-slate-900 dark:text-white">
                      {t.author}
                    </div>
                    {t.role && (
                      <div className="text-xs text-slate-500 dark:text-slate-400">{t.role}</div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Lightbox xem ảnh lớn */}
      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-4xl w-full bg-slate-900 rounded-2xl overflow-hidden border border-slate-700"
          >
            <button
              type="button"
              onClick={() => setLightboxImage(null)}
              aria-label="Đóng ảnh"
              className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-black/60 text-white hover:bg-black/80 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightboxImage.url}
              alt={lightboxImage.caption || "Ảnh phóng to"}
              className="w-full max-h-[80vh] object-contain bg-black"
            />
            {lightboxImage.caption && (
              <div className="px-4 py-3 text-xs font-semibold text-slate-200 text-center">
                {lightboxImage.caption}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
