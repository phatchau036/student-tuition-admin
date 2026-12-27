# DATABASE.md — Schema SQLite, Migration & An toàn Dữ liệu

> **Dành cho:** `api-db-designer`, `perf-optimizer`, Main Agent.  
> **Quy tắc bất biến:**
> 1. **TUYỆT ĐỐI KHÔNG commit `data/*.db`** lên Git (chỉ giữ `data/.gitkeep`).
> 2. **Mọi thay đổi schema** phải viết idempotent bằng code trong `src/server/db/` (`initDb()`), không dùng công cụ migration rời.

---

## 1. Kết nối & Cơ chế Khởi tạo An toàn

- **Engine:** SQLite nhúng qua `@libsql/client`, lưu tại `data/admin.db`.
- **Singleton & Lock Guard ([src/server/db/index.ts](../src/server/db/index.ts)):**
  - `initDb()` dùng singleton promise `initPromise` (chỉ reset khi ném lỗi) kèm `PRAGMA busy_timeout = 5000;` để tránh tranh chấp ghi `SQLITE_BUSY` khi nhiều request hoặc worker khởi động đồng thời.
  - Chuỗi thực thi tuần tự trong `initDb()`:
    1. `ensureCoreSchema(db)` ([schema-core.ts](../src/server/db/schema-core.ts))
    2. `ensureDomainSchema(db)` ([schema-domain.ts](../src/server/db/schema-domain.ts))
    3. `ensureWebsiteSchema(db)` ([schema-website.ts](../src/server/db/schema-website.ts))
    4. `runDataMigrations(db)` ([schema-migrations.ts](../src/server/db/schema-migrations.ts))
    5. `seedDefaults(db)` ([seed.ts](../src/server/db/seed.ts))
- **Compat Barrel:** `src/lib/db.ts` tái xuất `@/server/db` cho code cũ; code mới trong `src/server/services/` import trực tiếp từ `@/server/db` hoặc `@/lib/db`.

---

## 2. Sơ đồ Quan hệ & Danh mục 31 Bảng SQLite

```text
schools (Cơ sở / Chi nhánh — parent_school_id, domain, subdomain, SePay/Zalo/Tuition config)
 ├── school_admins (Nhân sự quản trị /admin — password scrypt$, role_id, is_owner)
 ├── admin_roles (Nhóm quyền RBAC — permissions_json)
 ├── teachers (Giáo viên /giao-vien — working_shifts_json, assigned_slot_ids)
 ├── teacher_leaves (Đơn xin nghỉ GV & giáo viên dạy thay)
 ├── classes (Lớp học — teacher_id, room, max_students, schedule)
 ├── time_slots / subjects / level_surcharges / discount_presets / tuition_packages
 ├── students (Hồ sơ học viên — status, student_code, schedule_details_json, student_plans)
 │    ├── student_payments (Lịch sử thu phí & chu kỳ start_period..end_period)
 │    ├── student_monthly_tuitions (Ghi đè học phí tùy chỉnh theo tháng)
 │    ├── student_status_logs (Lịch sử bảo lưu / nghỉ học / học tiếp)
 │    ├── student_plans & billing_cycles (Kế hoạch giờ học & chu kỳ cấp giờ)
 │    ├── hour_ledger (Sổ cái Ví Giờ Học idempotent theo ref_type + ref_id)
 │    ├── lessons (Buổi học thực tế, điểm danh, đánh giá sao, bài tập về nhà)
 │    ├── makeup_classes (Phiếu báo nghỉ & lịch học bù)
 │    ├── tuition_reminders (Nhật ký nhắc học phí Zalo trong ngày)
 │    └── parent_feedbacks (Đánh giá & góp ý phụ huynh gửi cơ sở)
 └── sepay_transactions (Giao dịch ngân hàng từ SePay Webhook)

Toàn hệ thống: settings (Key-Value toàn cục) · system_feedbacks · system_team_members · zalo_inbound_messages
```

### Danh mục chi tiết theo file schema

| Nhóm | Tệp khai báo | Danh sách bảng (27 bảng) |
|---|---|---|
| **Lõi & Tổ chức** | `schema-core.ts` (4) | `schools`, `school_admins`, `admin_roles`, `settings` |
| **Đào tạo & Lịch** | `schema-domain.ts` | `teachers`, `teacher_leaves`, `classes`, `time_slots`, `subjects`, `level_surcharges`, `students`, `lessons` |
| **Tài chính & Ví giờ** | `schema-domain.ts` | `tuition_packages`, `discount_presets`, `student_payments`, `student_monthly_tuitions`, `student_status_logs`, `sepay_transactions`, `student_plans`, `billing_cycles`, `hour_ledger`, `tuition_reminders`, `makeup_classes` |
| **Tương tác & Hậu đài** | `schema-domain.ts` (22 tổng) + `schema-migrations.ts` (1) | `parent_feedbacks`, `system_feedbacks`, `system_team_members`, `zalo_inbound_messages` |
| **Website Trung Tâm (Mini-Site)** | `schema-website.ts` (4) | `school_site_profiles`, `school_programs`, `school_posts`, `school_leads` (kèm cột `schools.website_enabled`, `teachers.avatar_url/public_title/public_bio/show_on_website/website_sort_order`) |

---

## 3. Nguồn sự thật Cấu hình & Sổ cái Ví Giờ Học

### 3.1. `schoolSettings.ts` — Single Source of Truth theo Cơ sở
- Mọi cấu hình theo trường (`base_tuition`, `duration_mode`, `crowded_threshold_percent`, `schedule_presets`, `default_minutes_per_session`, `reconciliation_mode`, `sepay_*`, `zalo_*`, 4 cờ `zalo_notify_*`, `app_language`, `month_format`) được đọc/ghi tập trung qua `getSchoolSettings()` và `updateSchoolSettings()` trong [schoolSettings.ts](../src/server/settings/schoolSettings.ts).
- Bảng `schools` giữ cấu hình riêng của từng `school_id`, ngăn tuyệt đối tình trạng cơ sở B đọc nhầm token/API key của cơ sở A. Giờ mở cửa cơ sở (`time_slots`) và sĩ số từng lớp (`classes.max_students` SSOT + `crowded_threshold_percent`) được tách bạch rõ ràng.

### 3.2. Nguyên tắc Sổ cái Ví Giờ Học (`hour_ledger`)
- Số dư phút khả dụng của học viên luôn tính bằng `SUM(minutes)` từ `hour_ledger`, tuyệt đối không ghi đè trực tiếp số dư.
- Mọi biến động là một dòng mới (`GRANT +`, `CONSUME -`, `ADJUST ±`, `EXPIRE -`) được chống trùng idempotent bằng UNIQUE index theo `(ref_type, ref_id)`.
- Migration dữ liệu cũ sang Ví Giờ Học chạy qua script idempotent: `npm run migrate:wallet -- --dry-run` (bỏ `--dry-run` khi thực thi).

---

## 4. Quy tắc Viết Migration & Đồng bộ Đa Máy (Dev ↔ Production)

1. **Thêm bảng mới:** Đặt trong `ensureDomainSchema(db)` bằng `CREATE TABLE IF NOT EXISTS ...` và nhớ thêm cột `school_id TEXT NOT NULL DEFAULT 'school-default'` + `CREATE INDEX IF NOT EXISTS`.
2. **Thêm cột mới:** Dùng helper `safeMigration()` tại [client.ts](../src/server/db/client.ts):
   ```typescript
   await safeMigration(
     db,
     "ALTER TABLE students ADD COLUMN new_field TEXT DEFAULT NULL"
   );
   ```
   *(Helper tự bỏ qua lỗi nếu cột đã tồn tại, bảo toàn 100% dữ liệu thật khi máy vận hành cập nhật code).*
3. **An toàn Git giữa Máy Dev (A) và Máy Vận Hành (B):**
   - Trước khi commit, luôn đảm bảo không có `data/*.db`, `data/*.db-wal`, `data/*.db-journal` hoặc `.env` trong vùng staged.
   - Máy vận hành chỉ cần kéo code mới + build lại; `initDb()` tự đồng bộ schema ngay khi ứng dụng phục vụ request đầu tiên.

---

## 5. Nhật ký Schema

| Ngày | Phiên bản | Thay đổi |
|---|---|---|
| 2026-11-20 | v2.13.0 | Tách tầng DB sang `src/server/db/` (6 module) và tập trung cấu hình tại `src/server/settings/schoolSettings.ts` |
| 2026-11-28 | v2.14.0 | Chuẩn hóa singleton `initDb()` kèm `initPromise` + `PRAGMA busy_timeout = 5000` chống `SQLITE_BUSY` khi khởi chạy song song |
| 2026-11-30 | v2.15.0 | Tách bạch giờ mở cửa cơ sở (`time_slots`) khỏi sĩ số lớp (`classes.max_students` SSOT + `crowded_threshold_percent`) và đồng bộ cấu hình 4 phân nhóm tại `schoolSettings.ts` |
| 2026-12-01 | v2.15.1 | Thêm `schools.reconciliation_mode` (cô lập theo cơ sở), `sepay_transactions.match_note` và migration backfill `students.student_code` cho học sinh cũ |
| 2026-12-05 | v2.15.2 | Gỡ tự gán gói học phí toàn cục trong `seed.ts`; bổ sung `migrate-school-catalog.ts` (`healCrossSchoolStudentCatalogs` + `validateStudentCatalogScope`) chuẩn hóa `subject_id`/`level_id`/`tuition_package_id` đa chi nhánh & dọn FK khi xóa danh mục |
| 2026-12-09 | v2.15.3 | Bổ sung 7 cột cấu hình vận hành & thông báo Zalo cô lập theo từng cơ sở trên bảng `schools` (`safeMigration` tại `schema-migrations.ts`, đồng bộ qua `schoolSettings.ts` & `schoolCatalogSync.ts`) |
| 2026-12-15 | v2.15.4 | Bổ sung `src/server/db/migrate-student-schedules.ts` (`healStaleStudentSchedules`) tự động chuẩn hóa `schedule_details_json` lệch `study_time_detail` trong `initDb()`, mở rộng `validateStudentCatalogScope` cho `classId`/`teacherId` và cô lập key `settings` theo `school:<id>:<key>` |
| 2026-12-20 | v2.15.5 | Bổ sung cơ chế cô lập DB kiểm thử `ADMIN_DB_URL` + `resetDbForTesting()` (`client.ts`, `index.ts`), khử va chạm PK `lessons.id` & đồng bộ `makeup_classes.lesson_id`, dọn `students.time_slot_id` khi xóa khung giờ ở `schoolCatalogSync`, chặn `package_id` chéo cơ sở trong `payments`, cô lập `capacity_mode` theo cơ sở và xác minh bằng 4 bộ test real-DB E2E (`attendance-saving`, `e2e-admin-operations`, `e2e-finance-sepay-excel`, `e2e-portals-ai-zalo`) |
| 2026-12-20 | v2.15.6 | Nâng cấp ràng buộc bảng `lessons` từ `UNIQUE(student_id, date, start_time)` lên `UNIQUE(student_id, date, start_time, kind)` kèm migration rebuild bảng idempotent (`migrateLessonsUniqueWithKind` tại `schema-migrations.ts`) & đồng bộ toàn bộ `ON CONFLICT` / truy vấn `kind = 'makeup'`, tuần tự hóa sinh `student_code` theo `school_id` (`students-create.ts`), chuẩn hóa `cleanupMakeupLessonOnReset` (`attendance-helpers.ts`, `makeups.service.ts`, `aiStudentExtraTool.ts`) và chặn `class_id`/`teacher_id` chéo cơ sở trong `admin-attendance.service.ts` |
| 2026-12-23 | v2.16.0 | Bổ sung `src/server/db/schema-website.ts` (4 bảng Website giới thiệu dùng chung theo tổ chức gốc: `school_site_profiles`, `school_programs`, `school_posts`, `school_leads`) + `safeMigration` thêm `schools.website_enabled` và 5 cột hồ sơ công khai trên `teachers` (`avatar_url`, `public_title`, `public_bio`, `show_on_website`, `website_sort_order`); ảnh tải lên lưu cục bộ tại `data/uploads/<rootSchoolId>/` (chặn khỏi Git trong `.gitignore`) |
| 2026-12-23 | v2.16.1 | Mở rộng `school_site_profiles` thêm 16 cột biên tập chuẩn thương mại qua `safeMigration` (`announcement_text`, `disciplines_bar`, `hero_slides_json`, `about_image_url`, `about_secondary_image_url`, `mission_text`, `vision_text`, `core_values_json`, `pillars_json`, `differentiators_json`, `philosophy_quote`, `philosophy_author`, `promo_banner_text`, `consult_banner_title`, `consult_banner_note`, `faqs_json`), đồng bộ `website_enabled` toàn cây chi nhánh và bổ sung action `seed_commercial_template` |
| 2026-12-27 | v2.16.2 | Bổ sung cột `schools.map_embed_url TEXT DEFAULT ''` qua `safeMigration` tại `src/server/db/schema-website.ts` để lưu link nhúng Google Maps riêng cho từng chi nhánh (tự định vị theo `address` nếu để trống) |
