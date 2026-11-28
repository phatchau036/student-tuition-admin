# ARCHITECTURE.md — Kiến trúc Tổng thể Hệ thống

> **Dành cho:** `scope-planner`, `codebase-explorer`, toàn bộ kỹ sư.  
> **Quy tắc:** Đọc file này trước khi thay đổi ranh giới module hoặc thêm tích hợp ngoài. Ghi log ở cuối file sau khi thay đổi kiến trúc.

---

## 1. Tổng quan Kiến trúc (High-Level Architecture)

**Student Tuition Admin** được thiết kế theo mô hình **Modular Monolith Full-Stack** trên Next.js 16 (App Router) + React 19 + TypeScript strict + SQLite nhúng (`@libsql/client`), phục vụ **đa cơ sở đào tạo (Logical Multi-Tenancy)** trên cùng một thực thể ứng dụng và tệp `data/admin.db`.

```mermaid
flowchart TD
    Clients["Clients: Phu huynh, Giao vien, Admin Co so, Super Admin"] --> Proxy["Next.js 16 Proxy (Localhost Guard)"]
    Proxy --> Pages["4 Web Portals (React 19 + Tailwind v4)"]
    Pages --> Routes["40 Thin API Route Wrappers (<= 60 lines)"]
    Routes --> Services["40 Domain Services + Auth/RBAC Guard"]
    Services --> CoreLib["Pure Libraries (tuition, wallet, sessionToken, passwordHash, aiBrain)"]
    Services --> DbLayer["Data Access Layer (src/server/db + initDb)"]
    DbLayer --> SQLite[("SQLite data/admin.db")]
    Services <--> SePay["SePay Payment Webhook"]
    Services <--> Zalo["Zalo Bot Platform"]
    Services <--> AI["OpenAI/Gemini Compatible AI Endpoint"]
```

---

## 2. Cấu trúc Thư mục Chuẩn (`src/` & Repo)

```text
student-tuition-admin/
├── .github/
│   ├── PULL_REQUEST_TEMPLATE.md     # Checklist chuẩn cho mọi PR
│   └── workflows/ci.yml             # CI: format:check → typecheck → lint → guardrails → test → build (Node 24)
├── .husky/                          # pre-commit hook chạy lint-staged
├── scripts/
│   ├── check-guardrails.js          # Automated Engineering Harness (7 invariants)
│   ├── run-upgrade.js               # Cơ chế nâng cấp tự động qua Git + cờ .maintenance
│   └── migrations/                  # Script migration dữ liệu độc lập
├── tests/unit/                      # Unit test chạy bằng Node test runner (node --test)
└── src/
    ├── proxy.ts                     # Next.js 16 Proxy: Localhost Guard bảo vệ phân hệ nội bộ
    ├── app/                         # Routing App Router: pages mỏng + 40 API routes (<= 60 dòng)
    │   ├── (public & portals)       # page.tsx (/), /phu-huynh, /giao-vien, /admin, /he-thong, /maintenance
    │   └── api/**/route.ts          # Chỉ ủy quyền cho src/server/services/*.service.ts
    ├── features/                    # Giao diện chia theo 11 domain nghiệp vụ
    │   ├── ai/components/           # AdminAiAssistantModal
    │   ├── classes/components/      # ClassManagementModal
    │   ├── dashboard/components/    # Dashboard, Header, FilterBar, StudentTable, KpiCards, Login, IpBlocked, AppInfo
    │   ├── parent/components/       # ParentPortal + 4 Tabs + ParentModals + parentTypes
    │   ├── schedule/components/     # ClassroomScheduleMatrix + matrix/, DailyAttendance, MakeUpClasses, Availability
    │   ├── settings/components/     # SettingsModal + 9 tab cấu hình độc lập
    │   ├── staff/components/        # StaffManagementModal (GV, Nhân viên, Nhóm quyền RBAC)
    │   ├── students/components/     # StudentForm, StudentDetail, ChangeStatus, StatusLog, SmartExcelImport
    │   ├── system/components/       # SystemLoginScreen, Tabs (Schools, Feedbacks, Maintenance, AI, Account) & Modals
    │   ├── teacher/components/      # TeacherLoginScreen, Tabs (Attendance, Schedule, StudentsMakeups, Leave) & Modals
    │   └── tuition/components/      # MonthlyTuition, MonthlySummary, QuickAudit, ReminderQueue, ZaloReminder, Receipt
    ├── components/ui/               # UI primitives dùng chung: Toast, MonthPicker, MaintenanceGuard
    ├── server/
    │   ├── db/                      # client.ts, index.ts (singleton initDb), schema-core, schema-domain, schema-migrations, seed
    │   ├── http/response.ts         # Chuẩn phản hồi HTTP ok() / fail() / HTTP_STATUS
    │   ├── settings/schoolSettings.ts # Nguồn sự thật cấu hình theo school_id
    │   └── services/                # 40 service chứa toàn bộ nghiệp vụ, RBAC & truy vấn SQL
    ├── lib/                         # Pure logic & adapters dùng chung (tuition/, wallet, sessionToken, passwordHash, localhostGuard, logger...)
    └── types/                       # 9 domain types: common, school, catalog, student, teacher, class, finance, feedback, lesson
```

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
3. **Custom Domain & Subdomain (`/api/resolve-domain`):**
   - Ánh xạ `Host` / `x-forwarded-host` tới `domain` hoặc `subdomain` của từng cơ sở với in-memory cache.
   - Khi mở từ tên miền riêng của Cơ sở A, đăng nhập `/admin`, `/giao-vien` và `/phu-huynh` bị khóa chặt vào phạm vi `school_id` của Cơ sở A.

---

## 5. Tích hợp Bên ngoài (External Integrations)

- **SePay Webhook (`/api/sepay/webhook`):** Gạch nợ học phí tự động theo cú pháp `[PREFIX] [MÃ_HS]` hoặc SĐT, đồng bộ Ví Giờ Học và gửi báo cáo Zalo Admin.
- **Zalo Bot Platform (`/api/zalo-bot`, `/api/zalo-bot/webhook`):** Nhắc học phí tự động, cảnh báo sự kiện vận hành cho Admin và chạy Trợ lý AI qua Zalo Bot.
- **AI Tool Calling (`src/lib/aiBrain.ts`, `src/lib/aiTools.ts`):** Đọc ngữ cảnh vận hành tuân thủ RBAC (chỉ nạp doanh thu/nợ khi tài khoản có `revenue.reports` / `tuition.view`) và hỗ trợ Function Calling.
- **Excel Smart Import/Export (`SmartExcelImportModal.tsx`, `src/lib/exportExcel.ts`):** Bóc tách lịch học tự nhiên và xuất báo cáo `.xlsx`.

---

## 6. Nhật ký Cập nhật Kiến trúc

| Ngày | Tác giả / Subagent | Thay đổi kiến trúc | Trạng thái |
|---|---|---|---|
| 2026-11-20 | Main Agent / `scope-planner` | Tái cấu trúc domain-driven: 40 route wrapper mỏng + `server/services`, 11 domain `features/`, `src/types/`, `src/lib/tuition/`, `src/server/db/`, `schoolSettings` | Hoàn thành |
| 2026-11-28 | Main Agent / `ui-builder` | Tách nốt 6 monolith lớn (`ClassroomScheduleMatrix`, `SettingsModal`, `Dashboard`, `ParentPortal`, `/giao-vien`, `/he-thong`), tách `localhostGuard.ts`, thêm `initPromise` trong `src/server/db/index.ts` | Hoàn thành |
