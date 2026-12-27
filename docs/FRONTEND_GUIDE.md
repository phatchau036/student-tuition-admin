# FRONTEND_GUIDE.md — Hệ thống Thiết kế UI, React 19 & Mobile-First

> **Dành cho:** `ui-builder`, `mobile-specialist`, `svg-designer`, Main Agent.  
> Tài liệu hợp nhất quy chuẩn giao diện Glassmorphism, Tailwind v4, Light/Dark mode, React 19 patterns và tối ưu thiết bị di động.

---

## 1. Hệ màu & Tokens Chuẩn (Tailwind CSS v4)

| Mục đích | Light Mode | Dark Mode | Quy tắc |
|---|---|---|---|
| **Nền chính trang** | `bg-slate-50` / `bg-gray-100` | `bg-slate-950` / `bg-slate-900` | Dùng cặp chuẩn, không viết cứng hex |
| **Card / Panel nội bộ** | `bg-white` / `bg-slate-100` | `bg-slate-900/80` / `bg-slate-800/60` | **Cấm** `slate-850` / `amber-850` (không tồn tại trong Tailwind v4) |
| **Hành động chính (CTA)** | `bg-indigo-600 hover:bg-indigo-700 text-white` | `bg-indigo-500 hover:bg-indigo-600 text-white` | Rõ tương phản cả 2 chế độ |
| **Success (Đã đóng / Trống)** | `bg-emerald-50 text-emerald-700 border-emerald-200` | `bg-emerald-950/40 text-emerald-400 border-emerald-800` | Phù hợp badge học phí & ca học |
| **Warning (Lớp đông / Chờ)** | `bg-amber-50 text-amber-700 border-amber-200` | `bg-amber-950/40 text-amber-400 border-amber-800` | Cảnh báo sĩ số $\ge 80\%$ hoặc bảo lưu |
| **Danger (Nợ / Đầy 100%)** | `bg-rose-50 text-rose-700 border-rose-200` | `bg-rose-950/40 text-rose-400 border-rose-800` | Công nợ quá hạn, ca đầy hoặc xóa |
| **Chữ tiêu đề / Chữ phụ** | `text-slate-900` / `text-slate-500` | `text-slate-100` / `text-slate-400` | Hỗ trợ đầy đủ dấu tiếng Việt, EN, ZH, JA |

---

## 2. Quy chuẩn Component, Modal & React 19

### 2.1. Cấu trúc Modal chuẩn & `key`-Remount Pattern
- Mọi modal chia 3 phần rõ ràng: **Header** (Icon + tiêu đề + nút `X`), **Body** (`max-h-[80vh] overflow-y-auto`), **Footer** (nút Hủy + CTA chính).
- **Quy tắc `key`-remount (bắt buộc với modal mới):**
  ```tsx
  <StudentFormModal
    key={`${isOpen}-${editingStudent?.id ?? "new"}-${currentSchool?.id ?? ""}`}
    isOpen={isOpen}
    initialData={editingStudent}
  />
  ```
  Tránh `useEffect` đồng bộ prop → state (gây lỗi `react-hooks/set-state-in-effect`). Khởi tạo state trực tiếp từ props; `useEffect` chỉ dùng tải dữ liệu bất đồng bộ.
- **Lưu ý React 19 `react-hooks/immutability`:** Mọi hàm được gọi trong `useEffect` phải khai báo **trước** `useEffect` (dùng `useCallback` hoặc định nghĩa ngay trong `useEffect`).

### 2.2. Portal Overlay & Xác nhận 2 bước Inline
- Popover/dropdown gắn `fixed` nằm bên trong card có animation (`animate-in` / `transform`) **bắt buộc dùng `createPortal(..., document.body)`** để tránh bị lệch tọa độ hoặc cắt mép.
- **Tuyệt đối cấm `alert()`, `confirm()`, `prompt()`:** Thay bằng Toast (`useToast`) hoặc trạng thái xác nhận 2 bước inline (`confirmDeleteId` ➔ hiện nút `Xác nhận xóa` + `Hủy`).
- **Đầy đủ 4 trạng thái UI:** Loading (spinner/skeleton), Empty (thông điệp + CTA), Error (thông báo rõ + nút thử lại), Success/Active.

---

## 3. Quy chuẩn Mobile-First (`/giao-vien` & `/phu-huynh`)

- **Kích thước chạm (Touch Target):** Mọi nút bấm, tab chuyển và thẻ ca bù tối thiểu $44 \times 44\text{px}$.
- **Bàn phím ảo & Form:** Ô nhập SĐT dùng `type="tel"` + `inputMode="numeric"` (placeholder chuẩn: `VD: 0901234567`, không dùng `0909123456`).
- **Safe Area & Không tràn ngang:** Sử dụng padding an toàn (`pb-safe`), bọc bảng dài trong `overflow-x-auto` hoặc chuyển Card View dưới `< 768px`.

---

## 4. Quy tắc Biệt lập Giao diện Public (Strict Backoffice Rule)
- Các giao diện công khai (`/admin`, `/giao-vien`, `/phu-huynh`) và [AppInfoModal.tsx](../src/features/dashboard/components/AppInfoModal.tsx) tuyệt đối **không được chứa đường dẫn hay mô tả quy trình vận hành của cổng hệ thống nội bộ** (`/he-thong`).

---

## 5. Nhật ký UI & Mobile

| Ngày | Nội dung | Tác giả |
|---|---|---|
| 2026-11-28 | Hợp nhất quy chuẩn UI Design System, React 19 Modal key-remount, inline confirmation & Mobile-First guide; phản ánh kiến trúc sau khi tách gọn 6 file monolith | `ui-builder` / `mobile-specialist` |
| 2026-11-29 | Tái thiết kế toàn bộ `/admin`, `/giao-vien`, `/phu-huynh` theo Minimalist SaaS (`indigo-600`, `slate`, Việt hóa font `Geist`), gộp Sidebar 5 khu vực làm việc + `AdminWorkspaceTabs` + `inlineMode`, trích xuất `ZaloConnectModal`/`ChangePasswordModal`/`ParentFeedbackInboxModal`, loại bỏ nút trùng lặp và sửa các lỗi UX/dark-mode | Main Agent |
| 2026-11-30 | Tái thiết kế toàn bộ trang Cài đặt Hệ thống Cơ sở từ 8 tab rời rạc thành 4 phân nhóm Minimalist SaaS (`TrainingScheduleTab`, `TuitionSettingsTab`, `ReconciliationTab`, `ZaloBotTab`) + hooks (`useSettingsState`, `useCatalogResources`, `useScheduleAndPricingLists`, `useZaloBotSettings`), bổ sung dirty-tracking + thanh lưu sticky, sửa chỉnh sửa `base_tuition`, xác nhận xóa 2 bước inline và rút `SettingsModal`/`ZaloBotTab` khỏi `LEGACY_LINE_CEILINGS` | Main Agent |
| 2026-11-30 | Loại bỏ trùng lặp giữa Giờ mở cửa cơ sở (`OperatingHoursSection`) và Lớp học/Sĩ số: gỡ cấu hình cơ chế/sĩ số ca dư thừa trong Cài đặt, bỏ chọn khung giờ tham chiếu ở `StudentFormModal` & `DashboardFilterBar`, bỏ chọn ca cơ sở trùng lặp khi đã có lớp ở `MakeUpClassesModal` và nối `crowded_threshold_percent` trực tiếp vào cảnh báo sắp đầy của từng lớp | Main Agent |
| 2026-11-30 | Tổng rà soát và tinh gọn toàn bộ giao diện Admin, Lịch/Lớp/Nhân sự, Học phí, Cổng Giáo viên (`/giao-vien`) & Cổng Phụ huynh (`/phu-huynh`): sửa gửi nhắc Zalo `text`, gỡ `teachers.max_students` ghi đè sĩ số lớp, gộp tab thừa, bỏ switcher ngôn ngữ & khoảng ngày giả, trích xuất `StudentHoverPopover` + `parentMakeupUtils`, thu gọn thẻ hồ sơ mobile với nút chạm `>= 44px`, đồng thời rút `AppInfoModal` & `DashboardHeader` khỏi `LEGACY_LINE_CEILINGS` | Main Agent |
| 2026-11-30 | Sửa lỗi ô nhập liệu chuyển nền trắng mất chữ khi focus ở Dark Mode (`focus:bg-white` thiếu `dark:focus:bg-*` và `text-slate-900 dark:text-white`) tại `StudentFormModal.tsx` & `MonthlyTuitionModal.tsx`, kèm `color-scheme: light/dark` trong `globals.css` | Main Agent |
| 2026-11-30 | Tái thiết kế toàn diện không gian Quản lý Lớp học cho quy mô 100–200+ lớp (`ClassManagementModal` toàn chiều ngang dạng bảng/lưới gọn, 4 KPI lọc nhanh, tìm kiếm/lọc đa tiêu chí, phân trang `20/50/100`, `ClassDetailDrawer` & `ClassFormDrawer` trượt phải, `classMetrics.ts` tính tải ca O(N), rút `ClassManagementModal.tsx` khỏi `LEGACY_LINE_CEILINGS`) | Main Agent |
| 2026-11-30 | Chuẩn hóa Sơ đồ Lịch học (`WeekGridView.tsx`, `ClassroomScheduleMatrix.tsx`): sửa lỗi gắn nhầm `Chờ GV` với học viên gán GV qua Lớp (`unassignedStudentIds`), tách màu nhãn `giờ lẻ` / `↳ học tiếp` / `Chờ GV` không che nhau, dời chỉ báo giờ hiện tại `● HH:MM` sang cột `GIỜ` tránh đè tên và thêm thanh chú thích 1 dòng | Main Agent |
| 2026-12-05 | Khắc phục toàn diện 21 lỗi đồng bộ lưu-DB và hiển thị UI trên 4 phân hệ (`SettingsModal` & `useCatalogResources` đồng bộ theo `syncVersion` và chặn mount trước khi đổi chi nhánh xong, làm mới inline workspaces sau thao tác AI/Header qua `workspaceRefreshVersion`, `MonthlyTuitionModal` tải lại theo tháng và hỗ trợ `0đ`, giữ bé đang chọn trên `/phu-huynh`, làm mới học viên/học bù sau lưu điểm danh trên `/giao-vien`, hiển thị trạng thái mã hóa mật khẩu & bảo toàn trường khi sửa GV/Lớp/HV) | Main Agent |
| 2026-12-05 | Bổ sung `studentCatalogSelection.ts` đồng bộ dropdown & học phí xem trước trong `StudentFormModal` (khớp tên theo chi nhánh, render fallback rõ ràng cho ID ngoài chi nhánh/đã xóa), chuẩn hóa `QuickAuditModal` & reset bộ lọc theo chi nhánh trong `Dashboard` | Main Agent |
| 2026-12-08 | Cho phép nhập `%` chiết khấu thập phân (`step="any"`, `inputMode="decimal"`) tại `StudentFormModal`, `TuitionSettingsTab`, `PackageEditorForm` và tách chuẩn học viên `17h-18h` vs `18h-19h30` trong `ScheduleAvailabilityModal`, `DailyAttendanceModal`, khung kiểm tra sĩ số `StudentFormModal` | Main Agent |
| 2026-12-09 | Tách `scheduleDetailParser.ts` + `studentShiftMatcher.ts`, tính sĩ số đồng thời sweep-line và đồng bộ live `StudentFormModal` (`Ma trận thời lượng`, `Kiểm tra sĩ số ca lớp thực tế`, trạng thái kiểu lịch, không khóa nút lưu học phí/chiết khấu khi HS đã ở sẵn ca đầy & lưu đúng `schedule_details_json`) | Main Agent |
| 2026-12-09 | Tổng kiểm toán UI/UX 4 vòng (`tester` 4/4 `PASS_ZERO_BUGS`): chống race-condition đổi chi nhánh ở `Dashboard`, sửa xuất ảnh biên lai `ReceiptModal` ở Dark Mode (`oklch`/`color-mix`), đồng bộ trạng thái lọc/ngày nghỉ/ca đầy tại `ClassroomScheduleMatrix` (`scheduleMatrixUtils.ts`), `DailyAttendanceModal`, `MakeUpClassesModal` (`makeupModalTypes.ts`), `TeacherAttendanceTab` & `ParentPortal` | Main Agent / `tester` |
| 2026-12-15 | Sửa toàn diện các lỗi vặt UI/UX đa cổng: mở khóa nút Lưu + hộp kiểm quản lý xác nhận vượt sĩ số tại `StudentFormModal`, tách gọn `dailyAttendanceUtils.ts` / `scheduleAvailabilityUtils.ts` / `MakeupHistoryAndDelete.tsx` / `StaffRolesTab.tsx`, thêm đổi lịch học bù, bật/tắt khóa đăng nhập GV, fallback sao chép HTTP/LAN, giữ lịch sử chat AI khi đóng mở modal & kiểm tra live Zalo Chat ID tại `ZaloConnectModal` | Main Agent |
| 2026-12-20 | Loại bỏ double-load và chỉ thị lint thừa ở `DailyAttendanceModal.tsx`, tách `teacherAttendanceUtils.ts` & cập nhật `dailyAttendanceUtils.ts` / `TeacherAttendanceTab.tsx` để bảo toàn bản sửa chưa lưu (`dirtyRecordKeys`) ở các ca khác sau khi chấm 1 ca, tách hiển thị ca bù/chính xác trên UI điểm danh và bảo toàn Zalo Chat ID khi lưu hồ sơ học viên (`students-id`), xác minh qua 4 bộ test real-DB E2E | Main Agent |
| 2026-12-20 | Bổ sung component `PerSessionClassSelector.tsx` tích hợp gọn trong `StudentFormModal.tsx` (tùy chọn *"Học khác lớp ở một số buổi"*), hiển thị nhãn lớp riêng trong khung Kiểm tra sĩ số, `StudentTable.tsx`, `StudentDetailModal.tsx`, `ClassDetailDrawer.tsx` (`Học ghép theo buổi`), bộ lọc lớp `Dashboard.tsx` và phóng to ca lớp `ClassroomScheduleMatrix.tsx` | Main Agent |
| 2026-12-23 | Xây dựng trọn bộ giao diện **Website Giới Thiệu Trung Tâm** (`SchoolWebsiteView`, `SchoolWebsiteSections`, `TrialRegistrationSection`, `EventDetailView`, trang `/`, `/truong/[slug]`, `/tin-tuc/[slug]`) hỗ trợ Dark/Light + 5 bảng màu thương hiệu + lightbox ảnh + form học thử, đồng thời bổ sung tab CMS **Website Trung Tâm** trong `/admin` (`WebsiteManagerPanel` gồm 5 sub-tab, tự nén ảnh WebP client `imageUploadClient.ts`) và bọc `MaintenanceWatcher` trong `<Suspense>` tương thích Next.js 16 Cache Components | Main Agent |
| 2026-12-23 | Nâng cấp toàn diện **Website Trung Tâm chuẩn thương mại đa trang** lấy cảm hứng từ cấu trúc học viện (`WebsiteHeader` 3 tầng sticky + dropdown tiếp cận, `WebsiteFooterAndDock` 4 cột + khung tư vấn + thanh mobile safe-area, `SubpageHeroBanner` + `WebsiteSidebar`, `AboutUsPageView` Sứ mệnh/Tầm nhìn/Giá trị cốt lõi HTML/CSS responsive, `ProgramsPageView`, `TeachersPageView` khung ảnh lệch khối navy, `NewsListPageView`, `ContactPageView`, `WebsiteGalleryLightbox`, 6 bảng màu đạt chuẩn tương phản WCAG AA, 6 tuyến App Router `/ve-chung-toi`…`/lien-he` & `/truong/[slug]/[section]`, và CMS `WebsiteEditorialTab` + nút khởi tạo mẫu 1 chạm) | Main Agent |
| 2026-12-23 | Hoàn thiện UI/UX Website thương mại sau rà soát thực tế đa trang Desktop & Mobile: loại bỏ font `Georgia` gây vỡ dấu tiếng Việt trong `globals.css`, khóa giao diện public theo chuẩn Light-First Commercial (`website-commercial` chống tràn Dark Mode từ `/admin`/OS), bổ sung 4 ảnh nhiếp ảnh học viện WebP cục bộ `public/website-presets/`, chuẩn hóa `<select>` khung tư vấn, loại bỏ lặp 2 form liên tiếp trên Trang chủ, nâng cấp trạng thái trống cho trang Giảng viên/Tin tức/Cơ sở trống địa chỉ và sửa `<footer>` lồng trong `<blockquote>` | Main Agent |
| 2026-12-27 | Tách `WebsiteSocialIcons.tsx` chứa icon SVG thương hiệu (Zalo, Facebook, YouTube, TikTok) tự động ẩn/hiện theo link đã cấu hình; đưa toàn bộ nút logo liên hệ lên thanh nổi cạnh phải màn hình (`WebsiteFooterAndDock`), cột `Liên hệ với chúng tôi` trong Footer và thẻ hỗ trợ trang `/lien-he`, gỡ badge chữ `FB/YT/TT` ở thanh bản quyền và thêm `stripOuterQuotes` tránh lặp dấu ngoặc kép ở triết lý giáo dục | Main Agent |
| 2026-12-27 | Bổ sung `EditBranchModal.tsx` & `BranchInfoSection.tsx` trong `/admin` (tích hợp cả dropdown chi nhánh `DashboardSidebar` và đầu tab `Đào tạo & Lịch học` của `Cài đặt cơ sở`), cho phép đổi tên, mã cơ sở, địa chỉ và hotline cho từng chi nhánh trực thuộc tổ chức qua `PATCH /api/admin/branches` | Main Agent |
| 2026-12-27 | Thêm `BranchGoogleMapsPanel.tsx` (bản đồ đa chi nhánh chuyển tab & chế độ `Xem tất cả bản đồ`, nút `Chỉ đường`) + `WebsiteRichText.tsx` (render Markdown nhẹ an toàn XSS-free) + sửa hàng loạt lỗi từ QA Browser Use: `ThemeContext` `useSyncExternalStore` hết lỗi hydration `#418`, tab lọc `/tin-tuc` bỏ transition mờ, nút trượt Hero Mobile xuống hàng đáy, xóa dải tối Footer Mobile, menu con `GIỚI THIỆU` Desktop/Mobile, lưới 2×2 khi có 4 chương trình, copy HTTP fallback, link điều hướng & `<title>` riêng cho 3 cổng đăng nhập | Main Agent |
