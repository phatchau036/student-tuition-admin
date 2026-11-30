"use client";

import React from "react";
import { getDayNameVi } from "@/lib/tuition";
import { StudentData } from "./parentTypes";
import { BookOpen, CheckCircle2, Clock, FileText, MessageSquare, Star, X } from "lucide-react";

interface ParentDiaryTabProps {
  activeStudent: StudentData;
}

export const ParentDiaryTab: React.FC<ParentDiaryTabProps> = ({ activeStudent }) => {
  return (
    <div className="space-y-3.5 ui-fade-in">
      {/* Header card */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
              Sổ Theo Dõi Học Tập &amp; Dặn Dò
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Cập nhật nhận xét buổi học, đánh giá sao và bài tập về nhà
            </p>
          </div>
        </div>
        <span className="text-xs font-semibold px-2.5 py-1 rounded-xl bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/60 shrink-0">
          {activeStudent.lesson_history?.length || 0} buổi học
        </span>
      </div>

      {!activeStudent.lesson_history || activeStudent.lesson_history.length === 0 ? (
        <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-center space-y-2">
          <BookOpen className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Chưa có ghi nhận buổi học nào
          </p>
          <p className="text-[11px] text-slate-400 dark:text-slate-500 max-w-sm mx-auto">
            Giáo viên phụ trách sẽ ghi nhận xét và bài tập về nhà sau mỗi buổi học trên lớp.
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
                <div className="flex items-start justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {dayName}, ngày {ld}/{lm}/{ly}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        <Clock className="w-3 h-3 text-slate-400" />
                        <span>
                          {lesson.status === "attended"
                            ? `${lesson.start_time} (${lesson.actual_minutes} phút)`
                            : lesson.start_time}
                        </span>
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1.5 flex-wrap">
                      <span>
                        Thầy/Cô: <strong>{lesson.teacher_name}</strong>
                      </span>
                      {lesson.class_name && <span>• Lớp: {lesson.class_name}</span>}
                    </p>
                  </div>

                  <div className="shrink-0 text-right space-y-1">
                    {lesson.status === "attended" ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
                        <CheckCircle2 className="w-3 h-3" /> Đã tham gia
                      </span>
                    ) : lesson.status === "absent_excused" ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60">
                        <Clock className="w-3 h-3" /> Vắng có phép
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60">
                        <X className="w-3 h-3" /> Vắng không phép
                      </span>
                    )}

                    {lesson.rating && lesson.status === "attended" && (
                      <div className="flex items-center justify-end gap-0.5">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`w-3.5 h-3.5 ${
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

                {lesson.teacher_notes ? (
                  <div className="p-3 rounded-xl bg-indigo-50/60 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/50 space-y-1">
                    <span className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5">
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Nhận xét của Giáo viên</span>
                    </span>
                    <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
                      &ldquo;{lesson.teacher_notes}&rdquo;
                    </p>
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-400 dark:text-slate-500 italic">
                    {lesson.status === "attended"
                      ? "Buổi học này chưa có ghi chú nhận xét chi tiết."
                      : "Học viên vắng buổi học này."}
                  </p>
                )}

                {lesson.homework && (
                  <div className="p-3 rounded-xl bg-amber-50/60 dark:bg-amber-950/40 border border-amber-100 dark:border-amber-900/50 space-y-1">
                    <span className="text-[11px] font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5" />
                      <span>Dặn dò &amp; Bài tập về nhà</span>
                    </span>
                    <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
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
