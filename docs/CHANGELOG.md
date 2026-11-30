# CHANGELOG.md — Lịch sử Phát hành Phiên bản

> **Dành cho:** `completeness-auditor`, quản lý phát hành và toàn đội ngũ.  
> **Quy tắc:** Ghi nhận mọi bản phát hành theo thứ tự mới nhất ở trên. Giữ nội dung sạch, không đưa đường dẫn hoặc quy trình hậu đài nội bộ vào changelog hiển thị cho cơ sở.

---

## 1. Lịch sử Phiên bản

### [v2.15.0] - 2026-11-30
- **⭐ TRỢ LÝ AI & ZALO BOT TOÀN NĂNG (25 TOOLS), TÁI THIẾT KẾ UI MINIMALIST SAAS & HARNESS 13 BẤT BIẾN:**
  - **Trợ lý AI & Zalo Bot Toàn năng cho Quản trị Cơ sở (25 Tools & Xác nhận 2 bước):**
    - Mở rộng lên **25 Function Calling tools** (10 tra cứu + 15 thao tác bao phủ toàn bộ nghiệp vụ `/admin`: học sinh, giáo viên, lớp học & sĩ số/chỗ trống, giao dịch SePay & cài đặt VietQR/SePay, biến động trạng thái, nhắc học phí, cài đặt cơ sở/giờ mở cửa/4 thông báo Zalo, nhân viên & nhóm quyền RBAC, điều chỉnh học phí, học bù 4 trạng thái & Ví giờ, điểm danh từng em hoặc cả lớp kèm bài tập, thu phí, duyệt/từ chối đơn nghỉ giáo viên).
    - Tích hợp **Cơ chế Xác nhận 2 bước (`aiConfirmGuard.ts`)** cho thao tác xóa và thay đổi tài khoản/phân quyền/bảo mật; bộ khớp tiếng Việt chuẩn NFC/NFD/không dấu (`aiCatalogMatch.ts`); bộ bảo vệ tách bạch SĐT với Zalo Chat ID (`aiZaloChatId.ts`) tự chặn gán nhầm; Local Poller 24/7 dùng hàng đợi độc lập theo từng `chatId` chống nghẽn/mất tin; Web Admin Chat hỗ trợ slash commands, nút xác nhận inline `OK/Hủy` và tự động làm mới Dashboard khi dữ liệu thay đổi.
  - **Tái thiết kế Giao diện Minimalist SaaS & Loại bỏ Trùng lặp Đa cổng:**
    - Đồng bộ trải nghiệm Minimalist SaaS (`indigo-600`, `slate`, hỗ trợ trọn vẹn Light/Dark mode và nút chạm di động `>= 44px`) trên `/admin`, `/giao-vien` và `/phu-huynh`; gom Sidebar 5 khu vực làm việc (`DashboardSidebar`, `AdminWorkspaceTabs`), trích xuất `ZaloConnectModal`, `ChangePasswordModal`, `ParentFeedbackInboxModal`, `StudentHoverPopover`.
    - Tái thiết kế toàn bộ trang Cài đặt Hệ thống Cơ sở từ 8 tab xuống **4 phân nhóm** (`TrainingScheduleTab`, `TuitionSettingsTab`, `ReconciliationTab`, `ZaloBotTab`) kèm theo dõi thay đổi chưa lưu (dirty-tracking) và thanh lưu sticky.
  - **Tách bạch Giờ mở cửa Cơ sở & Sĩ số Lớp học (SSOT):**
    - Tách rõ Giờ mở cửa cơ sở (`OperatingHoursSection`) khỏi sĩ số lớp học (`classes.max_students` làm nguồn sự thật duy nhất kết hợp ngưỡng cảnh báo `crowded_threshold_percent`); gỡ các cấu hình/bộ lọc khung giờ và sĩ số trùng lặp trên Cài đặt, Học sinh, Lịch học bù và Cổng Giáo viên/Phụ huynh.
  - **Nâng cấp Automated Harness (13 Bất biến) & 70 Unit Tests:**
    - Nâng cấp `scripts/check-guardrails.js` lên 13 bất biến kiến trúc (File-Size Ratchet `<= 650` dòng cho file mới, rút 4 file lớn cũ khỏi danh sách trần legacy, kiểm tra ranh giới Client/Server, đối soát API & RBAC AI tools, Pre-commit guardrails, Git leak guard) và mở rộng lên **70 unit tests trên 10 file** (`tests/unit/`).

### [v2.14.1] - 2026-11-28
- **⭐ CHUẨN HÓA ENGINEERING HANDBOOK (13 FILE) & AUTOMATED QUALITY HARNESS:**
  - **Hợp nhất bộ tài liệu kỹ thuật:** Rút gọn và nâng cấp từ 23 file rời rạc thành bộ **13 Engineering Docs chuẩn công ty** (`INDEX`, `ONBOARDING`, `ARCHITECTURE`, `DATABASE`, `API_REFERENCE`, `AUTH_SECURITY`, `DOMAIN_PLAYBOOK`, `FRONTEND_GUIDE`, `CODE_STANDARDS`, `TESTING_AND_HARNESS`, `OPERATIONS`, `DECISIONS`, `CHANGELOG`), đồng bộ 100% với 40 API routes, 27 bảng SQLite và 11 thư mục `src/features/`.
  - **Automated Engineering Harness (`scripts/check-guardrails.js`):** Tự động kiểm tra Zero-Residue, cấm `alert`/`confirm`/`prompt`/`debugger`, cấm `console.*` ngoài `logger.ts`, ép buộc API `route.ts <= 60` dòng và không import DB trực tiếp, chặn lộ cấu hình nội bộ ra portal công khai, kiểm tra toàn bộ liên kết Markdown và chuẩn `.env.example`/`.gitignore`.
  - **Cập nhật công cụ CI/CD & Nâng cấp bảo mật Next.js (`16.4.3 → 16.4.6`):** Thêm `eslint` rule `"no-alert": "error"`, script `npm run check:guardrails`, `npm run check`, `npm run verify`, nâng GitHub Actions CI lên Node 24 LTS, thêm `.github/PULL_REQUEST_TEMPLATE.md`, cài bản vá bảo mật `next@16.4.6` & `eslint-config-next@16.4.6` kèm `experimental.agentUpgrade: "security"` trong `next.config.ts`.

### [v2.14.0] - 2026-11-28
- **⭐ HOÀN THIỆN BẢO MẬT ĐA CƠ SỞ, BIÊN LAI, ZALO & TÁCH MODULES GIAO DIỆN:**
  - **Bảo mật & Xác thực đa cổng:** Áp dụng băm mật khẩu `scrypt` (`src/lib/passwordHash.ts`), ký HMAC-SHA256 cho toàn bộ token phiên quản trị/giáo viên/phụ huynh (`src/lib/sessionToken.ts`), đồng bộ gửi `Authorization: Bearer` khi đăng nhập, khôi phục phiên và đăng xuất trên Cổng Phụ Huynh và Cổng Giáo Viên. Bổ sung unit test bảo mật và tính toán học phí (`tests/unit/security.test.js` — 23/23 PASS).
  - **Sửa lỗi nghiệp vụ, biên lai, DB & UI:** Chống `SQLITE_BUSY` khi khởi chạy song song với singleton `initDb()` + `PRAGMA busy_timeout = 5000`; thay `confirm()` trình duyệt bằng xác nhận 2 bước inline; chuẩn hóa ngày địa phương (`getTodayDateStr()`) kèm `countCoveredMonths()` / `proRatePaymentAmount()`; kết nối `ReceiptModal` với thông tin cơ sở đầy đủ trên Cổng Phụ Huynh; loại bỏ fallback SĐT mẫu và class Tailwind không hợp lệ (`slate-850`/`amber-850`).
  - **Tách nhỏ 6 màn hình lớn:** Tái cấu trúc gọn `ClassroomScheduleMatrix`, `SettingsModal`, `Dashboard`, `ParentPortal`, cổng Giáo Viên và cổng Quản Trị thành các module con chuyên trách theo từng tab/modal.

### [v2.13.0] - 2026-11-20
- **⭐ TÁI CẤU TRÚC DOMAIN-DRIVEN (GIAI ĐOẠN 2) & BẢO MẬT `.env`:**
  - Chuyển toàn bộ truy vấn SQL từ 40 `route.ts` vào `src/server/services/*.service.ts` (API route chỉ còn wrapper ~13–21 dòng).
  - Áp dụng pattern `key` remount cho 12 modal lớn; thống nhất nguồn cấu hình cơ sở qua `src/server/settings/schoolSettings.ts`.
  - Bỏ track `.env` khỏi Git, thêm `.env.example` và tự động backup/restore `.env` khi nâng cấp.

### [v2.12.0] - 2026-11-20
- **⭐ VÁ LỖ HỔNG BẢO MẬT & CÔ LẬP ĐA CƠ SỞ:**
  - Hiện thực Localhost Guard tại `src/proxy.ts`; bổ sung auth guard & kiểm tra RBAC cho 14 route trước đây công khai.
  - Bổ sung `resolveSchoolScopeForAdmin()` chặn truy cập cross-tenant; ký HMAC-SHA256 token phiên (`src/lib/sessionToken.ts`).
  - Bắt buộc nhập mật khẩu ở Cổng Giáo Viên; chặn hành động tự xác nhận đóng phí phía phụ huynh (`403`).

### [v2.11.0] - 2026-11-20
- **⭐ TÁI CẤU TRÚC TYPES, TUITION, DB & FEATURE MODULES:**
  - Tách `types.ts` thành 9 file trong `src/types/`, `tuition.ts` thành 8 module trong `src/lib/tuition/`, `db.ts` thành 6 module trong `src/server/db/`.
  - Gom toàn bộ component theo `src/features/<domain>/components/` và primitives về `src/components/ui/`; thêm helper `ok()/fail()` (`src/server/http/response.ts`).

### [v2.10.0] - 2026-11-20
- **⭐ HẠ TẦNG CHẤT LƯỢNG TỰ ĐỘNG & ZERO-RESIDUE:**
  - Thiết lập Prettier, EditorConfig, Husky + lint-staged, GitHub Actions CI.
  - Triển khai `src/lib/logger.ts` thay toàn bộ 100 lệnh `console.*`; đưa ESLint từ 433 vấn đề về 0 errors / 0 warnings; loại bỏ `any` và code chết.

### [v2.9.7] - 2026-11-19
- **Cô lập cơ sở & sửa Zalo Bot Webhook:** Bổ sung `secret_token` cho `setWebhook`; tách cấu hình SePay/Zalo Bot/Học phí/Lịch mẫu vào bảng `schools` để không còn rò rỉ giữa các cơ sở.

### [v2.9.6] - 2026-11-13
- **Siết phân quyền xem doanh thu & học phí (RBAC Server-Side):** API `/api/students`, `/api/payments`, `/api/tuition-override`, `/api/admin/tuition-reminders`, `/api/ai/chat`, `/api/settings` tự động ẩn/chặn số liệu tài chính khi thiếu quyền `tuition.view` / `revenue.reports`; tự đồng bộ quyền mới mỗi 30 giây.

### [v2.9.4 – v2.9.5] - 2026-11-12 → 2026-11-13
- **Zoom-in Ca Học theo Lớp, Tinh gọn Header & Kỳ học phí tùy chọn:** Thêm modal phóng to ca học, nút gỡ ca `PATCH /api/students/[id]`, gom Top Header thành 2 menu và hỗ trợ chọn kỳ học phí Từ ngày - Đến ngày (`period_from`/`period_to`).

### [v2.9.0 – v2.9.2] - 2026-11-08 → 2026-11-10
- **Điểm danh 2 chiều, Sổ Liên lạc, Trợ lý AI Zalo Bot & Hàng đợi Nhắc Học Phí:** Bổ sung điểm danh + đánh giá sao + giao bài tập, đơn xin nghỉ giáo viên (`teacher_leaves`), `tuition_reminders`, thông báo sự kiện Zalo Bot cho Admin, hợp nhất quản lý nhân sự 3 tab trong `StaffManagementModal` và kích hoạt Tool Calling AI.

### [v2.8.0 – v2.8.6] - 2026-10-30 → 2026-11-07
- **Kiểu lịch học (`schedule_presets`), Biên lai điện tử (`ReceiptModal`), Quản lý Lớp học & Quỹ Giờ Học Bù:** Thêm phụ thu level vào gói, sắp xếp level kéo thả, xuất ảnh biên lai `html2canvas`, dán ảnh góp ý `Ctrl+V`, quản lý lớp/phòng và hiển thị ca học kéo dài trên Ma trận lớp.

### [v2.7.0] - 2026-10-29
- **Ví Giờ Học (Hour Wallet):** Chuyển đổi quản lý bù từ đếm buổi sang sổ cái phút `hour_ledger` idempotent theo `ref_type + ref_id`.

### [v2.3.0 – v2.6.0] - 2026-10-24 → 2026-10-29
- Khởi tạo nền tảng 4 cổng, gói học phí đa chu kỳ, tích hợp SePay Webhook, đa ngôn ngữ VI/EN/ZH/JA, Auto-Upgrade `.maintenance` và ma trận xếp lịch 7 ngày.

---

## 2. Nhật ký Phát hành (Release Log)

| Ngày | Phiên bản | Tóm tắt thay đổi | Người duyệt |
|---|---|---|---|
| 2026-11-30 | v2.15.0 | Trợ lý AI & Zalo Bot 25 tools + xác nhận 2 bước, tái thiết kế UI Minimalist SaaS & Cài đặt 4 tab, tách bạch Giờ mở cửa/Sĩ số lớp, nâng cấp Harness 13 bất biến & 70 unit tests | Main Agent |
| 2026-11-28 | v2.14.1 | Chuẩn hóa bộ 13 tài liệu kỹ thuật & xây dựng automated guardrails harness (`check-guardrails.js`, `npm run verify`, `no-alert`, Node 24 CI) | `qa-walkthrough` / Main Agent |
| 2026-11-28 | v2.14.0 | Hoàn thiện bảo mật đa cổng (`scrypt`, HMAC, cô lập tenant), sửa lỗi ví giờ/biên lai/Zalo/inline confirm, tách gọn 6 file monolith & thêm 23 unit tests | `security-auditor` / Main Agent |
| 2026-11-20 | v2.10.0–v2.13.0 | Chuẩn hóa chất lượng codebase Giai đoạn 1–2, SQL service layer, key-remount modals, `schoolSettings` & Localhost Guard | Main Agent |
