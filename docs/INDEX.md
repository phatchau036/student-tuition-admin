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
| 9 | [CODE_STANDARDS.md](./CODE_STANDARDS.md) | `code-reviewer` | Zero-Residue Rule, `logger.ts`, Thin API Wrapper, ngân sách dòng file, Type safety, Git |
| 10 | [TESTING_AND_HARNESS.md](./TESTING_AND_HARNESS.md) | `test-writer`, `qa-walkthrough` | Guardrails tự động, `npm run check` / `verify`, unit tests (`node:test`) & 5 bộ QA |
| 11 | [OPERATIONS.md](./OPERATIONS.md) | `security-auditor`, `qa-walkthrough`, `perf-optimizer` | Biến môi trường, triển khai LAN/VPS/NGINX, backup, auto-upgrade, performance & KI log |
| 12 | [DECISIONS.md](./DECISIONS.md) | `scope-planner`, `code-reviewer` | 16 Architecture Decision Records (`ADR-001` → `ADR-016`) đã chốt |
| 13 | [CHANGELOG.md](./CHANGELOG.md) | `completeness-auditor`, Main Agent | Lịch sử phát hành phiên bản (`v2.3.0` → `v2.14.1`) |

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
