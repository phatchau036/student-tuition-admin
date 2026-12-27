"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  Clock,
  Mail,
  MapPin,
  Music,
  Navigation,
  Phone,
  Sparkles,
} from "lucide-react";
import type { PublicSchoolWebsiteData, WebsitePostCategory } from "@/types/website";
import {
  buildBranchDirectionsUrl,
  buildPostHref,
  buildSiteHref,
  stripMarkdownForPreview,
  type SiteRouteContext,
} from "@/lib/websiteDefaults";
import { POST_CATEGORY_LABELS, splitPostDateBadge, type WebsiteThemeMeta } from "./websiteTheme";
import { EditorialCardBackdrop } from "./WebsiteArtworks";
import { SubpageHeroBanner, WebsiteSidebar } from "./WebsiteSubpageChrome";
import { TrialRegistrationSection } from "./TrialRegistrationSection";
import { BranchGoogleMapsPanel } from "./BranchGoogleMapsPanel";
import { buildWebsiteSocialChannels, WebsiteSocialLogoList } from "./WebsiteSocialIcons";

interface SubpageBaseProps {
  data: PublicSchoolWebsiteData;
  theme: WebsiteThemeMeta;
  routeCtx: SiteRouteContext;
}

/* ============================================================================
 * 3. TIN TỨC & SỰ KIỆN (CATEGORY FILTERS + FLOATING DATE BADGE CARDS)
 * ========================================================================== */
export const NewsListPageView: React.FC<SubpageBaseProps> = ({ data, theme, routeCtx }) => {
  const { school, profile, posts } = data;
  const [catFilter, setCatFilter] = useState<"all" | WebsitePostCategory>("all");

  const filtered = catFilter === "all" ? posts : posts.filter((p) => p.category === catFilter);

  const filterTabs: Array<{ id: "all" | WebsitePostCategory; label: string }> = [
    { id: "all", label: `Tất cả (${posts.length})` },
    { id: "event", label: "Sự kiện" },
    { id: "enrollment", label: "Tuyển sinh" },
    { id: "recital", label: "Biểu diễn" },
    { id: "news", label: "Tin tức & Kiến thức" },
    { id: "notice", label: "Thông báo" },
  ];

  return (
    <>
      <SubpageHeroBanner
        title="Tin tức & Sự kiện"
        breadcrumbLabel="Tin tức & Sự kiện"
        subtitle={`Cập nhật hoạt động biểu diễn, lịch khai giảng và chia sẻ kiến thức từ ${school.name}`}
        theme={theme}
        routeCtx={routeCtx}
        coverImageUrl={profile.hero_image_url}
      />

      <section className="py-10 sm:py-14 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-9 items-start">
          <div className="lg:col-span-8 space-y-6">
            {posts.length > 0 && (
              <div className="flex flex-wrap gap-2 pb-4 border-b border-slate-200">
                {filterTabs.map((tab) => {
                  const active = catFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setCatFilter(tab.id)}
                      className={`px-3.5 py-2 rounded-sm text-xs font-bold border cursor-pointer ${
                        active
                          ? `${theme.accentBg} text-white border-transparent`
                          : "bg-slate-100 text-slate-800 border-slate-200 hover:bg-slate-200 hover:text-slate-900"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            )}

            {filtered.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {filtered.map((post) => {
                  const dateBadge = splitPostDateBadge(post.event_date || post.created_at);
                  const catMeta = POST_CATEGORY_LABELS[post.category] || POST_CATEGORY_LABELS.event;
                  return (
                    <Link
                      key={post.id}
                      href={buildPostHref(post.slug, routeCtx)}
                      className="group bg-white border border-slate-200 rounded-sm overflow-hidden flex flex-col hover:shadow-md transition"
                    >
                      <div className="relative aspect-[16/10] bg-slate-100 overflow-hidden">
                        {post.cover_image_url ? (
                          <>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={post.cover_image_url}
                              alt={post.title}
                              className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                            />
                          </>
                        ) : (
                          <EditorialCardBackdrop
                            title={post.title}
                            subtitle={catMeta.label}
                            accentGradient={theme.heroGradient}
                          />
                        )}
                        <div
                          className={`absolute top-2.5 left-2.5 ${theme.accentBg} text-white px-2.5 py-1.5 text-center shadow-md min-w-[64px]`}
                        >
                          <div className="text-[9px] font-bold uppercase tracking-wider border-b border-white/35 pb-0.5">
                            {dateBadge.monthLabel}
                          </div>
                          <div className="text-base font-black leading-tight pt-0.5">
                            {dateBadge.dayLabel}
                          </div>
                        </div>
                      </div>

                      <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                        <div className="space-y-2">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-sm text-[10px] font-bold border ${catMeta.publicBadgeClass}`}
                          >
                            {catMeta.label}
                          </span>
                          <h3 className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug line-clamp-2 group-hover:underline">
                            {post.title}
                          </h3>
                          <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                            {stripMarkdownForPreview(post.summary || post.content)}
                          </p>
                        </div>

                        <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-bold">
                          <span className={theme.accentText}>Đọc chi tiết →</span>
                          {post.event_location && (
                            <span className="text-[11px] font-medium text-slate-500 truncate max-w-[140px]">
                              {post.event_location}
                            </span>
                          )}
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : posts.length > 0 ? (
              <div className="p-10 rounded-sm border border-dashed border-slate-300 bg-[#FAFAFA] text-center space-y-3">
                <Calendar className="w-10 h-10 mx-auto text-slate-400" />
                <p className="text-sm font-bold text-slate-800">
                  Chưa có bài viết nào trong chuyên mục này
                </p>
                <button
                  type="button"
                  onClick={() => setCatFilter("all")}
                  className={`px-4 py-2 rounded-sm text-xs font-bold cursor-pointer ${theme.primaryBtn}`}
                >
                  Xem tất cả bài viết ({posts.length})
                </button>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="space-y-2 pb-4 border-b border-slate-200">
                  <h2 className="text-base font-extrabold uppercase tracking-wider text-slate-900">
                    Hoạt động &amp; Lịch trình định kỳ tại {school.name}
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Bên cạnh các giờ học chính khóa, {school.name} thường xuyên tổ chức các buổi
                    giao lưu sân khấu, đánh giá năng lực và khai giảng khóa mới hàng tháng.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {[
                    {
                      icon: <Calendar className="w-5 h-5" />,
                      badge: "Hàng tháng",
                      title: "Tuyển sinh & Khai giảng",
                      desc: "Liên tục mở lớp căn bản và nâng cao cho các khung giờ trong tuần & cuối tuần.",
                    },
                    {
                      icon: <Music className="w-5 h-5" />,
                      badge: "Định kỳ",
                      title: "Biểu diễn & Báo cáo học kỳ",
                      desc: "Sân khấu giao lưu giúp học viên rèn bản lĩnh biểu diễn và chia sẻ thành quả cùng gia đình.",
                    },
                    {
                      icon: <Sparkles className="w-5 h-5" />,
                      badge: "Miễn phí",
                      title: "Đánh giá năng lực & Học thử",
                      desc: "Đăng ký 01 buổi trải nghiệm thực tế cùng giảng viên để nhận lộ trình học phù hợp nhất.",
                    },
                  ].map((item, idx) => (
                    <div
                      key={idx}
                      className="p-5 rounded-sm border border-slate-200 bg-[#F8F9FA] space-y-2.5 flex flex-col justify-between"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`w-9 h-9 rounded-sm ${theme.softBg} ${theme.accentText} inline-flex items-center justify-center`}
                          >
                            {item.icon}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-sm text-[10px] font-extrabold uppercase ${theme.softBg} ${theme.softText}`}
                          >
                            {item.badge}
                          </span>
                        </div>
                        <h3 className="text-sm font-extrabold text-slate-900">{item.title}</h3>
                        <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Lịch trình sự kiện tiêu biểu trong năm (cân bằng bố cục với Sidebar) */}
                <div className="p-6 rounded-sm border border-slate-200 bg-white space-y-4">
                  <div>
                    <div
                      className={`text-[11px] font-extrabold uppercase tracking-widest ${theme.accentText}`}
                    >
                      Nhịp hoạt động thường niên
                    </div>
                    <h3 className="text-base font-extrabold text-slate-900 mt-1">
                      Lộ trình đồng hành &amp; sân khấu biểu diễn qua các học kỳ
                    </h3>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    {[
                      {
                        phase: "Học kỳ I",
                        title: "Khai giảng & Xây nền tảng",
                        detail:
                          "Đánh giá năng lực đầu vào, phân nhóm trình độ và hình thành thói quen luyện tập đều đặn.",
                      },
                      {
                        phase: "Giữa năm",
                        title: "Giao lưu & Đêm nhạc định kỳ",
                        detail:
                          "Sân khấu mini-recital giúp học viên làm quen ánh đèn sân khấu và tăng sự tự tin trước khán giả.",
                      },
                      {
                        phase: "Cuối năm",
                        title: "Báo cáo tổng kết & Chứng chỉ",
                        detail:
                          "Đánh giá tiến bộ toàn diện cùng phụ huynh, trao giấy chứng nhận và định hướng bậc học tiếp theo.",
                      },
                    ].map((stage, idx) => (
                      <div
                        key={idx}
                        className="p-4 rounded-sm bg-[#F8F9FA] border border-slate-200/80 space-y-1.5"
                      >
                        <div className={`text-[11px] font-extrabold uppercase ${theme.accentText}`}>
                          {stage.phase}
                        </div>
                        <div className="text-xs font-extrabold text-slate-900">{stage.title}</div>
                        <p className="text-xs text-slate-600 leading-relaxed">{stage.detail}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-6 rounded-sm border border-slate-200 bg-[#FCFBF7] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-sm font-extrabold text-slate-900">
                      Nhận thông báo lịch khai giảng &amp; sự kiện mới nhất
                    </div>
                    <p className="text-xs text-slate-600">
                      Liên hệ bộ phận giáo vụ {school.name} để cập nhật lịch tuyển sinh và ưu đãi
                      học phí đang áp dụng.
                    </p>
                  </div>
                  <Link
                    href={buildSiteHref(
                      "contact",
                      routeCtx,
                      profile.show_trial_form ? "dang-ky-hoc-thu" : undefined
                    )}
                    className={`inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-sm text-xs font-extrabold uppercase tracking-wider shrink-0 transition ${theme.ctaBtn}`}
                  >
                    <span>{profile.show_trial_form ? "Đăng ký nhận tin" : "Liên hệ ngay"}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                {routeCtx.isPreview && (
                  <div className="p-3.5 rounded-sm bg-amber-50 border border-amber-200 text-xs text-amber-900 font-medium">
                    Mẹo xem trước: Vào{" "}
                    <strong>Quản trị cơ sở ➔ Website Trung Tâm ➔ Tin tức &amp; Sự kiện</strong> để
                    đăng bài viết mới hoặc bấm <strong>Khởi tạo mẫu chuẩn thương mại</strong>.
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="lg:col-span-4 lg:sticky lg:top-16">
            <WebsiteSidebar data={data} theme={theme} activeSection="news" routeCtx={routeCtx} />
          </div>
        </div>
      </section>
    </>
  );
};

/* ============================================================================
 * 4. LIÊN HỆ & ĐĂNG KÝ HỌC THỬ (BRANCH DIRECTORY + MAP + FAQ + TRIAL FORM)
 * ========================================================================== */
interface ContactPageViewProps extends SubpageBaseProps {
  initialProgram?: string;
}

export const ContactPageView: React.FC<ContactPageViewProps> = ({
  data,
  theme,
  routeCtx,
  initialProgram = "",
}) => {
  const { school, branches, profile } = data;
  const primaryPhone = school.phone || branches.find((b) => b.phone)?.phone || "";
  const socialChannels = buildWebsiteSocialChannels(profile);
  const showHoursCard = Boolean(
    profile.working_hours || profile.contact_email || socialChannels.length > 0
  );
  const totalCards = branches.length + (showHoursCard ? 1 : 0);
  const gridCols = totalCards <= 2 ? "md:grid-cols-2" : "md:grid-cols-3";

  return (
    <>
      <SubpageHeroBanner
        title={profile.show_trial_form ? "Liên hệ & Đăng ký học thử" : "Liên hệ trung tâm"}
        breadcrumbLabel="Liên hệ"
        subtitle={`Thông tin hệ thống cơ sở, bản đồ chỉ đường và tư vấn trực tuyến tại ${school.name}`}
        theme={theme}
        routeCtx={routeCtx}
        coverImageUrl={profile.hero_image_url}
      />

      <section className="py-10 sm:py-12 bg-[#F7F8FA]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
          <div className={`grid grid-cols-1 ${gridCols} gap-5`}>
            {branches.map((br, idx) => {
              const branchPhone = br.phone || primaryPhone;
              const directionsUrl = buildBranchDirectionsUrl(br);
              return (
                <div
                  key={br.id}
                  className="p-6 bg-white border border-slate-200 rounded-sm space-y-3 shadow-2xs flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-sm text-[10px] font-extrabold uppercase text-white shrink-0 ${theme.accentBg}`}
                      >
                        {branches.length > 1 ? `Cơ sở ${idx + 1}` : "Trụ sở chính"}
                      </span>
                      <h2 className="text-sm font-extrabold text-slate-900 truncate">{br.name}</h2>
                    </div>
                    <div className="flex items-start gap-2 text-xs text-slate-600 leading-relaxed">
                      <MapPin className="w-4 h-4 mt-0.5 shrink-0 text-slate-400" />
                      <span>
                        {br.address ||
                          "Trụ sở điều hành chính — Liên hệ hotline để được hướng dẫn cơ sở gần nhất"}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    {branchPhone ? (
                      <a
                        href={`tel:${branchPhone.replace(/\s+/g, "")}`}
                        className={`flex items-center gap-1.5 text-xs font-extrabold ${theme.accentText} hover:underline`}
                      >
                        <Phone className="w-3.5 h-3.5 shrink-0" />
                        <span>{branchPhone}</span>
                      </a>
                    ) : (
                      <span />
                    )}
                    {directionsUrl && (
                      <a
                        href={directionsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className={`inline-flex items-center gap-1 text-xs font-bold ${theme.accentText} hover:underline`}
                      >
                        <Navigation className="w-3.5 h-3.5 shrink-0" />
                        <span>Chỉ đường</span>
                      </a>
                    )}
                  </div>
                </div>
              );
            })}

            {showHoursCard && (
              <div className="p-6 bg-white border border-slate-200 rounded-sm space-y-3 shadow-2xs">
                <div className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
                  Giờ làm việc &amp; Hỗ trợ
                </div>
                {profile.working_hours && (
                  <div className="flex items-start gap-2 text-xs text-slate-600">
                    <Clock className={`w-4 h-4 shrink-0 mt-0.5 ${theme.accentText}`} />
                    <span>{profile.working_hours}</span>
                  </div>
                )}
                {profile.contact_email && (
                  <a
                    href={`mailto:${profile.contact_email}`}
                    className="flex items-center gap-2 text-xs font-semibold text-slate-700 hover:underline"
                  >
                    <Mail className={`w-4 h-4 shrink-0 ${theme.accentText}`} />
                    <span>{profile.contact_email}</span>
                  </a>
                )}
                {socialChannels.length > 0 && (
                  <div className="pt-2 border-t border-slate-100 space-y-2">
                    <div className="text-[11px] font-bold text-slate-500">Kênh kết nối</div>
                    <WebsiteSocialLogoList channels={socialChannels} variant="compact" />
                  </div>
                )}
              </div>
            )}
          </div>

          <BranchGoogleMapsPanel
            branches={branches}
            orgFallbackMapUrl={profile.map_embed_url}
            schoolName={school.name}
            primaryPhone={primaryPhone}
            theme={theme}
          />
        </div>
      </section>

      <TrialRegistrationSection
        data={data}
        theme={theme}
        preselectedProgram={initialProgram}
        showFaq
      />
    </>
  );
};
