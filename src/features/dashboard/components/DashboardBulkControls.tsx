"use client";

import React from "react";
import { PauseCircle, RefreshCw, Trash2, UserCheck, UserX, X } from "lucide-react";
import { Student } from "@/lib/types";

export interface BulkConfirmModalState {
  isOpen: boolean;
  action: "delete" | "reserve" | "drop" | "resume";
  title: string;
  description: string;
}

interface DashboardBulkControlsProps {
  showBulkBar: boolean;
  selectedStudentIds: string[];
  hasPerm: (permKey: string) => boolean;
  onClearSelection: () => void;
  bulkConfirmModal: BulkConfirmModalState | null;
  onSetBulkConfirmModal: (state: BulkConfirmModalState | null) => void;
  isBulkOperating: boolean;
  onExecuteBulkAction: (action: "delete" | "reserve" | "drop" | "resume") => void;
  studentToDelete: Student | null;
  isDeletingStudent: boolean;
  onCancelDeleteStudent: () => void;
  onConfirmDeleteStudent: () => void;
}

export const DashboardBulkControls: React.FC<DashboardBulkControlsProps> = ({
  showBulkBar,
  selectedStudentIds,
  hasPerm,
  onClearSelection,
  bulkConfirmModal,
  onSetBulkConfirmModal,
  isBulkOperating,
  onExecuteBulkAction,
  studentToDelete,
  isDeletingStudent,
  onCancelDeleteStudent,
  onConfirmDeleteStudent,
}) => {
  return (
    <>
      {showBulkBar && selectedStudentIds.length > 0 && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 max-w-[calc(100vw-2rem)] bg-slate-900/95 dark:bg-slate-800/95 text-white border border-slate-700/80 rounded-2xl shadow-2xl backdrop-blur-md px-4 py-2.5 flex flex-wrap items-center justify-center gap-2 sm:gap-3 ui-slide-up">
          <div className="flex items-center gap-2 pr-2.5 border-r border-slate-700">
            <span className="w-6 h-6 rounded-lg bg-indigo-600 text-white font-bold text-xs flex items-center justify-center">
              {selectedStudentIds.length}
            </span>
            <span className="text-xs font-semibold text-slate-200 hidden sm:inline">
              Đã chọn {selectedStudentIds.length} học sinh
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
            {hasPerm("students.status") && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    onSetBulkConfirmModal({
                      isOpen: true,
                      action: "reserve",
                      title: "Bảo lưu hàng loạt",
                      description: `Bạn có chắc muốn chuyển ${selectedStudentIds.length} học sinh đã chọn sang trạng thái BẢO LƯU?`,
                    })
                  }
                  className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/30 transition flex items-center gap-1.5 cursor-pointer"
                >
                  <PauseCircle className="w-3.5 h-3.5" />
                  <span>Bảo Lưu</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onSetBulkConfirmModal({
                      isOpen: true,
                      action: "drop",
                      title: "Nghỉ học hàng loạt",
                      description: `Bạn có chắc muốn chuyển ${selectedStudentIds.length} học sinh đã chọn sang trạng thái NGHỈ HỌC?`,
                    })
                  }
                  className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/30 transition flex items-center gap-1.5 cursor-pointer"
                >
                  <UserX className="w-3.5 h-3.5" />
                  <span>Nghỉ Học</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onSetBulkConfirmModal({
                      isOpen: true,
                      action: "resume",
                      title: "Học tiếp hàng loạt",
                      description: `Bạn có chắc muốn kích hoạt ${selectedStudentIds.length} học sinh đã chọn trở lại trạng thái ĐANG HỌC?`,
                    })
                  }
                  className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 transition flex items-center gap-1.5 cursor-pointer"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Học Tiếp</span>
                </button>
              </>
            )}

            {hasPerm("students.delete") && (
              <button
                type="button"
                onClick={() =>
                  onSetBulkConfirmModal({
                    isOpen: true,
                    action: "delete",
                    title: "Xóa học sinh hàng loạt",
                    description: `CẢNH BÁO: Thao tác này sẽ xóa vĩnh viễn ${selectedStudentIds.length} học sinh và toàn bộ lịch sử học phí! Bạn có chắc chắn muốn xóa?`,
                  })
                }
                className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-rose-600 hover:bg-rose-700 text-white transition flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Xóa Hàng Loạt</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onClearSelection}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition cursor-pointer"
            title="Bỏ chọn tất cả"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {bulkConfirmModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 ui-fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 ui-scale-in">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center mx-auto ${
                bulkConfirmModal.action === "delete"
                  ? "bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400"
                  : bulkConfirmModal.action === "reserve"
                    ? "bg-amber-100 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400"
                    : "bg-indigo-100 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400"
              }`}
            >
              {bulkConfirmModal.action === "delete" ? (
                <Trash2 className="w-6 h-6" />
              ) : bulkConfirmModal.action === "reserve" ? (
                <PauseCircle className="w-6 h-6" />
              ) : (
                <UserCheck className="w-6 h-6" />
              )}
            </div>

            <div className="text-center space-y-1">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {bulkConfirmModal.title}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {bulkConfirmModal.description}
              </p>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                disabled={isBulkOperating}
                onClick={() => onSetBulkConfirmModal(null)}
                className="flex-1 py-2.5 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                disabled={isBulkOperating}
                onClick={() => onExecuteBulkAction(bulkConfirmModal.action)}
                className={`flex-1 py-2.5 text-xs font-semibold rounded-xl text-white shadow-sm transition disabled:opacity-50 flex items-center justify-center gap-1.5 cursor-pointer ${
                  bulkConfirmModal.action === "delete"
                    ? "bg-rose-600 hover:bg-rose-700"
                    : bulkConfirmModal.action === "reserve"
                      ? "bg-amber-600 hover:bg-amber-700"
                      : "bg-indigo-600 hover:bg-indigo-700"
                }`}
              >
                {isBulkOperating ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Đang xử lý...</span>
                  </>
                ) : (
                  <span>Xác Nhận Thực Hiện</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {studentToDelete && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 ui-fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 ui-scale-in">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <div className="text-center space-y-1">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Xác nhận xóa học sinh?
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Bạn có chắc chắn muốn xóa học sinh{" "}
                <strong className="text-slate-800 dark:text-slate-200">
                  {studentToDelete.name}
                </strong>
                {studentToDelete.phone ? ` (${studentToDelete.phone})` : ""}? Hành động này không
                thể hoàn tác.
              </p>
            </div>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={onCancelDeleteStudent}
                className="flex-1 py-2.5 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                disabled={isDeletingStudent}
                onClick={onConfirmDeleteStudent}
                className="flex-1 py-2.5 text-xs font-semibold rounded-xl bg-rose-600 hover:bg-rose-700 text-white shadow-sm transition disabled:opacity-50 cursor-pointer"
              >
                {isDeletingStudent ? "Đang xóa..." : "Xác nhận xóa"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
