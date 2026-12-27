/**
 * db/schema-website.ts — Bảng & cột phục vụ Website Giới Thiệu Trung Tâm (Mini-Website theo tổ chức).
 */
import type { Client } from "@libsql/client";
import { safeMigration } from "./client";

export async function ensureWebsiteSchema(db: Client): Promise<void> {
  // 1. Cờ bật/tắt Website công khai & link bản đồ Google Maps riêng từng chi nhánh trên bảng schools
  await safeMigration(db, "ALTER TABLE schools ADD COLUMN website_enabled INTEGER DEFAULT 0");
  await safeMigration(db, "ALTER TABLE schools ADD COLUMN map_embed_url TEXT DEFAULT ''");

  // 2. Trường giới thiệu công khai trên bảng teachers (tận dụng trực tiếp danh sách GV hiện có)
  await safeMigration(db, "ALTER TABLE teachers ADD COLUMN avatar_url TEXT DEFAULT ''");
  await safeMigration(db, "ALTER TABLE teachers ADD COLUMN public_title TEXT DEFAULT ''");
  await safeMigration(db, "ALTER TABLE teachers ADD COLUMN public_bio TEXT DEFAULT ''");
  await safeMigration(db, "ALTER TABLE teachers ADD COLUMN show_on_website INTEGER DEFAULT 0");
  await safeMigration(db, "ALTER TABLE teachers ADD COLUMN website_sort_order INTEGER DEFAULT 0");

  // 3. Hồ sơ trang giới thiệu chung của cả tổ chức (gắn với root_school_id)
  await db.execute(`
    CREATE TABLE IF NOT EXISTS school_site_profiles (
      school_id TEXT PRIMARY KEY,
      tagline TEXT DEFAULT '',
      hero_title TEXT DEFAULT '',
      hero_subtitle TEXT DEFAULT '',
      hero_image_url TEXT DEFAULT '',
      logo_url TEXT DEFAULT '',
      theme_color TEXT DEFAULT 'emerald',
      about_title TEXT DEFAULT '',
      about_content TEXT DEFAULT '',
      stats_json TEXT DEFAULT '[]',
      gallery_json TEXT DEFAULT '[]',
      testimonials_json TEXT DEFAULT '[]',
      contact_email TEXT DEFAULT '',
      facebook_url TEXT DEFAULT '',
      zalo_url TEXT DEFAULT '',
      youtube_url TEXT DEFAULT '',
      tiktok_url TEXT DEFAULT '',
      map_embed_url TEXT DEFAULT '',
      working_hours TEXT DEFAULT '',
      show_programs INTEGER DEFAULT 1,
      show_teachers INTEGER DEFAULT 1,
      show_events INTEGER DEFAULT 1,
      show_gallery INTEGER DEFAULT 1,
      show_testimonials INTEGER DEFAULT 1,
      show_trial_form INTEGER DEFAULT 1,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // 3b. Bổ sung các trường thương mại & biên tập cho trang Về chúng tôi / Trang chủ (idempotent)
  await safeMigration(
    db,
    "ALTER TABLE school_site_profiles ADD COLUMN announcement_text TEXT DEFAULT ''"
  );
  await safeMigration(
    db,
    "ALTER TABLE school_site_profiles ADD COLUMN disciplines_bar TEXT DEFAULT ''"
  );
  await safeMigration(
    db,
    "ALTER TABLE school_site_profiles ADD COLUMN hero_slides_json TEXT DEFAULT '[]'"
  );
  await safeMigration(
    db,
    "ALTER TABLE school_site_profiles ADD COLUMN about_image_url TEXT DEFAULT ''"
  );
  await safeMigration(
    db,
    "ALTER TABLE school_site_profiles ADD COLUMN about_secondary_image_url TEXT DEFAULT ''"
  );
  await safeMigration(
    db,
    "ALTER TABLE school_site_profiles ADD COLUMN mission_text TEXT DEFAULT ''"
  );
  await safeMigration(
    db,
    "ALTER TABLE school_site_profiles ADD COLUMN vision_text TEXT DEFAULT ''"
  );
  await safeMigration(
    db,
    "ALTER TABLE school_site_profiles ADD COLUMN core_values_json TEXT DEFAULT ''"
  );
  await safeMigration(
    db,
    "ALTER TABLE school_site_profiles ADD COLUMN pillars_json TEXT DEFAULT ''"
  );
  await safeMigration(
    db,
    "ALTER TABLE school_site_profiles ADD COLUMN differentiators_json TEXT DEFAULT ''"
  );
  await safeMigration(
    db,
    "ALTER TABLE school_site_profiles ADD COLUMN philosophy_quote TEXT DEFAULT ''"
  );
  await safeMigration(
    db,
    "ALTER TABLE school_site_profiles ADD COLUMN philosophy_author TEXT DEFAULT ''"
  );
  await safeMigration(
    db,
    "ALTER TABLE school_site_profiles ADD COLUMN promo_banner_text TEXT DEFAULT ''"
  );
  await safeMigration(
    db,
    "ALTER TABLE school_site_profiles ADD COLUMN consult_banner_title TEXT DEFAULT ''"
  );
  await safeMigration(
    db,
    "ALTER TABLE school_site_profiles ADD COLUMN consult_banner_note TEXT DEFAULT ''"
  );
  await safeMigration(db, "ALTER TABLE school_site_profiles ADD COLUMN faqs_json TEXT DEFAULT ''");

  // 4. Chương trình giảng dạy / Khóa học
  await db.execute(`
    CREATE TABLE IF NOT EXISTS school_programs (
      id TEXT PRIMARY KEY,
      school_id TEXT NOT NULL,
      title TEXT NOT NULL,
      subtitle TEXT DEFAULT '',
      description TEXT DEFAULT '',
      target_audience TEXT DEFAULT '',
      duration_text TEXT DEFAULT '',
      tuition_text TEXT DEFAULT '',
      image_url TEXT DEFAULT '',
      badge TEXT DEFAULT '',
      highlights_json TEXT DEFAULT '[]',
      sort_order INTEGER DEFAULT 0,
      is_published INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);
  await db.execute(
    `CREATE INDEX IF NOT EXISTS idx_school_programs_school ON school_programs(school_id, sort_order);`
  );

  // 5. Tin tức & Sự kiện của trung tâm
  await db.execute(`
    CREATE TABLE IF NOT EXISTS school_posts (
      id TEXT PRIMARY KEY,
      school_id TEXT NOT NULL,
      slug TEXT NOT NULL,
      title TEXT NOT NULL,
      summary TEXT DEFAULT '',
      content TEXT NOT NULL,
      category TEXT DEFAULT 'event',
      cover_image_url TEXT DEFAULT '',
      event_date TEXT DEFAULT '',
      event_location TEXT DEFAULT '',
      video_url TEXT DEFAULT '',
      is_pinned INTEGER DEFAULT 0,
      is_published INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(school_id, slug)
    );
  `);
  await db.execute(
    `CREATE INDEX IF NOT EXISTS idx_school_posts_school ON school_posts(school_id, is_published, is_pinned, created_at);`
  );

  // 6. Đăng ký học thử / Nhận tư vấn từ Website (Leads)
  await db.execute(`
    CREATE TABLE IF NOT EXISTS school_leads (
      id TEXT PRIMARY KEY,
      school_id TEXT NOT NULL,
      branch_school_id TEXT DEFAULT '',
      parent_name TEXT NOT NULL,
      student_name TEXT DEFAULT '',
      phone TEXT NOT NULL,
      program_interest TEXT DEFAULT '',
      note TEXT DEFAULT '',
      status TEXT DEFAULT 'new',
      admin_note TEXT DEFAULT '',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);
  await db.execute(
    `CREATE INDEX IF NOT EXISTS idx_school_leads_school ON school_leads(school_id, status, created_at);`
  );
}
