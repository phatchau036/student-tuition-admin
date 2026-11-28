"use client";

import React, { useState } from "react";
import { GraduationCap, Phone, Lock, Eye, EyeOff, ArrowRight } from "lucide-react";

interface TeacherLoginScreenProps {
  inputPhone: string;
  onInputPhoneChange: (val: string) => void;
  inputPassword: string;
  onInputPasswordChange: (val: string) => void;
  isLoading: boolean;
  onSubmit: (phone: string, password: string) => void;
}

export const TeacherLoginScreen: React.FC<TeacherLoginScreenProps> = ({
  inputPhone,
  onInputPhoneChange,
  inputPassword,
  onInputPasswordChange,
  isLoading,
  onSubmit,
}) => {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="mt-4 p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xl space-y-5">
      <div className="text-center space-y-2">
        <div className="w-16 h-16 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 mx-auto flex items-center justify-center">
          <GraduationCap className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">Đăng Nhập Giáo Viên</h2>
        <p className="text-xs text-slate-500">
          Nhập số điện thoại giáo viên đã đăng ký với trung tâm để kiểm tra ca dạy, xem học sinh học
          bù và nâng level.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(inputPhone, inputPassword);
        }}
        className="space-y-4"
      >
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            Số điện thoại giáo viên:
          </label>
          <div className="relative">
            <Phone className="w-4 h-4 absolute left-3.5 top-3.5 text-slate-400" />
            <input
              type="tel"
              required
              placeholder="Nhập số điện thoại giáo viên"
              value={inputPhone}
              onChange={(e) => onInputPhoneChange(e.target.value)}
              className="w-full pl-10 pr-4 py-3 text-sm font-semibold tracking-wider rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-blue-500 font-mono"
            />
          </div>
        </div>

        <div>
          <div className="mb-1.5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Mật khẩu đăng nhập:
            </label>
          </div>
          <div className="relative">
            <Lock className="w-4 h-4 absolute left-3.5 top-3.5 text-slate-400" />
            <input
              type={showPassword ? "text" : "password"}
              required
              placeholder="Nhập mật khẩu"
              value={inputPassword}
              onChange={(e) => onInputPasswordChange(e.target.value)}
              className="w-full pl-10 pr-10 py-3 text-sm font-semibold rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-blue-500 font-mono"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3.5 top-3.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="w-full py-3.5 px-4 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-lg shadow-blue-600/30 transition flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
        >
          {isLoading ? (
            <span>Đang đăng nhập...</span>
          ) : (
            <>
              <span>Vào Không Gian Giảng Dạy</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>

      <div className="pt-2 text-center">
        <p className="text-[11px] text-slate-400">
          Nếu số điện thoại chưa được đăng ký trong hệ thống, vui lòng báo Quản Trị Viên thêm giáo
          viên.
        </p>
      </div>
    </div>
  );
};
