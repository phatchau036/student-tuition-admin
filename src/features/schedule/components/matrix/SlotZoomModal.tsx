"use client";

import React, { useState } from "react";
import { Student } from "@/lib/types";
import {
  AlertTriangle,
  CalendarDays,
  LayoutGrid,
  Loader2,
  Plus,
  Trash2,
  Users,
  X,
} from "lucide-react";
import {
  ZoomSlotData,
  formatHourLabel,
  formatHourRange,
  getClassAccent,
  getSubjectBadge,
  getSubjectBorderClass,
} from "./matrixTypes";

interface SlotZoomModalProps {
  zoomSlotData: ZoomSlotData;
  canViewTuition: boolean;
  canEditSchedule: boolean;
  canCreateStudent: boolean;
  onClose: () => void;
  onSelectStudent: (student: Student) => void;
  onAddStudentToSlot?: (
    day: string,
    time: string,
    teacherId?: string,
    subjectId?: string,
    classId?: string
  ) => void;
  onRemoveStudentFromSlot?: (payload: {
    student: Student;
    day: string;
    slotHour: string;
    startTime?: string;
    endTime?: string;
    classId?: string;
  }) => Promise<boolean> | boolean | void;
}

export const SlotZoomModal: React.FC<SlotZoomModalProps> = ({
  zoomSlotData,
  canViewTuition,
  canEditSchedule,
  canCreateStudent,
  onClose,
  onSelectStudent,
  onAddStudentToSlot,
  onRemoveStudentFromSlot,
}) => {
  const [confirmRemoveKey, setConfirmRemoveKey] = useState<string | null>(null);
  const [removingKey, setRemovingKey] = useState<string | null>(null);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-5 animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[1400px] max-h-[92vh] bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-200"
      >
        {/* HEADER */}
        <div className="shrink-0 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 dark:border-slate-800 bg-gradient-to-r from-indigo-50 via-white to-white dark:from-indigo-950/40 dark:via-slate-900 dark:to-slate-900 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-md shadow-indigo-600/20 shrink-0">
              <CalendarDays className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[9px] sm:text-[10px] font-black uppercase tracking-[0.14em] text-indigo-600 dark:text-indigo-400">
                Phóng to ca học
              </div>
              <h3 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white truncate leading-tight">
                {zoomSlotData.day}
              </h3>
              <div className="text-[10px] sm:text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                {zoomSlotData.entries.length} học viên ·{" "}
                {zoomSlotData.columns.filter((col) => col.entries.length > 0).length} lớp có học
                viên
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="px-3 sm:px-4 py-1.5 sm:py-2 rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-600/25 border border-indigo-500/60 text-right">
              <div className="text-[8px] sm:text-[9px] font-black uppercase tracking-wider text-indigo-100">
                Giờ học
              </div>
              <div className="font-mono font-black text-xs sm:text-base leading-tight whitespace-nowrap">
                {formatHourRange(zoomSlotData.hour)}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white/80 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 flex items-center justify-center transition cursor-pointer"
              title="Thu gọn ca học (ESC)"
              aria-label="Thu gọn ca học"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* BODY: Các cột dọc tương ứng từng Lớp */}
        <div className="flex-1 min-h-0 overflow-auto p-3 sm:p-5 bg-slate-50/70 dark:bg-slate-950/30">
          {zoomSlotData.columns.length === 0 ? (
            <div className="py-14 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl bg-white dark:bg-slate-900">
              <LayoutGrid className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                Chưa có lớp học nào đang hoạt động
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Tạo lớp học trước để xếp học viên theo cột lớp tại ca này.
              </p>
              {canCreateStudent && onAddStudentToSlot && (
                <button
                  type="button"
                  onClick={() =>
                    onAddStudentToSlot(zoomSlotData.day, formatHourLabel(zoomSlotData.hour))
                  }
                  className="mt-3 px-3.5 py-1.5 text-xs font-bold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white transition inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Thêm học viên vào ca
                </button>
              )}
            </div>
          ) : (
            <div className="flex items-stretch gap-3 w-max min-w-full pb-1">
              {zoomSlotData.columns.map((column) => {
                const accent = getClassAccent(column.color);
                const unpaidCount = canViewTuition
                  ? column.entries.filter(
                      (entry) =>
                        entry.student.status !== "reserved" &&
                        entry.student.payment_status !== "paid"
                    ).length
                  : 0;
                const overdueCount = canViewTuition
                  ? column.entries.filter(
                      (entry) =>
                        entry.student.status !== "reserved" && Boolean(entry.student.is_overdue)
                    ).length
                  : 0;
                const hasCapacity = column.maxStudents > 0;
                const occupiedCount =
                  column.concurrentCount ??
                  column.entries.filter((e) => !e.student.status || e.student.status === "studying")
                    .length;
                const isFull = hasCapacity && occupiedCount >= column.maxStudents;
                const capacityPct = hasCapacity
                  ? Math.min(100, Math.round((occupiedCount / column.maxStudents) * 100))
                  : 0;

                return (
                  <div
                    key={column.id}
                    className="w-[268px] sm:w-[292px] shrink-0 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm flex flex-col overflow-hidden"
                  >
                    <div className={`h-1.5 ${accent.bar}`} />

                    {/* Header cột lớp */}
                    <div
                      className={`p-3 border-b border-slate-100 dark:border-slate-800 ${accent.softBg}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className={`w-2 h-2 rounded-full shrink-0 ${accent.bar}`} />
                            <h4
                              className="font-black text-sm text-slate-900 dark:text-white truncate"
                              title={column.name}
                            >
                              {column.name}
                            </h4>
                          </div>
                          <div className="mt-1 flex items-center gap-1 flex-wrap">
                            {column.subjectName && (
                              <span
                                className={`text-[9.5px] font-bold px-1.5 py-0.2 rounded border ${accent.chip}`}
                              >
                                {column.subjectName}
                              </span>
                            )}
                            {column.room && (
                              <span className="text-[9.5px] font-semibold px-1.5 py-0.2 rounded border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                                P.{column.room}
                              </span>
                            )}
                            {!column.isClass && (
                              <span className="text-[9.5px] font-semibold px-1.5 py-0.2 rounded border border-dashed border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400">
                                Chưa gán lớp
                              </span>
                            )}
                          </div>
                          <div className="mt-1 text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                            GV: {column.teacherName || "Chưa phân công"}
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-black border shrink-0 ${
                            isFull
                              ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800"
                              : accent.chip
                          }`}
                          title={
                            hasCapacity
                              ? `Sĩ số đang học ${occupiedCount}/${column.maxStudents}`
                              : `${occupiedCount} học viên`
                          }
                        >
                          {occupiedCount}
                          {hasCapacity ? `/${column.maxStudents}` : ""}
                        </span>
                      </div>

                      {hasCapacity && (
                        <div className="mt-2 h-1 rounded-full bg-slate-200/80 dark:bg-slate-700/60 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              isFull ? "bg-rose-500" : accent.bar
                            }`}
                            style={{ width: `${capacityPct}%` }}
                          />
                        </div>
                      )}

                      {(unpaidCount > 0 || overdueCount > 0) && (
                        <div className="mt-1.5 flex items-center gap-1 flex-wrap text-[9px] font-bold">
                          {unpaidCount > 0 && (
                            <span className="px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                              {unpaidCount} chưa đóng
                            </span>
                          )}
                          {overdueCount > 0 && (
                            <span className="px-1.5 py-0.2 rounded bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                              {overdueCount} quá hạn
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Danh sách thẻ học viên của đúng lớp này */}
                    <div className="flex-1 p-2 space-y-2 max-h-[46vh] overflow-y-auto scrollbar-thin">
                      {column.entries.length === 0 ? (
                        <div className="py-10 px-2 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50/50 dark:bg-slate-950/20">
                          <Users className="w-5 h-5 mx-auto text-slate-300 dark:text-slate-600 mb-1" />
                          <p className="text-[10.5px] font-semibold text-slate-400 dark:text-slate-500">
                            Chưa có học viên trong ca này
                          </p>
                        </div>
                      ) : (
                        column.entries.map((entry) => {
                          const {
                            student,
                            timeDetail,
                            subjectName,
                            teacherName,
                            isContinuing,
                            startTime,
                            endTime,
                          } = entry;
                          const subjectBadge = getSubjectBadge(subjectName);
                          const isReserved = student.status === "reserved";
                          const isPaid = student.payment_status === "paid";
                          const isOverdue =
                            canViewTuition && !isReserved && Boolean(student.is_overdue);
                          const cardKey = `${column.id}_${student.id}_${
                            isContinuing ? "cont" : "start"
                          }`;
                          const isConfirming = confirmRemoveKey === cardKey;
                          const isRemoving = removingKey === cardKey;

                          return (
                            <div
                              key={cardKey}
                              className={`rounded-xl border border-l-4 p-2 transition ${getSubjectBorderClass(
                                subjectName
                              )} ${
                                isContinuing
                                  ? "bg-amber-50/60 dark:bg-amber-950/20 border-amber-200/90 dark:border-amber-900/60"
                                  : "bg-white dark:bg-slate-800/80 border-slate-200 dark:border-slate-700"
                              }`}
                            >
                              <div className="flex items-start justify-between gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => onSelectStudent(student)}
                                  className="min-w-0 flex-1 text-left cursor-pointer group/card"
                                  title={`Mở hồ sơ ${student.name}`}
                                >
                                  <div className="flex items-center gap-1 min-w-0">
                                    <span
                                      className="font-bold text-[11.5px] text-slate-900 dark:text-white truncate group-hover/card:text-indigo-600 dark:group-hover/card:text-indigo-400 transition-colors"
                                      title={student.name}
                                    >
                                      {student.name}
                                    </span>
                                    {isOverdue && (
                                      <span
                                        className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse shrink-0"
                                        title="Nợ học phí quá hạn"
                                      />
                                    )}
                                  </div>
                                  <div className="mt-1 flex items-center gap-1 flex-wrap">
                                    <span
                                      className={`text-[9px] font-bold px-1.5 py-0.2 rounded ${subjectBadge.bg} ${subjectBadge.text}`}
                                    >
                                      {subjectName}
                                    </span>
                                    <span className="text-[9.5px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                                      • {teacherName || "Chờ gán GV"}
                                    </span>
                                  </div>
                                  <div className="mt-1 flex items-center justify-between gap-1">
                                    <span className="font-mono text-[9px] font-bold text-slate-500 dark:text-slate-400">
                                      {timeDetail || formatHourLabel(zoomSlotData.hour)}
                                    </span>
                                    {isContinuing && (
                                      <span
                                        className="text-[8.5px] font-bold text-amber-700 dark:text-amber-300 bg-amber-100/90 dark:bg-amber-950/70 px-1 py-0.2 rounded border border-amber-300/80 dark:border-amber-700/70"
                                        title={`Học tiếp từ ca trước (${startTime || timeDetail})`}
                                      >
                                        ↳ từ {startTime || timeDetail.split("-")[0]?.trim()}
                                      </span>
                                    )}
                                  </div>
                                </button>

                                {canEditSchedule && onRemoveStudentFromSlot ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setConfirmRemoveKey(isConfirming ? null : cardKey)
                                    }
                                    className={`w-6 h-6 rounded-lg border flex items-center justify-center transition shrink-0 cursor-pointer ${
                                      isConfirming
                                        ? "bg-rose-600 border-rose-600 text-white"
                                        : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-400 hover:text-rose-600 hover:border-rose-300 dark:hover:text-rose-400"
                                    }`}
                                    title="Gỡ học viên khỏi ca học này"
                                    aria-label={`Gỡ ${student.name} khỏi ca`}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                ) : null}
                              </div>

                              <div className="mt-1.5 flex items-center justify-between gap-1">
                                {isReserved ? (
                                  <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800">
                                    ⏸ Bảo lưu
                                  </span>
                                ) : canViewTuition ? (
                                  isPaid ? (
                                    <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
                                      ✓ Đã đóng phí
                                    </span>
                                  ) : isOverdue ? (
                                    <span className="text-[9px] font-black px-1.5 py-0.2 rounded bg-rose-600 text-white">
                                      Nợ quá hạn
                                    </span>
                                  ) : (
                                    <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800">
                                      Cần đóng phí
                                    </span>
                                  )
                                ) : (
                                  <span />
                                )}
                                <span
                                  className="text-[8.5px] font-semibold text-slate-400 dark:text-slate-500 truncate max-w-[110px]"
                                  title={student.phone || ""}
                                >
                                  {student.phone || "---"}
                                </span>
                              </div>

                              {isConfirming && (
                                <div className="mt-2 rounded-lg border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/30 p-1.5 animate-in fade-in duration-150">
                                  <div className="flex items-center gap-1 text-[9.5px] font-bold text-rose-700 dark:text-rose-300">
                                    <AlertTriangle className="w-3 h-3 shrink-0" />
                                    <span>
                                      Gỡ {student.name} khỏi ca {formatHourLabel(zoomSlotData.hour)}
                                      ?
                                    </span>
                                  </div>
                                  <p className="mt-0.5 text-[8.5px] leading-snug text-rose-600/90 dark:text-rose-400/90">
                                    Nếu đây là ca duy nhất, học viên cũng sẽ được gỡ khỏi lớp.
                                  </p>
                                  <div className="mt-1.5 flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => setConfirmRemoveKey(null)}
                                      disabled={isRemoving}
                                      className="flex-1 py-1 rounded-md bg-white dark:bg-slate-800 border border-rose-200 dark:border-rose-900/60 text-[9.5px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition cursor-pointer disabled:opacity-50"
                                    >
                                      Hủy
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isRemoving}
                                      onClick={async () => {
                                        if (!onRemoveStudentFromSlot) return;
                                        setRemovingKey(cardKey);
                                        try {
                                          const result = await onRemoveStudentFromSlot({
                                            student,
                                            day: zoomSlotData.day,
                                            slotHour: formatHourLabel(zoomSlotData.hour),
                                            startTime,
                                            endTime,
                                            classId: student.class_id,
                                          });
                                          if (result !== false) {
                                            setConfirmRemoveKey(null);
                                          }
                                        } finally {
                                          setRemovingKey(null);
                                        }
                                      }}
                                      className="flex-1 py-1 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-[9.5px] font-black flex items-center justify-center gap-1 transition cursor-pointer disabled:opacity-60"
                                    >
                                      {isRemoving ? (
                                        <Loader2 className="w-3 h-3 animate-spin" />
                                      ) : (
                                        <Trash2 className="w-3 h-3" />
                                      )}
                                      <span>{isRemoving ? "Đang gỡ..." : "Xóa"}</span>
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>

                    {canCreateStudent && onAddStudentToSlot && (
                      <div className="p-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/20">
                        <button
                          type="button"
                          disabled={column.isClass && isFull}
                          onClick={() =>
                            onAddStudentToSlot(
                              zoomSlotData.day,
                              formatHourLabel(zoomSlotData.hour),
                              column.teacherId,
                              column.subjectId,
                              column.isClass ? column.id : undefined
                            )
                          }
                          className={`w-full py-2 rounded-xl border border-dashed text-[10.5px] font-black flex items-center justify-center gap-1.5 transition ${
                            column.isClass && isFull
                              ? "border-rose-200 dark:border-rose-900/60 bg-rose-50/60 dark:bg-rose-950/20 text-rose-400 cursor-not-allowed opacity-70"
                              : "border-indigo-300 dark:border-indigo-700/70 bg-indigo-50/70 hover:bg-indigo-100 dark:bg-indigo-950/30 dark:hover:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 active:scale-[0.98] cursor-pointer"
                          }`}
                          title={
                            column.isClass && isFull
                              ? `Ca này của ${column.name} đã đủ sĩ số (${occupiedCount}/${column.maxStudents})`
                              : `Thêm học viên trực tiếp vào ${column.name} tại ca này`
                          }
                        >
                          {column.isClass && isFull ? (
                            <span className="truncate">
                              Đã đầy ca ({occupiedCount}/{column.maxStudents})
                            </span>
                          ) : (
                            <>
                              <Plus className="w-3.5 h-3.5" />
                              <span className="truncate">Thêm học viên vào {column.name}</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* FOOTER tổng kết ca */}
        <div className="shrink-0 px-4 sm:px-6 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-2 flex-wrap">
            <span>
              Tổng{" "}
              <strong className="text-slate-800 dark:text-white">
                {zoomSlotData.entries.length}
              </strong>{" "}
              học viên trong ca
            </span>
            <span className="text-slate-300 dark:text-slate-700">•</span>
            <span>
              <strong className="text-indigo-600 dark:text-indigo-400">
                {zoomSlotData.columns.filter((col) => col.entries.length > 0).length}
              </strong>{" "}
              lớp có học viên
            </span>
            {canViewTuition &&
              zoomSlotData.entries.filter(
                (entry) =>
                  entry.student.status !== "reserved" && entry.student.payment_status !== "paid"
              ).length > 0 && (
                <>
                  <span className="text-slate-300 dark:text-slate-700">•</span>
                  <span className="text-amber-600 dark:text-amber-400 font-bold">
                    {
                      zoomSlotData.entries.filter(
                        (entry) =>
                          entry.student.status !== "reserved" &&
                          entry.student.payment_status !== "paid"
                      ).length
                    }{" "}
                    chưa đóng phí
                  </span>
                </>
              )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 transition cursor-pointer"
          >
            Thu gọn
          </button>
        </div>
      </div>
    </div>
  );
};
