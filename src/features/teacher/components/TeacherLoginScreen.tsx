"use client";

import React, { useState } from "react";
import Link from "next/link";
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
    <div className="mt-4 p-6 sm:p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-5 ui-fade-in">
      <div className="text-center space-y-2">
        <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 mx-auto flex items-center justify-center">
          <GraduationCap className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
          Đăng Nhập Giáo Viên
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          Nhập số điện thoại và mật khẩu được trung tâm cấp để điểm danh, xem lịch dạy và theo dõi
          học sinh.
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
            Số điện thoại giáo viên
          </label>
          <div className="relative">
            <Phone className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="tel"
              inputMode="numeric"
              autoComplete="tel"
              required
              placeholder="Nhập số điện thoại giáo viên"
              value={inputPhone}
              onChange={(e) => onInputPhoneChange(e.target.value)}
              className="w-full min-h-[44px] pl-10 pr-4 py-2.5 text-sm font-semibold tracking-wide rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500 font-mono"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            Mật khẩu đăng nhập
          </label>
          <div className="relative">
            <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              placeholder="Nhập mật khẩu"
              value={inputPassword}
              onChange={(e) => onInputPasswordChange(e.target.value)}
              className="w-full min-h-[44px] pl-10 pr-11 py-2.5 text-sm font-semibold rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500 font-mono"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center absolute right-1 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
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

      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-center space-y-2">
        <p className="text-[11px] text-slate-400 dark:text-slate-500">
          Nếu số điện thoại chưa có tài khoản, vui lòng liên hệ Quản trị cơ sở để được cấp quyền.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs font-medium text-indigo-600 dark:text-indigo-400">
          <Link href="/" className="hover:underline">
            ← Trang chủ
          </Link>
          <span className="text-slate-300 dark:text-slate-700">·</span>
          <Link href="/phu-huynh" className="hover:underline">
            Cổng Phụ huynh
          </Link>
          <span className="text-slate-300 dark:text-slate-700">·</span>
          <Link href="/admin" className="hover:underline">
            Quản trị
          </Link>
        </div>
      </div>
    </div>
  );
};
