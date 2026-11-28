# TESTING_AND_HARNESS.md — Hệ thống Kiểm thử & Automated Quality Harness

> **Dành cho:** `test-writer`, `qa-walkthrough`, `code-reviewer`, toàn bộ lập trình viên.  
> Tài liệu mô tả toàn bộ hàng rào kiểm soát tự động (Quality Harness) giúp phát hiện lỗi sớm trước khi vào production.

---

## 1. Bản đồ Automated Harness (5 Lớp Chắn)

| Lớp | Công cụ / Vị trí | Lệnh thực thi | Những gì được chặn tự động |
|---|---|---|---|
| **1. Pre-commit** | `.husky/pre-commit` + `.lintstagedrc.json` | Chạy tự động khi `git commit` | ESLint `--fix` & Prettier trên file staged |
| **2. Format & Types** | Prettier + TypeScript (`strict: true`) | `npm run format:check` · `npm run typecheck` | Sai định dạng code, lỗi kiểu dữ liệu TS |
| **3. Static Lint** | [eslint.config.mjs](../eslint.config.mjs) | `npm run lint` | `no-console`, `no-debugger`, `no-alert`, unused imports/vars, React 19 hooks rules |
| **4. Invariant Guardrails** | [scripts/check-guardrails.js](../scripts/check-guardrails.js) | `npm run check:guardrails` | 7 invariants (Zero-Residue, Thin API Wrapper `<= 60` dòng, Backoffice Isolation, Doc Links, `.env.example`/`.gitignore`, Test Placement, File Size) |
| **5. Unit Tests & Build** | Node Test Runner (`node --test`) + Turbopack | `npm test` · `npm run build` | Toàn bộ logic cốt lõi (`23/23` test) & build 47 routes Next.js |

> **Hai lệnh tổng hợp tiện lợi:**
> - `npm run check`: chạy `format:check` + `typecheck` + `lint` + `check:guardrails` + `test`.
> - `npm run verify`: chạy toàn bộ `npm run check` + `npm run build`.

GitHub Actions CI ([.github/workflows/ci.yml](../.github/workflows/ci.yml)) tự động chạy đủ các bước trên ở **Node 24** cho mọi push/PR vào `main`.

---

## 2. Unit Tests (`tests/unit/`)

- Dự án dùng **Node.js built-in test runner (`node:test`)**, không phụ thuộc Jest/Vitest. Yêu cầu **Node `>= 22.18.0`** để sử dụng native `.ts` type-stripping trực tiếp.
- Với các module trong `src/lib/` có dùng alias `@/`, test đăng ký `module.registerHooks(...)` ánh xạ `@/` → `src/*.ts` (xem mẫu trong [tests/unit/security.test.js](../tests/unit/security.test.js)).

### Bộ Unit Test hiện có (23 test cases)
1. **[hour-wallet.test.js](../tests/unit/hour-wallet.test.js) (10 tests):** Kiểm thử `calcCycleGrant` — tháng 30/31/28 ngày, thứ 2-4-6 / 3-5-7 / 2-4, nhập học giữa tháng, trừ ngày nghỉ lễ và nhân thời lượng buổi.
2. **[security.test.js](../tests/unit/security.test.js) (13 tests):**
   - `passwordHash.ts`: `hashPassword` (`scrypt$` + salt ngẫu nhiên) và `verifyPassword` (hash mới + fallback legacy constant-time).
   - `sessionToken.ts`: Ký & phát hiện giả mạo token cho School Admin, Teacher, Parent (TTL 7 ngày), Super Admin, kiểm tra `SESSION_STRICT=on`.
   - `localhostGuard.ts`: Chuẩn hóa IPv4-mapped IPv6 (`::ffff:127.0.0.1`), chống giả mạo `Host: localhost` khi có `X-Forwarded-For`, kiểm tra `HETHONG_ALLOWED_IPS` & `HETHONG_GUARD=off`.
   - `tuition/dates.ts`: `countCoveredMonths()` và `proRatePaymentAmount()` qua biên năm & giá trị âm/0.

---

## 3. 5 Kịch bản QA Kiểm toán Chức năng (Critical QA Suites)

1. **Học phí, Gói Chu kỳ & Ví Giờ Học:** Kiểm tra công thức chuẩn + phụ thu level + chiết khấu + ghi đè tháng; đối soát chu kỳ gói; cấp giờ & trừ phút điểm danh.
2. **Sĩ số & Học Bù thời gian thực:** `isTimeOverlap`; cảnh báo lớp đông $\ge 80\%$; khóa cứng đăng ký khi đạt $100\%$.
3. **Cô lập Đa cơ sở & RBAC:** Nhân viên thiếu `tuition.view` / `revenue.reports` không thấy số liệu tài chính trên API lẫn AI Chat; tài khoản cơ sở B bị chặn đăng nhập trên domain cơ sở A và không đổi được sang `school_id` ngoài tổ chức.
4. **Localhost Guard & IP Whitelist:** Mạng ngoài vào `/he-thong` hoặc `/api/system/*` nhận `404`; cơ sở bật `ip_restriction_enabled` chặn IP lạ bằng `403`.
5. **SePay, Zalo Bot & Smart Excel:** SePay chỉ nhận giao dịch hợp lệ API Key; Zalo `getUpdates` an toàn với timeout 408; Excel parser chuẩn hóa khung giờ 24h & nhập không trùng.

---

## 4. Nhật ký Kiểm thử

| Ngày | Nội dung | Kết quả | Người thực hiện |
|---|---|---|---|
| 2026-11-28 | Bổ sung `tests/unit/security.test.js` (13 tests) nâng tổng lên 23/23 PASS | Đạt (23/23 PASS) | `test-writer` / Main Agent |
| 2026-11-28 | Thiết lập Automated Guardrails Harness (`check-guardrails.js`, `no-alert`, `npm run verify`, CI Node 24) | Đạt (100% PASS) | `qa-walkthrough` / Main Agent |
