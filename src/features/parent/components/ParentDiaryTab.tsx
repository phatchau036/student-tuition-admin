"use client";

import React from "react";
import { getDayNameVi } from "@/lib/tuition";
import { StudentData } from "./parentTypes";
import { BookOpen, CheckCircle2, Clock, X, Star } from "lucide-react";

interface ParentDiaryTabProps {
  activeStudent: StudentData;
}

export const ParentDiaryTab: React.FC<ParentDiaryTabProps> = ({ activeStudent }) => {
  return (
    <div className="space-y-3.5 animate-in fade-in duration-150">
      {/* Banner giới thiệu */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
              Sổ Theo Dõi Học Tập & Dặn Dò
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Cập nhật kết quả buổi học, đánh giá sao và bài tập về nhà
            </p>
          </div>
        </div>
        <span className="text-xs font-bold px-2.5 py-1 rounded-xl bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 shrink-0">
          {activeStudent.lesson_history?.length || 0} buổi học
        </span>
      </div>

      {/* Danh sách các buổi học */}
      {!activeStudent.lesson_history || activeStudent.lesson_history.length === 0 ? (
        <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-center space-y-2">
          <BookOpen className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
          <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
            Chưa có ghi nhận buổi học nào
          </p>
          <p className="text-[11px] text-slate-400 max-w-sm mx-auto">
            Thầy cô phụ trách sẽ ghi nhận xét và bài tập sau mỗi buổi học trên lớp. Phụ huynh vui
            lòng kiểm tra lại sau nhé!
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {activeStudent.lesson_history.map((lesson) => {
            const dayName = getDayNameVi(lesson.date);
            const [ly, lm, ld] = lesson.date.split("-");

            return (
              <div
                key={lesson.id}
                className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3"
              >
                {/* Header Buổi học */}
                <div className="flex items-start justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-black text-slate-900 dark:text-white">
                        {dayName}, ngày {ld}/{lm}/{ly}
                      </span>
                      <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        ⏰ {lesson.start_time} ({lesson.actual_minutes} phút)
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                      <span>
                        Thầy/Cô: <strong>{lesson.teacher_name}</strong>
                      </span>
                      {lesson.class_name && <span>• Lớp: {lesson.class_name}</span>}
                    </p>
                  </div>

                  {/* Trạng thái đi học */}
                  <div className="shrink-0 text-right space-y-1">
                    {lesson.status === "attended" ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200">
                        <CheckCircle2 className="w-3 h-3" /> Đã tham gia
                      </span>
                    ) : lesson.status === "absent_excused" ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-200">
                        <Clock className="w-3 h-3" /> Vắng có phép
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border border-rose-200">
                        <X className="w-3 h-3" /> Vắng không phép
                      </span>
                    )}

                    {/* Đánh giá sao */}
                    {lesson.rating && lesson.status === "attended" && (
                      <div className="flex items-center justify-end gap-0.5">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`w-3 h-3 ${
                              s <= (lesson.rating || 5)
                                ? "text-amber-400 fill-amber-400"
                                : "text-slate-200 dark:text-slate-700"
                            }`}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Lời nhận xét của thầy cô */}
                {lesson.teacher_notes ? (
                  <div className="p-3 rounded-xl bg-indigo-50/60 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/50 space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300 flex items-center gap-1">
                      💬 Lời nhận xét của Thầy/Cô:
                    </span>
                    <p className="text-xs text-slate-800 dark:text-slate-200 font-medium italic leading-relaxed">
                      &ldquo;{lesson.teacher_notes}&rdquo;
                    </p>
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-400 italic">
                    Buổi học này chưa có ghi chú nhận xét chi tiết.
                  </p>
                )}

                {/* Bài tập về nhà */}
                {lesson.homework && (
                  <div className="p-3 rounded-xl bg-amber-50/60 dark:bg-amber-950/40 border border-amber-100 dark:border-amber-900/50 space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300 flex items-center gap-1">
                      📝 Dặn dò & Bài tập về nhà:
                    </span>
                    <p className="text-xs text-slate-800 dark:text-slate-200 font-medium leading-relaxed">
                      {lesson.homework}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
