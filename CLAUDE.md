# CLAUDE.md — Hướng dẫn Nhập môn Nhanh cho AI Assistants

> **Bản đồ điều phối đầy đủ:** [AGENTS.md](./AGENTS.md)  
> **Engineering Handbook (13 canonical files):** [docs/INDEX.md](./docs/INDEX.md) · [docs/ONBOARDING.md](./docs/ONBOARDING.md)

---

## Quy tắc Bất biến

1. **Đọc tài liệu trước khi sửa:** Tra cứu [docs/INDEX.md](./docs/INDEX.md) hoặc bảng điều phối tại [AGENTS.md](./AGENTS.md) trước khi chạm vào code.
2. **Không commit Database & Secrets:** Tuyệt đối không đưa `data/*.db` (chỉ giữ `data/.gitkeep`) hay `.env` lên Git.
3. **Database Migration bằng Code:** Mọi bảng/cột SQLite mới khai báo idempotent trong `src/server/db/` (`initDb()` + `safeMigration()`) với đầy đủ `school_id`.
4. **Thin API Wrappers:** Mọi `src/app/api/**/route.ts` phải `<= 60` dòng và ủy quyền toàn bộ nghiệp vụ/SQL cho `src/server/services/*.service.ts`.
5. **Strict Backoffice & Server Safety:** Không để lộ đường dẫn/quy trình `/he-thong` ra portal public hoặc changelog cơ sở; không tự chạy `npm start`/`npm run dev` nền và không deploy server khi chưa được yêu cầu.
6. **Zero-Residue & Ghi Log:** Cấm `console.*` (trừ `src/lib/logger.ts`), `alert()`, `confirm()`, `prompt()`, `debugger`, class `slate-850`/`amber-850`. Cập nhật bảng log cuối file `docs/` liên quan sau khi xong.

---

## Lệnh Kiểm tra Bắt buộc (Windows dùng `npm.cmd`)

```bash
npm run format            # Chuẩn hóa định dạng Prettier
npm run check             # format:check + typecheck + lint + check:guardrails + test
npm run verify            # Chạy toàn bộ check + next build (bắt buộc PASS trước khi hoàn thành)
```
