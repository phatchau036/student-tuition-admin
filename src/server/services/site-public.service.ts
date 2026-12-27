/**
 * site-public.service.ts — Truy vấn dữ liệu công khai cho Website Giới Thiệu Trung Tâm chuẩn thương mại
 * (dùng chung cho Server Components SSR ở `/`, `/ve-chung-toi`, `/chuong-trinh`, `/doi-ngu-giao-vien`,
 * `/tin-tuc`, `/tin-tuc/[slug]`, `/lien-he`, `/truong/[slug]` và API `/api/site/public`).
 */
import { NextResponse } from "next/server";
import { getDb, initDb } from "@/lib/db";
import { getOrgSchoolScope, isRootPortalHost, resolveSchoolIdByHost } from "@/lib/authHelper";
import { getErrorMessage } from "@/lib/errors";
import {
  buildDefaultAboutContent,
  buildDefaultCoreValues,
  buildDefaultDifferentiators,
  buildDefaultFaqs,
  buildDefaultMission,
  buildDefaultPillars,
  buildDefaultVision,
} from "@/lib/websiteDefaults";
import type {
  PublicSchoolBranch,
  PublicSchoolSummary,
  PublicSchoolWebsiteData,
  SchoolPostItem,
  SchoolProgramItem,
  SchoolPublicTeacher,
  SchoolSiteProfile,
  WebsiteCoreValue,
  WebsiteDifferentiatorItem,
  WebsiteFaqItem,
  WebsiteGalleryItem,
  WebsiteHeroSlide,
  WebsitePillarItem,
  WebsitePostCategory,
  WebsiteStatItem,
  WebsiteTestimonialItem,
  WebsiteThemeColor,
} from "@/types/website";

const VALID_THEMES = new Set<WebsiteThemeColor>([
  "indigo",
  "emerald",
  "rose",
  "amber",
  "sky",
  "violet",
]);

const VALID_POST_CATEGORIES = new Set<WebsitePostCategory>([
  "event",
  "news",
  "enrollment",
  "recital",
  "notice",
]);

function safeJsonArray<T>(raw: unknown): T[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(String(raw));
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function safeDecodeURIComponent(raw: unknown): string | null {
  try {
    return decodeURIComponent(String(raw || ""));
  } catch {
    return null;
  }
}

function hasExplicitJsonArray(raw: unknown): boolean {
  if (raw === null || raw === undefined) return false;
  return String(raw).trim().startsWith("[");
}

export function normalizeThemeColor(val: unknown): WebsiteThemeColor {
  const s = String(val || "emerald")
    .trim()
    .toLowerCase() as WebsiteThemeColor;
  return VALID_THEMES.has(s) ? s : "emerald";
}

export function normalizePostCategory(val: unknown): WebsitePostCategory {
  const s = String(val || "event")
    .trim()
    .toLowerCase() as WebsitePostCategory;
  return VALID_POST_CATEGORIES.has(s) ? s : "event";
}

/** Chuẩn hóa slug công khai của trung tâm từ subdomain hoặc code. */
export function buildSchoolSiteSlug(row: {
  id?: unknown;
  subdomain?: unknown;
  code?: unknown;
}): string {
  const sub = String(row.subdomain || "")
    .trim()
    .toLowerCase();
  if (sub) return sub;
  const code = String(row.code || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-");
  return code || String(row.id || "school-default");
}

/** Tìm `rootSchoolId` theo slug (`subdomain`, `code`, hoặc `id`) cho trang `/truong/[slug]`. */
export async function resolveSchoolIdBySiteSlug(slug: string): Promise<string | null> {
  const decoded = safeDecodeURIComponent(slug);
  if (decoded === null) return null;
  const clean = decoded.trim().toLowerCase();
  if (!clean) return null;
  await initDb();
  const db = getDb();
  const res = await db.execute({
    sql: `SELECT id FROM schools
          WHERE LOWER(TRIM(subdomain)) = ?
             OR LOWER(TRIM(code)) = ?
             OR LOWER(id) = ?
          ORDER BY CASE WHEN parent_school_id IS NULL OR parent_school_id = '' THEN 0 ELSE 1 END
          LIMIT 1`,
    args: [clean, clean, clean],
  });
  if (res.rows.length === 0) return null;
  const org = await getOrgSchoolScope(db, String(res.rows[0].id));
  return org.rootSchoolId;
}

/** Tải toàn bộ dữ liệu công khai Website của 1 tổ chức (tự gom tất cả chi nhánh cùng `parent_school_id`). */
export async function loadPublicSchoolWebsite(
  schoolId: string,
  options?: { includeUnpublished?: boolean }
): Promise<PublicSchoolWebsiteData | null> {
  await initDb();
  const db = getDb();
  const org = await getOrgSchoolScope(db, schoolId);
  const rootId = org.rootSchoolId;
  const placeholders = org.schoolIds.map(() => "?").join(",");

  const branchesRes = await db.execute({
    sql: `SELECT id, name, code, address, phone, COALESCE(map_embed_url, '') as map_embed_url, domain, subdomain, parent_school_id,
                 COALESCE(website_enabled, 0) as website_enabled
          FROM schools
          WHERE id IN (${placeholders})
          ORDER BY CASE WHEN id = ? THEN 0 ELSE 1 END, created_at ASC`,
    args: [...org.schoolIds, rootId],
  });

  if (branchesRes.rows.length === 0) return null;
  const rootRow = branchesRes.rows.find((r) => String(r.id) === rootId) || branchesRes.rows[0];

  const branches: PublicSchoolBranch[] = branchesRes.rows.map((r) => ({
    id: String(r.id),
    name: String(r.name || ""),
    code: String(r.code || ""),
    address: String(r.address || ""),
    phone: String(r.phone || ""),
    map_embed_url: String(r.map_embed_url || ""),
    is_root: String(r.id) === rootId,
  }));

  const websiteEnabled = branchesRes.rows.some((r) => Number(r.website_enabled || 0) === 1);
  const schoolName = String(rootRow.name || "Trung Tâm Đào Tạo");
  const school: PublicSchoolSummary = {
    id: rootId,
    name: schoolName,
    code: String(rootRow.code || ""),
    address: String(rootRow.address || ""),
    phone: String(rootRow.phone || ""),
    domain: String(rootRow.domain || ""),
    subdomain: String(rootRow.subdomain || ""),
    website_enabled: websiteEnabled,
    site_slug: buildSchoolSiteSlug({
      id: rootRow.id,
      subdomain: rootRow.subdomain,
      code: rootRow.code,
    }),
  };

  const [profileRes, programsRes, teachersRes, postsRes, subjectsRes] = await Promise.all([
    db.execute({
      sql: "SELECT * FROM school_site_profiles WHERE school_id = ? LIMIT 1",
      args: [rootId],
    }),
    db.execute({
      sql: `SELECT * FROM school_programs
            WHERE school_id = ? ${options?.includeUnpublished ? "" : "AND COALESCE(is_published, 1) = 1"}
            ORDER BY sort_order ASC, created_at DESC`,
      args: [rootId],
    }),
    db.execute({
      sql: `SELECT t.id, t.school_id, t.name, t.specialty, t.color,
                   t.avatar_url, t.public_title, t.public_bio,
                   COALESCE(t.show_on_website, 0) as show_on_website,
                   COALESCE(t.website_sort_order, 0) as website_sort_order,
                   s.name as school_name
            FROM teachers t
            LEFT JOIN schools s ON t.school_id = s.id
            WHERE COALESCE(NULLIF(t.school_id, ''), 'school-default') IN (${placeholders})
              AND COALESCE(t.is_active, 1) = 1
              ${options?.includeUnpublished ? "" : "AND COALESCE(t.show_on_website, 0) = 1"}
            ORDER BY COALESCE(t.website_sort_order, 0) ASC, t.name ASC`,
      args: org.schoolIds,
    }),
    db.execute({
      sql: `SELECT * FROM school_posts
            WHERE school_id = ? ${options?.includeUnpublished ? "" : "AND COALESCE(is_published, 1) = 1"}
            ORDER BY COALESCE(is_pinned, 0) DESC, created_at DESC`,
      args: [rootId],
    }),
    db.execute({
      sql: `SELECT DISTINCT name FROM subjects
            WHERE COALESCE(NULLIF(school_id, ''), 'school-default') IN (${placeholders})
            ORDER BY name ASC LIMIT 12`,
      args: org.schoolIds,
    }),
  ]);

  const subjects = subjectsRes.rows.map((r) => String(r.name || "").trim()).filter(Boolean);
  const pRow = profileRes.rows[0];

  const storedCoreValues = safeJsonArray<WebsiteCoreValue>(pRow?.core_values_json);
  const storedPillars = safeJsonArray<WebsitePillarItem>(pRow?.pillars_json);
  const storedDiffs = safeJsonArray<WebsiteDifferentiatorItem>(pRow?.differentiators_json);
  const storedFaqs = safeJsonArray<WebsiteFaqItem>(pRow?.faqs_json);

  const profile: SchoolSiteProfile = {
    school_id: rootId,
    tagline: String(pRow?.tagline || "Nơi ươm mầm tài năng & phát triển toàn diện"),
    announcement_text: String(
      pRow?.announcement_text || `Chào mừng Quý phụ huynh & học viên đến với ${schoolName}!`
    ),
    disciplines_bar: String(pRow?.disciplines_bar || ""),
    hero_title: String(pRow?.hero_title || `Phát triển tài năng cùng ${schoolName}`),
    hero_subtitle: String(
      pRow?.hero_subtitle ||
        "Môi trường đào tạo chuẩn mực, lộ trình cá nhân hóa theo năng lực cùng đội ngũ giảng viên giàu kinh nghiệm và tận tâm."
    ),
    hero_image_url: String(pRow?.hero_image_url || ""),
    hero_slides: safeJsonArray<WebsiteHeroSlide>(pRow?.hero_slides_json),
    logo_url: String(pRow?.logo_url || ""),
    theme_color: normalizeThemeColor(pRow?.theme_color || "emerald"),
    about_title: String(pRow?.about_title || `Giới thiệu về ${schoolName}`),
    about_content: String(pRow?.about_content || buildDefaultAboutContent(schoolName)),
    about_image_url: String(pRow?.about_image_url || ""),
    about_secondary_image_url: String(pRow?.about_secondary_image_url || ""),
    mission_text: String(pRow?.mission_text || buildDefaultMission(schoolName)),
    vision_text: String(pRow?.vision_text || buildDefaultVision(schoolName)),
    core_values:
      storedCoreValues.length > 0 || (pRow && hasExplicitJsonArray(pRow.core_values_json))
        ? storedCoreValues
        : buildDefaultCoreValues(),
    pillars:
      storedPillars.length > 0 || (pRow && hasExplicitJsonArray(pRow.pillars_json))
        ? storedPillars
        : buildDefaultPillars(),
    differentiators:
      storedDiffs.length > 0 || (pRow && hasExplicitJsonArray(pRow.differentiators_json))
        ? storedDiffs
        : buildDefaultDifferentiators(schoolName),
    philosophy_quote: String(
      pRow?.philosophy_quote || "Giáo dục tận tâm hôm nay là nền tảng tỏa sáng ngày mai!"
    ),
    philosophy_author: String(pRow?.philosophy_author || schoolName),
    promo_banner_text: String(
      pRow?.promo_banner_text ||
        "Đăng ký buổi học thử & kiểm tra năng lực đầu vào MIỄN PHÍ — Nhiều ưu đãi học phí hấp dẫn cho học viên mới!"
    ),
    consult_banner_title: String(
      pRow?.consult_banner_title ||
        `ĐĂNG KÝ NHẬN TƯ VẤN LỘ TRÌNH HỌC TỪ BỘ PHẬN GIÁO VỤ ${schoolName.toUpperCase()}`
    ),
    consult_banner_note: String(
      pRow?.consult_banner_note ||
        "Để lại thông tin để bộ phận giáo vụ liên hệ tư vấn môn học, lịch học phù hợp và sắp xếp buổi học thử miễn phí!"
    ),
    faqs:
      storedFaqs.length > 0 || (pRow && hasExplicitJsonArray(pRow.faqs_json))
        ? storedFaqs
        : buildDefaultFaqs(schoolName),
    stats: safeJsonArray<WebsiteStatItem>(pRow?.stats_json),
    gallery: safeJsonArray<WebsiteGalleryItem>(pRow?.gallery_json),
    testimonials: safeJsonArray<WebsiteTestimonialItem>(pRow?.testimonials_json),
    contact_email: String(pRow?.contact_email || ""),
    facebook_url: String(pRow?.facebook_url || ""),
    zalo_url: String(pRow?.zalo_url || ""),
    youtube_url: String(pRow?.youtube_url || ""),
    tiktok_url: String(pRow?.tiktok_url || ""),
    map_embed_url: String(pRow?.map_embed_url || ""),
    working_hours: String(pRow?.working_hours || "Thứ 2 - Chủ Nhật: 08:00 - 20:30"),
    show_programs: pRow ? Number(pRow.show_programs ?? 1) === 1 : true,
    show_teachers: pRow ? Number(pRow.show_teachers ?? 1) === 1 : true,
    show_events: pRow ? Number(pRow.show_events ?? 1) === 1 : true,
    show_gallery: pRow ? Number(pRow.show_gallery ?? 1) === 1 : true,
    show_testimonials: pRow ? Number(pRow.show_testimonials ?? 1) === 1 : true,
    show_trial_form: pRow ? Number(pRow.show_trial_form ?? 1) === 1 : true,
    updated_at: pRow?.updated_at ? String(pRow.updated_at) : undefined,
  };

  const programs: SchoolProgramItem[] = programsRes.rows.map((r) => ({
    id: String(r.id),
    school_id: String(r.school_id),
    title: String(r.title || ""),
    subtitle: String(r.subtitle || ""),
    description: String(r.description || ""),
    target_audience: String(r.target_audience || ""),
    duration_text: String(r.duration_text || ""),
    tuition_text: String(r.tuition_text || ""),
    image_url: String(r.image_url || ""),
    badge: String(r.badge || ""),
    highlights: safeJsonArray<string>(r.highlights_json),
    sort_order: Number(r.sort_order || 0),
    is_published: Number(r.is_published ?? 1) === 1,
    created_at: r.created_at ? String(r.created_at) : undefined,
  }));

  const teachers: SchoolPublicTeacher[] = teachersRes.rows.map((r) => ({
    id: String(r.id),
    school_id: String(r.school_id || rootId),
    school_name: r.school_name ? String(r.school_name) : undefined,
    name: String(r.name || ""),
    specialty: String(r.specialty || ""),
    color: String(r.color || "indigo"),
    avatar_url: String(r.avatar_url || ""),
    public_title: String(r.public_title || ""),
    public_bio: String(r.public_bio || ""),
    show_on_website: Number(r.show_on_website || 0) === 1,
    website_sort_order: Number(r.website_sort_order || 0),
  }));

  const posts: SchoolPostItem[] = postsRes.rows.map((r) => ({
    id: String(r.id),
    school_id: String(r.school_id),
    slug: String(r.slug || ""),
    title: String(r.title || ""),
    summary: String(r.summary || ""),
    content: String(r.content || ""),
    category: normalizePostCategory(r.category),
    cover_image_url: String(r.cover_image_url || ""),
    event_date: String(r.event_date || ""),
    event_location: String(r.event_location || ""),
    video_url: String(r.video_url || ""),
    is_pinned: Number(r.is_pinned || 0) === 1,
    is_published: Number(r.is_published ?? 1) === 1,
    created_at: r.created_at ? String(r.created_at) : undefined,
    updated_at: r.updated_at ? String(r.updated_at) : undefined,
  }));

  return { school, branches, subjects, profile, programs, teachers, posts };
}

/** Tải bài viết sự kiện theo `slug` (kèm dữ liệu thương hiệu trung tâm). */
export async function loadPublicPostDetail(params: {
  postSlug: string;
  host?: string | null;
  schoolSlug?: string | null;
}): Promise<{ site: PublicSchoolWebsiteData; post: SchoolPostItem } | null> {
  await initDb();
  const db = getDb();
  const decodedSlug = safeDecodeURIComponent(params.postSlug);
  if (decodedSlug === null) return null;
  const cleanPostSlug = decodedSlug.trim();
  if (!cleanPostSlug) return null;

  let resolvedSchoolId: string | null = null;
  if (params.schoolSlug) {
    resolvedSchoolId = await resolveSchoolIdBySiteSlug(params.schoolSlug);
  }
  if (!resolvedSchoolId && params.host && !isRootPortalHost(params.host)) {
    resolvedSchoolId = await resolveSchoolIdByHost(params.host);
  }

  let targetRootId = resolvedSchoolId;
  if (targetRootId) {
    const org = await getOrgSchoolScope(db, targetRootId);
    targetRootId = org.rootSchoolId;
  } else {
    const postLookup = await db.execute({
      sql: "SELECT school_id FROM school_posts WHERE slug = ? AND COALESCE(is_published, 1) = 1 LIMIT 1",
      args: [cleanPostSlug],
    });
    if (postLookup.rows.length > 0) {
      targetRootId = String(postLookup.rows[0].school_id);
    }
  }

  if (!targetRootId) return null;
  const site = await loadPublicSchoolWebsite(targetRootId);
  if (!site) return null;
  const post = site.posts.find((p) => p.slug === cleanPostSlug);
  if (!post) return null;
  return { site, post };
}

/** GET /api/site/public */
export async function handleSitePublicGet(req: Request) {
  try {
    await initDb();
    const { searchParams } = new URL(req.url);
    const slugParam = searchParams.get("slug")?.trim() || "";
    const schoolIdParam = searchParams.get("school_id")?.trim() || "";
    const postSlug = searchParams.get("post_slug")?.trim() || "";
    const rawHost = req.headers.get("x-forwarded-host") || req.headers.get("host") || "";

    if (postSlug) {
      const detail = await loadPublicPostDetail({
        postSlug,
        host: rawHost,
        schoolSlug: slugParam || schoolIdParam || null,
      });
      if (!detail) {
        return NextResponse.json(
          { success: false, message: "Không tìm thấy bài viết hoặc sự kiện này!" },
          { status: 404 }
        );
      }
      return NextResponse.json({ success: true, data: detail });
    }

    let targetSchoolId: string | null = null;
    if (slugParam) {
      targetSchoolId = await resolveSchoolIdBySiteSlug(slugParam);
    } else if (schoolIdParam) {
      targetSchoolId = schoolIdParam;
    } else if (!isRootPortalHost(rawHost)) {
      targetSchoolId = await resolveSchoolIdByHost(rawHost);
    }

    if (!targetSchoolId) {
      return NextResponse.json({
        success: true,
        matched: false,
        is_root_host: isRootPortalHost(rawHost),
        data: null,
      });
    }

    const site = await loadPublicSchoolWebsite(targetSchoolId);
    if (!site) {
      return NextResponse.json({ success: true, matched: false, data: null });
    }

    const previewAllowed = searchParams.get("preview") === "1";
    const canExpose = site.school.website_enabled || previewAllowed;
    return NextResponse.json({
      success: true,
      matched: true,
      website_enabled: site.school.website_enabled,
      data: canExpose ? site : null,
    });
  } catch (error: unknown) {
    return NextResponse.json(
      { success: false, message: getErrorMessage(error) || "Lỗi tải dữ liệu Website trung tâm!" },
      { status: 500 }
    );
  }
}
