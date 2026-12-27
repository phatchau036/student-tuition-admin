"use client";

import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import {
  Student,
  TimeSlot,
  LevelSurcharge,
  DiscountOption,
  Teacher,
  MonthFormat,
  TuitionPackage,
  Subject,
  SchedulePreset,
  DbRow,
  ClassRoom,
  SchoolAdmin,
  ReconciliationMode,
  ZaloReminderMode,
} from "@/lib/types";
import { getCurrentMonthStr, getTodayDateStr } from "@/lib/tuition";
import { studentAttendsClass } from "@/lib/studentShiftMatcher";
import { useToast } from "@/components/ui/Toast";
import { ChangePasswordModal } from "@/components/ui/ChangePasswordModal";
import { StudentFormModal } from "@/features/students/components/StudentFormModal";
import { MonthlyTuitionModal } from "@/features/tuition/components/MonthlyTuitionModal";
import { MakeUpClassesModal } from "@/features/schedule/components/MakeUpClassesModal";
import { ZaloReminderModal } from "@/features/tuition/components/ZaloReminderModal";
import { StudentDetailModal } from "@/features/students/components/StudentDetailModal";
import { ChangeStatusModal } from "@/features/students/components/ChangeStatusModal";
import { AppInfoModal } from "@/features/dashboard/components/AppInfoModal";
import { SmartExcelImportModal } from "@/features/students/components/SmartExcelImportModal";
import { QuickAuditModal } from "@/features/tuition/components/QuickAuditModal";
import { ClassroomScheduleMatrix } from "@/features/schedule/components/ClassroomScheduleMatrix";
import { AdminAiAssistantModal } from "@/features/ai/components/AdminAiAssistantModal";
import { CreateBranchModal } from "@/features/dashboard/components/CreateBranchModal";
import { EditBranchModal } from "@/features/dashboard/components/EditBranchModal";
import { ParentFeedbackInboxModal } from "@/features/dashboard/components/ParentFeedbackInboxModal";
import { DashboardSidebar, AdminSection } from "@/features/dashboard/components/DashboardSidebar";
import {
  FinanceTab,
  ManageTab,
  OperationsTab,
} from "@/features/dashboard/components/AdminWorkspaceTabs";
import { DashboardWorkspaces } from "@/features/dashboard/components/DashboardWorkspaces";
import {
  BulkConfirmModalState,
  DashboardBulkControls,
} from "@/features/dashboard/components/DashboardBulkControls";
import { exportStudentsToExcel } from "@/lib/exportExcel";
import { useLanguage } from "@/lib/i18n";
import { useTheme } from "@/lib/ThemeContext";
import { createLogger } from "@/lib/logger";
import { IpBlockedScreen } from "@/features/dashboard/components/IpBlockedScreen";
import { DashboardLoadingScreen } from "@/features/dashboard/components/DashboardLoadingScreen";
import { AdminLoginScreen } from "@/features/dashboard/components/AdminLoginScreen";
import { DashboardKpiCards } from "@/features/dashboard/components/DashboardKpiCards";
import {
  DashboardHeader,
  DashboardSchoolBranch,
} from "@/features/dashboard/components/DashboardHeader";
import { DashboardFilterBar } from "@/features/dashboard/components/DashboardFilterBar";
import { StudentTable } from "@/features/dashboard/components/StudentTable";

const log = createLogger("ui/Dashboard");

export default function Dashboard() {
  const { showToast } = useToast();
  const { language, t } = useLanguage();
  const { theme, toggleTheme } = useTheme();

  // Workspace navigation state
  const [activeSection, setActiveSection] = useState<AdminSection>("students");
  const [operationsTab, setOperationsTab] = useState<OperationsTab>("attendance");
  const [financeTab, setFinanceTab] = useState<FinanceTab>("summary");
  const [manageTab, setManageTab] = useState<ManageTab>("classes");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Selected Month
  const [selectedMonth, setSelectedMonth] = useState<string>("");

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Đồng bộ tháng mặc định phía client để tránh hydration mismatch SSR.
    setSelectedMonth(getCurrentMonthStr());
  }, []);

  // IP Restriction check state
  const [ipStatus, setIpStatus] = useState<{
    checked: boolean;
    allowed: boolean;
    client_ip?: string;
    school_name?: string;
    message?: string;
  }>({ checked: false, allowed: true });

  // Auth states for School Admin
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [adminUser, setAdminUser] = useState<SchoolAdmin | null>(null);
  const [loginUsername, setLoginUsername] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [isSubmittingLogin, setIsSubmittingLogin] = useState(false);

  const hasPerm = useCallback(
    (permKey: string): boolean => {
      if (!adminUser) return false;
      if (adminUser.is_owner === 1 || adminUser.permissions?.includes("*")) return true;
      return Boolean(adminUser.permissions?.includes(permKey));
    },
    [adminUser]
  );

  const canViewTuition = hasPerm("tuition.view") || hasPerm("tuition.override");
  const canViewRevenue = hasPerm("revenue.reports");

  // Overlay Modals state
  const [isMakeupModalOpen, setIsMakeupModalOpen] = useState(false);
  const [selectedStudentForMakeup, setSelectedStudentForMakeup] = useState<string | undefined>(
    undefined
  );
  const [isStudentModalOpen, setIsStudentModalOpen] = useState(false);
  const [studentToEdit, setStudentToEdit] = useState<Student | null>(null);
  const [slotPrefill, setSlotPrefill] = useState<{
    day?: string;
    time?: string;
    teacherId?: string;
    subjectId?: string;
    classId?: string;
  }>({});

  const [isMonthlyModalOpen, setIsMonthlyModalOpen] = useState(false);
  const [studentForMonthly, setStudentForMonthly] = useState<Student | null>(null);
  const [isZaloModalOpen, setIsZaloModalOpen] = useState(false);
  const [studentForZalo, setStudentForZalo] = useState<Student | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [studentForDetail, setStudentForDetail] = useState<Student | null>(null);
  const [isChangeStatusModalOpen, setIsChangeStatusModalOpen] = useState(false);
  const [studentForStatusChange, setStudentForStatusChange] = useState<Student | null>(null);
  const [isQuickAuditModalOpen, setIsQuickAuditModalOpen] = useState(false);
  const [studentForQuickAudit, setStudentForQuickAudit] = useState<Student | null>(null);

  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [isAppInfoModalOpen, setIsAppInfoModalOpen] = useState(false);
  const [isExcelImportModalOpen, setIsExcelImportModalOpen] = useState(false);
  const [isCreateBranchModalOpen, setIsCreateBranchModalOpen] = useState(false);
  const [branchToEdit, setBranchToEdit] = useState<DashboardSchoolBranch | null>(null);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const [isParentInboxOpen, setIsParentInboxOpen] = useState(false);
  const [parentFeedbackUnreadCount, setParentFeedbackUnreadCount] = useState(0);

  // Delete Student Confirmation
  const [studentToDelete, setStudentToDelete] = useState<Student | null>(null);
  const [isDeletingStudent, setIsDeletingStudent] = useState(false);

  // Data states
  const [students, setStudents] = useState<Student[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [timeSlots, setTimeSlots] = useState<TimeSlot[]>([]);
  const [levels, setLevels] = useState<LevelSurcharge[]>([]);
  const [discountPresets, setDiscountPresets] = useState<DiscountOption[]>([]);
  const [tuitionPackages, setTuitionPackages] = useState<TuitionPackage[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [schedulePresets, setSchedulePresets] = useState<SchedulePreset[]>([]);
  const [currentSchool, setCurrentSchool] = useState<DashboardSchoolBranch | null>(null);
  const [availableSchools, setAvailableSchools] = useState<DashboardSchoolBranch[]>([]);

  // Settings
  const [baseTuition, setBaseTuition] = useState<number>(0);
  const [durationMode, setDurationMode] = useState<"by_hours" | "by_sessions">("by_sessions");
  const [monthFormat, setMonthFormat] = useState<MonthFormat>("vietnamese");
  const [defaultHours, setDefaultHours] = useState<number>(3);
  const [defaultSessions, setDefaultSessions] = useState<number>(3);
  const [defaultStudyTime, setDefaultStudyTime] = useState<string>("18:00 - 19:00");
  const [defaultMinutesPerSession, setDefaultMinutesPerSession] = useState<number>(90);
  const [maxStudents, setMaxStudents] = useState<number>(10);
  const [crowdedThreshold, setCrowdedThreshold] = useState<number>(80);
  const [capacityMode, setCapacityMode] = useState<"by_slot" | "by_teacher">("by_slot");
  const [reconciliationMode, setReconciliationMode] = useState<ReconciliationMode>("manual");
  const [zaloReminderMode, setZaloReminderMode] = useState<ZaloReminderMode>("manual");
  const [zaloBotToken, setZaloBotToken] = useState<string>("");
  const [zaloOaSecretKey, setZaloOaSecretKey] = useState<string>("");
  const [zaloAccessToken, setZaloAccessToken] = useState<string>("");
  const [zaloTemplateId, setZaloTemplateId] = useState<string>("");
  const [zaloBotName, setZaloBotName] = useState<string>("");
  const [zaloAdminChatId, setZaloAdminChatId] = useState<string>("");
  const [zaloNotifyPayment, setZaloNotifyPayment] = useState<number>(1);
  const [zaloNotifyStudentAbsence, setZaloNotifyStudentAbsence] = useState<number>(1);
  const [zaloNotifyTeacherLeave, setZaloNotifyTeacherLeave] = useState<number>(1);
  const [zaloNotifyParentFeedback, setZaloNotifyParentFeedback] = useState<number>(1);
  const [sepayApiKey, setSepayApiKey] = useState<string>("");
  const [sepayAccountNumber, setSepayAccountNumber] = useState<string>("");
  const [sepayBankName, setSepayBankName] = useState<string>("");
  const [sepayPrefix, setSepayPrefix] = useState<string>("HP");

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [settingsLoadedSchoolId, setSettingsLoadedSchoolId] = useState<string | null>(null);
  const [settingsSyncVersion, setSettingsSyncVersion] = useState<number>(0);
  const [workspaceRefreshVersion, setWorkspaceRefreshVersion] = useState<number>(0);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedClassFilter, setSelectedClassFilter] = useState("all");
  const [selectedSubjectFilter, setSelectedSubjectFilter] = useState("all");
  const [selectedLevelFilter, setSelectedLevelFilter] = useState("all");
  const [selectedTeacherFilter, setSelectedTeacherFilter] = useState("all");
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<
    "all" | "studying" | "reserved" | "dropped"
  >("all");
  const [selectedPaymentFilter, setSelectedPaymentFilter] = useState<"all" | "paid" | "unpaid">(
    "all"
  );

  // Sorting state
  const [sortField, setSortField] = useState<
    "default" | "name" | "level" | "status" | "teacher" | "tuition"
  >("level");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");

  // Bulk Selection States
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [isBulkOperating, setIsBulkOperating] = useState(false);
  const [bulkConfirmModal, setBulkConfirmModal] = useState<BulkConfirmModalState | null>(null);

  const handleToggleSidebarCollapse = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") {
        localStorage.setItem("admin_sidebar_collapsed", String(next));
      }
      return next;
    });
  };

  const handleSelectSection = (section: AdminSection) => {
    setActiveSection(section);
    if (section !== "students") {
      setSelectedStudentIds([]);
    }
  };

  const handleHeaderSort = (field: "name" | "level" | "status" | "teacher" | "tuition") => {
    if (sortField === field) {
      if (sortOrder === "asc") setSortOrder("desc");
      else {
        setSortField("default");
        setSortOrder("asc");
      }
    } else {
      setSortField(field);
      setSortOrder("asc");
    }
  };

  const handleResetAllFilters = () => {
    setSearchQuery("");
    setSelectedSubjectFilter("all");
    setSelectedClassFilter("all");
    setSelectedTeacherFilter("all");
    setSelectedLevelFilter("all");
    setSelectedStatusFilter("all");
    setSelectedPaymentFilter("all");
    setSelectedStudentIds([]);
  };

  // Check IP restriction & Admin Auth on mount
  useEffect(() => {
    const initializePortal = async () => {
      try {
        const ipRes = await fetch("/api/admin/check-ip");
        const ipJson = await ipRes.json();

        if (typeof window !== "undefined") {
          const savedCollapsed = localStorage.getItem("admin_sidebar_collapsed");
          if (savedCollapsed === "true") {
            setSidebarCollapsed(true);
          }
        }

        if (ipJson.allowed === false) {
          setIpStatus({
            checked: true,
            allowed: false,
            client_ip: ipJson.client_ip,
            school_name: ipJson.school_name,
            message: ipJson.message,
          });
          setIsAuthenticated(false);
          return;
        }

        setIpStatus({ checked: true, allowed: true, client_ip: ipJson.client_ip });

        const token = localStorage.getItem("admin_token");
        if (!token) {
          setIsAuthenticated(false);
          return;
        }

        const headers: Record<string, string> = {
          Authorization: `Bearer ${token}`,
        };

        const res = await fetch("/api/admin/auth", { headers });
        const json = await res.json();
        if (json.authenticated && json.admin) {
          setIsAuthenticated(true);
          setAdminUser(json.admin);

          let initialSchool: DashboardSchoolBranch = {
            id: json.admin.school_id,
            name: json.admin.school_name,
            code: json.admin.school_code,
          };

          try {
            const bRes = await fetch("/api/admin/branches", { headers });
            const bJson = await bRes.json();
            if (bJson.success && Array.isArray(bJson.data) && bJson.data.length > 0) {
              setAvailableSchools(bJson.data);
              const lastSchoolId = localStorage.getItem("admin_last_school_id");
              const matched = lastSchoolId
                ? bJson.data.find((s: DbRow) => s.id === lastSchoolId)
                : bJson.data.find((s: DbRow) => s.id === json.admin.school_id);
              if (matched) {
                initialSchool = {
                  id: matched.id,
                  name: matched.name,
                  code: matched.code,
                  address: matched.address,
                  phone: matched.phone,
                };
              }
            }
          } catch (err) {
            log.debug("Bỏ qua lỗi tải danh sách chi nhánh (Dashboard)", { error: err });
          }

          setCurrentSchool(initialSchool);
        } else {
          localStorage.removeItem("admin_token");
          setIsAuthenticated(false);
        }
      } catch {
        setIpStatus({ checked: true, allowed: true });
        setIsAuthenticated(false);
      }
    };

    initializePortal();
  }, []);

  // Auto-refresh permissions periodically and on tab focus
  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;

    const refreshAdminPermissions = async () => {
      const token = localStorage.getItem("admin_token");
      if (!token) return;
      try {
        const res = await fetch("/api/admin/auth", {
          headers: { Authorization: `Bearer ${token}` },
        });
        const json = await res.json();
        if (cancelled) return;

        if (json.authenticated && json.admin) {
          setAdminUser(json.admin);
          const perms: string[] = Array.isArray(json.admin.permissions)
            ? json.admin.permissions
            : [];
          const isOwnerOrWildcard = json.admin.is_owner === 1 || perms.includes("*");
          if (!isOwnerOrWildcard && !perms.includes("tuition.view")) {
            setSelectedPaymentFilter("all");
          }
        } else if (res.status === 401 || res.status === 403) {
          localStorage.removeItem("admin_token");
          setIsAuthenticated(false);
          setAdminUser(null);
        }
      } catch (err) {
        log.debug("Bỏ qua lỗi làm mới quyền Admin", { error: err });
      }
    };

    const interval = setInterval(refreshAdminPermissions, 30000);
    const handleFocus = () => refreshAdminPermissions();
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") refreshAdminPermissions();
    };

    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      cancelled = true;
      clearInterval(interval);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [isAuthenticated]);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginUsername || !loginPassword) {
      showToast("Vui lòng nhập tên đăng nhập và mật khẩu!", "error");
      return;
    }

    try {
      setIsSubmittingLogin(true);
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: loginUsername.trim(),
          password: loginPassword.trim(),
        }),
      });
      const data = await res.json();
      if (data.success && data.admin) {
        showToast(data.message, "success");
        if (data.token) {
          localStorage.setItem("admin_token", data.token);
        }
        setIsAuthenticated(true);
        setAdminUser(data.admin);

        let schoolObj: DashboardSchoolBranch = {
          id: data.admin.school_id,
          name: data.admin.school_name,
          code: data.admin.school_code,
        };

        const loginHeaders = { Authorization: `Bearer ${data.token}` };
        if (typeof window !== "undefined") {
          localStorage.setItem("admin_last_school_id", data.admin.school_id);
        }

        try {
          const bRes = await fetch("/api/admin/branches", { headers: loginHeaders });
          const bJson = await bRes.json();
          if (bJson.success && Array.isArray(bJson.data) && bJson.data.length > 0) {
            setAvailableSchools(bJson.data);
            const matchedCurrent = bJson.data.find((s: DbRow) => s.id === data.admin.school_id);
            if (matchedCurrent) {
              schoolObj = {
                id: matchedCurrent.id,
                name: matchedCurrent.name,
                code: matchedCurrent.code,
                address: matchedCurrent.address,
                phone: matchedCurrent.phone,
              };
            }
          }
        } catch (err) {
          log.debug("Bỏ qua lỗi tải chi nhánh khi đăng nhập", { error: err });
        }

        setCurrentSchool(schoolObj);
      } else {
        showToast(data.message || "Đăng nhập thất bại!", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ!", "error");
    } finally {
      setIsSubmittingLogin(false);
    }
  };

  const settingsReqSeqRef = useRef(0);
  const studentsReqSeqRef = useRef(0);
  const teachersReqSeqRef = useRef(0);
  const classesReqSeqRef = useRef(0);
  const feedbackReqSeqRef = useRef(0);
  const handleSwitchBranch = (school: DashboardSchoolBranch) => {
    if (currentSchool?.id === school.id) return;
    settingsReqSeqRef.current += 1;
    studentsReqSeqRef.current += 1;
    teachersReqSeqRef.current += 1;
    classesReqSeqRef.current += 1;
    feedbackReqSeqRef.current += 1;
    setSettingsLoadedSchoolId(null);
    setSelectedSubjectFilter("all");
    setSelectedClassFilter("all");
    setSelectedTeacherFilter("all");
    setSelectedLevelFilter("all");
    setSelectedStudentIds([]);
    setSlotPrefill({});
    setCurrentSchool(school);
    if (typeof window !== "undefined") {
      localStorage.setItem("admin_last_school_id", school.id);
    }
    showToast(`Đã chuyển sang chi nhánh "${school.name}" (${school.code})`, "success");
  };

  const handleBranchCreated = (newBranch: DashboardSchoolBranch) => {
    setAvailableSchools((prev) => {
      if (prev.some((s) => s.id === newBranch.id)) return prev;
      return [...prev, newBranch];
    });
    handleSwitchBranch(newBranch);
  };

  const handleBranchUpdated = (updated: DashboardSchoolBranch) => {
    setAvailableSchools((prev) =>
      prev.map((s) => (s.id === updated.id ? { ...s, ...updated } : s))
    );
    if (currentSchool?.id === updated.id) {
      setCurrentSchool((prev) => (prev ? { ...prev, ...updated } : updated));
    }
    setSettingsSyncVersion((v) => v + 1);
  };

  const handleAdminLogout = async () => {
    try {
      await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "logout" }),
      });
    } catch (err) {
      log.debug("Bỏ qua lỗi khi đăng xuất", { error: err });
    }

    localStorage.removeItem("admin_token");
    localStorage.removeItem("admin_last_school_id");
    if (typeof document !== "undefined") {
      document.cookie =
        "admin_session_token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; max-age=0";
    }
    setIsAuthenticated(false);
    setAdminUser(null);
    setLoginUsername("");
    setLoginPassword("");
    showToast("Đã đăng xuất khỏi cổng Quản trị cơ sở", "success");
  };

  const getAuthHeaders = (overrideSchoolId?: string): Record<string, string> => {
    const token = typeof window !== "undefined" ? localStorage.getItem("admin_token") : null;
    const headers: Record<string, string> = {};
    if (token) headers["Authorization"] = `Bearer ${token}`;
    const sid = overrideSchoolId || currentSchool?.id;
    if (sid) headers["x-school-id"] = sid;
    return headers;
  };

  const handleAdminChangePassword = async (
    currentPassword: string,
    newPassword: string
  ): Promise<boolean> => {
    try {
      const res = await fetch("/api/admin/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
          confirm_password: newPassword,
        }),
      });
      const data = await res.json();
      if (data.success) {
        if (data.token && typeof window !== "undefined") {
          localStorage.setItem("admin_token", data.token);
        }
        showToast(data.message || "Đổi mật khẩu thành công!", "success");
        return true;
      }
      showToast(data.message || "Đổi mật khẩu thất bại!", "error");
      return false;
    } catch {
      showToast("Lỗi kết nối máy chủ!", "error");
      return false;
    }
  };

  const loadSettings = async (schoolId?: string) => {
    const reqSeq = ++settingsReqSeqRef.current;
    try {
      const targetSchoolId = schoolId || currentSchool?.id || "";
      const query = targetSchoolId ? `?school_id=${targetSchoolId}` : "";
      const res = await fetch(`/api/settings${query}`, {
        headers: getAuthHeaders(targetSchoolId),
      });
      const json = await res.json();
      if (reqSeq !== settingsReqSeqRef.current) return;
      if (json.success) {
        setBaseTuition(json.data.base_tuition);
        setDurationMode(json.data.duration_mode || "by_hours");
        setMonthFormat(json.data.month_format || "vietnamese");
        setDefaultHours(json.data.default_hours_per_week || 3);
        setDefaultSessions(json.data.default_sessions_per_week || 3);
        setDefaultStudyTime(json.data.default_study_time || "18:00 - 19:00");
        setDefaultMinutesPerSession(Number(json.data.default_minutes_per_session) || 90);
        setMaxStudents(json.data.max_students_per_slot || 10);
        setCrowdedThreshold(json.data.crowded_threshold_percent || 80);
        setCapacityMode(json.data.capacity_mode || "by_slot");
        setTimeSlots(json.data.time_slots);
        setLevels(json.data.level_surcharges);
        setDiscountPresets(json.data.discount_presets);
        setTuitionPackages(json.data.tuition_packages || []);
        setSubjects(json.data.subjects || []);
        setSchedulePresets(json.data.schedule_presets || []);
        setReconciliationMode(json.data.reconciliation_mode || "manual");
        setZaloReminderMode(json.data.zalo_reminder_mode || "manual");
        setZaloBotToken(json.data.zalo_bot_token || "");
        setZaloOaSecretKey(json.data.zalo_oa_secret_key || "");
        setZaloAccessToken(json.data.zalo_access_token || "");
        setZaloTemplateId(json.data.zalo_template_id || "");
        setZaloBotName(json.data.zalo_bot_name || "");
        setZaloAdminChatId(json.data.zalo_admin_chat_id || "");
        setZaloNotifyPayment(
          json.data.zalo_notify_payment !== undefined ? json.data.zalo_notify_payment : 1
        );
        setZaloNotifyStudentAbsence(
          json.data.zalo_notify_student_absence !== undefined
            ? json.data.zalo_notify_student_absence
            : 1
        );
        setZaloNotifyTeacherLeave(
          json.data.zalo_notify_teacher_leave !== undefined
            ? json.data.zalo_notify_teacher_leave
            : 1
        );
        setZaloNotifyParentFeedback(
          json.data.zalo_notify_parent_feedback !== undefined
            ? json.data.zalo_notify_parent_feedback
            : 1
        );
        setSepayApiKey(json.data.sepay_api_key || "");
        setSepayAccountNumber(json.data.sepay_account_number || "");
        setSepayBankName(json.data.sepay_bank_name || "");
        setSepayPrefix(json.data.sepay_prefix || "HP");
        if (Array.isArray(json.data.schools) && json.data.schools.length > 0) {
          setAvailableSchools(json.data.schools);
        }
        if (
          json.data.current_school &&
          (!targetSchoolId || json.data.current_school.id === targetSchoolId) &&
          (!currentSchool ||
            currentSchool.id !== json.data.current_school.id ||
            currentSchool.name !== json.data.current_school.name ||
            currentSchool.code !== json.data.current_school.code ||
            currentSchool.address !== json.data.current_school.address ||
            currentSchool.phone !== json.data.current_school.phone ||
            (currentSchool.map_embed_url || "") !== (json.data.current_school.map_embed_url || ""))
        ) {
          setCurrentSchool(json.data.current_school);
        }
        setSettingsLoadedSchoolId(json.data.current_school?.id || targetSchoolId || "default");
        setSettingsSyncVersion((v) => v + 1);
      }
    } catch (err) {
      log.error("Failed to load settings:", { error: err });
    }
  };

  const loadTeachers = async (schoolId?: string) => {
    const reqSeq = ++teachersReqSeqRef.current;
    try {
      const targetSchoolId = schoolId || currentSchool?.id || "";
      const query = targetSchoolId ? `?school_id=${targetSchoolId}` : "";
      const res = await fetch(`/api/teachers${query}`, {
        headers: getAuthHeaders(targetSchoolId),
      });
      const json = await res.json();
      if (reqSeq !== teachersReqSeqRef.current) return;
      if (json.success) setTeachers(json.data);
    } catch (err) {
      log.error("Failed to load teachers:", { error: err });
    }
  };

  const loadClasses = async (schoolId?: string) => {
    const reqSeq = ++classesReqSeqRef.current;
    try {
      const targetSchoolId = schoolId || currentSchool?.id || "";
      const query = targetSchoolId ? `?school_id=${targetSchoolId}` : "";
      const res = await fetch(`/api/classes${query}`, {
        headers: getAuthHeaders(targetSchoolId),
      });
      const json = await res.json();
      if (reqSeq !== classesReqSeqRef.current) return;
      if (json.success) setClasses(json.data);
    } catch (err) {
      log.error("Failed to load classes:", { error: err });
    }
  };

  const loadParentFeedbackUnreadCount = async (schoolId?: string) => {
    const reqSeq = ++feedbackReqSeqRef.current;
    if (!hasPerm("settings.manage")) {
      setParentFeedbackUnreadCount(0);
      return;
    }
    try {
      const targetSchoolId = schoolId || currentSchool?.id || "";
      const query = targetSchoolId ? `?school_id=${targetSchoolId}` : "";
      const res = await fetch(`/api/feedbacks/parent${query}`, {
        headers: getAuthHeaders(targetSchoolId),
      });
      const json = await res.json();
      if (reqSeq !== feedbackReqSeqRef.current) return;
      if (json.success && Array.isArray(json.data)) {
        setParentFeedbackUnreadCount(
          (json.data as Array<{ status?: string }>).filter((f) => f.status === "pending").length
        );
      }
    } catch (err) {
      log.debug("Bỏ qua lỗi tải số thư phụ huynh chưa xử lý", { error: err });
    }
  };

  const loadStudents = async (month: string, schoolId?: string, silent: boolean = false) => {
    const reqSeq = ++studentsReqSeqRef.current;
    try {
      if (!silent) setIsLoading(true);
      const targetSchoolId = schoolId || currentSchool?.id || "";
      const schoolParam = targetSchoolId ? `&school_id=${targetSchoolId}` : "";
      const res = await fetch(`/api/students?month=${month}${schoolParam}`, {
        headers: getAuthHeaders(targetSchoolId),
      });
      const json = await res.json();
      if (reqSeq !== studentsReqSeqRef.current) return;
      if (json.success) {
        const nextStudents: Student[] = json.data.students || [];
        setStudents(nextStudents);
        const validIds = new Set(nextStudents.map((s) => s.id));
        setSelectedStudentIds((prev) =>
          prev.length === 0 ? prev : prev.filter((id) => validIds.has(id))
        );
        if (Number(json.data.base_tuition) > 0) {
          setBaseTuition(json.data.base_tuition);
        }
      } else if (!silent) {
        showToast(json.message || "Không thể tải danh sách học sinh", "error");
      }
    } catch {
      if (reqSeq === studentsReqSeqRef.current && !silent) {
        showToast("Lỗi kết nối khi tải học sinh", "error");
      }
    } finally {
      if (reqSeq === studentsReqSeqRef.current && !silent) setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!isAuthenticated || !currentSchool?.id) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Xóa sạch state cơ sở cũ khi chưa đăng nhập hoặc chuyển chi nhánh.
      setStudents([]);
      setSelectedStudentIds([]);
      setClasses([]);
      setTeachers([]);
      setParentFeedbackUnreadCount(0);
      setSettingsLoadedSchoolId(null);
      return;
    }

    loadSettings(currentSchool.id);
    loadTeachers(currentSchool.id);
    loadClasses(currentSchool.id);
    loadParentFeedbackUnreadCount(currentSchool.id);
    loadStudents(selectedMonth, currentSchool.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Các hàm tải sử dụng getAuthHeaders hiện hành theo bộ phụ thuộc trên.
  }, [isAuthenticated, currentSchool?.id, selectedMonth]);

  const liveStudentToEdit = useMemo(
    () => (studentToEdit ? students.find((s) => s.id === studentToEdit.id) || studentToEdit : null),
    [students, studentToEdit]
  );
  const liveStudentForMonthly = useMemo(
    () =>
      studentForMonthly
        ? students.find((s) => s.id === studentForMonthly.id) || studentForMonthly
        : null,
    [students, studentForMonthly]
  );
  const liveStudentForZalo = useMemo(
    () =>
      studentForZalo ? students.find((s) => s.id === studentForZalo.id) || studentForZalo : null,
    [students, studentForZalo]
  );
  const liveStudentForDetail = useMemo(
    () =>
      studentForDetail
        ? students.find((s) => s.id === studentForDetail.id) || studentForDetail
        : null,
    [students, studentForDetail]
  );
  const liveStudentForStatusChange = useMemo(
    () =>
      studentForStatusChange
        ? students.find((s) => s.id === studentForStatusChange.id) || studentForStatusChange
        : null,
    [students, studentForStatusChange]
  );
  const liveStudentForQuickAudit = useMemo(
    () =>
      studentForQuickAudit
        ? students.find((s) => s.id === studentForQuickAudit.id) || studentForQuickAudit
        : null,
    [students, studentForQuickAudit]
  );

  const handleRefresh = () => {
    loadSettings();
    loadTeachers();
    loadClasses();
    loadParentFeedbackUnreadCount();
    const isInlineAttendance = activeSection === "operations" && operationsTab === "attendance";
    loadStudents(selectedMonth, currentSchool?.id, isInlineAttendance);
    setWorkspaceRefreshVersion((v) => v + 1);
  };

  const confirmDeleteStudent = async () => {
    if (!studentToDelete) return;
    try {
      setIsDeletingStudent(true);
      const res = await fetch(`/api/students/${studentToDelete.id}`, {
        method: "DELETE",
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (data.success) {
        const deletedId = studentToDelete.id;
        showToast(data.message, "success");
        setStudentToDelete(null);
        setSelectedStudentIds((prev) => prev.filter((id) => id !== deletedId));
        loadStudents(selectedMonth);
        loadClasses(currentSchool?.id);
      } else {
        showToast(data.message || "Xóa thất bại", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ", "error");
    } finally {
      setIsDeletingStudent(false);
    }
  };

  const handleOpenQuickAudit = (student: Student) => {
    if (!hasPerm("tuition.audit")) {
      showToast("Bạn không có quyền thu học phí / đối soát công nợ!", "error");
      return;
    }
    setStudentForQuickAudit(student);
    setIsQuickAuditModalOpen(true);
  };

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const qRaw = searchQuery.trim();
    const list = students.filter((s) => {
      const matchSearch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.phone.includes(qRaw) ||
        (s.student_code ? s.student_code.toLowerCase().includes(q) : false);
      const matchSubject =
        selectedSubjectFilter === "all"
          ? true
          : selectedSubjectFilter === "__unassigned__"
            ? !s.subject_id
            : s.subject_id === selectedSubjectFilter;
      const matchClass =
        selectedClassFilter === "all"
          ? true
          : selectedClassFilter === "__unassigned__"
            ? !s.class_id && !(s.extra_class_ids && s.extra_class_ids.length > 0)
            : studentAttendsClass(s, selectedClassFilter);
      const matchLevel = selectedLevelFilter === "all" || s.level_id === selectedLevelFilter;
      const hasAssignedTeacher = Boolean(
        s.teacher_id || (s.teacher_ids && s.teacher_ids.length > 0)
      );
      const matchTeacher =
        selectedTeacherFilter === "all"
          ? true
          : selectedTeacherFilter === "__unassigned__"
            ? !hasAssignedTeacher
            : s.teacher_id === selectedTeacherFilter ||
              Boolean(s.teacher_ids?.includes(selectedTeacherFilter));
      const matchStatus =
        selectedStatusFilter === "all" || (s.status || "studying") === selectedStatusFilter;
      const matchPayment =
        !canViewTuition ||
        selectedPaymentFilter === "all" ||
        (s.payment_status || "unpaid") === selectedPaymentFilter;

      return (
        matchSearch &&
        matchSubject &&
        matchClass &&
        matchLevel &&
        matchTeacher &&
        matchStatus &&
        matchPayment
      );
    });

    if (sortField === "default") return list;

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortField === "level") {
        const orderA = a.level_sort_order ?? 999;
        const orderB = b.level_sort_order ?? 999;
        cmp =
          orderA !== orderB
            ? orderA - orderB
            : (a.level_name || "").localeCompare(b.level_name || "", "vi", {
                sensitivity: "base",
                numeric: true,
              });
      } else if (sortField === "name") {
        cmp = (a.name || "").localeCompare(b.name || "", "vi", { sensitivity: "base" });
      } else if (sortField === "tuition" && canViewTuition) {
        cmp = (a.current_tuition || 0) - (b.current_tuition || 0);
      } else if (sortField === "status") {
        cmp = (a.status || "studying").localeCompare(b.status || "studying");
      } else if (sortField === "teacher") {
        const nameA =
          a.teacher_name && a.teacher_name !== "Chưa gán GV" ? a.teacher_name.trim() : "";
        const nameB =
          b.teacher_name && b.teacher_name !== "Chưa gán GV" ? b.teacher_name.trim() : "";
        if (!nameA && !nameB) return 0;
        if (!nameA) return 1;
        if (!nameB) return -1;
        cmp = nameA.localeCompare(nameB, "vi", { sensitivity: "base" });
      }
      return sortOrder === "asc" ? cmp : -cmp;
    });
  }, [
    students,
    searchQuery,
    selectedSubjectFilter,
    selectedClassFilter,
    selectedLevelFilter,
    selectedTeacherFilter,
    selectedStatusFilter,
    selectedPaymentFilter,
    sortField,
    sortOrder,
    canViewTuition,
  ]);

  // Statistics (tổng hợp trên toàn danh sách cơ sở trong tháng, không bị sập về 0 khi đang lọc bảng)
  const { studyingCount, reservedCount, droppedCount } = useMemo(() => {
    let studying = 0;
    let reserved = 0;
    let dropped = 0;
    for (const s of students) {
      const st = s.status || "studying";
      if (st === "reserved") reserved += 1;
      else if (st === "dropped") dropped += 1;
      else studying += 1;
    }
    return { studyingCount: studying, reservedCount: reserved, droppedCount: dropped };
  }, [students]);

  const { paidCount, unpaidCount, collectedAmount, unpaidAmount, totalRevenueThisMonth } =
    useMemo(() => {
      let paid = 0;
      let unpaid = 0;
      let collected = 0;
      let outstanding = 0;
      for (const s of students) {
        const monthlyAmount = s.monthly_tuition ?? s.current_tuition ?? 0;
        const isStudying = (s.status || "studying") === "studying";
        if (s.payment_status === "paid") {
          paid += 1;
          collected += s.monthly_paid_amount ?? monthlyAmount;
        } else if (isStudying) {
          unpaid += 1;
          outstanding += monthlyAmount;
        }
      }
      return {
        paidCount: paid,
        unpaidCount: unpaid,
        collectedAmount: collected,
        unpaidAmount: outstanding,
        totalRevenueThisMonth: collected + outstanding,
      };
    }, [students]);

  const overriddenCount = useMemo(
    () => students.filter((s) => Boolean(s.monthly_override)).length,
    [students]
  );

  const totalPendingMakeups = useMemo(
    () =>
      students.filter((s) => s.status !== "dropped" && Number(s.available_minutes ?? 0) > 0).length,
    [students]
  );

  const sidebarUnpaidCount = useMemo(
    () =>
      students.filter((s) => {
        if ((s.status || "studying") !== "studying") return false;
        const isUnpaid = s.payment_status === "unpaid" && (s.current_tuition ?? 0) > 0;
        const hasDebt = Boolean(s.previous_debt_amount && s.previous_debt_amount > 0);
        return isUnpaid || hasDebt;
      }).length,
    [students]
  );

  // RBAC fallback resolution for workspaces & sub-tabs
  const canAttendance = hasPerm("attendance.manage");
  const canMakeups = hasPerm("makeups.manage");
  const canStatusLogs = hasPerm("students.status");
  const canSummary = hasPerm("revenue.reports");
  const canReminders = hasPerm("tuition.remind") || hasPerm("tuition.view");
  const canClasses = hasPerm("classes.manage");
  const canStaff = hasPerm("staff.manage") || hasPerm("teachers.manage");
  const canSettings = hasPerm("settings.manage");

  const effectiveOperationsTab: OperationsTab =
    (operationsTab === "attendance" && canAttendance) ||
    (operationsTab === "makeups" && canMakeups) ||
    (operationsTab === "status_logs" && canStatusLogs)
      ? operationsTab
      : canAttendance
        ? "attendance"
        : canMakeups
          ? "makeups"
          : "status_logs";

  const effectiveFinanceTab: FinanceTab =
    (financeTab === "summary" && canSummary) || (financeTab === "reminders" && canReminders)
      ? financeTab
      : canSummary
        ? "summary"
        : "reminders";

  const effectiveManageTab: ManageTab =
    (manageTab === "classes" && canClasses) ||
    (manageTab === "staff" && canStaff) ||
    ((manageTab === "settings" || manageTab === "website") && canSettings)
      ? manageTab
      : canClasses
        ? "classes"
        : canStaff
          ? "staff"
          : "settings";

  const effectiveSection: AdminSection =
    (activeSection === "operations" && !(canAttendance || canMakeups || canStatusLogs)) ||
    (activeSection === "finance" && !(canSummary || canReminders)) ||
    (activeSection === "manage" && !(canClasses || canStaff || canSettings))
      ? "students"
      : activeSection;

  // Bulk Selection Helpers
  const isAllFilteredSelected = useMemo(() => {
    if (filteredStudents.length === 0) return false;
    return filteredStudents.every((s) => selectedStudentIds.includes(s.id));
  }, [filteredStudents, selectedStudentIds]);

  const handleToggleSelectAll = () => {
    if (isAllFilteredSelected) {
      const filteredIdSet = new Set(filteredStudents.map((s) => s.id));
      setSelectedStudentIds((prev) => prev.filter((id) => !filteredIdSet.has(id)));
    } else {
      const allFilteredIds = filteredStudents.map((s) => s.id);
      setSelectedStudentIds((prev) => [...new Set([...prev, ...allFilteredIds])]);
    }
  };

  const handleToggleSelectStudent = (studentId: string) => {
    setSelectedStudentIds((prev) =>
      prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId]
    );
  };

  const handleExecuteBulkAction = async (action: "delete" | "reserve" | "drop" | "resume") => {
    if (selectedStudentIds.length === 0) return;
    try {
      setIsBulkOperating(true);
      const res = await fetch("/api/students/bulk-action", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({
          action,
          student_ids: selectedStudentIds,
          effective_date: getTodayDateStr(),
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(data.message, "success");
        setSelectedStudentIds([]);
        setBulkConfirmModal(null);
        loadStudents(selectedMonth, undefined, true);
        loadClasses(currentSchool?.id);
        setWorkspaceRefreshVersion((v) => v + 1);
      } else {
        showToast(data.message || "Thao tác hàng loạt thất bại!", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ!", "error");
    } finally {
      setIsBulkOperating(false);
    }
  };

  const schoolCenterInfo = currentSchool
    ? {
        name: currentSchool.name,
        address: currentSchool.address,
        phone: currentSchool.phone,
      }
    : undefined;

  const sectionHeaderCopy: Record<AdminSection, { title: string; subtitle: string }> = {
    students: {
      title: "Học viên & Ghi danh",
      subtitle: currentSchool?.name
        ? `Cơ sở: ${currentSchool.name}`
        : "Quản lý danh sách học viên, học phí và lịch học",
    },
    schedule: {
      title: "Lịch học & Ca trống",
      subtitle: "Sơ đồ phân ca theo thứ, giáo viên và tư vấn ca trống cho phụ huynh",
    },
    operations: {
      title: "Điểm danh & Học bù",
      subtitle: "Chuyên cần hằng ngày, ví giờ học bù và biến động trạng thái",
    },
    finance: {
      title: "Học phí & Thu chi",
      subtitle: "Tổng hợp doanh thu tháng, đối soát giao dịch và gửi nhắc nợ Zalo",
    },
    manage: {
      title: "Quản trị cơ sở",
      subtitle: "Lớp học, nhân sự phân quyền RBAC và cấu hình trung tâm",
    },
  };

  // 0. IP Blocked
  if (ipStatus.checked && !ipStatus.allowed) {
    return <IpBlockedScreen clientIp={ipStatus.client_ip} schoolName={ipStatus.school_name} />;
  }

  // 1. Loading auth
  if (isAuthenticated === null) {
    return <DashboardLoadingScreen />;
  }

  // 2. Unauthenticated login screen
  if (!isAuthenticated) {
    return (
      <AdminLoginScreen
        username={loginUsername}
        password={loginPassword}
        isSubmitting={isSubmittingLogin}
        onUsernameChange={setLoginUsername}
        onPasswordChange={setLoginPassword}
        onSubmit={handleAdminLogin}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex font-sans">
      <DashboardSidebar
        activeSection={effectiveSection}
        onSelectSection={handleSelectSection}
        collapsed={sidebarCollapsed}
        onToggleCollapse={handleToggleSidebarCollapse}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        currentSchool={currentSchool}
        availableSchools={availableSchools}
        onSwitchBranch={handleSwitchBranch}
        onOpenCreateBranch={() => setIsCreateBranchModalOpen(true)}
        onOpenEditBranch={(sch) => setBranchToEdit(sch)}
        onOpenAppInfoModal={() => setIsAppInfoModalOpen(true)}
        hasPerm={hasPerm}
        isOwner={adminUser?.is_owner === 1}
        counts={{
          students: students.length,
          pendingMakeups: totalPendingMakeups,
          unpaid: sidebarUnpaidCount,
        }}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <DashboardHeader
          t={t}
          theme={theme}
          onToggleTheme={toggleTheme}
          adminUser={adminUser}
          hasPerm={hasPerm}
          sectionTitle={sectionHeaderCopy[effectiveSection].title}
          sectionSubtitle={sectionHeaderCopy[effectiveSection].subtitle}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          selectedMonth={selectedMonth}
          onSelectMonth={setSelectedMonth}
          monthFormat={monthFormat}
          showMonthPicker={
            effectiveSection === "students" ||
            effectiveSection === "finance" ||
            (effectiveSection === "operations" && effectiveOperationsTab === "status_logs")
          }
          parentFeedbackUnreadCount={parentFeedbackUnreadCount}
          onOpenParentInbox={() => setIsParentInboxOpen(true)}
          onOpenAiAssistant={() => setIsAiModalOpen(true)}
          onOpenAddStudentModal={() => {
            setStudentToEdit(null);
            setSlotPrefill({});
            setIsStudentModalOpen(true);
          }}
          onOpenChangePassword={() => setIsChangePasswordOpen(true)}
          onLogout={handleAdminLogout}
        />

        <main className="flex-1 max-w-[1600px] w-full mx-auto px-4 sm:px-6 py-5 space-y-5">
          {effectiveSection === "students" && (
            <div className="space-y-4 ui-fade-in">
              <DashboardKpiCards
                t={t}
                selectedMonth={selectedMonth}
                monthFormat={monthFormat}
                totalRevenueThisMonth={totalRevenueThisMonth}
                studyingCount={studyingCount}
                reservedCount={reservedCount}
                droppedCount={droppedCount}
                paidCount={paidCount}
                unpaidCount={unpaidCount}
                collectedAmount={collectedAmount}
                unpaidAmount={unpaidAmount}
                packageCount={tuitionPackages.length}
                overriddenCount={overriddenCount}
                canViewRevenue={canViewRevenue}
                canViewTuition={canViewTuition}
                onQuickFilter={(filter) => {
                  if (filter === "studying") {
                    const isSame =
                      selectedStatusFilter === "studying" && selectedPaymentFilter === "all";
                    setSelectedStatusFilter(isSame ? "all" : "studying");
                    setSelectedPaymentFilter("all");
                  } else if (filter === "paid") {
                    const isSame =
                      selectedStatusFilter === "all" && selectedPaymentFilter === "paid";
                    setSelectedStatusFilter("all");
                    setSelectedPaymentFilter(isSame ? "all" : "paid");
                  } else if (filter === "unpaid") {
                    const isSame =
                      selectedStatusFilter === "studying" && selectedPaymentFilter === "unpaid";
                    setSelectedStatusFilter(isSame ? "all" : "studying");
                    setSelectedPaymentFilter(isSame ? "all" : "unpaid");
                  } else {
                    handleResetAllFilters();
                  }
                }}
              />

              <DashboardFilterBar
                t={t}
                canViewTuition={canViewTuition}
                canManageExcel={hasPerm("students.excel")}
                onOpenExcelImport={() => setIsExcelImportModalOpen(true)}
                onExportExcel={() => {
                  exportStudentsToExcel(
                    filteredStudents,
                    selectedMonth,
                    currentSchool?.name || "TrungTam"
                  );
                  showToast("Đã xuất file Excel học viên thành công!", "success");
                }}
                students={students}
                selectedStatusFilter={selectedStatusFilter}
                onStatusFilterChange={setSelectedStatusFilter}
                selectedPaymentFilter={selectedPaymentFilter}
                onPaymentFilterChange={setSelectedPaymentFilter}
                searchQuery={searchQuery}
                onSearchQueryChange={setSearchQuery}
                selectedSubjectFilter={selectedSubjectFilter}
                onSubjectFilterChange={setSelectedSubjectFilter}
                selectedClassFilter={selectedClassFilter}
                onClassFilterChange={setSelectedClassFilter}
                selectedTeacherFilter={selectedTeacherFilter}
                onTeacherFilterChange={setSelectedTeacherFilter}
                selectedLevelFilter={selectedLevelFilter}
                onLevelFilterChange={setSelectedLevelFilter}
                onResetAllFilters={handleResetAllFilters}
                subjects={subjects}
                classes={classes}
                teachers={teachers}
                levels={levels}
              />

              <StudentTable
                t={t}
                language={language}
                isLoading={isLoading}
                filteredStudents={filteredStudents}
                schedulePresets={schedulePresets}
                selectedMonth={selectedMonth}
                monthFormat={monthFormat}
                sortField={sortField}
                sortOrder={sortOrder}
                onHeaderSort={handleHeaderSort}
                selectedStudentIds={selectedStudentIds}
                isAllFilteredSelected={isAllFilteredSelected}
                onToggleSelectAll={handleToggleSelectAll}
                onToggleSelectStudent={handleToggleSelectStudent}
                canViewTuition={canViewTuition}
                hasPerm={hasPerm}
                onOpenStudentDetail={(st) => {
                  setStudentForDetail(st);
                  setIsDetailModalOpen(true);
                }}
                onOpenMakeup={(studentId) => {
                  setSelectedStudentForMakeup(studentId);
                  setIsMakeupModalOpen(true);
                }}
                onOpenStatusChange={(st) => {
                  setStudentForStatusChange(st);
                  setIsChangeStatusModalOpen(true);
                }}
                onOpenQuickAudit={handleOpenQuickAudit}
                onOpenZaloReminder={(st) => {
                  setStudentForZalo(st);
                  setIsZaloModalOpen(true);
                }}
                onOpenMonthlyOverride={(st) => {
                  setStudentForMonthly(st);
                  setIsMonthlyModalOpen(true);
                }}
                onOpenEditStudent={(st) => {
                  setStudentToEdit(st);
                  setSlotPrefill({});
                  setIsStudentModalOpen(true);
                }}
                onRequestDeleteStudent={(st) => setStudentToDelete(st)}
              />
            </div>
          )}

          {effectiveSection === "schedule" && (
            <div key="schedule_workspace" className="ui-fade-in">
              <ClassroomScheduleMatrix
                students={students}
                teachers={teachers}
                timeSlots={timeSlots}
                subjects={subjects}
                classes={classes}
                onSelectStudent={(st) => {
                  setStudentForDetail(st);
                  setIsDetailModalOpen(true);
                }}
                onAddStudentToSlot={(day, time, tcId, subjectId, classId) => {
                  setStudentToEdit(null);
                  setSlotPrefill({ day, time, teacherId: tcId, subjectId, classId });
                  setIsStudentModalOpen(true);
                }}
                onRemoveStudentFromSlot={async ({ student, day, slotHour, startTime, endTime }) => {
                  try {
                    const res = await fetch(`/api/students/${student.id}`, {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json", ...getAuthHeaders() },
                      body: JSON.stringify({
                        action: "remove_slot",
                        day,
                        slot_hour: slotHour,
                        start_time: startTime,
                        end_time: endTime,
                      }),
                    });
                    const json = await res.json();
                    if (json.success) {
                      showToast(json.message || "Đã gỡ học viên khỏi ca học", "success");
                      loadStudents(selectedMonth, currentSchool?.id, true);
                      loadClasses(currentSchool?.id);
                      return true;
                    }
                    showToast(json.message || "Không thể gỡ học viên khỏi ca học", "error");
                    return false;
                  } catch {
                    showToast("Lỗi kết nối máy chủ", "error");
                    return false;
                  }
                }}
                canEditSchedule={hasPerm("students.edit")}
                canCreateStudent={hasPerm("students.create")}
                canViewTuition={canViewTuition}
                canConsultSchedule={hasPerm("schedule.consult")}
                hasOverlayModalOpen={isStudentModalOpen || isDetailModalOpen}
              />
            </div>
          )}

          <DashboardWorkspaces
            activeSection={effectiveSection}
            operationsTab={effectiveOperationsTab}
            financeTab={effectiveFinanceTab}
            manageTab={effectiveManageTab}
            onOperationsTabChange={setOperationsTab}
            onFinanceTabChange={setFinanceTab}
            onManageTabChange={setManageTab}
            permissions={{
              canAttendance,
              canMakeups,
              canStatusLogs,
              canSummary,
              canReminders,
              canClasses,
              canStaff,
              canSettings,
            }}
            totalPendingMakeups={totalPendingMakeups}
            sidebarUnpaidCount={sidebarUnpaidCount}
            selectedMonth={selectedMonth}
            currentSchool={currentSchool}
            availableSchools={availableSchools}
            onOpenEditBranch={(sch) => setBranchToEdit(sch)}
            onOpenCreateBranch={() => setIsCreateBranchModalOpen(true)}
            adminUser={adminUser}
            hasPerm={hasPerm}
            students={students}
            classes={classes}
            teachers={teachers}
            schoolSettings={{
              baseTuition,
              durationMode,
              monthFormat,
              defaultHours,
              defaultSessions,
              defaultStudyTime,
              defaultMinutesPerSession,
              maxStudents,
              crowdedThreshold,
              capacityMode,
              reconciliationMode,
              zaloReminderMode,
              zaloBotToken,
              zaloOaSecretKey,
              zaloAccessToken,
              zaloTemplateId,
              zaloBotName,
              zaloAdminChatId,
              zaloNotifyPayment,
              zaloNotifyStudentAbsence,
              zaloNotifyTeacherLeave,
              zaloNotifyParentFeedback,
              sepayApiKey,
              sepayAccountNumber,
              sepayBankName,
              sepayPrefix,
              timeSlots,
              levels,
              discountPresets,
              tuitionPackages,
              subjects,
              schedulePresets,
            }}
            settingsLoadedSchoolId={settingsLoadedSchoolId}
            settingsSyncVersion={settingsSyncVersion}
            workspaceRefreshVersion={workspaceRefreshVersion}
            onExitWorkspace={() => handleSelectSection("students")}
            onRefresh={handleRefresh}
            onRefreshStudentsSilent={() => {
              loadStudents(selectedMonth, undefined, true);
              loadClasses(currentSchool?.id);
            }}
            onOpenQuickAudit={handleOpenQuickAudit}
            onOpenStudentDetail={(st) => {
              setStudentForDetail(st);
              setIsDetailModalOpen(true);
            }}
          />
        </main>
      </div>

      <DashboardBulkControls
        showBulkBar={effectiveSection === "students"}
        selectedStudentIds={selectedStudentIds}
        hasPerm={hasPerm}
        onClearSelection={() => setSelectedStudentIds([])}
        bulkConfirmModal={bulkConfirmModal}
        onSetBulkConfirmModal={setBulkConfirmModal}
        isBulkOperating={isBulkOperating}
        onExecuteBulkAction={handleExecuteBulkAction}
        studentToDelete={studentToDelete}
        isDeletingStudent={isDeletingStudent}
        onCancelDeleteStudent={() => setStudentToDelete(null)}
        onConfirmDeleteStudent={confirmDeleteStudent}
      />

      {/* Pre-filtered Student Makeup Modal (triggered from row/detail) */}
      <MakeUpClassesModal
        key={`makeup-${isMakeupModalOpen ? "open" : "closed"}-${selectedStudentForMakeup || "all"}-${currentSchool?.id || "none"}`}
        isOpen={isMakeupModalOpen}
        onClose={() => setIsMakeupModalOpen(false)}
        students={students}
        initialStudentId={selectedStudentForMakeup}
        schoolId={currentSchool?.id}
        onRefresh={handleRefresh}
      />

      {/* Student Form Modal (Create / Edit) */}
      <StudentFormModal
        key={`student-form-${isStudentModalOpen ? "open" : "closed"}-${currentSchool?.id || "none"}-${liveStudentToEdit?.id || "new"}-${slotPrefill.day || ""}-${slotPrefill.time || ""}`}
        isOpen={isStudentModalOpen}
        onClose={() => {
          setIsStudentModalOpen(false);
          setSlotPrefill({});
        }}
        onSaved={handleRefresh}
        studentToEdit={liveStudentToEdit}
        baseTuition={baseTuition}
        levels={levels}
        timeSlots={timeSlots}
        teachers={teachers}
        discountPresets={discountPresets}
        tuitionPackages={tuitionPackages}
        subjects={subjects}
        classes={classes}
        students={students}
        schedulePresets={schedulePresets}
        schoolId={currentSchool?.id}
        initialTeacherId={slotPrefill.teacherId}
        initialSubjectId={slotPrefill.subjectId}
        initialClassId={slotPrefill.classId}
        initialDay={slotPrefill.day}
        initialStartTime={slotPrefill.time}
        canManageTuition={hasPerm("tuition.override")}
        canViewTuition={canViewTuition}
      />

      {/* Monthly Tuition Override Modal */}
      <MonthlyTuitionModal
        key={`monthly-tuition-${isMonthlyModalOpen ? "open" : "closed"}-${liveStudentForMonthly?.id || "none"}-${selectedMonth}`}
        isOpen={isMonthlyModalOpen}
        onClose={() => setIsMonthlyModalOpen(false)}
        onSaved={handleRefresh}
        student={liveStudentForMonthly}
        selectedMonth={selectedMonth}
        monthFormat={monthFormat}
      />

      {/* Zalo Reminder Modal */}
      <ZaloReminderModal
        key={`zalo-${isZaloModalOpen ? "open" : "closed"}-${liveStudentForZalo?.id || "none"}-${selectedMonth}`}
        isOpen={isZaloModalOpen}
        onClose={() => setIsZaloModalOpen(false)}
        student={liveStudentForZalo}
        selectedMonth={selectedMonth}
        monthFormat={monthFormat}
        schoolId={currentSchool?.id}
        schoolName={currentSchool?.name}
        sepayBankName={sepayBankName}
        sepayAccountNumber={sepayAccountNumber}
        sepayPrefix={sepayPrefix}
        currentAdminName={adminUser?.full_name || adminUser?.username || "Quản trị viên"}
      />

      {/* Student Detail Modal */}
      <StudentDetailModal
        key={`detail-${isDetailModalOpen ? "open" : "closed"}-${liveStudentForDetail?.id || "none"}-${selectedMonth}`}
        isOpen={isDetailModalOpen}
        onClose={() => setIsDetailModalOpen(false)}
        student={liveStudentForDetail}
        schoolId={currentSchool?.id}
        selectedMonth={selectedMonth}
        monthFormat={monthFormat}
        hasPerm={hasPerm}
        onOpenEdit={(st) => {
          setIsDetailModalOpen(false);
          setStudentToEdit(st);
          setSlotPrefill({});
          setIsStudentModalOpen(true);
        }}
        onOpenStatusChange={(st) => {
          setStudentForStatusChange(st);
          setIsChangeStatusModalOpen(true);
        }}
        onOpenZaloReminder={(st) => {
          setStudentForZalo(st);
          setIsZaloModalOpen(true);
        }}
        onOpenQuickAudit={(st) => {
          setIsDetailModalOpen(false);
          handleOpenQuickAudit(st);
        }}
        onOpenMonthlyOverride={(st) => {
          setIsDetailModalOpen(false);
          setStudentForMonthly(st);
          setIsMonthlyModalOpen(true);
        }}
        onOpenWallet={(st) => {
          setIsDetailModalOpen(false);
          setSelectedStudentForMakeup(st.id);
          setIsMakeupModalOpen(true);
        }}
      />

      {/* Change Status Modal */}
      <ChangeStatusModal
        key={`change-status-${isChangeStatusModalOpen ? "open" : "closed"}-${liveStudentForStatusChange?.id || "none"}`}
        isOpen={isChangeStatusModalOpen}
        onClose={() => setIsChangeStatusModalOpen(false)}
        student={liveStudentForStatusChange}
        schoolId={currentSchool?.id}
        onSaved={() => {
          loadStudents(selectedMonth, undefined, true);
          loadClasses(currentSchool?.id);
          setWorkspaceRefreshVersion((v) => v + 1);
        }}
      />

      {/* Quick Audit Modal */}
      <QuickAuditModal
        key={`quick-audit-${isQuickAuditModalOpen ? "open" : "closed"}-${liveStudentForQuickAudit?.id || "none"}-${selectedMonth}`}
        isOpen={isQuickAuditModalOpen}
        onClose={() => setIsQuickAuditModalOpen(false)}
        student={liveStudentForQuickAudit}
        selectedMonth={selectedMonth}
        monthFormat={monthFormat}
        tuitionPackages={tuitionPackages}
        centerInfo={schoolCenterInfo}
        onSuccess={() => {
          loadStudents(selectedMonth, undefined, true);
          setWorkspaceRefreshVersion((v) => v + 1);
        }}
      />

      {/* Parent Feedback Inbox Modal */}
      <ParentFeedbackInboxModal
        key={`parent-inbox-${isParentInboxOpen ? "open" : "closed"}-${currentSchool?.id || "none"}`}
        isOpen={isParentInboxOpen}
        onClose={() => setIsParentInboxOpen(false)}
        schoolId={currentSchool?.id || "school-default"}
        onUnreadCountChange={setParentFeedbackUnreadCount}
      />

      {/* Admin Change Password Modal */}
      <ChangePasswordModal
        key={`admin-change-pwd-${isChangePasswordOpen ? "open" : "closed"}-${adminUser?.id || "none"}`}
        isOpen={isChangePasswordOpen}
        onClose={() => setIsChangePasswordOpen(false)}
        title="Đổi mật khẩu quản trị viên"
        subtitle={adminUser?.full_name || adminUser?.username || "Tài khoản quản trị"}
        onSubmit={handleAdminChangePassword}
      />

      {/* App Info & Guide Modal */}
      {hasPerm("settings.manage") && (
        <AppInfoModal
          key={`app-info-${isAppInfoModalOpen ? "open" : "closed"}-${currentSchool?.id || "none"}`}
          isOpen={isAppInfoModalOpen}
          onClose={() => setIsAppInfoModalOpen(false)}
          schoolId={currentSchool?.id || "school-default"}
          schoolName={currentSchool?.name || "Trung tâm đào tạo"}
          schoolCode={currentSchool?.code || "TT"}
        />
      )}

      {/* Smart Excel Import Modal */}
      <SmartExcelImportModal
        key={`excel-import-${isExcelImportModalOpen ? "open" : "closed"}-${currentSchool?.id || "none"}`}
        isOpen={isExcelImportModalOpen}
        onClose={() => setIsExcelImportModalOpen(false)}
        onSuccess={handleRefresh}
        subjects={subjects}
        levels={levels}
        teachers={teachers}
        schoolId={currentSchool?.id}
      />

      {/* Admin AI Assistant Modal */}
      <AdminAiAssistantModal
        key={`ai-assistant-${currentSchool?.id || "none"}`}
        isOpen={isAiModalOpen}
        onClose={() => setIsAiModalOpen(false)}
        schoolId={currentSchool?.id}
        schoolName={currentSchool?.name}
        adminName={adminUser?.full_name || adminUser?.username || "Quản lý"}
        canViewRevenue={canViewRevenue}
        canViewTuition={canViewTuition}
        onDataChanged={handleRefresh}
      />

      {/* Create New Branch Modal */}
      <CreateBranchModal
        key={`create-branch-${isCreateBranchModalOpen ? "open" : "closed"}`}
        isOpen={isCreateBranchModalOpen}
        onClose={() => setIsCreateBranchModalOpen(false)}
        onCreated={handleBranchCreated}
      />

      {/* Edit Branch Modal */}
      <EditBranchModal
        key={`edit-branch-${branchToEdit?.id || "closed"}-${branchToEdit?.name || ""}-${branchToEdit?.code || ""}-${branchToEdit?.address || ""}-${branchToEdit?.phone || ""}`}
        isOpen={Boolean(branchToEdit)}
        branch={branchToEdit}
        onClose={() => setBranchToEdit(null)}
        onUpdated={handleBranchUpdated}
      />
    </div>
  );
}
