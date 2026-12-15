"use client";

import React, { useMemo, useState } from "react";
import { ClassRoom, Student, Subject, Teacher } from "@/lib/types";
import { useToast } from "@/components/ui/Toast";
import { ClassDetailDrawer } from "@/features/classes/components/ClassDetailDrawer";
import {
  ClassFilterBar,
  SortMode,
  StatusCapacityFilter,
} from "@/features/classes/components/ClassFilterBar";
import { ClassFormDrawer } from "@/features/classes/components/ClassFormDrawer";
import { ClassListViews } from "@/features/classes/components/ClassListViews";
import { ClassSummaryMetric, buildClassMetrics } from "@/features/classes/components/classMetrics";
import { ChevronLeft, ChevronRight, Layers, Plus, Trash2, X } from "lucide-react";

interface ClassManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
  inlineMode?: boolean;
  classes: ClassRoom[];
  teachers: Teacher[];
  subjects: Subject[];
  students: Student[];
  schoolId?: string;
  crowdedThreshold?: number;
  onRefresh: () => void;
  onSelectStudent?: (student: Student) => void;
}

function buildPageList(safePage: number, totalPages: number): Array<number | "dots"> {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
  const pages: Array<number | "dots"> = [1];
  if (safePage > 3) pages.push("dots");
  const start = Math.max(2, safePage - 1);
  const end = Math.min(totalPages - 1, safePage + 1);
  for (let p = start; p <= end; p++) pages.push(p);
  if (safePage < totalPages - 2) pages.push("dots");
  pages.push(totalPages);
  return pages;
}

/** Không gian quản lý danh sách lớp học quy mô lớn: KPI lọc nhanh, bảng/lưới gọn, phân trang & ngăn kéo trượt. */
export const ClassManagementModal: React.FC<ClassManagementModalProps> = ({
  isOpen,
  onClose,
  inlineMode = false,
  classes,
  teachers,
  subjects,
  students,
  schoolId,
  crowdedThreshold = 80,
  onRefresh,
  onSelectStudent,
}) => {
  const { showToast } = useToast();

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSubjectFilter, setSelectedSubjectFilter] = useState("ALL");
  const [selectedTeacherFilter, setSelectedTeacherFilter] = useState("ALL");
  const [statusCapacityFilter, setStatusCapacityFilter] = useState<StatusCapacityFilter>("ALL");
  const [sortMode, setSortMode] = useState<SortMode>("name_asc");
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(20);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<ClassRoom | null>(null);
  const [formSessionKey, setFormSessionKey] = useState(0);
  const [detailClassId, setDetailClassId] = useState<string | null>(null);
  const [classToDelete, setClassToDelete] = useState<ClassRoom | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const metrics = useMemo(
    () => buildClassMetrics(classes, teachers, students, crowdedThreshold),
    [classes, teachers, students, crowdedThreshold]
  );

  const summary = useMemo(() => {
    let activeCount = 0;
    let totalEnrolled = 0;
    let crowdedOrFullCount = 0;
    let missingTeacherCount = 0;
    for (const m of metrics) {
      if (m.cls.status !== "closed") activeCount++;
      totalEnrolled += m.studentCount;
      if (m.hasFullShift || m.hasCrowdedShift) crowdedOrFullCount++;
      if (m.hasMissingTeacher) missingTeacherCount++;
    }
    return {
      total: metrics.length,
      activeCount,
      closedCount: metrics.length - activeCount,
      totalEnrolled,
      crowdedOrFullCount,
      missingTeacherCount,
    };
  }, [metrics]);

  const filteredMetrics = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = metrics.filter((m) => {
      if (q && !m.searchText.includes(q)) return false;
      if (selectedSubjectFilter !== "ALL" && m.cls.subject_id !== selectedSubjectFilter) {
        return false;
      }
      if (
        selectedTeacherFilter !== "ALL" &&
        !m.uniqueTeachers.some((t) => t.id === selectedTeacherFilter)
      ) {
        return false;
      }
      if (statusCapacityFilter === "active") return m.cls.status !== "closed";
      if (statusCapacityFilter === "closed") return m.cls.status === "closed";
      if (statusCapacityFilter === "full") return m.hasFullShift;
      if (statusCapacityFilter === "crowded") return m.hasCrowdedShift;
      if (statusCapacityFilter === "crowded_or_full") return m.hasFullShift || m.hasCrowdedShift;
      if (statusCapacityFilter === "available")
        return m.hasAvailableShift && m.cls.status !== "closed";
      if (statusCapacityFilter === "missing_teacher") return m.hasMissingTeacher;
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortMode === "students_desc") return b.studentCount - a.studentCount;
      if (sortMode === "load_desc") return b.peakPercent - a.peakPercent;
      if (sortMode === "newest") {
        return String(b.cls.created_at || "").localeCompare(String(a.cls.created_at || ""));
      }
      return a.cls.name.localeCompare(b.cls.name, "vi");
    });
    return sorted;
  }, [
    metrics,
    searchQuery,
    selectedSubjectFilter,
    selectedTeacherFilter,
    statusCapacityFilter,
    sortMode,
  ]);

  if (!isOpen && !inlineMode) return null;

  const totalPages = Math.max(1, Math.ceil(filteredMetrics.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const pagedMetrics = filteredMetrics.slice(startIndex, startIndex + pageSize);
  const detailMetric: ClassSummaryMetric | null = detailClassId
    ? metrics.find((m) => m.cls.id === detailClassId) || null
    : null;

  const hasActiveFilter =
    Boolean(searchQuery.trim()) ||
    selectedSubjectFilter !== "ALL" ||
    selectedTeacherFilter !== "ALL" ||
    statusCapacityFilter !== "ALL";

  const resetAllFilters = () => {
    setSearchQuery("");
    setSelectedSubjectFilter("ALL");
    setSelectedTeacherFilter("ALL");
    setStatusCapacityFilter("ALL");
    setCurrentPage(1);
  };

  const openCreateForm = () => {
    setEditingClass(null);
    setFormSessionKey((k) => k + 1);
    setIsFormOpen(true);
  };

  const openEditForm = (cls: ClassRoom) => {
    setDetailClassId(null);
    setEditingClass(cls);
    setFormSessionKey((k) => k + 1);
    setIsFormOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!classToDelete) return;
    try {
      setIsDeleting(true);
      const token = typeof window !== "undefined" ? localStorage.getItem("admin_token") : null;
      const headers: Record<string, string> = {};
      if (token) headers["Authorization"] = `Bearer ${token}`;
      if (schoolId) headers["x-school-id"] = schoolId;

      const res = await fetch(`/api/classes?id=${classToDelete.id}`, {
        method: "DELETE",
        headers,
      });
      const json = await res.json();
      if (json.success) {
        showToast(json.message || "Đã xóa lớp học!", "success");
        if (detailClassId === classToDelete.id) setDetailClassId(null);
        setClassToDelete(null);
        onRefresh();
      } else {
        showToast(json.message || "Xóa lớp thất bại!", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ!", "error");
    } finally {
      setIsDeleting(false);
    }
  };

  const containerClass = inlineMode
    ? "w-full font-sans bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden ui-fade-in"
    : "fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 font-sans";

  const cardShellClass = inlineMode
    ? "flex flex-col"
    : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-6xl shadow-2xl flex flex-col max-h-[94vh] overflow-hidden ui-scale-in";

  return (
    <div className={containerClass}>
      <div className={cardShellClass}>
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/30 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <Layers className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight">
                  Quản Lý Lớp Học
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800 tabular-nums">
                  {summary.total} lớp
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Bấm vào lớp để xem chi tiết ca dạy &amp; danh sách học viên
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={openCreateForm}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition flex items-center gap-1.5 cursor-pointer min-h-[40px]"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Thêm lớp học</span>
            </button>
            {!inlineMode && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng"
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>

        <ClassFilterBar
          summary={summary}
          crowdedThreshold={crowdedThreshold}
          searchQuery={searchQuery}
          selectedSubjectFilter={selectedSubjectFilter}
          selectedTeacherFilter={selectedTeacherFilter}
          statusCapacityFilter={statusCapacityFilter}
          sortMode={sortMode}
          viewMode={viewMode}
          hasActiveFilter={hasActiveFilter}
          subjects={subjects}
          teachers={teachers}
          onSearchChange={(val) => {
            setSearchQuery(val);
            setCurrentPage(1);
          }}
          onSubjectChange={(val) => {
            setSelectedSubjectFilter(val);
            setCurrentPage(1);
          }}
          onTeacherChange={(val) => {
            setSelectedTeacherFilter(val);
            setCurrentPage(1);
          }}
          onStatusCapacityChange={(val) => {
            setStatusCapacityFilter(val);
            setCurrentPage(1);
          }}
          onSortChange={(val) => {
            setSortMode(val);
            setCurrentPage(1);
          }}
          onViewModeChange={setViewMode}
          onResetFilters={resetAllFilters}
        />

        <div className="p-4 sm:p-6 flex-1 overflow-y-auto">
          {filteredMetrics.length === 0 ? (
            <div className="text-center py-14 px-4 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-2xl bg-slate-50/50 dark:bg-slate-950/20 space-y-2.5">
              <Layers className="w-8 h-8 text-indigo-500 mx-auto" />
              <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                {hasActiveFilter ? "Không có lớp học khớp bộ lọc" : "Chưa có lớp học nào"}
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                {hasActiveFilter
                  ? "Thử xóa bộ lọc hoặc tìm bằng tên lớp, mã lớp hoặc giáo viên khác."
                  : 'Bấm "Thêm lớp học" ở góc phải để thiết lập lớp học đầu tiên.'}
              </p>
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="px-3.5 py-1.5 text-xs font-bold rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  Đặt lại bộ lọc
                </button>
              )}
            </div>
          ) : (
            <ClassListViews
              items={pagedMetrics}
              viewMode={viewMode}
              onSelect={(id) => setDetailClassId(id)}
              onEdit={openEditForm}
              onDelete={(cls) => setClassToDelete(cls)}
            />
          )}
        </div>

        {filteredMetrics.length > 0 && (
          <div className="px-4 sm:px-6 py-3 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/30 flex items-center justify-between gap-3 flex-wrap text-xs">
            <div className="flex items-center gap-3 text-slate-600 dark:text-slate-400">
              <span>
                Hiển thị{" "}
                <strong className="text-slate-900 dark:text-white tabular-nums">
                  {startIndex + 1}–{Math.min(startIndex + pageSize, filteredMetrics.length)}
                </strong>{" "}
                /{" "}
                <strong className="text-slate-900 dark:text-white tabular-nums">
                  {filteredMetrics.length}
                </strong>{" "}
                lớp
              </span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value) || 20);
                  setCurrentPage(1);
                }}
                className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold outline-none cursor-pointer"
              >
                <option value={20}>20 / trang</option>
                <option value={50}>50 / trang</option>
                <option value={100}>100 / trang</option>
              </select>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage(Math.max(1, safePage - 1))}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
                aria-label="Trang trước"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              {buildPageList(safePage, totalPages).map((item, idx) =>
                item === "dots" ? (
                  <span key={`d-${idx}`} className="px-1.5 text-slate-400">
                    ...
                  </span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setCurrentPage(item)}
                    className={`min-w-[28px] h-7 px-2 rounded-lg font-bold transition cursor-pointer tabular-nums ${
                      item === safePage
                        ? "bg-indigo-600 text-white"
                        : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700"
                    }`}
                  >
                    {item}
                  </button>
                )
              )}
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage(Math.min(totalPages, safePage + 1))}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
                aria-label="Trang sau"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      <ClassDetailDrawer
        key={detailMetric?.cls.id ?? "closed"}
        metric={detailMetric}
        crowdedThreshold={crowdedThreshold}
        onClose={() => setDetailClassId(null)}
        onEdit={openEditForm}
        onDelete={(cls) => setClassToDelete(cls)}
        onSelectStudent={onSelectStudent}
      />

      {isFormOpen && (
        <ClassFormDrawer
          key={`${editingClass?.id ?? "new"}-${formSessionKey}`}
          isOpen={true}
          editingClass={editingClass}
          teachers={teachers}
          subjects={subjects}
          schoolId={schoolId}
          onClose={() => setIsFormOpen(false)}
          onSaved={onRefresh}
        />
      )}

      {classToDelete && (
        <div className="fixed inset-0 z-60 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 ui-scale-in">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 flex items-center justify-center mx-auto ring-4 ring-rose-50 dark:ring-rose-950/30">
              <Trash2 className="w-6 h-6 stroke-[2.2]" />
            </div>
            <div className="text-center space-y-1">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Xác nhận xóa lớp học?
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Bạn có chắc chắn muốn xóa lớp{" "}
                <strong className="text-slate-800 dark:text-slate-200">{classToDelete.name}</strong>
                ?
              </p>
              {classToDelete.student_count && classToDelete.student_count > 0 ? (
                <p className="text-[11px] text-amber-600 font-semibold bg-amber-50 dark:bg-amber-950/50 p-2 rounded-xl mt-2">
                  Lưu ý: Lớp đang có {classToDelete.student_count} học sinh. Các học sinh sẽ được
                  chuyển về trạng thái chưa gán lớp.
                </p>
              ) : null}
            </div>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setClassToDelete(null)}
                className="flex-1 py-2.5 text-xs font-bold rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 transition cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="flex-1 py-2.5 text-xs font-bold rounded-xl bg-rose-600 hover:bg-rose-700 text-white shadow-sm transition disabled:opacity-50 cursor-pointer"
              >
                {isDeleting ? "Đang xóa..." : "Xóa vĩnh viễn"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
