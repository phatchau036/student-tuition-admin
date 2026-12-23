"use client";

import React, { Suspense, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import MaintenancePage from "@/app/maintenance/page";

function MaintenanceWatcher({
  onStatusChange,
}: {
  onStatusChange: (maintenance: boolean) => void;
}) {
  const pathname = usePathname();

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
      onStatusChange(false);
      return;
    }

    const checkMaintenance = async () => {
      if (isExemptPath()) {
        onStatusChange(false);
        return;
      }
      if (typeof document !== "undefined" && document.hidden) {
        return;
      }
      try {
        const res = await fetch("/api/system/upgrade/status");
        const json = await res.json();
        if (json.maintenance === true && !isExemptPath()) {
          onStatusChange(true);
        } else {
          onStatusChange(false);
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
  }, [pathname, onStatusChange]);

  return null;
}

export function MaintenanceGuard({ children }: { children: React.ReactNode }) {
  const [isMaintenance, setIsMaintenance] = useState(false);

  return (
    <>
      <Suspense fallback={null}>
        <MaintenanceWatcher onStatusChange={setIsMaintenance} />
      </Suspense>
      {isMaintenance ? <MaintenancePage /> : children}
    </>
  );
}
