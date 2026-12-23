# TESTING_AND_HARNESS.md — Hệ thống Kiểm thử & Automated Quality Harness

> **Dành cho:** `test-writer`, `qa-walkthrough`, `code-reviewer`, toàn bộ lập trình viên.  
> Tài liệu mô tả toàn bộ **6 lớp hàng rào kiểm soát tự động (Quality Harness)** và **13 bất biến kiến trúc** giúp codebase phình to mà không bị rối, không trượt chuẩn và không rò rỉ dữ liệu.

---

## 1. Bản đồ Automated Harness (6 Lớp Chắn Tự Động)

| Lớp | Công cụ / Vị trí | Thời điểm chạy | Những gì được chặn tự động |
|---|---|---|---|
| **1. Pre-commit** | [.husky/pre-commit](../.husky/pre-commit) + [.lintstagedrc.json](../.lintstagedrc.json) | Tự động khi `git commit` | ESLint `--fix`, Prettier trên file staged + chạy đủ 13 Guardrails (`< 0.5s`) |
| **2. Format & Types** | Prettier + TypeScript (`strict: true`) | `npm run format:check` · `npm run typecheck` | Sai chuẩn định dạng code, lỗi kiểu dữ liệu, thiếu trường / null-safety |
| **3. Static Lint** | [eslint.config.mjs](../eslint.config.mjs) | `npm run lint` | `no-console`, `no-debugger`, `no-alert`, `no-empty`, unused imports/vars, React 19 hooks rules |
| **4. 13 Guardrails** | [scripts/check-guardrails.js](../scripts/check-guardrails.js) | `npm run check:guardrails` | 13 bất biến kiến trúc (xem Bảng Mục 2 bên dưới) |
| **5. Unit Tests** | Node Test Runner (`node --test tests/`) | `npm test` | Toàn bộ **143/143** test cases (21 files) cho nghiệp vụ, bảo mật, điểm danh & E2E API + SQLite thực tế 4 phân hệ, SePay, AI/Zalo, Excel, đồng bộ hiển thị, danh mục đa chi nhánh, giao thoa ca/chiết khấu & hồi quy kiểm toán toàn diện |
| **6. Build & CI Gate** | Next.js 16 Turbopack + [ci.yml](../.github/workflows/ci.yml) | `npm run build` · Push/PR `main` | Biên dịch đủ 47 routes trên Node 24 LTS trước khi merge |

> **Hai lệnh tổng hợp chuẩn:**
> - `npm run check`: chạy `format:check` + `typecheck` + `lint` + `check:guardrails` + `test`.
> - `npm run verify`: chạy toàn bộ `npm run check` + `npm run build` (**Bắt buộc PASS 100%** trước khi hoàn tất task/PR).

---

## 2. Chi tiết 13 Bất biến trong `check-guardrails.js` & Cách sửa khi bị chặn

| # | Tên Bất biến | Cơ chế chặn | Gặp lỗi ➔ Cách sửa chuẩn |
|---|---|---|---|
| **1** | **Zero-Residue & Hygiene** | Cấm `console.*` (trừ `logger.ts`), `debugger`, `alert/confirm/prompt`, class Tailwind `*-850`, SĐT mẫu `0909123456`, file test trong `src/`, script sót trong `scripts/dev/` | Dùng `createLogger()`, `useToast()`, inline confirm UI; dời test về `tests/unit/`, xóa `scripts/dev/*` |
| **2** | **File-Size Ratchet** | **File mới `<= 650` dòng** (cảnh báo `> 500`); 23 file lớn cũ bị đóng trần trong `LEGACY_LINE_CEILINGS` | Tách logic/tab/sub-modal/query sang module con thay vì nhét thêm vào file đang lớn |
| **3** | **Thin API Wrapper** | Mọi `src/app/api/**/route.ts` phải `<= 60` dòng, không import `@/server/db`/`@/lib/db`, bắt buộc gọi `@/server/services/` | Chuyển SQL, validate & logic sang `src/server/services/<name>.service.ts` |
| **4** | **API Docs Parity** | Mọi `route.ts` mới phải có mục `` `/api/...` `` trong [API_REFERENCE.md](./API_REFERENCE.md) | Bổ sung 1 dòng mô tả route, HTTP methods & quyền RBAC vào `docs/API_REFERENCE.md` |
| **5** | **Client/Server Boundary** | File UI (`"use client"`, `src/features/`, `src/components/`) cấm import `@/server/*`, `@/lib/db`, `@/lib/zaloBot`, `@/lib/zaloBotSecret`, `@/lib/aiBrain`, `@/lib/aiTools*`, `wallet`, `authHelper`, `crypto`/`fs`/`@libsql/client` | Tách hàm thuần (pure helper) không dùng DB/Node sang `src/lib/*Payload.ts` hoặc `src/types/` |
| **6** | **Pure Layer Boundary** | `src/types/*.ts` chỉ import relative `./`; `src/components/ui/*` cấm import `@/features/` hoặc `@/server/` | Giữ `types` hoàn toàn thuần và `components/ui` độc lập nghiệp vụ |
| **7** | **Feature Portal Isolation** | Domain trong `src/features/<A>/` không được import chéo sang portal `system`, `dashboard`, `parent`, `teacher` | Đưa component/type dùng chung sang `src/components/ui/` hoặc `src/lib/` thuần client |
| **8** | **Backoffice Isolation** | 14 thư mục/file public portal cấm nhắc đường dẫn nội bộ | Tuyệt đối không đặt link/text quản trị hậu đài vào portal cơ sở, GV, PH hay lệnh Zalo |
| **9** | **Zalo Bot URL SSOT** | Cấm hardcode URL `bot-api.zapps.me` / `bot-api.zaloplatforms.com` ngoài [zaloBotPayload.ts](../src/lib/zaloBotPayload.ts) | Gọi `buildZaloBotApiUrl(token, method)` hoặc `sendZaloBotTextMessage()` |
| **10** | **AI Tools ↔ RBAC Parity** | Mọi tool trong `AI_ADMIN_TOOLS` ([aiTools.ts](../src/lib/aiTools.ts)) phải khớp 1-1 với khóa quyền trong `AI_TOOL_PERMISSION_MAP` | Thêm cặp key quyền tương ứng vào `AI_TOOL_PERMISSION_MAP` ngay khi thêm tool mới |
| **11** | **Doc Links & Index Parity** | Kiểm tra link Markdown tương đối không gãy và mọi file `docs/*.md` phải được liệt kê trong [INDEX.md](./INDEX.md) | Giữ tối đa 13 canonical docs hoặc ghi danh sách đầy đủ trong `docs/INDEX.md` |
| **12** | **Env & Git Safety Parity** | [`.env.example`](../.env.example) phải khai báo đủ khóa bảo mật; [`.gitignore`](../.gitignore) phải chặn `data/*.db` & `.env` | Cập nhật `.env.example` khi thêm biến môi trường mới |
| **13** | **Git Index Leak Guard** | Quét `git ls-files` chặn commit nhầm `data/*.db*`, `.env*`, `scripts/dev/*` | Nếu lỡ `git add` nhầm, chạy `git rm --cached <file>` |

---

## 3. Unit & E2E Real-DB Tests (`tests/unit/` — 143 Test Cases trên 21 Files)

Dự án dùng **Node.js built-in test runner (`node:test`)**, không phụ thuộc Jest/Vitest (yêu cầu **Node `>= 22.18.0`** dùng native `.ts` type-stripping).

1. **[ai-assistant-core.test.js](../tests/unit/ai-assistant-core.test.js) (3 tests):** `getVietnamDateContext` (múi giờ `Asia/Ho_Chi_Minh`), `parseAiToolArguments` (JSON chuỗi/code fence/dấu phẩy thừa), `buildAiSystemPrompt` (đúng tên cơ sở, đủ 25 tools, tôn trọng RBAC & cô lập nội bộ).
2. **[ai-catalog-match.test.js](../tests/unit/ai-catalog-match.test.js) (4 tests):** `normalizeVietnameseText`, `stripVietnameseDiacritics`, `matchCatalogItem` (NFC/NFD/không dấu, ranh giới từ/số — chặn gán nhầm `Vỡ lòng` thành `Grade 1` hoặc `Grade 1` thành `Grade 10`).
3. **[ai-confirm-guard.test.js](../tests/unit/ai-confirm-guard.test.js) (4 tests):** `classifyConfirmationReply` (`OK`/`Hủy`/lạc đề), vòng đời lưu/tiêu thụ 1 lần `savePendingConfirmation` và `formatConfirmationPrompt`.
4. **[ai-sepay-settings.test.js](../tests/unit/ai-sepay-settings.test.js) (6 tests):** Chuẩn hóa ngân hàng VietQR, số tài khoản, tiền tố, ẩn API Key (`maskSepayApiKey`), chế độ đối soát `auto`/`manual` & cú pháp `/setsepay`.
5. **[ai-student-schedule.test.js](../tests/unit/ai-student-schedule.test.js) (3 tests):** `normalizeVietnameseDays`, `normalizeVietnameseTimeRange`, `buildAiStudentSchedule`.
6. **[ai-zalo-chat-id.test.js](../tests/unit/ai-zalo-chat-id.test.js) (10 tests):** `parseZaloChatIdInput`, `parseSetChatIdSlashArgs`, `isLikelyZaloChatId`, `validatePhoneInput`, `resolvePhoneAndZaloChatIdArgs` (chặn lưu nhầm Chat ID vào SĐT), `extractNaturalSetZaloChatIdIntent`.
7. **[harness-invariants.test.js](../tests/unit/harness-invariants.test.js) (5 tests):** Khớp 1-1 `AI_ADMIN_TOOLS` ↔ `AI_TOOL_PERMISSION_MAP`, độ thuần client `zaloBotPayload.ts`, 40 Thin API wrappers, đồng bộ 13 docs + `package.json` + CI, cột `NOT NULL` bảng `students`.
8. **[hour-wallet.test.js](../tests/unit/hour-wallet.test.js) (10 tests):** Kiểm thử `calcCycleGrant` — tháng 30/31/28 ngày, lịch 2-4-6 / 3-5-7 / 2-4, nhập học giữa tháng, trừ ngày nghỉ lễ và nhân thời lượng buổi.
9. **[security.test.js](../tests/unit/security.test.js) (13 tests):** `passwordHash.ts` (`scrypt$` + fallback constant-time), `sessionToken.ts` (HMAC đa cổng + `SESSION_STRICT=on`), `localhostGuard.ts` (IP spoof + whitelist), `tuition/dates.ts` (`countCoveredMonths`, `proRatePaymentAmount`).
10. **[sepay-webhook.test.js](../tests/unit/sepay-webhook.test.js) (10 tests):** Độ thuần client `sepayWebhookParser.ts`, Fail-Closed `401` + Dry-Run, chuẩn hóa Bank ID VietQR (`MB`, `VCB`, `ICB`...), đồng bộ `buildVietQrImageUrl`, giờ VN, chống bắt nhầm mã tham chiếu `FT12...`/`CT09...`, đối chiếu STK/subAccount, khớp mã HS/SĐT/anh chị em & đánh giá thiếu tiền/gạch nợ gộp.
11. **[zalo-bot.test.js](../tests/unit/zalo-bot.test.js) (14 tests):** `extractZaloInboundMessages` (object đơn/lồng/mảng của `getUpdates`, Webhook `body.message`/`sender`, sự kiện `follow`, ảnh/sticker, chuẩn hóa ms), `shouldSendZaloChatIdWelcome` (`follow`/`/start`/nhắn lần đầu/bỏ qua `unfollow`), `dedupeRecentZaloChats`, `isLocalhostUrl`, `buildZaloBotApiUrl`, `truncateZaloText`, `computeZaloWebhookSecret`, nhận diện lỗi `408`/`409`, `formatReplyForZalo`, `splitZaloMessageChunks`, `parseZaloAdminSlashCommand`.
12. **[display-sync.test.js](../tests/unit/display-sync.test.js) (4 tests):** `resolveStudentTeachers` (ưu tiên tên GV mới nhất & lọc đúng theo Thứ), `parseTeacherAssignments` (fallback `cls.teacher_id`), `calculateStudentTuition` (phụ thu `%`), `buildTuitionReminderMessage` (hiển thị `monthly_override.note`).
13. **[school-catalog-sync.test.js](../tests/unit/school-catalog-sync.test.js) (3 tests):** `healCrossSchoolStudentCatalogs` (chuẩn hóa danh mục chéo chi nhánh & giữ nguyên `tuition_package_id = NULL` trước `seedDefaults`), `validateStudentCatalogScope` (chặn ID ngoài chi nhánh), `resolveStudentFormCatalogSelection` (khớp tên theo chi nhánh & fallback UI nhất quán DB).
14. **[discount-and-shift-overlap.test.js](../tests/unit/discount-and-shift-overlap.test.js) (8 tests):** Chiết khấu số thập phân `33.3%`, `checkClassCapacityForSchedule` (sweep-line sĩ số đồng thời, miễn khóa lưu khi HS đã ở sẵn ca đầy) & `studentOverlapsShiftOnDay` tách chuẩn `17h-18h` khỏi `18h-19h30`, cùng `resolveFormScheduleEntries` tự cập nhật Thứ & khung giờ riêng theo từng ngày.
15. **[qa-full-audit-regressions.test.js](../tests/unit/qa-full-audit-regressions.test.js) (9 tests):** Kiểm thử hồi quy sau tổng kiểm toán QA toàn web: `getPackageCycleMonths` (chu kỳ tháng/tuần), mẫu nhắc phí nợ dồn, sweep-line học bù phụ huynh (`parentMakeupUtils.ts`), phân tách Ví giờ bù, bảo mật IP/RBAC & lọc lịch sử sổ cái.
16. **[full-class-and-qa-round2.test.js](../tests/unit/full-class-and-qa-round2.test.js) (5 tests):** Kiểm chứng mở khóa sửa học phí/chiết khấu lớp đầy (`7/7`, `8/7`), tốc ký lịch `ST7`/`CT7`/`SCN`, import Excel không bịa lịch, gói `0đ`, SePay dấu chấm năm, chặn SĐT trong Zalo Chat ID & parser lịch AI.
17. **[attendance-saving.test.js](../tests/unit/attendance-saving.test.js) (7 tests):** Kiểm thử cô lập DB tạm (`ADMIN_DB_URL` + `resetDbForTesting`) và tái hiện/xác minh 6 nhóm lỗi lưu điểm danh (va chạm PK `lessons.id`, liên kết `lesson_id` học bù, nhiều ca cùng ngày & `absent_excused`, `school-default` + `attendance.manage`, tách key regular/makeup & bảo toàn state chưa lưu).
18. **[e2e-admin-operations.test.js](../tests/unit/e2e-admin-operations.test.js) (8 tests):** Kiểm thử E2E trên SQLite thực tế các route `/admin`: đăng nhập `scrypt`/IP Whitelist/HMAC (`A1`), đa chi nhánh & RBAC (`A2`), học viên & danh mục (`A3`), lớp/giáo viên & sĩ số sweep-line (`A4`), ma trận lịch (`A5`), điểm danh/đơn nghỉ GV (`A6`), học bù/Ví giờ (`A7`), cài đặt cơ sở & `capacity_mode` (`A9`).
19. **[e2e-finance-sepay-excel.test.js](../tests/unit/e2e-finance-sepay-excel.test.js) (4 tests):** Kiểm thử E2E trên SQLite thực tế tài chính & gói học phí (`A8`: công thức, ghi đè tháng, pro-rate hoàn hủy, chặn `package_id` chéo cơ sở, biên lai & nhắc phí), SePay Fail-Closed/Dry-Run/đối soát (`I3`) và Smart Excel Import/Export (`I4`).
20. **[e2e-portals-ai-zalo.test.js](../tests/unit/e2e-portals-ai-zalo.test.js) (5 tests):** Kiểm thử E2E trên SQLite thực tế Cổng Giáo viên (`T1–T4`), Cổng Phụ huynh (`P1–P4`), Cổng Quản trị Hệ thống & Localhost Guard (`S1–S3`), 25 công cụ AI Assistant kèm `discount_reason` (`I1`) và Zalo Bot Webhook/Poller/Slash commands (`I2`).
21. **[challenger-regressions.test.js](../tests/unit/challenger-regressions.test.js) (8 tests):** Kiểm thử hồi quy và chịu tải thực tế (tạo học viên đồng thời cùng mili-giây không trùng `student_code`, điểm danh chính khóa + học bù cùng khung giờ với `UNIQUE(..., kind)`, `reset_pending` với `lesson_id` cũ/`NULL`/`absent_unexcused`/bảo toàn ca anh chị em, chặn `class_id`/`teacher_id` chéo cơ sở trong `admin-attendance`, RBAC `attendance.manage`, SePay fail-closed 401/retry, Localhost Guard & `resetDbForTesting`).

---

## 4. 5 Kịch bản QA Kiểm toán Chức năng (Critical QA Suites)

1. **Học phí, Gói Chu kỳ & Ví Giờ Học:** Kiểm tra công thức chuẩn + phụ thu level + chiết khấu + ghi đè tháng; đối soát chu kỳ gói; cấp giờ & trừ phút điểm danh.
2. **Sĩ số & Học Bù thời gian thực:** `isTimeOverlap` lấy `classes.max_students` làm chuẩn SSOT; cảnh báo lớp đông $\ge 80\%$; khóa cứng đăng ký khi đạt $100\%$.
3. **Cô lập Đa cơ sở & RBAC:** Nhân viên thiếu `tuition.view` / `revenue.reports` không thấy số liệu tài chính trên API lẫn AI Chat; tài khoản cơ sở B bị chặn đăng nhập trên domain cơ sở A và không đổi được sang `school_id` ngoài tổ chức.
4. **Localhost Guard & IP Whitelist:** Mạng ngoài vào `/he-thong` hoặc `/api/system/*` nhận `404`; cơ sở bật `ip_restriction_enabled` chặn IP lạ bằng `403`.
5. **SePay, Zalo Bot, Trợ lý Admin AI/Zalo & Smart Excel:** SePay chỉ nhận giao dịch hợp lệ API Key; Zalo `getUpdates` (25s live listener & Poller 24/7 hàng đợi theo `chatId`) hoạt động trên localhost không cần Webhook, Webhook HTTPS kiểm tra `secret_token`; bộ lệnh `/menu`, fast-path Zalo Chat ID (chặn gán nhầm vào SĐT), xác nhận 2 bước, Web Chat tự làm mới UI & **25 AI tools** chạy chính xác trong phạm vi cơ sở; Excel parser chuẩn hóa khung giờ 24h.

---

## 5. Nhật ký Kiểm thử

| Ngày | Nội dung | Kết quả | Người thực hiện |
|---|---|---|---|
| 2026-11-28 | Bổ sung `tests/unit/security.test.js` (13 tests) nâng tổng lên 23/23 PASS | Đạt (23/23 PASS) | `test-writer` / Main Agent |
| 2026-11-28 | Thiết lập Automated Guardrails Harness (`check-guardrails.js`, `no-alert`, `npm run verify`, CI Node 24) | Đạt (100% PASS) | `qa-walkthrough` / Main Agent |
| 2026-11-29 | Nâng cấp Harness từ 7 lên **13 invariants** + File-Size Ratchet + Pre-commit guardrails + thêm `zalo-bot.test.js` (12) & `harness-invariants.test.js` (4) | Đạt (39/39 PASS) | Main Agent |
| 2026-11-30 | Mở rộng bộ test AI/Zalo (`ai-assistant-core`, `ai-catalog-match`, `ai-confirm-guard`, `ai-sepay-settings`, `ai-student-schedule`, `ai-zalo-chat-id`, `harness-invariants`) lên 10 file & rút 4 monolith khỏi `LEGACY_LINE_CEILINGS` (còn 24) | Đạt (70/70 PASS) | Main Agent |
| 2026-11-30 | Tái thiết kế `ClassManagementModal` thành 6 module gọn (`<= 547` dòng/file), rút khỏi `LEGACY_LINE_CEILINGS` (còn 23) & xác minh toàn bộ `npm run verify` | Đạt (70/70 PASS) | Main Agent |
| 2026-12-01 | Kiểm toán & sửa triệt để luồng SePay Webhook / VietQR / đối soát thủ công, bổ sung `tests/unit/sepay-webhook.test.js` (10 tests) & xác minh toàn bộ `npm run verify` | Đạt (80/80 PASS) | Main Agent |
| 2026-12-01 | Tối giản lấy `Admin Chat ID` Zalo Bot (Hướng 1: tự gửi Chat ID khi Quan tâm / lần đầu, mở khóa Poller chỉ cần Bot Token), mở rộng `zalo-bot.test.js` (+2 tests) & xác minh `npm run verify` | Đạt (82/82 PASS) | Main Agent |
| 2026-12-05 | Bổ sung `tests/unit/display-sync.test.js` (4 tests) kiểm chứng đồng bộ hiển thị GV/lớp/phụ thu `%`/ghi chú học phí & xác minh toàn bộ `npm run verify` | Đạt (86/86 PASS) | Main Agent |
| 2026-12-05 | Bổ sung `tests/unit/school-catalog-sync.test.js` (3 tests) kiểm chứng chuẩn hóa danh mục đa chi nhánh, kiểm tra phạm vi ID & đồng bộ dropdown `StudentFormModal` | Đạt (89/89 PASS) | Main Agent |
| 2026-12-08 | Bổ sung `tests/unit/discount-and-shift-overlap.test.js` (3 tests) kiểm chứng chiết khấu `33.3%` & tách ca `17h-18h` vs `18h-19h30`, xác minh `npm run verify` | Đạt (92/92 PASS) | Main Agent |
| 2026-12-09 | Mở rộng `tests/unit/discount-and-shift-overlap.test.js` (+5 tests) kiểm chứng `scheduleDetailParser.ts`, sweep-line sĩ số đồng thời & không khóa lưu học phí/chiết khấu khi HS ở sẵn ca đầy, xác minh `npm run verify` | Đạt (97/97 PASS) | Main Agent |
| 2026-12-09 | Tạo subagent `tester` kiểm toán toàn bộ 4 phân hệ & chạy 4 vòng sửa lỗi + retest liên tục cho tới khi 4/4 phân hệ đạt `PASS_ZERO_BUGS`; bổ sung `tests/unit/qa-full-audit-regressions.test.js` (+9 tests) & xác minh `npm run verify` | Đạt (106/106 PASS) | Main Agent / `tester` |
| 2026-12-15 | Bổ sung `tests/unit/full-class-and-qa-round2.test.js` (+5 tests) kiểm chứng mở khóa sửa học phí/chiết khấu lớp đầy `7/7` & `8/7` (kể cả stale JSON / bảo lưu), tốc ký lịch `ST7`/`CT7`/`SCN`, gói `0đ`, SePay `T1.2027`, chặn SĐT trong Zalo Chat ID & parser lịch AI; xác minh `npm run verify` | Đạt (111/111 PASS) | Main Agent |
| 2026-12-20 | Bổ sung 4 bộ test real-DB E2E (`attendance-saving.test.js` +7, `e2e-admin-operations.test.js` +8, `e2e-finance-sepay-excel.test.js` +4, `e2e-portals-ai-zalo.test.js` +5) xác minh sửa triệt để lưu điểm danh và kiểm toán toàn bộ 4 phân hệ + tích hợp (`payments` `package_id` guard, `capacity_mode`, `students-id` Zalo Chat ID, `teachers-id` password reset, `schoolCatalogSync` slot cleanup, `aiToolsActions` `discount_reason`) | Đạt (135/135 PASS) | Main Agent |
| 2026-12-20 | Hoàn tất Gate-2 Challenger Repair Pass: tuần tự hóa sinh `student_code` theo `school_id` (`students-create.ts`), nâng cấp `lessons` `UNIQUE(student_id, date, start_time, kind)` kèm migration rebuild idempotent & đồng bộ `ON CONFLICT`, chuẩn hóa `cleanupMakeupLessonOnReset` (`attendance-helpers.ts`, `makeups.service.ts`, `aiStudentExtraTool.ts`), chặn `class_id`/`teacher_id` chéo cơ sở (`admin-attendance.service.ts`) & bổ sung `challenger-regressions.test.js` (+8 tests) | Đạt (143/143 PASS) | Main Agent |
| 2026-12-20 | Bổ sung `tests/unit/per-session-class-override.test.js` (+3 unit & real-SQLite E2E tests kiểm chứng sĩ số tách lớp, Sơ đồ 7 ngày, Điểm danh, Cổng GV, Occupancy, chặn ghi đè chéo chi nhánh, `healStaleStudentSchedules` và dọn sạch khi xóa lớp) và xác minh toàn bộ `npm run verify` | Đạt (146/146 PASS) | Main Agent |
| 2026-12-23 | Bổ sung `tests/unit/multi-domain-and-website.test.js` (+2 unit & real-SQLite E2E tests kiểm chứng chuẩn hóa domain/IP gốc, cô lập đăng nhập & API theo cây tổ chức trên 3 cổng Admin/GV/PH, chặn token chéo trường, Caddy `?ask=`, upload/phục vụ ảnh cục bộ chống Path Traversal, CMS Website dùng chung đa chi nhánh & đăng ký học thử) | Đạt (148/148 PASS) | Main Agent |
| 2026-12-23 | Mở rộng `tests/unit/multi-domain-and-website.test.js` (+1 test + kiểm chứng bảo mật P0 & trạng thái thương mại: chặn open-redirect `//evil.com`, chặn iframe spoof `maps.google.com.evil.com`, khóa `/api/site/public` & `/api/site/leads` khi tắt website, đồng bộ `website_enabled` toàn chi nhánh, `safeDecodeURIComponent`, bảo toàn partial-save giữa 2 tab CMS & `seed_commercial_template` idempotent) và qua vòng kiểm toán độc lập + `npm run verify` | Đạt (149/149 PASS) | Main Agent |
