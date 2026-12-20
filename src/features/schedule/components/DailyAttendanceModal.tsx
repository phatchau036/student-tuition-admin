"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import { Student, Teacher, ClassRoom, DbRow } from "@/lib/types";
import { getDayNameVi, getTodayDateStr } from "@/lib/tuition";
import {
  AttendanceEntryState,
  DailyMakeupAttendanceItem,
  DailyShiftBlock,
  LoadedLessonEntry,
  buildDailyShifts,
  buildShiftRecordsPayload,
  hydrateAttendanceMapWithShifts,
  mergeDailyUserEditsAfterSave,
  parseLoadedLessons,
} from "@/features/schedule/utils/dailyAttendanceUtils";
import { useToast } from "@/components/ui/Toast";
import {
  CheckCircle2,
  Calendar,
  Clock,
  Star,
  Save,
  X,
  ChevronLeft,
  ChevronRight,
  Check,
  Sparkles,
} from "lucide-react";

interface DailyAttendanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  inlineMode?: boolean;
  classes: ClassRoom[];
  teachers: Teacher[];
  students: Student[];
  schoolId?: string;
  defaultMinutesPerSession?: number;
  refreshVersion?: number;
  onRefresh?: () => void;
}

export const DailyAttendanceModal: React.FC<DailyAttendanceModalProps> = ({
  isOpen,
  onClose,
  inlineMode = false,
  classes = [],
  teachers = [],
  students = [],
  schoolId,
  defaultMinutesPerSession = 90,
  refreshVersion = 0,
  onRefresh,
}) => {
  const { showToast } = useToast();
  /** Headers xác thực cho API nội bộ (admin/attendance yêu cầu attendance.manage). */
  const getAuthHeaders = (): Record<string, string> => {
    const token = typeof window !== "undefined" ? localStorage.getItem("admin_token") : null;
    const headers: Record<string, string> = {};
    if (token) headers["Authorization"] = `Bearer ${token}`;
    if (schoolId) headers["x-school-id"] = schoolId;
    return headers;
  };

  const [selectedDate, setSelectedDate] = useState<string>("");
  const [todayDateStr, setTodayDateStr] = useState<string>("");
  const [selectedClassFilter, setSelectedClassFilter] = useState<string>("all");
  const [rawLessonsMap, setRawLessonsMap] = useState<Record<string, AttendanceEntryState>>({});
  const [lessonsByStudent, setLessonsByStudent] = useState<Record<string, LoadedLessonEntry[]>>({});
  const [makeupsList, setMakeupsList] = useState<DailyMakeupAttendanceItem[]>([]);
  const [userEditsMap, setUserEditsMap] = useState<Record<string, AttendanceEntryState>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [savedSuccessShiftId, setSavedSuccessShiftId] = useState<string | null>(null);
  const [loadingAiKey, setLoadingAiKey] = useState<string | null>(null);
  const loadSeqRef = useRef(0);
  const prevLoadContextRef = useRef<{ date: string; schoolId?: string }>({
    date: "",
    schoolId: undefined,
  });
  const suppressRefreshVersionRef = useRef<number | null>(null);
  const suppressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (suppressTimerRef.current) clearTimeout(suppressTimerRef.current);
    };
  }, []);

  // Initialize date on mount or when opening modal
  useEffect(() => {
    if (typeof window !== "undefined") {
      const today = getTodayDateStr();
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Khởi tạo/tải dữ liệu một lần khi mount; modal remount bằng `key` mỗi lần mở nên không đồng bộ theo prop.
      setTodayDateStr(today);
      if (!selectedDate) {
        setSelectedDate(today);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Loader là hàm khai báo trong component, chỉ gọi khi mở modal/mount; thêm vào deps sẽ gây gọi lại vô hạn. Sẽ chuyển sang useCallback ở Giai đoạn 2.
  }, [isOpen]);

  // Load attendance data from backend when date changes
  const loadAttendance = async (
    dateStr: string,
    options?: { preserveEdits?: boolean; clearKeys?: Iterable<string> }
  ) => {
    if (!dateStr) return;
    const reqSeq = ++loadSeqRef.current;
    const preserveEdits = Boolean(options?.preserveEdits);
    if (!preserveEdits) {
      setUserEditsMap({});
    }
    try {
      const q = schoolId ? `&school_id=${encodeURIComponent(schoolId)}` : "";
      const res = await fetch(`/api/admin/attendance?date=${dateStr}${q}`, {
        headers: getAuthHeaders(),
      });
      const json = await res.json();
      if (reqSeq !== loadSeqRef.current) return;
      if (json.success && json.data) {
        const parsed = parseLoadedLessons((json.data.lessons_map as DbRow) || {});
        setRawLessonsMap(parsed.initialMap);
        setLessonsByStudent(parsed.lessonsByStudent);
        setMakeupsList(
          Array.isArray(json.data.makeups_list)
            ? (json.data.makeups_list as DailyMakeupAttendanceItem[])
            : []
        );
        if (preserveEdits) {
          setUserEditsMap((prev) =>
            options?.clearKeys ? mergeDailyUserEditsAfterSave(prev, options.clearKeys) : prev
          );
        }
      } else {
        setRawLessonsMap({});
        setLessonsByStudent({});
        setMakeupsList([]);
      }
    } catch {
      if (reqSeq === loadSeqRef.current) {
        setRawLessonsMap({});
        setLessonsByStudent({});
        setMakeupsList([]);
        showToast("Không thể tải thông tin điểm danh của ngày!", "error");
      }
    }
  };

  useEffect(() => {
    if ((isOpen || inlineMode) && selectedDate) {
      const prevCtx = prevLoadContextRef.current;
      const contextChanged = prevCtx.date !== selectedDate || prevCtx.schoolId !== schoolId;
      prevLoadContextRef.current = { date: selectedDate, schoolId };
      if (
        !contextChanged &&
        suppressRefreshVersionRef.current !== null &&
        suppressRefreshVersionRef.current === refreshVersion
      ) {
        suppressRefreshVersionRef.current = null;
        return;
      }
      loadAttendance(selectedDate, { preserveEdits: !contextChanged });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Loader là hàm khai báo trong component, chỉ gọi khi mở modal/đổi ngày hoặc Dashboard làm mới.
  }, [isOpen, inlineMode, selectedDate, schoolId, refreshVersion]);

  const dateToUse = selectedDate || todayDateStr || getTodayDateStr();
  const dayName = getDayNameVi(dateToUse);
  const [y, m, d] = dateToUse.split("-");
  const isToday = Boolean(todayDateStr && dateToUse === todayDateStr);
  const activeClasses = useMemo(
    () => (classes || []).filter((cls) => cls && cls.status !== "closed"),
    [classes]
  );

  const shiftsToday = useMemo(
    () =>
      buildDailyShifts({
        activeClasses,
        selectedClassFilter,
        teachers,
        students,
        lessonsByStudent,
        makeupsList,
        dayName,
        defaultMinutesPerSession,
      }),
    [
      activeClasses,
      selectedClassFilter,
      teachers,
      students,
      lessonsByStudent,
      makeupsList,
      dayName,
      defaultMinutesPerSession,
    ]
  );

  const attendanceMap = useMemo(() => {
    const hydrated = hydrateAttendanceMapWithShifts(
      rawLessonsMap,
      lessonsByStudent,
      makeupsList,
      shiftsToday
    );
    return { ...hydrated, ...userEditsMap };
  }, [rawLessonsMap, lessonsByStudent, makeupsList, shiftsToday, userEditsMap]);

  if (!isOpen && !inlineMode) return null;

  const handleShiftDate = (offsetDays: number) => {
    const [cy, cm, cd] = dateToUse.split("-").map(Number);
    const cur = new Date(cy, (cm || 1) - 1, (cd || 1) + offsetDays);
    const ny = cur.getFullYear();
    const nm = String(cur.getMonth() + 1).padStart(2, "0");
    const nd = String(cur.getDate()).padStart(2, "0");
    setSelectedDate(`${ny}-${nm}-${nd}`);
  };

  const handleUpdateRecord = (key: string, field: string, value: string | number) => {
    setUserEditsMap((prev) => {
      const current = prev[key] ||
        attendanceMap[key] || {
          status: "attended",
          teacher_notes: "",
          homework: "",
          rating: 5,
          isMarked: false,
        };
      return {
        ...prev,
        [key]: {
          ...current,
          [field]: value,
        },
      };
    });
  };

  const handleAiSuggest = async (recordKey: string, studentName: string, subjectName?: string) => {
    const current = attendanceMap[recordKey] || {
      status: "attended",
      teacher_notes: "",
      homework: "",
      rating: 5,
      isMarked: false,
    };
    try {
      setLoadingAiKey(recordKey);
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({
          action: "suggest_feedback",
          student_name: studentName,
          subject_name: subjectName || "Học viên",
          rating: current.rating || 5,
          keywords: current.teacher_notes,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setUserEditsMap((prev) => ({
          ...prev,
          [recordKey]: {
            ...(prev[recordKey] || current),
            teacher_notes: data.teacher_notes || current.teacher_notes,
            homework: data.homework || current.homework,
          },
        }));
        showToast("AI đã gợi ý nhận xét và bài tập thành công!", "success");
      } else {
        showToast(data.message || "Chưa thể tạo gợi ý AI", "error");
      }
    } catch {
      showToast("Lỗi kết nối khi gọi AI", "error");
    } finally {
      setLoadingAiKey(null);
    }
  };

  const handleSaveShiftAttendance = async (shift: DailyShiftBlock) => {
    if (shift.rows.length === 0) return;
    try {
      setIsSaving(true);
      const recordsToSave = buildShiftRecordsPayload(shift, attendanceMap);

      const res = await fetch("/api/admin/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({
          date: dateToUse,
          records: recordsToSave,
          school_id: schoolId,
        }),
      });

      const json = await res.json();
      if (json.success) {
        showToast(json.message, "success");
        setSavedSuccessShiftId(shift.id);
        setTimeout(() => setSavedSuccessShiftId(null), 3000);
        const savedKeys = shift.rows.map((r) => r.recordKey);
        await loadAttendance(dateToUse, { preserveEdits: true, clearKeys: savedKeys });
        suppressRefreshVersionRef.current = refreshVersion + 1;
        if (suppressTimerRef.current) clearTimeout(suppressTimerRef.current);
        suppressTimerRef.current = setTimeout(() => {
          suppressRefreshVersionRef.current = null;
        }, 500);
        onRefresh?.();
      } else {
        showToast(json.message || "Lưu điểm danh thất bại!", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ!", "error");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className={
        inlineMode
          ? "w-full font-sans"
          : "fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      }
    >
      <div
        className={
          inlineMode
            ? "bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl w-full flex flex-col overflow-hidden ui-fade-in"
            : "bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl w-full max-w-4xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden ui-scale-in"
        }
      >
        {/* Header */}
        {!inlineMode && (
          <div className="px-6 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-950/40 shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
                <CheckCircle2 className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                  Điểm Danh &amp; Sổ Bài Học Hàng Ngày
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Admin hoặc Giáo viên đều có thể điểm danh và cập nhật lời nhận xét buổi học
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        )}

        {/* Top Control Bar: Date Navigation & Class Filter */}
        <div className="p-4 sm:px-6 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          {/* Bộ chọn ngày */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => handleShiftDate(-1)}
              className="p-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
              title="Lùi 1 ngày"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <input
              type="date"
              value={dateToUse}
              onChange={(e) => {
                if (e.target.value) setSelectedDate(e.target.value);
              }}
              className="px-3 py-1.5 text-xs sm:text-sm font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 outline-none"
            />

            <button
              type="button"
              onClick={() => handleShiftDate(1)}
              className="p-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
              title="Tiến 1 ngày"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            {!isToday && todayDateStr && (
              <button
                type="button"
                onClick={() => setSelectedDate(todayDateStr)}
                className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 text-xs font-bold border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition cursor-pointer"
              >
                Hôm nay
              </button>
            )}

            <span className="text-xs font-black text-slate-900 dark:text-white px-2 py-1 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
              {dayName}, {d}/{m}/{y}
            </span>
          </div>

          {/* Lọc theo lớp học */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-500 shrink-0">Lớp:</span>
            <select
              value={selectedClassFilter}
              onChange={(e) => setSelectedClassFilter(e.target.value)}
              className="px-3 py-1.5 text-xs font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 outline-none cursor-pointer"
            >
              <option value="all">-- Tất cả các lớp ({activeClasses.length}) --</option>
              {activeClasses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Content: Danh sách ca và học sinh */}
        <div className="p-6 overflow-y-auto flex-1 space-y-5">
          {shiftsToday.length === 0 ? (
            <div className="py-16 text-center text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-3xl space-y-2">
              <Calendar className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-600" />
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                Không có ca học nào diễn ra vào {dayName} ({d}/{m}/{y})
              </p>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Hãy dùng bộ chọn ngày ở trên để chọn ngày có ca học hoặc kiểm tra lại thời khóa biểu
                trong Quản Lý Lớp Học.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {shiftsToday.map((shift) => {
                const isSaved = savedSuccessShiftId === shift.id;

                return (
                  <div
                    key={shift.id}
                    className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-sm space-y-4"
                  >
                    {/* Header ca học */}
                    <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 gap-3 flex-wrap">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-2.5 py-1 rounded-xl text-xs font-black bg-blue-600 text-white flex items-center gap-1 shadow-xs">
                            <Clock className="w-3.5 h-3.5" />
                            {shift.start_time} - {shift.end_time}
                          </span>
                          <strong className="text-sm font-extrabold text-slate-900 dark:text-white">
                            {shift.class_name}
                          </strong>
                          {shift.room && (
                            <span className="text-xs text-slate-500 font-medium">
                              📍 {shift.room}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                          Giáo viên đứng ca: <strong>{shift.teacher_name}</strong>
                        </p>
                      </div>

                      <span className="text-xs font-bold px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        {shift.rows.length} học viên trong ca
                      </span>
                    </div>

                    {/* Danh sách học sinh trong ca */}
                    {shift.rows.length === 0 ? (
                      <p className="text-xs text-slate-400 italic py-2">
                        Chưa có học sinh nào đăng ký ca học này vào {dayName}.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {shift.rows.map((row) => {
                          const st = row.student;
                          const recordKey = row.recordKey;
                          const currentRec = attendanceMap[recordKey] || {
                            status: "attended",
                            teacher_notes: "",
                            homework: "",
                            rating: 5,
                            isMarked: false,
                          };

                          return (
                            <div
                              key={row.rowKey}
                              className="p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700/70 space-y-3"
                            >
                              {/* Header học sinh & Huy hiệu đã điểm danh */}
                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300 font-black flex items-center justify-center text-xs">
                                    {(st.name || "H").slice(0, 1).toUpperCase()}
                                  </div>
                                  <div>
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <strong className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
                                        {st.name || "Học sinh"}
                                      </strong>
                                      {st.student_code && (
                                        <code className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 border border-slate-200 dark:border-slate-700">
                                          {st.student_code}
                                        </code>
                                      )}
                                      {row.isMakeup && (
                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-purple-100 text-purple-800 dark:bg-purple-950/70 dark:text-purple-300 border border-purple-300 dark:border-purple-800">
                                          Học bù
                                          {row.makeupAbsenceDate
                                            ? ` (nghỉ ${row.makeupAbsenceDate})`
                                            : ""}
                                        </span>
                                      )}
                                      {/* Huy hiệu thông báo nếu đã điểm danh ngày hôm đó */}
                                      {currentRec.isMarked ? (
                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300">
                                          <Check className="w-3 h-3" />
                                          <span>
                                            Đã điểm danh:{" "}
                                            {currentRec.status === "attended"
                                              ? "Có mặt"
                                              : currentRec.status === "absent_excused"
                                                ? "Vắng có phép"
                                                : "Không phép"}
                                          </span>
                                          <span className="text-[9px] opacity-75">
                                            (
                                            {currentRec.created_by === "admin"
                                              ? "bởi Quản lý"
                                              : currentRec.created_by === "parent"
                                                ? "bởi Phụ huynh"
                                                : "bởi Giáo viên"}
                                            )
                                          </span>
                                        </span>
                                      ) : (
                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-400">
                                          Chưa điểm danh
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-[11px] text-slate-400">
                                      SĐT: {st.phone || "—"}{" "}
                                      {st.level_name && `• Level: ${st.level_name}`} • Giờ vào:{" "}
                                      {row.effectiveStartTime} ({row.plannedMinutes}p)
                                    </p>
                                  </div>
                                </div>

                                {/* Đánh giá sao 1 -> 5 */}
                                <div className="flex items-center gap-1">
                                  <span className="text-[11px] text-slate-400 font-medium mr-1 hidden sm:inline">
                                    Đánh giá:
                                  </span>
                                  {[1, 2, 3, 4, 5].map((star) => (
                                    <button
                                      key={star}
                                      type="button"
                                      onClick={() => handleUpdateRecord(recordKey, "rating", star)}
                                      className="p-0.5 transition hover:scale-110 cursor-pointer"
                                    >
                                      <Star
                                        className={`w-4 h-4 ${
                                          star <= currentRec.rating
                                            ? "text-amber-400 fill-amber-400"
                                            : "text-slate-300 dark:text-slate-600"
                                        }`}
                                      />
                                    </button>
                                  ))}
                                </div>
                              </div>

                              {/* Bộ chọn 3 trạng thái: Có mặt / Vắng có phép / Không phép (LUÔN MỞ, KHÔNG KHÓA NÚT) */}
                              <div className="grid grid-cols-3 gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleUpdateRecord(recordKey, "status", "attended")
                                  }
                                  className={`py-1.5 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 border cursor-pointer ${
                                    currentRec.status === "attended"
                                      ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                                      : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                                  }`}
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Có mặt</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    handleUpdateRecord(recordKey, "status", "absent_excused")
                                  }
                                  className={`py-1.5 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 border cursor-pointer ${
                                    currentRec.status === "absent_excused"
                                      ? "bg-amber-500 text-white border-amber-500 shadow-sm"
                                      : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                                  }`}
                                >
                                  <Clock className="w-3.5 h-3.5" />
                                  <span>Vắng có phép</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    handleUpdateRecord(recordKey, "status", "absent_unexcused")
                                  }
                                  className={`py-1.5 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 border cursor-pointer ${
                                    currentRec.status === "absent_unexcused"
                                      ? "bg-rose-600 text-white border-rose-600 shadow-sm"
                                      : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                  }`}
                                >
                                  <X className="w-3.5 h-3.5" />
                                  <span>Không phép</span>
                                </button>
                              </div>
                              <p
                                className={`text-[10.5px] font-medium mt-1 flex items-center gap-1 ${
                                  row.isMakeup
                                    ? "text-purple-600 dark:text-purple-400"
                                    : currentRec.status === "absent_excused"
                                      ? "text-amber-600 dark:text-amber-400"
                                      : "text-slate-400 dark:text-slate-500"
                                }`}
                              >
                                <Clock className="w-3 h-3 shrink-0" />
                                <span>
                                  {row.isMakeup
                                    ? "Học bù · Chọn Có mặt để hoàn thành & khấu trừ quỹ giờ bù"
                                    : "Vắng có phép · Tự động cộng quỹ bù khi lưu điểm danh"}
                                </span>
                              </p>

                              {/* Tiêu đề & Nút AI Gợi Ý */}
                              <div className="flex items-center justify-between pt-1">
                                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                                  Nhận xét & Dặn dò bài tập:
                                </span>
                                <button
                                  type="button"
                                  disabled={loadingAiKey === recordKey}
                                  onClick={() =>
                                    handleAiSuggest(
                                      recordKey,
                                      st.name,
                                      st.subject_name || shift.class_name
                                    )
                                  }
                                  className="flex items-center gap-1 px-2.5 py-0.5 text-[10.5px] font-bold rounded-lg bg-gradient-to-r from-purple-50 to-indigo-50 dark:from-purple-950/40 dark:to-indigo-950/40 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800/80 hover:from-purple-100 hover:to-indigo-100 dark:hover:from-purple-900/50 dark:hover:to-indigo-900/50 transition shadow-2xs cursor-pointer active:scale-95 disabled:opacity-50"
                                  title="Bấm để AI tự động soạn nhận xét sư phạm và dặn dò bài tập về nhà"
                                >
                                  <Sparkles
                                    className={`w-3 h-3 text-amber-500 ${loadingAiKey === recordKey ? "animate-spin" : ""}`}
                                  />
                                  <span>
                                    {loadingAiKey === recordKey ? "AI đang viết..." : "✨ AI Gợi ý"}
                                  </span>
                                </button>
                              </div>

                              {/* Ô Nhận xét & Bài tập về nhà (LUÔN CHO PHÉP NHẬP / BỔ SUNG) */}
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <div>
                                  <input
                                    type="text"
                                    value={currentRec.teacher_notes}
                                    onChange={(e) =>
                                      handleUpdateRecord(recordKey, "teacher_notes", e.target.value)
                                    }
                                    placeholder="Nhận xét tiến bộ của học viên..."
                                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 focus:ring-2 focus:ring-emerald-500 outline-none"
                                  />
                                </div>
                                <div>
                                  <input
                                    type="text"
                                    value={currentRec.homework}
                                    onChange={(e) =>
                                      handleUpdateRecord(recordKey, "homework", e.target.value)
                                    }
                                    placeholder="Dặn dò bài tập về nhà..."
                                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 focus:ring-2 focus:ring-emerald-500 outline-none"
                                  />
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Nút lưu ca học */}
                    {shift.rows.length > 0 && (
                      <div className="pt-2 flex items-center justify-between border-t border-slate-100 dark:border-slate-800">
                        <div>
                          {isSaved && (
                            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 animate-in fade-in">
                              <Check className="w-4 h-4" /> Đã lưu điểm danh ca này thành công!
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => handleSaveShiftAttendance(shift)}
                          className="flex items-center gap-1.5 px-4.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-600/20 disabled:opacity-50 transition cursor-pointer"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>
                            {isSaving ? "Đang lưu..." : "Lưu Điểm Danh & Nhận Xét Ca Này"}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        {!inlineMode && (
          <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-xs hover:bg-slate-300 dark:hover:bg-slate-700 transition cursor-pointer"
            >
              Đóng
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
