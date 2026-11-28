"use client";

import React from "react";
import { KeyRound, Sparkles, RefreshCw, Copy, Trash2, AlertCircle, Check } from "lucide-react";
import { generateRandomPassword } from "@/lib/credentialGen";
import { SystemSchool, SystemSchoolAdmin } from "./systemTypes";

interface AdminAccountModalsProps {
  schools: SystemSchool[];
  // Create admin modal
  isCreateOpen: boolean;
  selectedSchoolId: string;
  adminFullName: string;
  adminUsername: string;
  adminPassword: string;
  isSubmittingAdmin: boolean;
  onSelectSchool: (schoolId: string) => void;
  onChangeFullName: (val: string) => void;
  onChangeUsername: (val: string) => void;
  onChangePassword: (val: string) => void;
  onRegenerateUsername: () => void;
  onGenerateOnlyPassword: () => void;
  onCopyToClipboard: (text: string, label?: string) => void;
  onCloseCreate: () => void;
  onSubmitCreate: (e: React.FormEvent) => void;
  // Delete admin modal
  adminToDelete: SystemSchoolAdmin | null;
  isDeletingAdmin: boolean;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
  // Reset password modal
  adminToResetPass: SystemSchoolAdmin | null;
  resetAdminNewPass: string;
  isResettingAdminPass: boolean;
  onChangeResetPass: (val: string) => void;
  onCancelResetPass: () => void;
  onSubmitResetPass: (e: React.FormEvent) => void;
}

/** Bộ modal cấp tài khoản, xóa và đổi mật khẩu Admin cơ sở (/he-thong). */
export function AdminAccountModals({
  schools,
  isCreateOpen,
  selectedSchoolId,
  adminFullName,
  adminUsername,
  adminPassword,
  isSubmittingAdmin,
  onSelectSchool,
  onChangeFullName,
  onChangeUsername,
  onChangePassword,
  onRegenerateUsername,
  onGenerateOnlyPassword,
  onCopyToClipboard,
  onCloseCreate,
  onSubmitCreate,
  adminToDelete,
  isDeletingAdmin,
  onCancelDelete,
  onConfirmDelete,
  adminToResetPass,
  resetAdminNewPass,
  isResettingAdminPass,
  onChangeResetPass,
  onCancelResetPass,
  onSubmitResetPass,
}: AdminAccountModalsProps) {
  return (
    <>
      {/* Modal: Cấp Tài Khoản Admin Với Bộ Sinh Thông Minh */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-in fade-in">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-lg p-6 space-y-5 shadow-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400 flex items-center justify-center">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    Cấp Tài Khoản Quản Trị Viên (Admin)
                  </h3>
                  <p className="text-xs text-slate-400">
                    Tự động sinh tài khoản & mật khẩu 10 ký tự mạnh
                  </p>
                </div>
              </div>
              <button
                onClick={onCloseCreate}
                className="text-slate-400 hover:text-white text-lg font-bold"
              >
                ✕
              </button>
            </div>

            {/* Thông tin tự động sinh theo trường đã chọn */}
            <div className="p-4 rounded-2xl bg-purple-950/40 border border-purple-800/60 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-purple-300 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-purple-400" />
                  Hệ Thống Đã Tự Động Thiết Lập Tài Khoản & Mật Khẩu
                </span>
                <span className="px-2 py-0.5 rounded text-[11px] font-black uppercase bg-amber-500 text-slate-950">
                  👑 Chủ Cơ Sở (Toàn quyền)
                </span>
              </div>
              <p className="text-[11px] text-purple-200/80 leading-relaxed">
                Tài khoản và mật khẩu 10 ký tự mạnh đã được sinh sẵn theo thông tin trường. Tài
                khoản được cấp với tư cách <strong>Chủ Cơ Sở (Toàn quyền quản trị)</strong>. Bạn chỉ
                việc bấm <strong>&quot;Cấp Tài Khoản Admin&quot;</strong> bên dưới là hoàn tất!
              </p>
            </div>

            <form onSubmit={onSubmitCreate} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Trường phân công *
                </label>
                <select
                  required
                  value={selectedSchoolId}
                  onChange={(e) => onSelectSchool(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-hidden focus:ring-2 focus:ring-purple-500"
                >
                  {schools.map((s) => (
                    <option key={s.id} value={s.id}>
                      [{s.code}] {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Họ tên quản trị viên *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Họ và tên người quản lý"
                  value={adminFullName}
                  onChange={(e) => onChangeFullName(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-hidden focus:ring-2 focus:ring-purple-500"
                />
              </div>

              {/* Tên đăng nhập */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-300">
                    Tên đăng nhập (Username) *
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onRegenerateUsername}
                      className="text-[11px] text-purple-400 hover:text-purple-300 flex items-center gap-1"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Sinh lại theo trường</span>
                    </button>
                    {adminUsername && (
                      <button
                        type="button"
                        onClick={() => onCopyToClipboard(adminUsername, "tên đăng nhập")}
                        className="text-[11px] text-purple-400 hover:text-purple-300 flex items-center gap-1"
                      >
                        <Copy className="w-3 h-3" />
                        <span>Copy username</span>
                      </button>
                    )}
                  </div>
                </div>
                <input
                  type="text"
                  required
                  placeholder="Tên tài khoản quản trị"
                  value={adminUsername}
                  onChange={(e) => onChangeUsername(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono uppercase rounded-xl bg-slate-800 border border-slate-700 text-purple-300 font-bold focus:outline-hidden focus:ring-2 focus:ring-purple-500"
                />
              </div>

              {/* Mật khẩu 10 ký tự */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-300">
                    Mật khẩu khởi tạo (10 ký tự mạnh) *
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onGenerateOnlyPassword}
                      className="text-[11px] text-purple-400 hover:text-purple-300 flex items-center gap-1"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Đổi mật khẩu khác</span>
                    </button>
                    {adminPassword && (
                      <button
                        type="button"
                        onClick={() => onCopyToClipboard(adminPassword, "mật khẩu")}
                        className="text-[11px] text-amber-400 hover:text-amber-300 flex items-center gap-1 font-bold"
                      >
                        <Copy className="w-3 h-3" />
                        <span>Copy mật khẩu</span>
                      </button>
                    )}
                  </div>
                </div>
                <div className="relative">
                  <input
                    type="text"
                    required
                    placeholder="Mật khẩu bảo mật"
                    value={adminPassword}
                    onChange={(e) => onChangePassword(e.target.value)}
                    className="w-full pl-3 pr-20 py-2 text-sm font-mono rounded-xl bg-slate-800 border border-slate-700 text-amber-300 font-bold focus:outline-hidden focus:ring-2 focus:ring-purple-500"
                  />
                  {adminPassword && (
                    <button
                      type="button"
                      onClick={() => onCopyToClipboard(adminPassword, "mật khẩu")}
                      className="absolute right-2 top-1.5 px-2 py-1 rounded bg-amber-500/20 text-amber-300 text-xs font-bold hover:bg-amber-500/30 transition flex items-center gap-1"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </button>
                  )}
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  Mật khẩu gồm 10 ký tự ngẫu nhiên (chữ hoa, chữ thường, số, ký tự đặc biệt). Bạn
                  chỉ việc bấm Copy để gửi cho quản trị cơ sở!
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={onCloseCreate}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingAdmin}
                  className="px-5 py-2.5 text-xs font-bold rounded-xl bg-purple-600 hover:bg-purple-500 active:scale-[0.98] text-white shadow-md shadow-purple-600/30 disabled:opacity-50 flex items-center gap-1.5"
                >
                  {isSubmittingAdmin ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Đang tạo tài khoản...</span>
                    </>
                  ) : (
                    <span>Cấp Tài Khoản Admin</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Xác Nhận Xóa Admin */}
      {adminToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs animate-in fade-in">
          <div className="bg-slate-900 border border-rose-500/40 rounded-3xl w-full max-w-md p-6 space-y-5 shadow-2xl">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-500 flex items-center justify-center shrink-0">
                <Trash2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white leading-snug">
                  Xóa Tài Khoản Quản Trị Viên
                </h3>
                <p className="text-xs text-rose-400 font-semibold">
                  Tài khoản sẽ bị vô hiệu hóa vĩnh viễn
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-800/80 border border-slate-700 space-y-1.5 text-xs text-slate-300">
              <p>
                Quản trị viên:{" "}
                <span className="font-bold text-white">{adminToDelete.full_name}</span>
              </p>
              <p>
                Tên đăng nhập:{" "}
                <span className="font-mono text-purple-300 font-bold">
                  {adminToDelete.username}
                </span>
              </p>
              <p className="text-slate-400 text-[11px] pt-1 border-t border-slate-700/60">
                Trường: {adminToDelete.school_name} ({adminToDelete.school_code})
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isDeletingAdmin}
                onClick={onCancelDelete}
                className="px-4 py-2.5 text-xs font-semibold rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
              >
                Hủy Bỏ
              </button>
              <button
                type="button"
                disabled={isDeletingAdmin}
                onClick={onConfirmDelete}
                className="px-5 py-2.5 text-xs font-bold rounded-xl bg-rose-600 hover:bg-rose-700 text-white shadow-lg shadow-rose-600/30 transition flex items-center gap-1.5 disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4" />
                <span>{isDeletingAdmin ? "Đang xóa..." : "Xác Nhận Xóa Admin"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Đổi Mật Khẩu Admin Cơ Sở (Đá văng toàn bộ phiên cũ) */}
      {adminToResetPass && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-in fade-in">
          <div className="bg-slate-900 border border-amber-500/40 rounded-3xl w-full max-w-md p-6 space-y-5 shadow-2xl">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
                <KeyRound className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white leading-snug">
                  Đổi Mật Khẩu Admin Cơ Sở
                </h3>
                <p className="text-xs text-slate-400">
                  Cập nhật mật khẩu mới và hủy toàn bộ phiên đang đăng nhập
                </p>
              </div>
            </div>

            <form onSubmit={onSubmitResetPass} className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-slate-800/80 border border-slate-700/60 text-xs space-y-1.5">
                <div className="flex justify-between text-slate-400">
                  <span>Quản trị viên:</span>
                  <span className="font-bold text-white">{adminToResetPass.full_name}</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Tên đăng nhập:</span>
                  <span className="font-mono font-bold text-purple-300">
                    {adminToResetPass.username}
                  </span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Trường:</span>
                  <span className="text-slate-300">{adminToResetPass.school_name}</span>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-slate-300">
                    Mật khẩu mới (Tối thiểu 6 ký tự) *
                  </label>
                  <button
                    type="button"
                    onClick={() => onChangeResetPass(generateRandomPassword(10))}
                    className="text-[11px] text-amber-400 hover:text-amber-300 flex items-center gap-1 font-semibold"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>Sinh ngẫu nhiên 10 ký tự</span>
                  </button>
                </div>
                <div className="relative">
                  <input
                    type="text"
                    required
                    value={resetAdminNewPass}
                    onChange={(e) => onChangeResetPass(e.target.value)}
                    placeholder="Nhập mật khẩu mới..."
                    className="w-full pl-3.5 pr-20 py-2.5 text-sm font-mono font-bold text-amber-300 bg-slate-800 border border-slate-700 rounded-xl focus:ring-2 focus:ring-amber-500 outline-none"
                  />
                  {resetAdminNewPass && (
                    <button
                      type="button"
                      onClick={() => onCopyToClipboard(resetAdminNewPass, "mật khẩu mới")}
                      className="absolute right-2 top-2 px-2 py-1 rounded bg-amber-500/20 text-amber-300 text-xs font-bold hover:bg-amber-500/30 transition flex items-center gap-1"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-rose-300/80 mt-1.5 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Sau khi lưu, tất cả các máy đang đăng nhập tài khoản này sẽ bị đăng xuất ngay
                    lập tức.
                  </span>
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  disabled={isResettingAdminPass}
                  onClick={onCancelResetPass}
                  className="px-4 py-2.5 text-xs font-semibold rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
                >
                  Hủy Bỏ
                </button>
                <button
                  type="submit"
                  disabled={isResettingAdminPass}
                  className="px-5 py-2.5 text-xs font-bold rounded-xl bg-amber-600 hover:bg-amber-500 text-white shadow-lg shadow-amber-600/30 transition flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Check className="w-4 h-4" />
                  <span>{isResettingAdminPass ? "Đang lưu..." : "Xác Nhận Đổi Mật Khẩu"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
