"use client";

import React, { useState, useEffect } from "react";
import { Student, StudentStatusLog, LessonRecord, DbRow, MonthFormat } from "@/lib/types";
import { formatVND, formatMonthDisplay, getDayNameVi } from "@/lib/tuition";
import { createLogger } from "@/lib/logger";

const log = createLogger("ui/StudentDetailModal");
import {
  Clock,
  MessageSquare,
  History,
  CheckCircle2,
  AlertCircle,
  PauseCircle,
  UserX,
  X,
  CreditCard,
  Calculator,
  Plus,
  Minus,
  BookOpen,
  Star,
  Lock,
  Edit2,
  Receipt,
} from "lucide-react";

interface StudentDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  student: Student | null;
  schoolId?: string;
  selectedMonth: string;
  monthFormat?: MonthFormat;
  onOpenStatusChange: (student: Student) => void;
  onOpenZaloReminder: (student: Student) => void;
  onOpenQuickAudit?: (student: Student) => void;
  onOpenMonthlyOverride?: (student: Student) => void;
  onOpenEdit?: (student: Student) => void;
  onOpenWallet?: (student: Student) => void;
  hasPerm?: (permKey: string) => boolean;
}

export const StudentDetailModal: React.FC<StudentDetailModalProps> = ({
  isOpen,
  onClose,
  student,
  schoolId,
  selectedMonth,
  monthFormat = "vietnamese",
  onOpenStatusChange,
  onOpenZaloReminder,
  onOpenQuickAudit,
  onOpenMonthlyOverride,
  onOpenEdit,
  onOpenWallet,
  hasPerm,
}) => {
  const canViewTuition = !hasPerm || hasPerm("tuition.view");
  const canAuditTuition = !hasPerm || hasPerm("tuition.audit");
  const canOverrideTuition = !hasPerm || hasPerm("tuition.override");
  const canRemindTuition = !hasPerm || hasPerm("tuition.remind");
  const canChangeStatus = !hasPerm || hasPerm("students.status");
  const canEditStudent = !hasPerm || hasPerm("students.edit");
  const canManageMakeups = !hasPerm || hasPerm("makeups.manage");

  /** Headers xác thực cho các API nội bộ (status-logs yêu cầu students.view). */
  const getAuthHeaders = (): Record<string, string> => {
    const token = typeof window !== "undefined" ? localStorage.getItem("admin_token") : null;
    const headers: Record<string, string> = {};
    if (token) headers["Authorization"] = `Bearer ${token}`;
    const sid = schoolId || student?.school_id;
    if (sid) headers["x-school-id"] = sid;
    return headers;
  };

  const [statusLogs, setStatusLogs] = useState<StudentStatusLog[]>([]);
  const [studentLessons, setStudentLessons] = useState<LessonRecord[]>([]);
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);
  const [isLoadingLessons, setIsLoadingLessons] = useState(false);
  const [activeTab, setActiveTab] = useState<"info" | "status_history" | "diary">("info");

  useEffect(() => {
    if (isOpen && student) {
      // eslint-disable-next-line react-hooks/immutability -- Hàm khai báo bằng function (được hoisting) gọi trong effect mount là an toàn; rule báo nhầm thứ tự khai báo.
      loadStudentStatusLogs(student.id);
      // eslint-disable-next-line react-hooks/immutability -- Hàm khai báo bằng function (được hoisting) gọi trong effect mount là an toàn; rule báo nhầm thứ tự khai báo.
      loadStudentLessons(student.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Loader là hàm khai báo trong component, chỉ gọi khi mở modal; thêm vào deps sẽ gây gọi lại vô hạn.
  }, [isOpen, student]);

  async function loadStudentStatusLogs(studentId: string) {
    try {
      setIsLoadingLogs(true);
      const res = await fetch(`/api/status-logs?student_id=${studentId}`, {
        headers: getAuthHeaders(),
      });
      const json = await res.json();
      if (json.success) {
        setStatusLogs(json.data || []);
      }
    } catch (err) {
      log.error("Failed to load status logs:", { error: err });
    } finally {
      setIsLoadingLogs(false);
    }
  }

  async function loadStudentLessons(studentId: string) {
    try {
      setIsLoadingLessons(true);
      const res = await fetch(`/api/status-logs?type=lessons&student_id=${studentId}`, {
        headers: getAuthHeaders(),
      });
      const json = await res.json();
      if (json.success) {
        setStudentLessons(json.data || []);
      }
    } catch (err) {
      log.error("Failed to load student lessons:", { error: err });
    } finally {
      setIsLoadingLessons(false);
    }
  }

  if (!isOpen || !student) return null;

  const status = student.status || "studying";
  const isPaid = student.payment_status === "paid";

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto font-sans"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl w-full max-w-2xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden ui-scale-in">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-950/40">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold text-base shrink-0">
              {student.name ? student.name.trim().charAt(0).toUpperCase() : "H"}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight truncate">
                  {student.name}
                </h3>
                {status === "studying" ? (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                    Đang học
                  </span>
                ) : status === "reserved" ? (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                    Bảo lưu
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                    Nghỉ học
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-2">
                <span>SĐT: {student.phone || "Chưa cập nhật"}</span>
                <span>•</span>
                <span>{student.level_name || "Chưa phân loại"}</span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {canEditStudent && onOpenEdit && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenEdit(student);
                }}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Chỉnh sửa</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/20 px-6 py-2 gap-2 text-xs font-bold overflow-x-auto scrollbar-none">
          <button
            type="button"
            onClick={() => setActiveTab("info")}
            className={`px-3 py-1.5 rounded-xl transition shrink-0 cursor-pointer ${
              activeTab === "info"
                ? "bg-indigo-600 text-white shadow-2xs"
                : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            Thông Tin, Học Phí &amp; Lịch
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("status_history")}
            className={`px-3 py-1.5 rounded-xl transition flex items-center gap-1.5 shrink-0 cursor-pointer ${
              activeTab === "status_history"
                ? "bg-indigo-600 text-white shadow-2xs"
                : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Lịch Sử Nghỉ / Bảo Lưu ({statusLogs.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("diary")}
            className={`px-3 py-1.5 rounded-xl transition flex items-center gap-1.5 shrink-0 cursor-pointer ${
              activeTab === "diary"
                ? "bg-indigo-600 text-white shadow-2xs"
                : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Nhật Ký Học Tập ({studentLessons.length})</span>
          </button>
        </div>

        {/* Body content */}
        <div className="p-6 overflow-y-auto flex-1 space-y-5">
          {activeTab === "info" && (
            <div className="space-y-4">
              {status === "reserved" && (
                <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs space-y-1">
                  <span className="font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                    <PauseCircle className="w-4 h-4 text-amber-600" />
                    Học sinh đang BẢO LƯU từ {student.status_date || "chưa ghi nhận"}
                  </span>
                  <p className="text-amber-900 dark:text-amber-200 font-semibold">
                    Dự kiến học lại: {student.expected_return_date || "Chưa xác định"}
                  </p>
                  {student.status_note && (
                    <p className="text-slate-600 dark:text-slate-400 italic">
                      &ldquo;{student.status_note}&rdquo;
                    </p>
                  )}
                </div>
              )}

              {status === "dropped" && (
                <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs space-y-1">
                  <span className="font-bold text-rose-800 dark:text-rose-300 flex items-center gap-1.5">
                    <UserX className="w-4 h-4 text-rose-600" />
                    Học sinh đã NGHỈ HỌC từ {student.status_date || "chưa ghi nhận"}
                  </span>
                  {student.status_note && (
                    <p className="text-slate-600 dark:text-slate-400 italic">
                      &ldquo;{student.status_note}&rdquo;
                    </p>
                  )}
                </div>
              )}

              {/* Tuition & Billing Box */}
              <div className="p-4.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-950/50 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <CreditCard className="w-4 h-4 text-indigo-600" />
                    Học Phí & Đối Soát ({formatMonthDisplay(selectedMonth, monthFormat)})
                  </span>
                  <span className="text-xs font-extrabold text-indigo-600">
                    {student.tuition_package_name
                      ? `Gói: ${student.tuition_package_name}`
                      : "Gói chuẩn"}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div
                    className={`p-3 bg-white dark:bg-slate-900 rounded-xl border ${student.is_overdue ? "border-rose-300 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/20" : "border-slate-200 dark:border-slate-700/70"}`}
                  >
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">
                      Số tiền cần đóng
                    </span>
                    <span
                      className={`text-lg font-black mt-0.5 block ${
                        isPaid &&
                        !(student.previous_debt_amount && student.previous_debt_amount > 0)
                          ? "text-emerald-600 dark:text-emerald-400"
                          : student.is_overdue
                            ? "text-rose-600 dark:text-rose-400"
                            : "text-slate-900 dark:text-white"
                      }`}
                    >
                      {!canViewTuition ? (
                        <span className="font-mono tracking-widest text-slate-400">•••••• đ</span>
                      ) : isPaid &&
                        !(student.previous_debt_amount && student.previous_debt_amount > 0) ? (
                        "0 đ"
                      ) : student.total_tuition_due !== undefined ? (
                        formatVND(student.total_tuition_due)
                      ) : (
                        formatVND(student.current_tuition)
                      )}
                    </span>
                    {!canViewTuition ? null : isPaid &&
                      !(student.previous_debt_amount && student.previous_debt_amount > 0) ? (
                      <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold block mt-0.5">
                        * Kỳ này đã hoàn tất thanh toán
                      </span>
                    ) : student.is_overdue && student.previous_debt_amount ? (
                      <span className="text-[10px] text-rose-600 dark:text-rose-400 font-bold block mt-0.5">
                        {isPaid
                          ? `* Còn nợ cũ: +${formatVND(student.previous_debt_amount)} (${student.unpaid_months_count} tháng trước)`
                          : `* Bao gồm nợ cũ: +${formatVND(student.previous_debt_amount)} (Nợ ${student.unpaid_months_count} tháng)`}
                      </span>
                    ) : student.monthly_override ? (
                      <span className="text-[10px] text-amber-600 font-bold block mt-1">
                        * Đã điều chỉnh riêng tháng này
                      </span>
                    ) : null}
                  </div>

                  <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700/70 flex flex-col justify-between">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">
                        Trạng thái công nợ
                      </span>
                      {isPaid &&
                      student.previous_debt_amount &&
                      student.previous_debt_amount > 0 ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-black bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 mt-1">
                          <AlertCircle className="w-3.5 h-3.5" /> Đã đóng kỳ này • Còn nợ cũ
                        </span>
                      ) : isPaid ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-black bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 mt-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Đã đóng học phí
                        </span>
                      ) : student.is_overdue ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-black bg-rose-600 text-white mt-1 shadow-xs animate-pulse">
                          <AlertCircle className="w-3.5 h-3.5" /> NỢ QUÁ HẠN (
                          {student.unpaid_months_count} THÁNG)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-black bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 mt-1">
                          <AlertCircle className="w-3.5 h-3.5" /> Cần đóng tiền
                        </span>
                      )}
                    </div>
                    {student.payment_period_desc && (
                      <span className="text-[10px] text-slate-400 font-mono mt-1">
                        {student.payment_period_desc}
                      </span>
                    )}
                  </div>
                </div>

                {/* BẢNG KÊ CẤU THÀNH HỌC PHÍ CHI TIẾT (TỰ ĐỘNG CỘNG / TRỪ CÁC KHOẢN) */}
                {!canViewTuition ? (
                  <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-1">
                    <Lock className="w-5 h-5 text-slate-400 mx-auto" />
                    <p className="text-xs font-bold text-slate-600 dark:text-slate-400">
                      Chi tiết cấu thành học phí đã được bảo mật
                    </p>
                    <p className="text-[10px] text-slate-400">
                      Tài khoản của bạn không có quyền xem thông tin học phí &amp; doanh thu.
                    </p>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-indigo-100 dark:border-indigo-950/60 space-y-2">
                    <div className="flex items-center justify-between text-xs font-extrabold text-slate-800 dark:text-slate-200 pb-1 border-b border-slate-100 dark:border-slate-800">
                      <span className="flex items-center gap-1.5 text-indigo-600 dark:text-indigo-400">
                        <Calculator className="w-3.5 h-3.5" />
                        Chi tiết cấu thành học phí:
                      </span>
                      <span className="font-mono text-[11px] text-slate-400">
                        = {formatVND(student.current_tuition)}
                      </span>
                    </div>

                    <div className="space-y-1 text-xs">
                      {/* 1. Học phí gốc (Gói hoặc Base) */}
                      <div className="flex items-center justify-between py-0.5">
                        <span className="text-slate-600 dark:text-slate-400 flex items-center gap-1">
                          •{" "}
                          {student.tuition_package_name
                            ? `Gói học phí (${student.tuition_package_name})`
                            : "Mức học phí cơ bản"}
                          :
                        </span>
                        <span className="font-mono font-bold text-slate-900 dark:text-white">
                          {formatVND(
                            student.tuition_base_amount ??
                              (student.standard_tuition !== undefined
                                ? student.standard_tuition - (student.level_surcharge || 0)
                                : 1000000)
                          )}
                        </span>
                      </div>

                      {/* 2. Phụ thu level (nếu có) */}
                      {student.level_surcharge && student.level_surcharge > 0 ? (
                        <div className="flex items-center justify-between py-0.5 text-emerald-600 dark:text-emerald-400">
                          <span className="flex items-center gap-1 font-semibold">
                            <Plus className="w-3 h-3 stroke-[2.5]" /> Phụ thu level (
                            {student.level_name || "Trình độ"}
                            {student.level_surcharge_type === "percent" &&
                            student.level_surcharge_raw
                              ? ` · +${student.level_surcharge_raw}%`
                              : ""}
                            ):
                          </span>
                          <span className="font-mono font-black">
                            +{formatVND(student.level_surcharge)}
                          </span>
                        </div>
                      ) : null}

                      {/* 3. Chiết khấu giảm giá (nếu có) */}
                      {student.is_discount_enabled && student.discount_percent > 0 ? (
                        <div className="flex items-center justify-between py-0.5 text-amber-600 dark:text-amber-400">
                          <span className="flex items-center gap-1 font-semibold">
                            <Minus className="w-3 h-3 stroke-[2.5]" /> Chiết khấu riêng (-
                            {student.discount_percent}%
                            {student.discount_reason ? ` • ${student.discount_reason}` : ""}):
                          </span>
                          <span className="font-mono font-black">
                            -
                            {formatVND(
                              student.tuition_discount_amount ||
                                Math.round(
                                  ((student.tuition_base_amount || 1000000) +
                                    (student.level_surcharge || 0)) *
                                    (student.discount_percent / 100)
                                )
                            )}
                          </span>
                        </div>
                      ) : null}

                      {/* 4. Điều chỉnh riêng tháng này (nếu có override) */}
                      {student.monthly_override &&
                        (() => {
                          let items: DbRow[] = [];
                          try {
                            const parsed = JSON.parse(student.monthly_override.items_json || "[]");
                            if (Array.isArray(parsed)) items = parsed;
                          } catch (err) {
                            log.debug(
                              "Bỏ qua lỗi không ảnh hưởng luồng chính (StudentDetailModal)",
                              { error: err }
                            );
                          }
                          const ovNote = student.monthly_override.note?.trim() || "";
                          if (items.length > 0) {
                            const autoNote = items
                              .map(
                                (i: DbRow) =>
                                  `${i.type === "add" ? "+" : "-"}${formatVND(Number(i.amount) || 0)} (${String(i.name || "")})`
                              )
                              .join(", ");
                            const showExtraNote = Boolean(ovNote && ovNote !== autoNote);
                            return (
                              <>
                                {items.map((it: DbRow) => (
                                  <div
                                    key={it.id}
                                    className={`flex items-center justify-between py-0.5 ${
                                      it.type === "add"
                                        ? "text-indigo-600 dark:text-indigo-400"
                                        : "text-rose-600 dark:text-rose-400"
                                    }`}
                                  >
                                    <span className="flex items-center gap-1 font-semibold">
                                      {it.type === "add" ? (
                                        <Plus className="w-3 h-3" />
                                      ) : (
                                        <Minus className="w-3 h-3" />
                                      )}
                                      Điều chỉnh tháng ({it.name}):
                                    </span>
                                    <span className="font-mono font-black">
                                      {it.type === "add" ? "+" : "-"}
                                      {formatVND(it.amount)}
                                    </span>
                                  </div>
                                ))}
                                {showExtraNote && (
                                  <div className="text-[11px] italic text-amber-600 dark:text-amber-400 pl-4">
                                    Ghi chú: {ovNote}
                                  </div>
                                )}
                              </>
                            );
                          }
                          const monthlyBase =
                            student.monthly_standard_tuition ?? student.standard_tuition ?? 0;
                          const diff = student.monthly_override.amount - monthlyBase;
                          return (
                            <div
                              className={`flex items-center justify-between py-0.5 ${
                                diff >= 0
                                  ? "text-indigo-600 dark:text-indigo-400"
                                  : "text-rose-600 dark:text-rose-400"
                              }`}
                            >
                              <span className="flex items-center gap-1 font-semibold">
                                {diff >= 0 ? (
                                  <Plus className="w-3 h-3" />
                                ) : (
                                  <Minus className="w-3 h-3" />
                                )}
                                Điều chỉnh tháng ({ovNote || "Tùy chỉnh riêng"}):
                              </span>
                              <span className="font-mono font-black">
                                {diff >= 0 ? "+" : "-"}
                                {formatVND(Math.abs(diff))}
                              </span>
                            </div>
                          );
                        })()}

                      {isPaid &&
                      student.previous_debt_amount &&
                      student.previous_debt_amount > 0 ? (
                        <div className="flex items-center justify-between py-0.5 text-emerald-600 dark:text-emerald-400">
                          <span className="flex items-center gap-1 font-semibold">
                            <CheckCircle2 className="w-3 h-3" /> Đã thanh toán kỳ này:
                          </span>
                          <span className="font-mono font-black">
                            -{formatVND(student.current_tuition)}
                          </span>
                        </div>
                      ) : null}

                      {/* 5. Nợ cũ cộng dồn (nếu có) */}
                      {student.is_overdue && student.previous_debt_amount ? (
                        <div className="flex items-center justify-between py-0.5 text-rose-600 dark:text-rose-400 pt-1 border-t border-dashed border-rose-200 dark:border-rose-900/60">
                          <span className="flex items-center gap-1 font-extrabold">
                            <AlertCircle className="w-3 h-3" /> Nợ cũ tích lũy (
                            {student.payment_status === "paid"
                              ? student.unpaid_months_count || 1
                              : Math.max(1, (student.unpaid_months_count || 1) - 1)}{" "}
                            tháng):
                          </span>
                          <span className="font-mono font-black">
                            +{formatVND(student.previous_debt_amount)}
                          </span>
                        </div>
                      ) : null}

                      {/* Tổng kết dòng tính toán */}
                      <div className="pt-1.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                        <span className="text-[11px] font-extrabold uppercase text-slate-500">
                          {isPaid &&
                          !(student.previous_debt_amount && student.previous_debt_amount > 0)
                            ? "Còn phải nộp kỳ này:"
                            : student.total_tuition_due
                              ? "Tổng thực thu cần đóng:"
                              : "Học phí tháng này:"}
                        </span>
                        <span className="text-sm font-black text-indigo-600 dark:text-indigo-400 font-mono">
                          {isPaid &&
                          !(student.previous_debt_amount && student.previous_debt_amount > 0)
                            ? "0 đ (Đã hoàn tất)"
                            : formatVND(student.total_tuition_due ?? student.current_tuition)}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {(canAuditTuition || canOverrideTuition || canRemindTuition) && (
                  <div className="pt-2 flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap">
                      {canAuditTuition && onOpenQuickAudit && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenQuickAudit(student);
                          }}
                          className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white transition flex items-center gap-1.5 cursor-pointer"
                        >
                          <Receipt className="w-3.5 h-3.5" />
                          <span>
                            {isPaid ? "Xem / Cập nhật thu phí" : "Thu học phí & Xuất biên lai"}
                          </span>
                        </button>
                      )}
                      {canOverrideTuition && onOpenMonthlyOverride && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenMonthlyOverride(student);
                          }}
                          className="px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition cursor-pointer"
                        >
                          Điều chỉnh tháng này
                        </button>
                      )}
                    </div>

                    {canRemindTuition && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenZaloReminder(student);
                        }}
                        className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                        <span>Nhắc học phí Zalo</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Quỹ Giờ Học Bù nhỏ gọn */}
              <div className="p-3.5 rounded-2xl bg-linear-to-br from-indigo-600 to-indigo-700 text-white shadow-sm shadow-indigo-600/20 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                    <Clock className="w-4 h-4 text-indigo-100" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-200">
                      Quỹ Giờ Học Bù Khả Dụng
                    </p>
                    <p className="text-lg font-black leading-tight">
                      {(() => {
                        const avail = Number(student.available_minutes ?? 0);
                        const abs = Math.abs(avail);
                        const h = Math.floor(abs / 60);
                        const m = abs % 60;
                        const label =
                          avail === 0
                            ? "0 giờ"
                            : h > 0
                              ? `${h}h${m > 0 ? String(m).padStart(2, "0") : ""}`
                              : `${m} phút`;
                        return `${avail < 0 ? "-" : ""}${label}`;
                      })()}
                    </p>
                  </div>
                </div>
                {canManageMakeups && onOpenWallet && (
                  <button
                    type="button"
                    onClick={() => onOpenWallet(student)}
                    className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-md text-white transition cursor-pointer shrink-0 border border-white/20"
                  >
                    Báo nghỉ &amp; Học bù →
                  </button>
                )}
              </div>

              {/* General info list */}
              <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 space-y-2.5 text-xs">
                <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-400 font-medium">Môn học đào tạo:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {student.subject_name || "Chưa phân môn"}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-400 font-medium">Ngày đăng ký học:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {student.start_date || "Chưa ghi nhận"}
                  </span>
                </div>
                <div className="flex justify-between items-start gap-2 py-1 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-400 font-medium shrink-0">Lớp học tham gia:</span>
                  <div className="text-right space-y-1">
                    <span className="font-bold text-emerald-600 dark:text-emerald-400 block">
                      {student.class_name
                        ? `${student.class_name} ${student.class_room ? `(${student.class_room})` : ""}`
                        : "Chưa gán lớp"}
                    </span>
                    {student.extra_class_summary && student.extra_class_summary.length > 0 && (
                      <div className="flex flex-wrap justify-end gap-1">
                        {student.extra_class_summary.map((ex) => (
                          <span
                            key={ex.class_id}
                            className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800"
                          >
                            +{ex.class_name} ({ex.days.join(", ")})
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-400 font-medium">Giáo viên phụ trách theo ca:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {student.teacher_name || "Chưa gán giáo viên"}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-400 font-medium">Thời lượng hàng tuần:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {student.hours_per_week ?? 0} tiếng / tuần ({student.sessions_per_week ?? 0}{" "}
                    buổi)
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-400 font-medium">Kiểu lịch học:</span>
                  <span className="font-bold text-indigo-600 dark:text-indigo-400 text-right">
                    {student.schedule_preset_name || student.registered_days || "Chưa chọn kiểu"}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-400 font-medium">Lịch học hàng tuần:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200 text-right">
                    {student.registered_days || "Chưa chọn ngày"}
                  </span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-400 font-medium">Chi tiết ca học:</span>
                  <span className="font-mono text-slate-700 dark:text-slate-300 text-right max-w-xs">
                    {student.study_time_detail || "Linh hoạt"}
                  </span>
                </div>
              </div>
            </div>
          )}

          {activeTab === "status_history" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between pb-1">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Lịch sử thay đổi trạng thái học tập
                </span>
              </div>

              {isLoadingLogs ? (
                <div className="py-12 text-center text-xs text-slate-400">Đang tải lịch sử...</div>
              ) : statusLogs.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
                  Chưa có lịch sử bảo lưu hay nghỉ học nào cho học sinh này.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {statusLogs.map((log) => {
                    let badge = "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300";
                    let label = "Bảo Lưu";
                    if (log.action_type === "drop") {
                      badge = "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300";
                      label = "Nghỉ Học";
                    } else if (log.action_type === "resume") {
                      badge =
                        "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300";
                      label = "Học Tiếp";
                    }

                    return (
                      <div
                        key={log.id}
                        className="p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div className="flex items-start gap-2.5">
                          <span
                            className={`px-2 py-0.5 rounded-lg text-[10px] font-black uppercase shrink-0 ${badge}`}
                          >
                            {label}
                          </span>
                          <div>
                            <p className="font-semibold text-slate-800 dark:text-slate-200">
                              Ngày áp dụng: <strong>{log.effective_date}</strong>
                              {log.return_date && (
                                <span className="text-amber-600 dark:text-amber-400 ml-2 font-bold">
                                  (Dự kiến học lại: {log.return_date})
                                </span>
                              )}
                            </p>
                            {log.reason && (
                              <p className="text-slate-500 italic mt-0.5">
                                &ldquo;{log.reason}&rdquo;
                              </p>
                            )}
                          </div>
                        </div>

                        <span className="font-mono text-[11px] text-slate-400 shrink-0">
                          {log.logged_at}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === "diary" && (
            <div className="space-y-3">
              <div className="p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-800/60 flex items-center justify-between">
                <div>
                  <h4 className="text-xs sm:text-sm font-black text-indigo-950 dark:text-indigo-200 flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4 text-indigo-600" />
                    <span>Nhật Ký Buổi Học &amp; Đánh Giá Của Thầy Cô</span>
                  </h4>
                  <p className="text-[11px] text-indigo-700 dark:text-indigo-300">
                    Ghi nhận từ các buổi điểm danh và nhận xét thực tế trên lớp
                  </p>
                </div>
                <span className="text-xs font-bold px-2.5 py-1 rounded-xl bg-white dark:bg-slate-800 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-700 shadow-2xs">
                  {studentLessons.length} buổi đã học
                </span>
              </div>

              {isLoadingLessons ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  Đang tải nhật ký buổi học...
                </div>
              ) : studentLessons.length === 0 ? (
                <div className="py-10 text-center text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl space-y-1">
                  <BookOpen className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
                  <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Chưa có nhật ký buổi học nào được ghi nhận
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Khi giáo viên thực hiện điểm danh và gửi nhận xét tại Cổng Giáo Viên, nhật ký sẽ
                    tự động hiển thị tại đây.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {studentLessons.map((les) => {
                    const dayName = getDayNameVi(les.date);
                    const [ly, lm, ld] = les.date.split("-");

                    return (
                      <div
                        key={les.id}
                        className="p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-950/40 border border-slate-200/80 dark:border-slate-800 space-y-2.5 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2 border-b border-slate-200/60 dark:border-slate-800 pb-2">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <strong className="text-slate-900 dark:text-white">
                                {dayName}, {ld}/{lm}/{ly}
                              </strong>
                              <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                ⏰ {les.start_time} (
                                {les.actual_minutes || les.planned_minutes || 90}p)
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              Giáo viên: <strong>{les.teacher_name || "Giáo viên"}</strong>
                              {les.class_name && ` • Lớp: ${les.class_name}`}
                            </p>
                          </div>

                          <div className="text-right space-y-1 shrink-0">
                            {les.status === "attended" ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                                <CheckCircle2 className="w-3 h-3" /> Có mặt
                              </span>
                            ) : les.status === "absent_excused" ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                                <Clock className="w-3 h-3" /> Vắng có phép
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300">
                                <X className="w-3 h-3" /> Không phép
                              </span>
                            )}

                            {les.rating && les.status === "attended" && (
                              <div className="flex items-center justify-end gap-0.5">
                                {[1, 2, 3, 4, 5].map((s) => (
                                  <Star
                                    key={s}
                                    className={`w-3 h-3 ${
                                      s <= (les.rating || 5)
                                        ? "text-amber-400 fill-amber-400"
                                        : "text-slate-300 dark:text-slate-700"
                                    }`}
                                  />
                                ))}
                              </div>
                            )}
                          </div>
                        </div>

                        {les.teacher_notes && (
                          <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-[11px]">
                            <span className="font-bold text-indigo-600 dark:text-indigo-400 block mb-0.5">
                              Nhận xét của giáo viên:
                            </span>
                            <p className="italic text-slate-700 dark:text-slate-300 leading-relaxed">
                              &ldquo;{les.teacher_notes}&rdquo;
                            </p>
                          </div>
                        )}

                        {les.homework && (
                          <div className="p-2.5 rounded-xl bg-amber-50/60 dark:bg-amber-950/40 border border-amber-200/60 dark:border-amber-900/50 text-[11px]">
                            <span className="font-bold text-amber-800 dark:text-amber-300 block mb-0.5">
                              Bài tập về nhà:
                            </span>
                            <p className="text-slate-800 dark:text-slate-200 leading-relaxed font-medium">
                              {les.homework}
                            </p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-950/40">
          <div>
            {canChangeStatus && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenStatusChange(student);
                }}
                className="px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition cursor-pointer"
              >
                Đổi trạng thái học
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 rounded-xl hover:bg-slate-200/60 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
