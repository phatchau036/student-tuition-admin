# AUTH_SECURITY.md — Kiến trúc Xác thực, Phân quyền & Bảo mật Đa Cơ sở

> **Dành cho:** `security-auditor`, Main Agent.  
> **Quy tắc bắt buộc:** Mọi thay đổi ở đăng nhập, token phiên, phân quyền RBAC, IP Whitelist hoặc Webhook đều phải đối chiếu với tài liệu này và kiểm thử bằng `tests/unit/security.test.js`.

---

## 1. Ma trận Xác thực 4 Phân hệ

| Phân hệ | Đường dẫn | Xác thực đăng nhập | Token phiên (`src/lib/sessionToken.ts`) | Lớp phòng thủ bổ sung |
|---|---|---|---|---|
| **Super Admin** | `/he-thong` | Username + Password (`.env` / `settings`) | HMAC-SHA256 `system_admin` gắn `pwdHash` | Localhost Guard (`src/proxy.ts` trả `404`), polling phiên 20s |
| **School Admin** | `/admin` | Username + Password (`scrypt$` hash + salt) | HMAC-SHA256 `school_admin` gắn `pwdHash` | IP Whitelist (`403`), Tenant Domain Lock, RBAC phân quyền |
| **Teacher Portal** | `/giao-vien` | SĐT + **Mật khẩu bắt buộc** | HMAC-SHA256 `teacher` gắn `schoolId` & `pwdHash` | Tenant Domain Lock, chặn hoàn toàn dữ liệu học phí/doanh thu |
| **Parent Portal** | `/`, `/phu-huynh` | SĐT học sinh (hoặc tên + SĐT trùng) | HMAC-SHA256 `parent` chứa `studentIds`, TTL 7 ngày | Tenant Domain Lock, chặn hành động `confirm_payment` (`403`) |

---

## 2. Cơ chế Mã hóa & Token Phiên

### 2.1. Băm mật khẩu an toàn (`src/lib/passwordHash.ts`)
- Mật khẩu mới hoặc sau khi đổi/đăng nhập được băm bằng `crypto.scryptSync` + salt ngẫu nhiên 16 bytes, lưu dưới dạng `scrypt$<saltHex>$<derivedHex>`.
- Hàm `verifyPassword()` hỗ trợ:
  - So khớp `crypto.timingSafeEqual` trên buffer `scrypt` đối với hash hiện đại.
  - Fallback so sánh constant-time trên digest SHA-256 đối với mật khẩu cũ chưa kịp nâng cấp (đồng thời nâng cấp ngầm sang `scrypt$` khi đăng nhập thành công).

### 2.2. Ký & Hủy phiên tức thì (`src/lib/sessionToken.ts`)
- Mọi token có định dạng `base64url(payload).hmac32hex` được kiểm tra chữ ký bằng `timingSafeEqual`.
- Đặt `SESSION_STRICT=on` trong `.env` để từ chối hoàn toàn token School Admin cũ chưa ký.
- **Instant Session Invalidation:** `pwdHash` được nhúng trong token của Super Admin, School Admin và Teacher. Khi đổi mật khẩu (kể cả khi admin hệ thống reset pass của cơ sở), toàn bộ token cũ trên mọi thiết bị lập tức mất hiệu lực (`401`).

---

## 3. Các Lớp Phòng thủ Chủ động

1. **Localhost Cloaking Guard (`src/proxy.ts` & `src/lib/localhostGuard.ts`):**
   - Che chắn `/he-thong/:path*`, `/api/system`, `/api/system/auth`, `/api/system/team`, `/api/system/upgrade`.
   - Đọc `x-forwarded-for` → `x-real-ip` → `cf-connecting-ip` → `host`, chuẩn hóa `::ffff:127.0.0.1` → `127.0.0.1`. Khi đứng sau reverse proxy (có IP header), không cho phép giả mạo `Host: localhost`.
   - Hỗ trợ `HETHONG_GUARD=off` và `HETHONG_ALLOWED_IPS` cho vận hành SSH tunnel/VPN. Request ngoài whitelist nhận `404 Not Found`.
2. **IP Whitelist theo Cơ sở (`/api/admin/check-ip` & `src/lib/ipHelper.ts`):**
   - Khi `schools.ip_restriction_enabled = 1`, chỉ các IP nằm trong `allowed_ips` được mở màn hình `/admin` (ngoài danh sách trả `403`).
3. **Cô lập Tenant & Tổ chức (`resolveSchoolScopeForAdmin()`):**
   - Tài khoản cơ sở chỉ được chuyển sang chi nhánh (`x-school-id` / `?school_id`) nằm trong cùng `parent_school_id`.
   - Tài khoản đăng nhập qua Custom Domain / Subdomain chỉ truy cập được đúng cơ sở của domain đó.
4. **Thực thi RBAC Phía Server (Zero Trust UI):**
   - Toàn bộ endpoint tài chính (`/api/students`, `/api/payments`, `/api/tuition-override`, `/api/reconciliation/summary`, `/api/admin/tuition-reminders`, `/api/ai/chat`, `/api/packages`, `/api/settings`) đều kiểm tra quyền ở server (`hasPerm`) và tự ẩn/zero dữ liệu nhạy cảm nếu thiếu quyền `tuition.view`, `revenue.reports` hoặc `settings.manage`.
5. **SePay Webhook Fail-Closed:**
   - Từ chối hoàn toàn bằng HTTP `401` nếu chưa cơ sở nào cài `sepay_api_key` (không bao giờ fail-open); so khớp `timingSafeEqual` trên digest SHA-256 của `Authorization: Apikey ...` và đối chiếu `accountNumber`/`subAccount` + `schools.reconciliation_mode` để cô lập tuyệt đối theo cơ sở.
6. **Phòng chống SQLi, XSS & Lộ log:**
   - 100% truy vấn DB dùng parameterized `args: [...]`, tuyệt đối không nối chuỗi SQL.
   - Không dùng `dangerouslySetInnerHTML` với input người dùng; [logger.ts](../src/lib/logger.ts) tự redact các trường `password`, `token`, `secret`, `api_key`, `authorization`, `cookie`.
7. **Bảo mật Trợ lý AI & Zalo Admin (25 Tools + Xác nhận 2 bước):**
   - Toàn bộ 25 tools trong `AI_ADMIN_TOOLS` bắt buộc khớp 1-1 với `AI_TOOL_PERMISSION_MAP` (kiểm tra tự động bởi Guardrail #10) và tự lọc dữ liệu theo `school_id` + quyền nhân sự (`hasPerm`).
   - Mọi thao tác xóa hoặc thay đổi tài khoản/phân quyền/cài đặt nhạy cảm đi qua bộ bảo vệ 2 bước ([aiConfirmGuard.ts](../src/lib/aiConfirmGuard.ts)), yêu cầu Admin xác nhận rõ `OK`/`Hủy` một lần; SePay API Key luôn được che (`maskSepayApiKey`) khi hiển thị lại.

---

## 4. Nhật ký Kiểm toán Bảo mật

| Ngày | Hạng mục kiểm toán | Kết quả |
|---|---|---|
| 2026-11-16 | Cô lập domain đa cơ sở, phân quyền RBAC dữ liệu tài chính & hủy phiên tức thì theo `pwdHash` | Đạt |
| 2026-11-20 | Triển khai Localhost Guard (`src/proxy.ts`), auth guard 14 route công khai, `resolveSchoolScopeForAdmin`, ký HMAC token | Đạt |
| 2026-11-28 | Băm mật khẩu `scrypt`, đồng bộ HMAC Bearer trên Parent/Teacher/System portals, tách `src/lib/localhostGuard.ts` & thêm bộ unit test `tests/unit/security.test.js` (23/23 PASS) | Đạt |
| 2026-11-30 | Mở rộng parity RBAC lên 25 AI tools (`AI_TOOL_PERMISSION_MAP`), xác nhận 2 bước `aiConfirmGuard.ts`, bảo vệ tách bạch SĐT vs Zalo Chat ID & che API Key SePay | Đạt |
| 2026-12-01 | Siết SePay Webhook Fail-Closed tuyệt đối (`401` khi thiếu key), đối chiếu STK theo cơ sở, idempotent `sepay_transactions`, cô lập `reconciliation_mode` theo trường & bổ sung `sepay-webhook.test.js` | Đạt |
| 2026-12-09 | Tổng kiểm toán QA 4 vòng (`PASS_ZERO_BUGS`): siết mặc định HMAC strict trên `sessionToken.ts`, kiểm tra IP Whitelist phía server (`schoolIpGuard.ts`), chặn leo thang đặc quyền nhân sự/nhóm quyền (`admin-staff`, `admin-roles`, `aiStaffTool`), khóa `AppInfoModal` theo `settings.manage` & cô lập cấu hình Zalo/vận hành theo `school_id` | Đạt |
| 2026-12-15 | Siết phân tách quyền `tuition.override` vs `tuition.audit` vs `revenue.reports` trên `StudentFormModal`, `StudentTable`, `AdminAiAssistantModal` & `students-id.service.ts`; kiểm tra phạm vi `classId`/`teacherId` theo cơ sở và phân quyền `teachers.manage` tại `StaffManagementModal` | Đạt |
| 2026-12-20 | Kiểm toán RBAC & cô lập đa cơ sở trên SQLite thực tế toàn bộ 4 phân hệ + tích hợp (`attendance-saving.test.js`, `e2e-admin-operations.test.js`, `e2e-finance-sepay-excel.test.js`, `e2e-portals-ai-zalo.test.js`): cấp quyền đọc `GET /api/students` cho `attendance.manage` (vẫn ẩn học phí), chuẩn hóa phạm vi `school-default` & từ chối `student_id` ngoài cơ sở khi điểm danh, chặn `package_id` chéo cơ sở ở `payments`, cô lập `capacity_mode` theo chi nhánh, bảo toàn Zalo Chat ID ở `students-id`, xác thực đổi mật khẩu `teachers-id` & giữ nguyên Localhost Guard / SePay Fail-Closed | Đạt |
