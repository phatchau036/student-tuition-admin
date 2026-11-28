"use client";

import React, { useState, useEffect, useMemo } from "react";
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
  AppLanguage,
  ClassRoom,
  SchoolAdmin,
  ReconciliationMode,
  ZaloReminderMode,
} from "@/lib/types";
import { formatMonthDisplay, getCurrentMonthStr, getTodayDateStr } from "@/lib/tuition";
import { useToast } from "@/components/ui/Toast";
import { SettingsModal } from "@/features/settings/components/SettingsModal";
import { StudentFormModal } from "@/features/students/components/StudentFormModal";
import { MonthlyTuitionModal } from "@/features/tuition/components/MonthlyTuitionModal";
import { MakeUpClassesModal } from "@/features/schedule/components/MakeUpClassesModal";
import { MonthPicker } from "@/components/ui/MonthPicker";
import { ZaloReminderModal } from "@/features/tuition/components/ZaloReminderModal";
import { StudentDetailModal } from "@/features/students/components/StudentDetailModal";
import { ChangeStatusModal } from "@/features/students/components/ChangeStatusModal";
import { StatusLogModal } from "@/features/students/components/StatusLogModal";
import { Calendar, Trash2, RefreshCw, PauseCircle, UserX, X, UserCheck } from "lucide-react";
import { MonthlySummaryModal } from "@/features/tuition/components/MonthlySummaryModal";
import { AppInfoModal } from "@/features/dashboard/components/AppInfoModal";
import { SmartExcelImportModal } from "@/features/students/components/SmartExcelImportModal";
import { QuickAuditModal } from "@/features/tuition/components/QuickAuditModal";
import { ClassroomScheduleMatrix } from "@/features/schedule/components/ClassroomScheduleMatrix";
import { ClassManagementModal } from "@/features/classes/components/ClassManagementModal";
import { ScheduleAvailabilityModal } from "@/features/schedule/components/ScheduleAvailabilityModal";
import { StaffManagementModal } from "@/features/staff/components/StaffManagementModal";
import { DailyAttendanceModal } from "@/features/schedule/components/DailyAttendanceModal";
import { TuitionReminderQueueModal } from "@/features/tuition/components/TuitionReminderQueueModal";
import { AdminAiAssistantModal } from "@/features/ai/components/AdminAiAssistantModal";
import { CreateBranchModal } from "@/features/dashboard/components/CreateBranchModal";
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

// Hiển thị ngày ISO (YYYY-MM-DD) theo định dạng Việt Nam (DD/MM/YYYY)
function formatIsoDateVN(iso?: string): string {
  if (!iso) return "";
  const [year, month, day] = iso.split("-");
  if (!year || !month || !day) return iso;
  return `${day}/${month}/${year}`;
}

// Lấy ngày đầu & ngày cuối của một tháng "YYYY-MM"
function getMonthDateBounds(month: string): { from: string; to: string } {
  const [year, monthNum] = month.split("-").map(Number);
  if (!year || !monthNum) return { from: "", to: "" };
  const lastDay = new Date(year, monthNum, 0).getDate();
  return {
    from: `${month}-01`,
    to: `${month}-${String(lastDay).padStart(2, "0")}`,
  };
}

export default function Dashboard() {
  const { showToast } = useToast();
  const { language, setLanguage, t } = useLanguage();
  const { theme, toggleTheme } = useTheme();

  // Selected Month State (tháng neo để tính học phí/đối soát)
  const [selectedMonth, setSelectedMonth] = useState<string>("");

  // Kỳ học phí tùy chỉnh: Từ ngày - Đến ngày (ví dụ 15/11 - 15/12)
  const [isRangeMode, setIsRangeMode] = useState<boolean>(false);
  const [periodFrom, setPeriodFrom] = useState<string>("");
  const [periodTo, setPeriodTo] = useState<string>("");
  const [periodRevenue, setPeriodRevenue] = useState<{
    total: number;
    paid_students: number;
    from: string;
    to: string;
  } | null>(null);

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

  // Helper kiểm tra quyền hạn (Role-Based Access Control)
  const hasPerm = (permKey: string): boolean => {
    if (!adminUser) return false;
    if (adminUser.is_owner === 1 || adminUser.permissions?.includes("*")) return true;
    return Boolean(adminUser.permissions?.includes(permKey));
  };

  const canViewTuition = hasPerm("tuition.view");
  const canViewRevenue = hasPerm("revenue.reports");

  // Modals state
  const [isDailyAttendanceModalOpen, setIsDailyAttendanceModalOpen] = useState(false);
  const [isStaffModalOpen, setIsStaffModalOpen] = useState(false);
  const [staffModalInitialTab, setStaffModalInitialTab] = useState<"teachers" | "staff" | "roles">(
    "teachers"
  );
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isClassModalOpen, setIsClassModalOpen] = useState(false);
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

  const [isStatusLogModalOpen, setIsStatusLogModalOpen] = useState(false);
  const [isMonthlySummaryModalOpen, setIsMonthlySummaryModalOpen] = useState(false);
  const [isTuitionQueueModalOpen, setIsTuitionQueueModalOpen] = useState(false);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [isAppInfoModalOpen, setIsAppInfoModalOpen] = useState(false);
  const [isExcelImportModalOpen, setIsExcelImportModalOpen] = useState(false);
  const [isQuickAuditModalOpen, setIsQuickAuditModalOpen] = useState(false);
  const [studentForQuickAudit, setStudentForQuickAudit] = useState<Student | null>(null);
  const [isAvailabilityModalOpen, setIsAvailabilityModalOpen] = useState(false);

  // Custom Delete Confirmation Modal state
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
  const [isCreateBranchModalOpen, setIsCreateBranchModalOpen] = useState(false);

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

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedClassFilter, setSelectedClassFilter] = useState("all");
  const [selectedSubjectFilter, setSelectedSubjectFilter] = useState("all");
  const [selectedLevelFilter, setSelectedLevelFilter] = useState("all");
  const [selectedSlotFilter, setSelectedSlotFilter] = useState("all");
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

  // Main Dashboard View Mode
  const [mainViewMode, setMainViewMode] = useState<"table" | "schedule_matrix">("table");

  // Bulk Selection States
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [isBulkOperating, setIsBulkOperating] = useState(false);
  const [bulkConfirmModal, setBulkConfirmModal] = useState<{
    isOpen: boolean;
    action: "delete" | "reserve" | "drop" | "resume";
    title: string;
    description: string;
  } | null>(null);

  // Check IP restriction & Admin Auth on mount
  useEffect(() => {
    const initializePortal = async () => {
      try {
        const ipRes = await fetch("/api/admin/check-ip");
        const ipJson = await ipRes.json();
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
              if (lastSchoolId) {
                const matched = bJson.data.find((s: DbRow) => s.id === lastSchoolId);
                if (matched) {
                  initialSchool = {
                    id: matched.id,
                    name: matched.name,
                    code: matched.code,
                    address: matched.address,
                    phone: matched.phone,
                  };
                }
              } else {
                const matchedCurrent = bJson.data.find((s: DbRow) => s.id === json.admin.school_id);
                if (matchedCurrent) {
                  initialSchool = {
                    id: matchedCurrent.id,
                    name: matchedCurrent.name,
                    code: matchedCurrent.code,
                    address: matchedCurrent.address,
                    phone: matchedCurrent.phone,
                  };
                }
              }
            }
          } catch (err) {
            log.debug("Bỏ qua lỗi không ảnh hưởng luồng chính (Dashboard)", { error: err });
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

  // Tự động làm mới quyền hạn định kỳ và khi tab được focus lại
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
        log.debug("Bỏ qua lỗi không ảnh hưởng luồng chính (Dashboard)", { error: err });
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

        const loginHeaders = {
          Authorization: `Bearer ${data.token}`,
        };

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
          log.debug("Bỏ qua lỗi không ảnh hưởng luồng chính (Dashboard)", { error: err });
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

  const handleSwitchBranch = (school: DashboardSchoolBranch) => {
    if (currentSchool?.id === school.id) return;
    setCurrentSchool(school);
    if (typeof window !== "undefined") {
      localStorage.setItem("admin_last_school_id", school.id);
    }
    showToast(`Đã chuyển sang chi nhánh "${school.name}" (${school.code})`, "success");
  };

  const handleBranchCreated = (newBranch: DashboardSchoolBranch) => {
    setAvailableSchools((prev) => {
      const exists = prev.some((s) => s.id === newBranch.id);
      if (exists) return prev;
      return [...prev, newBranch];
    });
    handleSwitchBranch(newBranch);
  };

  const handleAdminLogout = async () => {
    try {
      await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "logout" }),
      });
    } catch (err) {
      log.debug("Bỏ qua lỗi không ảnh hưởng luồng chính (Dashboard)", { error: err });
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

  // Helper lấy headers có kèm Authorization token & schoolId
  const getAuthHeaders = (overrideSchoolId?: string): Record<string, string> => {
    const token = typeof window !== "undefined" ? localStorage.getItem("admin_token") : null;
    const headers: Record<string, string> = {};
    if (token) headers["Authorization"] = `Bearer ${token}`;
    const sid = overrideSchoolId || currentSchool?.id;
    if (sid) headers["x-school-id"] = sid;
    return headers;
  };

  // Đổi ngôn ngữ giao diện & lưu vào cài đặt cơ sở
  const handleLanguageChange = (newL: AppLanguage) => {
    setLanguage(newL);
    const newMonthFmt =
      newL === "vi"
        ? "vietnamese"
        : newL === "zh"
          ? "chinese"
          : newL === "ja"
            ? "japanese"
            : "english";
    setMonthFormat(newMonthFmt);
    fetch("/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...getAuthHeaders() },
      body: JSON.stringify({
        school_id: currentSchool?.id || undefined,
        app_language: newL,
        month_format: newMonthFmt,
      }),
    }).catch((err) => {
      log.debug("Bỏ qua lỗi lưu ngôn ngữ Dashboard", { error: err });
    });
  };

  // Load Settings
  const loadSettings = async (schoolId?: string) => {
    try {
      const targetSchoolId = schoolId || currentSchool?.id || "";
      const query = targetSchoolId ? `?school_id=${targetSchoolId}` : "";
      const res = await fetch(`/api/settings${query}`, {
        headers: getAuthHeaders(targetSchoolId),
      });
      const json = await res.json();
      if (json.success) {
        setBaseTuition(json.data.base_tuition);
        setDurationMode(json.data.duration_mode || "by_hours");
        if (json.data.app_language) {
          setLanguage(json.data.app_language);
        }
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
        if (
          json.data.current_school &&
          (!currentSchool ||
            currentSchool.id !== json.data.current_school.id ||
            currentSchool.address !== json.data.current_school.address ||
            currentSchool.phone !== json.data.current_school.phone)
        ) {
          setCurrentSchool(json.data.current_school);
        }
      }
    } catch (err) {
      log.error("Failed to load settings:", { error: err });
    }
  };

  // Load Teachers
  const loadTeachers = async (schoolId?: string) => {
    try {
      const targetSchoolId = schoolId || currentSchool?.id || "";
      const query = targetSchoolId ? `?school_id=${targetSchoolId}` : "";
      const res = await fetch(`/api/teachers${query}`, {
        headers: getAuthHeaders(targetSchoolId),
      });
      const json = await res.json();
      if (json.success) {
        setTeachers(json.data);
      }
    } catch (err) {
      log.error("Failed to load teachers:", { error: err });
    }
  };

  // Load Classes
  const loadClasses = async (schoolId?: string) => {
    try {
      const targetSchoolId = schoolId || currentSchool?.id || "";
      const query = targetSchoolId ? `?school_id=${targetSchoolId}` : "";
      const res = await fetch(`/api/classes${query}`, {
        headers: getAuthHeaders(targetSchoolId),
      });
      const json = await res.json();
      if (json.success) {
        setClasses(json.data);
      }
    } catch (err) {
      log.error("Failed to load classes:", { error: err });
    }
  };

  // Load Students for Selected Month
  const loadStudents = async (month: string, schoolId?: string, silent: boolean = false) => {
    try {
      if (!silent) setIsLoading(true);
      const targetSchoolId = schoolId || currentSchool?.id || "";
      const schoolParam = targetSchoolId ? `&school_id=${targetSchoolId}` : "";
      const rangeActive =
        isRangeMode && Boolean(periodFrom) && Boolean(periodTo) && periodFrom <= periodTo;
      const rangeParam = rangeActive
        ? `&period_from=${encodeURIComponent(periodFrom)}&period_to=${encodeURIComponent(periodTo)}`
        : "";
      const res = await fetch(`/api/students?month=${month}${schoolParam}${rangeParam}`, {
        headers: getAuthHeaders(targetSchoolId),
      });
      const json = await res.json();
      if (json.success) {
        setStudents(json.data.students);
        setBaseTuition(json.data.base_tuition);
        setPeriodRevenue(json.data.period_revenue || null);
      } else if (!silent) {
        showToast(json.message || "Không thể tải danh sách học sinh", "error");
      }
    } catch {
      if (!silent) {
        showToast("Lỗi kết nối khi tải học sinh", "error");
      }
    } finally {
      if (!silent) setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!isAuthenticated || !currentSchool?.id) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Xóa sạch state cơ sở cũ khi chưa đăng nhập hoặc chuyển chi nhánh.
      setStudents([]);
      setClasses([]);
      setTeachers([]);
      return;
    }

    loadSettings(currentSchool.id);
    loadTeachers(currentSchool.id);
    loadClasses(currentSchool.id);

    if (isRangeMode && (!periodFrom || !periodTo || periodFrom > periodTo)) {
      setStudents([]);
      return;
    }
    loadStudents(selectedMonth, currentSchool.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Các hàm tải sử dụng getAuthHeaders hiện hành theo bộ phụ thuộc trên.
  }, [isAuthenticated, currentSchool?.id, selectedMonth, isRangeMode, periodFrom, periodTo]);

  // Refresh all
  const handleRefresh = () => {
    loadSettings();
    loadTeachers();
    loadClasses();
    loadStudents(selectedMonth, currentSchool?.id);
  };

  // Confirm delete student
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
        showToast(data.message, "success");
        setStudentToDelete(null);
        loadStudents(selectedMonth);
      } else {
        showToast(data.message || "Xóa thất bại", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ", "error");
    } finally {
      setIsDeletingStudent(false);
    }
  };

  // Quick toggle reconciliation for a student in this month
  const handleToggleStudentReconciliation = async (student: Student) => {
    const isCurrentlyPaid = student.payment_status === "paid";
    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({
          action: isCurrentlyPaid ? "mark_unpaid" : "mark_paid",
          student_id: student.id,
          month: selectedMonth,
          package_id: student.tuition_package_id,
          amount: student.current_tuition,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(data.message, "success");
        loadStudents(selectedMonth, undefined, true);
      } else {
        showToast(data.message || "Không thể cập nhật đối soát!", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ!", "error");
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

  // Filtered & Sorted Students
  const filteredStudents = useMemo(() => {
    const list = students.filter((s) => {
      const matchSearch =
        s.name.toLowerCase().includes(searchQuery.toLowerCase()) || s.phone.includes(searchQuery);
      const matchSubject =
        selectedSubjectFilter === "all" || s.subject_id === selectedSubjectFilter;
      const matchClass = selectedClassFilter === "all" || s.class_id === selectedClassFilter;
      const matchLevel = selectedLevelFilter === "all" || s.level_id === selectedLevelFilter;
      const matchSlot = selectedSlotFilter === "all" || s.time_slot_id === selectedSlotFilter;
      const matchTeacher =
        selectedTeacherFilter === "all" || s.teacher_id === selectedTeacherFilter;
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
        matchSlot &&
        matchTeacher &&
        matchStatus &&
        matchPayment
      );
    });

    if (sortField === "default") {
      return list;
    }

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortField === "level") {
        const orderA = a.level_sort_order ?? 999;
        const orderB = b.level_sort_order ?? 999;
        if (orderA !== orderB) {
          cmp = orderA - orderB;
        } else {
          cmp = (a.level_name || "").localeCompare(b.level_name || "", "vi", {
            sensitivity: "base",
            numeric: true,
          });
        }
      } else if (sortField === "name") {
        cmp = (a.name || "").localeCompare(b.name || "", "vi", { sensitivity: "base" });
      } else if (sortField === "tuition" && canViewTuition) {
        cmp = (a.current_tuition || 0) - (b.current_tuition || 0);
      } else if (sortField === "status") {
        cmp = (a.status || "studying").localeCompare(b.status || "studying");
      } else if (sortField === "teacher") {
        cmp = (a.teacher_name || "").localeCompare(b.teacher_name || "", "vi");
      }
      return sortOrder === "asc" ? cmp : -cmp;
    });
  }, [
    students,
    searchQuery,
    selectedSubjectFilter,
    selectedClassFilter,
    selectedLevelFilter,
    selectedSlotFilter,
    selectedTeacherFilter,
    selectedStatusFilter,
    selectedPaymentFilter,
    sortField,
    sortOrder,
    canViewTuition,
  ]);

  // Statistics
  const totalRevenueThisMonth = useMemo(() => {
    return filteredStudents.reduce((sum, s) => sum + (s.current_tuition || 0), 0);
  }, [filteredStudents]);

  const isRangeValid =
    isRangeMode && Boolean(periodFrom) && Boolean(periodTo) && periodFrom <= periodTo;
  const periodDisplayLabel = isRangeValid
    ? `${formatIsoDateVN(periodFrom)} - ${formatIsoDateVN(periodTo)}`
    : formatMonthDisplay(selectedMonth, monthFormat);
  const periodShortLabel = isRangeValid
    ? `${formatIsoDateVN(periodFrom).slice(0, 5)} - ${formatIsoDateVN(periodTo).slice(0, 5)}`
    : "";

  const overriddenCount = useMemo(() => {
    return filteredStudents.filter((s) => Boolean(s.monthly_override)).length;
  }, [filteredStudents]);

  const totalPendingMakeups = useMemo(() => {
    return students.filter((s) => Number(s.available_minutes ?? 0) < 0).length;
  }, [students]);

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
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 flex flex-col font-sans">
      <DashboardHeader
        t={t}
        language={language}
        onLanguageChange={handleLanguageChange}
        theme={theme}
        onToggleTheme={toggleTheme}
        adminUser={adminUser}
        hasPerm={hasPerm}
        currentSchool={currentSchool}
        availableSchools={availableSchools}
        onSwitchBranch={handleSwitchBranch}
        onOpenCreateBranch={() => setIsCreateBranchModalOpen(true)}
        totalPendingMakeups={totalPendingMakeups}
        classesCount={classes.length}
        unpaidCount={students.filter((s) => s.payment_status === "unpaid").length}
        onOpenAiAssistant={() => setIsAiModalOpen(true)}
        onOpenStaffModal={() => {
          setStaffModalInitialTab("teachers");
          setIsStaffModalOpen(true);
        }}
        onOpenClassModal={() => setIsClassModalOpen(true)}
        onOpenDailyAttendanceModal={() => setIsDailyAttendanceModalOpen(true)}
        onOpenMakeupModal={() => {
          setSelectedStudentForMakeup(undefined);
          setIsMakeupModalOpen(true);
        }}
        onOpenStatusLogModal={() => setIsStatusLogModalOpen(true)}
        onOpenMonthlySummaryModal={() => setIsMonthlySummaryModalOpen(true)}
        onOpenTuitionQueueModal={() => setIsTuitionQueueModalOpen(true)}
        onOpenExcelImportModal={() => setIsExcelImportModalOpen(true)}
        onExportExcel={() => {
          exportStudentsToExcel(filteredStudents, selectedMonth, currentSchool?.name || "TrungTam");
          showToast("Đã xuất file Excel học viên thành công!", "success");
        }}
        onOpenSettingsModal={() => setIsSettingsOpen(true)}
        onOpenAppInfoModal={() => setIsAppInfoModalOpen(true)}
        onOpenAddStudentModal={() => {
          setStudentToEdit(null);
          setIsStudentModalOpen(true);
        }}
        onLogout={handleAdminLogout}
      />

      {/* Main Workspace Container */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto px-4 sm:px-6 py-5 space-y-5">
        {/* Top Control Bar: Month Selector & KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Period Selector Card */}
          <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-indigo-500" />
                {t.tuition_month}
              </span>
              <button
                onClick={() => {
                  setIsRangeMode(false);
                  setPeriodFrom("");
                  setPeriodTo("");
                  setPeriodRevenue(null);
                  setSelectedMonth(getCurrentMonthStr());
                }}
                title={t.current_month}
                className="px-2.5 py-1 text-xs font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-950/50 dark:hover:text-indigo-300 text-slate-600 dark:text-slate-300 transition cursor-pointer"
              >
                {t.current_month}
              </button>
            </div>

            <div className="mt-3 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span
                  className={`block font-black text-slate-900 dark:text-white tracking-tight leading-tight ${
                    isRangeValid ? "text-lg sm:text-xl" : "text-2xl"
                  }`}
                >
                  {isRangeValid ? (
                    <>
                      {formatIsoDateVN(periodFrom)}
                      <span className="text-slate-400 mx-1 font-bold">→</span>
                      {formatIsoDateVN(periodTo)}
                    </>
                  ) : (
                    formatMonthDisplay(selectedMonth, monthFormat)
                  )}
                </span>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {isRangeValid
                    ? `Kỳ tùy chỉnh · Đối soát theo tháng ${formatMonthDisplay(selectedMonth, monthFormat)}`
                    : t.app_subtitle}
                </p>
                {isRangeMode && periodFrom && periodTo && periodFrom > periodTo && (
                  <p className="text-[10px] font-bold text-rose-600 dark:text-rose-400 mt-1">
                    Từ ngày phải trước hoặc bằng đến ngày.
                  </p>
                )}
              </div>
              {!isRangeMode && (
                <MonthPicker
                  value={selectedMonth}
                  onChange={(newM) => setSelectedMonth(newM)}
                  monthFormat={monthFormat}
                />
              )}
            </div>

            {isRangeMode && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[9px] font-black uppercase tracking-wider text-slate-400 mb-1">
                    Từ ngày
                  </label>
                  <input
                    type="date"
                    value={periodFrom}
                    onChange={(e) => {
                      const value = e.target.value;
                      setPeriodFrom(value);
                      if (value && (!periodTo || value <= periodTo)) {
                        setSelectedMonth(value.slice(0, 7));
                      }
                    }}
                    className="w-full px-2 py-1.5 text-[11px] font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-indigo-500 dark:[color-scheme:dark]"
                  />
                </div>
                <div>
                  <label className="block text-[9px] font-black uppercase tracking-wider text-slate-400 mb-1">
                    Đến ngày
                  </label>
                  <input
                    type="date"
                    value={periodTo}
                    onChange={(e) => setPeriodTo(e.target.value)}
                    className="w-full px-2 py-1.5 text-[11px] font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-indigo-500 dark:[color-scheme:dark]"
                  />
                </div>
              </div>
            )}

            <div className="mt-2 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  if (isRangeMode) {
                    setIsRangeMode(false);
                    setPeriodFrom("");
                    setPeriodTo("");
                    setPeriodRevenue(null);
                  } else {
                    const bounds = getMonthDateBounds(selectedMonth);
                    setPeriodFrom(bounds.from);
                    setPeriodTo(bounds.to);
                    setIsRangeMode(true);
                  }
                }}
                className="text-[10.5px] font-bold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 flex items-center gap-1 cursor-pointer"
              >
                <Calendar className="w-3 h-3" />
                {isRangeMode ? "Chọn theo tháng" : "Tùy chọn từ ngày - đến ngày"}
              </button>
              {isRangeValid && (
                <span className="text-[9.5px] text-slate-400 dark:text-slate-500 font-semibold">
                  Tự động áp dụng
                </span>
              )}
            </div>
          </div>

          <DashboardKpiCards
            t={t}
            isRangeValid={isRangeValid}
            periodShortLabel={periodShortLabel}
            selectedMonth={selectedMonth}
            monthFormat={monthFormat}
            periodRevenue={periodRevenue}
            totalRevenueThisMonth={totalRevenueThisMonth}
            visibleStudentsCount={filteredStudents.length}
            packageCount={tuitionPackages.length}
            overriddenCount={overriddenCount}
            canViewRevenue={canViewRevenue}
            canViewTuition={canViewTuition}
          />
        </div>

        <DashboardFilterBar
          t={t}
          mainViewMode={mainViewMode}
          onMainViewModeChange={setMainViewMode}
          canConsultSchedule={hasPerm("schedule.consult")}
          onOpenAvailabilityModal={() => setIsAvailabilityModalOpen(true)}
          canViewTuition={canViewTuition}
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
          selectedSlotFilter={selectedSlotFilter}
          onSlotFilterChange={setSelectedSlotFilter}
          subjects={subjects}
          classes={classes}
          teachers={teachers}
          levels={levels}
          timeSlots={timeSlots}
        />

        {/* Chế độ 1: Bảng danh sách học sinh */}
        {mainViewMode === "table" && (
          <StudentTable
            t={t}
            language={language}
            isLoading={isLoading}
            filteredStudents={filteredStudents}
            schedulePresets={schedulePresets}
            selectedMonth={selectedMonth}
            monthFormat={monthFormat}
            isRangeValid={isRangeValid}
            periodDisplayLabel={periodDisplayLabel}
            periodShortLabel={periodShortLabel}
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
              setIsStudentModalOpen(true);
            }}
            onRequestDeleteStudent={(st) => setStudentToDelete(st)}
          />
        )}

        {/* Chế độ 2: Sơ Đồ Lớp Học Ma Trận (Theo Thứ, Khung Giờ & Giáo Viên) */}
        {mainViewMode === "schedule_matrix" && (
          <div key="schedule_matrix_view" className="animate-in fade-in duration-200 ease-out">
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
              onAddStudentToSlot={(day, time, tcId, _subjectId, classId) => {
                setStudentToEdit(null);
                setSlotPrefill({ day, time, teacherId: tcId, classId });
                setIsStudentModalOpen(true);
              }}
              onRemoveStudentFromSlot={async ({ student, day, slotHour, startTime, endTime }) => {
                try {
                  const res = await fetch(`/api/students/${student.id}`, {
                    method: "PATCH",
                    headers: {
                      "Content-Type": "application/json",
                      ...getAuthHeaders(),
                    },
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
              canViewTuition={hasPerm("tuition.view")}
              onOpenConsultation={() => setIsAvailabilityModalOpen(true)}
            />
          </div>
        )}

        {/* Floating Bulk Action Bar */}
        {selectedStudentIds.length > 0 && (
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-slate-900/95 dark:bg-slate-800/95 text-white border border-slate-700/80 rounded-2xl shadow-2xl backdrop-blur-md px-4 py-3 flex items-center gap-3 sm:gap-4 animate-in fade-in slide-in-from-bottom-5 duration-200">
            <div className="flex items-center gap-2 pr-3 border-r border-slate-700">
              <span className="w-6 h-6 rounded-lg bg-indigo-600 text-white font-black text-xs flex items-center justify-center">
                {selectedStudentIds.length}
              </span>
              <span className="text-xs font-bold text-slate-200 hidden sm:inline">
                Đã chọn {selectedStudentIds.length} học sinh
              </span>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2">
              {hasPerm("students.status") && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setBulkConfirmModal({
                        isOpen: true,
                        action: "reserve",
                        title: "Bảo lưu hàng loạt",
                        description: `Bạn có chắc muốn chuyển ${selectedStudentIds.length} học sinh đã chọn sang trạng thái BẢO LƯU?`,
                      })
                    }
                    className="px-3 py-1.5 text-xs font-bold rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/30 transition flex items-center gap-1.5 cursor-pointer"
                  >
                    <PauseCircle className="w-3.5 h-3.5" />
                    <span>Bảo Lưu</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setBulkConfirmModal({
                        isOpen: true,
                        action: "drop",
                        title: "Nghỉ học hàng loạt",
                        description: `Bạn có chắc muốn chuyển ${selectedStudentIds.length} học sinh đã chọn sang trạng thái NGHỈ HỌC?`,
                      })
                    }
                    className="px-3 py-1.5 text-xs font-bold rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/30 transition flex items-center gap-1.5 cursor-pointer"
                  >
                    <UserX className="w-3.5 h-3.5" />
                    <span>Nghỉ Học</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setBulkConfirmModal({
                        isOpen: true,
                        action: "resume",
                        title: "Học tiếp hàng loạt",
                        description: `Bạn có chắc muốn kích hoạt ${selectedStudentIds.length} học sinh đã chọn trở lại trạng thái ĐANG HỌC?`,
                      })
                    }
                    className="px-3 py-1.5 text-xs font-bold rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 transition flex items-center gap-1.5 cursor-pointer"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>Học Tiếp</span>
                  </button>
                </>
              )}

              {hasPerm("students.delete") && (
                <button
                  type="button"
                  onClick={() =>
                    setBulkConfirmModal({
                      isOpen: true,
                      action: "delete",
                      title: "Xóa học sinh hàng loạt",
                      description: `CẢNH BÁO: Thao tác này sẽ xóa vĩnh viễn ${selectedStudentIds.length} học sinh và toàn bộ lịch sử học phí! Bạn có chắc chắn muốn xóa?`,
                    })
                  }
                  className="px-3 py-1.5 text-xs font-bold rounded-xl bg-rose-600 hover:bg-rose-700 text-white transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Xóa Hàng Loạt</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setSelectedStudentIds([])}
              className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition ml-1"
              title="Bỏ chọn tất cả"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </main>

      {/* Bulk Confirm Modal */}
      {bulkConfirmModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 animate-in fade-in zoom-in-95">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center mx-auto ${
                bulkConfirmModal.action === "delete"
                  ? "bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400"
                  : bulkConfirmModal.action === "reserve"
                    ? "bg-amber-100 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400"
                    : "bg-indigo-100 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400"
              }`}
            >
              {bulkConfirmModal.action === "delete" ? (
                <Trash2 className="w-6 h-6" />
              ) : bulkConfirmModal.action === "reserve" ? (
                <PauseCircle className="w-6 h-6" />
              ) : (
                <UserCheck className="w-6 h-6" />
              )}
            </div>

            <div className="text-center space-y-1">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {bulkConfirmModal.title}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {bulkConfirmModal.description}
              </p>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                disabled={isBulkOperating}
                onClick={() => setBulkConfirmModal(null)}
                className="flex-1 py-2.5 text-xs font-bold rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition"
              >
                Hủy bỏ
              </button>

              <button
                type="button"
                disabled={isBulkOperating}
                onClick={() => handleExecuteBulkAction(bulkConfirmModal.action)}
                className={`flex-1 py-2.5 text-xs font-bold rounded-xl text-white shadow-md transition disabled:opacity-50 flex items-center justify-center gap-1.5 ${
                  bulkConfirmModal.action === "delete"
                    ? "bg-rose-600 hover:bg-rose-700 shadow-rose-600/30"
                    : bulkConfirmModal.action === "reserve"
                      ? "bg-amber-600 hover:bg-amber-700 shadow-amber-600/30"
                      : "bg-indigo-600 hover:bg-indigo-700 shadow-indigo-600/30"
                }`}
              >
                {isBulkOperating ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Đang xử lý...</span>
                  </>
                ) : (
                  <span>Xác Nhận Thực Hiện</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Delete Confirmation Modal */}
      {studentToDelete && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 animate-in fade-in zoom-in-95">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <div className="text-center space-y-1">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Xác nhận xóa học sinh?
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Bạn có chắc chắn muốn xóa học sinh{" "}
                <strong className="text-slate-800 dark:text-slate-200">
                  {studentToDelete.name}
                </strong>{" "}
                ({studentToDelete.phone})? Hành động này không thể hoàn tác.
              </p>
            </div>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setStudentToDelete(null)}
                className="flex-1 py-2.5 text-xs font-bold rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                disabled={isDeletingStudent}
                onClick={confirmDeleteStudent}
                className="flex-1 py-2.5 text-xs font-bold rounded-xl bg-rose-600 hover:bg-rose-700 text-white shadow-md shadow-rose-600/30 transition disabled:opacity-50"
              >
                {isDeletingStudent ? "Đang xóa..." : "Xác nhận xóa"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Settings Modal */}
      <SettingsModal
        key={`settings-${currentSchool?.id || "none"}-${isSettingsOpen ? "open" : "closed"}`}
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onSaved={handleRefresh}
        initialBaseTuition={baseTuition}
        initialDurationMode={durationMode}
        initialMonthFormat={monthFormat}
        initialDefaultHours={defaultHours}
        initialDefaultSessions={defaultSessions}
        initialDefaultStudyTime={defaultStudyTime}
        initialMaxStudents={maxStudents}
        initialCrowdedThreshold={crowdedThreshold}
        initialCapacityMode={capacityMode}
        initialReconciliationMode={reconciliationMode}
        initialSepayApiKey={sepayApiKey}
        initialSepayAccountNumber={sepayAccountNumber}
        initialSepayBankName={sepayBankName}
        initialSepayPrefix={sepayPrefix}
        initialDefaultMinutesPerSession={defaultMinutesPerSession}
        initialZaloReminderMode={zaloReminderMode}
        initialZaloBotToken={zaloBotToken}
        initialZaloOaSecretKey={zaloOaSecretKey}
        initialZaloAccessToken={zaloAccessToken}
        initialZaloTemplateId={zaloTemplateId}
        initialAppLanguage={language}
        initialZaloBotName={zaloBotName}
        initialZaloAdminChatId={zaloAdminChatId}
        initialZaloNotifyPayment={zaloNotifyPayment}
        initialZaloNotifyStudentAbsence={zaloNotifyStudentAbsence}
        initialZaloNotifyTeacherLeave={zaloNotifyTeacherLeave}
        initialZaloNotifyParentFeedback={zaloNotifyParentFeedback}
        initialTimeSlots={timeSlots}
        initialLevelSurcharges={levels}
        initialDiscountPresets={discountPresets}
        initialTuitionPackages={tuitionPackages}
        initialSubjects={subjects}
        initialSchedulePresets={schedulePresets}
        schoolId={currentSchool?.id}
      />

      {/* Class Management Modal */}
      <ClassManagementModal
        key={`class-mgmt-${isClassModalOpen ? "open" : "closed"}-${currentSchool?.id || "none"}`}
        isOpen={isClassModalOpen}
        onClose={() => setIsClassModalOpen(false)}
        classes={classes}
        teachers={teachers}
        subjects={subjects}
        students={students}
        schoolId={currentSchool?.id}
        onRefresh={handleRefresh}
      />

      {/* Make Up Classes & Absence Modal */}
      <MakeUpClassesModal
        key={`makeup-${isMakeupModalOpen ? "open" : "closed"}-${selectedStudentForMakeup || "all"}-${currentSchool?.id || "none"}`}
        isOpen={isMakeupModalOpen}
        onClose={() => setIsMakeupModalOpen(false)}
        students={students}
        timeSlots={timeSlots}
        initialStudentId={selectedStudentForMakeup}
        schoolId={currentSchool?.id}
        onRefresh={handleRefresh}
      />

      {/* Student Form Modal (Create / Edit) */}
      <StudentFormModal
        key={`student-form-${isStudentModalOpen ? "open" : "closed"}-${studentToEdit?.id || "new"}-${slotPrefill.day || ""}-${slotPrefill.time || ""}`}
        isOpen={isStudentModalOpen}
        onClose={() => {
          setIsStudentModalOpen(false);
          setSlotPrefill({});
        }}
        onSaved={handleRefresh}
        studentToEdit={studentToEdit}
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
        defaultDurationMode={durationMode}
        defaultSessions={defaultSessions}
        defaultHours={defaultHours}
        defaultStudyTime={defaultStudyTime}
        initialTeacherId={slotPrefill.teacherId}
        initialClassId={slotPrefill.classId}
        initialDay={slotPrefill.day}
        initialStartTime={slotPrefill.time}
        canManageTuition={hasPerm("tuition.view") || hasPerm("tuition.override")}
        canViewTuition={hasPerm("tuition.view")}
      />

      {/* Monthly Tuition Override Modal */}
      <MonthlyTuitionModal
        key={`monthly-tuition-${isMonthlyModalOpen ? "open" : "closed"}-${studentForMonthly?.id || "none"}-${selectedMonth}`}
        isOpen={isMonthlyModalOpen}
        onClose={() => setIsMonthlyModalOpen(false)}
        onSaved={handleRefresh}
        student={studentForMonthly}
        selectedMonth={selectedMonth}
        monthFormat={monthFormat}
      />

      {/* Zalo Reminder Modal */}
      <ZaloReminderModal
        key={`zalo-${isZaloModalOpen ? "open" : "closed"}-${studentForZalo?.id || "none"}-${selectedMonth}`}
        isOpen={isZaloModalOpen}
        onClose={() => setIsZaloModalOpen(false)}
        student={studentForZalo}
        selectedMonth={selectedMonth}
        schoolId={currentSchool?.id}
        schoolName={currentSchool?.name}
      />

      {/* Student Detail Modal */}
      <StudentDetailModal
        key={`detail-${isDetailModalOpen ? "open" : "closed"}-${studentForDetail?.id || "none"}-${selectedMonth}`}
        isOpen={isDetailModalOpen}
        onClose={() => setIsDetailModalOpen(false)}
        student={studentForDetail}
        selectedMonth={selectedMonth}
        hasPerm={hasPerm}
        onOpenStatusChange={(st) => {
          setStudentForStatusChange(st);
          setIsChangeStatusModalOpen(true);
        }}
        onOpenZaloReminder={(st) => {
          setStudentForZalo(st);
          setIsZaloModalOpen(true);
        }}
        onReconciliationToggle={handleToggleStudentReconciliation}
        onOpenWallet={(st) => {
          setIsDetailModalOpen(false);
          setSelectedStudentForMakeup(st.id);
          setIsMakeupModalOpen(true);
        }}
      />

      {/* Change Status Modal */}
      <ChangeStatusModal
        key={`change-status-${isChangeStatusModalOpen ? "open" : "closed"}-${studentForStatusChange?.id || "none"}`}
        isOpen={isChangeStatusModalOpen}
        onClose={() => setIsChangeStatusModalOpen(false)}
        student={studentForStatusChange}
        schoolId={currentSchool?.id}
        onSaved={() => loadStudents(selectedMonth, undefined, true)}
      />

      {/* Quick Audit Modal */}
      <QuickAuditModal
        key={`quick-audit-${isQuickAuditModalOpen ? "open" : "closed"}-${studentForQuickAudit?.id || "none"}-${selectedMonth}`}
        isOpen={isQuickAuditModalOpen}
        onClose={() => setIsQuickAuditModalOpen(false)}
        student={studentForQuickAudit}
        selectedMonth={selectedMonth}
        monthFormat={monthFormat}
        tuitionPackages={tuitionPackages}
        centerInfo={schoolCenterInfo}
        onSuccess={() => loadStudents(selectedMonth, undefined, true)}
      />

      {/* Status Log Modal */}
      <StatusLogModal
        key={`status-log-${isStatusLogModalOpen ? "open" : "closed"}-${selectedMonth}`}
        isOpen={isStatusLogModalOpen}
        onClose={() => setIsStatusLogModalOpen(false)}
        selectedMonth={selectedMonth}
        monthFormat={monthFormat}
        schoolId={currentSchool?.id}
        onRefreshData={() => loadStudents(selectedMonth, undefined, true)}
      />

      {/* Monthly Summary Modal */}
      <MonthlySummaryModal
        key={`monthly-summary-${isMonthlySummaryModalOpen ? "open" : "closed"}-${selectedMonth}`}
        isOpen={isMonthlySummaryModalOpen}
        onClose={() => setIsMonthlySummaryModalOpen(false)}
        initialMonth={selectedMonth}
        monthFormat={monthFormat}
        schoolId={currentSchool?.id}
        onRefreshData={() => loadStudents(selectedMonth)}
      />

      {/* Tuition Reminder Queue Modal */}
      <TuitionReminderQueueModal
        key={`reminder-queue-${isTuitionQueueModalOpen ? "open" : "closed"}-${selectedMonth}`}
        isOpen={isTuitionQueueModalOpen}
        onClose={() => setIsTuitionQueueModalOpen(false)}
        students={students}
        initialMonth={selectedMonth}
        monthFormat={monthFormat}
        schoolId={currentSchool?.id}
        schoolName={currentSchool?.name}
        sepayBankName={sepayBankName}
        sepayAccountNumber={sepayAccountNumber}
        sepayPrefix={sepayPrefix}
        currentAdminName={adminUser?.full_name || adminUser?.username || "Lễ tân"}
        onRefreshData={() => loadStudents(selectedMonth, undefined, true)}
      />

      {/* App Info & Feedback Modal */}
      <AppInfoModal
        key={`app-info-${isAppInfoModalOpen ? "open" : "closed"}-${currentSchool?.id || "none"}`}
        isOpen={isAppInfoModalOpen}
        onClose={() => setIsAppInfoModalOpen(false)}
        schoolId={currentSchool?.id || "school-default"}
        schoolName={currentSchool?.name || "Trung tâm đào tạo"}
        schoolCode={currentSchool?.code || "TT"}
      />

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

      {/* Schedule Availability Consultation Modal */}
      <ScheduleAvailabilityModal
        key={`availability-${isAvailabilityModalOpen ? "open" : "closed"}-${currentSchool?.id || "none"}`}
        isOpen={isAvailabilityModalOpen}
        onClose={() => setIsAvailabilityModalOpen(false)}
        students={students}
        teachers={teachers}
        classes={classes}
        timeSlots={timeSlots}
        subjects={subjects}
        onSelectSlotToEnroll={(day, time, tcId, _subId, clsId) => {
          setStudentToEdit(null);
          setSlotPrefill({ day, time, teacherId: tcId, classId: clsId });
          setIsStudentModalOpen(true);
        }}
      />

      {/* Staff & Role-Based Permissions Management Modal */}
      <StaffManagementModal
        key={`staff-${isStaffModalOpen ? "open" : "closed"}-${currentSchool?.id || "none"}`}
        isOpen={isStaffModalOpen}
        onClose={() => setIsStaffModalOpen(false)}
        schoolId={currentSchool?.id}
        schoolName={currentSchool?.name}
        teachers={teachers}
        timeSlots={timeSlots}
        onRefresh={handleRefresh}
        initialTab={staffModalInitialTab}
        hasPerm={hasPerm}
        isOwner={adminUser?.is_owner === 1}
      />

      {/* Daily Attendance & Lesson Log Modal */}
      <DailyAttendanceModal
        key={`attendance-${isDailyAttendanceModalOpen ? "open" : "closed"}-${currentSchool?.id || "none"}`}
        isOpen={isDailyAttendanceModalOpen}
        onClose={() => setIsDailyAttendanceModalOpen(false)}
        classes={classes}
        teachers={teachers}
        students={students}
        schoolId={currentSchool?.id}
        defaultMinutesPerSession={defaultMinutesPerSession}
        onRefresh={handleRefresh}
      />

      {/* Admin AI Assistant Modal */}
      <AdminAiAssistantModal
        key={`ai-assistant-${isAiModalOpen ? "open" : "closed"}-${currentSchool?.id || "none"}`}
        isOpen={isAiModalOpen}
        onClose={() => setIsAiModalOpen(false)}
        schoolId={currentSchool?.id}
        schoolName={currentSchool?.name}
        adminName={adminUser?.full_name || adminUser?.username || "Quản lý"}
      />

      {/* Create New Branch Modal */}
      <CreateBranchModal
        key={`create-branch-${isCreateBranchModalOpen ? "open" : "closed"}`}
        isOpen={isCreateBranchModalOpen}
        onClose={() => setIsCreateBranchModalOpen(false)}
        onCreated={handleBranchCreated}
      />
    </div>
  );
}
