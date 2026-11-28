"use client";

import React from "react";
import { DbRow } from "@/lib/types";
import { formatScheduleCompact } from "@/lib/shiftDetection";
import { TeacherStudent, TeacherClassItem, TeacherMakeupItem } from "./teacherTypes";
import {
  Phone,
  Award,
  Clock,
  MessageCircle,
  GraduationCap,
  Layers,
  CalendarCheck,
  Sparkles,
  Calendar,
} from "lucide-react";

interface TeacherStudentsMakeupsTabProps {
  mode: "classes" | "all" | "makeups";
  teacherId?: string;
  students: TeacherStudent[];
  filteredStudents: TeacherStudent[];
  classes: TeacherClassItem[];
  filteredMakeups: TeacherMakeupItem[];
  onOpenUpgrade: (st: TeacherStudent | TeacherMakeupItem) => void;
}

export const TeacherStudentsMakeupsTab: React.FC<TeacherStudentsMakeupsTabProps> = ({
  mode,
  teacherId,
  students,
  filteredStudents,
  classes,
  filteredMakeups,
  onOpenUpgrade,
}) => {
  if (mode === "all") {
    return (
      <div className="space-y-3">
        {filteredStudents.map((st) => (
          <div
            key={st.id}
            className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs hover:border-blue-400/50 transition space-y-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">{st.name}</h3>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                    {st.level_name || "Chưa phân loại"}
                  </span>
                </div>

                <p className="text-xs text-slate-500 flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                  <span>{st.phone}</span>
                  {st.class_name && (
                    <span className="ml-1 px-2 py-0.2 rounded-md bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 text-[10px] font-black border border-emerald-200 dark:border-emerald-800">
                      🏫 {st.class_name} {st.class_room ? `(${st.class_room})` : ""}
                    </span>
                  )}
                  {st.available_minutes !== undefined && st.available_minutes > 0 && (
                    <span className="ml-1 px-2 py-0.2 rounded-md bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 text-[10px] font-black">
                      ⏱️ Quỹ bù: {(st.available_minutes / 60).toFixed(1).replace(".0", "")}h
                    </span>
                  )}
                </p>
              </div>

              <button
                onClick={() => onOpenUpgrade(st)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 text-xs font-bold transition shrink-0"
                title="Nâng cấp hoặc thay đổi Level/Grade"
              >
                <Award className="w-3.5 h-3.5 text-purple-600" />
                <span>Đổi Level</span>
              </button>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 text-xs space-y-1.5">
              <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300 font-medium">
                <Clock className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                <span className="font-semibold text-slate-900 dark:text-white">Lịch học:</span>
                <span>
                  {st.schedule_preset_name
                    ? `${st.schedule_preset_name} • ${st.hours_per_week || 3}h/tuần`
                    : `${st.hours_per_week || 3}h/tuần (${st.registered_days || "Chưa chọn ngày"})`}
                </span>
              </div>

              {st.study_time_detail && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 pl-5">
                  {st.study_time_detail}
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-1 text-xs">
              {st.zalo_link && (
                <a
                  href={st.zalo_link}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-50 text-blue-700 hover:bg-blue-100 dark:bg-blue-950/50 dark:text-blue-300 font-semibold transition"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-blue-600" />
                  <span>Chat Zalo</span>
                </a>
              )}
              {st.phone ? (
                <a
                  href={`tel:${st.phone}`}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300 font-semibold transition"
                >
                  <Phone className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Gọi Điện</span>
                </a>
              ) : (
                <span className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold px-2 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40">
                  Chưa có SĐT
                </span>
              )}
            </div>
          </div>
        ))}

        {filteredStudents.length === 0 && (
          <div className="py-12 text-center text-slate-400 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
            <GraduationCap className="w-8 h-8 mx-auto text-slate-300 mb-2" />
            <p className="text-sm">Chưa có học sinh nào được phân công cho giáo viên này.</p>
          </div>
        )}
      </div>
    );
  }

  if (mode === "classes") {
    return (
      <div className="space-y-3.5">
        <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-xs text-emerald-900 dark:text-emerald-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Lớp học và thời khóa biểu thầy/cô phụ trách:</span>
          </div>
          <strong className="text-emerald-700 dark:text-emerald-300 font-black">
            {classes.length} lớp
          </strong>
        </div>

        {classes.map((cls) => {
          let scheduleItemsList: Array<{
            day: string;
            start_time: string;
            end_time: string;
          }> = [];
          try {
            if (cls.schedule_json) scheduleItemsList = JSON.parse(cls.schedule_json);
          } catch {
            /* Bỏ qua JSON lỗi */
          }

          let myAssignments: Array<{
            teacher_id: string;
            day?: string;
            start_time: string;
            end_time: string;
            role?: string;
          }> = [];
          try {
            if (cls.teacher_assignments_json) {
              const allAss = JSON.parse(cls.teacher_assignments_json);
              if (Array.isArray(allAss)) {
                myAssignments = allAss.filter((a) => a.teacher_id === teacherId);
              }
            }
          } catch {
            /* Bỏ qua JSON lỗi */
          }

          return (
            <div
              key={cls.id}
              className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                      {cls.name}
                    </h3>
                    {cls.code && (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {cls.code}
                      </span>
                    )}
                    {cls.subject_name && (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                        {cls.subject_name}
                      </span>
                    )}
                  </div>

                  {cls.room && (
                    <p className="text-xs text-slate-500 font-medium mt-1 flex items-center gap-1">
                      <span>📍 Phòng:</span>
                      <strong className="text-slate-800 dark:text-slate-200">{cls.room}</strong>
                    </p>
                  )}
                </div>

                <div className="text-right shrink-0">
                  <span className="text-xs font-bold px-2.5 py-1 rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    {cls.student_count || 0} học sinh
                  </span>
                </div>
              </div>

              {myAssignments.length > 0 && (
                <div className="p-2.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-xs space-y-1.5">
                  <div className="text-[11px] font-black uppercase text-emerald-800 dark:text-emerald-300 flex items-center justify-between">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-emerald-600" /> Ca phân công của Thầy/Cô:
                    </span>
                    <span className="text-[10px] text-slate-500 font-semibold">
                      Tối đa: {cls.max_students} HS/ca
                    </span>
                  </div>
                  <div className="flex flex-col gap-1.5 pt-0.5">
                    {myAssignments.map((ma, idx) => {
                      const [mSh] = (ma.start_time || "00:00").split(":").map(Number);
                      const [mEh] = (ma.end_time || "23:59").split(":").map(Number);
                      let caStudentsCount = 0;
                      for (const st of students) {
                        if (st.class_id === cls.id) {
                          let match = false;
                          if (st.schedule_details_json) {
                            try {
                              const p = JSON.parse(st.schedule_details_json);
                              if (Array.isArray(p)) {
                                match = p.some((item: DbRow) => {
                                  const matchD =
                                    !ma.day ||
                                    ma.day === "Tất cả các ngày" ||
                                    ma.day.includes(item.day);
                                  if (!matchD) return false;
                                  const [sH] = (item.start_time || "18:00").split(":").map(Number);
                                  return sH >= mSh && sH < mEh;
                                });
                              }
                            } catch {
                              /* Bỏ qua JSON lỗi */
                            }
                          } else if (st.study_time_detail) {
                            const m = st.study_time_detail.match(/(\d{1,2})(?::(\d{2})|h)/);
                            if (m) {
                              const sH = parseInt(m[1], 10);
                              match = sH >= mSh && sH < mEh;
                            }
                          }
                          if (match) caStudentsCount++;
                        }
                      }

                      const caPercent = Math.min(
                        100,
                        Math.round((caStudentsCount / (cls.max_students || 15)) * 100)
                      );

                      return (
                        <div
                          key={idx}
                          className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-800 shadow-xs space-y-1.5"
                        >
                          <div className="flex items-center justify-between text-xs font-bold">
                            <span className="text-slate-800 dark:text-slate-200">
                              {ma.day && ma.day !== "Tất cả các ngày" ? `${ma.day}: ` : ""}
                              {ma.start_time} - {ma.end_time} {ma.role ? `(${ma.role})` : ""}
                            </span>
                            <span className="font-mono text-[11px] font-black px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                              {caStudentsCount}/{cls.max_students} HS
                            </span>
                          </div>

                          <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                            <div
                              style={{ width: `${caPercent}%` }}
                              className={`h-full rounded-full transition-all duration-300 ${
                                caStudentsCount >= cls.max_students
                                  ? "bg-rose-500"
                                  : caPercent >= 80
                                    ? "bg-amber-500"
                                    : caPercent > 0
                                      ? "bg-emerald-600"
                                      : "bg-transparent"
                              }`}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {scheduleItemsList.length > 0 && (
                <div className="text-xs text-slate-500 flex items-center gap-1.5 flex-wrap pt-1 border-t border-slate-100 dark:border-slate-800">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    Giờ mở lớp chung:
                  </span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {formatScheduleCompact(scheduleItemsList).map((txt, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
                      >
                        {txt}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {classes.length === 0 && (
          <div className="py-12 text-center text-slate-400 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
            <Layers className="w-8 h-8 mx-auto text-slate-300 mb-2" />
            <p className="text-sm">Hiện giáo viên chưa được phân công đứng lớp cố định nào.</p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
        <CalendarCheck className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <div>
          <p className="font-bold">Danh sách học sinh đăng ký HỌC BÙ:</p>
          <p className="text-[11px] opacity-90">
            Học sinh tham gia lớp học bù được đánh dấu huy hiệu nổi bật màu cam để giáo viên dễ dàng
            theo dõi và kèm cặp.
          </p>
        </div>
      </div>

      {filteredMakeups.map((mk) => (
        <div
          key={mk.id}
          className="p-4 rounded-2xl bg-white dark:bg-slate-900 border-2 border-amber-400/70 shadow-md shadow-amber-500/5 space-y-3"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {mk.student_name}
                </h3>
                <span className="px-2.5 py-0.5 rounded-md text-xs font-black uppercase tracking-wider bg-amber-500 text-white shadow-xs flex items-center gap-1 animate-pulse">
                  <Sparkles className="w-3 h-3" />
                  HỌC BÙ
                </span>
                <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border border-purple-200">
                  {mk.level_name || "Chưa phân loại"}
                </span>
              </div>

              <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-1">
                <Phone className="w-3.5 h-3.5 text-slate-400" />
                <span>{mk.student_phone}</span>
              </p>
            </div>

            <button
              onClick={() => onOpenUpgrade(mk)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 text-xs font-bold border border-purple-200 shrink-0"
              title="Thay đổi Level/Grade"
            >
              <Award className="w-3.5 h-3.5 text-purple-600" />
              <span>Đổi Level</span>
            </button>
          </div>

          <div className="p-3 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-900/40 text-xs space-y-1.5">
            <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
              <Calendar className="w-4 h-4 text-amber-600" />
              <span>Ngày học bù:</span>
              <span className="text-amber-700 dark:text-amber-400 font-bold text-sm">
                {mk.makeup_date} {mk.makeup_time ? `(${mk.makeup_time})` : ""}
              </span>
            </div>

            <div className="text-[11px] text-slate-600 dark:text-slate-400 pl-6 space-y-0.5">
              <p>
                Bù cho ngày nghỉ:{" "}
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {mk.absence_date}
                </span>
              </p>
              {mk.absence_reason && <p>Lý do nghỉ: {mk.absence_reason}</p>}
              {mk.note && <p className="italic text-amber-700">Ghi chú: {mk.note}</p>}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1 text-xs">
            {mk.student_phone && (
              <a
                href={`https://zalo.me/${mk.student_phone.replace(/\D/g, "")}`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 text-blue-700 hover:bg-blue-100 font-bold"
              >
                <MessageCircle className="w-3.5 h-3.5 text-blue-600" />
                <span>Chat Zalo</span>
              </a>
            )}
            {mk.student_phone ? (
              <a
                href={`tel:${mk.student_phone}`}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold transition"
              >
                <Phone className="w-3.5 h-3.5 text-slate-500" />
                <span>Gọi Điện</span>
              </a>
            ) : (
              <span className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold px-2 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40">
                Chưa có SĐT
              </span>
            )}
          </div>
        </div>
      ))}

      {filteredMakeups.length === 0 && (
        <div className="py-12 text-center text-slate-400 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
          <CalendarCheck className="w-8 h-8 mx-auto text-slate-300 mb-2" />
          <p className="text-sm">Hiện chưa có học sinh nào đăng ký học bù.</p>
        </div>
      )}
    </div>
  );
};
