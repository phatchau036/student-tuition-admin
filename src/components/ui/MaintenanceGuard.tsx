"use client";

import React, { useEffect, useState } from "react";
import MaintenancePage from "@/app/maintenance/page";

export function MaintenanceGuard({ children }: { children: React.ReactNode }) {
  const [isMaintenance, setIsMaintenance] = useState(false);

  useEffect(() => {
    const isExemptPath = () => {
      if (typeof window === "undefined") return false;
      const path = window.location.pathname;
      return (
        path.startsWith("/he-thong") ||
        path.startsWith("/api/system") ||
        path.startsWith("/maintenance")
      );
    };

    if (isExemptPath()) {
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
  }, []);

  if (isMaintenance) {
    return <MaintenancePage />;
  }

  return <>{children}</>;
}
