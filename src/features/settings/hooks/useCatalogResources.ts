"use client";

import { useState, useCallback } from "react";
import type { FormEvent } from "react";
import type { Subject, TuitionPackage } from "@/lib/types";

interface UseCatalogResourcesParams {
  initialSubjects: Subject[];
  initialPackages: TuitionPackage[];
  syncVersion?: number;
  baseTuition: number;
  schoolId?: string;
  getRequestHeaders: () => Record<string, string>;
  onSaved: () => void;
  showToast: (message: string, type: "success" | "error" | "info") => void;
}

/** Quản lý tài nguyên lưu tức thì của cơ sở: Bộ môn (/api/subjects) & Gói học phí (/api/packages). */
export function useCatalogResources({
  initialSubjects,
  initialPackages,
  syncVersion = 0,
  baseTuition,
  schoolId,
  getRequestHeaders,
  onSaved,
  showToast,
}: UseCatalogResourcesParams) {
  // Subjects state
  const [subjects, setSubjects] = useState<Subject[]>(initialSubjects);
  const [newSubjectName, setNewSubjectName] = useState("");
  const [newSubjectColor, setNewSubjectColor] = useState("indigo");
  const [isAddingSubject, setIsAddingSubject] = useState(false);

  // Tuition Packages state
  const defaultBase = baseTuition > 0 ? baseTuition : 1000000;
  const [packages, setPackages] = useState<TuitionPackage[]>(initialPackages);
  const [isPackageFormOpen, setIsPackageFormOpen] = useState(false);
  const [isSavingPackage, setIsSavingPackage] = useState(false);
  const [isEditingPkgId, setIsEditingPkgId] = useState<string | null>(null);
  const [editingPkgIsActive, setEditingPkgIsActive] = useState<number>(1);

  const [prevSyncVersion, setPrevSyncVersion] = useState(syncVersion);
  if (syncVersion !== prevSyncVersion) {
    setPrevSyncVersion(syncVersion);
    setSubjects(initialSubjects);
    setPackages(initialPackages);
  }
  const [newPkgName, setNewPkgName] = useState("");
  const [newPkgAmount, setNewPkgAmount] = useState<number>(defaultBase);
  const [newPkgOriginalAmount, setNewPkgOriginalAmount] = useState<number>(defaultBase);
  const [newPkgCycleUnit, setNewPkgCycleUnit] = useState<"month" | "week">("month");
  const [newPkgCycleValue, setNewPkgCycleValue] = useState<number>(1);
  const [newPkgDiscountType, setNewPkgDiscountType] = useState<"none" | "percent" | "amount">(
    "none"
  );
  const [newPkgDiscountValue, setNewPkgDiscountValue] = useState<number>(0);
  const [newPkgBenefits, setNewPkgBenefits] = useState<string>("");

  const handleAddSubject = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!newSubjectName.trim()) {
      showToast("Vui lòng nhập tên môn học!", "error");
      return;
    }
    try {
      setIsAddingSubject(true);
      const res = await fetch("/api/subjects", {
        method: "POST",
        headers: getRequestHeaders(),
        body: JSON.stringify({
          action: "create",
          school_id: schoolId || undefined,
          name: newSubjectName.trim(),
          description: "",
          color: newSubjectColor,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(data.message || "Đã thêm môn học mới!", "success");
        setSubjects((prev) => [
          ...prev,
          {
            id: data.subject_id,
            name: newSubjectName.trim(),
            description: "",
            color: newSubjectColor,
            is_active: 1,
          },
        ]);
        setNewSubjectName("");
        onSaved();
      } else {
        showToast(data.message || "Thêm môn học thất bại!", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ!", "error");
    } finally {
      setIsAddingSubject(false);
    }
  };

  const handleDeleteSubject = async (id: string) => {
    try {
      const res = await fetch("/api/subjects", {
        method: "POST",
        headers: getRequestHeaders(),
        body: JSON.stringify({ action: "delete", id, school_id: schoolId || undefined }),
      });
      const data = await res.json();
      if (data.success) {
        showToast("Đã xóa môn học!", "success");
        setSubjects((prev) => prev.filter((s) => s.id !== id));
        onSaved();
      } else {
        showToast(data.message || "Xóa môn học thất bại!", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ!", "error");
    }
  };

  const resetPackageForm = useCallback(() => {
    const base = baseTuition > 0 ? baseTuition : 1000000;
    setIsEditingPkgId(null);
    setEditingPkgIsActive(1);
    setNewPkgName("");
    setNewPkgAmount(base);
    setNewPkgOriginalAmount(base);
    setNewPkgCycleUnit("month");
    setNewPkgCycleValue(1);
    setNewPkgDiscountType("none");
    setNewPkgDiscountValue(0);
    setNewPkgBenefits("");
  }, [baseTuition]);

  const handleOpenAddPackage = () => {
    resetPackageForm();
    setIsPackageFormOpen(true);
  };

  const handleStartEditPackage = (pkg: TuitionPackage) => {
    setIsEditingPkgId(pkg.id);
    setEditingPkgIsActive(pkg.is_active ?? 1);
    setNewPkgName(pkg.name);
    setNewPkgAmount(pkg.amount);
    setNewPkgOriginalAmount(pkg.original_amount || pkg.amount);
    setNewPkgCycleUnit(pkg.cycle_unit);
    setNewPkgCycleValue(pkg.cycle_value);
    setNewPkgDiscountType(pkg.discount_type || "none");
    setNewPkgDiscountValue(pkg.discount_value || 0);
    setNewPkgBenefits(pkg.benefits || "");
    setIsPackageFormOpen(true);
  };

  const handleCancelEditPackage = () => {
    resetPackageForm();
    setIsPackageFormOpen(false);
  };

  const handleCreateOrUpdatePackage = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!newPkgName.trim()) {
      showToast("Vui lòng nhập tên gói học phí!", "error");
      return;
    }
    try {
      setIsSavingPackage(true);
      const isEdit = Boolean(isEditingPkgId);
      const res = await fetch("/api/packages", {
        method: "POST",
        headers: getRequestHeaders(),
        body: JSON.stringify({
          action: isEdit ? "update" : "create",
          id: isEditingPkgId,
          school_id: schoolId || undefined,
          name: newPkgName.trim(),
          amount: Number(newPkgAmount) || 0,
          original_amount: Number(newPkgOriginalAmount || newPkgAmount) || 0,
          cycle_unit: newPkgCycleUnit,
          cycle_value: Number(newPkgCycleValue) || 1,
          discount_type: newPkgDiscountType,
          discount_value: Number(newPkgDiscountValue) || 0,
          benefits: newPkgBenefits.trim(),
          is_active: isEdit ? editingPkgIsActive : 1,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(data.message, "success");
        const query = schoolId ? `?school_id=${schoolId}` : "";
        const pkgRes = await fetch(`/api/packages${query}`, { headers: getRequestHeaders() });
        const pkgData = await pkgRes.json();
        if (pkgData.success) {
          setPackages(pkgData.data);
        }
        resetPackageForm();
        setIsPackageFormOpen(false);
        onSaved();
      } else {
        showToast(data.message || "Lỗi khi lưu gói học phí!", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ!", "error");
    } finally {
      setIsSavingPackage(false);
    }
  };

  const handleTogglePackageActive = async (pkgId: string) => {
    try {
      const res = await fetch("/api/packages", {
        method: "POST",
        headers: getRequestHeaders(),
        body: JSON.stringify({ action: "toggle_active", id: pkgId, school_id: schoolId }),
      });
      const data = await res.json();
      if (data.success) {
        setPackages((prev) =>
          prev.map((p) => (p.id === pkgId ? { ...p, is_active: p.is_active === 1 ? 0 : 1 } : p))
        );
        showToast(data.message, "success");
        onSaved();
      } else {
        showToast(data.message || "Cập nhật trạng thái gói thất bại!", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ!", "error");
    }
  };

  const handleDeletePackage = async (pkgId: string) => {
    try {
      const res = await fetch("/api/packages", {
        method: "POST",
        headers: getRequestHeaders(),
        body: JSON.stringify({ action: "delete", id: pkgId, school_id: schoolId }),
      });
      const data = await res.json();
      if (data.success) {
        setPackages((prev) => prev.filter((p) => p.id !== pkgId));
        if (isEditingPkgId === pkgId) {
          handleCancelEditPackage();
        }
        showToast(data.message, "success");
        onSaved();
      } else {
        showToast(data.message || "Xóa gói học phí thất bại!", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ!", "error");
    }
  };

  return {
    subjects,
    newSubjectName,
    setNewSubjectName,
    newSubjectColor,
    setNewSubjectColor,
    isAddingSubject,
    handleAddSubject,
    handleDeleteSubject,
    packages,
    isPackageFormOpen,
    isSavingPackage,
    isEditingPkgId,
    newPkgName,
    setNewPkgName,
    newPkgAmount,
    setNewPkgAmount,
    newPkgOriginalAmount,
    setNewPkgOriginalAmount,
    newPkgCycleUnit,
    setNewPkgCycleUnit,
    newPkgCycleValue,
    setNewPkgCycleValue,
    newPkgDiscountType,
    setNewPkgDiscountType,
    newPkgDiscountValue,
    setNewPkgDiscountValue,
    newPkgBenefits,
    setNewPkgBenefits,
    handleOpenAddPackage,
    handleStartEditPackage,
    handleCancelEditPackage,
    handleCreateOrUpdatePackage,
    handleTogglePackageActive,
    handleDeletePackage,
  };
}
