# API_REFERENCE.md — Danh mục 45 API Endpoints & Ma trận RBAC

> **Dành cho:** `api-db-designer`, `security-auditor`, Main Agent.  
> **Quy tắc bắt buộc:** Mọi file `src/app/api/**/route.ts` phải là **Thin Wrapper <= 60 dòng**, ủy quyền toàn bộ nghiệp vụ và SQL sang `src/server/services/*.service.ts`. Đọc thêm chuẩn HTTP tại [response.ts](../src/server/http/response.ts).

---

## 1. Quy ước Chung & Cô lập Tenant

- **Envelope chuẩn:** `{ success: boolean, data?: ..., message?: string }` (sử dụng `ok()` và `fail()` từ `@/server/http/response` cho API mới/chuẩn hóa).
- **Truyền Auth Header phía Client:**
  - School Admin: `Authorization: Bearer <admin_token>` + `x-school-id` (hoặc cookie `admin_session_token`).
  - Teacher: `Authorization: Bearer <teacher_token>`.
  - Parent: `Authorization: Bearer <parent_token>`.
  - Super Admin: `Authorization: Bearer <system_token>` (hoặc httpOnly cookie `system_auth_token`).
- **Cô lập cơ sở:** Mọi API của School Admin phải lọc `school_id` qua `resolveSchoolScopeForAdmin()`; mọi truy vấn SQL đều phải gắn điều kiện `WHERE school_id = ?`.

---

## 2. Danh mục Đầy đủ 45 API Endpoints

### 2.1. Xác thực, Nhân sự & Hệ thống cơ sở (`/api/admin/*`, `/api/resolve-domain`)

| Endpoint | Methods | Xác thực & Quyền tối thiểu | Mô tả |
|---|---|---|---|
| `/api/admin/auth` | `GET`, `POST` | Public (`POST` login) / Admin (`GET` check & refresh perms) | Đăng nhập `/admin`, kiểm tra phiên & đồng bộ quyền RBAC mới nhất |
| `/api/admin/branches` | `GET`, `POST`, `PATCH` | Admin (`GET`: cùng tổ chức; `POST`/`PATCH`: Chủ cơ sở hoặc `settings.manage`) | Liệt kê, tạo & sửa thông tin (tên, mã, địa chỉ, hotline) chi nhánh trong cùng `parent_school_id` |
| `/api/admin/change-password` | `POST` | School Admin | Đổi mật khẩu tài khoản Admin (hủy mọi token cũ do đổi `pwdHash`) |
| `/api/admin/check-ip` | `GET` | Public | Kiểm tra IP client so với `allowed_ips` của cơ sở |
| `/api/admin/roles` | `GET`, `POST`, `DELETE` | `staff.manage` | Quản lý nhóm quyền & ma trận phân quyền RBAC |
| `/api/admin/staff` | `GET`, `POST`, `DELETE` | `staff.manage` | Quản lý nhân viên `/admin`, gán vai trò, khóa/mở tài khoản |
| `/api/admin/attendance` | `GET`, `POST` | Admin | Điểm danh & nhận xét buổi học hàng ngày toàn trường |
| `/api/admin/teacher-leaves` | `GET`, `POST` | Admin | Xem, duyệt/từ chối đơn xin nghỉ & gán giáo viên dạy thay |
| `/api/admin/tuition-reminders` | `GET`, `POST` | `GET`: `tuition.view`/`tuition.remind`; `POST`: `tuition.remind` | Hàng đợi nhắc học phí, ghi log nhắc trong ngày & gửi Zalo Bot |
| `/api/resolve-domain` | `GET` | Public | Giải mã `host` → `school_id`, thông tin cơ sở & xác thực Caddy On-Demand TLS (`?ask=<domain>`) |
| `/api/admin/site` | `GET`, `POST` | `settings.manage` (`leads`: `settings.manage` \| `students.create`) | CMS quản trị Website giới thiệu trung tâm (hồ sơ, khóa học, GV công khai, tin tức/sự kiện, khách đăng ký học thử) dùng chung toàn chuỗi chi nhánh |
| `/api/admin/site/upload` | `POST`, `DELETE` | `settings.manage` | Tải lên/xóa ảnh cục bộ trên VPS (`data/uploads/<rootSchoolId>/`, kiểm tra magic bytes WebP/JPG/PNG/GIF ≤ 3MB) |
| `/api/site/public` | `GET` | Public | Đọc dữ liệu Website công khai của trung tâm theo `Host` / `?slug=` / `?post_slug=` |
| `/api/site/leads` | `POST` | Public (Rate-limited) | Tiếp nhận phiếu đăng ký học thử từ Website và tự gửi thông báo về Zalo Admin trung tâm |
| `/api/site/media/[schoolId]/[filename]` | `GET` | Public | Phục vụ tệp ảnh đã upload từ `data/uploads/` (chống path traversal, `Cache-Control: immutable`) |

### 2.2. Học sinh, Lớp học & Lịch học

| Endpoint | Methods | Xác thực & Quyền tối thiểu | Mô tả |
|---|---|---|---|
| `/api/students` | `GET`, `POST` | `GET`: `students.view`; `POST`: `students.create` | Danh sách học sinh (ẩn tài chính nếu thiếu `tuition.view`, hỗ trợ `period_from`/`period_to`), thêm HS mới |
| `/api/students/[id]` | `PUT`, `PATCH`, `DELETE` | `PUT`/`PATCH`: `students.edit`; `DELETE`: `students.delete` | Sửa hồ sơ, gỡ 1 ca học (`PATCH action: "remove_slot"`), xóa HS |
| `/api/students/status` | `POST` | `students.status` | Đổi trạng thái `studying` / `reserved` / `dropped` + ghi log |
| `/api/students/import` | `POST` | `students.excel` | Nhập hàng loạt học sinh từ dữ liệu Excel |
| `/api/students/bulk-action` | `POST` | `students.delete` / `students.status` | Xử lý hàng loạt nhiều học viên |
| `/api/status-logs` | `GET` | Admin | Lịch sử biến động trạng thái theo tháng |
| `/api/classes` | `GET`, `POST`, `DELETE` | Admin | Danh mục lớp học, phòng học, sĩ số tối đa & lịch đứng lớp |
| `/api/classes/occupancy` | `GET` | Auth / Parent Bearer / Admin | Sĩ số thực tế lấy `classes.max_students` làm chuẩn SSOT + `crowded_threshold_percent` (`is_crowded`, `is_full`) |
| `/api/makeups` | `GET`, `POST` | Admin hoặc Parent Bearer | Báo nghỉ, tự đăng ký bù (Parent); hoàn thành/đặt lại/xóa lịch bù (Admin) |

### 2.3. Tài chính, Đối soát & Cấu hình cơ sở

| Endpoint | Methods | Xác thực & Quyền tối thiểu | Mô tả |
|---|---|---|---|
| `/api/payments` | `GET`, `POST` | `GET`: `tuition.view`; `POST`: `tuition.audit` | Xem & đối soát học phí (gói chu kỳ, `receipt_number`, tự động cấp giờ ví) |
| `/api/tuition-override` | `GET`, `POST` | `GET`: `tuition.view`; `POST`: `tuition.override` | Đọc và ghi đè số tiền học phí riêng theo tháng cho học viên |
| `/api/reconciliation/summary` | `GET`, `POST` | `GET`: `revenue.reports` / `POST`: `tuition.audit` | Tổng kết doanh thu tháng, lịch sử SePay (`GET`) & gán/bỏ qua/khôi phục giao dịch SePay thủ công (`POST`) |
| `/api/sepay/webhook` | `POST` | SePay `Apikey` + STK cơ sở (Fail-Closed `401`) | Webhook nhận biến động ngân hàng (chống retry trùng, giờ VN, `reconciliation_mode`, `x-sepay-dry-run: 1`), tự gạch nợ + cấp giờ ví + báo Zalo |
| `/api/packages` | `GET`, `POST` | `settings.manage` | Danh mục gói học phí (tháng/tuần) theo cơ sở |
| `/api/subjects` | `GET`, `POST` | Admin (`settings.manage` khi sửa) | Danh mục môn học theo cơ sở |
| `/api/settings` | `GET`, `POST` | Admin (`settings.manage`; nhân viên thường được đổi ngôn ngữ) | Đọc/lưu cài đặt cơ sở (ẩn token/key nếu thiếu `settings.manage`, ẩn giá nếu thiếu `tuition.view`) |

### 2.4. Giáo viên, Phụ huynh, AI & Zalo Bot

| Endpoint | Methods | Xác thực & Quyền tối thiểu | Mô tả |
|---|---|---|---|
| `/api/teachers` | `GET`, `POST` | Admin | Danh sách & thêm giáo viên, ca dạy |
| `/api/teachers/[id]` | `PUT`, `DELETE` | Admin | Cập nhật / xóa giáo viên |
| `/api/teacher` | `GET`, `POST` | `POST` login public (SĐT + pass) / `teacher_token` Bearer | Đăng nhập `/giao-vien`, tải lịch dạy & DS lớp, điểm danh, xin nghỉ, đổi mật khẩu |
| `/api/parent` | `POST` | Public (`login` theo SĐT) / `parent_token` Bearer | Đăng nhập phụ huynh, đổi chat ID, logout (chặn `confirm_payment` → `403`) |
| `/api/feedbacks/parent` | `GET`, `POST`, `PATCH` | Parent Bearer (`POST`) / Admin (`GET`, `PATCH`) | Phụ huynh gửi đánh giá/góp ý & Admin phản hồi |
| `/api/feedbacks/system` | `GET`, `POST`, `PATCH` | Admin (`POST`, `GET` theo trường) / Super Admin | Kênh gửi góp ý phát triển & xử lý quy trình phản hồi |
| `/api/ai/chat` | `POST` | Admin hoặc Teacher Bearer | Trợ lý AI vận hành (25 tools theo RBAC, slash commands, xác nhận 2 bước, `action: "reset"`, cờ `mutated` tự làm mới UI) và gợi ý nhận xét buổi học |
| `/api/zalo-bot` | `POST` | Admin (theo action — xem bảng Mục 3.1) | Test bot, quản lý Webhook (`set`/`delete`/`getWebhookInfo`), polling `getUpdates`, điều khiển Trợ lý Zalo Local, gửi tin nhắn |
| `/api/zalo-bot/webhook` | `GET`, `POST` | Zalo Bot `X-Bot-Api-Secret-Token` | Webhook tiếp nhận tin nhắn & chạy Trợ lý Admin (lệnh `/menu`, fast-path Chat ID, xác nhận 2 bước + AI 25 tools) |

### 2.5. Quản trị Hệ thống Toàn cục (Chỉ nội bộ `Localhost Guard`)

| Endpoint | Methods | Xác thực & Bảo vệ | Mô tả |
|---|---|---|---|
| `/api/system/auth` | `GET`, `POST`, `PUT` | Localhost Guard + Super Admin Token | Kiểm tra phiên, đăng nhập, logout, đổi credentials |
| `/api/system` | `GET`, `POST` | Localhost Guard + Super Admin Token | Quản lý trường, domain/IP Whitelist, tạo/xóa/đổi pass Admin, cấu hình AI toàn cục |
| `/api/system/team` | `GET`, `POST` | Localhost Guard + Super Admin Token | Quản lý danh sách nhân sự kỹ thuật nội bộ |
| `/api/system/upgrade` | `POST` | Localhost Guard + Super Admin Token | Kích hoạt cập nhật tự động từ Git qua `scripts/run-upgrade.js` |
| `/api/system/upgrade/status` | `GET` | Public cho `maintenance` / Super Admin Token cho `check_git=1` & `upgrade_logs` | Kiểm tra cờ bảo trì `.maintenance` và tiến trình cập nhật |

---

## 3. Ví dụ Payload & Chi tiết Action Zalo Bot

- **Gỡ 1 ca học viên (`PATCH /api/students/[id]`):** `{ "action": "remove_slot", "day": "Thứ 4", "slot_hour": "18:00", "start_time": "18:00", "end_time": "19:00" }`
- **Doanh thu theo kỳ tùy chỉnh (`GET /api/students?month=2026-11&period_from=2026-11-15&period_to=2026-12-15`):** Trả thêm `period_revenue: { total, paid_students, from, to }` khi tài khoản có `revenue.reports` (trả `null` nếu thiếu quyền).

### 3.1. Ma trận Action & Quyền RBAC của `POST /api/zalo-bot`

| `action` | Quyền tối thiểu | Chức năng & Tác động DB |
|---|---|---|
| `test_connection` / `get_me` | `settings.manage` | Gọi `getMe`; tự động lưu `zalo_bot_token` & `zalo_bot_name` của cơ sở |
| `set_webhook` | `settings.manage` | Dừng Local Poller, chặn URL localhost/HTTP, đăng ký HTTPS Webhook kèm `secret_token` (`md5(token)`) & lưu token |
| `delete_webhook` / `get_webhook_info` | `settings.manage` | Xóa hoặc kiểm tra Webhook hiện tại để chuyển đổi giữa Localhost (`getUpdates`) và Production |
| `get_updates` / `get_recent_chats` | `settings.manage` \| `students.create` \| `students.edit` \| `tuition.remind` | Mở kênh polling live (`wait_seconds`, mặc định 25s) hoặc đọc từ `zalo_inbound_messages` nếu Poller 24/7 đang chạy, khử trùng theo `chat_id` |
| `test_admin_message` | `settings.manage` | Gửi tin test chuông về `admin_chat_id`; tự động lưu `zalo_bot_token` & `zalo_admin_chat_id` khi thành công |
| `send_message` | `settings.manage` \| `tuition.remind` | Gửi tin nhắn nhắc học phí 1-click tới `chat_id` của phụ huynh (giới hạn 2000 ký tự) |
| `assistant_poller_status` / `start_assistant_poller` / `stop_assistant_poller` | `settings.manage` | Xem trạng thái, bật/tắt tiến trình lắng nghe Trợ lý Admin 24/7 trên localhost |

---

## 4. Nhật ký Cập nhật API

| Ngày | Nội dung | Tác giả |
|---|---|---|
| 2026-11-20 | Chuyển toàn bộ SQL/logic từ 40 `route.ts` vào `src/server/services/` và bổ sung auth guard + RBAC enforcement | Main Agent |
| 2026-11-28 | Đối chiếu và chuẩn hóa danh sách đủ 40 API routes + exact exported HTTP methods từ `src/app/api/**/route.ts` | Main Agent |
| 2026-11-29 | Bổ sung bảng 11 action + quyền RBAC chi tiết cho `/api/zalo-bot` và đồng bộ Anti-Drift Parity trong `check-guardrails.js` | Main Agent |
| 2026-11-30 | Cập nhật mô tả `/api/classes/occupancy` (SSOT `classes.max_students`), `/api/ai/chat` (25 tools, xác nhận 2 bước, `action: "reset"`, `mutated`) & `/api/zalo-bot/webhook` | Main Agent |
| 2026-12-01 | Bổ sung `POST /api/reconciliation/summary` (gán thủ công/bỏ qua/khôi phục giao dịch SePay) & cập nhật hợp đồng Fail-Closed / Dry-Run cho `/api/sepay/webhook` | Main Agent |
| 2026-12-05 | Bổ sung `GET /api/tuition-override`, mở quyền đọc `GET /api/teachers` cho các vai trò tác nghiệp (`/admin`), trả đủ `receipt_number`, `school_id`, `class_name` (makeups) & bảo toàn trường ẩn khi cập nhật | Main Agent |
| 2026-12-23 | Bổ sung 5 endpoint Website Giới Thiệu Trung Tâm (`/api/site/public`, `/api/site/leads`, `/api/site/media/[schoolId]/[filename]`, `/api/admin/site`, `/api/admin/site/upload`), mở rộng `/api/resolve-domain?ask=` cho Caddy On-Demand TLS & siết cô lập tên miền theo tổ chức trên toàn bộ API | Main Agent |
| 2026-12-27 | Bổ sung `PATCH /api/admin/branches` (đổi tên, mã, địa chỉ & hotline cơ sở/chi nhánh kèm kiểm tra quyền `settings.manage`, cô lập tổ chức `parent_school_id`, chống trùng tên/mã & xóa cache tên miền) | Main Agent |
| 2026-12-27 | Mở rộng `GET/POST/PATCH /api/admin/branches`, `GET /api/settings` & `GET /api/site/public` trả/cập nhật `map_embed_url` cho từng chi nhánh (kiểm tra an toàn qua `cleanMapEmbedUrl`, trả `400` nếu URL ngoài Google Maps/HTTP, giữ nguyên giá trị khi bỏ qua khóa trong `PATCH`) | Main Agent |
