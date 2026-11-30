# DECISIONS.md — Architecture Decision Records (ADR)

> **Dành cho:** `scope-planner`, `code-reviewer`, Main Agent.  
> **Quy tắc bắt buộc:** Đọc file này trước khi đề xuất thay đổi thư viện nền tảng hoặc kiến trúc phân tầng để tránh mâu thuẫn với các quyết định đã chốt.

---

## Danh mục 19 Quyết định Kiến trúc

| Mã | Quyết định | Trạng thái | Tóm tắt lý do & đánh đổi |
|---|---|---|---|
| **ADR-001** | SQLite nhúng (`@libsql/client`) tại `data/admin.db` | Đang áp dụng | Cài đặt 0-config trên LAN/VPS, backup 1 file; lưu ý single-writer (dùng `busy_timeout = 5000`). |
| **ADR-002** | In-code Migration trong `src/server/db/` (`initDb()` + `safeMigration()`) | Đang áp dụng | Không dùng ORM CLI rời; kéo code về là tự cập nhật bảng/cột an toàn. |
| **ADR-003** | Chặn tuyệt đối commit `data/*.db` & `.env` lên Git | Đang áp dụng | Bảo toàn 100% dữ liệu thật giữa Máy Dev và Máy Vận Hành. |
| **ADR-004** | Mô hình 4 Phân hệ Độc lập trên 1 Next.js App Router | Đang áp dụng | Dùng chung types/backend SQLite nhưng tách UX và quyền rõ ràng cho từng nhóm người dùng. |
| **ADR-005** | Localhost Guard cho `/he-thong` trả `404` ngụy trang (`src/proxy.ts`) | Đang áp dụng | Che giấu bề mặt tấn công; tách logic thuần sang `src/lib/localhostGuard.ts` để test. |
| **ADR-006** | IP Whitelist tùy chọn theo từng cơ sở (`allowed_ips` → `403`) | Đang áp dụng | Bảo vệ truy cập `/admin` giới hạn tại mạng văn phòng trường khi cần. |
| **ADR-007** | Xác thực cho Giáo viên (SĐT + mật khẩu bắt buộc) & Phụ huynh (SĐT + HMAC token TTL 7 ngày) | Đã cập nhật | Cân bằng thao tác nhanh cho phụ huynh nhưng vẫn có mật khẩu bắt buộc cho giáo viên & token ký HMAC. |
| **ADR-008** | Học phí theo Gói Chu kỳ (`month`/`week`) + Ghi đè tháng (`student_monthly_tuitions`) | Đang áp dụng | Không báo nợ nhầm các tháng giữa gói đóng dài hạn; hỗ trợ pro-rate qua `dates.ts`. |
| **ADR-009** | Báo nghỉ & Ví Giờ Học theo phút (`hour_ledger`) + Khóa ca 100% sĩ số | Đang áp dụng | Sổ cái idempotent tính bằng phút thay cho đếm buổi mơ hồ; ngăn lớp quá tải. |
| **ADR-010** | Tự động gạch nợ & cấp giờ qua SePay Webhook (Fail-Closed API Key) | Đang áp dụng | Tự động hóa đối soát ngân hàng; bắt buộc cấu hình `sepay_api_key` hợp lệ. |
| **ADR-011** | Tự nâng cấp nóng qua `scripts/run-upgrade.js` & cờ `.maintenance` | Đang áp dụng | Sao lưu/phục hồi `.env` tự động và hiện trang bảo trì thân thiện khi build. |
| **ADR-012** | Đa ngôn ngữ Client Context nhẹ (`src/lib/i18n.tsx` — VI/EN/ZH/JA) | Đang áp dụng | Tránh bundle nặng của thư viện i18n lớn, chuyển ngôn ngữ tức thì. |
| **ADR-013** | Kiến trúc Domain-Driven: Thin API Wrappers (`<= 60` dòng) + `src/server/services/` + `src/features/` | Đã áp dụng | Mọi `route.ts` không chứa SQL; tách giao diện lớn thành các tab/modal chuyên trách. |
| **ADR-014** | `src/server/settings/schoolSettings.ts` là nguồn sự thật cấu hình theo `school_id` | Đã áp dụng | Chấm dứt hoàn toàn việc rò rỉ hoặc dùng nhầm bot/SePay key giữa các cơ sở. |
| **ADR-015** | Băm mật khẩu `scrypt` (`passwordHash.ts`) + HMAC-SHA256 Token đa cổng (`sessionToken.ts`) | Đã áp dụng | Loại bỏ mật khẩu plaintext mới, hỗ trợ nâng cấp ngầm & hủy phiên tức thì theo `pwdHash`. |
| **ADR-016** | Automated Guardrails Harness (`scripts/check-guardrails.js` + ESLint `no-alert` + `npm run verify`) | Đã áp dụng | Máy kiểm tra tự động mọi quy tắc bất biến (Zero-Residue, Thin API, Backoffice Isolation, Doc Links). |
| **ADR-017** | Trợ lý Admin AI & Zalo Bot Toàn năng (25 RBAC Tools + Xác nhận 2 bước + Webhook HTTPS & Local Poller 24/7 hàng đợi theo `chatId` + Web Chat) | Đang áp dụng | Thống nhất luồng xử lý qua `zalo-bot-assistant.service.ts` và `aiBrain.ts`/`ai-chat.service.ts`; tách pure helpers (`aiSystemPrompt.ts`, `aiConfirmGuard.ts`, `aiZaloChatId.ts`, `zaloBotPayload.ts`); chạy lệnh `/menu` & fast-path ngay cả khi chưa cấu hình AI key. |
| **ADR-018** | 13-Invariant Architectural Boundary Harness & File-Size Ratchet (`<= 650` dòng cho file mới) | Đang áp dụng | Chặn tự động việc phình monolith mới, import sai ranh giới Client/Server hoặc cross-portal, thiếu RBAC trên AI tool và lọt DB/`.env` vào Git. |
| **ADR-019** | Tách bạch Giờ mở cửa cơ sở (`time_slots`) khỏi Sĩ số Lớp học (`classes.max_students` SSOT + `crowded_threshold_percent`) & Cài đặt 4 phân nhóm | Đang áp dụng (Mới) | Loại bỏ trùng lặp cấu hình sĩ số giữa khung giờ/giáo viên/lớp học; lấy `classes.max_students` làm chuẩn duy nhất khi kiểm tra sĩ số/học bù; tinh gọn Cài đặt Hệ thống từ 8 tab xuống 4 phân nhóm. |

---

## Nhật ký ADR

| Ngày | Mã ADR | Thay đổi | Người duyệt |
|---|---|---|---|
| 2026-10-29 | ADR-001 → ADR-012 | Chốt 12 quyết định nền tảng v2.6 | Main Agent / User |
| 2026-11-28 | ADR-002, ADR-007, ADR-013 → ADR-016 | Cập nhật tầng `server/db/`, cơ chế xác thực GV/PH mới và ghi nhận chuẩn Domain-Driven + Automated Harness | `scope-planner` / Main Agent |
| 2026-11-29 | ADR-017, ADR-018 | Chốt kiến trúc Trợ lý Admin Zalo hai chế độ & nâng cấp Harness lên 13 bất biến + File-Size Ratchet | Main Agent / User |
| 2026-11-30 | ADR-017, ADR-019 | Nâng cấp Trợ lý Admin AI/Zalo lên 25 tools + xác nhận 2 bước + hàng đợi Poller theo `chatId`; chốt SSOT sĩ số `classes.max_students` & Cài đặt 4 phân nhóm | Main Agent / User |
