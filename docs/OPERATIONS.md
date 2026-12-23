# OPERATIONS.md — Cấu hình Môi trường, Triển khai, Hiệu năng & Sự cố đã biết

> **Dành cho:** `security-auditor`, `qa-walkthrough`, `perf-optimizer`, `bug-investigator`.  
> Tài liệu vận hành toàn diện cho môi trường Local LAN, VPS Production, biến môi trường và sổ theo dõi kỹ thuật.

---

## 1. Biến Môi trường (`.env`)

Sao chép [`.env.example`](../.env.example) thành `.env` tại thư mục gốc (file `.env` bị `.gitignore` chặn, tuyệt đối không commit secret).

| Biến môi trường | Mặc định / Ví dụ | Mô tả |
|---|---|---|
| `SYSTEM_ADMIN_USERNAME` | `hethong` | Tài khoản đăng nhập quản trị hệ thống toàn cục |
| `SYSTEM_ADMIN_PASSWORD` | *(chuỗi mạnh $\ge 12$ ký tự)* | Mật khẩu tối cao (tránh dùng giá trị mặc định yếu) |
| `SYSTEM_ADMIN_SECRET` | *(chuỗi ngẫu nhiên $\ge 32$ ký tự)* | Khóa bí mật ký HMAC token quản trị hệ thống |
| `SESSION_SECRET` | *(để trống fallback về `SYSTEM_ADMIN_SECRET`)* | Khóa ký token cho School Admin, Teacher, Parent |
| `SESSION_STRICT` | `""` hoặc `on` | Đặt `on` để từ chối hoàn toàn token cũ chưa ký |
| `HETHONG_GUARD` | `""` (BẬT) hoặc `off` | Đặt `off` khi cần mở qua SSH tunnel |
| `HETHONG_ALLOWED_IPS` | `""` hoặc `"1.2.3.4,5.6.7.8"` | Whitelist IP bổ sung cho Localhost Guard |
| `NODE_ENV` | `production` / `development` | Môi trường vận hành ứng dụng |
| `AI_BASE_URL` | *(tùy chọn, fallback sau DB)* | Base URL chuẩn OpenAI-compatible khi bật Trợ lý AI qua `.env` |
| `AI_API_KEY` | *(tùy chọn, fallback sau DB)* | API Key cho Trợ lý AI & Trợ lý Zalo Admin ngôn ngữ tự nhiên |
| `AI_MODEL` | `gemini-3.8-flash` | Tên model AI mặc định khi dùng biến môi trường |
| `ROOT_DOMAINS` | `""` hoặc `"app.tenmiengoc.vn"` | Danh sách domain gốc (phân tách dấu phẩy) cho phép đăng nhập tất cả cơ sở; IP VPS và `localhost` mặc định luôn là host gốc |

*(Cấu hình SePay & Zalo Bot theo từng cơ sở nằm trong bảng `schools` và quản lý qua `schoolSettings.ts` thay vì `.env`).*

---

## 2. Triển khai, Backup & Nâng cấp

### 2.1. Yêu cầu Hạ tầng & Lưu ý Serverless
- Do cơ sở dữ liệu là **SQLite nhúng (`data/admin.db`)**, ứng dụng **yêu cầu máy chủ có filesystem bền vững** (Windows/Linux LAN server hoặc VPS dùng PM2/Systemd/Docker volume) — không phù hợp với môi trường serverless stateless không lưu disk.

### 2.2. Chạy LAN hoặc VPS với PM2 + NGINX
```bash
npm install
npm run build
# Mở lắng nghe trên mạng LAN:
npx next start -H 0.0.0.0 -p 3000
# Hoặc chạy với PM2 trên VPS:
pm2 start npm --name "student-tuition-admin" -- run start
```
**Cấu hình bắt buộc khi đặt sau Reverse Proxy (NGINX):**
```nginx
proxy_set_header X-Forwarded-For $remote_addr;
proxy_set_header Host $host;
```
Nếu thiếu `X-Forwarded-For`, cả Localhost Guard và IP Whitelist chỉ thấy `127.0.0.1` của NGINX.

### 2.3. Sao lưu, Khôi phục & Auto-Upgrade
- **Sao lưu / Khôi phục:** Sao chép/khôi phục nguyên tệp `data/admin.db` (tốt nhất khi server tạm dừng ghi hoặc copy cùng file `-wal` nếu có) **cùng thư mục `data/uploads/`** (chứa ảnh Website giới thiệu của các trung tâm).
- **Auto-Upgrade ([run-upgrade.js](../scripts/run-upgrade.js)):** Tự động bật cờ `.maintenance` (hiện trang `/maintenance`), sao lưu `.env` trước `git pull`, cài dependencies, `npm run build`, phục hồi `.env` và gỡ `.maintenance`.

### 2.3b. Reverse Proxy Đa Tên Miền + Auto-SSL với Caddy (On-Demand TLS)
Khi gắn domain riêng cho nhiều trung tâm trên cùng 1 VPS (trỏ DNS `A record` của từng domain về IP VPS), cấu hình Caddy tự cấp SSL tự động cho mọi domain đã đăng ký trong hệ thống:
```caddyfile
{
  on_demand_tls {
    ask http://127.0.0.1:3000/api/resolve-domain
  }
}

https:// {
  tls {
    on_demand
  }
  reverse_proxy 127.0.0.1:3000 {
    header_up X-Forwarded-For {remote_host}
    header_up X-Forwarded-Host {host}
    header_up Host {host}
  }
}
```
Endpoint `GET /api/resolve-domain?ask=<domain>` chỉ trả `200 OK` cho domain nằm trong `schools.domain` / `schools.subdomain` hoặc `ROOT_DOMAINS`, tránh bị bên ngoài lạm dụng cấp chứng chỉ rác.

### 2.4. Quy tắc Bảo vệ Server (Strict Deployment Guard)
- **AI Agent nghiêm cấm tự ý chạy `npm start`, `npm run dev` ở chế độ nền hoặc tự SSH/deploy lên VPS/Production** khi chưa có yêu cầu trực tiếp từ người dùng. Nhiệm vụ phát triển chỉ kiểm chứng bằng `npm run verify`.

### 2.5. Vận hành Zalo Bot: Localhost (Poller 24/7) vs Production (Webhook HTTPS)
Zalo Bot Platform quy định cơ chế **Long-polling (`getUpdates`)** và **Webhook (`setWebhook`) loại trừ lẫn nhau**:
- **Trên máy Local (`localhost`):** Tuyệt đối không gắn Webhook (`setWebhook` bị UI và API chặn với URL local). Nếu Bot từng gắn Webhook trước đó, bấm **Tắt Webhook (Dùng Local)** (`deleteWebhook`) ➔ dùng **Lấy Chat ID gần đây** (lắng nghe live 25s) hoặc bật **Trợ Lý Zalo (Local)** (`zalo-bot-poller.service.ts`) để nhận lệnh 24/7 khi server chạy. Local Poller sử dụng hàng đợi bất đồng bộ độc lập theo từng `chatId` để không chặn vòng poll kế tiếp và tự phục hồi khi gặp `409` tạm thời.
- **Trên Server/VPS có Domain HTTPS:** Bấm **Kích Hoạt Tự Động** để đăng ký Webhook kèm `secret_token`; hệ thống tự động tắt Local Poller (nếu đang chạy) và xử lý mọi tin nhắn tức thì qua `POST /api/zalo-bot/webhook`.

---

## 3. Ngân sách Hiệu năng (Performance Budget)

| Chỉ số | Mục tiêu | Biện pháp hiện có |
|---|---|---|
| Phản hồi API LAN/Localhost | $< 50\text{ms}$ | Singleton `initDb()` + `PRAGMA busy_timeout = 5000`; in-memory cache cho `resolve-domain` |
| Tính toán danh sách 500 HS | $< 30\text{ms}$ | Memoize `filteredStudents`, KPI & tổng hợp công nợ bằng `useMemo`/`useCallback` |
| DOM Render & Bundle | Gọn nhẹ | Render modal lớn có điều kiện (`isOpen`) + tách sub-components theo từng tab/modal |

---

## 4. Sự cố Đã Biết & Nợ Kỹ thuật (Known Issues Log)

| Mã | Vấn đề / Bối cảnh | Cách xử lý / Trạng thái | Ngày |
|---|---|---|---|
| **KI-001** | Thiếu `node_modules` gây lỗi `eslint`/`next` | Chạy `npm install` với Node `>= 22.18.0` | 2026-10-29 |
| **KI-002** | Proxy NGINX che mất IP thật client | Cấu hình `X-Forwarded-For` và `Host` như Mục 2.2 | 2026-10-29 |
| **KI-003** | SQLite `SQLITE_BUSY` khi ghi đồng thời hoặc 11 worker build | Đã xử lý bằng singleton `initPromise` + `PRAGMA busy_timeout = 5000` tại `src/server/db/index.ts` | 2026-11-28 |
| **KI-004** | Mất giờ học trong Side Drawer với ca giờ chẵn | Đã chuẩn hóa `parseStudentScheduleSlots` | 2026-10-29 |
| **KI-005** | Không thêm/hiển thị được giáo viên mới | Đã gộp vào `StaffManagementModal` + truyền đúng `schoolId` & auth header | 2026-10-29 |
| **KI-006** | Zalo Bot `getUpdates` bỏ sót tin vì `data.result` trả về object đơn & timeout 408 | Đã chuẩn hóa parser hỗ trợ object đơn/lồng/mảng + 25s live listener & Poller 24/7 (`KI-011`) | 2026-11-29 |
| **KI-007** | Rò rỉ dữ liệu chéo giữa các cơ sở | Đã khóa bằng `resolveSchoolScopeForAdmin()`, xóa fallback `school-default`, tách `schoolSettings.ts` | 2026-11-19 |
| **KI-008** | Admin mới bị gán nhãn Nhân viên | Đã migration gán `is_owner = 1` & tự seed vai trò chuẩn | 2026-11-16 |
| **KI-009** | Vòng lặp tải lại vô hạn trên `/admin` | Đã ổn định dependency `useEffect` và object reference | 2026-11-16 |
| **KI-010** | Thiếu Bearer token trên 3 portal phụ, `confirm()`, class 850, SĐT giả & 6 file monolith | Đã xử lý triệt để & kiểm soát tự động bằng `check-guardrails.js` | 2026-11-28 |
| **KI-011** | Bot Zalo chạy local mất token khi test, lệch `secret_token` / payload, hoặc xung đột Webhook cũ khi gọi `getUpdates` | Đã tự lưu token khi Test Bot/Admin, thêm `deleteWebhook` + `getWebhookInfo`, thống nhất `zaloBotPayload.ts` & Trợ lý Admin Local Poller | 2026-11-29 |
| **KI-012** | AI/Zalo từng gán nhầm Zalo Chat ID (hex/dài) vào ô SĐT, Local Poller bị nghẽn khi AI xử lý lâu, hoặc Bot xưng nhầm tên Admin thay vì tên cơ sở | Đã tách bạch SĐT vs Zalo Chat ID (`aiZaloChatId.ts`), xử lý hàng đợi theo từng `chatId` trên Poller & cố định danh tính cơ sở qua `aiSystemPrompt.ts` | 2026-11-30 |
| **KI-013** | Máy chủ VPS bị chặn/timeout kết nối `fonts.gstatic.com` làm `next build` thất bại khi tải font Google | Đã gỡ `next/font/google` khỏi `src/app/layout.tsx`, định nghĩa `--font-geist-sans` & `--font-geist-mono` bằng system UI font stack trong `globals.css` để `next build` chạy offline 100% | 2026-11-30 |
| **KI-014** | Next.js 16.4.6 `cacheComponents` báo lỗi prerender trên dynamic routes (`/tin-tuc/[slug]`, `/truong/[slug]`) do `usePathname()` trong `MaintenanceGuard` nằm ngoài `<Suspense>` | Đã tách `MaintenanceWatcher` bọc trong `<Suspense fallback={null}>` tại `src/components/ui/MaintenanceGuard.tsx` và gắn `/*turbopackIgnore: true*/` cho đọc/xóa ảnh động trong `site-media.service.ts` | 2026-12-23 |

### Nợ kỹ thuật theo dõi cho tương lai
- [ ] Bổ sung Rate Limiting tại `/api/parent` và `/api/teacher` chống quét SĐT.
- [ ] Thêm index SQLite cho `students(phone)` và `students(student_code)` khi quy mô vượt 10.000 học viên.
