/**
 * studentCatalogSelection.ts — Đồng bộ lựa chọn danh mục (`level`, `subject`, `tuitionPackage`, `class`)
 * khi mở `StudentFormModal` ở chế độ chỉnh sửa, đảm bảo giá trị hiển thị trên `<select>` và
 * bản xem trước học phí luôn khớp với dữ liệu thực trong DB.
 */
import type { Student, LevelSurcharge, Subject, TuitionPackage, ClassRoom } from "@/lib/types";

export interface FallbackOption {
  id: string;
  label: string;
}

export interface FallbackLevelOption extends FallbackOption {
  surchargeAmount: number;
  surchargeType: "fixed" | "percent";
  levelName: string;
}

export interface FallbackPackageOption extends FallbackOption {
  amount: number;
  name: string;
}

export interface StudentFormCatalogResolution {
  levelId: string;
  fallbackLevelOption: FallbackLevelOption | null;
  subjectId: string;
  fallbackSubjectOption: FallbackOption | null;
  tuitionPackageId: string;
  fallbackPackageOption: FallbackPackageOption | null;
  classId: string;
  fallbackClassOption: FallbackOption | null;
}

export function resolveStudentFormCatalogSelection(
  student: Student,
  catalogs: {
    levels: LevelSurcharge[];
    subjects: Subject[];
    tuitionPackages: TuitionPackage[];
    classes: ClassRoom[];
  }
): StudentFormCatalogResolution {
  const { levels, subjects, tuitionPackages, classes } = catalogs;

  // 1. Môn học
  const rawSubjectId = String(student.subject_id || "").trim();
  const rawSubjectName = String(student.subject_name || "").trim();
  let subjectId = "";
  let fallbackSubjectOption: FallbackOption | null = null;
  if (rawSubjectId) {
    if (subjects.some((s) => s.id === rawSubjectId)) {
      subjectId = rawSubjectId;
    } else if (rawSubjectName) {
      const nameMatch = subjects.find(
        (s) => s.name.trim().toLowerCase() === rawSubjectName.toLowerCase()
      );
      if (nameMatch) {
        subjectId = nameMatch.id;
      } else {
        subjectId = rawSubjectId;
        fallbackSubjectOption = {
          id: rawSubjectId,
          label: `${rawSubjectName} (ngoài danh mục chi nhánh)`,
        };
      }
    }
  }

  // 2. Level / Trình độ
  const rawLevelId = String(student.level_id || "").trim();
  const rawLevelName = String(student.level_name || "").trim();
  let levelId = levels[0]?.id ?? "";
  let fallbackLevelOption: FallbackLevelOption | null = null;
  if (rawLevelId) {
    if (levels.some((l) => l.id === rawLevelId)) {
      levelId = rawLevelId;
    } else if (rawLevelName && rawLevelName !== "Chưa phân loại") {
      const nameMatch = levels.find(
        (l) => l.level_name.trim().toLowerCase() === rawLevelName.toLowerCase()
      );
      if (nameMatch) {
        levelId = nameMatch.id;
      } else {
        levelId = rawLevelId;
        fallbackLevelOption = {
          id: rawLevelId,
          label: `${rawLevelName} (ngoài danh mục chi nhánh)`,
          surchargeAmount: Number(student.level_surcharge_raw ?? student.level_surcharge ?? 0),
          surchargeType: student.level_surcharge_type === "percent" ? "percent" : "fixed",
          levelName: rawLevelName,
        };
      }
    } else {
      levelId = rawLevelId;
      fallbackLevelOption = {
        id: rawLevelId,
        label: "-- Chưa phân loại (Level cũ đã xóa — chọn lại) --",
        surchargeAmount: 0,
        surchargeType: "fixed",
        levelName: "Chưa phân loại",
      };
    }
  }

  // 3. Gói học phí
  const rawPkgId = String(student.tuition_package_id || "").trim();
  const rawPkgName = String(student.tuition_package_name || "").trim();
  const studentBaseAmt = Number(student.tuition_base_amount || 0);
  let tuitionPackageId = "";
  let fallbackPackageOption: FallbackPackageOption | null = null;
  if (rawPkgId) {
    if (tuitionPackages.some((p) => p.id === rawPkgId)) {
      tuitionPackageId = rawPkgId;
    } else if (rawPkgName) {
      const exactMatch = tuitionPackages.find(
        (p) =>
          p.name.trim().toLowerCase() === rawPkgName.toLowerCase() &&
          Number(p.amount) === studentBaseAmt
      );
      if (exactMatch) {
        tuitionPackageId = exactMatch.id;
      } else {
        tuitionPackageId = rawPkgId;
        fallbackPackageOption = {
          id: rawPkgId,
          label: `${rawPkgName} (ngoài danh mục chi nhánh)`,
          amount: studentBaseAmt,
          name: rawPkgName,
        };
      }
    }
  }

  // 4. Lớp học
  const rawClassId = String(student.class_id || "").trim();
  const rawClassName = String(student.class_name || "").trim();
  let classId = "";
  let fallbackClassOption: FallbackOption | null = null;
  if (rawClassId) {
    if (classes.some((c) => c.id === rawClassId)) {
      classId = rawClassId;
    } else if (rawClassName) {
      classId = rawClassId;
      fallbackClassOption = {
        id: rawClassId,
        label: `${rawClassName} (ngoài danh mục chi nhánh)`,
      };
    }
  }

  return {
    levelId,
    fallbackLevelOption,
    subjectId,
    fallbackSubjectOption,
    tuitionPackageId,
    fallbackPackageOption,
    classId,
    fallbackClassOption,
  };
}
