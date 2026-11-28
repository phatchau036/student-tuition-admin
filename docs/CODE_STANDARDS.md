# CODE_STANDARDS.md — Chuẩn Chất lượng Mã nguồn & Quy trình Git

> **Dành cho:** `code-reviewer`, toàn bộ lập trình viên và AI Agent.  
> **Nguồn sự thật duy nhất** về quy chuẩn code, logging, kích thước file, đặt tên và kỷ luật Git.

---

## 1. Zero-Residue Rule (Quy tắc Không Để Lại Rác)

| ❌ Tuyệt đối cấm trong `src/` | ✅ Thay thế bắt buộc | Tự động kiểm tra |
|---|---|---|
| `console.log/warn/info/debug/error` (trừ [logger.ts](../src/lib/logger.ts)) | `log.debug/info/warn/error(...)` qua `createLogger(scope)` | ESLint + `check-guardrails` |
| `alert()`, `confirm()`, `prompt()` | `useToast()` hoặc UI xác nhận 2 bước inline | ESLint `no-alert` + `check-guardrails` |
| `debugger`, code comment-out | Xóa sạch trước khi kết thúc task | ESLint + `check-guardrails` |
| Class Tailwind sai (`slate-850`, `amber-850`) | `slate-800` / `slate-900` / `slate-950` | `check-guardrails` |
| Hardcode ngày test (`"2026-10-01"`), SĐT giả (`0909123456`) | `getTodayDateStr()`, `getCurrentMonthStr()`, `0901234567` | `check-guardrails` |
| File `*.test.*` / `*.spec.*` nằm trong `src/` | Đặt tại `tests/unit/` hoặc `tests/integration/` | `check-guardrails` |
| Script debug tạm còn sót trong `scripts/dev/` | Chạy xong xóa ngay trong cùng phiên/commit | `check-guardrails` |

---

## 2. Quy ước Đặt tên & Cấu trúc Module

- **React Component:** `PascalCase.tsx` (`DashboardHeader.tsx`, `ReceiptModal.tsx`), gắn `"use client";` ở dòng 1 khi dùng hooks.
- **Library / Helper / Service:** `camelCase.ts` (`authHelper.ts`, `sessionToken.ts`) hoặc `<resource>.service.ts` trong `src/server/services/`.
- **API Route Wrapper (`src/app/api/**/route.ts`):** Tên `route.ts`, **giới hạn `<= 60` dòng** và **không import trực tiếp `@/server/db` hay `@/lib/db`**. Mọi SQL và RBAC phải đặt trong `src/server/services/`.
- **Event handlers:** Tiền tố `handle...` (`handleSubmit`, `handleLogout`). **Boolean:** `is...`, `has...`, `can...`.
- **Import order:** external ➔ internal alias (`@/...`) ➔ relative ➔ `import type { ... }`. Dùng alias `@/` thay cho `../../` xuyên domain.

---

## 3. Logging, Error Handling & Type Safety

1. **Structured Logging (`src/lib/logger.ts`):**
   - `const log = createLogger("api/students");`
   - `debug`/`info` chỉ xuất hiện ở dev; `warn`/`error` ghi cả production và tự động che khóa nhạy cảm (`password`, `token`, `secret`, `api_key`, `authorization`, `cookie`).
2. **Error Handling:**
   - API luôn bọc `try/catch`, dùng HTTP status chuẩn (`400`, `401`, `403`, `404`, `500`) qua `ok()` / `fail()` tại [response.ts](../src/server/http/response.ts).
   - Chỉ dùng `catch {}` cho `safeMigration()` hoặc nhánh phụ có comment giải thích lý do.
3. **TypeScript Strict (`strict: true`):**
   - **Cấm `any`** trong `src/` (ngoại lệ duy nhất: `DbRow` ở biên giới SQLite/JSON). Chuẩn hóa input bằng `String()`, `Number()`, `Boolean()` hoặc type guard.

---

## 4. Ngân sách Kích thước File (File Size Budget)

| Loại tệp | Ngưỡng cảnh báo (`warning`) | Giới hạn cứng (`check-guardrails` fail) |
|---|---|---|
| API Route `route.ts` | — | **60 dòng** (chỉ wrapper chuyển tiếp) |
| React Component / Tab / Modal | 400 dòng (nên tách) | — |
| Library Module | 500 dòng (nên tách) | — |
| Bất kỳ file `.ts`/`.tsx` nào trong `src/` | **800 dòng** (in cảnh báo) | **1900 dòng** (chặn pass) |

---

## 5. Quy tắc Git, Database & Commit

- **Tuyệt đối không commit:** `data/*.db`, `data/*.db-wal`, `data/*.db-journal`, `data/*.db-shm`, `.env`, `.env.local`, `scripts/dev/*`. Thư mục `data/` chỉ giữ `data/.gitkeep`.
- **Conventional Commits:** `feat:`, `fix:`, `refactor:`, `docs:`, `test:`, `security:`, `chore:`.
- **PR Checklist:** Sử dụng mẫu tại [.github/PULL_REQUEST_TEMPLATE.md](../.github/PULL_REQUEST_TEMPLATE.md) và chạy `npm run verify` trước khi đẩy code.

---

## 6. Nhật ký Chuẩn Code

| Ngày | Nội dung | Tác giả |
|---|---|---|
| 2026-11-20 | Ban hành chuẩn Zero-Residue, Logger Policy, Type Safety & File Size Budget | Main Agent |
| 2026-11-28 | Hợp nhất Conventions + Development + Git Rules vào CODE_STANDARDS; nâng cấp rule `no-alert` ESLint, Thin API Wrapper `<= 60` dòng và ngưỡng cứng file monolith trong `scripts/check-guardrails.js` | Main Agent |
