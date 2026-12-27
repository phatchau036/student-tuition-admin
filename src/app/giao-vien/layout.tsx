import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Cổng Giáo viên — Điểm danh & Lịch dạy",
};

export default function GiaoVienLayout({ children }: { children: React.ReactNode }) {
  return children;
}
