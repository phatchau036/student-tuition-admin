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
