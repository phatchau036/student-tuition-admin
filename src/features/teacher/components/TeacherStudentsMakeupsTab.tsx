"use client";

import React, { useState } from "react";
import { TeacherStudent, TeacherMakeupItem } from "./teacherTypes";
import {
  Phone,
  Award,
  Clock,
  MessageCircle,
  GraduationCap,
  CalendarCheck,
  Calendar,
  Building2,
} from "lucide-react";

interface TeacherStudentsMakeupsTabProps {
  mode: "all" | "makeups";
  filteredStudents: TeacherStudent[];
  filteredMakeups: TeacherMakeupItem[];
  hasSearchQuery?: boolean;
  onOpenUpgrade: (st: TeacherStudent | TeacherMakeupItem) => void;
}

const MAKEUP_STATUS_META: Record<string, { label: string; badgeClass: string }> = {
  scheduled: {
    label: "Đã xếp lịch",
    badgeClass:
      "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800/60",
  },
  completed: {
    label: "Đã học bù",
    badgeClass:
      "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60",
  },
  pending: {
    label: "Chờ xếp lịch",
    badgeClass:
      "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800/60",
  },
};

function renderContactActions(phone?: string, zaloLink?: string) {
  const digits = phone ? phone.replace(/\D/g, "") : "";
  const resolvedZalo = zaloLink || (digits ? `https://zalo.me/${digits}` : "");

  return (
    <div className="flex items-center justify-end gap-2 pt-0.5 text-xs">
      {resolvedZalo && (
        <a
          href={resolvedZalo}
          target="_blank"
          rel="noreferrer"
          className="min-h-[44px] flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:hover:bg-indigo-900/60 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800/60 font-semibold transition"
        >
          <MessageCircle className="w-3.5 h-3.5" />
          <span>Chat Zalo</span>
        </a>
      )}
      {phone ? (
        <a
          href={`tel:${phone}`}
          className="min-h-[44px] flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/60 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/60 font-semibold transition"
        >
          <Phone className="w-3.5 h-3.5" />
          <span>Gọi Điện</span>
        </a>
      ) : (
        <span className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold px-2.5 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/40">
          Chưa có SĐT
        </span>
      )}
    </div>
  );
}

export const TeacherStudentsMakeupsTab: React.FC<TeacherStudentsMakeupsTabProps> = ({
  mode,
  filteredStudents,
  filteredMakeups,
  hasSearchQuery = false,
  onOpenUpgrade,
}) => {
  const [makeupStatusFilter, setMakeupStatusFilter] = useState<
    "all" | "scheduled" | "pending" | "completed"
  >("all");

  if (mode === "all") {
    return (
      <div className="space-y-3 ui-fade-in">
        {filteredStudents.map((st) => (
          <div
            key={st.id}
            className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs hover:border-indigo-300 dark:hover:border-indigo-700 transition space-y-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                    {st.name}
                  </h3>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60">
                    {st.level_name || "Chưa phân loại"}
                  </span>
                </div>

                <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                    <span>{st.phone || "Chưa có SĐT"}</span>
                  </span>
                  {st.class_name && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 text-[11px] font-semibold border border-emerald-200 dark:border-emerald-800/60">
                      <Building2 className="w-3 h-3" />
                      <span>
                        {st.class_name} {st.class_room ? `(${st.class_room})` : ""}
                      </span>
                    </span>
                  )}
                  {st.available_minutes !== undefined && st.available_minutes > 0 && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200/70 dark:border-amber-800/60 text-[11px] font-semibold">
                      <Clock className="w-3 h-3" />
                      <span>
                        Ví giờ bù: {(st.available_minutes / 60).toFixed(1).replace(".0", "")}h
                      </span>
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onOpenUpgrade(st)}
                className="min-h-[44px] flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/70 text-xs font-semibold transition shrink-0 cursor-pointer"
                title="Cập nhật trình độ / Level"
              >
                <Award className="w-3.5 h-3.5" />
                <span>Đổi Level</span>
              </button>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-800 text-xs space-y-1">
              <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300 font-medium">
                <Clock className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                <span className="font-semibold text-slate-900 dark:text-white">Lịch học:</span>
                <span>
                  {st.schedule_preset_name
                    ? `${st.schedule_preset_name} • ${st.hours_per_week || 3}h/tuần`
                    : `${st.hours_per_week || 3}h/tuần (${st.registered_days || "Chưa chọn ngày"})`}
                </span>
              </div>

              {st.study_time_detail && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 pl-5">
                  {st.study_time_detail}
                </p>
              )}
            </div>

            {renderContactActions(st.phone, st.zalo_link)}
          </div>
        ))}

        {filteredStudents.length === 0 && (
          <div className="py-12 text-center text-slate-400 dark:text-slate-500 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
            <GraduationCap className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
            <p className="text-sm">
              {hasSearchQuery
                ? "Không tìm thấy học sinh phù hợp với từ khóa tìm kiếm."
                : "Chưa có học sinh nào được phân công cho giáo viên này."}
            </p>
          </div>
        )}
      </div>
    );
  }

  const visibleMakeups = filteredMakeups.filter((mk) =>
    makeupStatusFilter === "all" ? true : mk.status === makeupStatusFilter
  );

  const countByStatus = (status: string) =>
    filteredMakeups.filter((mk) => mk.status === status).length;

  return (
    <div className="space-y-3 ui-fade-in">
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
        {(
          [
            { key: "all", label: `Tất cả (${filteredMakeups.length})` },
            { key: "scheduled", label: `Đã xếp lịch (${countByStatus("scheduled")})` },
            { key: "pending", label: `Chờ xếp (${countByStatus("pending")})` },
            { key: "completed", label: `Đã học bù (${countByStatus("completed")})` },
          ] as const
        ).map((pill) => (
          <button
            key={pill.key}
            type="button"
            onClick={() => setMakeupStatusFilter(pill.key)}
            className={`min-h-[44px] px-3.5 py-2 rounded-xl font-semibold whitespace-nowrap transition cursor-pointer ${
              makeupStatusFilter === pill.key
                ? "bg-indigo-600 text-white shadow-xs"
                : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700"
            }`}
          >
            {pill.label}
          </button>
        ))}
      </div>

      {visibleMakeups.map((mk) => {
        const statusMeta = MAKEUP_STATUS_META[mk.status] || MAKEUP_STATUS_META.scheduled;

        return (
          <div
            key={mk.id}
            className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3"
          >
            <div className="flex items-start justify-between gap-2 flex-wrap">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                    {mk.student_name}
                  </h3>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${statusMeta.badgeClass}`}
                  >
                    {statusMeta.label}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    {mk.level_name || "Chưa phân loại"}
                  </span>
                </div>

                <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-1">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                  <span>{mk.student_phone || "Chưa có SĐT"}</span>
                </p>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-900/40 text-xs space-y-1.5">
              <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
                <Calendar className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>Ngày học bù:</span>
                <span className="text-amber-700 dark:text-amber-400 font-bold">
                  {mk.makeup_date
                    ? `${mk.makeup_date}${mk.makeup_time ? ` (${mk.makeup_time})` : ""}`
                    : "Chưa xếp ngày bù"}
                </span>
              </div>

              <div className="text-[11px] text-slate-600 dark:text-slate-400 pl-6 space-y-0.5">
                <p>
                  Bù cho ngày nghỉ:{" "}
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {mk.absence_date}
                  </span>
                </p>
                {mk.absence_reason && <p>Lý do nghỉ: {mk.absence_reason}</p>}
                {mk.note && (
                  <p className="italic text-amber-700 dark:text-amber-300">Ghi chú: {mk.note}</p>
                )}
              </div>
            </div>

            {renderContactActions(mk.student_phone)}
          </div>
        );
      })}

      {visibleMakeups.length === 0 && (
        <div className="py-12 text-center text-slate-400 dark:text-slate-500 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
          <CalendarCheck className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
          <p className="text-sm">
            {hasSearchQuery || makeupStatusFilter !== "all"
              ? "Không tìm thấy lịch học bù nào phù hợp."
              : "Hiện chưa có học sinh nào đăng ký học bù."}
          </p>
        </div>
      )}
    </div>
  );
};
