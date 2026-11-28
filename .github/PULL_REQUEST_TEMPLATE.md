## Tóm tắt thay đổi
- Mô tả ngắn gọn vấn đề cần giải quyết và giải pháp đã triển khai.
- Liệt kê các API / component / bảng DB chịu ảnh hưởng.

## Phân loại thay đổi
- [ ] Tính năng mới (`feat`)
- [ ] Sửa lỗi (`fix`)
- [ ] Tái cấu trúc (`refactor`)
- [ ] Bảo mật / Phân quyền (`security`)
- [ ] Tài liệu / Harness (`docs` / `chore`)

## Checklist bắt buộc
- [ ] Đọc các tài liệu liên quan trong `docs/INDEX.md` trước khi triển khai.
- [ ] Đảm bảo cô lập đa cơ sở (`school_id` / `resolveSchoolScopeForAdmin` / `hasPerm`), không lộ dữ liệu giữa các trường.
- [ ] Không để lộ đường dẫn hoặc quy trình backoffice nội bộ ra giao diện public (`/admin`, `/giao-vien`, `/phu-huynh`).
- [ ] Mọi thay đổi bảng/cột SQLite mới đã được viết idempotent trong `src/server/db/` (`initDb()` / `safeMigration()`).
- [ ] Không có tệp `data/*.db`, `.env`, `scripts/dev/*` hay `console.*`/`alert`/`confirm`/`debugger` trong PR.
- [ ] Đã chạy `npm run verify` (`format:check`, `typecheck`, `lint`, `check:guardrails`, `test`, `build`) PASS 100%.
- [ ] Đã cập nhật nhật ký ở cuối các tài liệu `docs/` bị ảnh hưởng (và `docs/CHANGELOG.md` nếu có thay đổi user-facing).
