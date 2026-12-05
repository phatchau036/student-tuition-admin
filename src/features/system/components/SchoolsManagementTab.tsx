"use client";

import React, { useState } from "react";
import {
  Building2,
  KeyRound,
  Plus,
  Lock,
  Globe,
  Edit2,
  Trash2,
  Copy,
  Eye,
  EyeOff,
  ExternalLink,
} from "lucide-react";
import { SystemSchool, SystemSchoolAdmin } from "./systemTypes";

interface SchoolsManagementTabProps {
  schools: SystemSchool[];
  admins: SystemSchoolAdmin[];
  onOpenCreateSchool: () => void;
  onOpenCreateAdmin: (schoolId?: string) => void;
  onOpenEditSchool: (school: SystemSchool) => void;
  onOpenIpModal: (school: SystemSchool) => void;
  onRequestDeleteSchool: (school: SystemSchool) => void;
  onRequestDeleteAdmin: (admin: SystemSchoolAdmin) => void;
  onRequestResetAdminPass: (admin: SystemSchoolAdmin) => void;
  onCopyToClipboard: (text: string, label?: string) => void;
}

/** Tab quản lý danh sách cơ sở giáo dục và tài khoản Quản trị cơ sở (/he-thong). */
export function SchoolsManagementTab({
  schools,
  admins,
  onOpenCreateSchool,
  onOpenCreateAdmin,
  onOpenEditSchool,
  onOpenIpModal,
  onRequestDeleteSchool,
  onRequestDeleteAdmin,
  onRequestResetAdminPass,
  onCopyToClipboard,
}: SchoolsManagementTabProps) {
  const [revealedPasswords, setRevealedPasswords] = useState<Record<string, boolean>>({});

  const togglePasswordVisibility = (adminId: string) => {
    setRevealedPasswords((prev) => ({
      ...prev,
      [adminId]: !prev[adminId],
    }));
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-150">
      {/* Schools Section */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Building2 className="w-5 h-5 text-purple-400" />
              <span>Danh Sách Trường & Trung Tâm</span>
            </h2>
            <p className="text-xs text-slate-400">
              Chủ Hệ Thống có thể đổi tên trung tâm, điều chỉnh mã cơ sở và thiết lập giới hạn IP
              bảo vệ
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onOpenCreateSchool}
              className="flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-xl bg-purple-600 hover:bg-purple-500 text-white transition shadow-sm shadow-purple-600/30"
            >
              <Plus className="w-4 h-4" />
              <span>Tạo Trường Mới</span>
            </button>
            <button
              onClick={() => onOpenCreateAdmin()}
              className="flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 transition"
            >
              <KeyRound className="w-4 h-4 text-purple-400" />
              <span>Cấp Tài Khoản Admin</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {schools.map((school) => {
            const hasIpRestriction = Number(school.ip_restriction_enabled || 0) === 1;
            return (
              <div
                key={school.id}
                className="p-5 rounded-2xl bg-slate-800/80 border border-slate-700/80 hover:border-slate-600 transition flex flex-col justify-between space-y-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-2 py-0.5 text-xs font-black uppercase rounded-md bg-purple-500/20 text-purple-300 border border-purple-500/30">
                        {school.code}
                      </span>
                      {hasIpRestriction ? (
                        <span className="px-2 py-0.5 text-[11px] font-bold rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                          <Lock className="w-3 h-3 text-emerald-400" /> Khóa IP
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 text-[11px] font-bold rounded-md bg-slate-700 text-slate-400 flex items-center gap-1">
                          <Globe className="w-3 h-3" /> Mọi IP
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => onOpenCreateAdmin(school.id)}
                        className="px-2 py-1 text-[11px] font-bold rounded-lg bg-purple-600/30 text-purple-300 hover:bg-purple-600 hover:text-white transition flex items-center gap-1"
                        title="Cấp tài khoản Admin cho trường này"
                      >
                        <KeyRound className="w-3 h-3" />
                        <span>+ Cấp Admin</span>
                      </button>
                      <button
                        onClick={() => onOpenEditSchool(school)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-purple-300 hover:bg-slate-700 transition"
                        title="Đổi tên trường & sửa thông tin"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => onOpenIpModal(school)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-400 hover:bg-slate-700 transition"
                        title="Cấu hình giới hạn IP mạng nội bộ"
                      >
                        <Lock className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => onRequestDeleteSchool(school)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-700 transition"
                        title="Xóa trường này"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <h3 className="text-base font-bold text-white mt-2 leading-snug">
                    {school.name}
                  </h3>

                  {/* Thông tin tên miền & subdomain */}
                  {(school.domain || school.subdomain) && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
                      {school.subdomain && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-cyan-950/60 border border-cyan-800/50 text-cyan-300 font-mono text-[10.5px]">
                          <Globe className="w-3 h-3 text-cyan-400" />
                          <span>{school.subdomain}.*</span>
                        </span>
                      )}
                      {school.domain && (
                        <a
                          href={`https://${school.domain}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-950/60 border border-emerald-800/50 text-emerald-300 font-mono text-[10.5px] hover:underline"
                          title="Mở trang web cơ sở theo tên miền riêng"
                        >
                          <ExternalLink className="w-3 h-3 text-emerald-400" />
                          <span>{school.domain}</span>
                        </a>
                      )}
                    </div>
                  )}

                  <p className="text-xs text-slate-400 mt-1 line-clamp-2">
                    {school.address || "Chưa có địa chỉ"}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-700/60 grid grid-cols-3 gap-1 text-center text-xs">
                  <div className="bg-slate-900/40 p-2 rounded-xl">
                    <span className="text-slate-400 block text-[10px] uppercase font-bold">
                      Admin
                    </span>
                    <span className="font-extrabold text-purple-400 text-sm">
                      {school.admin_count}
                    </span>
                  </div>
                  <div
                    className="bg-slate-900/40 p-2 rounded-xl"
                    title={`Tổng hồ sơ: ${school.student_count} (Đang học: ${school.active_student_count ?? school.student_count}, Bảo lưu: ${school.reserved_student_count || 0}, Đã nghỉ: ${school.dropped_student_count || 0})`}
                  >
                    <span className="text-slate-400 block text-[10px] uppercase font-bold">
                      Học sinh
                    </span>
                    <div className="flex items-baseline justify-center gap-1">
                      <span className="font-extrabold text-emerald-400 text-sm">
                        {school.active_student_count ?? school.student_count}
                      </span>
                      {school.student_count >
                        (school.active_student_count ?? school.student_count) && (
                        <span className="text-[10px] text-slate-400">/{school.student_count}</span>
                      )}
                    </div>
                    <span className="text-[9.5px] text-emerald-400/80 block mt-0.5">đang học</span>
                  </div>
                  <div className="bg-slate-900/40 p-2 rounded-xl">
                    <span className="text-slate-400 block text-[10px] uppercase font-bold">
                      Giáo viên
                    </span>
                    <span className="font-extrabold text-blue-400 text-sm">
                      {school.teacher_count}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* School Admins Section */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-purple-400" />
              <span>Danh Sách Tài Khoản Quản Trị Cơ Sở (Admin)</span>
            </h2>
            <p className="text-xs text-slate-400">
              Chủ Hệ Thống có toàn quyền bấm xem mật khẩu gốc, sao chép hoặc xóa tài khoản quản trị
            </p>
          </div>
          <button
            onClick={() => onOpenCreateAdmin()}
            className="flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-xl bg-purple-600 hover:bg-purple-500 text-white transition shadow-sm shadow-purple-600/30 self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Cấp Tài Khoản Mới</span>
          </button>
        </div>

        <div className="bg-slate-800/80 rounded-2xl border border-slate-700/80 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-900/60 border-b border-slate-700 text-slate-400 font-bold uppercase tracking-wider">
                  <th className="py-3 px-4">Họ và tên Admin</th>
                  <th className="py-3 px-4">Vai trò / Chức vụ</th>
                  <th className="py-3 px-4">Tên đăng nhập (Username)</th>
                  <th className="py-3 px-4">Mật khẩu (Có nút xem & copy)</th>
                  <th className="py-3 px-4">Trường quản lý</th>
                  <th className="py-3 px-4">Mã trường</th>
                  <th className="py-3 px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700/60 text-slate-200">
                {admins.map((adm) => {
                  const isRevealed = Boolean(revealedPasswords[adm.id]);
                  return (
                    <tr key={adm.id} className="hover:bg-slate-700/30 transition">
                      <td className="py-3.5 px-4 font-semibold text-white">{adm.full_name}</td>
                      <td className="py-3.5 px-4">
                        {adm.is_owner === 1 ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-black bg-amber-500/10 text-amber-400 border border-amber-500/30">
                            👑 Chủ Cơ Sở (Toàn quyền)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-indigo-500/10 text-indigo-400 border border-indigo-500/30">
                            Nhân viên
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-purple-300 font-bold flex items-center gap-2">
                        <span>{adm.username}</span>
                        <button
                          onClick={() => onCopyToClipboard(adm.username, "tài khoản")}
                          className="p-1 text-slate-500 hover:text-purple-300 transition"
                          title="Sao chép tên tài khoản"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                      </td>
                      <td className="py-3.5 px-4">
                        {typeof adm.password === "string" && adm.password.startsWith("scrypt$") ? (
                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                              Đã mã hóa
                            </span>
                            <button
                              onClick={() => onRequestResetAdminPass(adm)}
                              className="p-1 rounded text-slate-400 hover:text-amber-400 hover:bg-amber-500/10 transition"
                              title="Đặt lại mật khẩu mới cho admin này"
                            >
                              <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-sm">
                              {isRevealed ? (
                                <span className="text-amber-300 font-bold bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                                  {adm.password}
                                </span>
                              ) : (
                                <span className="text-slate-500 tracking-widest">••••••••••</span>
                              )}
                            </span>

                            <button
                              onClick={() => togglePasswordVisibility(adm.id)}
                              className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-700 transition"
                              title={isRevealed ? "Ẩn mật khẩu" : "Xem mật khẩu của admin này"}
                            >
                              {isRevealed ? (
                                <EyeOff className="w-4 h-4 text-amber-400" />
                              ) : (
                                <Eye className="w-4 h-4" />
                              )}
                            </button>

                            <button
                              onClick={() =>
                                onCopyToClipboard(String(adm.password ?? ""), "mật khẩu")
                              }
                              className="p-1 rounded text-slate-400 hover:text-purple-300 hover:bg-slate-700 transition"
                              title="Sao chép mật khẩu"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>

                            <button
                              onClick={() => onRequestResetAdminPass(adm)}
                              className="p-1 rounded text-slate-400 hover:text-amber-400 hover:bg-amber-500/10 transition"
                              title="Đổi mật khẩu cho admin này (Đá văng tất cả máy đang đăng nhập)"
                            >
                              <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                            </button>
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4">{adm.school_name}</td>
                      <td className="py-3.5 px-4 font-mono text-slate-400">{adm.school_code}</td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => onRequestDeleteAdmin(adm)}
                          className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition"
                          title="Xóa tài khoản admin này"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {admins.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-500">
                      Chưa có tài khoản admin nào. Hãy bấm &quot;Cấp Tài Khoản Admin&quot; ở trên!
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
