/**
 * admin-site.service.ts — CMS quản trị Website Giới Thiệu Trung Tâm & Khách đăng ký học thử (Leads).
 * Mọi chi nhánh trong cùng tổ chức chia sẻ 1 website gắn với `rootSchoolId`.
 */
import { NextResponse } from "next/server";
import { getDb, initDb } from "@/lib/db";
import {
  clearDomainCache,
  getOrgSchoolScope,
  requireAdminPermission,
  requireAnyAdminPermission,
  resolveSchoolScopeForAdmin,
} from "@/lib/authHelper";
import { slugifyVi } from "@/lib/domainScope";
import { createLogger } from "@/lib/logger";
import { getErrorMessage } from "@/lib/errors";
import {
  loadPublicSchoolWebsite,
  normalizePostCategory,
  normalizeThemeColor,
} from "@/server/services/site-public.service";
import {
  cleanExternalUrl,
  cleanMapEmbedUrl,
  cleanSiteUrl,
  sanitizeCoreValues,
  sanitizeDifferentiators,
  sanitizeFaqs,
  sanitizeGallery,
  sanitizeHeroSlides,
  sanitizePillars,
  sanitizeStats,
  sanitizeTestimonials,
  seedCommercialTemplateForOrg,
} from "@/server/services/admin-site-helpers";
import type { SchoolLeadItem, WebsiteLeadStatus } from "@/types/website";

const log = createLogger("api/admin/site");

const VALID_LEAD_STATUSES = new Set<WebsiteLeadStatus>([
  "new",
  "contacted",
  "trial_scheduled",
  "enrolled",
  "cancelled",
]);

function pickStr(
  bodyVal: unknown,
  existingVal: unknown,
  maxLen: number,
  cleaner?: (v: unknown) => string
): string {
  if (bodyVal === undefined) return String(existingVal || "");
  if (cleaner) return cleaner(bodyVal);
  return String(bodyVal || "")
    .trim()
    .slice(0, maxLen);
}

export async function handleAdminSiteGet(req: Request) {
  try {
    await initDb();
    const auth = await requireAnyAdminPermission(req, [
      "settings.manage",
      "students.create",
      "students.view",
    ]);
    if (!auth.authorized) return auth.errorResponse!;

    const db = getDb();
    const scopedSchoolId = await resolveSchoolScopeForAdmin(req, auth.admin!);
    const org = await getOrgSchoolScope(db, scopedSchoolId);
    const rootId = org.rootSchoolId;

    const siteData = await loadPublicSchoolWebsite(rootId, { includeUnpublished: true });
    if (!siteData) {
      return NextResponse.json(
        { success: false, message: "Không tìm thấy thông tin cơ sở!" },
        { status: 404 }
      );
    }

    const branchMap = new Map(siteData.branches.map((b) => [b.id, b.name]));
    const leadsRes = await db.execute({
      sql: `SELECT * FROM school_leads WHERE school_id = ? ORDER BY created_at DESC LIMIT 200`,
      args: [rootId],
    });
    const leads: SchoolLeadItem[] = leadsRes.rows.map((r) => ({
      id: String(r.id),
      school_id: String(r.school_id),
      branch_school_id: String(r.branch_school_id || rootId),
      branch_name: branchMap.get(String(r.branch_school_id || rootId)) || siteData.school.name,
      parent_name: String(r.parent_name || ""),
      student_name: String(r.student_name || ""),
      phone: String(r.phone || ""),
      program_interest: String(r.program_interest || ""),
      note: String(r.note || ""),
      status: (VALID_LEAD_STATUSES.has(String(r.status) as WebsiteLeadStatus)
        ? String(r.status)
        : "new") as WebsiteLeadStatus,
      admin_note: String(r.admin_note || ""),
      created_at: String(r.created_at || ""),
      updated_at: r.updated_at ? String(r.updated_at) : undefined,
    }));

    return NextResponse.json({
      success: true,
      data: {
        ...siteData,
        leads,
        preview_path: `/truong/${encodeURIComponent(siteData.school.site_slug)}?preview=1`,
        public_path: `/truong/${encodeURIComponent(siteData.school.site_slug)}`,
      },
    });
  } catch (error: unknown) {
    log.error("Admin Site GET Error:", { error });
    return NextResponse.json(
      { success: false, message: getErrorMessage(error) || "Lỗi tải dữ liệu Website!" },
      { status: 500 }
    );
  }
}

export async function handleAdminSitePost(req: Request) {
  try {
    await initDb();
    const db = getDb();
    const body = await req.json();
    const action = String(body.action || "").trim();

    const isLeadAction = action === "update_lead" || action === "delete_lead";
    const auth = isLeadAction
      ? await requireAnyAdminPermission(req, ["settings.manage", "students.create"])
      : await requireAdminPermission(req, "settings.manage");
    if (!auth.authorized) return auth.errorResponse!;

    const scopedSchoolId = await resolveSchoolScopeForAdmin(req, auth.admin!, body.school_id);
    const org = await getOrgSchoolScope(db, scopedSchoolId);
    const rootId = org.rootSchoolId;

    // 0. Khởi tạo bộ nội dung mẫu chuẩn thương mại 1 chạm (không ghi đè dữ liệu đã có)
    if (action === "seed_commercial_template") {
      const rootSchoolRes = await db.execute({
        sql: "SELECT name FROM schools WHERE id = ? LIMIT 1",
        args: [rootId],
      });
      const schoolName = String(rootSchoolRes.rows[0]?.name || "Trung Tâm Đào Tạo");
      const seeded = await seedCommercialTemplateForOrg(db, rootId, org.schoolIds, schoolName);
      clearDomainCache();
      return NextResponse.json({
        success: true,
        message: `Đã khởi tạo nội dung mẫu chuẩn thương mại (${seeded.programsCreated} chương trình, ${seeded.postsCreated} bài viết)!`,
        data: seeded,
      });
    }

    // 1. Lưu cấu hình chung & nội dung biên tập (hỗ trợ lưu từng phần, bảo toàn cột không gửi lên)
    if (action === "save_profile") {
      if (body.website_enabled !== undefined) {
        const orgPlaceholders = org.schoolIds.map(() => "?").join(",");
        await db.execute({
          sql: `UPDATE schools SET website_enabled = ? WHERE id IN (${orgPlaceholders})`,
          args: [body.website_enabled ? 1 : 0, ...org.schoolIds],
        });
        clearDomainCache();
      }

      const existingRes = await db.execute({
        sql: "SELECT * FROM school_site_profiles WHERE school_id = ? LIMIT 1",
        args: [rootId],
      });
      const ex = existingRes.rows[0];

      const statsJson =
        body.stats !== undefined ? sanitizeStats(body.stats) : String(ex?.stats_json || "[]");
      const galleryJson =
        body.gallery !== undefined
          ? sanitizeGallery(body.gallery)
          : String(ex?.gallery_json || "[]");
      const testimonialsJson =
        body.testimonials !== undefined
          ? sanitizeTestimonials(body.testimonials)
          : String(ex?.testimonials_json || "[]");
      const heroSlidesJson =
        body.hero_slides !== undefined
          ? sanitizeHeroSlides(body.hero_slides)
          : String(ex?.hero_slides_json || "[]");
      const coreValuesJson =
        body.core_values !== undefined
          ? sanitizeCoreValues(body.core_values)
          : String(ex?.core_values_json ?? "");
      const pillarsJson =
        body.pillars !== undefined ? sanitizePillars(body.pillars) : String(ex?.pillars_json ?? "");
      const differentiatorsJson =
        body.differentiators !== undefined
          ? sanitizeDifferentiators(body.differentiators)
          : String(ex?.differentiators_json ?? "");
      const faqsJson =
        body.faqs !== undefined ? sanitizeFaqs(body.faqs) : String(ex?.faqs_json ?? "");

      const pickBool = (val: unknown, fallback: unknown) =>
        val === undefined ? Number(fallback ?? 1) : val === false ? 0 : 1;

      await db.execute({
        sql: `INSERT INTO school_site_profiles (
                school_id, tagline, announcement_text, disciplines_bar,
                hero_title, hero_subtitle, hero_image_url, hero_slides_json, logo_url, theme_color,
                about_title, about_content, about_image_url, about_secondary_image_url,
                mission_text, vision_text, core_values_json, pillars_json, differentiators_json,
                philosophy_quote, philosophy_author, promo_banner_text,
                consult_banner_title, consult_banner_note, faqs_json,
                stats_json, gallery_json, testimonials_json,
                contact_email, facebook_url, zalo_url, youtube_url, tiktok_url, map_embed_url, working_hours,
                show_programs, show_teachers, show_events, show_gallery, show_testimonials, show_trial_form,
                updated_at
              ) VALUES (
                ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
                ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP
              )
              ON CONFLICT(school_id) DO UPDATE SET
                tagline = excluded.tagline,
                announcement_text = excluded.announcement_text,
                disciplines_bar = excluded.disciplines_bar,
                hero_title = excluded.hero_title,
                hero_subtitle = excluded.hero_subtitle,
                hero_image_url = excluded.hero_image_url,
                hero_slides_json = excluded.hero_slides_json,
                logo_url = excluded.logo_url,
                theme_color = excluded.theme_color,
                about_title = excluded.about_title,
                about_content = excluded.about_content,
                about_image_url = excluded.about_image_url,
                about_secondary_image_url = excluded.about_secondary_image_url,
                mission_text = excluded.mission_text,
                vision_text = excluded.vision_text,
                core_values_json = excluded.core_values_json,
                pillars_json = excluded.pillars_json,
                differentiators_json = excluded.differentiators_json,
                philosophy_quote = excluded.philosophy_quote,
                philosophy_author = excluded.philosophy_author,
                promo_banner_text = excluded.promo_banner_text,
                consult_banner_title = excluded.consult_banner_title,
                consult_banner_note = excluded.consult_banner_note,
                faqs_json = excluded.faqs_json,
                stats_json = excluded.stats_json,
                gallery_json = excluded.gallery_json,
                testimonials_json = excluded.testimonials_json,
                contact_email = excluded.contact_email,
                facebook_url = excluded.facebook_url,
                zalo_url = excluded.zalo_url,
                youtube_url = excluded.youtube_url,
                tiktok_url = excluded.tiktok_url,
                map_embed_url = excluded.map_embed_url,
                working_hours = excluded.working_hours,
                show_programs = excluded.show_programs,
                show_teachers = excluded.show_teachers,
                show_events = excluded.show_events,
                show_gallery = excluded.show_gallery,
                show_testimonials = excluded.show_testimonials,
                show_trial_form = excluded.show_trial_form,
                updated_at = CURRENT_TIMESTAMP`,
        args: [
          rootId,
          pickStr(body.tagline, ex?.tagline, 160),
          pickStr(body.announcement_text, ex?.announcement_text, 180),
          pickStr(body.disciplines_bar, ex?.disciplines_bar, 240),
          pickStr(body.hero_title, ex?.hero_title, 160),
          pickStr(body.hero_subtitle, ex?.hero_subtitle, 500),
          pickStr(body.hero_image_url, ex?.hero_image_url, 500, cleanSiteUrl),
          heroSlidesJson,
          pickStr(body.logo_url, ex?.logo_url, 500, cleanSiteUrl),
          body.theme_color !== undefined
            ? normalizeThemeColor(body.theme_color)
            : normalizeThemeColor(ex?.theme_color || "emerald"),
          pickStr(body.about_title, ex?.about_title, 160),
          pickStr(body.about_content, ex?.about_content, 4000),
          pickStr(body.about_image_url, ex?.about_image_url, 500, cleanSiteUrl),
          pickStr(body.about_secondary_image_url, ex?.about_secondary_image_url, 500, cleanSiteUrl),
          pickStr(body.mission_text, ex?.mission_text, 1600),
          pickStr(body.vision_text, ex?.vision_text, 1600),
          coreValuesJson,
          pillarsJson,
          differentiatorsJson,
          pickStr(body.philosophy_quote, ex?.philosophy_quote, 360),
          pickStr(body.philosophy_author, ex?.philosophy_author, 100),
          pickStr(body.promo_banner_text, ex?.promo_banner_text, 280),
          pickStr(body.consult_banner_title, ex?.consult_banner_title, 200),
          pickStr(body.consult_banner_note, ex?.consult_banner_note, 360),
          faqsJson,
          statsJson,
          galleryJson,
          testimonialsJson,
          pickStr(body.contact_email, ex?.contact_email, 120),
          pickStr(body.facebook_url, ex?.facebook_url, 500, cleanExternalUrl),
          pickStr(body.zalo_url, ex?.zalo_url, 500, cleanExternalUrl),
          pickStr(body.youtube_url, ex?.youtube_url, 500, cleanExternalUrl),
          pickStr(body.tiktok_url, ex?.tiktok_url, 500, cleanExternalUrl),
          pickStr(body.map_embed_url, ex?.map_embed_url, 1000, cleanMapEmbedUrl),
          pickStr(body.working_hours, ex?.working_hours, 160),
          pickBool(body.show_programs, ex?.show_programs),
          pickBool(body.show_teachers, ex?.show_teachers),
          pickBool(body.show_events, ex?.show_events),
          pickBool(body.show_gallery, ex?.show_gallery),
          pickBool(body.show_testimonials, ex?.show_testimonials),
          pickBool(body.show_trial_form, ex?.show_trial_form),
        ],
      });

      return NextResponse.json({ success: true, message: "Đã lưu cấu hình Website trung tâm!" });
    }

    // 2. Thêm / Sửa chương trình giảng dạy
    if (action === "save_program") {
      const title = String(body.title || "").trim();
      if (!title) {
        return NextResponse.json(
          { success: false, message: "Vui lòng nhập tên chương trình giảng dạy!" },
          { status: 400 }
        );
      }
      const highlightsJson = JSON.stringify(
        Array.isArray(body.highlights)
          ? body.highlights
              .map((h: unknown) => String(h || "").trim())
              .filter(Boolean)
              .slice(0, 10)
          : []
      );
      const id = String(body.id || "").trim();
      if (id) {
        await db.execute({
          sql: `UPDATE school_programs
                SET title = ?, subtitle = ?, description = ?, target_audience = ?, duration_text = ?,
                    tuition_text = ?, image_url = ?, badge = ?, highlights_json = ?, sort_order = ?, is_published = ?
                WHERE id = ? AND school_id = ?`,
          args: [
            title.slice(0, 140),
            String(body.subtitle || "")
              .trim()
              .slice(0, 180),
            String(body.description || "")
              .trim()
              .slice(0, 3000),
            String(body.target_audience || "")
              .trim()
              .slice(0, 120),
            String(body.duration_text || "")
              .trim()
              .slice(0, 120),
            String(body.tuition_text || "")
              .trim()
              .slice(0, 120),
            cleanSiteUrl(body.image_url),
            String(body.badge || "")
              .trim()
              .slice(0, 40),
            highlightsJson,
            Number(body.sort_order || 0),
            body.is_published === false ? 0 : 1,
            id,
            rootId,
          ],
        });
        return NextResponse.json({ success: true, message: "Đã cập nhật chương trình học!", id });
      }
      const newId = `prog-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      await db.execute({
        sql: `INSERT INTO school_programs (
                id, school_id, title, subtitle, description, target_audience, duration_text,
                tuition_text, image_url, badge, highlights_json, sort_order, is_published
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          newId,
          rootId,
          title.slice(0, 140),
          String(body.subtitle || "")
            .trim()
            .slice(0, 180),
          String(body.description || "")
            .trim()
            .slice(0, 3000),
          String(body.target_audience || "")
            .trim()
            .slice(0, 120),
          String(body.duration_text || "")
            .trim()
            .slice(0, 120),
          String(body.tuition_text || "")
            .trim()
            .slice(0, 120),
          cleanSiteUrl(body.image_url),
          String(body.badge || "")
            .trim()
            .slice(0, 40),
          highlightsJson,
          Number(body.sort_order || 0),
          body.is_published === false ? 0 : 1,
        ],
      });
      return NextResponse.json({ success: true, message: "Đã thêm chương trình học!", id: newId });
    }

    if (action === "delete_program") {
      const id = String(body.id || "").trim();
      await db.execute({
        sql: "DELETE FROM school_programs WHERE id = ? AND school_id = ?",
        args: [id, rootId],
      });
      return NextResponse.json({ success: true, message: "Đã xóa chương trình học!" });
    }

    // 3. Cập nhật hồ sơ công khai giáo viên (từ bảng teachers cùng tổ chức)
    if (action === "save_teacher_public") {
      const teacherId = String(body.teacher_id || "").trim();
      if (!teacherId) {
        return NextResponse.json(
          { success: false, message: "Thiếu mã giáo viên!" },
          { status: 400 }
        );
      }
      const placeholders = org.schoolIds.map(() => "?").join(",");
      const checkRes = await db.execute({
        sql: `SELECT id FROM teachers WHERE id = ? AND COALESCE(NULLIF(school_id, ''), 'school-default') IN (${placeholders}) LIMIT 1`,
        args: [teacherId, ...org.schoolIds],
      });
      if (checkRes.rows.length === 0) {
        return NextResponse.json(
          { success: false, message: "Giáo viên không thuộc trung tâm của bạn!" },
          { status: 403 }
        );
      }
      await db.execute({
        sql: `UPDATE teachers
              SET avatar_url = ?, public_title = ?, public_bio = ?, show_on_website = ?, website_sort_order = ?
              WHERE id = ?`,
        args: [
          cleanSiteUrl(body.avatar_url),
          String(body.public_title || "")
            .trim()
            .slice(0, 120),
          String(body.public_bio || "")
            .trim()
            .slice(0, 1200),
          body.show_on_website ? 1 : 0,
          Number(body.website_sort_order || 0),
          teacherId,
        ],
      });
      return NextResponse.json({
        success: true,
        message: "Đã cập nhật hồ sơ giáo viên trên Website!",
      });
    }

    // 4. Đăng / Sửa Tin tức & Sự kiện
    if (action === "save_post") {
      const title = String(body.title || "").trim();
      const content = String(body.content || "").trim();
      if (!title || !content) {
        return NextResponse.json(
          { success: false, message: "Vui lòng nhập tiêu đề và nội dung bài viết / sự kiện!" },
          { status: 400 }
        );
      }
      const id = String(body.id || "").trim();
      const baseSlug = slugifyVi(String(body.slug || "").trim() || title, "su-kien");
      const existingSlugRes = await db.execute({
        sql: `SELECT id FROM school_posts WHERE school_id = ? AND slug = ? ${id ? "AND id != ?" : ""} LIMIT 1`,
        args: id ? [rootId, baseSlug, id] : [rootId, baseSlug],
      });
      const finalSlug =
        existingSlugRes.rows.length > 0
          ? `${baseSlug}-${Date.now().toString().slice(-4)}`
          : baseSlug;

      if (id) {
        await db.execute({
          sql: `UPDATE school_posts
                SET slug = ?, title = ?, summary = ?, content = ?, category = ?, cover_image_url = ?,
                    event_date = ?, event_location = ?, video_url = ?, is_pinned = ?, is_published = ?,
                    updated_at = CURRENT_TIMESTAMP
                WHERE id = ? AND school_id = ?`,
          args: [
            finalSlug,
            title.slice(0, 180),
            String(body.summary || "")
              .trim()
              .slice(0, 400),
            content.slice(0, 12000),
            normalizePostCategory(body.category),
            cleanSiteUrl(body.cover_image_url),
            String(body.event_date || "")
              .trim()
              .slice(0, 40),
            String(body.event_location || "")
              .trim()
              .slice(0, 180),
            cleanExternalUrl(body.video_url),
            body.is_pinned ? 1 : 0,
            body.is_published === false ? 0 : 1,
            id,
            rootId,
          ],
        });
        return NextResponse.json({
          success: true,
          message: "Đã cập nhật bài viết / sự kiện!",
          id,
          slug: finalSlug,
        });
      }

      const newId = `post-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      await db.execute({
        sql: `INSERT INTO school_posts (
                id, school_id, slug, title, summary, content, category, cover_image_url,
                event_date, event_location, video_url, is_pinned, is_published
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          newId,
          rootId,
          finalSlug,
          title.slice(0, 180),
          String(body.summary || "")
            .trim()
            .slice(0, 400),
          content.slice(0, 12000),
          normalizePostCategory(body.category),
          cleanSiteUrl(body.cover_image_url),
          String(body.event_date || "")
            .trim()
            .slice(0, 40),
          String(body.event_location || "")
            .trim()
            .slice(0, 180),
          cleanExternalUrl(body.video_url),
          body.is_pinned ? 1 : 0,
          body.is_published === false ? 0 : 1,
        ],
      });
      return NextResponse.json({
        success: true,
        message: "Đã đăng bài viết / sự kiện thành công!",
        id: newId,
        slug: finalSlug,
      });
    }

    if (action === "delete_post") {
      const id = String(body.id || "").trim();
      await db.execute({
        sql: "DELETE FROM school_posts WHERE id = ? AND school_id = ?",
        args: [id, rootId],
      });
      return NextResponse.json({ success: true, message: "Đã xóa bài viết!" });
    }

    // 5. Quản lý khách đăng ký học thử (Leads)
    if (action === "update_lead") {
      const id = String(body.id || "").trim();
      const status = String(body.status || "new").trim() as WebsiteLeadStatus;
      if (!id || !VALID_LEAD_STATUSES.has(status)) {
        return NextResponse.json(
          { success: false, message: "Trạng thái khách tư vấn không hợp lệ!" },
          { status: 400 }
        );
      }
      await db.execute({
        sql: `UPDATE school_leads SET status = ?, admin_note = ?, updated_at = CURRENT_TIMESTAMP
              WHERE id = ? AND school_id = ?`,
        args: [
          status,
          String(body.admin_note || "")
            .trim()
            .slice(0, 500),
          id,
          rootId,
        ],
      });
      return NextResponse.json({ success: true, message: "Đã cập nhật trạng thái khách đăng ký!" });
    }

    if (action === "delete_lead") {
      const id = String(body.id || "").trim();
      await db.execute({
        sql: "DELETE FROM school_leads WHERE id = ? AND school_id = ?",
        args: [id, rootId],
      });
      return NextResponse.json({ success: true, message: "Đã xóa yêu cầu đăng ký!" });
    }

    return NextResponse.json(
      { success: false, message: "Hành động không hợp lệ!" },
      { status: 400 }
    );
  } catch (error: unknown) {
    log.error("Admin Site POST Error:", { error });
    return NextResponse.json(
      { success: false, message: getErrorMessage(error) || "Lỗi khi lưu dữ liệu Website!" },
      { status: 500 }
    );
  }
}
