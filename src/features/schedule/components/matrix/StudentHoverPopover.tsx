"use client";

import React from "react";
import { ArrowRight, BookOpen, Clock, Phone, User } from "lucide-react";
import { HoveredStudentInfo } from "./matrixTypes";

interface StudentHoverPopoverProps {
  hoveredStudent: HoveredStudentInfo | null;
  canViewTuition: boolean;
}

export const StudentHoverPopover: React.FC<StudentHoverPopoverProps> = ({
  hoveredStudent,
  canViewTuition,
}) => {
  if (!hoveredStudent) return null;

  const viewportW = typeof window !== "undefined" ? window.innerWidth : 1280;
  const viewportH = typeof window !== "undefined" ? window.innerHeight : 800;
  const popoverW = 264;
  const computedLeft =
    hoveredStudent.x + popoverW > viewportW - 8 && hoveredStudent.leftX !== undefined
      ? Math.max(8, hoveredStudent.leftX - popoverW - 10)
      : Math.min(viewportW - popoverW - 8, hoveredStudent.x);
  const computedTop = Math.min(viewportH - 185, Math.max(10, hoveredStudent.y - 10));
  const isReserved = hoveredStudent.student.status === "reserved";

  return (
    <div
      className="fixed z-50 bg-slate-900/95 dark:bg-slate-800/95 text-white p-3 rounded-2xl shadow-2xl border border-slate-700 backdrop-blur-md pointer-events-none w-64 animate-in fade-in zoom-in-95 duration-150"
      style={{
        top: computedTop,
        left: computedLeft,
      }}
    >
      <div className="flex items-center justify-between mb-1.5 gap-1.5">
        <span className="font-extrabold text-sm text-amber-300 truncate">
          {hoveredStudent.student.name}
        </span>
        {isReserved ? (
          <span className="text-[9px] font-black px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 shrink-0">
            Bảo Lưu
          </span>
        ) : canViewTuition ? (
          <span
            className={`text-[9px] font-black px-2 py-0.5 rounded-full shrink-0 ${
              hoveredStudent.student.payment_status === "paid"
                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                : "bg-rose-500/20 text-rose-300 border border-rose-500/40"
            }`}
          >
            {hoveredStudent.student.payment_status === "paid" ? "Đã Đóng Phí" : "Chưa Đóng Phí"}
          </span>
        ) : null}
      </div>

      <div className="space-y-1 text-xs text-slate-300">
        <div className="flex items-center gap-1.5">
          <Phone className="w-3.5 h-3.5 text-slate-400" />
          <span>{hoveredStudent.student.phone || "Chưa có SĐT"}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <BookOpen className="w-3.5 h-3.5 text-indigo-400" />
          <span>
            Môn: {hoveredStudent.subjectName} ({hoveredStudent.student.level_name || "Tiêu chuẩn"})
          </span>
        </div>
        {hoveredStudent.timeDetail && (
          <div className="flex items-center gap-1.5 text-amber-300 font-mono">
            <Clock className="w-3.5 h-3.5" />
            <span>Giờ học riêng: {hoveredStudent.timeDetail}</span>
          </div>
        )}
        {hoveredStudent.student.teacher_name && (
          <div className="flex items-center gap-1.5 text-slate-300">
            <User className="w-3.5 h-3.5 text-slate-400" />
            <span>GV: {hoveredStudent.student.teacher_name}</span>
          </div>
        )}
      </div>

      <div className="mt-2 pt-2 border-t border-slate-700/80 text-[10px] text-slate-400 italic flex items-center justify-between">
        <span>Bấm vào để xem &amp; sửa hồ sơ</span>
        <ArrowRight className="w-3 h-3 text-indigo-400" />
      </div>
    </div>
  );
};
