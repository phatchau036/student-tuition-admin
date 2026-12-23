"use client";

import React, { useState } from "react";
import { CheckCircle2, ChevronDown, Minus, Plus, Send } from "lucide-react";
import type { PublicSchoolWebsiteData } from "@/types/website";
import type { WebsiteThemeMeta } from "./websiteTheme";

interface TrialRegistrationSectionProps {
  data: PublicSchoolWebsiteData;
  theme: WebsiteThemeMeta;
  preselectedProgram?: string;
  showFaq?: boolean;
}

export const TrialRegistrationSection: React.FC<TrialRegistrationSectionProps> = ({
  data,
  theme,
  preselectedProgram = "",
  showFaq = true,
}) => {
  const { school, branches, subjects, profile, programs } = data;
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
  const [openFaqIdx, setOpenFaqIdx] = useState<number>(0);

  if (preselectedProgram !== prevPreselected) {
    setPrevPreselected(preselectedProgram);
    if (preselectedProgram) {
      setProgramInterest(preselectedProgram);
    }
  }

  const baseChoices =
    programs.length > 0 ? programs.map((p) => p.title) : subjects.length > 0 ? subjects : [];
  const programChoices =
    programInterest &&
    !baseChoices.includes(programInterest) &&
    programInterest !== "Cần tư vấn thêm"
      ? [programInterest, ...baseChoices]
      : baseChoices;

  const inputClass = `w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-sm border border-slate-200 bg-[#F7F8FA] text-slate-900 placeholder:text-slate-400 outline-none focus:bg-white focus:ring-2 ${theme.ring}`;
  const selectClass = `appearance-none w-full h-10 pl-3.5 pr-9 text-xs sm:text-sm rounded-sm border border-slate-200 bg-[#F7F8FA] text-slate-900 outline-none focus:bg-white focus:ring-2 ${theme.ring}`;

  const renderProgramField = () => (
    <div>
      <label className="block text-xs font-bold text-slate-700 mb-1">Chương trình quan tâm</label>
      {programChoices.length > 0 ? (
        <div className="relative">
          <select
            value={programInterest}
            onChange={(e) => setProgramInterest(e.target.value)}
            className={selectClass}
          >
            <option value="">-- Chọn bộ môn / chương trình --</option>
            {programChoices.map((title) => (
              <option key={title} value={title}>
                {title}
              </option>
            ))}
            <option value="Cần tư vấn thêm">Cần tư vấn thêm</option>
          </select>
          <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
      ) : (
        <input
          type="text"
          value={programInterest}
          onChange={(e) => setProgramInterest(e.target.value)}
          placeholder="VD: Piano, Guitar, Thanh nhạc..."
          className={inputClass}
        />
      )}
    </div>
  );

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

  if (!profile.show_trial_form && (!showFaq || profile.faqs.length === 0)) return null;

  return (
    <section
      id="dang-ky-hoc-thu"
      className="py-14 sm:py-16 bg-white border-t border-slate-200/80 scroll-mt-16"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div
          className={`grid grid-cols-1 ${
            showFaq && profile.faqs.length > 0 && profile.show_trial_form
              ? "lg:grid-cols-12 gap-10"
              : "max-w-2xl mx-auto"
          } items-start`}
        >
          {/* LEFT: FAQ ACCORDION */}
          {showFaq && profile.faqs.length > 0 && (
            <div className={profile.show_trial_form ? "lg:col-span-6 space-y-5" : "space-y-5"}>
              <div>
                <h2 className="text-xl sm:text-2xl font-extrabold uppercase tracking-wide text-slate-900">
                  Câu hỏi thường gặp (FAQ)
                </h2>
                <div className={`w-12 h-0.5 ${theme.accentBg} mt-2.5`} />
              </div>

              <div className="space-y-2.5">
                {profile.faqs.map((item, idx) => {
                  const isOpen = openFaqIdx === idx;
                  return (
                    <div
                      key={idx}
                      className="border border-slate-200 bg-[#FAFAFA] rounded-sm overflow-hidden"
                    >
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setOpenFaqIdx(isOpen ? -1 : idx)}
                        className="w-full px-4 py-3.5 text-left flex items-center gap-3 hover:bg-slate-100/70 transition cursor-pointer"
                      >
                        <span
                          className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition ${
                            isOpen
                              ? `${theme.accentBg} text-white border-transparent`
                              : "border-slate-400 text-slate-500"
                          }`}
                        >
                          {isOpen ? <Minus className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                        </span>
                        <span className="text-xs sm:text-sm font-bold text-slate-900 leading-snug">
                          {item.question}
                        </span>
                      </button>
                      {isOpen && (
                        <div className="px-4 pb-4 pl-12 text-xs sm:text-sm text-slate-600 leading-relaxed bg-white border-t border-slate-100 pt-3">
                          {item.answer}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* RIGHT: COMMERCIAL TRIAL REGISTRATION CARD */}
          {profile.show_trial_form && (
            <div
              className={
                showFaq && profile.faqs.length > 0 ? "lg:col-span-6 space-y-5" : "space-y-5"
              }
            >
              <div>
                <h2 className="text-xl sm:text-2xl font-extrabold uppercase tracking-wide text-slate-900">
                  Đăng ký học thử miễn phí
                </h2>
                <div className={`w-12 h-0.5 ${theme.accentBg} mt-2.5`} />
              </div>

              <div className="p-6 sm:p-7 rounded-sm border border-slate-200 bg-white shadow-xs">
                {submitted ? (
                  <div className="py-8 text-center space-y-4">
                    <div className="w-14 h-14 mx-auto rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
                      <CheckCircle2 className="w-7 h-7" />
                    </div>
                    <h3 className="text-lg font-extrabold text-slate-900">
                      Đăng ký học thử thành công!
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
                      Cảm ơn Quý phụ huynh đã quan tâm đến <strong>{school.name}</strong>. Bộ phận
                      giáo vụ đã nhận thông tin và sẽ liên hệ xếp lịch học thử sớm nhất.
                    </p>
                    <button
                      type="button"
                      onClick={() => setSubmitted(false)}
                      className="px-4 py-2 rounded-sm text-xs font-bold text-slate-700 border border-slate-300 hover:bg-slate-50 cursor-pointer"
                    >
                      Đăng ký thêm cho bé khác
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-3.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Họ tên Phụ huynh / Học viên *
                        </label>
                        <input
                          type="text"
                          required
                          value={parentName}
                          onChange={(e) => setParentName(e.target.value)}
                          placeholder="Vui lòng nhập họ tên"
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Số điện thoại liên hệ *
                        </label>
                        <input
                          type="tel"
                          inputMode="numeric"
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="VD: 0912 345 678"
                          className={inputClass}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Tên học viên &amp; Độ tuổi
                        </label>
                        <input
                          type="text"
                          value={studentName}
                          onChange={(e) => setStudentName(e.target.value)}
                          placeholder="VD: Bé Minh Khôi (8 tuổi)"
                          className={inputClass}
                        />
                      </div>

                      {branches.length > 1 ? (
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            Cơ sở muốn theo học
                          </label>
                          <div className="relative">
                            <select
                              value={branchId}
                              onChange={(e) => setBranchId(e.target.value)}
                              className={selectClass}
                            >
                              {branches.map((br) => (
                                <option key={br.id} value={br.id}>
                                  {br.name}
                                </option>
                              ))}
                            </select>
                            <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          </div>
                        </div>
                      ) : (
                        renderProgramField()
                      )}
                    </div>

                    {branches.length > 1 && renderProgramField()}

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Ghi chú khung giờ mong muốn
                      </label>
                      <textarea
                        rows={3}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="VD: Muốn học thử tối Thứ 4 hoặc cuối tuần..."
                        className={inputClass}
                      />
                    </div>

                    {errorMsg && (
                      <div className="p-2.5 rounded-sm bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
                        {errorMsg}
                      </div>
                    )}

                    <div className="flex justify-end pt-1">
                      <button
                        type="submit"
                        disabled={submitting}
                        className={`w-full sm:w-auto px-8 py-3 rounded-sm text-xs font-extrabold uppercase tracking-wider shadow-sm inline-flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60 ${theme.ctaBtn}`}
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{submitting ? "Đang gửi..." : "Đăng ký ngay"}</span>
                      </button>
                    </div>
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
