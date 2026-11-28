"use client";

import React, { useState } from "react";
import {
  Inbox,
  Users,
  RefreshCw,
  Clock,
  Play,
  CheckCircle2,
  UserCheck,
  CheckSquare,
  RotateCcw,
} from "lucide-react";
import { SystemFeedback, SystemTeamMember } from "@/lib/types";

interface FeedbackTasksTabProps {
  systemFeedbacks: SystemFeedback[];
  teamMembers: SystemTeamMember[];
  isLoadingFeedbacks: boolean;
  onRefreshFeedbacks: () => void;
  onOpenTeamModal: () => void;
  onOpenAssignTaskModal: (fb: SystemFeedback) => void;
  onOpenCompleteTaskModal: (fb: SystemFeedback) => void;
  onUnassignTask: (id: string) => void;
  onReopenTask: (id: string) => void;
  onSaveFeedbackReply: (
    id: string,
    status: SystemFeedback["status"],
    reply: string
  ) => Promise<boolean>;
}

/** Tab hòm thư góp ý & quy trình nhiệm vụ 3 giai đoạn của TpTeam (/he-thong). */
export function FeedbackTasksTab({
  systemFeedbacks,
  teamMembers,
  isLoadingFeedbacks,
  onRefreshFeedbacks,
  onOpenTeamModal,
  onOpenAssignTaskModal,
  onOpenCompleteTaskModal,
  onUnassignTask,
  onReopenTask,
  onSaveFeedbackReply,
}: FeedbackTasksTabProps) {
  const [feedbackTaskTab, setFeedbackTaskTab] = useState<"pending" | "in_progress" | "completed">(
    "pending"
  );
  const [activeFeedbackReplyId, setActiveFeedbackReplyId] = useState<string | null>(null);
  const [feedbackReplyText, setFeedbackReplyText] = useState("");
  const [feedbackStatusUpdate, setFeedbackStatusUpdate] =
    useState<SystemFeedback["status"]>("in_progress");

  const pendingFeedbacks = systemFeedbacks.filter((fb) => fb.status === "pending" || !fb.status);
  const inProgressFeedbacks = systemFeedbacks.filter(
    (fb) => fb.status === "in_progress" || fb.status === "in_review" || fb.status === "planned"
  );
  const completedFeedbacks = systemFeedbacks.filter((fb) => fb.status === "completed");

  const currentList =
    feedbackTaskTab === "pending"
      ? pendingFeedbacks
      : feedbackTaskTab === "in_progress"
        ? inProgressFeedbacks
        : completedFeedbacks;

  const handleSubmitReply = async (id: string) => {
    const ok = await onSaveFeedbackReply(id, feedbackStatusUpdate, feedbackReplyText.trim());
    if (ok) {
      setActiveFeedbackReplyId(null);
      setFeedbackReplyText("");
    }
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-150">
      {/* Header Tab 2 & Nút quản lý đội ngũ */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Inbox className="w-5 h-5 text-amber-400" />
            <span>Nhiệm Vụ & Phản Hồi Từ Các Trung Tâm ({systemFeedbacks.length})</span>
          </h2>
          <p className="text-xs text-slate-400">
            Quy trình xử lý công việc: <strong>Chưa làm ➔ Đang làm ➔ Đã làm</strong> dành riêng cho
            đội ngũ phát triển TpTeam
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={onOpenTeamModal}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl bg-purple-600/30 hover:bg-purple-600/50 text-purple-200 border border-purple-500/40 transition cursor-pointer"
            title="Quản lý thành viên đội ngũ hệ thống"
          >
            <Users className="w-3.5 h-3.5 text-purple-300" />
            <span>Đội Ngũ TpTeam ({teamMembers.length})</span>
          </button>

          <button
            onClick={onRefreshFeedbacks}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 transition shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoadingFeedbacks ? "animate-spin" : ""}`} />
            <span>Làm mới</span>
          </button>
        </div>
      </div>

      {/* Bộ 3 Tab Nhiệm Vụ: Chưa làm / Đang làm / Đã làm */}
      <div className="grid grid-cols-3 gap-2 p-1.5 rounded-2xl bg-slate-800/90 border border-slate-700/80">
        <button
          type="button"
          onClick={() => setFeedbackTaskTab("pending")}
          className={`py-2 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 transition cursor-pointer ${
            feedbackTaskTab === "pending"
              ? "bg-amber-500 text-slate-950 shadow-md shadow-amber-500/25"
              : "text-slate-400 hover:text-white hover:bg-slate-700/50"
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          <span>Chưa làm</span>
          <span
            className={`px-2 py-0.2 rounded-full text-[10px] font-black ${
              feedbackTaskTab === "pending"
                ? "bg-slate-950/20 text-slate-950"
                : "bg-slate-700 text-slate-300"
            }`}
          >
            {pendingFeedbacks.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setFeedbackTaskTab("in_progress")}
          className={`py-2 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 transition cursor-pointer ${
            feedbackTaskTab === "in_progress"
              ? "bg-blue-600 text-white shadow-md shadow-blue-600/30"
              : "text-slate-400 hover:text-white hover:bg-slate-700/50"
          }`}
        >
          <Play className="w-3.5 h-3.5" />
          <span>Đang làm</span>
          <span
            className={`px-2 py-0.2 rounded-full text-[10px] font-black ${
              feedbackTaskTab === "in_progress"
                ? "bg-white/20 text-white"
                : "bg-slate-700 text-slate-300"
            }`}
          >
            {inProgressFeedbacks.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setFeedbackTaskTab("completed")}
          className={`py-2 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 transition cursor-pointer ${
            feedbackTaskTab === "completed"
              ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/30"
              : "text-slate-400 hover:text-white hover:bg-slate-700/50"
          }`}
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>Đã làm xong</span>
          <span
            className={`px-2 py-0.2 rounded-full text-[10px] font-black ${
              feedbackTaskTab === "completed"
                ? "bg-white/20 text-white"
                : "bg-slate-700 text-slate-300"
            }`}
          >
            {completedFeedbacks.length}
          </span>
        </button>
      </div>

      {/* Danh sách nhiệm vụ theo Tab đã chọn */}
      <div className="bg-slate-800/80 rounded-2xl border border-slate-700/80 overflow-hidden">
        {isLoadingFeedbacks ? (
          <div className="py-12 text-center text-xs text-slate-400">
            Đang tải danh sách nhiệm vụ...
          </div>
        ) : currentList.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500">
            {feedbackTaskTab === "pending" && "Không có nhiệm vụ nào đang chờ xử lý! Tuyệt vời!"}
            {feedbackTaskTab === "in_progress" && "Chưa có nhiệm vụ nào đang được nhận làm."}
            {feedbackTaskTab === "completed" &&
              "Chưa có nhiệm vụ nào hoàn thành trong danh mục này."}
          </div>
        ) : (
          <div className="divide-y divide-slate-700/60">
            {currentList.map((fb) => (
              <div key={fb.id} className="p-5 space-y-3.5 hover:bg-slate-700/20 transition">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 rounded text-[11px] font-black uppercase bg-purple-500/20 text-purple-300 border border-purple-500/30">
                        {fb.school_name || fb.school_code}
                      </span>
                      <span className="text-sm font-bold text-white">{fb.title}</span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          fb.priority === "high"
                            ? "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                            : "bg-slate-700 text-slate-300"
                        }`}
                      >
                        {fb.priority === "high" ? "Ưu tiên cao" : "Bình thường"}
                      </span>
                    </div>
                    {fb.sender_contact && (
                      <p className="text-xs text-slate-400">
                        Người liên hệ:{" "}
                        <strong className="text-slate-200">{fb.sender_contact}</strong>
                      </p>
                    )}
                  </div>

                  {/* Action Buttons: Nhận Việc, Đang làm bởi ai, Đánh dấu Đã xong */}
                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Trạng thái 1: CHƯA LÀM => Nút BẤM NHẬN NHIỆM VỤ */}
                    {(fb.status === "pending" || !fb.status) && (
                      <button
                        type="button"
                        onClick={() => onOpenAssignTaskModal(fb)}
                        className="px-3.5 py-1.5 text-xs font-bold rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-md shadow-amber-500/20 transition flex items-center gap-1.5 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Nhận Nhiệm Vụ Này</span>
                      </button>
                    )}

                    {/* Trạng thái 2: ĐANG LÀM => Hiển thị Người nhận + Nút HOÀN THÀNH */}
                    {(fb.status === "in_progress" ||
                      fb.status === "in_review" ||
                      fb.status === "planned") && (
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-extrabold bg-blue-500/20 text-blue-300 border border-blue-500/30">
                          <UserCheck className="w-3.5 h-3.5 text-blue-400" />
                          <span>Đang làm: {fb.assignee_name || "Thành viên TpTeam"}</span>
                        </span>

                        <button
                          type="button"
                          onClick={() => onOpenCompleteTaskModal(fb)}
                          className="px-3.5 py-1.5 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-600/30 transition flex items-center gap-1.5 cursor-pointer"
                          title="Bấm để đánh dấu đã làm xong nhiệm vụ này"
                        >
                          <CheckSquare className="w-3.5 h-3.5" />
                          <span>Đã Làm Xong</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onUnassignTask(fb.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition"
                          title="Hủy nhận việc (chuyển về Chưa làm)"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    {/* Trạng thái 3: ĐÃ LÀM XONG => Hiển thị Badge + Nút Mở lại nếu cần */}
                    {fb.status === "completed" && (
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                          <span>
                            Hoàn thành bởi: {fb.completed_by || fb.assignee_name || "TpTeam"}
                          </span>
                        </span>

                        <button
                          type="button"
                          onClick={() => onReopenTask(fb.id)}
                          className="px-2.5 py-1 text-xs rounded-lg border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 transition"
                          title="Mở lại nhiệm vụ"
                        >
                          Mở lại
                        </button>
                      </div>
                    )}

                    {/* Nút gửi lời nhắn phản hồi lại cơ sở */}
                    <button
                      onClick={() => {
                        setActiveFeedbackReplyId(fb.id);
                        setFeedbackReplyText(fb.admin_reply || "");
                        setFeedbackStatusUpdate(fb.status);
                      }}
                      className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-purple-600/30 hover:bg-purple-600/50 text-purple-300 border border-purple-500/30 transition cursor-pointer"
                    >
                      Phản hồi cơ sở
                    </button>
                  </div>
                </div>

                {/* Nội dung chi tiết */}
                <p className="text-xs text-slate-300 leading-relaxed bg-slate-900/50 p-3.5 rounded-xl border border-slate-700/50 whitespace-pre-wrap">
                  {fb.content}
                </p>

                {/* Hiển thị ảnh chụp màn hình cơ sở gửi lên */}
                {fb.images && fb.images.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="text-[10px] uppercase font-bold text-slate-400">
                      Ảnh đính kèm ({fb.images.length}):
                    </span>
                    <div className="flex items-center gap-3 overflow-x-auto py-1">
                      {fb.images.map((imgUrl, i) => (
                        <a
                          key={i}
                          href={imgUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="block rounded-xl overflow-hidden border border-slate-700 hover:border-purple-400 transition shrink-0"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={imgUrl}
                            alt={`Ảnh đính kèm ${i + 1}`}
                            className="w-24 h-16 object-cover"
                          />
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                {fb.admin_reply && (
                  <div className="p-3 rounded-xl bg-purple-950/30 border border-purple-900/40 text-xs text-purple-200">
                    <strong className="block text-[10px] uppercase tracking-wider text-purple-400">
                      Phản hồi của TpTeam đã gửi tới trung tâm:
                    </strong>
                    <p className="mt-0.5">{fb.admin_reply}</p>
                  </div>
                )}

                {/* Form phản hồi khi bấm nút */}
                {activeFeedbackReplyId === fb.id && (
                  <div className="p-4 rounded-xl bg-slate-900/90 border border-purple-500/40 space-y-3 animate-in fade-in">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white">
                        Lời nhắn gửi lại trung tâm
                      </span>
                      <button
                        onClick={() => setActiveFeedbackReplyId(null)}
                        className="text-xs text-slate-400 hover:text-white"
                      >
                        Đóng
                      </button>
                    </div>

                    <div>
                      <textarea
                        rows={3}
                        placeholder="Nhập nội dung giải đáp hoặc thông báo phiên bản cập nhật..."
                        value={feedbackReplyText}
                        onChange={(e) => setFeedbackReplyText(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-xl bg-slate-800 border border-slate-700 text-white outline-none resize-none"
                      />
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setActiveFeedbackReplyId(null)}
                        className="px-3 py-1.5 text-xs rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                      >
                        Hủy
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSubmitReply(fb.id)}
                        className="px-4 py-1.5 text-xs font-bold rounded-lg bg-purple-600 hover:bg-purple-500 text-white shadow-xs"
                      >
                        Lưu & Gửi Phản Hồi
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1">
                  <span>Gửi lúc: {fb.created_at}</span>
                  {fb.assigned_at && fb.assignee_name && (
                    <span>
                      Đã nhận: {fb.assigned_at.slice(0, 16).replace("T", " ")} ({fb.assignee_name})
                    </span>
                  )}
                  {fb.completed_at && (
                    <span className="text-emerald-400 font-bold">
                      Xong lúc: {fb.completed_at.slice(0, 16).replace("T", " ")}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
