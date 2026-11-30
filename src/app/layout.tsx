import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ToastProvider } from "@/components/ui/Toast";
import { LanguageProvider } from "@/lib/i18n";
import { ThemeProvider } from "@/lib/ThemeContext";
import { MaintenanceGuard } from "@/components/ui/MaintenanceGuard";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "Quản Lý Trung Tâm Đào Tạo",
  description: "Hệ thống quản lý học sinh, giáo viên, lịch học và học phí chuyên nghiệp",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" suppressHydrationWarning className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-sans">
        <ThemeProvider>
          <MaintenanceGuard>
            <LanguageProvider>
              <ToastProvider>{children}</ToastProvider>
            </LanguageProvider>
          </MaintenanceGuard>
        </ThemeProvider>
      </body>
    </html>
  );
}
