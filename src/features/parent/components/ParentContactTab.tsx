"use client";

import React from "react";
import { StudentData } from "./parentTypes";
import { MessageCircle, Phone, User, MessageSquareHeart } from "lucide-react";

interface ParentContactTabProps {
  activeStudent: StudentData;
  onOpenZaloConnect: () => void;
  onOpenFeedbackModal: () => void;
}

export const ParentContactTab: React.FC<ParentContactTabProps> = ({
  activeStudent,
  onOpenZaloConnect,
  onOpenFeedbackModal,
}) => {
  const cleanSchoolPhone = (activeStudent.school_phone || "").trim();

  return (
    <div className="space-y-3.5 animate-in fade-in duration-150">
      {/* Zalo Notification Connection Card */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 flex items-center justify-center">
              <MessageCircle className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                Thông Báo Tự Động Qua Zalo
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Nhận lịch học, báo nghỉ và nhắc học phí trực tiếp
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenZaloConnect}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1 ${
              activeStudent.zalo_chat_id
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300"
                : "bg-amber-500 hover:bg-amber-600 text-white shadow-xs"
            }`}
          >
            <span>{activeStudent.zalo_chat_id ? "Đã kết nối (Sửa)" : "Kết nối ngay"}</span>
          </button>
        </div>
      </div>

      {/* Direct Hotlines Card */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-2.5">
        <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
          <Phone className="w-4 h-4 text-emerald-600" />
          <span>Đường Dây Nóng Hỗ Trợ</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          {cleanSchoolPhone ? (
            <a
              href={`tel:${cleanSchoolPhone}`}
              className="flex items-center justify-between p-3 rounded-xl bg-emerald-50/70 hover:bg-emerald-100 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200 border border-emerald-200/70 dark:border-emerald-800/60 font-bold transition"
            >
              <span className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-emerald-600" />
                <span>Hotline Trung Tâm:</span>
              </span>
              <span className="font-mono">{cleanSchoolPhone}</span>
            </a>
          ) : (
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 text-slate-600 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700 font-semibold">
              <span className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-slate-400" />
                <span>Hotline Trung Tâm:</span>
              </span>
              <span className="text-[11px] italic text-slate-400">Chưa cập nhật</span>
            </div>
          )}

          {activeStudent.teacher_phone && (
            <a
              href={`tel:${activeStudent.teacher_phone}`}
              className="flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 font-bold transition"
            >
              <span className="flex items-center gap-2">
                <User className="w-4 h-4 text-slate-500" />
                <span>Giáo Viên ({activeStudent.teacher_name}):</span>
              </span>
              <span className="font-mono">{activeStudent.teacher_phone}</span>
            </a>
          )}
        </div>
      </div>

      {/* Feedback CTA */}
      <div className="p-4 rounded-2xl bg-rose-50/60 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-800/60 flex items-center justify-between gap-3">
        <div>
          <h3 className="text-xs font-bold text-rose-900 dark:text-rose-300 uppercase tracking-wider flex items-center gap-1.5">
            <MessageSquareHeart className="w-4 h-4 text-rose-600" />
            <span>Đóng Góp Ý Kiến</span>
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Đánh giá chất lượng giảng dạy, cơ sở vật chất hoặc lịch học
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenFeedbackModal}
          className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 active:scale-95 text-white font-bold text-xs shadow-xs transition shrink-0"
        >
          Gửi ý kiến
        </button>
      </div>
    </div>
  );
};
