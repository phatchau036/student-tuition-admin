"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  ShieldCheck,
  Building2,
  Users,
  KeyRound,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  LogOut,
  Sparkles,
  RefreshCw,
  Inbox,
  Lock,
} from "lucide-react";
import Link from "next/link";
import { SystemFeedback, SystemTeamMember } from "@/lib/types";
import { createLogger } from "@/lib/logger";
import { generateAdminUsernameFromSchool, generateRandomPassword } from "@/lib/credentialGen";
import { getErrorMessage } from "@/lib/errors";
import {
  SystemLoginScreen,
  SystemLoadingScreen,
} from "@/features/system/components/SystemLoginScreen";
import { AiConfigTab } from "@/features/system/components/AiConfigTab";
import { SystemAccountTab } from "@/features/system/components/SystemAccountTab";
import { SystemMaintenanceTab } from "@/features/system/components/SystemMaintenanceTab";
import { SchoolsManagementTab } from "@/features/system/components/SchoolsManagementTab";
import { FeedbackTasksTab } from "@/features/system/components/FeedbackTasksTab";
import { SchoolCrudModals } from "@/features/system/components/SchoolCrudModals";
import { AdminAccountModals } from "@/features/system/components/AdminAccountModals";
import { SystemWorkflowModals } from "@/features/system/components/SystemWorkflowModals";
import {
  SystemNavigationTab,
  SystemSchool,
  SystemSchoolAdmin,
  SystemToastMessage,
  SystemUpdateCheckResult,
} from "@/features/system/components/systemTypes";

const log = createLogger("page/he-thong");

const DEFAULT_SCHOOL_FORM = {
  name: "",
  code: "",
  schoolType: "TT" as "TT" | "TH",
  street: "",
  city: "TPHCM",
  branchNum: "1",
  address: "",
  phone: "",
  domain: "",
  subdomain: "",
};

function getSystemAuthHeaders(withJson = true): Record<string, string> {
  const token = typeof window !== "undefined" ? localStorage.getItem("system_token") : null;
  const headers: Record<string, string> = {};
  if (withJson) headers["Content-Type"] = "application/json";
  if (token) headers["Authorization"] = `Bearer ${token}`;
  return headers;
}

export default function SystemAdminPage() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [authUsername, setAuthUsername] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [isSubmittingAuth, setIsSubmittingAuth] = useState(false);

  const [schools, setSchools] = useState<SystemSchool[]>([]);
  const [admins, setAdmins] = useState<SystemSchoolAdmin[]>([]);

  // Create & Edit School Modals
  const [isSchoolModalOpen, setIsSchoolModalOpen] = useState(false);
  const [createSchoolForm, setCreateSchoolForm] = useState(DEFAULT_SCHOOL_FORM);

  const [isEditSchoolModalOpen, setIsEditSchoolModalOpen] = useState(false);
  const [editingSchoolId, setEditingSchoolId] = useState("");
  const [editSchoolForm, setEditSchoolForm] = useState(DEFAULT_SCHOOL_FORM);
  const [isSavingSchoolEdit, setIsSavingSchoolEdit] = useState(false);

  // Create Admin Modal
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [selectedSchoolId, setSelectedSchoolId] = useState("");
  const [adminFullName, setAdminFullName] = useState("");
  const [adminUsername, setAdminUsername] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [isSubmittingAdmin, setIsSubmittingAdmin] = useState(false);

  // Feedbacks & TpTeam Workflow
  const [systemFeedbacks, setSystemFeedbacks] = useState<SystemFeedback[]>([]);
  const [isLoadingFeedbacks, setIsLoadingFeedbacks] = useState(false);
  const [teamMembers, setTeamMembers] = useState<SystemTeamMember[]>([]);
  const [isTeamModalOpen, setIsTeamModalOpen] = useState(false);
  const [isSavingMember, setIsSavingMember] = useState(false);

  const [assignModalTask, setAssignModalTask] = useState<SystemFeedback | null>(null);
  const [selectedAssigneeId, setSelectedAssigneeId] = useState("");
  const [customAssigneeName, setCustomAssigneeName] = useState("");
  const [isSubmittingAssign, setIsSubmittingAssign] = useState(false);

  const [completeModalTask, setCompleteModalTask] = useState<SystemFeedback | null>(null);
  const [completeReplyNote, setCompleteReplyNote] = useState("");
  const [isSubmittingComplete, setIsSubmittingComplete] = useState(false);

  // IP Whitelist Modal
  const [isIpModalOpen, setIsIpModalOpen] = useState(false);
  const [editingSchoolForIp, setEditingSchoolForIp] = useState<SystemSchool | null>(null);
  const [ipEnabled, setIpEnabled] = useState(false);
  const [allowedIpsText, setAllowedIpsText] = useState("");
  const [isSavingIp, setIsSavingIp] = useState(false);

  // Auto Upgrade from GitHub
  const [isUpgrading, setIsUpgrading] = useState(false);
  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);
  const [upgradeLogs, setUpgradeLogs] = useState<string[]>([]);
  const [isCheckingUpdate, setIsCheckingUpdate] = useState(false);
  const [updateCheckResult, setUpdateCheckResult] = useState<SystemUpdateCheckResult | null>(null);
  const upgradePollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Navigation & System Account Credentials
  const [activeSystemTab, setActiveSystemTab] = useState<SystemNavigationTab>("schools");
  const [changeSystemCurrentPass, setChangeSystemCurrentPass] = useState("");
  const [changeSystemNewUsername, setChangeSystemNewUsername] = useState("");
  const [changeSystemNewPass, setChangeSystemNewPass] = useState("");
  const [changeSystemConfirmPass, setChangeSystemConfirmPass] = useState("");
  const [isChangingSystemCreds, setIsChangingSystemCreds] = useState(false);

  // Global AI Configuration
  const [aiBaseUrl, setAiBaseUrl] = useState("");
  const [aiApiKey, setAiApiKey] = useState("");
  const [aiModel, setAiModel] = useState("gemini-3.8-flash");
  const [aiIsActive, setAiIsActive] = useState(true);
  const [showApiKey, setShowApiKey] = useState(false);
  const [isTestingAi, setIsTestingAi] = useState(false);
  const [isSavingAi, setIsSavingAi] = useState(false);
  const [aiTestResult, setAiTestResult] = useState<{
    success: boolean;
    message: string;
    elapsed_ms?: number;
    reply?: string;
  } | null>(null);

  // Delete & Reset Password Modals
  const [schoolToDelete, setSchoolToDelete] = useState<SystemSchool | null>(null);
  const [isDeletingSchool, setIsDeletingSchool] = useState(false);
  const [adminToDelete, setAdminToDelete] = useState<SystemSchoolAdmin | null>(null);
  const [isDeletingAdmin, setIsDeletingAdmin] = useState(false);
  const [adminToResetPass, setAdminToResetPass] = useState<SystemSchoolAdmin | null>(null);
  const [resetAdminNewPass, setResetAdminNewPass] = useState("");
  const [isResettingAdminPass, setIsResettingAdminPass] = useState(false);

  const [toastMessage, setToastMessage] = useState<SystemToastMessage | null>(null);

  const showToast = useCallback((text: string, type: SystemToastMessage["type"] = "success") => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 3500);
  }, []);

  const copyToClipboard = (text: string, label: string = "mật khẩu") => {
    navigator.clipboard.writeText(text);
    showToast(`Đã sao chép ${label} vào clipboard!`, "success");
  };

  const loadTeamMembers = useCallback(async () => {
    try {
      const res = await fetch("/api/system/team", {
        headers: getSystemAuthHeaders(false),
      });
      const json = await res.json();
      if (json.success) {
        setTeamMembers(json.data || []);
      }
    } catch {
      log.error("Lỗi khi tải thành viên team");
    }
  }, []);

  const loadSystemFeedbacks = useCallback(async () => {
    try {
      setIsLoadingFeedbacks(true);
      const res = await fetch("/api/feedbacks/system", {
        headers: getSystemAuthHeaders(false),
      });
      const json = await res.json();
      if (json.success) {
        setSystemFeedbacks(json.data || []);
      }
    } catch {
      log.error("Lỗi khi tải danh sách góp ý");
    } finally {
      setIsLoadingFeedbacks(false);
    }
  }, []);

  const loadData = useCallback(async () => {
    try {
      const res = await fetch("/api/system", { headers: getSystemAuthHeaders(false) });
      const json = await res.json();
      if (json.success) {
        setSchools(json.data.schools);
        setAdmins(json.data.admins);
        if (json.data.ai_config) {
          setAiBaseUrl(json.data.ai_config.ai_base_url || "");
          setAiApiKey(json.data.ai_config.ai_api_key || "");
          setAiModel(json.data.ai_config.ai_model || "gemini-3.8-flash");
          setAiIsActive(json.data.ai_config.ai_is_active !== false);
        }
        if (json.data.schools.length > 0) {
          setSelectedSchoolId((prev) => prev || json.data.schools[0].id);
        }
      }
      void loadSystemFeedbacks();
      void loadTeamMembers();
    } catch {
      showToast("Lỗi kết nối khi tải dữ liệu hệ thống!", "error");
    }
  }, [loadSystemFeedbacks, loadTeamMembers, showToast]);

  // 1. Kiểm tra xác thực token khi tải trang
  useEffect(() => {
    const checkInitialAuth = async () => {
      try {
        const res = await fetch("/api/system/auth", {
          headers: getSystemAuthHeaders(false),
        });
        const json = await res.json();
        if (json.authenticated) {
          setIsAuthenticated(true);
          if (json.user?.username) {
            setAuthUsername(json.user.username);
            setChangeSystemNewUsername((prev) => prev || json.user.username);
          }
          void loadData();
        } else {
          localStorage.removeItem("system_token");
          setIsAuthenticated(false);
        }
      } catch {
        setIsAuthenticated(false);
      }
    };
    void checkInitialAuth();
  }, [loadData]);

  // Dọn dẹp polling nâng cấp khi rời trang
  useEffect(() => {
    return () => {
      if (upgradePollRef.current) {
        clearInterval(upgradePollRef.current);
        upgradePollRef.current = null;
      }
    };
  }, []);

  // Polling mỗi 20s hoặc khi focus lại tab để phát hiện ngay nếu mật khẩu bị đổi từ nơi khác
  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;

    const pollAuth = async () => {
      const token = localStorage.getItem("system_token");
      if (!token) return;
      try {
        const res = await fetch("/api/system/auth", {
          headers: { Authorization: `Bearer ${token}` },
        });
        const json = await res.json();
        if (cancelled) return;
        if (!json.authenticated || res.status === 401) {
          localStorage.removeItem("system_token");
          document.cookie =
            "system_auth_token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; max-age=0";
          setIsAuthenticated(false);
          showToast(
            "Phiên đăng nhập đã hết hạn hoặc mật khẩu đã bị đổi từ nơi khác. Vui lòng đăng nhập lại!",
            "info"
          );
        }
      } catch (err) {
        log.debug("Bỏ qua lỗi không ảnh hưởng luồng chính (page)", { error: err });
      }
    };

    const interval = setInterval(pollAuth, 20000);
    const handleFocus = () => void pollAuth();
    window.addEventListener("focus", handleFocus);
    return () => {
      cancelled = true;
      clearInterval(interval);
      window.removeEventListener("focus", handleFocus);
    };
  }, [isAuthenticated, showToast]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authUsername || !authPassword) {
      showToast("Vui lòng nhập tài khoản và mật khẩu hệ thống!", "error");
      return;
    }

    try {
      setIsSubmittingAuth(true);
      const res = await fetch("/api/system/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: authUsername.trim(),
          password: authPassword.trim(),
        }),
      });

      const data = await res.json();
      if (data.success) {
        showToast(data.message, "success");
        if (data.token) {
          localStorage.setItem("system_token", data.token);
        }
        setChangeSystemNewUsername((prev) => prev || authUsername.trim());
        setIsAuthenticated(true);
        void loadData();
      } else {
        showToast(data.message || "Đăng nhập thất bại!", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ!", "error");
    } finally {
      setIsSubmittingAuth(false);
    }
  };

  const handleLogout = async () => {
    const authHeaders = getSystemAuthHeaders();
    try {
      await fetch("/api/system/auth", {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({ action: "logout" }),
      });
    } catch (err) {
      log.debug("Bỏ qua lỗi không ảnh hưởng luồng chính (page)", { error: err });
    }
    localStorage.removeItem("system_token");
    document.cookie =
      "system_auth_token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; max-age=0";
    setIsAuthenticated(false);
    setAuthPassword("");
    showToast("Đã đăng xuất khỏi cổng Quản Trị Hệ Thống", "success");
  };

  const handleChangeSystemCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !changeSystemCurrentPass ||
      !changeSystemNewUsername ||
      !changeSystemNewPass ||
      !changeSystemConfirmPass
    ) {
      showToast("Vui lòng điền đầy đủ thông tin!", "error");
      return;
    }
    if (changeSystemNewPass !== changeSystemConfirmPass) {
      showToast("Mật khẩu mới và xác nhận mật khẩu không trùng khớp!", "error");
      return;
    }
    if (changeSystemNewPass.length < 6) {
      showToast("Mật khẩu mới phải có ít nhất 6 ký tự!", "error");
      return;
    }

    try {
      setIsChangingSystemCreds(true);
      const res = await fetch("/api/system/auth", {
        method: "POST",
        headers: getSystemAuthHeaders(),
        body: JSON.stringify({
          action: "change_credentials",
          current_password: changeSystemCurrentPass.trim(),
          new_username: changeSystemNewUsername.trim(),
          new_password: changeSystemNewPass.trim(),
          confirm_password: changeSystemConfirmPass.trim(),
        }),
      });

      const data = await res.json();
      if (data.success) {
        showToast(data.message || "Đã cập nhật thông tin thành công!", "success");
        if (data.token) {
          localStorage.setItem("system_token", data.token);
        }
        setAuthUsername(changeSystemNewUsername.trim());
        setChangeSystemCurrentPass("");
        setChangeSystemNewPass("");
        setChangeSystemConfirmPass("");
        setActiveSystemTab("schools");
      } else {
        showToast(data.message || "Không thể đổi thông tin đăng nhập!", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ!", "error");
    } finally {
      setIsChangingSystemCreds(false);
    }
  };

  const handleSaveAiConfig = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    try {
      setIsSavingAi(true);
      const res = await fetch("/api/system", {
        method: "POST",
        headers: getSystemAuthHeaders(),
        body: JSON.stringify({
          action: "save_ai_config",
          ai_base_url: aiBaseUrl.trim(),
          ai_api_key: aiApiKey.trim(),
          ai_model: aiModel.trim(),
          ai_is_active: aiIsActive,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast("Đã lưu cấu hình AI Trợ Lý thành công!", "success");
      } else {
        showToast(data.message || "Lưu cấu hình AI thất bại", "error");
      }
    } catch {
      showToast("Lỗi kết nối khi lưu cấu hình AI", "error");
    } finally {
      setIsSavingAi(false);
    }
  };

  const handleTestAiConnection = async () => {
    if (!aiBaseUrl.trim() || !aiApiKey.trim()) {
      showToast("Vui lòng nhập cả AI Endpoint Base URL và API Key trước khi thử nghiệm!", "error");
      return;
    }
    try {
      setIsTestingAi(true);
      setAiTestResult(null);
      const res = await fetch("/api/system", {
        method: "POST",
        headers: getSystemAuthHeaders(),
        body: JSON.stringify({
          action: "test_ai_connection",
          ai_base_url: aiBaseUrl.trim(),
          ai_api_key: aiApiKey.trim(),
          ai_model: aiModel.trim(),
        }),
      });
      const data = await res.json();
      setAiTestResult(data);
      if (data.success) {
        showToast(data.message, "success");
      } else {
        showToast(data.message || "Kiểm tra kết nối AI thất bại", "error");
      }
    } catch (err: unknown) {
      showToast("Lỗi kết nối kiểm tra AI", "error");
      setAiTestResult({ success: false, message: getErrorMessage(err) || "Lỗi mạng" });
    } finally {
      setIsTestingAi(false);
    }
  };

  const handleAddTeamMember = async (
    name: string,
    role: SystemTeamMember["role"],
    phone: string
  ): Promise<boolean> => {
    if (!name.trim()) {
      showToast("Vui lòng nhập tên thành viên!", "error");
      return false;
    }
    try {
      setIsSavingMember(true);
      const res = await fetch("/api/system/team", {
        method: "POST",
        headers: getSystemAuthHeaders(),
        body: JSON.stringify({
          action: "create",
          name: name.trim(),
          role,
          phone: phone.trim(),
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(data.message, "success");
        void loadTeamMembers();
        return true;
      }
      showToast(data.message || "Lỗi khi thêm thành viên!", "error");
      return false;
    } catch {
      showToast("Lỗi kết nối máy chủ!", "error");
      return false;
    } finally {
      setIsSavingMember(false);
    }
  };

  const handleDeleteTeamMember = async (id: string) => {
    try {
      const res = await fetch("/api/system/team", {
        method: "POST",
        headers: getSystemAuthHeaders(),
        body: JSON.stringify({ action: "delete", id }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(data.message, "success");
        void loadTeamMembers();
      } else {
        showToast(data.message || "Lỗi khi xóa thành viên!", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ!", "error");
    }
  };

  const handleConfirmAssignTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignModalTask) return;

    let assigneeName = customAssigneeName.trim();
    if (selectedAssigneeId) {
      const found = teamMembers.find((m) => m.id === selectedAssigneeId);
      if (found) assigneeName = found.name;
    }

    if (!assigneeName) {
      showToast("Vui lòng chọn hoặc nhập tên người nhận việc!", "error");
      return;
    }

    try {
      setIsSubmittingAssign(true);
      const res = await fetch("/api/feedbacks/system", {
        method: "PATCH",
        headers: getSystemAuthHeaders(),
        body: JSON.stringify({
          id: assignModalTask.id,
          action: "assign",
          assignee_id: selectedAssigneeId || null,
          assignee_name: assigneeName,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(data.message, "success");
        setAssignModalTask(null);
        setSelectedAssigneeId("");
        setCustomAssigneeName("");
        void loadSystemFeedbacks();
      } else {
        showToast(data.message || "Lỗi khi nhận việc!", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ!", "error");
    } finally {
      setIsSubmittingAssign(false);
    }
  };

  const handleUnassignTask = async (id: string) => {
    try {
      const res = await fetch("/api/feedbacks/system", {
        method: "PATCH",
        headers: getSystemAuthHeaders(),
        body: JSON.stringify({ id, action: "unassign" }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(data.message, "info");
        void loadSystemFeedbacks();
      } else {
        showToast(data.message || "Lỗi khi hủy nhận!", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ!", "error");
    }
  };

  const handleConfirmCompleteTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completeModalTask) return;

    try {
      setIsSubmittingComplete(true);
      const res = await fetch("/api/feedbacks/system", {
        method: "PATCH",
        headers: getSystemAuthHeaders(),
        body: JSON.stringify({
          id: completeModalTask.id,
          action: "complete",
          admin_reply: completeReplyNote.trim(),
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(data.message, "success");
        setCompleteModalTask(null);
        setCompleteReplyNote("");
        void loadSystemFeedbacks();
      } else {
        showToast(data.message || "Lỗi khi hoàn thành!", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ!", "error");
    } finally {
      setIsSubmittingComplete(false);
    }
  };

  const handleReopenTask = async (id: string) => {
    try {
      const res = await fetch("/api/feedbacks/system", {
        method: "PATCH",
        headers: getSystemAuthHeaders(),
        body: JSON.stringify({ id, action: "reopen" }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(data.message, "info");
        void loadSystemFeedbacks();
      } else {
        showToast(data.message || "Lỗi khi mở lại nhiệm vụ!", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ!", "error");
    }
  };

  const handleSaveFeedbackReply = async (
    id: string,
    status: SystemFeedback["status"],
    adminReply: string
  ): Promise<boolean> => {
    try {
      const res = await fetch("/api/feedbacks/system", {
        method: "PATCH",
        headers: getSystemAuthHeaders(),
        body: JSON.stringify({ id, status, admin_reply: adminReply }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(data.message, "success");
        void loadSystemFeedbacks();
        return true;
      }
      showToast(data.message || "Không thể cập nhật góp ý", "error");
      return false;
    } catch {
      showToast("Lỗi mạng", "error");
      return false;
    }
  };

  const handleOpenEditSchool = (school: SystemSchool) => {
    setEditingSchoolId(school.id);
    setEditSchoolForm({
      name: school.name,
      code: school.code,
      schoolType: (school.school_type as "TT" | "TH") || "TT",
      street: school.street || "",
      city: school.city || "TPHCM",
      branchNum: String(school.branch_num || "1"),
      address: school.address || "",
      phone: school.phone || "",
      domain: school.domain || "",
      subdomain: school.subdomain || "",
    });
    setIsEditSchoolModalOpen(true);
  };

  const handleSaveEditSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editSchoolForm.name.trim() || !editSchoolForm.code.trim()) {
      showToast("Vui lòng nhập tên và mã trường!", "error");
      return;
    }

    try {
      setIsSavingSchoolEdit(true);
      const res = await fetch("/api/system", {
        method: "POST",
        headers: getSystemAuthHeaders(),
        body: JSON.stringify({
          action: "edit_school",
          school_id: editingSchoolId,
          name: editSchoolForm.name.trim(),
          code: editSchoolForm.code.trim().toUpperCase(),
          school_type: editSchoolForm.schoolType,
          street: editSchoolForm.street.trim(),
          city: editSchoolForm.city,
          branch_num: editSchoolForm.branchNum,
          address: editSchoolForm.address.trim(),
          phone: editSchoolForm.phone.trim(),
          domain: editSchoolForm.domain.trim(),
          subdomain: editSchoolForm.subdomain.trim(),
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(data.message, "success");
        setIsEditSchoolModalOpen(false);
        void loadData();
      } else {
        showToast(data.message || "Cập nhật thất bại", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ", "error");
    } finally {
      setIsSavingSchoolEdit(false);
    }
  };

  const handleCreateSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createSchoolForm.name.trim() || !createSchoolForm.code.trim()) {
      showToast("Vui lòng điền tên và mã trường!", "error");
      return;
    }

    try {
      const res = await fetch("/api/system", {
        method: "POST",
        headers: getSystemAuthHeaders(),
        body: JSON.stringify({
          action: "create_school",
          name: createSchoolForm.name.trim(),
          code: createSchoolForm.code.trim().toUpperCase(),
          school_type: createSchoolForm.schoolType,
          street: createSchoolForm.street.trim(),
          city: createSchoolForm.city,
          branch_num: createSchoolForm.branchNum,
          address: createSchoolForm.address.trim(),
          phone: createSchoolForm.phone.trim(),
          domain: createSchoolForm.domain.trim(),
          subdomain: createSchoolForm.subdomain.trim(),
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast("Thêm trường mới thành công!", "success");
        setIsSchoolModalOpen(false);
        setCreateSchoolForm(DEFAULT_SCHOOL_FORM);
        void loadData();
      } else {
        showToast(data.message || "Tạo trường thất bại", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ", "error");
    }
  };

  const applyAutoCredentialsForSchool = (schoolId: string) => {
    setSelectedSchoolId(schoolId);
    const school = schools.find((s) => s.id === schoolId) || schools[0];
    if (school) {
      if (school.id !== schoolId) setSelectedSchoolId(school.id);
      const existingCount = admins.filter((a) => a.school_id === school.id).length;
      const nextIndex = existingCount + 1;
      setAdminUsername(generateAdminUsernameFromSchool(school, nextIndex));
      setAdminPassword(generateRandomPassword(10));
      setAdminFullName(`Quản Trị Viên ${nextIndex} - ${school.name}`);
    } else {
      setAdminUsername("TT-ADMIN-QTV1");
      setAdminPassword(generateRandomPassword(10));
      setAdminFullName("Quản Trị Viên");
    }
  };

  const handleOpenCreateAdminModal = (schoolId?: string) => {
    const targetSchoolId = schoolId || selectedSchoolId || (schools[0]?.id ?? "");
    applyAutoCredentialsForSchool(targetSchoolId);
    setIsAdminModalOpen(true);
  };

  const handleGenerateOnlyPassword = () => {
    setAdminPassword(generateRandomPassword(10));
    showToast("Đã sinh mật khẩu 10 ký tự mới!", "success");
  };

  const handleRegenerateUsername = () => {
    const school = schools.find((s) => s.id === selectedSchoolId) || schools[0];
    if (school) {
      const existingCount = admins.filter((a) => a.school_id === school.id).length;
      setAdminUsername(generateAdminUsernameFromSchool(school, existingCount + 1));
      showToast("Đã tái tạo tên đăng nhập chuẩn!", "success");
    }
  };

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !selectedSchoolId ||
      !adminUsername.trim() ||
      !adminPassword.trim() ||
      !adminFullName.trim()
    ) {
      showToast("Vui lòng điền đầy đủ thông tin admin!", "error");
      return;
    }

    try {
      setIsSubmittingAdmin(true);
      const res = await fetch("/api/system", {
        method: "POST",
        headers: getSystemAuthHeaders(),
        body: JSON.stringify({
          action: "create_admin",
          school_id: selectedSchoolId,
          full_name: adminFullName.trim(),
          username: adminUsername.trim(),
          password: adminPassword.trim(),
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast("Tạo tài khoản quản trị viên cho trường thành công!", "success");
        setIsAdminModalOpen(false);
        setAdminFullName("");
        setAdminUsername("");
        setAdminPassword("");
        void loadData();
      } else {
        showToast(data.message || "Tạo tài khoản thất bại", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ", "error");
    } finally {
      setIsSubmittingAdmin(false);
    }
  };

  const handleOpenIpModal = (school: SystemSchool) => {
    setEditingSchoolForIp(school);
    setIpEnabled(Number(school.ip_restriction_enabled || 0) === 1);
    setAllowedIpsText(school.allowed_ips || "");
    setIsIpModalOpen(true);
  };

  const handleSaveIpConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSchoolForIp) return;

    try {
      setIsSavingIp(true);
      const res = await fetch("/api/system", {
        method: "POST",
        headers: getSystemAuthHeaders(),
        body: JSON.stringify({
          action: "update_school_ip",
          school_id: editingSchoolForIp.id,
          ip_restriction_enabled: ipEnabled ? 1 : 0,
          allowed_ips: allowedIpsText.trim(),
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(data.message, "success");
        setIsIpModalOpen(false);
        void loadData();
      } else {
        showToast(data.message || "Cập nhật IP thất bại", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ", "error");
    } finally {
      setIsSavingIp(false);
    }
  };

  const confirmDeleteSchool = async () => {
    if (!schoolToDelete) return;
    try {
      setIsDeletingSchool(true);
      const res = await fetch("/api/system", {
        method: "POST",
        headers: getSystemAuthHeaders(),
        body: JSON.stringify({ action: "delete_school", school_id: schoolToDelete.id }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(data.message, "success");
        setSchoolToDelete(null);
        void loadData();
      } else {
        showToast(data.message || "Xóa thất bại", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ", "error");
    } finally {
      setIsDeletingSchool(false);
    }
  };

  const confirmDeleteAdmin = async () => {
    if (!adminToDelete) return;
    try {
      setIsDeletingAdmin(true);
      const res = await fetch("/api/system", {
        method: "POST",
        headers: getSystemAuthHeaders(),
        body: JSON.stringify({ action: "delete_admin", admin_id: adminToDelete.id }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(data.message, "success");
        setAdminToDelete(null);
        void loadData();
      } else {
        showToast(data.message || "Xóa thất bại", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ", "error");
    } finally {
      setIsDeletingAdmin(false);
    }
  };

  const handleConfirmResetAdminPass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToResetPass) return;
    if (!resetAdminNewPass.trim() || resetAdminNewPass.trim().length < 6) {
      showToast("Mật khẩu mới phải có ít nhất 6 ký tự!", "error");
      return;
    }
    try {
      setIsResettingAdminPass(true);
      const res = await fetch("/api/system", {
        method: "POST",
        headers: getSystemAuthHeaders(),
        body: JSON.stringify({
          action: "update_admin_password",
          admin_id: adminToResetPass.id,
          new_password: resetAdminNewPass.trim(),
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(data.message, "success");
        setAdminToResetPass(null);
        setResetAdminNewPass("");
        void loadData();
      } else {
        showToast(data.message || "Không thể cập nhật mật khẩu!", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ", "error");
    } finally {
      setIsResettingAdminPass(false);
    }
  };

  const handleCheckUpdate = async (autoOpenModal: boolean = false) => {
    try {
      setIsCheckingUpdate(true);
      const res = await fetch("/api/system/upgrade/status?check_git=1", {
        headers: getSystemAuthHeaders(false),
      });
      const json = await res.json();
      if (json.success) {
        setUpdateCheckResult(json);
        if (json.has_update) {
          showToast(
            `Phát hiện ${json.commits_behind || 1} bản cập nhật mới trên GitHub!`,
            "success"
          );
          if (autoOpenModal) setIsUpgradeModalOpen(true);
        } else {
          showToast("Hệ thống hiện tại đã là phiên bản mới nhất!", "success");
        }
      } else {
        showToast("Không thể kiểm tra cập nhật GitHub", "error");
      }
    } catch {
      showToast("Lỗi kết nối khi kiểm tra cập nhật", "error");
    } finally {
      setIsCheckingUpdate(false);
    }
  };

  const handleTriggerUpgrade = async () => {
    try {
      setIsUpgrading(true);
      setUpgradeLogs([
        "Đang gửi yêu cầu nâng cấp tới máy chủ...",
        "Kích hoạt cờ bảo trì hệ thống (.maintenance)...",
      ]);

      const res = await fetch("/api/system/upgrade", {
        method: "POST",
        headers: getSystemAuthHeaders(),
      });
      const data = await res.json();
      if (data.success) {
        showToast("Đã kích hoạt nâng cấp! Đang theo dõi tiến trình thời gian thực...", "success");

        if (upgradePollRef.current) clearInterval(upgradePollRef.current);
        let pollCount = 0;
        upgradePollRef.current = setInterval(async () => {
          pollCount++;
          try {
            const statusRes = await fetch("/api/system/upgrade/status", {
              headers: getSystemAuthHeaders(false),
            });
            const statusJson = await statusRes.json();

            if (statusJson.upgrade_logs && Array.isArray(statusJson.upgrade_logs)) {
              setUpgradeLogs(statusJson.upgrade_logs);
            }

            if (statusJson.maintenance === false && pollCount > 8) {
              if (upgradePollRef.current) {
                clearInterval(upgradePollRef.current);
                upgradePollRef.current = null;
              }
              setIsUpgrading(false);
              showToast("Nâng cấp hệ thống thành công! Máy chủ đã hoạt động trở lại.", "success");
              void handleCheckUpdate(false);
            }
          } catch {
            setUpgradeLogs((prev) => [
              ...prev,
              "Máy chủ đang giải phóng cổng và khởi động lại dịch vụ... Đang kết nối lại...",
            ]);
          }

          if (pollCount > 120) {
            if (upgradePollRef.current) {
              clearInterval(upgradePollRef.current);
              upgradePollRef.current = null;
            }
            setIsUpgrading(false);
          }
        }, 3000);
      } else {
        showToast(data.message || "Kích hoạt nâng cấp thất bại", "error");
        setIsUpgrading(false);
      }
    } catch {
      showToast("Lỗi kết nối khi gửi yêu cầu nâng cấp", "error");
      setIsUpgrading(false);
    }
  };

  if (isAuthenticated === null) {
    return <SystemLoadingScreen />;
  }

  if (!isAuthenticated) {
    return (
      <SystemLoginScreen
        username={authUsername}
        password={authPassword}
        isSubmitting={isSubmittingAuth}
        toastMessage={toastMessage}
        onUsernameChange={setAuthUsername}
        onPasswordChange={setAuthPassword}
        onSubmit={handleLogin}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col font-sans">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-xl bg-white text-slate-900 shadow-2xl border border-slate-200 animate-in fade-in slide-in-from-top-4">
          {toastMessage.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
          ) : (
            <AlertCircle className="w-5 h-5 text-rose-600" />
          )}
          <span className="text-sm font-semibold">{toastMessage.text}</span>
        </div>
      )}

      {/* Header */}
      <header className="border-b border-slate-800 bg-slate-950/70 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-600 flex items-center justify-center text-white shadow-lg shadow-purple-600/30">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-base sm:text-lg font-bold tracking-tight text-white">
                  Quản Trị Hệ Thống Toàn Cục
                </h1>
                <span className="px-2 py-0.5 text-[11px] font-bold uppercase rounded-md bg-purple-500/20 text-purple-300 border border-purple-500/30">
                  Chủ Hệ Thống
                </span>
                <span className="px-2 py-0.5 text-[11px] font-bold uppercase rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 inline-flex items-center gap-1">
                  <Lock className="w-3 h-3" />
                  <span>Localhost Guard</span>
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Khởi tạo trường, đổi tên trung tâm, cấp tài khoản thông minh và xem mật khẩu
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={() => void handleCheckUpdate(true)}
              disabled={isCheckingUpdate || isUpgrading}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-bold rounded-lg border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 transition"
              title="Kiểm tra xem trên GitHub có commit mới hay không"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isCheckingUpdate ? "animate-spin" : ""}`} />
              <span>{isCheckingUpdate ? "Đang check..." : "Kiểm Tra Bản Mới"}</span>
            </button>

            <button
              onClick={() => setIsUpgradeModalOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs sm:text-sm font-bold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition shadow-sm shadow-emerald-600/30"
              title="Tải mã nguồn mới nhất từ GitHub và tự động khởi động lại hệ thống"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isUpgrading ? "animate-spin" : ""}`} />
              <span>Cập Nhật GitHub</span>
            </button>

            <Link
              href="/admin"
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-medium rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 transition"
              title="Truy cập Cổng Quản trị Cơ sở"
            >
              <span>Cổng Admin</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
            <Link
              href="/giao-vien"
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-medium rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 transition"
              title="Truy cập Cổng Giáo viên"
            >
              <span>Cổng Giáo Viên</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
            <Link
              href="/"
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-medium rounded-lg bg-purple-600 hover:bg-purple-500 text-white transition shadow-sm"
              title="Truy cập Cổng Phụ huynh"
            >
              <span>Cổng Phụ Huynh</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>

            <button
              onClick={() => void handleLogout()}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 border border-rose-500/20 transition"
              title="Đăng xuất khỏi Cổng Hệ Thống"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Đăng Xuất</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Quick summary stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-5 rounded-2xl bg-slate-800/60 border border-slate-700/60 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Tổng số trường / trung tâm
              </p>
              <h3 className="text-3xl font-extrabold text-white mt-1">{schools.length}</h3>
            </div>
            <div className="w-12 h-12 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
              <Building2 className="w-6 h-6" />
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-slate-800/60 border border-slate-700/60 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Tài khoản Quản trị cơ sở
              </p>
              <h3 className="text-3xl font-extrabold text-purple-400 mt-1">{admins.length}</h3>
            </div>
            <div className="w-12 h-12 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400">
              <KeyRound className="w-6 h-6" />
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-slate-800/60 border border-slate-700/60 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Học sinh toàn hệ thống
              </p>
              <div className="flex items-baseline gap-2 mt-1">
                <h3 className="text-3xl font-extrabold text-emerald-400">
                  {schools.reduce(
                    (acc, s) => acc + (s.active_student_count ?? s.student_count ?? 0),
                    0
                  )}
                </h3>
                <span className="text-xs text-slate-400 font-bold">
                  đang học (Tổng {schools.reduce((acc, s) => acc + (s.student_count || 0), 0)})
                </span>
              </div>
            </div>
            <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <Users className="w-6 h-6" />
            </div>
          </div>
        </div>

        {/* Segmented Navigation Tab Bar */}
        <div className="flex items-center p-1.5 rounded-2xl bg-slate-800/80 border border-slate-700/80 text-xs font-bold gap-1">
          <button
            type="button"
            onClick={() => setActiveSystemTab("schools")}
            className={`flex-1 py-2.5 px-3 rounded-xl transition flex items-center justify-center gap-2 ${
              activeSystemTab === "schools"
                ? "bg-purple-600 text-white shadow-sm shadow-purple-600/30"
                : "text-slate-400 hover:text-white hover:bg-slate-700/50"
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>Quản Lý Cơ Sở & Tài Khoản Admin ({schools.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSystemTab("feedbacks")}
            className={`flex-1 py-2.5 px-3 rounded-xl transition flex items-center justify-center gap-2 relative ${
              activeSystemTab === "feedbacks"
                ? "bg-purple-600 text-white shadow-sm shadow-purple-600/30"
                : "text-slate-400 hover:text-white hover:bg-slate-700/50"
            }`}
          >
            <Inbox className="w-4 h-4" />
            <span>Hòm Thư Góp Ý Từ Cơ Sở</span>
            {systemFeedbacks.length > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500 text-slate-900">
                {systemFeedbacks.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveSystemTab("maintenance")}
            className={`flex-1 py-2.5 px-3 rounded-xl transition flex items-center justify-center gap-2 ${
              activeSystemTab === "maintenance"
                ? "bg-purple-600 text-white shadow-sm shadow-purple-600/30"
                : "text-slate-400 hover:text-white hover:bg-slate-700/50"
            }`}
          >
            <RefreshCw className="w-4 h-4" />
            <span>Cập Nhật GitHub & Bảo Trì</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSystemTab("ai")}
            className={`flex-1 py-2.5 px-3 rounded-xl transition flex items-center justify-center gap-2 ${
              activeSystemTab === "ai"
                ? "bg-purple-600 text-white shadow-sm shadow-purple-600/30"
                : "text-slate-400 hover:text-white hover:bg-slate-700/50"
            }`}
          >
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span>Cấu Hình AI Trợ Lý</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSystemTab("account")}
            className={`flex-1 py-2.5 px-3 rounded-xl transition flex items-center justify-center gap-2 ${
              activeSystemTab === "account"
                ? "bg-purple-600 text-white shadow-sm shadow-purple-600/30"
                : "text-slate-400 hover:text-white hover:bg-slate-700/50"
            }`}
          >
            <KeyRound className="w-4 h-4 text-emerald-400" />
            <span>Đổi Tài Khoản / Mật Khẩu Hệ Thống</span>
          </button>
        </div>

        {/* TAB 1: SCHOOLS & ADMIN MANAGEMENT */}
        {activeSystemTab === "schools" && (
          <SchoolsManagementTab
            schools={schools}
            admins={admins}
            onOpenCreateSchool={() => setIsSchoolModalOpen(true)}
            onOpenCreateAdmin={handleOpenCreateAdminModal}
            onOpenEditSchool={handleOpenEditSchool}
            onOpenIpModal={handleOpenIpModal}
            onRequestDeleteSchool={setSchoolToDelete}
            onRequestDeleteAdmin={setAdminToDelete}
            onRequestResetAdminPass={(adm) => {
              setAdminToResetPass(adm);
              setResetAdminNewPass(generateRandomPassword(10));
            }}
            onCopyToClipboard={copyToClipboard}
          />
        )}

        {/* TAB 2: FEEDBACKS & TASK WORKFLOW */}
        {activeSystemTab === "feedbacks" && (
          <FeedbackTasksTab
            systemFeedbacks={systemFeedbacks}
            teamMembers={teamMembers}
            isLoadingFeedbacks={isLoadingFeedbacks}
            onRefreshFeedbacks={() => void loadSystemFeedbacks()}
            onOpenTeamModal={() => setIsTeamModalOpen(true)}
            onOpenAssignTaskModal={(fb) => {
              setAssignModalTask(fb);
              setSelectedAssigneeId(teamMembers[0]?.id || "");
              setCustomAssigneeName("");
            }}
            onOpenCompleteTaskModal={(fb) => {
              setCompleteModalTask(fb);
              setCompleteReplyNote(fb.admin_reply || "");
            }}
            onUnassignTask={(id) => void handleUnassignTask(id)}
            onReopenTask={(id) => void handleReopenTask(id)}
            onSaveFeedbackReply={handleSaveFeedbackReply}
          />
        )}

        {/* TAB 3: AUTO UPGRADE & MAINTENANCE */}
        {activeSystemTab === "maintenance" && (
          <SystemMaintenanceTab
            isCheckingUpdate={isCheckingUpdate}
            isUpgrading={isUpgrading}
            updateCheckResult={updateCheckResult}
            onCheckUpdate={handleCheckUpdate}
            onOpenUpgradeModal={setIsUpgradeModalOpen}
          />
        )}

        {/* TAB 4: GLOBAL AI CONFIGURATION */}
        {activeSystemTab === "ai" && (
          <AiConfigTab
            aiBaseUrl={aiBaseUrl}
            aiApiKey={aiApiKey}
            aiModel={aiModel}
            aiIsActive={aiIsActive}
            showApiKey={showApiKey}
            isSavingAi={isSavingAi}
            isTestingAi={isTestingAi}
            aiTestResult={aiTestResult}
            onBaseUrlChange={setAiBaseUrl}
            onApiKeyChange={setAiApiKey}
            onModelChange={setAiModel}
            onActiveChange={setAiIsActive}
            onToggleShowApiKey={setShowApiKey}
            onSave={handleSaveAiConfig}
            onTest={handleTestAiConnection}
          />
        )}

        {/* TAB 5: CHANGE SYSTEM CREDENTIALS */}
        {activeSystemTab === "account" && (
          <SystemAccountTab
            authUsername={authUsername}
            currentPass={changeSystemCurrentPass}
            newUsername={changeSystemNewUsername}
            newPass={changeSystemNewPass}
            confirmPass={changeSystemConfirmPass}
            isChanging={isChangingSystemCreds}
            onCurrentPassChange={setChangeSystemCurrentPass}
            onNewUsernameChange={setChangeSystemNewUsername}
            onNewPassChange={setChangeSystemNewPass}
            onConfirmPassChange={setChangeSystemConfirmPass}
            onSubmit={handleChangeSystemCredentials}
            onCancel={() => {
              setChangeSystemCurrentPass("");
              setChangeSystemNewPass("");
              setChangeSystemConfirmPass("");
              setChangeSystemNewUsername(authUsername || "hethong");
              setActiveSystemTab("schools");
            }}
          />
        )}
      </main>

      <SchoolCrudModals
        isEditOpen={isEditSchoolModalOpen}
        editValues={editSchoolForm}
        isSavingEdit={isSavingSchoolEdit}
        onChangeEdit={(patch) => setEditSchoolForm((prev) => ({ ...prev, ...patch }))}
        onCloseEdit={() => setIsEditSchoolModalOpen(false)}
        onSubmitEdit={handleSaveEditSchool}
        isCreateOpen={isSchoolModalOpen}
        createValues={createSchoolForm}
        onChangeCreate={(patch) => setCreateSchoolForm((prev) => ({ ...prev, ...patch }))}
        onCloseCreate={() => setIsSchoolModalOpen(false)}
        onSubmitCreate={handleCreateSchool}
        isIpOpen={isIpModalOpen}
        editingSchoolForIp={editingSchoolForIp}
        ipEnabled={ipEnabled}
        allowedIpsText={allowedIpsText}
        isSavingIp={isSavingIp}
        onChangeIpEnabled={setIpEnabled}
        onChangeAllowedIpsText={setAllowedIpsText}
        onCloseIp={() => setIsIpModalOpen(false)}
        onSubmitIp={handleSaveIpConfig}
        schoolToDelete={schoolToDelete}
        isDeletingSchool={isDeletingSchool}
        onCancelDelete={() => setSchoolToDelete(null)}
        onConfirmDelete={confirmDeleteSchool}
      />

      <AdminAccountModals
        schools={schools}
        isCreateOpen={isAdminModalOpen}
        selectedSchoolId={selectedSchoolId}
        adminFullName={adminFullName}
        adminUsername={adminUsername}
        adminPassword={adminPassword}
        isSubmittingAdmin={isSubmittingAdmin}
        onSelectSchool={applyAutoCredentialsForSchool}
        onChangeFullName={setAdminFullName}
        onChangeUsername={setAdminUsername}
        onChangePassword={setAdminPassword}
        onRegenerateUsername={handleRegenerateUsername}
        onGenerateOnlyPassword={handleGenerateOnlyPassword}
        onCopyToClipboard={copyToClipboard}
        onCloseCreate={() => setIsAdminModalOpen(false)}
        onSubmitCreate={handleCreateAdmin}
        adminToDelete={adminToDelete}
        isDeletingAdmin={isDeletingAdmin}
        onCancelDelete={() => setAdminToDelete(null)}
        onConfirmDelete={confirmDeleteAdmin}
        adminToResetPass={adminToResetPass}
        resetAdminNewPass={resetAdminNewPass}
        isResettingAdminPass={isResettingAdminPass}
        onChangeResetPass={setResetAdminNewPass}
        onCancelResetPass={() => setAdminToResetPass(null)}
        onSubmitResetPass={handleConfirmResetAdminPass}
      />

      <SystemWorkflowModals
        isUpgradeModalOpen={isUpgradeModalOpen}
        isUpgrading={isUpgrading}
        updateCheckResult={updateCheckResult}
        upgradeLogs={upgradeLogs}
        onCloseUpgradeModal={() => setIsUpgradeModalOpen(false)}
        onTriggerUpgrade={handleTriggerUpgrade}
        isTeamModalOpen={isTeamModalOpen}
        teamMembers={teamMembers}
        isSavingMember={isSavingMember}
        onCloseTeamModal={() => setIsTeamModalOpen(false)}
        onAddTeamMember={handleAddTeamMember}
        onDeleteTeamMember={handleDeleteTeamMember}
        assignModalTask={assignModalTask}
        selectedAssigneeId={selectedAssigneeId}
        customAssigneeName={customAssigneeName}
        isSubmittingAssign={isSubmittingAssign}
        onChangeSelectedAssigneeId={setSelectedAssigneeId}
        onChangeCustomAssigneeName={setCustomAssigneeName}
        onCloseAssignModal={() => setAssignModalTask(null)}
        onConfirmAssignTask={handleConfirmAssignTask}
        completeModalTask={completeModalTask}
        completeReplyNote={completeReplyNote}
        isSubmittingComplete={isSubmittingComplete}
        onChangeCompleteReplyNote={setCompleteReplyNote}
        onCloseCompleteModal={() => setCompleteModalTask(null)}
        onConfirmCompleteTask={handleConfirmCompleteTask}
      />
    </div>
  );
}
