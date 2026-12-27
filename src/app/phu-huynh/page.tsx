import type { Metadata } from "next";
import ParentPortal from "@/features/parent/components/ParentPortal";

export const metadata: Metadata = {
  title: "Cổng Phụ huynh — Tra cứu lịch học & học phí",
};

export default function PhuHuynhPage() {
  return <ParentPortal />;
}
