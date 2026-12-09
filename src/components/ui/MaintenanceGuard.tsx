"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import MaintenancePage from "@/app/maintenance/page";

export function MaintenanceGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [isMaintenance, setIsMaintenance] = useState(false);

  useEffect(() => {
    const isExemptPath = () => {
      const path = pathname || (typeof window !== "undefined" ? window.location.pathname : "");
      return (
        path.startsWith("/he-thong") ||
        path.startsWith("/api/system") ||
        path.startsWith("/maintenance")
      );
    };

    if (isExemptPath()) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Tắt màn bảo trì ngay khi chuyển sang tuyến quản trị nội bộ.
      setIsMaintenance(false);
      return;
    }

    const checkMaintenance = async () => {
      if (isExemptPath()) {
        setIsMaintenance(false);
        return;
      }
      if (typeof document !== "undefined" && document.hidden) {
        return;
      }
      try {
        const res = await fetch("/api/system/upgrade/status");
        const json = await res.json();
        if (json.maintenance === true && !isExemptPath()) {
          setIsMaintenance(true);
        } else {
          setIsMaintenance(false);
        }
      } catch {
        // Có thể server đang restart, tiếp tục theo dõi
      }
    };

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        checkMaintenance();
      }
    };

    checkMaintenance();
    const interval = setInterval(checkMaintenance, 3000);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [pathname]);

  if (isMaintenance) {
    return <MaintenancePage />;
  }

  return <>{children}</>;
}
