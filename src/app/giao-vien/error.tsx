"use client";

import React, { useEffect } from "react";
import { AlertTriangle } from "lucide-react";
import { createLogger } from "@/lib/logger";

const log = createLogger("page/giao-vien/error");

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    log.error("Giao Vien Error:", { error: error });
  }, [error]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center bg-slate-50 dark:bg-slate-950 font-sans">
      <div className="max-w-md w-full bg-white dark:bg-slate-900 p-6 rounded-2xl border border-rose-200 dark:border-rose-900/70 shadow-xl space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 mx-auto flex items-center justify-center">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Đã xảy ra sự cố khi tải Cổng Giáo Viên
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Phiên làm việc hiện tại gặp gián đoạn tạm thời. Thầy/cô có thể thử tải lại trang hoặc
            đăng xuất phiên cũ để đăng nhập lại.
          </p>
          {error?.digest && (
            <p className="text-[11px] font-mono text-slate-400 dark:text-slate-500">
              Mã tham chiếu: {error.digest}
            </p>
          )}
        </div>
        <div className="flex gap-2 pt-2">
          <button
            type="button"
            onClick={() => {
              if (typeof window !== "undefined") {
                localStorage.removeItem("teacher_token");
                localStorage.removeItem("teacher_phone");
                localStorage.removeItem("active_teacher_id");
              }
              window.location.reload();
            }}
            className="flex-1 min-h-[44px] py-2.5 px-3 text-xs font-semibold rounded-xl bg-rose-600 hover:bg-rose-700 text-white transition cursor-pointer"
          >
            Đăng xuất phiên cũ &amp; Tải lại
          </button>
          <button
            type="button"
            onClick={() => reset()}
            className="flex-1 min-h-[44px] py-2.5 px-3 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition cursor-pointer"
          >
            Thử lại
          </button>
        </div>
      </div>
    </div>
  );
}
