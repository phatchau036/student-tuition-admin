"use client";

import React, { useEffect } from "react";
import {
  TeacherProfile,
  TeacherStudent,
  TeacherMakeupItem,
  TeacherLevelOption,
} from "./teacherTypes";
import { Award, X } from "lucide-react";
import { ZaloConnectModal } from "@/components/ui/ZaloConnectModal";
import { ChangePasswordModal } from "@/components/ui/ChangePasswordModal";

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
  onChangePasswordSubmit: (currentPassword: string, newPassword: string) => Promise<boolean>;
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
  onChangePasswordSubmit,
}) => {
  useEffect(() => {
    if (!isUpgradeModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseUpgradeModal();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isUpgradeModalOpen, onCloseUpgradeModal]);

  return (
    <>
      {/* Modal: Upgrade Level / Grade */}
      {isUpgradeModalOpen && targetStudent && (
        <div
          onClick={onCloseUpgradeModal}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs ui-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-sm p-6 space-y-5 shadow-2xl ui-scale-in"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                  <Award className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white leading-tight">
                    Nâng Cấp Trình Độ
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Cập nhật Level sau đánh giá
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onCloseUpgradeModal}
                aria-label="Đóng"
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 text-xs space-y-1">
              <p className="text-slate-500 dark:text-slate-400">Học viên:</p>
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                {"student_name" in targetStudent ? targetStudent.student_name : targetStudent.name}
              </p>
              <p className="text-slate-500 dark:text-slate-400">
                Trình độ hiện tại:{" "}
                <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                  {targetStudent.level_name || "Chưa phân loại"}
                </span>
              </p>
            </div>

            <form onSubmit={onSubmitLevelUpgrade} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Chọn Trình Độ / Level Mới
                </label>
                {levels.length === 0 ? (
                  <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl p-3">
                    Cơ sở chưa cấu hình danh mục Trình độ / Level. Vui lòng báo quản trị viên thiết
                    lập trong Cài đặt.
                  </p>
                ) : (
                  <select
                    required
                    value={newLevelId}
                    onChange={(e) => onNewLevelIdChange(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-sm font-semibold rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                  >
                    {levels.map((lvl) => (
                      <option key={lvl.id} value={lvl.id}>
                        {lvl.level_name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={onCloseUpgradeModal}
                  className="min-h-[44px] px-4 py-2 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 transition cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingLevel || levels.length === 0 || !newLevelId}
                  className="min-h-[44px] px-4 py-2 text-xs font-semibold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs disabled:opacity-50 transition cursor-pointer"
                >
                  {isSubmittingLevel ? "Đang lưu..." : "Xác Nhận Đổi Level"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Shared Zalo Connection Modal */}
      {activeTeacher && (
        <ZaloConnectModal
          key={`teacher-zalo-${isZaloModalOpen ? "open" : "closed"}-${activeTeacher.id}`}
          isOpen={isZaloModalOpen}
          onClose={onCloseZaloModal}
          title="Kết Nối Nhận Thông Báo Zalo"
          subtitle="Nhận lịch dạy, học bù & cập nhật mới qua Zalo"
          botName={isBotConfigured ? zaloBotName : undefined}
          chatId={zaloChatIdInput}
          onChatIdChange={onZaloChatIdInputChange}
          hasExistingConnection={Boolean(activeTeacher.zalo_chat_id)}
          isSaving={isSubmittingZalo}
          onSave={() => onSaveZaloChatId(zaloChatIdInput.trim())}
          onDisconnect={() => onSaveZaloChatId(null)}
        />
      )}

      {/* Shared Change Password Modal */}
      {activeTeacher && (
        <ChangePasswordModal
          key={`teacher-pwd-${isChangePasswordModalOpen ? "open" : "closed"}-${activeTeacher.id}`}
          isOpen={isChangePasswordModalOpen}
          onClose={onCloseChangePasswordModal}
          title="Đổi Mật Khẩu Tài Khoản"
          subtitle={`Giáo viên: ${activeTeacher.name}`}
          onSubmit={onChangePasswordSubmit}
        />
      )}
    </>
  );
};
