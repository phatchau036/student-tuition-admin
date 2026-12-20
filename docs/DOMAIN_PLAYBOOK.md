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

- **SePay Webhook & VietQR SSOT (`/api/sepay/webhook`, `src/lib/sepayWebhookParser.ts`):** Chuẩn hóa mã ngân hàng VietQR (`resolveVietQrBankId`), tạo nội dung CK đồng bộ `[PREFIX] [MÃ_HS] T[THÁNG] [NĂM]` (hoặc bỏ tháng khi thanh toán nợ dồn), xác thực **Fail-Closed** theo API Key & STK từng cơ sở, tôn trọng `schools.reconciliation_mode` (`auto`/`manual`), chống trùng lặp idempotent khi SePay retry, bóc tách kỳ đóng giờ Việt Nam không bắt nhầm mã tham chiếu (`FT12...`), khớp mã HS / SĐT (ưu tiên `studying`, xử lý anh chị em trùng SĐT), kiểm tra thiếu tiền / gạch nợ gộp + không ghi đè biên lai cũ, hỗ trợ kiểm thử `x-sepay-dry-run: 1` và đối soát thủ công (`POST /api/reconciliation/summary` + `SepayTransactionsPanel`).
- **Zalo Bot Platform (`src/lib/zaloBot.ts`, `src/lib/zaloBotPayload.ts`, `zalo-bot-poller.service.ts`):** Chuẩn hóa endpoint `bot-api.zaloplatforms.com`, hỗ trợ `getMe`, `getUpdates` object đơn/mảng trên localhost/HTTP, bật Trợ lý/Poller ngay khi có Bot Token (không khóa vì thiếu `Admin Chat ID`) và đồng bộ cấu hình trực tiếp, tự gửi chào kèm `Chat ID` ngay khi bấm Quan tâm (`follow`) / `/start` / nhắn lần đầu, `deleteWebhook` / `getWebhookInfo`, `setWebhook` HTTPS kèm `secret_token` và bắn tin tự động (giới hạn 2000 ký tự).
- **Trợ lý AI & Trợ lý Zalo Admin (`aiBrain.ts`, `aiSystemPrompt.ts`, `aiTools.ts`, `aiToolsQuery.ts`, `aiAdminExtraQuery.ts`, `aiToolsActions.ts`, `aiConfirmGuard.ts`, `zaloAssistantCommands.ts`, `zalo-bot-poller.service.ts`):** Hỗ trợ **25 Function Calling tools** toàn diện cho Quản trị chính trung tâm (10 công cụ tra cứu + 15 thao tác quản trị toàn bộ nghiệp vụ `/admin`: học sinh thêm/sửa/xóa/lọc, giáo viên, lớp học & sĩ số/chỗ trống, giao dịch SePay, biến động HS, nhắc phí, cài đặt cơ sở/giờ mở cửa/4 thông báo Zalo, nhân viên & nhóm quyền RBAC, điều chỉnh học phí, báo nghỉ/xếp/hoàn thành/hủy học bù & Ví giờ, điểm danh từng em hoặc cả lớp kèm bài tập, thu tiền, duyệt/từ chối đơn nghỉ GV, xem & cấu hình SePay; đồng thời làm mới UI Admin khi dữ liệu đổi qua Web Chat), bảo vệ bởi **Cơ chế Xác nhận 2 bước (`aiConfirmGuard.ts`)**, chạy 24/7 trên Webhook HTTPS lẫn Local Poller (kèm `/menu`, `/dshs`, `/catrong`, `/giaodich`, `/caidat`, `/gv`, `/themgv`, `/lop`, `/themlop`, `/setchatid`, `/chatganday`, `/sepay`, `/setsepay`), cô lập nghiêm ngặt theo `school_id` và RBAC.
- **Smart Excel (`SmartExcelImportModal.tsx`):** Tự động khớp cột đồng nghĩa tiếng Việt và phân tách chuỗi lịch học tự do (VD `"T2, T4 18h-19h30"`) bằng bộ phân tích tại [shiftDetection.ts](../src/lib/shiftDetection.ts).

---

## 5. Nhật ký Nghiệp vụ

| Ngày | Nội dung | Tác giả |
|---|---|---|
| 2026-11-28 | Hợp nhất đặc tả thanh toán, Ví Giờ Học, ma trận lịch, state tracker, SePay, Zalo & AI thành Domain Playbook | Main Agent |
| 2026-11-29 | Sửa toàn diện tích hợp Zalo Bot Platform (`getUpdates` object đơn, tự lưu token, `deleteWebhook` cho localhost, webhook parser, quyền `tuition.remind`, picker Chat ID và unit tests) | Main Agent |
| 2026-11-29 | Nâng cấp Trợ lý Admin cá nhân qua Zalo (12 AI/Query/Action tools, Local Poller 24/7 cho localhost, lệnh nhanh `/menu` & fallback không cần AI key) | Main Agent |
| 2026-11-29 | Sửa lỗi `create_student_action` thiếu cột `time_slot_id NOT NULL`, hỗ trợ khớp `level_name`, gán `start_date`, chuẩn hóa lịch tiếng Việt qua `aiStudentSchedule.ts` & thêm unit/regression tests | Main Agent |
| 2026-11-29 | Chuẩn hóa khớp danh mục tiếng Việt (`aiCatalogMatch.ts`), tự tạo trình độ/môn học mới khi chưa có thay vì fallback nhầm về Grade 1, mở rộng `update_student_action` cập nhật `level_name`/`subject_name`/`teacher_name`/`name` & bổ sung `level_name` vào context + `lookup_student_detail_query` | Main Agent |
| 2026-11-29 | Hỗ trợ AI/Zalo gắn/cập nhật/gỡ `zalo_chat_id` cho học sinh (`create_student_action`, `update_student_action`, `get_recent_zalo_chats_query`, `aiZaloChatId.ts`, lệnh `/setchatid` & `/chatganday`, truyền `senderChatId`) kèm unit test `ai-zalo-chat-id.test.js` | Main Agent |
| 2026-11-29 | Bổ sung AI/Zalo xem & cấu hình SePay (`get_sepay_settings_query`, `update_sepay_settings_action`, `aiSepaySettings.ts`, `aiSepayTool.ts`, che API Key, lệnh `/sepay` & `/setsepay`, quyền `settings.manage`) kèm unit test `ai-sepay-settings.test.js` | Main Agent |
| 2026-11-29 | Mở rộng Trợ lý Admin AI/Zalo lên 23 tools toàn trung tâm (`aiCenterQueryTool.ts`, `aiCenterManageTool.ts`, `aiCatalogAndStaffTool.ts`, `/gv`, `/themgv`, `/lop`, `/themlop`) + Bộ bảo vệ xác nhận 2 bước (`aiConfirmGuard.ts`) cho thao tác xóa & bảo mật/tài khoản, tách `aiKnowledgeBase.ts` & `aiToolsCoreActions.ts` kèm unit test `ai-confirm-guard.test.js` | Main Agent |
| 2026-11-30 | Sửa triệt để lỗi gắn `zalo_chat_id` qua AI/Zalo Bot: thêm kiểm tra phân tách SĐT vs Zalo Chat ID & tự dọn SĐT lưu nhầm Chat ID (`aiZaloChatId.ts`, `aiToolsActions.ts`, `aiCenterManageTool.ts`), fast-path & fallback nhận câu tiếng Việt gắn Chat ID (`zalo-bot-assistant.service.ts`, `zaloAssistantCommands.ts`), chống nghẽn/mất tin trên Local Poller (`zalo-bot-poller.service.ts`), sửa prompt xưng tên cơ sở thay vì tên Admin (`aiBrain.ts`) & mở rộng `tests/unit/ai-zalo-chat-id.test.js` | Main Agent |
| 2026-11-30 | Nâng cấp toàn diện Trợ lý AI & Zalo Admin lên 25 tools bao phủ 100% nghiệp vụ `/admin`: tách `aiSystemPrompt.ts` (giờ VN, parse JSON an toàn, retry + 5 vòng tool), thêm `aiAdminExtraQuery.ts` (`list_students_query`, `get_center_operations_query`), hoàn thiện điểm danh cả lớp/bài tập/khấu trừ bù, báo nghỉ/hoàn thành/hủy bù, giờ mở cửa & thông báo Zalo, nhóm quyền RBAC, Web Chat slash/xác nhận OK-Hủy/auto-refresh Dashboard & unit tests `ai-assistant-core.test.js` | Main Agent |
| 2026-12-01 | Hoàn thiện luồng SePay & VietQR chuẩn production (`sepayWebhookParser.ts`, Fail-Closed auth + STK cơ sở, idempotent retry, parser kỳ theo giờ VN chống bắt nhầm mã FT, xử lý thiếu tiền/trùng kỳ/anh chị em, đối soát thủ công tại `MonthlySummaryModal` & `SepayTransactionsPanel`, Dry-Run & tạo key ở Settings) + thêm `tests/unit/sepay-webhook.test.js` | Main Agent |
| 2026-12-01 | Tối giản luồng lấy `Admin Chat ID` Zalo Bot (Hướng 1): tự động gửi Chat ID khi Quan tâm (`follow`) / `/start` / nhắn lần đầu, mở khóa Bật Trợ lý Zalo chỉ cần Bot Token kèm đồng bộ live vào Poller, bỏ nút "Lấy Chat ID tự động" thừa ở Settings | Main Agent |
| 2026-12-05 | Sửa triệt để các lỗi lệch dữ liệu hiển thị: lọc `status != 'scheduled'` khi tải điểm danh & đồng bộ hoàn thành `lessons.id` chống trừ Ví giờ 2 lần, tính đúng phụ thu `%` & hiển thị `monthly_override.note` / `receipt_number` / KPI thực thu, ưu tiên tên GV sống + lọc theo Thứ trong `resolveStudentTeachers`, nối GV theo lớp lên Cổng PH & giữ giá trị `0 buổi/tuần` sau khi gỡ ca cuối | Main Agent |
| 2026-12-08 | Hỗ trợ chiết khấu số thập phân (`33.3%` trên form HV, Cài đặt, Gói học phí, AI/Zalo & DB `discount_presets.percentage REAL`) và chuẩn hóa đối chiếu giao thoa ca `matchStudentShiftOnDay` / `studentOverlapsShiftOnDay` chặn gộp nhầm học viên `17h-18h` vào ca `18h-19h30` | Main Agent |
| 2026-12-09 | Chuẩn hóa `resolveFormScheduleEntries` (`scheduleDetailParser.ts`) + `studentShiftMatcher.ts` dùng chung cho `checkClassCapacityForSchedule` & `StudentFormModal`: tự cập nhật Thứ/giờ riêng theo từng ngày, tính sĩ số đồng thời sweep-line (không cộng dồn `17h-18h` với `18h-19h30`) và cho phép lưu học phí/chiết khấu khi HS đã ở sẵn ca đầy (`isBlockingOverCapacity`) | Main Agent |
| 2026-12-09 | Tổng kiểm toán & vá toàn diện 4 vòng (`tester` 4/4 `PASS_ZERO_BUGS`): sửa tính Quỹ giờ bù (`hour_ledger` tách bạch `GRANT`/`payment_revoke`), tách ca bù dư & bảo toàn buổi `absent_excused` (`makeups.service.ts`, `makeups-capacity.ts`), pro-rate chu kỳ gói (`getPackageCycleMonths`) & giờ VN trong học phí/đối soát/nhắc phí, chuẩn hóa sĩ số thực tế & học bù phụ huynh/giáo viên | Main Agent / `tester` |
| 2026-12-15 | Mở khóa sửa học phí/chiết khấu học viên lớp đầy (`7/7`, `8/7`) + heal `schedule_details_json` lệch (`migrate-student-schedules.ts`, `studentFormHelpers.ts`, `shiftDetection.ts`), hỗ trợ tốc ký `ST7`/`CT7`/`SCN` & gói học bổng `0đ`, sửa chống ghi đè buổi `absent_excused` khi điểm danh ca lớp, đồng bộ hoàn tác học bù, pro-rate doanh thu nhiều tháng, reset SePay khi hủy gạch nợ & chặn dán SĐT nhầm Zalo Chat ID | Main Agent |
| 2026-12-20 | Sửa triệt để các lỗi lưu điểm danh (khử va chạm PK `lessons.id`, đồng bộ `lesson_id` học bù, tách biệt nhiều ca cùng ngày & phạm vi `absent_excused`, chuẩn hóa `school-default` & quyền `attendance.manage`, bảo toàn state chưa lưu sau khi chấm ca) và kiểm toán E2E trên SQLite thực tế 4 phân hệ + tích hợp (`payments` chặn `package_id` chéo cơ sở, cô lập `capacity_mode`, bảo toàn Zalo Chat ID ở `students-id`, đổi mật khẩu `teachers-id`, dọn slot `schoolCatalogSync`, `discount_reason` trong `aiToolsActions`) kèm 4 bộ test (`attendance-saving.test.js`, `e2e-admin-operations.test.js`, `e2e-finance-sepay-excel.test.js`, `e2e-portals-ai-zalo.test.js`) | Main Agent |
| 2026-12-20 | Triển khai tính năng **Ghi đè lớp theo từng buổi** (`schedule_details_json[].class_id` tùy chọn, tương thích ngược 100%): đồng bộ toàn hệ thống kiểm tra sĩ số (`checkClassCapacityForSchedule`, `studentShiftMatcher.ts`), sơ đồ 7 ngày (`scheduleMatrixUtils.ts`, `ClassroomScheduleMatrix.tsx`), điểm danh Admin (`dailyAttendanceUtils.ts`), cổng Giáo viên (`teacher.service.ts`, `teacher-attendance.ts`), sĩ số/học bù (`classes-occupancy.service.ts`, `makeups.service.ts`, `classMetrics.ts`, `scheduleAvailabilityUtils.ts`, `aiPaymentAndCapacityHelpers.ts`), suy luận giáo viên (`students.service.ts`, `parent.service.ts`, `tuition/upcoming.ts`), kiểm tra phạm vi chi nhánh (`validateStudentCatalogScope`), dọn dẹp khi xóa lớp (`classes.service.ts`) và bảo toàn khi heal lịch (`migrate-student-schedules.ts`) | Main Agent |
