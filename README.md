# Student Tuition Admin

Nền tảng quản trị trung tâm đào tạo & đối soát học phí đa cơ sở (**Multi-Tenant Education & Tuition Platform**) xây dựng trên **Next.js 16 (App Router)**, **React 19**, **TypeScript strict**, **Tailwind CSS v4** và **SQLite nhúng (`@libsql/client`)**.

---

## 1. Phân hệ Chức năng Chính

1. **Cổng Phụ Huynh (`/` hoặc `/phu-huynh`):**
   - Đăng nhập bằng số điện thoại đăng ký (HMAC token TTL 7 ngày).
   - Tra cứu lịch học cố định, sổ học tập (đánh giá sao, nhận xét, bài tập), học phí và biên lai điện tử.
   - Báo nghỉ trực tuyến tích lũy Ví Giờ Học bù và tự chọn ca bù trống chỗ theo sĩ số thời gian thực.
2. **Cổng Giáo Viên (`/giao-vien`):**
   - Thiết kế Mobile-First; đăng nhập bằng SĐT + mật khẩu bắt buộc.
   - Xem lịch dạy theo ca, danh sách lớp phụ trách, nhận diện học sinh `[HỌC BÙ]`, điểm danh & nhận xét 2 chiều và gửi đơn xin nghỉ.
3. **Bảng Điều Khiển Quản Trị Cơ Sở (`/admin`):**
   - Giao diện Minimalist SaaS đồng bộ đa cổng (`/phu-huynh`, `/giao-vien`, `/admin`) với 5 khu vực làm việc trên Sidebar, hỗ trợ Light/Dark mode và Cài đặt Cơ sở gọn gàng 4 phân nhóm (`Đào tạo & Lịch`, `Học phí & Gói`, `Đối soát & VietQR`, `Zalo Bot & Trợ lý`).
   - Phân quyền nhân viên chi tiết (RBAC), chuyển chi nhánh trong cùng tổ chức, bảo vệ bằng IP Whitelist & Custom Domain.
   - Tách bạch Giờ mở cửa cơ sở với Sĩ số Lớp học (`classes.max_students` SSOT + ngưỡng cảnh báo lớp đông), gói học phí đa chu kỳ, công nợ & nợ dồn, Ví Giờ Học (`hour_ledger`), đối soát ngân hàng tự động SePay Webhook, hàng đợi nhắc học phí Zalo / Zalo Bot, ma trận ca học 7 ngày và Smart Excel Import/Export.
   - **Trợ lý AI & Zalo Bot Toàn năng (25 tools):** Hỗ trợ cả Web Chat (tự làm mới Dashboard) lẫn Zalo Bot (Local Poller 24/7 hàng đợi theo `chatId` & Webhook HTTPS) với **cơ chế xác nhận 2 bước** cho thao tác nhạy cảm và bộ lệnh nhanh (`/menu`, `/dshs`, `/catrong`, `/sepay`, `/setchatid`, ...).

---

## 2. Yêu cầu Hệ thống & Cài đặt Nhanh (Quickstart)

- **Node.js `>= 22.18.0`** (khuyên dùng **Node 24 LTS** để tương thích CI và native TypeScript test runner).
- **Hạ tầng chạy:** Máy chủ Windows/Linux LAN hoặc VPS có filesystem bền vững để lưu `data/admin.db`.

```bash
# 1. Cài dependencies (tự động kích hoạt Husky hooks nếu có Git)
npm install

# 2. Tạo file biến môi trường cục bộ từ mẫu chuẩn
cp .env.example .env

# 3. Khởi chạy môi trường phát triển
npm run dev
```

Mở [http://localhost:3000](http://localhost:3000). Dữ liệu SQLite được khởi tạo tự động tại `data/admin.db` (tệp `.env` và `data/*.db` được `.gitignore` chặn tuyệt đối).

---

## 3. Lệnh Vận hành & Kiểm tra Chất lượng

| Lệnh | Mục đích |
|---|---|
| `npm run dev` | Chạy server phát triển |
| `npm run format` | Chuẩn hóa code bằng Prettier |
| `npm run check:guardrails` | Quét **13 bất biến kiến trúc** trong `scripts/check-guardrails.js` |
| `npm test` | Chạy **70 unit tests** trên 10 file (`node --test tests/`) |
| `npm run check` | Chạy `format:check` + `typecheck` + `lint` + `check:guardrails` + `test` |
| `npm run verify` | Chạy toàn bộ `check` + `build` (**bắt buộc PASS trước mọi PR/release**) |
| `npm run build` | Biên dịch bản sản xuất (Next.js Turbopack) |
| `npm start` | Chạy server production mở lắng nghe mạng LAN (`0.0.0.0:3000`) |

---

## 4. Bản đồ Tài liệu Kỹ thuật

- **Bắt đầu trong 30 phút:** [docs/ONBOARDING.md](./docs/ONBOARDING.md)
- **Engineering Handbook (13 file chuẩn):** [docs/INDEX.md](./docs/INDEX.md)
- **Điều phối AI Agent & Subagents:** [AGENTS.md](./AGENTS.md) · [CLAUDE.md](./CLAUDE.md)
- **Mẫu Pull Request:** [.github/PULL_REQUEST_TEMPLATE.md](./.github/PULL_REQUEST_TEMPLATE.md)

---

## 5. Ngăn xếp Công nghệ

- **Frontend / Full-stack:** Next.js 16.4.6 (App Router), React 19.3.0, TypeScript 5, Tailwind CSS v4, Lucide Icons, `html2canvas`, `xlsx`.
- **Database:** SQLite qua `@libsql/client` (`data/admin.db`), in-code idempotent migration tại `src/server/db/`.
- **Quality & CI Harness:** Prettier, ESLint v9 (`no-console`, `no-alert`, `no-debugger`), `scripts/check-guardrails.js` (**13 invariants**), `node --test` (**70 unit tests**), Husky + `lint-staged`, GitHub Actions CI (Node 24).
