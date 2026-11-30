<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# HƯỚNG DẪN ĐIỀU PHỐI AI AGENT & TRUNG TÂM TRA CỨU DOCS (MASTER DISPATCHER)

> **Vị trí tệp:** `AGENTS.md` (Thư mục gốc)  
> **Vai trò:** Bản đồ điều phối cao nhất cho Main AI Agent và 13 Subagents chuyên trách.  
> **QUY TẮC BẤT BIẾN:** Trước khi làm bất kỳ tác vụ nào, AI Agent **BẮT BUỘC ĐỌC ĐÚNG TÀI LIỆU TRONG `docs/`**, tuân thủ Automated Harness và **GHI LOG TRẠNG THÁI VÀO CUỐI FILE DOC TƯƠNG ỨNG**.

---

## 1. TRUNG TÂM ĐIỀU PHỐI TÀI LIỆU (DOCS DISPATCH HUB — 13 CANONICAL DOCS)

Toàn bộ tài liệu kỹ thuật được chuẩn hóa gọn thành **13 tệp chính quy** trong `docs/`. Tra cứu nhanh bảng dưới đây:

| Loại công việc / Vấn đề cần xử lý | Subagent phụ trách | File tài liệu bắt buộc đọc trong `docs/` | Ghi log trạng thái vào file |
|---|---|---|---|
| **Định hướng chung & Dev mới** | Main Agent | [docs/INDEX.md](./docs/INDEX.md), [docs/ONBOARDING.md](./docs/ONBOARDING.md) | [docs/INDEX.md](./docs/INDEX.md) |
| **Phân tích phạm vi, quyết định kiến trúc** | `scope-planner` | [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md), [docs/DECISIONS.md](./docs/DECISIONS.md) | [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) |
| **Tìm vị trí code, phân tích luồng** | `codebase-explorer` | [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md), [docs/API_REFERENCE.md](./docs/API_REFERENCE.md) | [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) |
| **Điều tra bug nghiệp vụ, lỗi vận hành** | `bug-investigator` | [docs/DOMAIN_PLAYBOOK.md](./docs/DOMAIN_PLAYBOOK.md), [docs/OPERATIONS.md](./docs/OPERATIONS.md) | [docs/DOMAIN_PLAYBOOK.md](./docs/DOMAIN_PLAYBOOK.md) |
| **Tối ưu tốc độ, truy vấn, bundle** | `perf-optimizer` | [docs/OPERATIONS.md](./docs/OPERATIONS.md), [docs/DATABASE.md](./docs/DATABASE.md) | [docs/OPERATIONS.md](./docs/OPERATIONS.md) |
| **Giao diện di động (`/giao-vien`, `/phu-huynh`)** | `mobile-specialist` | [docs/FRONTEND_GUIDE.md](./docs/FRONTEND_GUIDE.md) | [docs/FRONTEND_GUIDE.md](./docs/FRONTEND_GUIDE.md) |
| **Dựng Component, Modal, Layout, SVG** | `ui-builder`, `svg-designer` | [docs/FRONTEND_GUIDE.md](./docs/FRONTEND_GUIDE.md), [docs/CODE_STANDARDS.md](./docs/CODE_STANDARDS.md) | [docs/FRONTEND_GUIDE.md](./docs/FRONTEND_GUIDE.md) |
| **Sửa Database, viết/sửa API** | `api-db-designer` | [docs/DATABASE.md](./docs/DATABASE.md), [docs/API_REFERENCE.md](./docs/API_REFERENCE.md) | [docs/DATABASE.md](./docs/DATABASE.md) |
| **Học phí, Ví giờ, SePay, Zalo, AI, Excel** | `test-writer` / `bug-investigator` | [docs/DOMAIN_PLAYBOOK.md](./docs/DOMAIN_PLAYBOOK.md), [docs/TESTING_AND_HARNESS.md](./docs/TESTING_AND_HARNESS.md) | [docs/DOMAIN_PLAYBOOK.md](./docs/DOMAIN_PLAYBOOK.md) |
| **Bảo mật, phân quyền RBAC, IP, Token** | `security-auditor` | [docs/AUTH_SECURITY.md](./docs/AUTH_SECURITY.md), [docs/OPERATIONS.md](./docs/OPERATIONS.md) | [docs/AUTH_SECURITY.md](./docs/AUTH_SECURITY.md) |
| **Review code, chuẩn code & quy tắc Git** | `code-reviewer` | [docs/CODE_STANDARDS.md](./docs/CODE_STANDARDS.md), [docs/DECISIONS.md](./docs/DECISIONS.md) | [docs/CODE_STANDARDS.md](./docs/CODE_STANDARDS.md) |
| **Kiểm thử lint/guardrails/build trước khi xong** | `qa-walkthrough` | [docs/TESTING_AND_HARNESS.md](./docs/TESTING_AND_HARNESS.md), [docs/OPERATIONS.md](./docs/OPERATIONS.md) | [docs/TESTING_AND_HARNESS.md](./docs/TESTING_AND_HARNESS.md) |
| **Đối chiếu yêu cầu & phát hành** | `completeness-auditor` | [docs/CHANGELOG.md](./docs/CHANGELOG.md), [AGENTS.md](./AGENTS.md) | [docs/CHANGELOG.md](./docs/CHANGELOG.md) |

---

## 2. QUY TRÌNH 3 BƯỚC BẮT BUỘC

1. **BƯỚC 1 — ĐỌC TÀI LIỆU:** Tra cứu bảng trên để đọc đúng file `docs/` liên quan và nắm vững ADR trong [docs/DECISIONS.md](./docs/DECISIONS.md).
2. **BƯỚC 2 — THỰC THI CHUẨN XÁC:** Tuân thủ quy chuẩn kiến trúc (Thin API Wrapper `<= 60` dòng tại `src/app/api/`, SQL/logic tại `src/server/services/`, file mới `<= 650` dòng theo File-Size Ratchet, giữ sạch ranh giới Client/Server trong `src/lib/`, migration tại `src/server/db/`, Zero-Residue, không commit `data/*.db` hay `.env`).
3. **BƯỚC 3 — VERIFY & GHI LOG:** Chạy `npm run verify` (`format:check` + `typecheck` + `lint` + `check:guardrails` + `test` + `build`) và ghi 1 dòng trạng thái vào bảng nhật ký cuối tài liệu vừa tác động + [docs/INDEX.md](./docs/INDEX.md).

---

## 3. THÔNG TIN DỰ ÁN & LỆNH THỰC THI NHANH

- **Tech Stack:** Next.js 16.4.6 (App Router), React 19.3.0, TypeScript 5 (`strict`), Tailwind CSS v4, SQLite nhúng (`@libsql/client` tại `data/admin.db`), Node.js `>= 22.18.0`.
- **Lệnh chuẩn (Windows dùng `npm.cmd`):**
  - `npm run dev`: Chạy môi trường phát triển.
  - `npm run format`: Format mã nguồn với Prettier.
  - `npm run check`: Chạy `format:check`, `typecheck`, `lint`, `check:guardrails`, `test`.
  - `npm run verify`: Chạy toàn bộ `check` + `build`.
  - `npm run check:guardrails`: Quét nhanh **13 invariants** trong [scripts/check-guardrails.js](./scripts/check-guardrails.js) (File-Size Ratchet, ranh giới Client/Server, Thin API + `API_REFERENCE` parity, AI RBAC parity, Zalo URL SSOT, Git leak guard...).
  - `node scripts/run-upgrade.js`: Tự nâng cấp nóng từ Git kèm cờ `.maintenance`.

---

## 4. 6 NGUYÊN TẮC BẤT BIẾN CỦA DỰ ÁN

1. **BẢO TOÀN DỮ LIỆU & QUY CHUẨN GIT ([docs/CODE_STANDARDS.md](./docs/CODE_STANDARDS.md)):**
   - **TUYỆT ĐỐI KHÔNG BAO GIỜ commit `data/admin.db` hay bất kỳ tệp `.db` nào lên Git** (chỉ giữ `data/.gitkeep`) và **không commit `.env`**.
2. **DATABASE MIGRATION BẰNG CODE TRONG `src/server/db/` ([docs/DATABASE.md](./docs/DATABASE.md)):**
   - Bảng mới: `CREATE TABLE IF NOT EXISTS` trong `schema-domain.ts` (luôn có `school_id`).
   - Cột mới: dùng `await safeMigration(db, "ALTER TABLE ... ADD COLUMN ...");` trong chuỗi `initDb()` ([src/server/db/index.ts](./src/server/db/index.ts), barrel tương thích `src/lib/db.ts`).
3. **PHÂN QUYỀN 4 PHÂN HỆ ĐỘC LẬP & BẢO MẬT NỘI BỘ ([docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)):**
   - `/he-thong` (Super Admin): Bảo vệ bởi Localhost Guard ([src/proxy.ts](./src/proxy.ts) + [src/lib/localhostGuard.ts](./src/lib/localhostGuard.ts)), ngoài mạng trả HTTP `404`.
   - **QUY TẮC BẢO MẬT NỘI BỘ TPTEAM (STRICT BACKOFFICE RULE):** Toàn bộ thông tin, tính năng, quy trình 3 giai đoạn (`Chưa làm` / `Đang làm` / `Đã làm`), phân công task TpTeam và đường dẫn `/he-thong` là **nghiệp vụ nội bộ**. Tuyệt đối **KHÔNG ĐƯỢC HIỂN THỊ, KHÔNG VIẾT VÀO CHANGELOG DÀNH CHO ADMIN CƠ SỞ**, và không để lộ ra các giao diện public (`/admin`, `/giao-vien`, `/phu-huynh`, `AppInfoModal.tsx`) — được kiểm soát tự động bởi `check-guardrails.js`.
   - `/admin` (Quản trị cơ sở): Kiểm tra IP Whitelist + RBAC + cô lập tổ chức `parent_school_id`.
   - `/giao-vien` (Cổng Giáo viên): Mobile-first, đăng nhập SĐT + mật khẩu bắt buộc, nhận `teacher_token`.
   - `/` hoặc `/phu-huynh` (Cổng Phụ huynh): Tra cứu SĐT + `parent_token` TTL 7 ngày, báo nghỉ, tự chọn ca học bù trống chỗ.
4. **QUY TẮC DEPLOY SERVER (STRICT DEPLOYMENT RULE):**
   - **CHỈ KHI NGƯỜI DÙNG YÊU CẦU ĐÍCH DANH MỚI ĐƯỢC PHÉP DEPLOY LÊN SERVER/VPS.** Mặc định chỉ kiểm tra build cục bộ (`npm run verify`) và dừng lại báo cáo.
5. **QUY TẮC QUẢN LÝ TIẾN TRÌNH LOCAL (LOCAL SERVER PROCESS RULE):**
   - **TUYỆT ĐỐI KHÔNG TỰ Ý CHẠY `npm start` HOẶC `npm run dev` TRONG NỀN.** Agent chỉ chạy `npm run verify` (`next build`) để kiểm tra biên dịch, không spawn tiến trình server.
6. **QUY TẮC KHÔNG ĐỂ LẠI RÁC (ZERO-RESIDUE RULE) — BẮT BUỘC:**
   - **Cấm `console.*` trong `src/`** (ngoại lệ duy nhất: `src/lib/logger.ts`).
   - **Cấm `alert()`, `confirm()`, `prompt()`, `debugger`**, code comment-out, class Tailwind `slate-850`/`amber-850`, hardcode SĐT mẫu `0909123456` ngoài seed.
   - **Cấm đặt file test trong `src/`** — test nằm tại `tests/unit/` và chạy qua `npm test`.
   - **Script debug tạm** đặt tại `scripts/dev/` và **phải xóa sạch** trong cùng phiên/commit. Chi tiết đầy đủ tại [docs/CODE_STANDARDS.md](./docs/CODE_STANDARDS.md).

---

## 5. PHÂN NHÓM 13 SUBAGENT & LUỒNG ĐIỀU PHỐI

| STT | Tên Subagent | Phân nhóm | Quyền hạn | Vai trò chính |
|---|---|---|---|---|
| 1 | `codebase-explorer` | Khám phá | Chỉ đọc | Tìm vị trí code, phân tích kiến trúc, truy vết hàm gọi |
| 2 | `scope-planner` | Lập kế hoạch | Chỉ đọc | Đánh giá tác động khi thay đổi lớn qua các portal/API |
| 3 | `bug-investigator` | Điều tra | Chỉ đọc | Truy nguyên nhân gốc rễ (root cause) bug logic/dữ liệu |
| 4 | `perf-optimizer` | Điều tra | Chỉ đọc | Phân tích query chậm, re-render thừa, bundle size |
| 5 | `mobile-specialist` | Điều tra | Chỉ đọc | Kiểm tra layout mobile, Safe Area, bàn phím ảo `/giao-vien`, `/phu-huynh` |
| 6 | `ui-builder` | Xây dựng | Ghi code | Dựng/tách component theo Tailwind v4, `key`-remount, Dark/Light mode |
| 7 | `api-db-designer` | Xây dựng | Ghi code | Thiết kế schema `src/server/db/`, service `src/server/services/`, wrapper `<= 60` dòng |
| 8 | `svg-designer` | Xây dựng | Ghi code | Thiết kế SVG inline, icon, huy hiệu môn học |
| 9 | `test-writer` | Xây dựng | Ghi code | Viết unit/integration test tại `tests/unit/` bằng `node:test` |
| 10 | `code-reviewer` | Kiểm tra | Chỉ đọc | Rà soát logic, Zero-Residue, Type safety, Git hygiene |
| 11 | `security-auditor` | Kiểm tra | Chỉ đọc | Kiểm tra RBAC, tenant isolation, token HMAC, SQLi/XSS, Localhost Guard |
| 12 | `qa-walkthrough` | Kiểm tra | Chỉ đọc | Chạy `npm run verify` và nghiệm thu luồng E2E |
| 13 | `completeness-auditor` | Kiểm tra | Chỉ đọc | Đối chiếu yêu cầu gốc với thay đổi thực tế, không bỏ sót việc |

### 5 Luồng Pipeline Chính
1. **Tính năng mới:** `scope-planner` ➔ `api-db-designer` ➔ `ui-builder` ➔ `test-writer` ➔ `code-reviewer` ➔ `completeness-auditor` ➔ `qa-walkthrough`.
2. **Sửa lỗi (Bug Fix):** `bug-investigator` (kết hợp `mobile-specialist` nếu ở mobile) ➔ Main Agent sửa ➔ `code-reviewer` ➔ `qa-walkthrough`.
3. **Tối ưu hiệu năng:** `perf-optimizer` ➔ Main Agent tối ưu ➔ `qa-walkthrough`.
4. **Kiểm toán An toàn:** `security-auditor` ➔ `npm run verify`.
5. **Việc nhỏ (`< 10` dòng, sửa typo/màu):** Main Agent làm trực tiếp, không cần gọi subagent.

---

## 6. ĐỊNH NGHĨA HOÀN THÀNH (DEFINITION OF DONE — DoD)

Một tác vụ chỉ coi là xong khi đạt đủ checklist sau:
- [ ] Đã qua đối chiếu yêu cầu của `completeness-auditor` (hoặc tự rà soát đầy đủ khi làm trực tiếp).
- [ ] Đã chạy `npm run format` và `npm run verify` PASS 100% (`format:check`, `typecheck`, `lint` 0 errors/0 warnings, `check:guardrails`, `npm test`, `npm run build`).
- [ ] Mọi thay đổi DB có migration idempotent trong `src/server/db/` và không dính `data/*.db`, `.env`, `scripts/dev/*`.
- [ ] Hiển thị chuẩn Dark/Light mode và Responsive trên di động; không để lộ nội bộ backoffice ra portal public.
- [ ] Đã cập nhật 1 dòng log trạng thái mới vào cuối file `docs/` tương ứng và [docs/INDEX.md](./docs/INDEX.md).
