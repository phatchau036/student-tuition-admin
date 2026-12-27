import type { Metadata } from "next";
import Dashboard from "@/features/dashboard/components/Dashboard";

export const metadata: Metadata = {
  title: "Quản trị cơ sở | Hệ thống quản lý đào tạo",
};

export default function AdminPage() {
  return <Dashboard />;
}
