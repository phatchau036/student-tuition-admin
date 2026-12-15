"use client";

import React from "react";
import { AdminRole, ADMIN_PERMISSION_GROUPS } from "@/lib/types";
import {
  AlertCircle,
  CheckSquare,
  Edit2,
  Lock,
  Plus,
  Save,
  ShieldCheck,
  Square,
  Trash2,
  X,
} from "lucide-react";

interface StaffRolesTabProps {
  rolesList: AdminRole[];
  isRoleFormOpen: boolean;
  editingRoleId: string | null;
  roleName: string;
  roleDesc: string;
  selectedPermissions: string[];
  allPermissionKeys: string[];
  isSavingRole: boolean;
  confirmDeleteRoleId: string | null;
  canManageTeachers: boolean;
  onOpenCreateRole: () => void;
  onCloseRoleForm: () => void;
  onRoleNameChange: (val: string) => void;
  onRoleDescChange: (val: string) => void;
  onSetSelectedPermissions: (perms: string[]) => void;
  onTogglePermission: (permId: string) => void;
  onSelectAllGroupPermissions: (groupId: string) => void;
  onSaveRole: (e: React.FormEvent) => void;
  onOpenEditRole: (role: AdminRole) => void;
  onConfirmDeleteRoleIdChange: (id: string | null) => void;
  onDeleteRole: (role: AdminRole) => void;
  onQuickAddTeacher: () => void;
  onQuickCreateStaffForRole: (roleId: string) => void;
}

export const StaffRolesTab: React.FC<StaffRolesTabProps> = ({
  rolesList,
  isRoleFormOpen,
  editingRoleId,
  roleName,
  roleDesc,
  selectedPermissions,
  allPermissionKeys,
  isSavingRole,
  confirmDeleteRoleId,
  canManageTeachers,
  onOpenCreateRole,
  onCloseRoleForm,
  onRoleNameChange,
  onRoleDescChange,
  onSetSelectedPermissions,
  onTogglePermission,
  onSelectAllGroupPermissions,
  onSaveRole,
  onOpenEditRole,
  onConfirmDeleteRoleIdChange,
  onDeleteRole,
  onQuickAddTeacher,
  onQuickCreateStaffForRole,
}) => (
  <div className="space-y-5">
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/60">
      <div>
        <h4 className="text-xs sm:text-sm font-bold text-emerald-950 dark:text-emerald-200">
          Thiết lập Nhóm Quyền / Vai Trò (Lễ tân, Kế toán...)
        </h4>
        <p className="text-xs text-emerald-700 dark:text-emerald-300/80 mt-0.5">
          Nhân viên chỉ nhìn thấy và thao tác các mục được tick trong vai trò.
        </p>
      </div>
      <button
        type="button"
        onClick={onOpenCreateRole}
        className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm shrink-0 transition cursor-pointer"
      >
        <Plus className="w-4 h-4" />
        <span>Tạo Nhóm Quyền Mới</span>
      </button>
    </div>

    {isRoleFormOpen && (
      <form
        onSubmit={onSaveRole}
        className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-5 ui-fade-in"
      >
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-3">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>{editingRoleId ? "Chỉnh Sửa Nhóm Quyền" : "Tạo Nhóm Quyền Mới"}</span>
          </h4>
          <button
            type="button"
            onClick={onCloseRoleForm}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Tên vai trò / nhóm quyền *
            </label>
            <input
              type="text"
              required
              value={roleName}
              onChange={(e) => onRoleNameChange(e.target.value)}
              placeholder="VD: Nhân viên Lễ tân, Kế toán, Giáo vụ..."
              className="w-full px-3.5 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Mô tả ngắn (Tùy chọn)
            </label>
            <input
              type="text"
              value={roleDesc}
              onChange={(e) => onRoleDescChange(e.target.value)}
              placeholder="VD: Chỉ tiếp nhận học sinh và xếp lịch bù, không xem doanh thu..."
              className="w-full px-3.5 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 outline-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-between pt-1">
          <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Tick chọn các chức năng mà vai trò này được phép thấy ({selectedPermissions.length}/
            {allPermissionKeys.length} quyền):
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onSetSelectedPermissions(allPermissionKeys)}
              className="text-xs font-bold text-indigo-600 hover:underline cursor-pointer"
            >
              Chọn tất cả
            </button>
            <span className="text-slate-300">•</span>
            <button
              type="button"
              onClick={() => onSetSelectedPermissions([])}
              className="text-xs font-bold text-slate-500 hover:underline cursor-pointer"
            >
              Bỏ chọn hết
            </button>
          </div>
        </div>

        <p className="text-[10.5px] leading-relaxed font-semibold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl px-3 py-2">
          Lưu ý: Để nhân viên hoàn toàn không thấy số tiền, cần bỏ chọn cả hai quyền
          <strong> “Xem học phí &amp; công nợ”</strong> và
          <strong> “Xem báo cáo tổng doanh thu”</strong> trong nhóm Học Phí &amp; Doanh Thu. Quyền
          mới sẽ tự động áp dụng cho nhân viên đang đăng nhập trong vòng 30 giây.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {ADMIN_PERMISSION_GROUPS.map((group) => {
            const groupItemIds = group.items.map((i) => i.id);
            const isAllGroupSelected = groupItemIds.every((id) => selectedPermissions.includes(id));

            return (
              <div
                key={group.id}
                className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 space-y-2.5 shadow-2xs"
              >
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                  <div>
                    <div className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-wider">
                      {group.name}
                    </div>
                    <p className="text-[11px] text-slate-400">{group.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectAllGroupPermissions(group.id)}
                    className="text-[11px] font-bold text-indigo-600 hover:text-indigo-700 cursor-pointer"
                  >
                    {isAllGroupSelected ? "Bỏ chọn nhóm" : "Chọn hết nhóm"}
                  </button>
                </div>

                <div className="space-y-1.5">
                  {group.items.map((item) => {
                    const checked = selectedPermissions.includes(item.id);
                    return (
                      <label
                        key={item.id}
                        onClick={() => onTogglePermission(item.id)}
                        className={`flex items-start gap-2.5 p-2 rounded-xl border transition cursor-pointer select-none ${
                          checked
                            ? "bg-indigo-50/70 dark:bg-indigo-950/40 border-indigo-300 dark:border-indigo-800"
                            : "bg-slate-50/50 dark:bg-slate-800/30 border-transparent hover:border-slate-200"
                        }`}
                      >
                        <div className="mt-0.5 text-indigo-600 dark:text-indigo-400">
                          {checked ? (
                            <CheckSquare className="w-4 h-4" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-400" />
                          )}
                        </div>
                        <div className="flex-1">
                          <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                            {item.label}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {item.description}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onCloseRoleForm}
            className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={isSavingRole}
            className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold shadow-md transition cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>
              {isSavingRole
                ? "Đang lưu..."
                : editingRoleId
                  ? "Cập Nhật Nhóm Quyền"
                  : "Lưu Nhóm Quyền"}
            </span>
          </button>
        </div>
      </form>
    )}

    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {rolesList.map((role) => (
        <div
          key={role.id}
          className={`p-4 rounded-2xl border flex flex-col justify-between gap-3 shadow-2xs ${
            role.is_system === 1
              ? "border-amber-300 dark:border-amber-800 bg-amber-50/40 dark:bg-amber-950/20"
              : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
          }`}
        >
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                    {role.is_system === 1 ? (
                      <Lock className="w-4 h-4 text-amber-600" />
                    ) : (
                      <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    )}
                    <span>{role.name}</span>
                  </h4>
                  {role.is_system === 1 && (
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200 border border-amber-300">
                      Vai trò cố định
                    </span>
                  )}
                </div>
                {role.description && (
                  <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                    {role.description}
                  </p>
                )}
              </div>
              <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 shrink-0">
                {role.staff_count || 0} thành viên
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1">
              {role.is_system === 1 ? (
                <span className="px-2 py-0.5 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-800 text-[11px] font-bold">
                  Chỉ Cổng Giáo Viên (/giao-vien): Điểm danh, Chấm sao, Nhận xét, Dặn bài tập, Báo
                  nghỉ
                </span>
              ) : (
                (role.permissions || []).map((permKey) => {
                  const foundItem = ADMIN_PERMISSION_GROUPS.flatMap((g) => g.items).find(
                    (i) => i.id === permKey
                  );
                  return (
                    <span
                      key={permKey}
                      className="px-2 py-0.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800 text-[11px] font-semibold"
                    >
                      {foundItem ? foundItem.label : permKey}
                    </span>
                  );
                })
              )}
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
            {role.is_system === 1 ? (
              canManageTeachers ? (
                <button
                  type="button"
                  onClick={onQuickAddTeacher}
                  className="text-xs font-bold text-amber-700 dark:text-amber-400 hover:underline cursor-pointer flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Thêm giáo viên mới</span>
                </button>
              ) : (
                <span className="text-[11px] text-slate-400">Quản lý tại tab Giáo viên</span>
              )
            ) : (
              <button
                type="button"
                onClick={() => onQuickCreateStaffForRole(role.id)}
                className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tạo tài khoản nhân viên</span>
              </button>
            )}

            <div className="flex items-center gap-1.5">
              {role.is_system === 1 ? (
                <span className="text-[11px] font-bold text-slate-400 flex items-center gap-1 px-2 py-1">
                  <Lock className="w-3 h-3" />
                  <span>Khóa cố định</span>
                </span>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => onOpenEditRole(role)}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 transition cursor-pointer"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    <span>Sửa quyền</span>
                  </button>
                  {confirmDeleteRoleId === role.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onDeleteRole(role)}
                        className="px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold transition cursor-pointer"
                      >
                        Xóa
                      </button>
                      <button
                        type="button"
                        onClick={() => onConfirmDeleteRoleIdChange(null)}
                        className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-[11px] font-bold transition cursor-pointer"
                      >
                        Hủy
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onConfirmDeleteRoleIdChange(role.id)}
                      className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-800 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 transition cursor-pointer"
                      title="Xóa nhóm quyền"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      ))}

      {rolesList.length === 0 && !isRoleFormOpen && (
        <div className="md:col-span-2 py-10 px-4 text-center border border-dashed border-slate-300 dark:border-slate-700 rounded-2xl space-y-2">
          <AlertCircle className="w-8 h-8 text-slate-400 mx-auto" />
          <div className="text-sm font-bold text-slate-700 dark:text-slate-300">
            Chưa có nhóm quyền (vai trò) nào được tạo
          </div>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Hãy bấm nút <strong>&ldquo;+ Tạo Nhóm Quyền Mới&rdquo;</strong> để tạo vai trò (ví dụ:
            Nhân viên Lễ tân, Kế toán...) và tick chọn các mục được phép xem.
          </p>
        </div>
      )}
    </div>
  </div>
);
