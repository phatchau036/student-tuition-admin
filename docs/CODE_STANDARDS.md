# CODE_STANDARDS.md — Chuẩn Chất lượng Mã nguồn, Tách Module & Quy trình Git

> **Dành cho:** `code-reviewer`, toàn bộ lập trình viên và AI Agent.  
> **Nguồn sự thật duy nhất** về quy chuẩn code, logging, ngân sách kích thước (File-Size Ratchet), công thức tách module chống rối, đặt tên và kỷ luật Git.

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
| Hardcode URL `https://bot-api.*` ngoài [zaloBotPayload.ts](../src/lib/zaloBotPayload.ts) | Dùng `buildZaloBotApiUrl()` hoặc `sendZaloBotTextMessage()` | `check-guardrails` |

---

## 2. Quy ước Đặt tên & Cấu trúc Module

- **React Component:** `PascalCase.tsx` (`DashboardHeader.tsx`, `ReceiptModal.tsx`), gắn `"use client";` ở dòng 1 khi dùng hooks.
- **Library / Helper / Service:** `camelCase.ts` (`authHelper.ts`, `zaloBotPayload.ts`) hoặc `<resource>.service.ts` trong `src/server/services/`.
- **API Route Wrapper (`src/app/api/**/route.ts`):** Tên `route.ts`, **giới hạn `<= 60` dòng**, **không import trực tiếp `@/server/db` hay `@/lib/db`**, và phải ủy quyền xử lý sang `src/server/services/`.
- **Event handlers:** Tiền tố `handle...` (`handleSubmit`, `handleLogout`). **Boolean:** `is...`, `has...`, `can...`.
- **Import order:** external ➔ internal alias (`@/...`) ➔ relative ➔ `import type { ... }`. Dùng alias `@/` thay cho `../../` xuyên domain.

---

## 3. Logging, Error Handling & Type Safety

1. **Structured Logging ([logger.ts](../src/lib/logger.ts)):**
   - `const log = createLogger("api/students");`
   - `debug`/`info` chỉ xuất hiện ở dev; `warn`/`error` ghi cả production và tự động che khóa nhạy cảm (`password`, `token`, `secret`, `api_key`, `authorization`, `cookie`).
2. **Error Handling:**
   - API luôn bọc `try/catch`, dùng HTTP status chuẩn (`400`, `401`, `403`, `404`, `500`) qua `ok()` / `fail()` tại [response.ts](../src/server/http/response.ts).
   - Chỉ dùng `catch {}` cho `safeMigration()` hoặc nhánh phụ có comment giải thích lý do.
3. **TypeScript Strict (`strict: true`):**
   - **Cấm `any`** trong `src/` (ngoại lệ duy nhất: `DbRow` ở biên giới SQLite/JSON). Chuẩn hóa input bằng `String()`, `Number()`, `Boolean()` hoặc type guard.
   - Các interface dùng ở `client` và `tests` tuyệt đối giữ thuần TS (không `enum`, không constructor parameter properties, không import `@libsql/client` hay module Node ở file dùng chung client).

---

## 4. Ngân sách Kích thước File (File-Size Ratchet — Chống Phình Monolith)

| Loại tệp | Ngưỡng cảnh báo (`warning`) | Giới hạn cứng (`check-guardrails` fail) |
|---|---|---|
| API Route `route.ts` | — | **60 dòng** (chỉ wrapper chuyển tiếp) |
| File mới bất kỳ (`.ts`/`.tsx` không nằm trong `LEGACY_LINE_CEILINGS`) | **500 dòng** (gợi ý tách) | **650 dòng** (chặn pass) |
| File lớn hiện hữu nằm trong `LEGACY_LINE_CEILINGS` | In tỷ lệ dòng hiện tại / trần | **Vượt trần đóng băng** từng file (max `1900`) |

> **Nguyên tắc Ratchet:** Code mới không bao giờ được tạo monolith mới (> 650 dòng), và không được nhét thêm hàng trăm dòng vào file cũ đã lớn. Khi rút gọn được một file legacy xuống `<= 600` dòng, hãy xóa tên file khỏi `LEGACY_LINE_CEILINGS` trong [check-guardrails.js](../scripts/check-guardrails.js).

### 4.1. Công thức Tách Module Chống Rối (Scaling Playbook)

1. **Tách Pure Helper Client/Test khỏi Server I/O:**
   - *Quy tắc:* Không bao giờ để code parser, format URL, validate dữ liệu chung file với `getDb()`, `crypto`, `fs` hoặc `@libsql/client`.
   - *Mẫu chuẩn:* [zaloBotPayload.ts](../src/lib/zaloBotPayload.ts) (100% thuần, import được từ React Client, Server API lẫn `node --test`) + [zaloBotSecret.ts](../src/lib/zaloBotSecret.ts) (Node `crypto`) + [zaloBot.ts](../src/lib/zaloBot.ts) (DB + HTTP `fetch`).
2. **Tách Service Lớn theo Trách nhiệm (`read` / `write` / `runtime`):**
   - *Khi service/lib vượt 450–500 dòng:* Tách nhánh đọc (`*Query.ts`) và nhánh ghi (`*Actions.ts`), hoặc tách vòng lặp nền (`zalo-bot-poller.service.ts`) khỏi logic xử lý tin nhắn (`zalo-bot-assistant.service.ts`) và REST handler (`zalo-bot.service.ts`).
3. **Tách Modal / Trang Lớn trong `src/features/`:**
   - `ParentModals.tsx` / `tabs/*.tsx` / `*Types.ts`: State chính giữ ở container cha (hoặc custom hook), từng Tab chỉ nhận props thuần + callback; Sub-modal tách thành component riêng kèm prop `key` để remount sạch.
4. **Thêm AI Tool / Lệnh Zalo mới:**
   - Tách logic kiểm tra/chuẩn hóa thuần sang pure helper (`aiZaloChatId.ts`, `aiSepaySettings.ts`, `aiSystemPrompt.ts`) để test được trên Node; khai báo schema trong `AI_ADMIN_TOOLS` + khóa quyền trong `AI_TOOL_PERMISSION_MAP` ([aiTools.ts](../src/lib/aiTools.ts)) ➔ cài logic vào các module đọc (`aiToolsQuery.ts`, `aiAdminExtraQuery.ts`, `aiCenterQueryTool.ts`) hoặc ghi (`aiToolsActions.ts`, `aiCenterManageTool.ts` kèm [aiConfirmGuard.ts](../src/lib/aiConfirmGuard.ts) cho thao tác nhạy cảm) ➔ nối slash command tại [zaloAssistantCommands.ts](../src/lib/zaloAssistantCommands.ts).

---

## 5. Quy tắc Git, Database & Commit

- **Tuyệt đối không commit:** `data/*.db`, `data/*.db-wal`, `data/*.db-journal`, `data/*.db-shm`, `.env`, `.env.local`, `.env.production`, `scripts/dev/*`. Thư mục `data/` chỉ giữ `data/.gitkeep` (được Guardrail #13 kiểm tra trực tiếp trên `git ls-files`).
- **Conventional Commits:** `feat:`, `fix:`, `refactor:`, `docs:`, `test:`, `security:`, `chore:`.
- **Pre-commit & PR Checklist:** Hook `.husky/pre-commit` tự chạy `lint-staged` + `npm run check:guardrails`. Trước khi push/PR, dùng mẫu [.github/PULL_REQUEST_TEMPLATE.md](../.github/PULL_REQUEST_TEMPLATE.md) và chạy `npm run verify`.

---

## 6. Nhật ký Chuẩn Code

| Ngày | Nội dung | Tác giả |
|---|---|---|
| 2026-11-20 | Ban hành chuẩn Zero-Residue, Logger Policy, Type Safety & File Size Budget | Main Agent |
| 2026-11-28 | Hợp nhất Conventions + Development + Git Rules vào CODE_STANDARDS; nâng cấp rule `no-alert` ESLint, Thin API Wrapper `<= 60` dòng và ngưỡng cứng file monolith trong `scripts/check-guardrails.js` | Main Agent |
| 2026-11-29 | Áp dụng File-Size Ratchet (`<= 650` dòng cho file mới + trần đóng băng file cũ), quy chuẩn tách module Client/Server & Read/Write (Scaling Playbook) và pre-commit guardrails | Main Agent |
| 2026-11-30 | Rút gọn 4 file (`SettingsModal`, `ZaloBotTab`, `AppInfoModal`, `DashboardHeader`) khỏi `LEGACY_LINE_CEILINGS` (còn 24 file legacy) và module hóa 25 AI tools giữ dưới ngưỡng 650 dòng/file mới | Main Agent |
| 2026-11-30 | Tách gọn `ClassManagementModal` (1.363 dòng → 468 dòng + 5 module con `<= 547` dòng) và rút khỏi `LEGACY_LINE_CEILINGS` (còn 23 file legacy) | Main Agent |
