# ARCHITECTURE.md — Kiến trúc Tổng thể Hệ thống

> **Dành cho:** `scope-planner`, `codebase-explorer`, toàn bộ kỹ sư.  
> **Quy tắc:** Đọc file này trước khi thay đổi ranh giới module hoặc thêm tích hợp ngoài. Mọi quy tắc ranh giới tầng bên dưới đều được ép tự động bởi [scripts/check-guardrails.js](../scripts/check-guardrails.js). Ghi log ở cuối file sau khi thay đổi kiến trúc.

---

## 1. Tổng quan Kiến trúc (High-Level Architecture)

**Student Tuition Admin** được thiết kế theo mô hình **Modular Monolith Full-Stack** trên Next.js 16 (App Router) + React 19 + TypeScript strict + SQLite nhúng (`@libsql/client`), phục vụ **đa cơ sở đào tạo (Logical Multi-Tenancy)** trên cùng một thực thể ứng dụng và tệp `data/admin.db`.

```mermaid
flowchart TD
    Clients["Clients: Phu huynh, Giao vien, Admin Co so, Super Admin"] --> Proxy["Next.js 16 Proxy (Localhost Guard)"]
    Proxy --> Pages["4 Web Portals (React 19 + Tailwind v4)"]
    Pages --> Routes["40 Thin API Route Wrappers (<= 60 lines)"]
    Routes --> Services["40 Domain Services + Auth/RBAC Guard"]
    Services --> CoreLib["Pure & Server Libraries (tuition, wallet, sessionToken, aiBrain, aiTools)"]
    Services --> DbLayer["Data Access Layer (src/server/db + initDb)"]
    DbLayer --> SQLite[("SQLite data/admin.db")]
    Services <--> SePay["SePay Payment Webhook"]
    Services <--> Zalo["Zalo Bot Platform (Webhook + Local Poller 24/7)"]
    Services <--> AI["OpenAI/Gemini Compatible AI Endpoint"]
```

---

## 2. Cấu trúc Thư mục Chuẩn (`src/` & Repo)

```text
student-tuition-admin/
├── .github/
│   ├── PULL_REQUEST_TEMPLATE.md     # Checklist chuẩn cho mọi PR
│   └── workflows/ci.yml             # CI: format:check → typecheck → lint → guardrails → test → build (Node 24)
├── .husky/                          # pre-commit hook chạy lint-staged + check:guardrails
├── scripts/
│   ├── check-guardrails.js          # Automated Engineering Harness (13 invariants)
│   ├── run-upgrade.js               # Cơ chế nâng cấp tự động qua Git + cờ .maintenance
│   └── migrations/                  # Script migration dữ liệu độc lập
├── tests/unit/                      # 10 file unit test (70 tests) bằng Node test runner (ai-*, hour-wallet, security, zalo-bot, harness-invariants)
└── src/
    ├── proxy.ts                     # Next.js 16 Proxy: Localhost Guard bảo vệ phân hệ nội bộ
    ├── app/                         # Routing App Router: pages mỏng + 40 API routes (<= 60 dòng)
    │   ├── (public & portals)       # page.tsx (/), /phu-huynh, /giao-vien, /admin, /he-thong, /maintenance
    │   └── api/**/route.ts          # Chỉ ủy quyền cho src/server/services/*.service.ts
    ├── features/                    # Giao diện chia theo 11 domain nghiệp vụ (Client-only)
    │   ├── ai/components/           # AdminAiAssistantModal (slash commands, nút xác nhận inline OK/Hủy, tự làm mới UI)
    │   ├── classes/components/      # ClassManagementModal, ClassFilterBar, ClassListViews, ClassDetailDrawer, ClassFormDrawer, classMetrics (SSOT sĩ số lớp, phân trang 200+ lớp)
    │   ├── dashboard/components/    # Dashboard, Header, Sidebar, WorkspaceTabs, Workspaces, FilterBar, StudentTable, BulkControls, KpiCards, Login, IpBlocked, ParentFeedbackInbox, AppInfo
    │   ├── parent/components/       # ParentPortal + 4 Tabs + ParentModals + parentTypes + parentMakeupUtils
    │   ├── schedule/components/     # ClassroomScheduleMatrix + matrix/ (StudentHoverPopover, TeacherCentricView, WeekGridView), DailyAttendance, MakeUpClasses, Availability
    │   ├── settings/                # SettingsModal + 4 tab (TrainingScheduleTab, TuitionSettingsTab, ReconciliationTab, ZaloBotTab) + hooks/ + types
    │   ├── staff/components/        # StaffManagementModal (GV, Nhân viên, Nhóm quyền RBAC)
    │   ├── students/components/     # StudentForm, StudentDetail, ChangeStatus, StatusLog, SmartExcelImport
    │   ├── system/components/       # SystemLoginScreen, Tabs (Schools, Feedbacks, Maintenance, AI, Account) & Modals
    │   ├── teacher/components/      # TeacherLoginScreen, Tabs (Attendance, Schedule, StudentsMakeups, Leave) & Modals
    │   └── tuition/components/      # MonthlyTuition, MonthlySummary, QuickAudit, ReminderQueue, ZaloReminder, Receipt
    ├── components/ui/               # UI primitives dùng chung: Toast, MonthPicker, MaintenanceGuard, ZaloConnectModal, ChangePasswordModal
    ├── server/
    │   ├── db/                      # client.ts, index.ts (singleton initDb), schema-core, schema-domain, schema-migrations, seed
    │   ├── http/response.ts         # Chuẩn phản hồi HTTP ok() / fail() / HTTP_STATUS
    │   ├── settings/schoolSettings.ts # Nguồn sự thật cấu hình theo school_id
    │   └── services/                # 42 services (40 API route services + zalo-bot-assistant + zalo-bot-poller)
    ├── lib/
    │   ├── (client-safe)            # zaloBotPayload.ts, aiCatalogMatch.ts, aiConfirmGuard.ts, aiSepaySettings.ts, aiStudentSchedule.ts, aiSystemPrompt.ts, aiZaloChatId.ts, tuitionReminderTemplate.ts, shiftDetection.ts, tuition/*, i18n.tsx, exportExcel.ts, credentialGen.ts
    │   └── (server-only)            # db.ts, authHelper.ts, wallet.ts, zaloBot.ts, zaloBotSecret.ts, aiBrain.ts, aiTools.ts, aiToolsQuery.ts, aiAdminExtraQuery.ts, aiCenterQueryTool.ts, aiZaloQuery.ts, aiToolsActions.ts, aiToolsCoreActions.ts, aiCenterManageTool.ts, aiCatalogAndStaffTool.ts, aiSchoolSettingsTool.ts, aiStaffTool.ts, aiStudentExtraTool.ts, aiSepayTool.ts, aiCatalogDb.ts, aiKnowledgeBase.ts, zaloAssistantCommands.ts
    └── types/                       # 9 domain types thuần: common, school, catalog, student, teacher, class, finance, feedback, lesson
```

### 2.1. Ma trận Ranh giới Tầng & Quy tắc Import (Layer Dependency Rules)

| Tầng (`Layer`) | Được phép `import` | Tuyệt đối CẤM `import` | Kiểm tra tự động |
|---|---|---|---|
| `src/types/*.ts` | Chỉ file anh em `./*.ts` trong `src/types/` | `@/lib/*`, `@/server/*`, `@/features/*`, React | Guardrail #6a |
| `src/components/ui/*` | React, Lucide, `@/types/*`, `src/lib/*` thuần client | `@/features/*`, `@/server/*` | Guardrail #6b |
| `src/features/<domain>/*` | `@/types/*`, `@/components/ui/*`, `@/lib/*` thuần client, file trong cùng `<domain>` | `@/server/*`, mọi file `lib/` server-only (`db`, `aiBrain`, `zaloBot`, `crypto`/`fs`), import chéo portal (`system`, `dashboard`, `parent`, `teacher`) | Guardrail #5, #7 |
| `src/lib/*` (thuần client, VD `zaloBotPayload.ts`, `tuition/`) | `@/types/*`, không phụ thuộc Node built-ins hay DB | `crypto`, `fs`, `@libsql/client`, `@/server/*` | Guardrail #5, Unit test |
| `src/server/services/*.ts` | `@/server/db`, `@/server/settings/*`, `@/lib/*` server, `@/types/*` | `@/features/*`, `@/app/*` | Kiến trúc phân tầng |
| `src/app/api/**/route.ts` | Duy nhất hàm handler từ `@/server/services/*` | Import trực tiếp `@/server/db`, `@/lib/db` hoặc viết SQL inline | Guardrail #3 |

---

## 3. Bốn Phân hệ Độc lập (4-Portal Architecture)

| Phân hệ | Route | Đối tượng | Tách biệt quyền & dữ liệu |
|---|---|---|---|
| **Cổng Phụ Huynh** | `/` hoặc `/phu-huynh` | Phụ huynh, học sinh | Tra cứu cá nhân theo SĐT + HMAC `parent_token` (TTL 7 ngày); chặn ghi nhận đóng tiền (`confirm_payment` → 403). |
| **Cổng Giáo Viên** | `/giao-vien` | Giáo viên giảng dạy | Mobile-first; bắt buộc SĐT + mật khẩu; nhận `teacher_token`; API tự loại bỏ số liệu học phí, chiết khấu & doanh thu. |
| **Cổng Quản Trị Cơ Sở** | `/admin` | Chủ cơ sở, nhân viên (Lễ tân, Kế toán, Giáo vụ) | Đăng nhập Username/Password + kiểm tra IP Whitelist (`allowed_ips`) + RBAC chi tiết; chuyển chi nhánh trong cùng tổ chức (`parent_school_id`). |
| **Cổng Hệ Thống Toàn Cục** | `/he-thong` | Chủ nền tảng / Kỹ thuật nội bộ | Bảo vệ bởi Localhost Guard tại [src/proxy.ts](../src/proxy.ts) (trả HTTP `404` ngụy trang với mạng ngoài), token Super Admin gắn `pwdHash` và polling 20s. |

---

## 4. Cô lập Đa Cơ sở & Tên miền Riêng (Multi-Tenant Isolation)

1. **Cô lập tổ chức (`parent_school_id`):**
   - Mỗi trường/chi nhánh có `school_id` riêng trong bảng `schools`.
   - `resolveSchoolScopeForAdmin()` tại [authHelper.ts](../src/lib/authHelper.ts) chỉ cho phép chuyển ngữ cảnh `x-school-id` hoặc `?school_id` khi thuộc cùng cây tổ chức (`parent_school_id`). Mọi tham số trỏ sang trường ngoài bị bỏ qua an toàn.
2. **Cô lập cấu hình theo cơ sở (`schoolSettings.ts`):**
   - Bảng `schools` lưu trực tiếp cấu hình riêng của từng trường (SePay, Zalo Bot, học phí chuẩn, lịch mẫu). Bảng `settings` chỉ giữ key toàn hệ thống và bản tương thích ngược cho `school-default`.
3. **Custom Domain, Subdomain & Website Giới Thiệu Trung Tâm (`/api/resolve-domain`, `domainScope.ts`):**
   - Ánh xạ `Host` / `x-forwarded-host` (chuẩn hóa bỏ port và `www.`) tới `domain` hoặc `subdomain` của trung tâm gốc kèm hỗ trợ Caddy On-Demand TLS (`GET /api/resolve-domain?ask=<domain>` trả `200`/`404`).
   - **Host gốc (IP VPS / `localhost` / `ROOT_DOMAINS`):** Cho phép tài khoản của **mọi trung tâm** đăng nhập bình thường.
   - **Tên miền riêng của trung tâm A:** Khóa chặt đăng nhập lẫn toàn bộ API đã xác thực (`getAdminFromRequest`, `getTeacherFromRequest`, `getParentFromRequest`) theo phạm vi **cả tổ chức** (`rootSchoolId` + toàn bộ chi nhánh con dùng chung `parent_school_id`); mọi tài khoản/token của trung tâm B bị chặn (`403`/`401`).
   - **Trang giới thiệu công khai (`/` khi `website_enabled = 1` trên domain riêng, `/truong/[slug]`, `/tin-tuc/[slug]`):** 1 trung tâm nhiều chi nhánh dùng chung 1 tên miền và 1 Website giới thiệu (quản trị tại tab **Website Trung Tâm** trong `/admin`, ảnh nén WebP lưu tại `data/uploads/<rootSchoolId>/` và phục vụ qua `/api/site/media/[schoolId]/[filename]`). Khi chưa bật website hoặc truy cập từ IP gốc, `/` giữ nguyên `<ParentPortal />`.

---

## 5. Tích hợp Bên ngoài & Luồng Trợ lý Admin AI / Zalo Hai Chế độ

- **SePay Webhook (`/api/sepay/webhook`):** Gạch nợ học phí tự động theo cú pháp `[PREFIX] [MÃ_HS]` hoặc SĐT, đồng bộ Ví Giờ Học và gửi báo cáo Zalo Admin.
- **Zalo Bot Platform (`/api/zalo-bot`, `/api/zalo-bot/webhook`):** Hỗ trợ chạy song song 2 chế độ theo môi trường — trên **localhost** dùng Long-polling (`zalo-bot-poller.service.ts` 24/7 xử lý bất đồng bộ theo hàng đợi từng `chatId` + 25s picker), trên **HTTPS domain** dùng Webhook có kiểm tra `secret_token`.
- **AI Tool Calling (`aiBrain.ts`, `aiSystemPrompt.ts`, `aiTools.ts`, `aiToolsQuery.ts`, `aiAdminExtraQuery.ts`, `aiToolsActions.ts`, `aiConfirmGuard.ts`, `aiZaloChatId.ts`):** Cung cấp **25 tools (10 tra cứu + 15 thao tác)**, chạy tối đa 5 vòng suy luận (4 vòng gọi tool), tích hợp xác nhận 2 bước cho thao tác xóa/tài khoản/bảo mật, bảo vệ phân tách SĐT vs Zalo Chat ID, dùng chung cho **Web Admin Chat (`/api/ai/chat`)** và **Zalo Bot** theo RBAC + cô lập chặt `school_id`.
- **Excel Smart Import/Export (`SmartExcelImportModal.tsx`, `src/lib/exportExcel.ts`):** Bóc tách lịch học tự nhiên và xuất báo cáo `.xlsx`.

```mermaid
flowchart LR
    Poller["Localhost Poller 24/7 (zalo-bot-poller per-chatId queue)"] -->|"getUpdates (timeout 25s)"| Unified["Unified Zalo Handler (zalo-bot-assistant.service)"]
    Webhook["HTTPS Webhook (/api/zalo-bot/webhook)"] -->|"Verify X-Bot-Api-Secret-Token"| Unified
    WebChat["Web Admin Chat (/api/ai/chat + OK/Huy inline)"] -->|"Admin Token + RBAC"| ConfirmOrCmd
    Unified -->|"Khach / PH / GV"| Guest["Tra loi chao mung + Chat ID"]
    Unified -->|"Admin (chatId === adminChatId)"| ConfirmOrCmd{"Cho xac nhan OK/Huy?"}
    ConfirmOrCmd -->|"Co (OK/Huy)"| ConfirmExec["aiConfirmGuard -> Thuc thi hoac Huy 1 lan"]
    ConfirmOrCmd -->|"Khong & Lenh / hay fast-path Chat ID"| Slash["Slash / Fast-Path (zaloAssistantCommands + aiZaloChatId) -> 25 Tools"]
    ConfirmOrCmd -->|"Khong & Cau tu nhien (co AI Key)"| AI["AI Brain (aiBrain -> max 4-round Tool Calling -> 25 Tools)"]
    ConfirmOrCmd -->|"Khong & Chua co AI Key"| Fallback["Keyword Intent Fallback -> Query Tools / /menu"]
    ConfirmExec --> Output["Web UI (auto-refresh mutated) / Zalo sendMessage (<= 1900 chars)"]
    Slash --> Output
    AI --> Output
    Fallback --> Output
```

---

## 6. Nhật ký Cập nhật Kiến trúc

| Ngày | Tác giả / Subagent | Thay đổi kiến trúc | Trạng thái |
|---|---|---|---|
| 2026-11-20 | Main Agent / `scope-planner` | Tái cấu trúc domain-driven: 40 route wrapper mỏng + `server/services`, 11 domain `features/`, `src/types/`, `src/lib/tuition/`, `src/server/db/`, `schoolSettings` | Hoàn thành |
| 2026-11-28 | Main Agent / `ui-builder` | Tách nốt 6 monolith lớn (`ClassroomScheduleMatrix`, `SettingsModal`, `Dashboard`, `ParentPortal`, `/giao-vien`, `/he-thong`), tách `localhostGuard.ts`, thêm `initPromise` trong `src/server/db/index.ts` | Hoàn thành |
| 2026-11-29 | Main Agent | Chuẩn hóa ranh giới client/server cho hệ sinh thái Zalo Bot & AI (`zaloBotPayload.ts`, `zaloBotSecret.ts`, `aiToolsQuery.ts`, `aiToolsActions.ts`, `zaloAssistantCommands.ts`, `zalo-bot-poller.service.ts`) & khóa boundary bằng 13 guardrails | Hoàn thành |
| 2026-11-30 | Main Agent | Mở rộng hệ sinh thái Trợ lý AI/Zalo lên 25 tools module hóa (`aiSystemPrompt.ts`, `aiAdminExtraQuery.ts`, `aiConfirmGuard.ts`, `aiZaloChatId.ts`, `aiCenterQueryTool.ts`, `aiCenterManageTool.ts`...), thêm hàng đợi `chatId` trên Local Poller, tách `SettingsModal` thành 4 tab + hooks & trích xuất shared modals (`ZaloConnectModal`, `ChangePasswordModal`) | Hoàn thành |
| 2026-12-23 | Main Agent | Triển khai **Multi-Domain White-Label Org Isolation** (`domainScope.ts`, `authHelper.ts`, `/api/resolve-domain?ask=`) cho phép 1 VPS quản lý nhiều domain riêng cô lập theo tổ chức (nhiều chi nhánh dùng chung 1 domain) trong khi IP/domain gốc cho đăng nhập toàn bộ trường; đồng thời bổ sung **Website Giới Thiệu Trung Tâm + CMS** (`src/features/website/`, `/`, `/truong/[slug]`, `/tin-tuc/[slug]`, 5 API routes mới lên 45 routes & lưu ảnh cục bộ `data/uploads/`) | Hoàn thành |
