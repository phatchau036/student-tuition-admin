"use client";

import React, { useState } from "react";
import {
  Building2,
  CheckCircle2,
  Clock,
  ExternalLink,
  Mail,
  MapPin,
  Phone,
  Send,
} from "lucide-react";
import type { PublicSchoolWebsiteData } from "@/types/website";
import type { WebsiteThemeMeta } from "./websiteTheme";

interface TrialRegistrationSectionProps {
  data: PublicSchoolWebsiteData;
  theme: WebsiteThemeMeta;
  preselectedProgram?: string;
}

export const TrialRegistrationSection: React.FC<TrialRegistrationSectionProps> = ({
  data,
  theme,
  preselectedProgram = "",
}) => {
  const { school, branches, profile, programs } = data;
  const [parentName, setParentName] = useState("");
  const [studentName, setStudentName] = useState("");
  const [phone, setPhone] = useState("");
  const [branchId, setBranchId] = useState(branches[0]?.id || school.id);
  const [programInterest, setProgramInterest] = useState(preselectedProgram);
  const [prevPreselected, setPrevPreselected] = useState(preselectedProgram);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [submitted, setSubmitted] = useState(false);

  if (preselectedProgram !== prevPreselected) {
    setPrevPreselected(preselectedProgram);
    if (preselectedProgram) {
      setProgramInterest(preselectedProgram);
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    if (!parentName.trim() || !phone.trim()) {
      setErrorMsg("Vui lòng nhập đầy đủ họ tên và số điện thoại liên hệ.");
      return;
    }
    try {
      setSubmitting(true);
      const res = await fetch("/api/site/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          school_id: school.id,
          site_slug: school.site_slug,
          branch_school_id: branchId,
          parent_name: parentName.trim(),
          student_name: studentName.trim(),
          phone: phone.trim(),
          program_interest: programInterest.trim(),
          note: note.trim(),
        }),
      });
      const json = await res.json();
      if (json.success) {
        setSubmitted(true);
        setParentName("");
        setStudentName("");
        setPhone("");
        setNote("");
      } else {
        setErrorMsg(json.message || "Không thể gửi đăng ký, vui lòng thử lại!");
      }
    } catch {
      setErrorMsg("Lỗi kết nối máy chủ, vui lòng thử lại hoặc gọi hotline trực tiếp!");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="dang-ky-hoc-thu"
      className="py-16 sm:py-20 bg-slate-50 dark:bg-slate-900/50 border-t border-slate-200/80 dark:border-slate-800"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Cột trái: Hệ thống cơ sở & thông tin liên hệ */}
          <div className="lg:col-span-6 space-y-6">
            <div>
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${theme.softBg} ${theme.softText} ${theme.softBorder}`}
              >
                <Building2 className="w-3.5 h-3.5" />
                {branches.length > 1 ? `Hệ thống ${branches.length} cơ sở` : "Liên hệ trung tâm"}
              </span>
              <h2 className="mt-3 text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                Đăng ký học thử &amp; Tư vấn lộ trình
              </h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Để lại thông tin để thầy cô liên hệ tư vấn miễn phí, kiểm tra đầu vào và sắp xếp ca
                học thử phù hợp nhất cho học viên.
              </p>
            </div>

            {/* Danh sách cơ sở */}
            <div className="space-y-3">
              {branches.map((br, idx) => (
                <div
                  key={br.id}
                  className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                      {branches.length > 1 ? `Cơ sở ${idx + 1}: ` : ""}
                      {br.name}
                    </h3>
                    {br.is_root && branches.length > 1 && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        Trụ sở chính
                      </span>
                    )}
                  </div>
                  {br.address && (
                    <p className="text-xs text-slate-600 dark:text-slate-400 flex items-start gap-2">
                      <MapPin className="w-3.5 h-3.5 mt-0.5 shrink-0 text-slate-400" />
                      <span>{br.address}</span>
                    </p>
                  )}
                  {br.phone && (
                    <a
                      href={`tel:${br.phone.replace(/\s+/g, "")}`}
                      className={`inline-flex items-center gap-2 text-xs font-bold ${theme.softText} hover:underline`}
                    >
                      <Phone className="w-3.5 h-3.5 shrink-0" />
                      <span>Hotline: {br.phone}</span>
                    </a>
                  )}
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-3 text-xs text-slate-600 dark:text-slate-300">
              {profile.working_hours && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  <span>{profile.working_hours}</span>
                </div>
              )}
              {profile.contact_email && (
                <a
                  href={`mailto:${profile.contact_email}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300"
                >
                  <Mail className="w-3.5 h-3.5 text-slate-400" />
                  <span>{profile.contact_email}</span>
                </a>
              )}
            </div>

            {/* Mạng xã hội */}
            {(profile.facebook_url ||
              profile.zalo_url ||
              profile.youtube_url ||
              profile.tiktok_url) && (
              <div className="flex flex-wrap gap-2">
                {profile.zalo_url && (
                  <a
                    href={profile.zalo_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-sky-50 text-sky-700 border border-sky-200 hover:bg-sky-100 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800 transition"
                  >
                    Zalo tư vấn <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                {profile.facebook_url && (
                  <a
                    href={profile.facebook_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800 transition"
                  >
                    Facebook <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                {profile.youtube_url && (
                  <a
                    href={profile.youtube_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800 transition"
                  >
                    YouTube <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                {profile.tiktok_url && (
                  <a
                    href={profile.tiktok_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 text-slate-800 border border-slate-200 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700 transition"
                  >
                    TikTok <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            )}

            {/* Bản đồ Google Maps (nếu trung tâm gắn) */}
            {profile.map_embed_url && (
              <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-xs aspect-[16/9]">
                <iframe
                  src={profile.map_embed_url}
                  className="w-full h-full border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  title={`Bản đồ ${school.name}`}
                />
              </div>
            )}
          </div>

          {/* Cột phải: Form đăng ký học thử */}
          {profile.show_trial_form && (
            <div className="lg:col-span-6">
              <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/90 dark:border-slate-800 shadow-xl shadow-slate-900/5 p-6 sm:p-8">
                {submitted ? (
                  <div className="py-10 text-center space-y-4">
                    <div className="w-14 h-14 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                      <CheckCircle2 className="w-8 h-8" />
                    </div>
                    <h3 className="text-xl font-black text-slate-900 dark:text-white">
                      Đăng ký thành công!
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
                      Trung tâm <strong>{school.name}</strong> đã nhận được thông tin và sẽ liên hệ
                      qua số điện thoại của bạn trong thời gian sớm nhất.
                    </p>
                    <button
                      type="button"
                      onClick={() => setSubmitted(false)}
                      className={`px-5 py-2.5 rounded-xl text-xs font-bold shadow-md transition cursor-pointer ${theme.primaryBtn}`}
                    >
                      Gửi thêm đăng ký khác
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                      <h3 className="text-lg font-black text-slate-900 dark:text-white">
                        Phiếu đăng ký tư vấn / học thử miễn phí
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Điền nhanh trong 30 giây — trung tâm sẽ gọi xác nhận lịch phù hợp.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                          Họ tên phụ huynh / học viên <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={parentName}
                          onChange={(e) => setParentName(e.target.value)}
                          placeholder="VD: Chị Lan / Anh Minh"
                          className={`w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 ${theme.ring}`}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                          Số điện thoại Zalo / liên hệ <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="tel"
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="VD: 0912 345 678"
                          className={`w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 ${theme.ring}`}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                          Tên &amp; độ tuổi bé (tùy chọn)
                        </label>
                        <input
                          type="text"
                          value={studentName}
                          onChange={(e) => setStudentName(e.target.value)}
                          placeholder="VD: Bé Minh Khôi (8 tuổi)"
                          className={`w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 ${theme.ring}`}
                        />
                      </div>

                      {branches.length > 1 ? (
                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                            Chọn cơ sở muốn học
                          </label>
                          <select
                            value={branchId}
                            onChange={(e) => setBranchId(e.target.value)}
                            className={`w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 ${theme.ring}`}
                          >
                            {branches.map((br) => (
                              <option key={br.id} value={br.id}>
                                {br.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      ) : (
                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                            Chương trình quan tâm
                          </label>
                          {programs.length > 0 ? (
                            <select
                              value={programInterest}
                              onChange={(e) => setProgramInterest(e.target.value)}
                              className={`w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 ${theme.ring}`}
                            >
                              <option value="">-- Chọn khóa học / Tư vấn chung --</option>
                              {programs.map((p) => (
                                <option key={p.id} value={p.title}>
                                  {p.title}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <input
                              type="text"
                              value={programInterest}
                              onChange={(e) => setProgramInterest(e.target.value)}
                              placeholder="VD: Piano cơ bản, Guitar..."
                              className={`w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 ${theme.ring}`}
                            />
                          )}
                        </div>
                      )}
                    </div>

                    {branches.length > 1 && (
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                          Chương trình / môn học quan tâm
                        </label>
                        {programs.length > 0 ? (
                          <select
                            value={programInterest}
                            onChange={(e) => setProgramInterest(e.target.value)}
                            className={`w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 ${theme.ring}`}
                          >
                            <option value="">-- Chọn khóa học / Tư vấn chung --</option>
                            {programs.map((p) => (
                              <option key={p.id} value={p.title}>
                                {p.title}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type="text"
                            value={programInterest}
                            onChange={(e) => setProgramInterest(e.target.value)}
                            placeholder="VD: Piano cơ bản, Guitar, Thanh nhạc..."
                            className={`w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 ${theme.ring}`}
                          />
                        )}
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Khung giờ rảnh hoặc ghi chú thêm
                      </label>
                      <textarea
                        rows={3}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="VD: Bé rảnh tối Thứ 2-4-6 sau 18h, muốn đăng ký học thử 1 buổi..."
                        className={`w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 resize-none ${theme.ring}`}
                      />
                    </div>

                    {errorMsg && (
                      <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs font-semibold text-rose-700 dark:text-rose-300">
                        {errorMsg}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className={`w-full py-3 px-5 rounded-xl font-black text-sm shadow-lg transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 ${theme.primaryBtn}`}
                    >
                      <Send className="w-4 h-4" />
                      <span>{submitting ? "Đang gửi đăng ký..." : "Gửi đăng ký học thử ngay"}</span>
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
