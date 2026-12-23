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
import type { SchoolLeadItem, WebsiteLeadStatus } from "@/types/website";

const log = createLogger("api/admin/site");

const VALID_LEAD_STATUSES = new Set<WebsiteLeadStatus>([
  "new",
  "contacted",
  "trial_scheduled",
  "enrolled",
  "cancelled",
]);

function cleanUrl(value: unknown): string {
  const s = String(value || "").trim();
  if (!s) return "";
  if (s.startsWith("/api/site/media/") || /^https?:\/\//i.test(s)) return s.slice(0, 500);
  return "";
}

function cleanMapEmbedUrl(value: unknown): string {
  const raw = String(value || "").trim();
  if (!raw) return "";
  // Nếu admin dán nguyên thẻ <iframe src="..."> thì tự bóc lấy URL src an toàn
  const iframeSrcMatch = /src=["'](https:\/\/[^"']+)["']/i.exec(raw);
  const candidate = iframeSrcMatch ? iframeSrcMatch[1] : raw;
  if (/^https:\/\/(www\.)?(google\.com\/maps|maps\.google\.com)/i.test(candidate)) {
    return candidate.slice(0, 1000);
  }
  return "";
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

    // 1. Lưu cấu hình chung & bật/tắt Website
    if (action === "save_profile") {
      if (body.website_enabled !== undefined) {
        await db.execute({
          sql: "UPDATE schools SET website_enabled = ? WHERE id = ?",
          args: [body.website_enabled ? 1 : 0, rootId],
        });
        clearDomainCache();
      }

      const statsJson = JSON.stringify(
        Array.isArray(body.stats)
          ? body.stats
              .slice(0, 6)
              .map((s: { label?: unknown; value?: unknown }) => ({
                label: String(s?.label || "")
                  .trim()
                  .slice(0, 60),
                value: String(s?.value || "")
                  .trim()
                  .slice(0, 30),
              }))
              .filter((s: { label: string; value: string }) => s.label && s.value)
          : []
      );
      const galleryJson = JSON.stringify(
        Array.isArray(body.gallery)
          ? body.gallery
              .slice(0, 16)
              .map((g: { url?: unknown; caption?: unknown }) => ({
                url: cleanUrl(g?.url),
                caption: String(g?.caption || "")
                  .trim()
                  .slice(0, 120),
              }))
              .filter((g: { url: string }) => Boolean(g.url))
          : []
      );
      const testimonialsJson = JSON.stringify(
        Array.isArray(body.testimonials)
          ? body.testimonials
              .slice(0, 12)
              .map(
                (t: { author?: unknown; role?: unknown; content?: unknown; rating?: unknown }) => ({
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
                })
              )
              .filter((t: { author: string; content: string }) => t.author && t.content)
          : []
      );

      await db.execute({
        sql: `INSERT INTO school_site_profiles (
                school_id, tagline, hero_title, hero_subtitle, hero_image_url, logo_url, theme_color,
                about_title, about_content, stats_json, gallery_json, testimonials_json,
                contact_email, facebook_url, zalo_url, youtube_url, tiktok_url, map_embed_url, working_hours,
                show_programs, show_teachers, show_events, show_gallery, show_testimonials, show_trial_form,
                updated_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
              ON CONFLICT(school_id) DO UPDATE SET
                tagline = excluded.tagline,
                hero_title = excluded.hero_title,
                hero_subtitle = excluded.hero_subtitle,
                hero_image_url = excluded.hero_image_url,
                logo_url = excluded.logo_url,
                theme_color = excluded.theme_color,
                about_title = excluded.about_title,
                about_content = excluded.about_content,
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
          String(body.tagline || "")
            .trim()
            .slice(0, 160),
          String(body.hero_title || "")
            .trim()
            .slice(0, 160),
          String(body.hero_subtitle || "")
            .trim()
            .slice(0, 500),
          cleanUrl(body.hero_image_url),
          cleanUrl(body.logo_url),
          normalizeThemeColor(body.theme_color),
          String(body.about_title || "")
            .trim()
            .slice(0, 160),
          String(body.about_content || "")
            .trim()
            .slice(0, 4000),
          statsJson,
          galleryJson,
          testimonialsJson,
          String(body.contact_email || "")
            .trim()
            .slice(0, 120),
          cleanUrl(body.facebook_url),
          cleanUrl(body.zalo_url),
          cleanUrl(body.youtube_url),
          cleanUrl(body.tiktok_url),
          cleanMapEmbedUrl(body.map_embed_url),
          String(body.working_hours || "")
            .trim()
            .slice(0, 160),
          body.show_programs === false ? 0 : 1,
          body.show_teachers === false ? 0 : 1,
          body.show_events === false ? 0 : 1,
          body.show_gallery === false ? 0 : 1,
          body.show_testimonials === false ? 0 : 1,
          body.show_trial_form === false ? 0 : 1,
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
            cleanUrl(body.image_url),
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
          cleanUrl(body.image_url),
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
          cleanUrl(body.avatar_url),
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
            cleanUrl(body.cover_image_url),
            String(body.event_date || "")
              .trim()
              .slice(0, 40),
            String(body.event_location || "")
              .trim()
              .slice(0, 180),
            cleanUrl(body.video_url),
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
          cleanUrl(body.cover_image_url),
          String(body.event_date || "")
            .trim()
            .slice(0, 40),
          String(body.event_location || "")
            .trim()
            .slice(0, 180),
          cleanUrl(body.video_url),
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
