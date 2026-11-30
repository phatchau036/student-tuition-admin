"use client";

import React from "react";
import { StudentData } from "./parentTypes";
import { MessageCircle, Phone, User, MessageSquareHeart, MapPin } from "lucide-react";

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
  const cleanSchoolAddress = (activeStudent.school_address || "").trim();

  return (
    <div className="space-y-3.5 ui-fade-in">
      {/* Zalo Notification Connection Card */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <MessageCircle className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                Thông Báo Tự Động Qua Zalo
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Nhận lịch học, báo nghỉ và nhắc học phí trực tiếp trên Zalo
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenZaloConnect}
            className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 shrink-0 cursor-pointer ${
              activeStudent.zalo_chat_id
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/70 dark:hover:bg-emerald-900/60"
                : "bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs"
            }`}
          >
            <span>{activeStudent.zalo_chat_id ? "Đã kết nối (Sửa)" : "Kết nối ngay"}</span>
          </button>
        </div>
      </div>

      {/* Direct Hotlines Card */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-2.5">
        <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
          <Phone className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          <span>Đường Dây Nóng Hỗ Trợ</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          {cleanSchoolPhone ? (
            <a
              href={`tel:${cleanSchoolPhone}`}
              className="min-h-[44px] flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-emerald-50/70 hover:bg-emerald-100 text-emerald-900 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/50 dark:text-emerald-200 border border-emerald-200/70 dark:border-emerald-800/60 font-semibold transition"
            >
              <span className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Hotline Trung Tâm</span>
              </span>
              <span className="font-mono">{cleanSchoolPhone}</span>
            </a>
          ) : (
            <div className="min-h-[44px] flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-50 text-slate-600 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700 font-semibold">
              <span className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-slate-400" />
                <span>Hotline Trung Tâm</span>
              </span>
              <span className="text-[11px] font-normal text-slate-400">Chưa cập nhật</span>
            </div>
          )}

          {activeStudent.teacher_phone && (
            <a
              href={`tel:${activeStudent.teacher_phone}`}
              className="min-h-[44px] flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 font-semibold transition gap-2"
            >
              <span className="flex items-center gap-2 truncate">
                <User className="w-4 h-4 text-slate-500 shrink-0" />
                <span className="truncate">GV: {activeStudent.teacher_name}</span>
              </span>
              <span className="font-mono shrink-0">{activeStudent.teacher_phone}</span>
            </a>
          )}
        </div>

        {cleanSchoolAddress && (
          <p className="text-xs text-slate-600 dark:text-slate-300 flex items-start gap-2 pt-1.5 border-t border-slate-100 dark:border-slate-800">
            <MapPin className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
            <span>
              <strong className="font-semibold text-slate-800 dark:text-slate-200">
                Địa chỉ cơ sở:
              </strong>{" "}
              {cleanSchoolAddress}
            </span>
          </p>
        )}
      </div>

      {/* Feedback CTA */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs flex items-center justify-between gap-3">
        <div>
          <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
            <MessageSquareHeart className="w-4 h-4 text-rose-600 dark:text-rose-400" />
            <span>Đóng Góp Ý Kiến</span>
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Đánh giá chất lượng giảng dạy, cơ sở vật chất hoặc lịch học
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenFeedbackModal}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs shadow-xs transition shrink-0 cursor-pointer"
        >
          Gửi ý kiến
        </button>
      </div>
    </div>
  );
};
