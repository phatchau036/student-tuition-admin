/**
 * admin-site-helpers.ts — Chuẩn hóa payload CMS Website & khởi tạo bộ dữ liệu mẫu chuẩn thương mại.
 */
import type { Client } from "@libsql/client";
import { slugifyVi } from "@/lib/domainScope";
import {
  buildDefaultAboutContent,
  buildDefaultCoreValues,
  buildDefaultDifferentiators,
  buildDefaultFaqs,
  buildDefaultMission,
  buildDefaultPillars,
  buildDefaultStats,
  buildDefaultVision,
} from "@/lib/websiteDefaults";
import type { WebsiteSiteSection, WebsiteValueBadgeColor } from "@/types/website";

const VALID_VALUE_COLORS = new Set<WebsiteValueBadgeColor>([
  "crimson",
  "amber",
  "sky",
  "charcoal",
  "emerald",
  "indigo",
]);

const VALID_SECTIONS = new Set<WebsiteSiteSection>([
  "home",
  "about",
  "programs",
  "teachers",
  "news",
  "contact",
]);

const SAFE_LOCAL_MEDIA_RE = /^\/api\/site\/media\/[a-zA-Z0-9_%.-]+\/[a-zA-Z0-9_%.-]+$/;
const SAFE_ANCHOR_RE = /^#[a-zA-Z0-9_-]{1,80}$/;
const SAFE_RELATIVE_PATH_RE = /^\/(?![/\\])[^\s"'<>]{0,240}$/;

function parseSafeHttpUrl(raw: string): string {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return "";
    if (parsed.username || parsed.password) return "";
    return parsed.toString().slice(0, 500);
  } catch {
    return "";
  }
}

/** Chỉ cho phép URL ảnh nội bộ `/api/site/media/...` hoặc URL `http(s)://` hợp lệ (chặn `//evil.com` & `/\`). */
export function cleanSiteUrl(value: unknown): string {
  const s = String(value || "").trim();
  if (!s) return "";
  if (SAFE_LOCAL_MEDIA_RE.test(s)) return s.slice(0, 500);
  return parseSafeHttpUrl(s);
}

/** Chỉ cho phép URL ngoài `http(s)://` hợp lệ cho link mạng xã hội / video. */
export function cleanExternalUrl(value: unknown): string {
  const s = String(value || "").trim();
  if (!s) return "";
  return parseSafeHttpUrl(s);
}

/** Cho phép `#anchor`, đường dẫn tương đối an toàn `/chuong-trinh` (chặn `//`, `/\`) hoặc `http(s)://` cho CTA slide. */
export function cleanSiteHref(value: unknown): string {
  const s = String(value || "").trim();
  if (!s) return "";
  if (SAFE_ANCHOR_RE.test(s)) return s;
  if (SAFE_RELATIVE_PATH_RE.test(s)) return s;
  return parseSafeHttpUrl(s);
}

export function cleanMapEmbedUrl(value: unknown): string {
  const raw = String(value || "").trim();
  if (!raw) return "";
  const iframeSrcMatch = /src=["'](https:\/\/[^"']+)["']/i.exec(raw);
  const candidate = iframeSrcMatch ? iframeSrcMatch[1] : raw;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "https:") return "";
    if (parsed.username || parsed.password) return "";
    const host = parsed.hostname.toLowerCase();
    const isGoogleMaps =
      host === "maps.google.com" ||
      ((host === "google.com" || host === "www.google.com") &&
        parsed.pathname.toLowerCase().startsWith("/maps"));
    if (!isGoogleMaps) return "";
    return parsed.toString().slice(0, 1000);
  } catch {
    return "";
  }
}

export function sanitizeStats(raw: unknown): string {
  if (!Array.isArray(raw)) return "[]";
  return JSON.stringify(
    raw
      .slice(0, 6)
      .map((s: { label?: unknown; value?: unknown }) => ({
        label: String(s?.label || "")
          .trim()
          .slice(0, 60),
        value: String(s?.value || "")
          .trim()
          .slice(0, 30),
      }))
      .filter((s) => s.label && s.value)
  );
}

export function sanitizeGallery(raw: unknown): string {
  if (!Array.isArray(raw)) return "[]";
  return JSON.stringify(
    raw
      .slice(0, 16)
      .map((g: { url?: unknown; caption?: unknown }) => ({
        url: cleanSiteUrl(g?.url),
        caption: String(g?.caption || "")
          .trim()
          .slice(0, 120),
      }))
      .filter((g) => Boolean(g.url))
  );
}

export function sanitizeTestimonials(raw: unknown): string {
  if (!Array.isArray(raw)) return "[]";
  return JSON.stringify(
    raw
      .slice(0, 12)
      .map(
        (t: {
          title?: unknown;
          author?: unknown;
          role?: unknown;
          content?: unknown;
          rating?: unknown;
          avatar_url?: unknown;
        }) => ({
          title: String(t?.title || "")
            .trim()
            .slice(0, 80),
          author: String(t?.author || "")
            .trim()
            .slice(0, 80),
          role: String(t?.role || "")
            .trim()
            .slice(0, 80),
          content: String(t?.content || "")
            .trim()
            .slice(0, 500),
          rating: Math.min(5, Math.max(1, Number(t?.rating || 5))),
          avatar_url: cleanSiteUrl(t?.avatar_url),
        })
      )
      .filter((t) => t.author && t.content)
  );
}

export function sanitizeHeroSlides(raw: unknown): string {
  if (!Array.isArray(raw)) return "[]";
  return JSON.stringify(
    raw
      .slice(0, 6)
      .map(
        (s: {
          image_url?: unknown;
          title?: unknown;
          subtitle?: unknown;
          cta_label?: unknown;
          cta_href?: unknown;
        }) => ({
          image_url: cleanSiteUrl(s?.image_url),
          title: String(s?.title || "")
            .trim()
            .slice(0, 140),
          subtitle: String(s?.subtitle || "")
            .trim()
            .slice(0, 320),
          cta_label: String(s?.cta_label || "")
            .trim()
            .slice(0, 40),
          cta_href: cleanSiteHref(s?.cta_href),
        })
      )
      .filter((s) => s.image_url || s.title || s.subtitle)
  );
}

export function sanitizeCoreValues(raw: unknown): string {
  if (!Array.isArray(raw)) return "[]";
  return JSON.stringify(
    raw
      .slice(0, 6)
      .map((v: { title?: unknown; description?: unknown; color?: unknown }) => {
        const c = String(v?.color || "crimson")
          .trim()
          .toLowerCase() as WebsiteValueBadgeColor;
        return {
          title: String(v?.title || "")
            .trim()
            .slice(0, 40),
          description: String(v?.description || "")
            .trim()
            .slice(0, 320),
          color: VALID_VALUE_COLORS.has(c) ? c : "crimson",
        };
      })
      .filter((v) => v.title)
  );
}

export function sanitizePillars(raw: unknown): string {
  if (!Array.isArray(raw)) return "[]";
  return JSON.stringify(
    raw
      .slice(0, 4)
      .map((p: { title?: unknown; description?: unknown; target_section?: unknown }) => {
        const sec = String(p?.target_section || "programs")
          .trim()
          .toLowerCase() as WebsiteSiteSection;
        return {
          title: String(p?.title || "")
            .trim()
            .slice(0, 80),
          description: String(p?.description || "")
            .trim()
            .slice(0, 260),
          target_section: VALID_SECTIONS.has(sec) ? sec : "programs",
        };
      })
      .filter((p) => p.title && p.description)
  );
}

export function sanitizeDifferentiators(raw: unknown): string {
  if (!Array.isArray(raw)) return "[]";
  return JSON.stringify(
    raw
      .slice(0, 8)
      .map((d: { icon?: unknown; title?: unknown; description?: unknown }) => ({
        icon: String(d?.icon || "book")
          .trim()
          .slice(0, 30),
        title: String(d?.title || "")
          .trim()
          .slice(0, 80),
        description: String(d?.description || "")
          .trim()
          .slice(0, 260),
      }))
      .filter((d) => d.title && d.description)
  );
}

export function sanitizeFaqs(raw: unknown): string {
  if (!Array.isArray(raw)) return "[]";
  return JSON.stringify(
    raw
      .slice(0, 12)
      .map((f: { question?: unknown; answer?: unknown }) => ({
        question: String(f?.question || "")
          .trim()
          .slice(0, 220),
        answer: String(f?.answer || "")
          .trim()
          .slice(0, 900),
      }))
      .filter((f) => f.question && f.answer)
  );
}

/**
 * Khởi tạo nhanh bộ khung nội dung thương mại chuẩn trường học dựa trên môn học & chi nhánh thật
 * của trung tâm — KHÔNG ghi đè chương trình hay bài viết đã có sẵn.
 */
export async function seedCommercialTemplateForOrg(
  db: Client,
  rootId: string,
  orgSchoolIds: string[],
  schoolName: string
): Promise<{ programsCreated: number; postsCreated: number }> {
  const placeholders = orgSchoolIds.map(() => "?").join(",");
  const [subjectsRes, existingProgRes, existingPostRes, teachersRes, profileRes] =
    await Promise.all([
      db.execute({
        sql: `SELECT DISTINCT name FROM subjects
              WHERE COALESCE(NULLIF(school_id, ''), 'school-default') IN (${placeholders})
              ORDER BY name ASC LIMIT 8`,
        args: orgSchoolIds,
      }),
      db.execute({
        sql: "SELECT COUNT(*) as c FROM school_programs WHERE school_id = ?",
        args: [rootId],
      }),
      db.execute({
        sql: "SELECT COUNT(*) as c FROM school_posts WHERE school_id = ?",
        args: [rootId],
      }),
      db.execute({
        sql: `SELECT COUNT(*) as c FROM teachers
              WHERE COALESCE(NULLIF(school_id, ''), 'school-default') IN (${placeholders})
                AND COALESCE(is_active, 1) = 1`,
        args: orgSchoolIds,
      }),
      db.execute({
        sql: "SELECT * FROM school_site_profiles WHERE school_id = ? LIMIT 1",
        args: [rootId],
      }),
    ]);

  const subjectNames = subjectsRes.rows.map((r) => String(r.name || "").trim()).filter(Boolean);
  const teacherCount = Number(teachersRes.rows[0]?.c || 0);
  const pRow = profileRes.rows[0];

  const defaultTestimonials = [
    {
      title: "Chuyên nghiệp — Tận tâm",
      author: "Chị Minh Hằng",
      role: "Phụ huynh học viên theo học 2 năm",
      content: `Tôi cảm nhận rõ sự tận tâm của thầy cô tại ${schoolName}. Con rất hào hứng mỗi buổi đi học, tiến bộ rõ rệt và tự tin biểu diễn trên sân khấu.`,
      rating: 5,
    },
    {
      title: "Minh bạch & Thuận tiện",
      author: "Anh Quốc Huy",
      role: "Phụ huynh học viên",
      content:
        "Lịch học linh hoạt, đặc biệt là Cổng Phụ Huynh theo dõi nhận xét sau từng buổi và báo nghỉ — xếp lịch bù rất rõ ràng, chuyên nghiệp.",
      rating: 5,
    },
  ];

  const hasNonEmptyArray = (raw: unknown): boolean => {
    if (!raw) return false;
    try {
      const parsed = JSON.parse(String(raw));
      return Array.isArray(parsed) && parsed.length > 0;
    } catch {
      return false;
    }
  };

  const statsJson = hasNonEmptyArray(pRow?.stats_json)
    ? String(pRow.stats_json)
    : JSON.stringify(buildDefaultStats(orgSchoolIds.length, teacherCount));
  const testimonialsJson = hasNonEmptyArray(pRow?.testimonials_json)
    ? String(pRow.testimonials_json)
    : JSON.stringify(defaultTestimonials);

  await db.execute({
    sql: `INSERT INTO school_site_profiles (
            school_id, tagline, announcement_text, disciplines_bar, hero_title, hero_subtitle,
            theme_color, about_title, about_content, mission_text, vision_text,
            core_values_json, pillars_json, differentiators_json,
            philosophy_quote, philosophy_author, promo_banner_text,
            consult_banner_title, consult_banner_note, faqs_json,
            stats_json, testimonials_json, working_hours, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
          ON CONFLICT(school_id) DO UPDATE SET
            tagline = CASE WHEN TRIM(COALESCE(tagline, '')) = '' THEN excluded.tagline ELSE tagline END,
            announcement_text = CASE WHEN TRIM(COALESCE(announcement_text, '')) = '' THEN excluded.announcement_text ELSE announcement_text END,
            disciplines_bar = CASE WHEN TRIM(COALESCE(disciplines_bar, '')) = '' THEN excluded.disciplines_bar ELSE disciplines_bar END,
            hero_title = CASE WHEN TRIM(COALESCE(hero_title, '')) = '' THEN excluded.hero_title ELSE hero_title END,
            hero_subtitle = CASE WHEN TRIM(COALESCE(hero_subtitle, '')) = '' THEN excluded.hero_subtitle ELSE hero_subtitle END,
            about_title = CASE WHEN TRIM(COALESCE(about_title, '')) = '' THEN excluded.about_title ELSE about_title END,
            about_content = CASE WHEN TRIM(COALESCE(about_content, '')) = '' THEN excluded.about_content ELSE about_content END,
            mission_text = CASE WHEN TRIM(COALESCE(mission_text, '')) = '' THEN excluded.mission_text ELSE mission_text END,
            vision_text = CASE WHEN TRIM(COALESCE(vision_text, '')) = '' THEN excluded.vision_text ELSE vision_text END,
            core_values_json = CASE WHEN TRIM(COALESCE(core_values_json, '')) IN ('', '[]') THEN excluded.core_values_json ELSE core_values_json END,
            pillars_json = CASE WHEN TRIM(COALESCE(pillars_json, '')) IN ('', '[]') THEN excluded.pillars_json ELSE pillars_json END,
            differentiators_json = CASE WHEN TRIM(COALESCE(differentiators_json, '')) IN ('', '[]') THEN excluded.differentiators_json ELSE differentiators_json END,
            philosophy_quote = CASE WHEN TRIM(COALESCE(philosophy_quote, '')) = '' THEN excluded.philosophy_quote ELSE philosophy_quote END,
            philosophy_author = CASE WHEN TRIM(COALESCE(philosophy_author, '')) = '' THEN excluded.philosophy_author ELSE philosophy_author END,
            promo_banner_text = CASE WHEN TRIM(COALESCE(promo_banner_text, '')) = '' THEN excluded.promo_banner_text ELSE promo_banner_text END,
            consult_banner_title = CASE WHEN TRIM(COALESCE(consult_banner_title, '')) = '' THEN excluded.consult_banner_title ELSE consult_banner_title END,
            consult_banner_note = CASE WHEN TRIM(COALESCE(consult_banner_note, '')) = '' THEN excluded.consult_banner_note ELSE consult_banner_note END,
            faqs_json = CASE WHEN TRIM(COALESCE(faqs_json, '')) IN ('', '[]') THEN excluded.faqs_json ELSE faqs_json END,
            stats_json = excluded.stats_json,
            testimonials_json = excluded.testimonials_json,
            working_hours = CASE WHEN TRIM(COALESCE(working_hours, '')) = '' THEN excluded.working_hours ELSE working_hours END,
            updated_at = CURRENT_TIMESTAMP`,
    args: [
      rootId,
      "Nơi ươm mầm tài năng & phát triển toàn diện",
      `Chào mừng Quý phụ huynh & học viên đến với ${schoolName}!`,
      subjectNames.length > 0 ? subjectNames.map((s) => s.toUpperCase()).join("  ·  ") : "",
      `Phát triển tài năng cùng ${schoolName}`,
      "Môi trường đào tạo chuẩn mực, lộ trình cá nhân hóa theo năng lực cùng đội ngũ giảng viên giàu kinh nghiệm và tận tâm.",
      "emerald",
      `Giới thiệu về ${schoolName}`,
      buildDefaultAboutContent(schoolName),
      buildDefaultMission(schoolName),
      buildDefaultVision(schoolName),
      JSON.stringify(buildDefaultCoreValues()),
      JSON.stringify(buildDefaultPillars()),
      JSON.stringify(buildDefaultDifferentiators(schoolName)),
      "Giáo dục tận tâm hôm nay là nền tảng tỏa sáng ngày mai!",
      schoolName,
      "Đăng ký buổi học thử & kiểm tra năng lực đầu vào MIỄN PHÍ — Ưu đãi học phí đặc biệt khi đăng ký theo khóa!",
      `ĐĂNG KÝ NHẬN TƯ VẤN LỘ TRÌNH HỌC TỪ BỘ PHẬN GIÁO VỤ ${schoolName.toUpperCase()}`,
      "Quý phụ huynh vui lòng để lại SĐT bên dưới, bộ phận giáo vụ sẽ liên hệ tư vấn lịch học phù hợp trong vòng 15 phút!",
      JSON.stringify(buildDefaultFaqs(schoolName)),
      statsJson,
      testimonialsJson,
      "Thứ 2 - Chủ Nhật: 08:00 - 20:30",
    ],
  });

  let programsCreated = 0;
  if (Number(existingProgRes.rows[0]?.c || 0) === 0) {
    const starterNames =
      subjectNames.length > 0
        ? subjectNames.slice(0, 6)
        : ["Chương trình Căn bản Thiếu nhi", "Chương trình Nâng cao & Luyện thi", "Lớp Kèm 1-1"];
    for (let i = 0; i < starterNames.length; i++) {
      const title = starterNames[i];
      const progId = `prog-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 5)}`;
      await db.execute({
        sql: `INSERT INTO school_programs (
                id, school_id, title, subtitle, description, target_audience, duration_text,
                tuition_text, badge, highlights_json, sort_order, is_published
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        args: [
          progId,
          rootId,
          title,
          `Lộ trình đào tạo ${title} bài bản từ căn bản đến nâng cao`,
          `Chương trình ${title} tại ${schoolName} được thiết kế khoa học theo độ tuổi và năng lực thực tế của từng học viên. Học viên được rèn luyện nền tảng vững chắc, thực hành trực tiếp trên lớp và tham gia đánh giá — biểu diễn định kỳ.`,
          "Từ 5 tuổi trở lên & Người lớn",
          "2 buổi / tuần (linh hoạt ca)",
          "Liên hệ tư vấn học phí",
          i === 0 ? "Phổ biến nhất" : "Tuyển sinh",
          JSON.stringify([
            "Giáo trình phân cấp chuẩn mực theo năng lực",
            "Sĩ số tinh gọn, giảng viên theo sát từng học viên",
            "Hỗ trợ xếp lịch học bù & theo dõi qua Cổng Phụ Huynh",
          ]),
          i + 1,
        ],
      });
      programsCreated++;
    }
  }

  let postsCreated = 0;
  if (Number(existingPostRes.rows[0]?.c || 0) === 0) {
    const today = new Date().toISOString().slice(0, 10);
    const starterPosts = [
      {
        title: `Thông báo Tuyển sinh & Tặng buổi học thử miễn phí tại ${schoolName}`,
        category: "enrollment",
        summary: `Chính thức mở đăng ký các lớp khai giảng tháng mới cùng ưu đãi học phí và buổi kiểm tra năng lực đầu vào hoàn toàn miễn phí.`,
        content: `Kính gửi Quý phụ huynh và các em học viên,\n\n${schoolName} trân trọng thông báo tuyển sinh các lớp học mới với lịch học linh hoạt trong tuần và cuối tuần.\n\nQuyền lợi khi đăng ký trong tháng này:\n• Miễn phí 01 buổi học thử & đánh giá năng lực đầu vào cùng giảng viên.\n• Tư vấn lộ trình cá nhân hóa theo độ tuổi và mục tiêu của từng học viên.\n• Theo dõi lịch học, nhận xét giảng viên và xếp lịch học bù trực tuyến qua Cổng Phụ Huynh.\n\nQuý phụ huynh vui lòng đăng ký trực tiếp tại mục Đăng ký học thử trên Website hoặc gọi Hotline để được hỗ trợ nhanh nhất!`,
        is_pinned: 1,
      },
      {
        title: `Phương pháp giúp trẻ duy trì hứng thú và tiến bộ bền vững mỗi tuần`,
        category: "news",
        summary: `Những gợi ý thiết thực từ đội ngũ giảng viên ${schoolName} giúp phụ huynh đồng hành hiệu quả cùng con tại nhà.`,
        content: `Để trẻ yêu thích việc học và tiến bộ đều đặn, sự phối hợp giữa trung tâm và gia đình đóng vai trò vô cùng quan trọng.\n\n1. Tạo khung giờ luyện tập ngắn nhưng đều đặn (15–20 phút mỗi ngày).\n2. Ghi nhận từng tiến bộ nhỏ và khích lệ thay vì tạo áp lực thành tích.\n3. Theo dõi nhận xét sau mỗi buổi học của giảng viên trên Cổng Phụ Huynh để kịp thời hỗ trợ con.\n\nĐội ngũ ${schoolName} luôn sẵn sàng đồng hành cùng gia đình trên hành trình phát triển tài năng của bé!`,
        is_pinned: 0,
      },
    ];

    for (let i = 0; i < starterPosts.length; i++) {
      const p = starterPosts[i];
      const postId = `post-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 5)}`;
      const slug = `${slugifyVi(p.title, "tin-tuc")}-${Date.now().toString().slice(-3)}${i}`;
      await db.execute({
        sql: `INSERT INTO school_posts (
                id, school_id, slug, title, summary, content, category,
                event_date, event_location, is_pinned, is_published
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        args: [
          postId,
          rootId,
          slug,
          p.title,
          p.summary,
          p.content,
          p.category,
          today,
          schoolName,
          p.is_pinned,
        ],
      });
      postsCreated++;
    }
  }

  return { programsCreated, postsCreated };
}
