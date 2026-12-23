"use client";

import React from "react";
import { Edit2, Building2, Globe, Sparkles, Trash2 } from "lucide-react";
import { generateAdminUsernameFromSchool } from "@/lib/credentialGen";
import { SystemSchool } from "./systemTypes";

interface SchoolFormValues {
  name: string;
  code: string;
  schoolType: "TT" | "TH";
  street: string;
  city: string;
  branchNum: string;
  address: string;
  phone: string;
  domain: string;
  subdomain: string;
  websiteEnabled: boolean;
}

interface SchoolCrudModalsProps {
  // Edit school
  isEditOpen: boolean;
  editValues: SchoolFormValues;
  isSavingEdit: boolean;
  onChangeEdit: (patch: Partial<SchoolFormValues>) => void;
  onCloseEdit: () => void;
  onSubmitEdit: (e: React.FormEvent) => void;
  // Create school
  isCreateOpen: boolean;
  createValues: SchoolFormValues;
  onChangeCreate: (patch: Partial<SchoolFormValues>) => void;
  onCloseCreate: () => void;
  onSubmitCreate: (e: React.FormEvent) => void;
  // IP Whitelist
  isIpOpen: boolean;
  editingSchoolForIp: SystemSchool | null;
  ipEnabled: boolean;
  allowedIpsText: string;
  isSavingIp: boolean;
  onChangeIpEnabled: (enabled: boolean) => void;
  onChangeAllowedIpsText: (ips: string) => void;
  onCloseIp: () => void;
  onSubmitIp: (e: React.FormEvent) => void;
  // Delete school
  schoolToDelete: SystemSchool | null;
  isDeletingSchool: boolean;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
}

/** Bộ modal tạo, sửa, cấu hình IP Whitelist và xác nhận xóa cơ sở (/he-thong). */
export function SchoolCrudModals({
  isEditOpen,
  editValues,
  isSavingEdit,
  onChangeEdit,
  onCloseEdit,
  onSubmitEdit,
  isCreateOpen,
  createValues,
  onChangeCreate,
  onCloseCreate,
  onSubmitCreate,
  isIpOpen,
  editingSchoolForIp,
  ipEnabled,
  allowedIpsText,
  isSavingIp,
  onChangeIpEnabled,
  onChangeAllowedIpsText,
  onCloseIp,
  onSubmitIp,
  schoolToDelete,
  isDeletingSchool,
  onCancelDelete,
  onConfirmDelete,
}: SchoolCrudModalsProps) {
  return (
    <>
      {/* Modal: Đổi Tên Trung Tâm / Chỉnh Sửa Trường */}
      {isEditOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-in fade-in">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-lg p-6 space-y-5 shadow-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Edit2 className="w-5 h-5 text-purple-400" />
                <span>Đổi Tên & Cập Nhật Thông Tin Trường</span>
              </h3>
              <button
                onClick={onCloseEdit}
                className="text-slate-400 hover:text-white text-lg font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={onSubmitEdit} className="space-y-4">
              {/* Loại cơ sở & Tên trường */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-1">
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Loại Cơ Sở *
                  </label>
                  <select
                    value={editValues.schoolType}
                    onChange={(e) => onChangeEdit({ schoolType: e.target.value as "TT" | "TH" })}
                    className="w-full px-3 py-2 text-sm rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-hidden focus:ring-2 focus:ring-purple-500"
                  >
                    <option value="TT">TT - Trung Tâm</option>
                    <option value="TH">TH - Trường Học</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Tên Trường / Trung Tâm *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="VD: Hồng Ân, Sáng Tạo..."
                    value={editValues.name}
                    onChange={(e) => onChangeEdit({ name: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-hidden focus:ring-2 focus:ring-purple-500"
                  />
                </div>
              </div>

              {/* Tên đường riêng, Tỉnh thành & Chi nhánh số mấy */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-1">
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Tên Đường Riêng *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="VD: Hiền Vương, Quang Trung..."
                    value={editValues.street}
                    onChange={(e) => onChangeEdit({ street: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-hidden focus:ring-2 focus:ring-purple-500"
                  />
                </div>
                <div className="sm:col-span-1">
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Tỉnh / Thành Phố *
                  </label>
                  <select
                    value={editValues.city}
                    onChange={(e) => onChangeEdit({ city: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-hidden focus:ring-2 focus:ring-purple-500"
                  >
                    <option value="TPHCM">TP. Hồ Chí Minh (TPHCM)</option>
                    <option value="HN">Hà Nội (HN)</option>
                    <option value="DN">Đà Nẵng (DN)</option>
                    <option value="BD">Bình Dương (BD)</option>
                    <option value="DNAI">Đồng Nai (DNAI)</option>
                    <option value="CT">Cần Thơ (CT)</option>
                    <option value="HP">Hải Phòng (HP)</option>
                  </select>
                </div>
                <div className="sm:col-span-1">
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Chi Nhánh Số Mấy *
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min="1"
                      max="99"
                      required
                      value={editValues.branchNum}
                      onChange={(e) => onChangeEdit({ branchNum: e.target.value })}
                      className="w-full px-3 py-2 text-sm rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-hidden focus:ring-2 focus:ring-purple-500"
                    />
                    <span className="absolute right-3 top-2 text-xs font-bold text-slate-400">
                      CN{editValues.branchNum || 1}
                    </span>
                  </div>
                </div>
              </div>

              {/* Mã trường & Hotline */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Mã Trường (Viết tắt) *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Mã trường (TT-HA, TT-01...)"
                    value={editValues.code}
                    onChange={(e) => onChangeEdit({ code: e.target.value })}
                    className="w-full px-3 py-2 text-sm uppercase rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-hidden focus:ring-2 focus:ring-purple-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Số điện thoại hotline
                  </label>
                  <input
                    type="text"
                    placeholder="Hotline liên hệ"
                    value={editValues.phone}
                    onChange={(e) => onChangeEdit({ phone: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-hidden focus:ring-2 focus:ring-purple-500"
                  />
                </div>
              </div>

              {/* Địa chỉ chi tiết */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Địa chỉ đầy đủ
                </label>
                <input
                  type="text"
                  placeholder="VD: 123 Hiền Vương, P. Phú Thạnh, Q. Tân Phú"
                  value={editValues.address}
                  onChange={(e) => onChangeEdit({ address: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-hidden focus:ring-2 focus:ring-purple-500"
                />
              </div>

              {/* Tên miền riêng (Custom Domain) & Tên miền con (Subdomain) */}
              <div className="p-3.5 rounded-2xl bg-indigo-950/30 border border-indigo-800/50 space-y-3">
                <div className="flex items-center gap-1.5 text-indigo-300 text-xs font-bold uppercase tracking-wider">
                  <Globe className="w-4 h-4 text-indigo-400" />
                  <span>Cấu Hình Tên Miền Tự Động (SaaS Custom Domain)</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Tên miền con (Subdomain)
                    </label>
                    <div className="flex items-center">
                      <input
                        type="text"
                        placeholder="VD: hongan"
                        value={editValues.subdomain}
                        onChange={(e) =>
                          onChangeEdit({
                            subdomain: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""),
                          })
                        }
                        className="w-full px-3 py-2 text-sm rounded-xl bg-slate-800 border border-slate-700 text-cyan-300 font-mono font-bold focus:outline-hidden focus:ring-2 focus:ring-purple-500"
                      />
                    </div>
                    <p className="text-[10px] text-slate-400 mt-1">
                      Dành cho trung tâm <strong>không mua domain riêng</strong> (VD:{" "}
                      <em>hongan</em>.tenmienban.com)
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Tên miền riêng (Custom Domain)
                    </label>
                    <input
                      type="text"
                      placeholder="VD: edu.trungtamhongan.vn"
                      value={editValues.domain}
                      onChange={(e) =>
                        onChangeEdit({ domain: e.target.value.toLowerCase().trim() })
                      }
                      className="w-full px-3 py-2 text-sm rounded-xl bg-slate-800 border border-slate-700 text-emerald-300 font-mono font-bold focus:outline-hidden focus:ring-2 focus:ring-purple-500"
                    />
                    <p className="text-[10px] text-slate-400 mt-1">
                      Dành cho trung tâm <strong>tự mua tên miền riêng</strong> (trỏ bản ghi A về IP
                      VPS; đa chi nhánh dùng chung 1 tên miền)
                    </p>
                  </div>
                </div>

                <label className="flex items-center justify-between gap-2 pt-2 border-t border-indigo-800/40 cursor-pointer">
                  <span className="text-xs font-semibold text-indigo-200">
                    Bật Website Giới Thiệu Trung Tâm trên tên miền riêng
                  </span>
                  <input
                    type="checkbox"
                    checked={editValues.websiteEnabled}
                    onChange={(e) => onChangeEdit({ websiteEnabled: e.target.checked })}
                    className="w-4 h-4 rounded text-indigo-500"
                  />
                </label>
              </div>

              {/* Live Preview định dạng tài khoản Admin sẽ tạo */}
              <div className="p-3.5 rounded-2xl bg-purple-950/40 border border-purple-800/60 text-xs space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-purple-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                  Mẫu Tài Khoản Admin Sẽ Tự Sinh Chuẩn Xác:
                </span>
                <p className="font-mono text-sm font-black text-purple-200">
                  {generateAdminUsernameFromSchool(
                    {
                      name: editValues.name || "Trung tâm",
                      school_type: editValues.schoolType,
                      street: editValues.street || "Hiền Vương",
                      city: editValues.city || "TPHCM",
                      branch_num: editValues.branchNum || "1",
                    },
                    1
                  )}
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={onCloseEdit}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSavingEdit}
                  className="px-4 py-2 text-xs font-bold rounded-xl bg-purple-600 hover:bg-purple-500 text-white shadow-md shadow-purple-600/30 disabled:opacity-50"
                >
                  {isSavingEdit ? "Đang lưu..." : "Lưu Thay Đổi"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Cấu hình Giới Hạn IP Cho Trường (IP Whitelist) */}
      {isIpOpen && editingSchoolForIp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-in fade-in">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-md p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400 flex items-center justify-center">
                  <Globe className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Cấu Hình Bảo Vệ IP Cho Trường</h3>
                  <p className="text-xs text-slate-400">{editingSchoolForIp.name}</p>
                </div>
              </div>
              <button
                onClick={onCloseIp}
                className="text-slate-400 hover:text-white text-lg font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={onSubmitIp} className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-slate-800/80 border border-slate-700 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-white flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ipEnabled}
                      onChange={(e) => onChangeIpEnabled(e.target.checked)}
                      className="w-4 h-4 rounded text-purple-600 focus:ring-purple-500"
                    />
                    <span>Kích hoạt giới hạn IP truy cập Admin</span>
                  </label>
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                      ipEnabled
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "bg-slate-700 text-slate-400"
                    }`}
                  >
                    {ipEnabled ? "Đang Bật" : "Đang Tắt"}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Khi bật tính năng này, người dùng khi vào trang{" "}
                  <code className="text-purple-300">/admin</code> sẽ được kiểm tra IP. Nếu không
                  thuộc danh sách bên dưới, hệ thống sẽ báo <strong>Web Error</strong> ngay lập tức.
                </p>
              </div>

              {ipEnabled && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-slate-300">
                      Danh sách IP được phép truy cập (IP Whitelist):
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        const current = allowedIpsText
                          ? `${allowedIpsText}, 192.168.1.235, 127.0.0.1`
                          : "192.168.1.235, 127.0.0.1";
                        onChangeAllowedIpsText(current);
                      }}
                      className="text-[11px] text-purple-400 hover:text-purple-300 underline"
                    >
                      + Thêm IP 192.168.1.235 & Localhost
                    </button>
                  </div>
                  <textarea
                    rows={4}
                    required={ipEnabled}
                    placeholder="192.168.1.235, 127.0.0.1, 14.161.20.15"
                    value={allowedIpsText}
                    onChange={(e) => onChangeAllowedIpsText(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs font-mono rounded-xl bg-slate-800 border border-slate-700 text-white placeholder:text-slate-500 focus:outline-hidden focus:ring-2 focus:ring-purple-500"
                  />
                  <p className="text-[10px] text-slate-500">
                    Phân tách nhiều địa chỉ IP bằng dấu phẩy (,) hoặc xuống dòng.
                  </p>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onCloseIp}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSavingIp}
                  className="px-4 py-2 text-xs font-bold rounded-xl bg-purple-600 hover:bg-purple-500 text-white shadow-md shadow-purple-600/30 disabled:opacity-50"
                >
                  {isSavingIp ? "Đang lưu..." : "Lưu Cấu Hình IP"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Tạo trường mới */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-in fade-in">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-lg p-6 space-y-5 shadow-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Building2 className="w-5 h-5 text-purple-400" />
                <span>Thêm Trường / Trung Tâm Mới</span>
              </h3>
              <button
                onClick={onCloseCreate}
                className="text-slate-400 hover:text-white text-lg font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={onSubmitCreate} className="space-y-4">
              {/* Loại cơ sở & Tên trường */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-1">
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Loại Cơ Sở *
                  </label>
                  <select
                    value={createValues.schoolType}
                    onChange={(e) => onChangeCreate({ schoolType: e.target.value as "TT" | "TH" })}
                    className="w-full px-3 py-2 text-sm rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-hidden focus:ring-2 focus:ring-purple-500"
                  >
                    <option value="TT">TT - Trung Tâm</option>
                    <option value="TH">TH - Trường Học</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Tên Trường / Trung Tâm *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="VD: Hồng Ân, Sáng Tạo..."
                    value={createValues.name}
                    onChange={(e) => onChangeCreate({ name: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-hidden focus:ring-2 focus:ring-purple-500"
                  />
                </div>
              </div>

              {/* Tên đường riêng, Tỉnh thành & Chi nhánh số mấy */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-1">
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Tên Đường Riêng *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="VD: Hiền Vương, Quang Trung..."
                    value={createValues.street}
                    onChange={(e) => onChangeCreate({ street: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-hidden focus:ring-2 focus:ring-purple-500"
                  />
                </div>
                <div className="sm:col-span-1">
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Tỉnh / Thành Phố *
                  </label>
                  <select
                    value={createValues.city}
                    onChange={(e) => onChangeCreate({ city: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-hidden focus:ring-2 focus:ring-purple-500"
                  >
                    <option value="TPHCM">TP. Hồ Chí Minh (TPHCM)</option>
                    <option value="HN">Hà Nội (HN)</option>
                    <option value="DN">Đà Nẵng (DN)</option>
                    <option value="BD">Bình Dương (BD)</option>
                    <option value="DNAI">Đồng Nai (DNAI)</option>
                    <option value="CT">Cần Thơ (CT)</option>
                    <option value="HP">Hải Phòng (HP)</option>
                  </select>
                </div>
                <div className="sm:col-span-1">
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Chi Nhánh Số Mấy *
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min="1"
                      max="99"
                      required
                      value={createValues.branchNum}
                      onChange={(e) => onChangeCreate({ branchNum: e.target.value })}
                      className="w-full px-3 py-2 text-sm rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-hidden focus:ring-2 focus:ring-purple-500"
                    />
                    <span className="absolute right-3 top-2 text-xs font-bold text-slate-400">
                      CN{createValues.branchNum || 1}
                    </span>
                  </div>
                </div>
              </div>

              {/* Mã trường & Hotline */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Mã Trường (Viết tắt) *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Mã cơ sở (TT-HA, TT-01...)"
                    value={createValues.code}
                    onChange={(e) => onChangeCreate({ code: e.target.value })}
                    className="w-full px-3 py-2 text-sm uppercase rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-hidden focus:ring-2 focus:ring-purple-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Số điện thoại hotline
                  </label>
                  <input
                    type="text"
                    placeholder="Hotline liên hệ"
                    value={createValues.phone}
                    onChange={(e) => onChangeCreate({ phone: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-hidden focus:ring-2 focus:ring-purple-500"
                  />
                </div>
              </div>

              {/* Địa chỉ chi tiết */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Địa chỉ đầy đủ
                </label>
                <input
                  type="text"
                  placeholder="VD: 123 Hiền Vương, P. Phú Thạnh, Q. Tân Phú"
                  value={createValues.address}
                  onChange={(e) => onChangeCreate({ address: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-hidden focus:ring-2 focus:ring-purple-500"
                />
              </div>

              {/* Tên miền riêng (Custom Domain) & Tên miền con (Subdomain) */}
              <div className="p-3.5 rounded-2xl bg-indigo-950/30 border border-indigo-800/50 space-y-3">
                <div className="flex items-center gap-1.5 text-indigo-300 text-xs font-bold uppercase tracking-wider">
                  <Globe className="w-4 h-4 text-indigo-400" />
                  <span>Cấu Hình Tên Miền Tự Động (SaaS Custom Domain)</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Tên miền con (Subdomain)
                    </label>
                    <input
                      type="text"
                      placeholder="VD: hongan"
                      value={createValues.subdomain}
                      onChange={(e) =>
                        onChangeCreate({
                          subdomain: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""),
                        })
                      }
                      className="w-full px-3 py-2 text-sm rounded-xl bg-slate-800 border border-slate-700 text-cyan-300 font-mono font-bold focus:outline-hidden focus:ring-2 focus:ring-purple-500"
                    />
                    <p className="text-[10px] text-slate-400 mt-1">
                      Dành cho trung tâm <strong>không mua domain riêng</strong> (VD:{" "}
                      <em>hongan</em>.tenmienban.com)
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Tên miền riêng (Custom Domain)
                    </label>
                    <input
                      type="text"
                      placeholder="VD: edu.trungtamhongan.vn"
                      value={createValues.domain}
                      onChange={(e) =>
                        onChangeCreate({ domain: e.target.value.toLowerCase().trim() })
                      }
                      className="w-full px-3 py-2 text-sm rounded-xl bg-slate-800 border border-slate-700 text-emerald-300 font-mono font-bold focus:outline-hidden focus:ring-2 focus:ring-purple-500"
                    />
                    <p className="text-[10px] text-slate-400 mt-1">
                      Dành cho trung tâm <strong>tự mua tên miền riêng</strong> (trỏ bản ghi A về IP
                      VPS; đa chi nhánh dùng chung 1 tên miền)
                    </p>
                  </div>
                </div>

                <label className="flex items-center justify-between gap-2 pt-2 border-t border-indigo-800/40 cursor-pointer">
                  <span className="text-xs font-semibold text-indigo-200">
                    Bật sẵn Website Giới Thiệu Trung Tâm
                  </span>
                  <input
                    type="checkbox"
                    checked={createValues.websiteEnabled}
                    onChange={(e) => onChangeCreate({ websiteEnabled: e.target.checked })}
                    className="w-4 h-4 rounded text-indigo-500"
                  />
                </label>
              </div>

              {/* Live Preview định dạng tài khoản Admin sẽ tạo */}
              <div className="p-3.5 rounded-2xl bg-purple-950/40 border border-purple-800/60 text-xs space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-purple-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                  Mẫu Tài Khoản Admin Sẽ Tự Sinh Chuẩn Xác:
                </span>
                <p className="font-mono text-sm font-black text-purple-200">
                  {generateAdminUsernameFromSchool(
                    {
                      name: createValues.name || "Trung tâm",
                      school_type: createValues.schoolType,
                      street: createValues.street || "Hiền Vương",
                      city: createValues.city || "TPHCM",
                      branch_num: createValues.branchNum || "1",
                    },
                    1
                  )}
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
                  className="px-4 py-2 text-xs font-bold rounded-xl bg-purple-600 hover:bg-purple-500 text-white shadow-md shadow-purple-600/30"
                >
                  Khởi Tạo Trường
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Xác Nhận Xóa Trường Học */}
      {schoolToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs animate-in fade-in">
          <div className="bg-slate-900 border border-rose-500/40 rounded-3xl w-full max-w-md p-6 space-y-5 shadow-2xl">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-500 flex items-center justify-center shrink-0">
                <Trash2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white leading-snug">
                  Xác Nhận Xóa Trường Học
                </h3>
                <p className="text-xs text-rose-400 font-semibold">
                  Hành động này không thể hoàn tác!
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-800/80 border border-slate-700 space-y-1.5 text-xs text-slate-300">
              <p>
                Trường học: <span className="font-bold text-white">{schoolToDelete.name}</span> (
                {schoolToDelete.code})
              </p>
              <p className="text-slate-400 text-[11px] pt-1 border-t border-slate-700/60 leading-relaxed">
                Khi xóa trường, tất cả các tài khoản Quản trị viên, danh sách học sinh, giáo viên và
                ca học thuộc trường này cũng sẽ được xóa sạch hoàn toàn khỏi hệ thống.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isDeletingSchool}
                onClick={onCancelDelete}
                className="px-4 py-2.5 text-xs font-semibold rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
              >
                Hủy Bỏ
              </button>
              <button
                type="button"
                disabled={isDeletingSchool}
                onClick={onConfirmDelete}
                className="px-5 py-2.5 text-xs font-bold rounded-xl bg-rose-600 hover:bg-rose-700 text-white shadow-lg shadow-rose-600/30 transition flex items-center gap-1.5 disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4" />
                <span>{isDeletingSchool ? "Đang xóa..." : "Xác Nhận Xóa Ngay"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
