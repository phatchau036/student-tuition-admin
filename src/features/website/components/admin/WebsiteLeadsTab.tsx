"use client";

import React, { useState } from "react";
import { Inbox, MessageCircle, Phone, Save, Trash2 } from "lucide-react";
import type { SchoolLeadItem, WebsiteLeadStatus } from "@/types/website";
import { LEAD_STATUS_META } from "../websiteTheme";

interface WebsiteLeadsTabProps {
  leads: SchoolLeadItem[];
  saving: boolean;
  onUpdateLead: (id: string, status: WebsiteLeadStatus, adminNote: string) => Promise<void>;
  onDeleteLead: (id: string) => Promise<void>;
}

const LeadRowCard: React.FC<{
  lead: SchoolLeadItem;
  saving: boolean;
  onUpdate: WebsiteLeadsTabProps["onUpdateLead"];
  onDelete: WebsiteLeadsTabProps["onDeleteLead"];
}> = ({ lead, saving, onUpdate, onDelete }) => {
  const [status, setStatus] = useState<WebsiteLeadStatus>(lead.status);
  const [adminNote, setAdminNote] = useState(lead.admin_note);
  const [confirmDel, setConfirmDel] = useState(false);

  const meta = LEAD_STATUS_META[status] || LEAD_STATUS_META.new;
  const cleanPhone = lead.phone.replace(/\D/g, "");

  return (
    <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-sm text-slate-900 dark:text-white">
              {lead.parent_name}
            </span>
            {lead.student_name && (
              <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                (Học viên: {lead.student_name})
              </span>
            )}
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${meta.badgeClass}`}
            >
              {meta.label}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
            <a
              href={`tel:${cleanPhone}`}
              className="inline-flex items-center gap-1 font-mono font-bold text-slate-700 dark:text-slate-200 hover:text-indigo-600"
            >
              <Phone className="w-3 h-3" /> {lead.phone}
            </a>
            {cleanPhone && (
              <a
                href={`https://zalo.me/${cleanPhone}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-bold text-sky-600 dark:text-sky-400 hover:underline"
              >
                <MessageCircle className="w-3 h-3" /> Nhắn Zalo
              </a>
            )}
            {lead.program_interest && <span>• Quan tâm: {lead.program_interest}</span>}
            {lead.branch_name && <span>• Cơ sở: {lead.branch_name}</span>}
          </div>
        </div>
        <span className="text-[11px] font-mono text-slate-400">
          {lead.created_at.slice(0, 16).replace("T", " ")}
        </span>
      </div>

      {lead.note && (
        <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-700 dark:text-slate-300">
          <strong>Lời nhắn khách:</strong> {lead.note}
        </div>
      )}

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as WebsiteLeadStatus)}
          className="px-3 py-1.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
        >
          {Object.entries(LEAD_STATUS_META).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </select>
        <input
          type="text"
          value={adminNote}
          onChange={(e) => setAdminNote(e.target.value)}
          placeholder="Ghi chú tư vấn của lễ tân (VD: Đã hẹn học thử T5 18h)..."
          className="flex-1 px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
        />
        <button
          type="button"
          disabled={saving}
          onClick={() => void onUpdate(lead.id, status, adminNote)}
          className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
        >
          <Save className="w-3.5 h-3.5" /> Lưu
        </button>
        {confirmDel ? (
          <button
            type="button"
            onClick={() => void onDelete(lead.id)}
            className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer"
          >
            Xác nhận xóa
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDel(true)}
            className="p-1.5 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
            title="Xóa đăng ký"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
};

export const WebsiteLeadsTab: React.FC<WebsiteLeadsTabProps> = ({
  leads,
  saving,
  onUpdateLead,
  onDeleteLead,
}) => {
  const [filter, setFilter] = useState<string>("all");
  const filtered = filter === "all" ? leads : leads.filter((l) => l.status === filter);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-black text-slate-900 dark:text-white">
            Khách đăng ký học thử từ Website ({leads.length})
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Mỗi khi có phụ huynh gửi form trên Website, hệ thống tự lưu vào đây và báo chuông Zalo
            Admin (nếu đã kết nối Bot).
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "all", label: `Tất cả (${leads.length})` },
            { id: "new", label: `Mới (${leads.filter((l) => l.status === "new").length})` },
            { id: "contacted", label: "Đã liên hệ" },
            { id: "trial_scheduled", label: "Hẹn học thử" },
            { id: "enrolled", label: "Đã nhập học" },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                filter === f.id
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="py-12 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-400">
          <Inbox className="w-7 h-7 mx-auto mb-2 opacity-40" />
          Chưa có lượt đăng ký tư vấn nào khớp bộ lọc.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((lead) => (
            <LeadRowCard
              key={lead.id}
              lead={lead}
              saving={saving}
              onUpdate={onUpdateLead}
              onDelete={onDeleteLead}
            />
          ))}
        </div>
      )}
    </div>
  );
};
