# DOMAIN_PLAYBOOK.md — Sổ tay Nghiệp vụ Cốt lõi

> **Dành cho:** `bug-investigator`, `test-writer`, `api-db-designer`, Main Agent.  
> Tài liệu hợp nhất các quy tắc nghiệp vụ trọng yếu: Học phí & Ví Giờ Học, Sơ đồ Ca & Học Bù, Biến động Trạng thái HS, SePay/Zalo và AI/Excel.

---

## 1. Học phí, Gói Chu kỳ & Nợ dồn (`src/lib/tuition/`)

### 1.1. Công thức Học phí Chuẩn
$$\text{Học phí chuẩn} = (\text{Học phí gốc/Gói} + \text{Phụ thu Level}) \times \left(1 - \frac{\text{Chiết khấu}\%}{100}\right)$$
- Ưu tiên mức tiền ghi đè theo tháng trong `student_monthly_tuitions` nếu admin đã thiết lập riêng qua `MonthlyTuitionModal`.
- Làm tròn VNĐ và hiển thị bảng kê cấu thành minh bạch trong `StudentDetailModal` và biên lai điện tử `ReceiptModal`.

### 1.2. Gói Chu kỳ & Chia tỷ lệ (`countCoveredMonths` / `proRatePaymentAmount`)
- Gói học phí (`tuition_packages`) hỗ trợ chu kỳ theo `month` (1, 3, 6, 12 tháng...) hoặc `week`.
- Khi thanh toán, bản ghi `student_payments` phủ khoảng `[start_period, end_period]` (VD: `2026-10` → `2026-12`), giúp các tháng giữa chu kỳ tự động ở trạng thái **Đã đóng**.
- Khi cần hoàn phí hoặc co ngắn chu kỳ đã thu, sử dụng `countCoveredMonths()` và `proRatePaymentAmount()` tại [dates.ts](../src/lib/tuition/dates.ts) để tính đúng số tiền theo tỷ lệ tháng.

### 1.3. Phát hiện Nợ quá hạn & Hàng đợi Nhắc phí Zalo
- Với học sinh đang học (`status = 'studying'`) chưa có bản ghi `paid` ở các tháng trước tháng đang xét, hệ thống gắn huy hiệu `Nợ X tháng` và cộng dồn tổng nợ.
- `TuitionReminderQueueModal` (`/api/admin/tuition-reminders`) gom danh sách chưa đóng/nợ dồn, ghi vết lịch sử bảng `tuition_reminders` để chống nhắn trùng trong ngày giữa nhiều nhân viên trực, hỗ trợ tạo link VietQR và gửi tự động qua Zalo Bot (`zalo_chat_id`).

---

## 2. Ví Giờ Học (Hour Wallet — `src/lib/wallet.ts`)

- **Nguồn sự thật:** Số dư khả dụng (tính bằng **phút**) = `SUM(minutes)` từ bảng `hour_ledger`.
- **Cấp giờ chu kỳ (`calcCycleGrant`):** Đếm số buổi thực tế trong tháng dựa trên thứ học đăng ký, số phút/buổi (`default_minutes_per_session`), trừ ngày nghỉ lễ và xử lý chính xác học viên nhập học giữa tháng.
- **Điểm hook tự động:** Đóng tiền qua đối soát `POST /api/payments` hoặc SePay Webhook sẽ tự động gọi cấp giờ cho từng tháng trong chu kỳ thanh toán (idempotent theo `ref_type + ref_id`).
- **Quy tắc Điểm danh & Học bù:**
  - *Có mặt:* Trừ phút học thực tế vào sổ cái.
  - *Vắng có phép:* Bảo toàn giờ để chuyển sang quỹ giờ bù.
  - *Xếp lịch bù:* Chia nhỏ tùy ý theo bội `min_chunk_minutes` (mặc định 30p), kiểm tra số dư khả dụng và sĩ số ca bù trước khi cho đăng ký.

---

## 3. Ma trận Sơ đồ Lớp, Điểm danh Hai chiều & Trạng thái Học sinh

- **Sơ đồ 7 Ngày & Theo Thứ (`ClassroomScheduleMatrix`):**
  - Tự động trải học viên có ca kéo dài (VD `18:00 - 20:00`) qua tất cả các mốc giờ giao thoa với nhãn nhận diện `↳ Từ 18:00`.
  - Hỗ trợ phóng to ca học (`SlotZoomModal`) gom học viên theo từng cột Lớp và gỡ nhanh khỏi ca bằng `PATCH /api/students/[id]` (`remove_slot`) mà không xóa hồ sơ.
- **Kiểm soát sĩ số thời gian thực (`/api/classes/occupancy`):**
  - Giao thoa giờ học tính bằng `isTimeOverlap` (`s1 < e2 && s2 < e1`).
  - Đạt $\ge 80\%$ (`crowded_threshold_percent`): cảnh báo vàng **Lớp đông**.
  - Đạt $100\%$: khóa cứng ca **Đã đầy**, vô hiệu hóa đăng ký học bù trên Cổng Phụ Huynh.
- **Điểm danh Hai chiều & Đơn nghỉ Giáo viên:**
  - Giáo viên (`/giao-vien`) hoặc Admin (`DailyAttendanceModal`) chấm điểm danh, đánh giá 1–5 sao, nhận xét buổi học và giao bài tập về nhà; phụ huynh xem lại tại tab *Sổ Học Tập*.
  - Giáo viên gửi đơn xin nghỉ (`teacher_leaves`), Admin phê duyệt và gán giáo viên dạy thay.
- **Chu trình Trạng thái Học viên (`student_status_logs`):**
  - `studying` (Đang học) ↔ `reserved` (Bảo lưu, kèm `expected_return_date`) ↔ `dropped` (Nghỉ học).
  - Mọi thao tác qua `ChangeStatusModal` đều ghi lịch sử vào `student_status_logs` cho phép khôi phục nhanh khi thao tác nhầm.

---

## 4. Tự động hóa: SePay, Zalo Bot, AI Assistant & Smart Excel

- **SePay Webhook (`/api/sepay/webhook`):** Bóc tách nội dung chuyển khoản theo mẫu `[PREFIX] [MÃ_HS]` (VD `HP HS05`) hoặc SĐT 10 số; khớp vào `sepay_transactions` (`matched` / `unmatched` / `ignored`), gạch nợ + cấp giờ ví + báo Zalo Admin.
- **Zalo Bot Platform (`src/lib/zaloBot.ts`):** Hỗ trợ `getMe`, `getUpdates` (xử lý an toàn long-polling 408 timeout), đăng ký webhook kèm `secret_token`, bắn tin tự động các sự kiện: đóng tiền SePay, phụ huynh báo nghỉ, GV xin nghỉ, phụ huynh góp ý.
- **Trợ lý AI (`aiBrain.ts`, `aiTools.ts`):** Hỗ trợ 4 Function Calling actions (*thêm học viên*, *điểm danh & báo vắng*, *đổi trạng thái*, *nhắc nợ Zalo*), đồng thời lọc dữ liệu nhạy cảm theo đúng quyền RBAC và tách ranh giới không để lộ nghiệp vụ cấp hệ thống.
- **Smart Excel (`SmartExcelImportModal.tsx`):** Tự động khớp cột đồng nghĩa tiếng Việt và phân tách chuỗi lịch học tự do (VD `"T2, T4 18h-19h30"`) bằng bộ phân tích tại [shiftDetection.ts](../src/lib/shiftDetection.ts).

---

## 5. Nhật ký Nghiệp vụ

| Ngày | Nội dung | Tác giả |
|---|---|---|
| 2026-11-28 | Hợp nhất đặc tả thanh toán, Ví Giờ Học, ma trận lịch, state tracker, SePay, Zalo & AI thành Domain Playbook | Main Agent |
