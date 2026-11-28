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
| `npm run check:guardrails` | Quét 7 quy tắc bất biến (Zero-Residue, Thin API, Doc links...) | Khi sửa docs, API route hoặc thêm file |
| `npm test` | Chạy unit tests bằng `node --test tests/` | Khi sửa logic nghiệp vụ hoặc bảo mật |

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
