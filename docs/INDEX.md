# INDEX.md — Engineering Handbook & Danh mục Điều phối Tài liệu

> **Nguồn sự thật trung tâm (Single Source of Truth)** cho toàn bộ kỹ sư và AI Agent tham gia phát triển dự án **Student Tuition Admin**.  
> **Quy tắc 3 bước bắt buộc:** Đọc đúng tài liệu trước khi sửa code ➔ Thực thi đúng chuẩn mực kiến trúc ➔ Ghi 1 dòng nhật ký trạng thái vào cuối file vừa tác động.

---

## 1. Bản đồ Tài liệu (13 Canonical Docs)

| # | Tài liệu | Đối tượng / Subagent | Nội dung chính |
|---|---|---|---|
| 1 | [INDEX.md](./INDEX.md) | Toàn đội ngũ, Main Agent | Bản đồ điều hướng tài liệu và nhật ký tổng thể |
| 2 | [ONBOARDING.md](./ONBOARDING.md) | Dev mới, Main Agent | Hướng dẫn 30 phút đầu: cài đặt, `.env`, lệnh chạy và quy trình tạo tính năng E2E |
| 3 | [ARCHITECTURE.md](./ARCHITECTURE.md) | `scope-planner`, `codebase-explorer` | Kiến trúc tổng thể 4 phân hệ, sơ đồ `src/`, cô lập đa cơ sở & tích hợp ngoài |
| 4 | [DATABASE.md](./DATABASE.md) | `api-db-designer`, `perf-optimizer` | 27 bảng SQLite, `initDb()` + `safeMigration()`, `schoolSettings`, quy tắc Git DB |
| 5 | [API_REFERENCE.md](./API_REFERENCE.md) | `api-db-designer`, `security-auditor` | Danh mục 40 API endpoints, phương thức HTTP, ma trận RBAC & chuẩn `ok()/fail()` |
| 6 | [AUTH_SECURITY.md](./AUTH_SECURITY.md) | `security-auditor` | Mô hình bảo mật 4 cổng, `scrypt`, HMAC tokens, cô lập tenant, IP Whitelist & Webhook |
| 7 | [DOMAIN_PLAYBOOK.md](./DOMAIN_PLAYBOOK.md) | `test-writer`, `bug-investigator` | Nghiệp vụ cốt lõi: học phí, pro-rate, Ví Giờ Học, trạng thái HS, SePay, Zalo, AI/Excel |
| 8 | [FRONTEND_GUIDE.md](./FRONTEND_GUIDE.md) | `ui-builder`, `mobile-specialist`, `svg-designer` | Tailwind v4 tokens, Light/Dark mode, Modal `key`-remount, inline confirm, Mobile-first |
| 9 | [CODE_STANDARDS.md](./CODE_STANDARDS.md) | `code-reviewer` | Zero-Residue Rule, `logger.ts`, Thin API Wrapper, **File-Size Ratchet**, Scaling Playbook, Git |
| 10 | [TESTING_AND_HARNESS.md](./TESTING_AND_HARNESS.md) | `test-writer`, `qa-walkthrough` | **6 lớp Harness & 13 bất biến tự động**, `npm run verify`, 143 unit & E2E real-DB tests (`21 file`, `node:test`) & 5 bộ QA |
| 11 | [OPERATIONS.md](./OPERATIONS.md) | `security-auditor`, `qa-walkthrough`, `perf-optimizer` | Biến môi trường, triển khai LAN/VPS/NGINX, Zalo Local vs Webhook, backup, auto-upgrade, KI log |
| 12 | [DECISIONS.md](./DECISIONS.md) | `scope-planner`, `code-reviewer` | **19 Architecture Decision Records** (`ADR-001` → `ADR-019`) đã chốt |
| 13 | [CHANGELOG.md](./CHANGELOG.md) | `completeness-auditor`, Main Agent | Lịch sử phát hành phiên bản (`v2.3.0` → `v2.15.0`) |

### Tài liệu điều phối ở thư mục gốc
- [README.md](../README.md) — Tổng quan sản phẩm, Quickstart và danh mục lệnh chính.
- [AGENTS.md](../AGENTS.md) — Bản đồ điều phối 13 Subagents, quy tắc bất biến & Definition of Done.
- [CLAUDE.md](../CLAUDE.md) — Chỉ dẫn nhập môn nhanh cho AI Coding Assistants.

---

## 2. Bảng tra cứu nhanh: "Việc nào đọc Doc nào?"

| Tác vụ cần xử lý | Subagent gợi ý | Tài liệu bắt buộc đọc | Ghi log vào |
|---|---|---|---|
| Dev mới làm quen dự án | Main Agent | [ONBOARDING.md](./ONBOARDING.md), [ARCHITECTURE.md](./ARCHITECTURE.md) | [INDEX.md](./INDEX.md) |
| Phân tích thay đổi lớn / nhiều module | `scope-planner` | [ARCHITECTURE.md](./ARCHITECTURE.md), [DECISIONS.md](./DECISIONS.md) | [ARCHITECTURE.md](./ARCHITECTURE.md) |
| Truy vết bug nghiệp vụ / dữ liệu | `bug-investigator` | [DOMAIN_PLAYBOOK.md](./DOMAIN_PLAYBOOK.md), [OPERATIONS.md](./OPERATIONS.md) | [DOMAIN_PLAYBOOK.md](./DOMAIN_PLAYBOOK.md) |
| Thêm bảng/cột DB hoặc viết API mới | `api-db-designer` | [DATABASE.md](./DATABASE.md), [API_REFERENCE.md](./API_REFERENCE.md) | [DATABASE.md](./DATABASE.md) |
| Bảo mật, đăng nhập, phân quyền RBAC | `security-auditor` | [AUTH_SECURITY.md](./AUTH_SECURITY.md), [OPERATIONS.md](./OPERATIONS.md) | [AUTH_SECURITY.md](./AUTH_SECURITY.md) |
| Tính toán học phí, SePay, Ví Giờ Học | `test-writer` / `security-auditor` | [DOMAIN_PLAYBOOK.md](./DOMAIN_PLAYBOOK.md), [TESTING_AND_HARNESS.md](./TESTING_AND_HARNESS.md) | [DOMAIN_PLAYBOOK.md](./DOMAIN_PLAYBOOK.md) |
| Sửa giao diện Desktop, Modal, SVG | `ui-builder` / `svg-designer` | [FRONTEND_GUIDE.md](./FRONTEND_GUIDE.md), [CODE_STANDARDS.md](./CODE_STANDARDS.md) | [FRONTEND_GUIDE.md](./FRONTEND_GUIDE.md) |
| Sửa giao diện Mobile (`/giao-vien`, `/phu-huynh`) | `mobile-specialist` | [FRONTEND_GUIDE.md](./FRONTEND_GUIDE.md) | [FRONTEND_GUIDE.md](./FRONTEND_GUIDE.md) |
| Review PR, kiểm chuẩn & kiểm thử CI | `code-reviewer` / `qa-walkthrough` | [CODE_STANDARDS.md](./CODE_STANDARDS.md), [TESTING_AND_HARNESS.md](./TESTING_AND_HARNESS.md) | [TESTING_AND_HARNESS.md](./TESTING_AND_HARNESS.md) |
| Triển khai LAN/VPS, tối ưu, sửa cố vấn đề | `perf-optimizer` / Main Agent | [OPERATIONS.md](./OPERATIONS.md), [DATABASE.md](./DATABASE.md) | [OPERATIONS.md](./OPERATIONS.md) |
| Đối chiếu yêu cầu & phát hành | `completeness-auditor` | [CHANGELOG.md](./CHANGELOG.md), [AGENTS.md](../AGENTS.md) | [CHANGELOG.md](./CHANGELOG.md) |

---

## 3. Nhật ký Theo dõi Hệ thống (Master System Log)

| Ngày | Tác vụ tổng thể | Tác giả / Subagent | Trạng thái |
|---|---|---|---|
| 2026-11-20 | Tái cấu trúc domain-driven (`types`, `tuition`, `server/db`, `server/services`, `features`, `schoolSettings`) & chuẩn hóa CI/ESLint | `scope-planner` / Main Agent | Hoàn thành (`v2.13.0`) |
| 2026-11-28 | Siết bảo mật đa cơ sở (`scrypt`, HMAC multi-portal, cô lập `school_id`, `localhostGuard.ts`), sửa lỗi biên lai/Zalo/inline confirm & tách gọn 6 file monolith, thêm 23 unit test | `security-auditor` / `ui-builder` / Main Agent | Hoàn thành (`v2.14.0`) |
| 2026-11-28 | Hợp nhất 23 tài liệu cũ thành bộ Engineering Handbook 13 file chuẩn mực & xây dựng automated guardrails harness (`scripts/check-guardrails.js`, `npm run verify`, `no-alert`, Node 24 CI) | `scope-planner` / `qa-walkthrough` / Main Agent | Hoàn thành (`v2.14.1`) |
| 2026-11-28 | Nâng cấp bản vá bảo mật Next.js (`16.4.3 → 16.4.6`) + `eslint-config-next@16.4.6`, bật `experimental.agentUpgrade: "security"` trong `next.config.ts` & xác minh `npm run verify` | `security-auditor` / `qa-walkthrough` | Hoàn thành |
| 2026-11-29 | Sửa lỗi toàn luồng Zalo Bot Platform (localhost `getUpdates` polling, auto-save token, `deleteWebhook`/`getWebhookInfo`, webhook parser, RBAC `tuition.remind`, Chat ID picker) & bổ sung `tests/unit/zalo-bot.test.js` | Main Agent | Hoàn thành |
| 2026-11-29 | Mở rộng Trợ lý Admin cá nhân qua Zalo (12 tools tra cứu & thao tác cổng quản trị, Local Poller 24/7 trên localhost, lệnh `/menu` & unit tests mở rộng) | Main Agent | Hoàn thành |
| 2026-11-29 | Nâng cấp Automated Engineering Harness lên **13 invariants** (`File-Size Ratchet <= 650`, ranh giới tầng Client/Server, `API_REFERENCE` parity, `AI_ADMIN_TOOLS` parity, Pre-commit guardrails, Git leak guard) & chuẩn hóa toàn bộ tài liệu chống phình/rối codebase | Main Agent | Hoàn thành |
| 2026-11-29 | Sửa lỗi Trợ lý AI/Zalo không thêm được học sinh (`create_student_action` thiếu `time_slot_id`, bỏ sót `level_name`, `start_date` & chuẩn hóa lịch tiếng Việt `aiStudentSchedule.ts`) | Main Agent | Hoàn thành |
| 2026-11-29 | Nâng cấp đồng bộ giao diện Minimalist SaaS & loại bỏ chức năng trùng lặp trên `/admin`, `/giao-vien`, `/phu-huynh` (`DashboardSidebar`, `AdminWorkspaceTabs`, `ZaloConnectModal`, `ChangePasswordModal`, `ParentFeedbackInboxModal`, chuẩn hóa `dark:` & mobile touch targets) | Main Agent | Hoàn thành |
| 2026-11-29 | Sửa lỗi AI/Zalo gán nhầm trình độ `Vỡ lòng` thành `Grade 1`: thêm bộ khớp tiếng Việt `aiCatalogMatch.ts`, tự động tạo trình độ/môn học mới khi chưa có, hỗ trợ đổi `level_name`/`subject_name`/`teacher_name`/`name` trong `update_student_action` & unit tests `ai-catalog-match.test.js` | Main Agent | Hoàn thành |
| 2026-11-29 | Bổ sung hỗ trợ Trợ lý AI & Zalo Bot gắn/đổi/gỡ `zalo_chat_id` cho học sinh (`create_student_action`, `update_student_action`, `get_recent_zalo_chats_query`, tách `aiCatalogDb.ts` & `aiZaloQuery.ts` giữ File-Size Ratchet, lệnh `/setchatid` & `/chatganday`, unit tests `ai-zalo-chat-id.test.js`) | Main Agent | Hoàn thành |
| 2026-11-29 | Bổ sung hỗ trợ Trợ lý AI & Zalo Bot xem và cài đặt SePay / VietQR cơ sở (`get_sepay_settings_query`, `update_sepay_settings_action`, `aiSepaySettings.ts`, `aiSepayTool.ts`, che API Key, quyền `settings.manage`, lệnh `/sepay` & `/setsepay`, unit tests `ai-sepay-settings.test.js`) | Main Agent | Hoàn thành |
| 2026-11-29 | Nâng cấp Trợ lý Admin AI/Zalo thành Trợ lý Quản trị chính toàn trung tâm (23 tools: giáo viên, lớp học, danh mục, nhân viên, điều chỉnh học phí, học bù, cài đặt cơ sở; lệnh `/gv`, `/themgv`, `/lop`, `/themlop`) kèm Bộ xác nhận 2 bước an toàn (`aiConfirmGuard.ts`) & unit tests `ai-confirm-guard.test.js` | Main Agent | Hoàn thành |
| 2026-11-30 | Tái thiết kế toàn bộ Cài đặt Hệ thống Cơ sở (`SettingsModal` 8 tab ➔ 4 phân nhóm Minimalist SaaS + hooks tách nhỏ, dirty-tracking, sticky save bar, chỉnh sửa `base_tuition`, loại bỏ phần trùng lặp/dư thừa trên SePay & Zalo Bot, rút 2 file khỏi `LEGACY_LINE_CEILINGS`) | Main Agent | Hoàn thành |
| 2026-11-30 | Tách bạch Giờ mở cửa cơ sở (`OperatingHoursSection`) khỏi Lớp học/Sĩ số: gỡ cấu hình sĩ số/cơ chế ca trùng lặp ở Cài đặt, bỏ dropdown khung giờ dư thừa ở `StudentFormModal` & `DashboardFilterBar`, ưu tiên sĩ số lớp ở `MakeUpClassesModal` và gắn `crowded_threshold_percent` vào cảnh báo sắp đầy của lớp | Main Agent | Hoàn thành |
| 2026-11-30 | Tổng rà soát toàn workspace & tinh gọn UX đa cổng (Admin Dashboard, Lịch & Học bù, Học phí/Zalo, Cổng Giáo viên, Cổng Phụ huynh, Shared UI): khử chức năng/nút trùng lặp, chuẩn hóa `classes.max_students` làm SSOT, sửa fallback môn học & copy đối soát, tách `StudentHoverPopover` / `parentMakeupUtils`, rút 2 file khỏi `LEGACY_LINE_CEILINGS` & vượt qua `npm run verify` | Main Agent | Hoàn thành |
| 2026-11-30 | Sửa lỗi AI/Zalo gắn nhầm Zalo Chat ID vào SĐT, bỏ sót tin nhắn trên Local Poller & xưng nhầm tên cơ sở (`aiZaloChatId.ts`, `aiToolsActions.ts`, `aiCenterManageTool.ts`, `aiTools.ts`, `aiBrain.ts`, `zaloAssistantCommands.ts`, `zalo-bot-assistant.service.ts`, `zalo-bot-poller.service.ts`, kèm unit tests mở rộng) | Main Agent | Hoàn thành |
| 2026-11-30 | Nâng cấp Trợ lý AI & Zalo Bot thành trợ lý toàn năng 25 tools cho `/admin` (`aiSystemPrompt.ts`, `aiAdminExtraQuery.ts`, `aiBrain.ts`, `aiToolsActions.ts`, `aiToolsCoreActions.ts`, `aiStudentExtraTool.ts`, `aiCatalogAndStaffTool.ts`, `aiSchoolSettingsTool.ts`, `aiStaffTool.ts`, `ai-chat.service.ts`, `AdminAiAssistantModal.tsx`, `ai-assistant-core.test.js`) | Main Agent | Hoàn thành |
| 2026-11-30 | Chuẩn hóa đồng bộ toàn bộ tài liệu kỹ thuật `v2.15.0` (`README.md`, 13 file `docs/*`, phiên bản `2.15.0`), xác minh `npm run verify` & chuẩn bị phát hành GitHub | Main Agent | Hoàn thành (`v2.15.0`) |
| 2026-11-30 | Loại bỏ phụ thuộc `next/font/google` trong `src/app/layout.tsx` & `globals.css` sang system font stack hỗ trợ tiếng Việt giúp `next build` chạy 100% offline trên VPS (`KI-013`) | Main Agent | Hoàn thành |
| 2026-11-30 | Sửa lỗi ô nhập liệu mất chữ khi focus trong Dark Mode (`StudentFormModal.tsx`, `MonthlyTuitionModal.tsx`) và thêm `color-scheme` trong `globals.css` | Main Agent | Hoàn thành |
| 2026-11-30 | Tái thiết kế toàn diện không gian Quản lý Lớp học cho quy mô 100–200+ lớp (`ClassFilterBar`, `ClassListViews`, `ClassDetailDrawer`, `ClassFormDrawer`, `classMetrics.ts`, `ClassManagementModal` còn 468 dòng & rút khỏi `LEGACY_LINE_CEILINGS`) | Main Agent | Hoàn thành |
| 2026-11-30 | Sửa Sơ đồ Lịch học 7 ngày (`WeekGridView.tsx`, `ClassroomScheduleMatrix.tsx`): sửa `Chờ GV` nhận diện đúng GV từ ca lớp, tách màu `giờ lẻ` / `↳ ca trước` / `Chờ GV`, dời `● HH:MM` sang cột `GIỜ` & thêm thanh chú thích | Main Agent | Hoàn thành |
| 2026-12-01 | Kiểm toán & sửa toàn diện SePay / VietQR (`sepayWebhookParser.ts`, Fail-Closed `401` + đối chiếu STK, idempotent retry, parser kỳ theo giờ VN chống bắt nhầm mã FT, kiểm tra thiếu tiền/trùng kỳ/anh chị em, đối soát thủ công `POST /api/reconciliation/summary` + `SepayTransactionsPanel`, tạo key + Dry-Run trong Settings, `sepay-webhook.test.js`) | Main Agent | Hoàn thành |
| 2026-12-01 | Tối giản luồng `Admin Chat ID` Zalo Bot (Hướng 1): tự động gửi Chat ID khi Quan tâm (`follow`) / `/start` / nhắn lần đầu, mở khóa Bật Trợ lý Zalo chỉ cần Bot Token kèm đồng bộ live (`syncRunningPollerConfig`), bỏ nút "Lấy Chat ID tự động" ở Settings & bổ sung unit tests | Main Agent | Hoàn thành |
| 2026-12-05 | Sửa toàn diện 21 lỗi lưu DB thành công nhưng UI không hiển thị / hiển thị cũ trên toàn bộ 4 cổng, API services và state đồng bộ (`SettingsModal`, `Dashboard`, `MonthlyTuitionModal`, `StudentFormModal`, `StudentDetailModal`, `QuickAuditModal`, `MakeUpClassesModal`, `DailyAttendanceModal`, `ClassFormDrawer`, `StaffManagementModal`, `ParentPortal`, `/giao-vien`, trường mật khẩu admin mã hóa) & bổ sung `display-sync.test.js` | Main Agent | Hoàn thành |
| 2026-12-05 | Khắc phục lệch học phí & danh mục chéo chi nhánh (Bến Tre 700k vs 1.000k): gỡ tự gán gói toàn cục ở `seed.ts`, thêm `migrate-school-catalog.ts`, siết validate/delete APIs, đồng bộ `StudentFormModal`/`QuickAuditModal`/`Dashboard` & bổ sung `school-catalog-sync.test.js` | Main Agent | Hoàn thành |
| 2026-12-08 | Cho phép chiết khấu thập phân `33.3%` (`StudentFormModal`, `TuitionSettingsTab`, `PackageEditorForm`, `aiCatalogAndStaffTool`, `discount_presets.percentage REAL`) & sửa lỗi học viên `17h-18h` hiện chung ca `18h-19h30` (`shiftDetection.ts`, `ScheduleAvailabilityModal`, `DailyAttendanceModal`, `teacher.service.ts`) kèm `discount-and-shift-overlap.test.js` | Main Agent | Hoàn thành |
| 2026-12-09 | Sửa lỗi đổi ô `Khung giờ vào lớp mỗi buổi` không cập nhật sĩ số/ma trận, dùng sweep-line tính sĩ số đồng thời & không khóa lưu học phí/chiết khấu cho HS đã ở sẵn ca đầy (`scheduleDetailParser.ts`, `studentShiftMatcher.ts`, `shiftDetection.ts`, `StudentFormModal.tsx`) + mở rộng `discount-and-shift-overlap.test.js` (97/97 tests) | Main Agent | Hoàn thành |
| 2026-12-09 | Tạo subagent `tester` tổng kiểm toán toàn web theo 4 phân hệ và chạy 4 vòng fix-retest liên tục đạt 4/4 `PASS_ZERO_BUGS` (siết bảo mật/RBAC/IP, cô lập 7 cấu hình theo cơ sở, sửa học phí/pro-rate/biên lai/SePay, sửa Ví giờ bù/tách ca bù/sĩ số/ma trận lịch/điểm danh, Cổng GV & PH), bổ sung `qa-full-audit-regressions.test.js` (106/106 tests) | Main Agent / `tester` | Hoàn thành |
| 2026-12-15 | Mở khóa triệt để chỉnh sửa học phí/chiết khấu/hồ sơ cho học viên trong lớp đã đầy (`7/7`, `8/7`) + tự động heal `schedule_details_json` cũ (`migrate-student-schedules.ts`), đồng thời tổng rà soát & sửa toàn bộ lỗi vặt trên 4 phân hệ (Lịch học/Import Excel, Học phí/SePay/Đối soát, Điểm danh/Học bù/Ví giờ/Ma trận lịch, Cài đặt/Nhân sự, Cổng GV/PH, AI/Zalo Bot) kèm `full-class-and-qa-round2.test.js` (111/111 tests) | Main Agent | Hoàn thành |
| 2026-12-20 | Sửa triệt để lỗi lưu điểm danh (va chạm PK `lessons.id`, liên kết ngược `lesson_id` học bù, giao thoa nhiều ca cùng ngày & phạm vi `absent_excused`, chuẩn hóa `school-default` & quyền `attendance.manage`, bảo toàn trạng thái UI sau khi lưu) và kiểm toán E2E trên SQLite thực tế toàn bộ 4 phân hệ + tích hợp (`payments` chặn `package_id` chéo cơ sở, cô lập `capacity_mode` theo chi nhánh, bảo toàn Zalo Chat ID ở `students-id`, đổi mật khẩu `teachers-id`, dọn slot `schoolCatalogSync`, `discount_reason` trong `aiToolsActions`) kèm 4 bộ test real-DB mới (`attendance-saving.test.js`, `e2e-admin-operations.test.js`, `e2e-finance-sepay-excel.test.js`, `e2e-portals-ai-zalo.test.js` — 135/135 tests) | Main Agent | Hoàn thành |
| 2026-12-20 | Hoàn tất Gate-2 Challenger Repair Pass: tuần tự hóa sinh `student_code` theo `school_id` (`students-create.ts`), nâng cấp `lessons` `UNIQUE(student_id, date, start_time, kind)` kèm migration rebuild idempotent & toàn bộ `ON CONFLICT`, chuẩn hóa `cleanupMakeupLessonOnReset` (`attendance-helpers.ts`, `makeups.service.ts`, `aiStudentExtraTool.ts`), chặn `class_id`/`teacher_id` chéo cơ sở (`admin-attendance.service.ts`) & xác minh `challenger-regressions.test.js` (143/143 tests) | Main Agent | Hoàn thành |
| 2026-12-20 | Triển khai tính năng **Ghi đè lớp theo từng buổi** (`schedule_details_json[].class_id`, tương thích ngược 100%) xuyên suốt Form học sinh, Kiểm tra sĩ số, Sơ đồ 7 ngày, Điểm danh, Cổng GV, Học bù, Thống kê lớp & bổ sung `per-session-class-override.test.js` (`npm run verify` PASS 146/146 tests) | Main Agent | Hoàn thành |
| 2026-12-23 | Triển khai **Multi-Domain White-Label Org Isolation** (1 VPS quản lý nhiều domain riêng cô lập theo tổ chức đa chi nhánh, IP/domain gốc cho đăng nhập toàn bộ trường, hỗ trợ Caddy On-Demand TLS) và **Website Giới Thiệu Trung Tâm + CMS quản trị trong `/admin`** (lưu ảnh WebP cục bộ `data/uploads/`, trang `/`, `/truong/[slug]`, `/tin-tuc/[slug]`, form đăng ký học thử báo Zalo Admin) kèm `multi-domain-and-website.test.js` (148/148 tests) | Main Agent | Hoàn thành |
| 2026-12-23 | Nâng cấp toàn diện **Website Trung Tâm chuẩn thương mại đa trang** (cảm hứng kiến trúc học viện `sinfonia.vn` hiện đại hóa chuẩn WCAG AA trên 6 bảng màu: Header 3 tầng, Hero Slider, trang *Về chúng tôi* Sứ mệnh/Tầm nhìn/Giá trị cốt lõi HTML/CSS, *Chương trình*, *Đội ngũ giảng viên* khung lệch navy, *Tin tức & Sự kiện* nhãn lịch nổi, *Liên hệ & FAQ*, khung tư vấn + Footer 4 cột + CMS `WebsiteEditorialTab` & khởi tạo mẫu 1 chạm) kèm vòng kiểm toán độc lập xử lý triệt để mọi lỗi P0–P3 (`npm run verify` PASS 149/149 tests, 59/59 routes) | Main Agent | Hoàn thành |
| 2026-12-23 | Tổng rà soát & hoàn thiện thẩm mỹ Website Trung Tâm chuẩn thương mại trên Desktop & Mobile: khắc phục vỡ dấu tiếng Việt (`Georgia` ➔ sans/Cambria/Times), khóa Light-First Commercial chống tràn Dark Mode từ `/admin`/OS, thay ảnh vector/chữ cái bằng 4 ảnh nhiếp ảnh học viện WebP cục bộ (`public/website-presets/`), chuẩn hóa dropdown tư vấn, gỡ lặp 2 form trên Trang chủ, lấp đầy khoảng trống ở trang Giảng viên/Tin tức & cơ sở thiếu địa chỉ | Main Agent | Hoàn thành |
