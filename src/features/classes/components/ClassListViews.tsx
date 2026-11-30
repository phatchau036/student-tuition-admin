"use client";

import React from "react";
import { ClassRoom } from "@/lib/types";
import { ClassSummaryMetric, getColorMeta } from "@/features/classes/components/classMetrics";
import { AlertTriangle, Clock, Edit2, Eye, GraduationCap, MapPin, Trash2 } from "lucide-react";

interface ClassListViewsProps {
  items: ClassSummaryMetric[];
  viewMode: "table" | "grid";
  onSelect: (id: string) => void;
  onEdit: (cls: ClassRoom) => void;
  onDelete: (cls: ClassRoom) => void;
}

const SchedulePills: React.FC<{ schedule: string[] }> = ({ schedule }) => {
  if (schedule.length === 0) {
    return <span className="text-[11px] text-slate-400">Chưa đặt giờ mở</span>;
  }
  const visible = schedule.slice(0, 2);
  const extra = schedule.length - visible.length;
  return (
    <div className="flex items-center gap-1 flex-wrap" title={schedule.join(" | ")}>
      {visible.map((txt, idx) => (
        <span
          key={idx}
          className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-900/50"
        >
          {txt}
        </span>
      ))}
      {extra > 0 && (
        <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
          +{extra}
        </span>
      )}
    </div>
  );
};

const TeacherPills: React.FC<{ metric: ClassSummaryMetric }> = ({ metric }) => {
  if (metric.uniqueTeachers.length === 0) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800">
        <AlertTriangle className="w-3 h-3" /> Chưa gán GV
      </span>
    );
  }
  const visible = metric.uniqueTeachers.slice(0, 2);
  const extra = metric.uniqueTeachers.length - visible.length;
  return (
    <div className="flex items-center gap-1 flex-wrap">
      {visible.map((t) => (
        <span
          key={t.key}
          className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold border truncate max-w-[140px] ${
            t.isMissing
              ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800"
              : "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700"
          }`}
          title={t.name}
        >
          {t.name}
        </span>
      ))}
      {extra > 0 && (
        <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
          +{extra}
        </span>
      )}
    </div>
  );
};

const PeakLoadBar: React.FC<{ metric: ClassSummaryMetric; leftLabel: string }> = ({
  metric,
  leftLabel,
}) => {
  const toneText = metric.hasFullShift
    ? "text-rose-600 dark:text-rose-400"
    : metric.hasCrowdedShift
      ? "text-amber-600 dark:text-amber-400"
      : "text-slate-600 dark:text-slate-300";
  const barTone = metric.hasFullShift
    ? "bg-rose-500"
    : metric.hasCrowdedShift
      ? "bg-amber-500"
      : metric.peakPercent > 0
        ? "bg-indigo-600"
        : "bg-transparent";

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
          {leftLabel}
        </span>
        <span className={`font-bold tabular-nums ${toneText}`}>
          {metric.peakCount}/{metric.maxStudents} ({metric.peakPercent}%)
        </span>
      </div>
      <div className="h-1.5 w-full bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
        <div
          style={{ width: `${metric.peakPercent}%` }}
          className={`h-full rounded-full ${barTone}`}
        />
      </div>
    </div>
  );
};

const RowActions: React.FC<{
  cls: ClassRoom;
  showEye?: boolean;
  onSelect: (id: string) => void;
  onEdit: (cls: ClassRoom) => void;
  onDelete: (cls: ClassRoom) => void;
}> = ({ cls, showEye = false, onSelect, onEdit, onDelete }) => (
  <div className="inline-flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
    {showEye && (
      <button
        type="button"
        onClick={() => onSelect(cls.id)}
        title="Xem chi tiết ca dạy & học viên"
        className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-slate-800 transition cursor-pointer"
      >
        <Eye className="w-4 h-4" />
      </button>
    )}
    <button
      type="button"
      onClick={() => onEdit(cls)}
      title="Sửa lớp"
      className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-slate-800 transition cursor-pointer"
    >
      <Edit2 className="w-4 h-4" />
    </button>
    <button
      type="button"
      onClick={() => onDelete(cls)}
      title="Xóa lớp"
      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
    >
      <Trash2 className="w-4 h-4" />
    </button>
  </div>
);

/** Hiển thị danh sách lớp học dạng bảng gọn (desktop), thẻ di động hoặc lưới đa cột. */
export const ClassListViews: React.FC<ClassListViewsProps> = ({
  items,
  viewMode,
  onSelect,
  onEdit,
  onDelete,
}) => {
  if (viewMode === "grid") {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
        {items.map((m) => {
          const colorMeta = getColorMeta(m.cls.color);
          return (
            <div
              key={m.cls.id}
              onClick={() => onSelect(m.cls.id)}
              className="p-4 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-indigo-300 dark:hover:border-slate-700 transition flex flex-col justify-between gap-3 cursor-pointer"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl text-white font-black text-xs flex items-center justify-center shrink-0 ${colorMeta.bg}`}
                    >
                      {m.cls.code || "L"}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h3 className="font-bold text-sm text-slate-900 dark:text-white truncate">
                          {m.cls.name}
                        </h3>
                        {m.cls.status === "closed" && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                            Đóng
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {m.cls.subject_name || "Chưa chọn môn"}
                        {m.cls.room ? ` · ${m.cls.room}` : ""}
                      </div>
                    </div>
                  </div>
                  <RowActions cls={m.cls} onSelect={onSelect} onEdit={onEdit} onDelete={onDelete} />
                </div>
                <div className="flex items-center gap-1.5 text-xs">
                  <Clock className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                  <SchedulePills schedule={m.compactSchedule} />
                </div>
                <div className="flex items-center gap-1.5 text-xs">
                  <GraduationCap className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <TeacherPills metric={m} />
                </div>
              </div>
              <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800">
                <PeakLoadBar
                  metric={m}
                  leftLabel={`${m.studentCount} HS · ${m.shiftCount} ca dạy`}
                />
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <>
      <div className="hidden md:block overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <tr>
              <th className="py-3 px-4">Lớp học</th>
              <th className="py-3 px-3">Bộ môn &amp; Phòng</th>
              <th className="py-3 px-3">Lịch mở cửa</th>
              <th className="py-3 px-3">Giáo viên</th>
              <th className="py-3 px-3">Sĩ số &amp; Tải ca</th>
              <th className="py-3 px-4 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
            {items.map((m) => {
              const colorMeta = getColorMeta(m.cls.color);
              return (
                <tr
                  key={m.cls.id}
                  onClick={() => onSelect(m.cls.id)}
                  className="hover:bg-indigo-50/40 dark:hover:bg-slate-800/50 transition cursor-pointer"
                >
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5 min-w-[180px]">
                      <div
                        className={`w-9 h-9 rounded-xl text-white font-black text-xs flex items-center justify-center shrink-0 ${colorMeta.bg}`}
                      >
                        {m.cls.code || "L"}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-slate-900 dark:text-white truncate max-w-[190px]">
                            {m.cls.name}
                          </span>
                          {m.cls.status === "closed" && (
                            <span className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                              Đóng
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {m.shiftCount} ca dạy
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <div className="space-y-1">
                      {m.cls.subject_name && (
                        <span className="inline-block px-2 py-0.5 rounded-md text-[11px] font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                          {m.cls.subject_name}
                        </span>
                      )}
                      {m.cls.room && (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                          <MapPin className="w-3 h-3 shrink-0" />
                          <span className="truncate max-w-[110px]">{m.cls.room}</span>
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-3 max-w-[230px]">
                    <SchedulePills schedule={m.compactSchedule} />
                  </td>
                  <td className="py-3 px-3 max-w-[220px]">
                    <TeacherPills metric={m} />
                  </td>
                  <td className="py-3 px-3 min-w-[160px]">
                    <PeakLoadBar metric={m} leftLabel={`${m.studentCount} HS`} />
                  </td>
                  <td className="py-3 px-4 text-right">
                    <RowActions
                      cls={m.cls}
                      showEye
                      onSelect={onSelect}
                      onEdit={onEdit}
                      onDelete={onDelete}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="md:hidden space-y-2.5">
        {items.map((m) => {
          const colorMeta = getColorMeta(m.cls.color);
          return (
            <div
              key={m.cls.id}
              onClick={() => onSelect(m.cls.id)}
              className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2.5 cursor-pointer"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-xl text-white font-black text-xs flex items-center justify-center shrink-0 ${colorMeta.bg}`}
                  >
                    {m.cls.code || "L"}
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-slate-900 dark:text-white truncate">
                      {m.cls.name}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {m.cls.subject_name || "Chưa chọn môn"}
                      {m.cls.room ? ` · ${m.cls.room}` : ""} · {m.shiftCount} ca
                    </div>
                  </div>
                </div>
                <RowActions cls={m.cls} onSelect={onSelect} onEdit={onEdit} onDelete={onDelete} />
              </div>
              <SchedulePills schedule={m.compactSchedule} />
              <div className="flex items-center justify-between gap-2 text-xs">
                <TeacherPills metric={m} />
                <span className="font-bold text-slate-700 dark:text-slate-200 tabular-nums shrink-0">
                  {m.peakCount}/{m.maxStudents} HS ({m.peakPercent}%)
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
};
