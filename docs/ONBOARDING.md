# ONBOARDING.md — Hướng dẫn 30 phút đầu cho Developer mới

> Tài liệu này giúp kỹ sư mới cài đặt môi trường, chạy dự án cục bộ, hiểu luồng xây dựng một tính năng end-to-end và vượt qua toàn bộ automated harness ngay từ PR đầu tiên.

---

## 1. Yêu cầu tiên quyết

- **Node.js `>= 22.18.0`** (khuyên dùng **Node 24 LTS** — trùng với CI tại [ci.yml](../.github/workflows/ci.yml)).  
  *Lý do bắt buộc:* Bộ test `npm test` dùng native TypeScript type-stripping của Node để chạy trực tiếp các file `.ts` trong `src/lib/`.
- **npm** đi kèm Node.js.
- **Lưu ý Windows PowerShell:** Luôn chạy qua `npm.cmd` / `npx.cmd` nếu PowerShell bật chính sách ExecutionPolicy hạn chế script `.ps1`.

---

## 2. Cài đặt & Khởi chạy cục bộ (5 phút)

```bash
# 1. Cài đặt dependencies (tự động kích hoạt Husky hooks nếu có Git)
npm install

# 2. Tạo file biến môi trường cục bộ từ mẫu chuẩn
cp .env.example .env
# Mở .env và đặt SYSTEM_ADMIN_PASSWORD, SYSTEM_ADMIN_SECRET theo nhu cầu dev

# 3. Khởi chạy server phát triển
npm run dev
```

Mở trình duyệt tại `http://localhost:3000`:
- Database SQLite cục bộ được tự động khởi tạo tại `data/admin.db` ngay ở request đầu tiên qua `initDb()` ([src/server/db/index.ts](../src/server/db/index.ts)).
- File `data/admin.db` và `.env` đã bị chặn trong [.gitignore](../.gitignore) — tuyệt đối không commit lên Git.

---

## 3. Bộ lệnh chuẩn cần thuộc lòng

| Lệnh | Mục đích | Khi nào chạy |
|---|---|---|
| `npm run dev` | Chạy Next.js dev server (`localhost:3000`) | Trong lúc phát triển |
| `npm run format` | Chuẩn hóa format với Prettier | Trước khi kiểm tra / commit |
| `npm run check` | Chạy `format:check` + `typecheck` + `lint` + `check:guardrails` + `test` | Nhanh chóng kiểm tra chất lượng trước khi push |
| `npm run verify` | Chạy toàn bộ `check` + `next build` (47 routes) | **Bắt buộc PASS 100%** trước khi hoàn thành task/PR |
| `npm run check:guardrails` | Quét **13 quy tắc bất biến** (Zero-Residue, File-Size Ratchet, Ranh giới tầng, Thin API, Doc Parity...) | Khi sửa docs, API route, import hoặc thêm file |
| `npm test` | Chạy **70 unit tests** (10 files) bằng `node --test tests/` | Khi sửa logic nghiệp vụ, bảo mật hoặc AI/Zalo |

---

## 4. Công thức thêm một tính năng mới từ A đến Z

Mọi tính năng đều đi qua đúng 5 tầng kiến trúc để giữ codebase sạch, cô lập đa cơ sở và dễ kiểm thử:

1. **Schema & Migration (`src/server/db/`):**
   - Bảng mới: thêm `CREATE TABLE IF NOT EXISTS` trong [schema-domain.ts](../src/server/db/schema-domain.ts) (luôn có cột `school_id`).
   - Cột mới: dùng `safeMigration(db, "ALTER TABLE ...")` trong `schema-core.ts` / `schema-domain.ts` / `schema-migrations.ts` — đọc thêm [DATABASE.md](./DATABASE.md).
2. **Domain Types (`src/types/`):**
   - Định nghĩa interface/type mới tại `src/types/<domain>.ts` (tuyệt đối không dùng `any`; tái xuất qua `src/lib/types.ts` nếu cần tương thích).
3. **Business Logic & Service (`src/server/services/`):**
   - Mọi truy vấn SQLite, kiểm tra quyền `hasPerm(...)` và cô lập cơ sở `resolveSchoolScopeForAdmin(...)` phải viết trong `src/server/services/<name>.service.ts`.
   - Tham khảo helper phản hồi chuẩn `ok()` / `fail()` tại [response.ts](../src/server/http/response.ts).
4. **Thin API Route (`src/app/api/`):**
   - File `route.ts` chỉ được chứa **wrapper <= 60 dòng** gọi hàm từ `src/server/services/`, tuyệt đối không import `@/server/db` hay `@/lib/db`.
5. **UI Feature Module (`src/features/<domain>/components/`):**
   - Tách tab/modal gọn (ngân sách mềm `<= 400` dòng/component), dùng `key`-remount cho modal, hỗ trợ đủ Light/Dark mode và mobile responsive — đọc [FRONTEND_GUIDE.md](./FRONTEND_GUIDE.md).
6. **Unit Test & Verification:**
   - Thêm unit test thuần trong `tests/unit/`, chạy `npm run verify` và cập nhật nhật ký ở cuối tài liệu `docs/` tương ứng.

### 4.1. 3 Công thức Thêm Nhanh Hay Dùng Nhất (Chống Viết Nhầm Tầng)

| Cần thêm mới | Điền đúng các tệp này theo thứ tự | Guardrails sẽ tự kiểm gì? |
|---|---|---|
| **API Endpoint mới** | 1) Logic/SQL + Auth vào `src/server/services/<name>.service.ts` ➔ 2) Wrapper `<= 60` dòng tại `src/app/api/<path>/route.ts` ➔ 3) Khai báo đường dẫn vào [API_REFERENCE.md](./API_REFERENCE.md) | Chặn wrapper `> 60` dòng, chặn import DB trong `route.ts`, chặn quên khai báo docs |
| **Tool AI / Lệnh Zalo Admin** | 1) Schema + Permission key vào [aiTools.ts](../src/lib/aiTools.ts) ➔ 2) Xử lý vào module `*Query*.ts` ([aiToolsQuery.ts](../src/lib/aiToolsQuery.ts), [aiAdminExtraQuery.ts](../src/lib/aiAdminExtraQuery.ts)) hoặc `*Actions*.ts` ([aiToolsActions.ts](../src/lib/aiToolsActions.ts) kèm [aiConfirmGuard.ts](../src/lib/aiConfirmGuard.ts) cho thao tác nhạy cảm) ➔ 3) Nối `/lenh` vào [zaloAssistantCommands.ts](../src/lib/zaloAssistantCommands.ts) | Chặn thiếu `AI_TOOL_PERMISSION_MAP`, chặn rò rỉ dữ liệu ngoài `school_id`, chặn dùng chung file client |
| **Bảng hoặc Cột DB mới** | 1) `CREATE TABLE` (có `school_id`) hoặc `safeMigration()` trong `src/server/db/` ➔ 2) Cập nhật interface trong `src/types/` (chỉ import relative `./`) ➔ 3) Khai báo lại trong [DATABASE.md](./DATABASE.md) | Chặn import sai tầng trong `src/types/`, chặn commit `data/admin.db` |

### 4.2. Checklist 60 Giây Trước Khi Mở PR

- [ ] File mới tạo `<= 650` dòng; không nhét thêm logic vào các file lớn cũ (tách sang file con).
- [ ] Module mới trong `src/lib/` dùng được cho UI thì **tuyệt đối không import** `@/server/*`, `db`, `crypto`, `fs`, `@libsql/client`.
- [ ] Không có `console.*`, `alert/confirm/prompt`, code comment-out hay file trong `scripts/dev/`.
- [ ] Chạy `npm run format && npm run verify` PASS 100%, `git status` không dính `data/*.db` hay `.env`.

---

## 5. Các bẫy thường gặp khi mới vào dự án

1. **Lỗi ESLint React 19 `react-hooks/immutability`:** Mọi hàm được gọi bên trong `useEffect` phải được khai báo **phía trên** `useEffect` (dùng `const fn = useCallback(...)` hoặc định nghĩa ngay trong `useEffect`).
2. **Lỗi ESLint `react-hooks/set-state-in-effect`:** Không gọi `setState` đồng bộ trong `useEffect` để copy prop vào state — hãy truyền prop `key` để React remount component khi đối tượng thay đổi.
3. **Lệnh `no-console` và `no-alert`:** Cấm `console.*`, `alert()`, `confirm()`, `prompt()` trong `src/`. Hãy dùng `createLogger("scope")` ([logger.ts](../src/lib/logger.ts)), `useToast()` ([Toast.tsx](../src/components/ui/Toast.tsx)), hoặc UI xác nhận 2 bước inline.
4. **Quyền chỉnh sửa dữ liệu đa cơ sở:** Không bao giờ tin `school_id` thô từ query/header mà chưa qua `resolveSchoolScopeForAdmin()`.
5. **Không chạy server nền hoặc deploy tự phát:** Nếu dùng AI Agent hỗ trợ, Agent chỉ kiểm chứng bằng `npm run verify` (`next build`), không tự khởi động `npm start`/`npm run dev` hoặc deploy server khi chưa được yêu cầu đích danh.

---

## 6. Nhật ký Cập nhật

| Ngày | Nội dung | Tác giả | Trạng thái |
|---|---|---|---|
| 2026-11-28 | Khởi tạo tài liệu Onboarding 30 phút cho kỹ sư mới | Main Agent | Hoàn thành |
| 2026-11-29 | Bổ sung 3 công thức thêm nhanh (API, Tool AI/Zalo, DB Migration), checklist 60s PR & đồng bộ 13 invariants | Main Agent | Hoàn thành |
| 2026-11-30 | Cập nhật số lượng 70 unit tests (10 files) và công thức thêm tool AI theo kiến trúc module hóa + xác nhận 2 bước | Main Agent | Hoàn thành |
