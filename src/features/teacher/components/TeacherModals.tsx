"use client";

import React, { useState } from "react";
import {
  TeacherProfile,
  TeacherStudent,
  TeacherMakeupItem,
  TeacherLevelOption,
} from "./teacherTypes";
import { Award, MessageCircle, X, CheckCircle2, KeyRound, Eye, EyeOff, Save } from "lucide-react";

interface TeacherModalsProps {
  activeTeacher: TeacherProfile | null;
  levels: TeacherLevelOption[];
  // Upgrade modal
  isUpgradeModalOpen: boolean;
  onCloseUpgradeModal: () => void;
  targetStudent: TeacherStudent | TeacherMakeupItem | null;
  newLevelId: string;
  onNewLevelIdChange: (val: string) => void;
  isSubmittingLevel: boolean;
  onSubmitLevelUpgrade: (e: React.FormEvent) => void;
  // Zalo connect modal
  isZaloModalOpen: boolean;
  onCloseZaloModal: () => void;
  isBotConfigured: boolean;
  zaloBotName: string;
  zaloChatIdInput: string;
  onZaloChatIdInputChange: (val: string) => void;
  isSubmittingZalo: boolean;
  onSaveZaloChatId: (newId: string | null) => void;
  // Change password modal
  isChangePasswordModalOpen: boolean;
  onCloseChangePasswordModal: () => void;
  currentPasswordInput: string;
  onCurrentPasswordInputChange: (val: string) => void;
  newPasswordInput: string;
  onNewPasswordInputChange: (val: string) => void;
  confirmPasswordInput: string;
  onConfirmPasswordInputChange: (val: string) => void;
  isSubmittingChangePass: boolean;
  onSubmitChangePassword: (e: React.FormEvent) => void;
}

export const TeacherModals: React.FC<TeacherModalsProps> = ({
  activeTeacher,
  levels,
  isUpgradeModalOpen,
  onCloseUpgradeModal,
  targetStudent,
  newLevelId,
  onNewLevelIdChange,
  isSubmittingLevel,
  onSubmitLevelUpgrade,
  isZaloModalOpen,
  onCloseZaloModal,
  isBotConfigured,
  zaloBotName,
  zaloChatIdInput,
  onZaloChatIdInputChange,
  isSubmittingZalo,
  onSaveZaloChatId,
  isChangePasswordModalOpen,
  onCloseChangePasswordModal,
  currentPasswordInput,
  onCurrentPasswordInputChange,
  newPasswordInput,
  onNewPasswordInputChange,
  confirmPasswordInput,
  onConfirmPasswordInputChange,
  isSubmittingChangePass,
  onSubmitChangePassword,
}) => {
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);

  return (
    <>
      {/* Modal: Upgrade Level / Grade */}
      {isUpgradeModalOpen && targetStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-sm p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-purple-100 dark:bg-purple-950 text-purple-600 flex items-center justify-center">
                  <Award className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white leading-tight">
                    Nâng Cấp Level / Trình Độ
                  </h3>
                  <p className="text-xs text-slate-500">
                    Giáo viên cập nhật trực tiếp sau đánh giá
                  </p>
                </div>
              </div>
              <button
                onClick={onCloseUpgradeModal}
                className="text-slate-400 hover:text-slate-600 text-lg font-bold"
              >
                ✕
              </button>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 text-xs space-y-1">
              <p className="text-slate-500">Học sinh:</p>
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                {"student_name" in targetStudent ? targetStudent.student_name : targetStudent.name}
              </p>
              <p className="text-slate-500">
                Trình độ hiện tại:{" "}
                <span className="font-semibold text-purple-600 dark:text-purple-400">
                  {targetStudent.level_name || "Chưa phân loại"}
                </span>
              </p>
            </div>

            <form onSubmit={onSubmitLevelUpgrade} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Chọn Trình Độ / Level Mới:
                </label>
                <select
                  required
                  value={newLevelId}
                  onChange={(e) => onNewLevelIdChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-semibold rounded-2xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-purple-500"
                >
                  {levels.map((lvl) => (
                    <option key={lvl.id} value={lvl.id}>
                      {lvl.level_name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onCloseUpgradeModal}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingLevel}
                  className="px-4 py-2 text-xs font-bold rounded-xl bg-purple-600 hover:bg-purple-700 text-white shadow-md shadow-purple-600/30 disabled:opacity-50"
                >
                  {isSubmittingLevel ? "Đang lưu..." : "Xác Nhận Nâng Level"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Kết Nối Nhận Thông Báo Zalo */}
      {isZaloModalOpen && activeTeacher && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 flex items-center justify-center">
                  <MessageCircle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900 dark:text-white">
                    Kết Nối Nhận Thông Báo Zalo
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Nhận lịch dạy, học sinh học bù & cập nhật mới qua Zalo
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onCloseZaloModal}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              {isBotConfigured && zaloBotName && (
                <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300 font-medium flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold">Bot Zalo của trung tâm:</span> {zaloBotName}
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-0.5">
                      Thầy/cô chỉ cần mở Zalo, tìm kiếm bot này và nhấn{" "}
                      <strong>Bắt đầu (Start)</strong> để nhận thông báo.
                    </p>
                  </div>
                </div>
              )}

              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 text-xs space-y-2">
                <span className="font-bold text-slate-800 dark:text-slate-200 block text-[11px] uppercase tracking-wider">
                  Các bước kết nối (chỉ 1 lần duy nhất):
                </span>
                <ol className="list-decimal list-inside space-y-1 text-slate-600 dark:text-slate-400 text-[11px]">
                  <li>Mở Zalo và tìm kiếm bot của trung tâm hoặc quét mã QR.</li>
                  <li>
                    Nhắn bất kỳ tin nhắn nào (ví dụ: &quot;Xin chào&quot;) để kích hoạt cuộc trò
                    chuyện.
                  </li>
                  <li>
                    Copy mã <strong>Chat ID</strong> hoặc nhập số điện thoại Zalo của thầy/cô vào ô
                    bên dưới.
                  </li>
                </ol>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Mã Zalo Chat ID (hoặc SĐT Zalo):
                </label>
                <input
                  type="text"
                  placeholder="Ví dụ: 894726482103 hoặc số điện thoại Zalo"
                  value={zaloChatIdInput}
                  onChange={(e) => onZaloChatIdInputChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs font-mono font-bold rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                {activeTeacher.zalo_chat_id ? (
                  <button
                    type="button"
                    disabled={isSubmittingZalo}
                    onClick={() => onSaveZaloChatId(null)}
                    className="px-3 py-2 text-xs font-bold text-rose-600 hover:text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl transition"
                  >
                    Hủy kết nối Zalo
                  </button>
                ) : (
                  <div></div>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onCloseZaloModal}
                    className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  >
                    Đóng
                  </button>
                  <button
                    type="button"
                    disabled={isSubmittingZalo}
                    onClick={() => onSaveZaloChatId(zaloChatIdInput.trim())}
                    className="px-4 py-2 text-xs font-bold rounded-xl bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-600/30 disabled:opacity-50 flex items-center gap-1.5"
                  >
                    {isSubmittingZalo ? "Đang lưu..." : "Lưu Kết Nối"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Đổi Mật Khẩu Giáo Viên */}
      {isChangePasswordModalOpen && activeTeacher && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-sm p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 flex items-center justify-center">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white leading-tight">
                    Đổi Mật Khẩu Tài Khoản
                  </h3>
                  <p className="text-[11px] text-slate-500">Giáo viên: {activeTeacher.name}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onCloseChangePasswordModal}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={onSubmitChangePassword} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Mật khẩu hiện tại <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showCurrentPass ? "text" : "password"}
                    required
                    placeholder="Nhập mật khẩu đang dùng"
                    value={currentPasswordInput}
                    onChange={(e) => onCurrentPasswordInputChange(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs font-mono rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none pr-9"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPass(!showCurrentPass)}
                    className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  >
                    {showCurrentPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Mật khẩu mới (Tối thiểu 6 ký tự) <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showNewPass ? "text" : "password"}
                    required
                    placeholder="Nhập mật khẩu mới"
                    value={newPasswordInput}
                    onChange={(e) => onNewPasswordInputChange(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs font-mono rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none pr-9"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPass(!showNewPass)}
                    className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  >
                    {showNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Xác nhận mật khẩu mới <span className="text-rose-500">*</span>
                </label>
                <input
                  type="password"
                  required
                  placeholder="Nhập lại mật khẩu mới"
                  value={confirmPasswordInput}
                  onChange={(e) => onConfirmPasswordInputChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs font-mono rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={onCloseChangePasswordModal}
                  className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300 transition cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingChangePass}
                  className="px-4 py-2 text-xs font-bold rounded-xl bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-600/30 disabled:opacity-50 flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isSubmittingChangePass ? "Đang lưu..." : "Lưu Mật Khẩu"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
