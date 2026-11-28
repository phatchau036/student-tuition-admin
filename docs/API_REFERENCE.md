# API_REFERENCE.md — Danh mục 40 API Endpoints & Ma trận RBAC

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

## 2. Danh mục Đầy đủ 40 API Endpoints

### 2.1. Xác thực, Nhân sự & Hệ thống cơ sở (`/api/admin/*`, `/api/resolve-domain`)

| Endpoint | Methods | Xác thực & Quyền tối thiểu | Mô tả |
|---|---|---|---|
| `/api/admin/auth` | `GET`, `POST` | Public (`POST` login) / Admin (`GET` check & refresh perms) | Đăng nhập `/admin`, kiểm tra phiên & đồng bộ quyền RBAC mới nhất |
| `/api/admin/branches` | `GET`, `POST` | Admin (`GET`: cùng tổ chức; `POST`: tạo chi nhánh) | Liệt kê & tạo chi nhánh dưới cùng `parent_school_id` |
| `/api/admin/change-password` | `POST` | School Admin | Đổi mật khẩu tài khoản Admin (hủy mọi token cũ do đổi `pwdHash`) |
| `/api/admin/check-ip` | `GET` | Public | Kiểm tra IP client so với `allowed_ips` của cơ sở |
| `/api/admin/roles` | `GET`, `POST`, `DELETE` | `staff.manage` | Quản lý nhóm quyền & ma trận phân quyền RBAC |
| `/api/admin/staff` | `GET`, `POST`, `DELETE` | `staff.manage` | Quản lý nhân viên `/admin`, gán vai trò, khóa/mở tài khoản |
| `/api/admin/attendance` | `GET`, `POST` | Admin | Điểm danh & nhận xét buổi học hàng ngày toàn trường |
| `/api/admin/teacher-leaves` | `GET`, `POST` | Admin | Xem, duyệt/từ chối đơn xin nghỉ & gán giáo viên dạy thay |
| `/api/admin/tuition-reminders` | `GET`, `POST` | `GET`: `tuition.view`/`tuition.remind`; `POST`: `tuition.remind` | Hàng đợi nhắc học phí, ghi log nhắc trong ngày & gửi Zalo Bot |
| `/api/resolve-domain` | `GET` | Public | Giải mã `host` → `school_id`, tên và thông tin cơ sở |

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
| `/api/classes/occupancy` | `GET` | Auth / Parent Bearer / Admin | Sĩ số thực tế theo khung giờ/lớp (`is_crowded >= 80%`, `is_full 100%`) |
| `/api/makeups` | `GET`, `POST` | Admin hoặc Parent Bearer | Báo nghỉ, tự đăng ký bù (Parent); hoàn thành/đặt lại/xóa lịch bù (Admin) |

### 2.3. Tài chính, Đối soát & Cấu hình cơ sở

| Endpoint | Methods | Xác thực & Quyền tối thiểu | Mô tả |
|---|---|---|---|
| `/api/payments` | `GET`, `POST` | `GET`: `tuition.view`; `POST`: `tuition.audit` | Xem & đối soát học phí (gói chu kỳ, `receipt_number`, tự động cấp giờ ví) |
| `/api/tuition-override` | `POST` | `tuition.override` | Ghi đè số tiền học phí riêng theo tháng cho học viên |
| `/api/reconciliation/summary` | `GET` | `revenue.reports` | Tổng kết doanh thu tháng, dự thu, thực thu & giao dịch SePay |
| `/api/sepay/webhook` | `POST` | SePay API Key (fail-closed) | Webhook nhận biến động ngân hàng, tự gạch nợ theo `Mã HS` / SĐT |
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
| `/api/ai/chat` | `POST` | Admin hoặc Teacher Bearer | Trợ lý AI vận hành, gợi ý nhận xét buổi học |
| `/api/zalo-bot` | `POST` | Admin (`tuition.remind` / `settings.manage`) | Test bot (`getMe`), `getUpdates` lấy `chat_id`, gửi tin nhắn học phí |
| `/api/zalo-bot/webhook` | `GET`, `POST` | Zalo Bot Secret Token | Webhook tiếp nhận tin nhắn & lệnh Trợ lý AI từ Zalo Bot |

### 2.5. Quản trị Hệ thống Toàn cục (Chỉ nội bộ `Localhost Guard`)

| Endpoint | Methods | Xác thực & Bảo vệ | Mô tả |
|---|---|---|---|
| `/api/system/auth` | `GET`, `POST`, `PUT` | Localhost Guard + Super Admin Token | Kiểm tra phiên, đăng nhập, logout, đổi credentials |
| `/api/system` | `GET`, `POST` | Localhost Guard + Super Admin Token | Quản lý trường, domain/IP Whitelist, tạo/xóa/đổi pass Admin, cấu hình AI toàn cục |
| `/api/system/team` | `GET`, `POST` | Localhost Guard + Super Admin Token | Quản lý danh sách nhân sự kỹ thuật nội bộ |
| `/api/system/upgrade` | `POST` | Localhost Guard + Super Admin Token | Kích hoạt cập nhật tự động từ Git qua `scripts/run-upgrade.js` |
| `/api/system/upgrade/status` | `GET` | Public cho `maintenance` / Super Admin Token cho `check_git=1` & `upgrade_logs` | Kiểm tra cờ bảo trì `.maintenance` và tiến trình cập nhật |

---

## 3. Ví dụ Payload Tiêu biểu

- **Gỡ 1 ca học viên (`PATCH /api/students/[id]`):** `{ "action": "remove_slot", "day": "Thứ 4", "slot_hour": "18:00", "start_time": "18:00", "end_time": "19:00" }`
- **Doanh thu theo kỳ tùy chỉnh (`GET /api/students?month=2026-11&period_from=2026-11-15&period_to=2026-12-15`):** Trả thêm `period_revenue: { total, paid_students, from, to }` khi tài khoản có `revenue.reports` (trả `null` nếu thiếu quyền).

---

## 4. Nhật ký Cập nhật API

| Ngày | Nội dung | Tác giả |
|---|---|---|
| 2026-11-20 | Chuyển toàn bộ SQL/logic từ 40 `route.ts` vào `src/server/services/` và bổ sung auth guard + RBAC enforcement | Main Agent |
| 2026-11-28 | Đối chiếu và chuẩn hóa danh sách đủ 40 API routes + exact exported HTTP methods từ `src/app/api/**/route.ts` | Main Agent |
