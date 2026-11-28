"use client";

import React, { useState } from "react";
import {
  RefreshCw,
  Sparkles,
  Check,
  AlertCircle,
  Users,
  Trash2,
  Play,
  CheckCircle2,
  CheckSquare,
} from "lucide-react";
import { SystemFeedback, SystemTeamMember } from "@/lib/types";
import { SystemUpdateCheckResult } from "./systemTypes";

interface SystemWorkflowModalsProps {
  // Upgrade modal
  isUpgradeModalOpen: boolean;
  isUpgrading: boolean;
  updateCheckResult: SystemUpdateCheckResult | null;
  upgradeLogs: string[];
  onCloseUpgradeModal: () => void;
  onTriggerUpgrade: () => void;
  // Team management modal
  isTeamModalOpen: boolean;
  teamMembers: SystemTeamMember[];
  isSavingMember: boolean;
  onCloseTeamModal: () => void;
  onAddTeamMember: (
    name: string,
    role: SystemTeamMember["role"],
    phone: string
  ) => Promise<boolean>;
  onDeleteTeamMember: (id: string) => Promise<void>;
  // Assign task modal
  assignModalTask: SystemFeedback | null;
  selectedAssigneeId: string;
  customAssigneeName: string;
  isSubmittingAssign: boolean;
  onChangeSelectedAssigneeId: (id: string) => void;
  onChangeCustomAssigneeName: (name: string) => void;
  onCloseAssignModal: () => void;
  onConfirmAssignTask: (e: React.FormEvent) => void;
  // Complete task modal
  completeModalTask: SystemFeedback | null;
  completeReplyNote: string;
  isSubmittingComplete: boolean;
  onChangeCompleteReplyNote: (note: string) => void;
  onCloseCompleteModal: () => void;
  onConfirmCompleteTask: (e: React.FormEvent) => void;
}

/** Bộ modal nâng cấp từ GitHub, quản lý đội ngũ TpTeam và nhận/hoàn thành nhiệm vụ (/he-thong). */
export function SystemWorkflowModals({
  isUpgradeModalOpen,
  isUpgrading,
  updateCheckResult,
  upgradeLogs,
  onCloseUpgradeModal,
  onTriggerUpgrade,
  isTeamModalOpen,
  teamMembers,
  isSavingMember,
  onCloseTeamModal,
  onAddTeamMember,
  onDeleteTeamMember,
  assignModalTask,
  selectedAssigneeId,
  customAssigneeName,
  isSubmittingAssign,
  onChangeSelectedAssigneeId,
  onChangeCustomAssigneeName,
  onCloseAssignModal,
  onConfirmAssignTask,
  completeModalTask,
  completeReplyNote,
  isSubmittingComplete,
  onChangeCompleteReplyNote,
  onCloseCompleteModal,
  onConfirmCompleteTask,
}: SystemWorkflowModalsProps) {
  const [newMemberName, setNewMemberName] = useState("");
  const [newMemberRole, setNewMemberRole] = useState<SystemTeamMember["role"]>("developer");
  const [newMemberPhone, setNewMemberPhone] = useState("");
  const [confirmDeleteMemberId, setConfirmDeleteMemberId] = useState<string | null>(null);
  const [isDeletingMemberId, setIsDeletingMemberId] = useState<string | null>(null);

  const handleSubmitNewMember = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await onAddTeamMember(newMemberName, newMemberRole, newMemberPhone);
    if (ok) {
      setNewMemberName("");
      setNewMemberPhone("");
    }
  };

  const handleConfirmDeleteMember = async (id: string) => {
    try {
      setIsDeletingMemberId(id);
      await onDeleteTeamMember(id);
      setConfirmDeleteMemberId(null);
    } finally {
      setIsDeletingMemberId(null);
    }
  };

  return (
    <>
      {/* Modal: Cập Nhật Hệ Thống Từ GitHub (Tự động tải & Khởi động lại) */}
      {isUpgradeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs animate-in fade-in">
          <div className="bg-slate-900 border border-emerald-500/40 rounded-3xl w-full max-w-lg p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                  <RefreshCw className={`w-6 h-6 ${isUpgrading ? "animate-spin" : ""}`} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white leading-snug">
                    Cập Nhật Hệ Thống Từ GitHub
                  </h3>
                  <p className="text-xs text-slate-400">
                    Tự động kéo commit mới nhất, build và khởi động lại
                  </p>
                </div>
              </div>
              {!isUpgrading && (
                <button onClick={onCloseUpgradeModal} className="text-slate-400 hover:text-white">
                  ✕
                </button>
              )}
            </div>

            <div className="p-4 rounded-2xl bg-slate-800/80 border border-slate-700 space-y-3 text-xs">
              {updateCheckResult && (
                <div
                  className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                    updateCheckResult.has_update
                      ? "bg-amber-500/10 border-amber-500/30 text-amber-300"
                      : "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {updateCheckResult.has_update ? (
                      <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                    ) : (
                      <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                    )}
                    <span className="font-bold text-[11px]">
                      {updateCheckResult.has_update
                        ? `Phát hiện ${updateCheckResult.commits_behind || 1} bản cập nhật mới sẵn sàng tải về`
                        : "Máy chủ hiện đã ở phiên bản mới nhất!"}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-black/40">
                    {updateCheckResult.remote_commit}
                  </span>
                </div>
              )}

              <div className="flex items-center gap-2 text-amber-300 font-bold">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>Chế độ bảo vệ & trải nghiệm người dùng:</span>
              </div>
              <p className="text-slate-300 leading-relaxed text-[11px]">
                Khi bắt đầu nâng cấp, hệ thống sẽ <strong>tự động bật màn hình bảo trì</strong>. Bất
                kỳ ai vào web lúc này sẽ nhận được thông báo{" "}
                <em>&quot;Server Đang Được Nâng Cấp&quot;</em>. Khi quá trình hoàn tất, máy chủ tự
                gỡ bảo trì và cho người dùng truy cập bình thường.
              </p>

              {upgradeLogs.length > 0 && (
                <div className="pt-2 border-t border-slate-700/60 space-y-1 font-mono text-[11px] text-emerald-400 max-h-40 overflow-y-auto">
                  {upgradeLogs.map((entry, idx) => (
                    <div key={idx} className="flex items-center gap-1.5">
                      <span className="text-slate-500">&gt;</span>
                      <span>{entry}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isUpgrading}
                onClick={onCloseUpgradeModal}
                className="px-4 py-2.5 text-xs font-semibold rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
              >
                Đóng
              </button>
              <button
                type="button"
                disabled={isUpgrading}
                onClick={onTriggerUpgrade}
                className="px-5 py-2.5 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/30 transition flex items-center gap-1.5 disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${isUpgrading ? "animate-spin" : ""}`} />
                <span>{isUpgrading ? "Đang Tải & Build..." : "Bắt Đầu Cập Nhật Ngay"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 1: Quản lý Đội Ngũ TpTeam (Thêm / Xóa thành viên với inline 2-bước xác nhận) */}
      {isTeamModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-in fade-in">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-lg p-6 space-y-5 shadow-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-purple-400" />
                <span>Quản Lý Đội Ngũ TpTeam</span>
              </h3>
              <button
                onClick={() => {
                  setConfirmDeleteMemberId(null);
                  onCloseTeamModal();
                }}
                className="text-slate-400 hover:text-white text-lg font-bold"
              >
                ✕
              </button>
            </div>

            {/* Form thêm thành viên mới */}
            <form
              onSubmit={handleSubmitNewMember}
              className="p-4 rounded-2xl bg-slate-800/80 border border-slate-700 space-y-3"
            >
              <span className="text-xs font-bold text-white block">
                Thêm thành viên mới vào team
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                    Tên thành viên *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="VD: Thầy Phát, Quang, Huy..."
                    value={newMemberName}
                    onChange={(e) => setNewMemberName(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs rounded-xl bg-slate-900 border border-slate-700 text-white outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                    Vai trò
                  </label>
                  <select
                    value={newMemberRole}
                    onChange={(e) => setNewMemberRole(e.target.value as SystemTeamMember["role"])}
                    className="w-full px-3 py-1.5 text-xs rounded-xl bg-slate-900 border border-slate-700 text-white outline-none"
                  >
                    <option value="developer">Lập trình viên (Developer)</option>
                    <option value="tester">Kiểm thử (Tester / QA)</option>
                    <option value="manager">Quản lý (Project Manager)</option>
                    <option value="support">Hỗ trợ kỹ thuật (Support)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                  Số điện thoại liên hệ (Tùy chọn)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="VD: 0901234567"
                    value={newMemberPhone}
                    onChange={(e) => setNewMemberPhone(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs rounded-xl bg-slate-900 border border-slate-700 text-white outline-none"
                  />
                  <button
                    type="submit"
                    disabled={isSavingMember}
                    className="px-4 py-1.5 text-xs font-bold rounded-xl bg-purple-600 hover:bg-purple-500 text-white shrink-0 disabled:opacity-50 cursor-pointer"
                  >
                    {isSavingMember ? "Đang thêm..." : "+ Thêm"}
                  </button>
                </div>
              </div>
            </form>

            {/* Danh sách thành viên */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-slate-400 block">
                Danh sách thành viên hiện tại ({teamMembers.length})
              </span>
              <div className="divide-y divide-slate-800 border border-slate-800 rounded-2xl overflow-hidden bg-slate-950/40">
                {teamMembers.map((mem) => (
                  <div key={mem.id} className="p-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-purple-500/20 border border-purple-500/30 text-purple-300 font-black text-xs flex items-center justify-center">
                        {mem.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <span className="text-xs font-bold text-white block">{mem.name}</span>
                        <span className="text-[10px] text-slate-400 capitalize">
                          {mem.role} {mem.phone ? `• ${mem.phone}` : ""}
                        </span>
                      </div>
                    </div>

                    {confirmDeleteMemberId === mem.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isDeletingMemberId === mem.id}
                          onClick={() => void handleConfirmDeleteMember(mem.id)}
                          className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-rose-600 hover:bg-rose-500 text-white transition disabled:opacity-50"
                        >
                          {isDeletingMemberId === mem.id ? "Đang xóa..." : "Xác nhận xóa"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteMemberId(null)}
                          className="px-2 py-1 text-[11px] font-semibold rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
                        >
                          Hủy
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteMemberId(mem.id)}
                        className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition"
                        title="Xóa thành viên"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmDeleteMemberId(null);
                  onCloseTeamModal();
                }}
                className="px-4 py-2 text-xs font-bold rounded-xl bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 2: Nhận Nhiệm Vụ (Chọn Mình Là Ai) */}
      {assignModalTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-in fade-in">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-md p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Play className="w-4 h-4 text-amber-400 fill-current" />
                <span>Nhận Xử Lý Nhiệm Vụ</span>
              </h3>
              <button onClick={onCloseAssignModal} className="text-slate-400 hover:text-white">
                ✕
              </button>
            </div>

            <div className="p-3 rounded-2xl bg-slate-800/60 border border-slate-700/60 space-y-1">
              <span className="text-[10px] font-bold text-purple-400 uppercase tracking-wider block">
                {assignModalTask.school_name || assignModalTask.school_code}
              </span>
              <p className="text-xs font-bold text-white">{assignModalTask.title}</p>
            </div>

            <form onSubmit={onConfirmAssignTask} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1.5">
                  Bạn là ai trong đội ngũ TpTeam? <span className="text-rose-500">*</span>
                </label>
                <div className="space-y-2">
                  <select
                    value={selectedAssigneeId}
                    onChange={(e) => {
                      onChangeSelectedAssigneeId(e.target.value);
                      if (e.target.value) onChangeCustomAssigneeName("");
                    }}
                    className="w-full px-3 py-2 text-xs font-bold rounded-xl bg-slate-800 border border-slate-700 text-white outline-none"
                  >
                    <option value="">-- Chọn thành viên trong danh sách --</option>
                    {teamMembers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.role})
                      </option>
                    ))}
                  </select>

                  <div className="text-center text-[10px] text-slate-500 font-bold uppercase tracking-wider">
                    — Hoặc nhập tên nhanh nếu chưa có trong danh sách —
                  </div>

                  <input
                    type="text"
                    placeholder="Nhập họ tên của bạn (VD: Thầy Phát...)"
                    value={customAssigneeName}
                    onChange={(e) => {
                      onChangeCustomAssigneeName(e.target.value);
                      if (e.target.value) onChangeSelectedAssigneeId("");
                    }}
                    className="w-full px-3 py-2 text-xs font-semibold rounded-xl bg-slate-800 border border-slate-700 text-white outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onCloseAssignModal}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingAssign}
                  className="px-5 py-2 text-xs font-bold rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-md shadow-amber-500/20 disabled:opacity-50 cursor-pointer"
                >
                  {isSubmittingAssign ? "Đang lưu..." : "Xác Nhận Nhận Việc"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 3: Đánh Dấu Làm Xong (Complete Task) */}
      {completeModalTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-in fade-in">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-md p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                <span>Hoàn Thành Nhiệm Vụ</span>
              </h3>
              <button onClick={onCloseCompleteModal} className="text-slate-400 hover:text-white">
                ✕
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-emerald-950/30 border border-emerald-900/40 text-xs text-emerald-200 space-y-1">
              <span className="font-bold block">Bạn đã giải quyết xong yêu cầu này:</span>
              <p className="font-bold text-white">{completeModalTask.title}</p>
              <span className="text-[10px] text-emerald-400 block">
                Người thực hiện: {completeModalTask.assignee_name || "Thành viên team"}
              </span>
            </div>

            <form onSubmit={onConfirmCompleteTask} className="space-y-3.5">
              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1">
                  Lời nhắn phản hồi gửi cơ sở (Tùy chọn):
                </label>
                <textarea
                  rows={3}
                  placeholder="VD: Đã fix xong lỗi trên phiên bản v2.6.2, trung tâm vui lòng kiểm tra lại nhé!"
                  value={completeReplyNote}
                  onChange={(e) => onChangeCompleteReplyNote(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-slate-800 border border-slate-700 text-white outline-none resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onCloseCompleteModal}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingComplete}
                  className="px-5 py-2 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-600/30 disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
                >
                  <CheckSquare className="w-4 h-4" />
                  <span>{isSubmittingComplete ? "Đang lưu..." : "Xác Nhận Đã Xong"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
