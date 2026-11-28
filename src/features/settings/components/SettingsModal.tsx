"use client";

import React, { useState } from "react";
import {
  TimeSlot,
  LevelSurcharge,
  DiscountOption,
  MonthFormat,
  TuitionPackage,
  Subject,
  ReconciliationMode,
  ZaloReminderMode,
  CapacityMode,
  AppLanguage,
  SchedulePreset,
  DAYS_OF_WEEK,
} from "@/lib/types";
import { formatVND } from "@/lib/tuition";
import { useLanguage } from "@/lib/i18n";
import { useToast } from "@/components/ui/Toast";
import { GeneralScheduleTab } from "./tabs/GeneralScheduleTab";
import { PackagesTab } from "./tabs/PackagesTab";
import { ReconciliationTab } from "./tabs/ReconciliationTab";
import { ZaloBotTab, ZaloRecentChatsModal, RecentZaloChat } from "./tabs/ZaloBotTab";
import { SubjectsTab } from "./tabs/SubjectsTab";
import { SlotsTab } from "./tabs/SlotsTab";
import { LevelsTab } from "./tabs/LevelsTab";
import { DiscountsTab } from "./tabs/DiscountsTab";
import { PasswordTab } from "./tabs/PasswordTab";
import {
  Clock,
  Layers,
  Percent,
  Save,
  KeyRound,
  X,
  Sliders,
  Package,
  CreditCard,
  MessageSquare,
  BookOpen,
} from "lucide-react";

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
  initialBaseTuition: number;
  initialDurationMode?: "by_hours" | "by_sessions";
  initialAppLanguage?: AppLanguage;
  initialMonthFormat?: MonthFormat;
  initialDefaultHours?: number;
  initialDefaultSessions?: number;
  initialDefaultStudyTime?: string;
  initialMaxStudents?: number;
  initialCrowdedThreshold?: number;
  initialCapacityMode?: CapacityMode;
  initialReconciliationMode?: ReconciliationMode;
  initialSepayApiKey?: string;
  initialSepayAccountNumber?: string;
  initialSepayBankName?: string;
  initialSepayPrefix?: string;
  initialDefaultMinutesPerSession?: number;
  initialZaloReminderMode?: ZaloReminderMode;
  initialZaloBotToken?: string;
  initialZaloBotName?: string;
  initialZaloAdminChatId?: string;
  initialZaloNotifyPayment?: number;
  initialZaloNotifyStudentAbsence?: number;
  initialZaloNotifyTeacherLeave?: number;
  initialZaloNotifyParentFeedback?: number;
  initialZaloOaSecretKey?: string;
  initialZaloAccessToken?: string;
  initialZaloTemplateId?: string;
  initialTimeSlots: TimeSlot[];
  initialLevelSurcharges: LevelSurcharge[];
  initialDiscountPresets: DiscountOption[];
  initialTuitionPackages?: TuitionPackage[];
  initialSubjects?: Subject[];
  initialSchedulePresets?: SchedulePreset[];
  schoolId?: string;
}

const WEEKDAYS = DAYS_OF_WEEK;

const DEFAULT_SCHEDULE_PRESETS: SchedulePreset[] = [
  {
    id: "preset-even",
    name: "Thứ chẵn (2-4-6)",
    days: ["Thứ 2", "Thứ 4", "Thứ 6"],
    hours_per_session: 1.5,
    default_start_time: "18:00",
    is_default: true,
  },
  {
    id: "preset-odd",
    name: "Thứ lẻ (3-5-7)",
    days: ["Thứ 3", "Thứ 5", "Thứ 7"],
    hours_per_session: 1.5,
    default_start_time: "18:00",
    is_default: false,
  },
  {
    id: "preset-weekend",
    name: "Cuối tuần (T7-CN)",
    days: ["Thứ 7", "Chủ Nhật"],
    hours_per_session: 2.0,
    default_start_time: "09:00",
    is_default: false,
  },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  onSaved,
  initialBaseTuition,
  initialDurationMode = "by_hours",
  initialAppLanguage = "vi",
  initialMonthFormat = "vietnamese",
  initialDefaultHours = 3,
  initialDefaultSessions = 3,
  initialDefaultStudyTime = "18:00 - 19:00",
  initialMaxStudents = 10,
  initialCrowdedThreshold = 80,
  initialCapacityMode = "by_slot",
  initialReconciliationMode = "manual",
  initialSepayApiKey = "",
  initialSepayAccountNumber = "",
  initialSepayBankName = "",
  initialSepayPrefix = "HP",
  initialDefaultMinutesPerSession = 90,
  initialZaloReminderMode = "manual",
  initialZaloBotToken = "",
  initialZaloBotName = "",
  initialZaloAdminChatId = "",
  initialZaloNotifyPayment = 1,
  initialZaloNotifyStudentAbsence = 1,
  initialZaloNotifyTeacherLeave = 1,
  initialZaloNotifyParentFeedback = 1,
  initialZaloOaSecretKey = "",
  initialZaloAccessToken = "",
  initialZaloTemplateId = "",
  initialTimeSlots,
  initialLevelSurcharges,
  initialDiscountPresets,
  initialTuitionPackages = [],
  initialSubjects = [],
  initialSchedulePresets,
  schoolId,
}) => {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<
    | "general"
    | "packages"
    | "reconciliation"
    | "zalo"
    | "subjects"
    | "slots"
    | "levels"
    | "discounts"
    | "password"
  >("general");

  const { setLanguage: setGlobalLanguage } = useLanguage();

  // Subjects State
  const [subjects, setSubjects] = useState<Subject[]>(initialSubjects);
  const [newSubjectName, setNewSubjectName] = useState("");
  const [newSubjectDesc, setNewSubjectDesc] = useState("");
  const [newSubjectColor, setNewSubjectColor] = useState("indigo");
  const [isAddingSubject, setIsAddingSubject] = useState(false);

  // State
  const [baseTuition] = useState<number>(initialBaseTuition);
  const [durationMode] = useState<"by_hours" | "by_sessions">(initialDurationMode);
  const [appLanguage] = useState<AppLanguage>(initialAppLanguage);
  const [monthFormat] = useState<MonthFormat>(initialMonthFormat);
  const [defaultHours, setDefaultHours] = useState<number>(initialDefaultHours);
  const [defaultSessions, setDefaultSessions] = useState<number>(initialDefaultSessions);
  const [defaultStudyTime] = useState<string>(initialDefaultStudyTime);
  const [maxStudents, setMaxStudents] = useState<number>(initialMaxStudents);
  const [crowdedThreshold, setCrowdedThreshold] = useState<number>(initialCrowdedThreshold);
  const [capacityMode, setCapacityMode] = useState<CapacityMode>(initialCapacityMode);

  // Reconciliation settings
  const [reconciliationMode, setReconciliationMode] =
    useState<ReconciliationMode>(initialReconciliationMode);
  const [sepayApiKey, setSepayApiKey] = useState<string>(initialSepayApiKey);
  const [sepayAccountNumber, setSepayAccountNumber] = useState<string>(initialSepayAccountNumber);
  const [sepayBankName, setSepayBankName] = useState<string>(initialSepayBankName);
  const [sepayPrefix, setSepayPrefix] = useState<string>(initialSepayPrefix);
  const [defaultMinutesPerSession, setDefaultMinutesPerSession] = useState<number>(
    initialDefaultMinutesPerSession
  );
  const [isSimulatingSepay, setIsSimulatingSepay] = useState(false);

  // Zalo Reminder settings
  const [zaloReminderMode, setZaloReminderMode] =
    useState<ZaloReminderMode>(initialZaloReminderMode);
  const [zaloBotToken, setZaloBotToken] = useState<string>(initialZaloBotToken);
  const [zaloBotName, setZaloBotName] = useState<string>(initialZaloBotName);
  const [zaloBotAccountName, setZaloBotAccountName] = useState<string>("");
  const [zaloAdminChatId, setZaloAdminChatId] = useState<string>(initialZaloAdminChatId || "");
  const [zaloNotifyPayment, setZaloNotifyPayment] = useState<boolean>(
    initialZaloNotifyPayment !== 0
  );
  const [zaloNotifyStudentAbsence, setZaloNotifyStudentAbsence] = useState<boolean>(
    initialZaloNotifyStudentAbsence !== 0
  );
  const [zaloNotifyTeacherLeave, setZaloNotifyTeacherLeave] = useState<boolean>(
    initialZaloNotifyTeacherLeave !== 0
  );
  const [zaloNotifyParentFeedback, setZaloNotifyParentFeedback] = useState<boolean>(
    initialZaloNotifyParentFeedback !== 0
  );
  const [isTestingBot, setIsTestingBot] = useState(false);
  const [isSettingWebhook, setIsSettingWebhook] = useState(false);
  const [_webhookStatus, setWebhookStatus] = useState<string | null>(null);
  const [isFetchingUpdates, setIsFetchingUpdates] = useState(false);
  const [isSendingAdminTest, setIsSendingAdminTest] = useState(false);
  const [recentChatsList, setRecentChatsList] = useState<RecentZaloChat[]>([]);
  const [showRecentChatsModal, setShowRecentChatsModal] = useState(false);
  const [zaloOaSecretKey] = useState<string>(initialZaloOaSecretKey);
  const [zaloAccessToken] = useState<string>(initialZaloAccessToken);
  const [zaloTemplateId] = useState<string>(initialZaloTemplateId);

  // Tuition Packages state
  const [packages, setPackages] = useState<TuitionPackage[]>(initialTuitionPackages);
  const [newPkgName, setNewPkgName] = useState("");
  const [newPkgAmount, setNewPkgAmount] = useState<number>(1000000);
  const [newPkgOriginalAmount, setNewPkgOriginalAmount] = useState<number>(1000000);
  const [newPkgCycleUnit, setNewPkgCycleUnit] = useState<"month" | "week">("month");
  const [newPkgCycleValue, setNewPkgCycleValue] = useState<number>(1);
  const [newPkgDiscountType, setNewPkgDiscountType] = useState<"none" | "percent" | "amount">(
    "none"
  );
  const [newPkgDiscountValue, setNewPkgDiscountValue] = useState<number>(0);
  const [newPkgBenefits, setNewPkgBenefits] = useState<string>("");
  const [isEditingPkgId, setIsEditingPkgId] = useState<string | null>(null);

  const [timeSlots, setTimeSlots] = useState<TimeSlot[]>(initialTimeSlots);
  const [levels, setLevels] = useState<LevelSurcharge[]>(initialLevelSurcharges);
  const [discounts, setDiscounts] = useState<DiscountOption[]>(initialDiscountPresets);
  const [isSaving, setIsSaving] = useState(false);

  // Schedule Presets State (Kiểu lịch học cơ sở)
  const [schedulePresets, setSchedulePresets] = useState<SchedulePreset[]>(
    initialSchedulePresets && initialSchedulePresets.length > 0
      ? initialSchedulePresets
      : DEFAULT_SCHEDULE_PRESETS
  );
  const [isEditingPreset, setIsEditingPreset] = useState(false);
  const [editingPresetId, setEditingPresetId] = useState<string | null>(null);
  const [presetFormName, setPresetFormName] = useState("");
  const [presetFormDays, setPresetFormDays] = useState<string[]>(["Thứ 2", "Thứ 4", "Thứ 6"]);
  const [presetFormHours, setPresetFormHours] = useState<number>(1.5);
  const [presetFormStartTime, setPresetFormStartTime] = useState("18:00");

  // Helper lấy headers có kèm Authorization token & schoolId
  const getRequestHeaders = (): Record<string, string> => {
    const token = typeof window !== "undefined" ? localStorage.getItem("admin_token") : null;
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (token) headers["Authorization"] = `Bearer ${token}`;
    if (schoolId) headers["x-school-id"] = schoolId;
    return headers;
  };

  const handleCopyWebhookUrl = (url: string) => {
    navigator.clipboard.writeText(url);
    showToast("Đã copy Webhook URL vào bộ nhớ tạm!", "success");
  };

  const handleOpenAddPreset = () => {
    setEditingPresetId(null);
    setPresetFormName("");
    setPresetFormDays(["Thứ 2", "Thứ 4", "Thứ 6"]);
    setPresetFormHours(1.5);
    setPresetFormStartTime("18:00");
    setIsEditingPreset(true);
  };

  const handleOpenEditPreset = (p: SchedulePreset) => {
    setEditingPresetId(p.id);
    setPresetFormName(p.name);
    setPresetFormDays(p.days && p.days.length > 0 ? p.days : ["Thứ 2"]);
    setPresetFormHours(p.hours_per_session || 1.5);
    setPresetFormStartTime(p.default_start_time || "18:00");
    setIsEditingPreset(true);
  };

  const handleCancelPresetEdit = () => {
    setIsEditingPreset(false);
    setEditingPresetId(null);
  };

  const handleTogglePresetDay = (day: string) => {
    if (presetFormDays.includes(day)) {
      if (presetFormDays.length === 1) {
        showToast("Kiểu lịch phải có ít nhất 1 ngày học trong tuần!", "error");
        return;
      }
      setPresetFormDays(presetFormDays.filter((d) => d !== day));
    } else {
      const next = [...presetFormDays, day].sort(
        (a, b) => WEEKDAYS.indexOf(a) - WEEKDAYS.indexOf(b)
      );
      setPresetFormDays(next);
    }
  };

  const handleSavePresetForm = () => {
    if (!presetFormName.trim()) {
      showToast("Vui lòng nhập tên kiểu lịch học!", "error");
      return;
    }
    if (presetFormDays.length === 0) {
      showToast("Vui lòng chọn ít nhất 1 ngày học trong tuần!", "error");
      return;
    }
    if (presetFormHours <= 0) {
      showToast("Thời lượng mỗi buổi phải lớn hơn 0!", "error");
      return;
    }

    if (editingPresetId) {
      setSchedulePresets((prev) =>
        prev.map((p) =>
          p.id === editingPresetId
            ? {
                ...p,
                name: presetFormName.trim(),
                days: presetFormDays,
                hours_per_session: presetFormHours,
                default_start_time: presetFormStartTime.trim() || "18:00",
              }
            : p
        )
      );
      showToast("Cập nhật kiểu lịch học thành công!", "success");
    } else {
      const newPreset: SchedulePreset = {
        id: `preset-${Date.now()}`,
        name: presetFormName.trim(),
        days: presetFormDays,
        hours_per_session: presetFormHours,
        default_start_time: presetFormStartTime.trim() || "18:00",
        is_default: schedulePresets.length === 0,
      };
      setSchedulePresets((prev) => [...prev, newPreset]);
      showToast("Thêm kiểu lịch học mới thành công!", "success");
    }

    setIsEditingPreset(false);
    setEditingPresetId(null);
  };

  const handleSetDefaultPreset = (id: string) => {
    setSchedulePresets((prev) =>
      prev.map((p) => ({
        ...p,
        is_default: p.id === id,
      }))
    );
    const target = schedulePresets.find((p) => p.id === id);
    if (target) {
      const calcHours = Math.round(target.days.length * target.hours_per_session * 10) / 10;
      setDefaultSessions(target.days.length);
      setDefaultHours(calcHours);
      showToast(
        `Đã chọn "${target.name}" làm kiểu lịch mặc định (${target.days.length} buổi × ${target.hours_per_session}h = ${calcHours}h/tuần)`,
        "success"
      );
    }
  };

  const handleDeletePreset = (id: string) => {
    if (schedulePresets.length <= 1) {
      showToast("Cần giữ lại ít nhất 1 kiểu lịch học!", "error");
      return;
    }
    setSchedulePresets((prev) => {
      const filtered = prev.filter((p) => p.id !== id);
      const hasDefault = filtered.some((p) => p.is_default);
      if (!hasDefault && filtered.length > 0) {
        filtered[0].is_default = true;
      }
      return filtered;
    });
    showToast("Đã xóa kiểu lịch học!", "success");
  };

  // Password change state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword || !newPassword || !confirmPassword) {
      showToast("Vui lòng điền đầy đủ thông tin mật khẩu!", "error");
      return;
    }

    if (newPassword !== confirmPassword) {
      showToast("Mật khẩu mới và xác nhận mật khẩu không trùng khớp!", "error");
      return;
    }

    if (newPassword.length < 6) {
      showToast("Mật khẩu mới phải có ít nhất 6 ký tự!", "error");
      return;
    }

    try {
      setIsChangingPassword(true);
      const res = await fetch("/api/admin/change-password", {
        method: "POST",
        headers: getRequestHeaders(),
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
          confirm_password: confirmPassword,
        }),
      });

      const data = await res.json();
      if (data.success) {
        showToast(data.message, "success");
        if (data.token) {
          localStorage.setItem("admin_token", data.token);
        }
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      } else {
        showToast(data.message || "Đổi mật khẩu thất bại!", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ!", "error");
    } finally {
      setIsChangingPassword(false);
    }
  };

  // Test SePay Webhook simulation
  const handleSimulateSepay = async () => {
    try {
      setIsSimulatingSepay(true);
      const res = await fetch("/api/sepay/webhook", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: sepayApiKey ? `Apikey ${sepayApiKey}` : "",
        },
        body: JSON.stringify({
          id: Math.floor(100000 + Math.random() * 900000),
          gateway: sepayBankName || "Vietcombank",
          transactionDate: new Date().toISOString().slice(0, 19).replace("T", " "),
          accountNumber: sepayAccountNumber || "1017588888",
          code: "TESTSEPAY",
          content: `SEVN HP HS ${new Date().toISOString().slice(5, 7)} test chuyen hoc phi`,
          transferType: "in",
          transferAmount: 1000000,
          referenceCode: `REF${Date.now().toString().slice(-6)}`,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(`Kiểm thử Webhook SePay thành công: ${data.message}`, "success");
      } else {
        showToast(data.message || "Kiểm thử Webhook thất bại", "error");
      }
    } catch {
      showToast("Lỗi khi gửi yêu cầu kiểm thử webhook!", "error");
    } finally {
      setIsSimulatingSepay(false);
    }
  };

  // Test Zalo Bot Connection
  const handleTestBotConnection = async () => {
    if (!zaloBotToken.trim()) {
      showToast("Vui lòng nhập Zalo Bot Token trước khi kiểm tra!", "error");
      return;
    }
    try {
      setIsTestingBot(true);
      const res = await fetch("/api/zalo-bot", {
        method: "POST",
        headers: getRequestHeaders(),
        body: JSON.stringify({
          action: "test_connection",
          bot_token: zaloBotToken.trim(),
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(data.message, "success");
        const bName =
          data.data?.display_name ||
          data.data?.first_name ||
          data.data?.username ||
          data.data?.account_name ||
          "";
        if (bName) setZaloBotName(bName);
        if (data.data?.account_name) setZaloBotAccountName(data.data.account_name);
      } else {
        showToast(data.message || "Không thể kết nối tới Zalo Bot!", "error");
      }
    } catch {
      showToast("Lỗi kết nối tới máy chủ API!", "error");
    } finally {
      setIsTestingBot(false);
    }
  };

  // Helper lấy Webhook URL chính xác cho Zalo Bot Platform
  const getZaloWebhookUrl = (): string => {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "https://your-domain.com";
    if (schoolId && schoolId !== "school-default") {
      return `${origin}/api/zalo-bot/webhook?school_id=${encodeURIComponent(schoolId)}`;
    }
    return `${origin}/api/zalo-bot/webhook`;
  };

  // Kích hoạt Webhook tự động qua API Zalo Bot setWebhook
  const handleAutoSetWebhook = async () => {
    if (!zaloBotToken.trim()) {
      showToast("Vui lòng nhập Zalo Bot Token trước!", "error");
      return;
    }
    const webhookUrl = getZaloWebhookUrl();
    if (webhookUrl.includes("localhost") || webhookUrl.includes("127.0.0.1")) {
      showToast(
        "Webhook Zalo yêu cầu domain công khai HTTPS (không nhận localhost). Bạn có thể dùng Cloudflare Tunnel hoặc VPS!",
        "info"
      );
    }

    try {
      setIsSettingWebhook(true);
      const res = await fetch("/api/zalo-bot", {
        method: "POST",
        headers: getRequestHeaders(),
        body: JSON.stringify({
          action: "set_webhook",
          bot_token: zaloBotToken.trim(),
          webhook_url: webhookUrl,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast("Đã kích hoạt Webhook thành công với Zalo Bot!", "success");
        setWebhookStatus(webhookUrl);
      } else {
        showToast(data.message || "Không thể kích hoạt Webhook!", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ khi kích hoạt Webhook!", "error");
    } finally {
      setIsSettingWebhook(false);
    }
  };

  const handleFetchRecentChats = async () => {
    if (!zaloBotToken.trim()) {
      showToast("Vui lòng nhập Zalo Bot Token trước!", "error");
      return;
    }
    try {
      setIsFetchingUpdates(true);
      const res = await fetch("/api/zalo-bot", {
        method: "POST",
        headers: getRequestHeaders(),
        body: JSON.stringify({
          action: "get_updates",
          bot_token: zaloBotToken.trim(),
        }),
      });
      const data = await res.json();

      // Cập nhật tên bot và account_name nếu API trả về
      if (data.bot_info?.account_name) {
        setZaloBotAccountName(data.bot_info.account_name);
      }
      if (data.bot_info?.display_name && !zaloBotName) {
        setZaloBotName(data.bot_info.display_name);
      }

      if (data.success && Array.isArray(data.recent_chats)) {
        setRecentChatsList(data.recent_chats);
        if (data.recent_chats.length === 0) {
          showToast(
            data.message ||
              "Chưa thấy tin nhắn nào gửi tới Bot. Hãy mở app Zalo tìm Bot của cơ sở và gửi 1 tin nhắn (VD: 'Hi') rồi bấm lại nút này nhé!",
            "info"
          );
        } else {
          setShowRecentChatsModal(true);
        }
      } else {
        showToast(data.message || "Không thể lấy tin nhắn từ Bot", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ Zalo Bot!", "error");
    } finally {
      setIsFetchingUpdates(false);
    }
  };

  const handleTestAdminMessage = async () => {
    if (!zaloAdminChatId.trim()) {
      showToast("Vui lòng nhập Zalo Chat ID của Admin trước khi thử!", "error");
      return;
    }
    if (!zaloBotToken.trim()) {
      showToast("Vui lòng nhập Zalo Bot Token trước!", "error");
      return;
    }
    try {
      setIsSendingAdminTest(true);
      const res = await fetch("/api/zalo-bot", {
        method: "POST",
        headers: getRequestHeaders(),
        body: JSON.stringify({
          action: "test_admin_message",
          bot_token: zaloBotToken.trim(),
          admin_chat_id: zaloAdminChatId.trim(),
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(data.message, "success");
      } else {
        showToast(data.message || "Gửi thử thất bại!", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ Zalo Bot!", "error");
    } finally {
      setIsSendingAdminTest(false);
    }
  };

  // Tuition Packages helpers
  const handleCreateOrUpdatePackage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPkgName.trim()) {
      showToast("Vui lòng nhập tên gói học phí!", "error");
      return;
    }

    try {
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
          is_active: 1,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(data.message, "success");
        // Reload packages list
        const query = schoolId ? `?school_id=${schoolId}` : "";
        const pkgRes = await fetch(`/api/packages${query}`, {
          headers: getRequestHeaders(),
        });
        const pkgData = await pkgRes.json();
        if (pkgData.success) {
          setPackages(pkgData.data);
        }
        setNewPkgName("");
        setNewPkgAmount(1000000);
        setNewPkgOriginalAmount(1000000);
        setNewPkgCycleUnit("month");
        setNewPkgCycleValue(1);
        setNewPkgDiscountType("none");
        setNewPkgDiscountValue(0);
        setNewPkgBenefits("");
        setIsEditingPkgId(null);
        onSaved();
      } else {
        showToast(data.message || "Lỗi khi lưu gói học phí!", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ!", "error");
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
        showToast(data.message, "success");
        onSaved();
      } else {
        showToast(data.message || "Xóa gói học phí thất bại!", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ!", "error");
    }
  };

  // Time slot form helpers
  const handleAddTimeSlot = () => {
    const slotCount = timeSlots.length + 1;
    const defaultFrom = "Thứ 2";
    const defaultTo = "Thứ 7";
    const defaultStart = "17:00";
    const defaultEnd = "20:00";
    const newSlot: TimeSlot = {
      id: `slot-${Date.now()}`,
      name: `Ca ${slotCount} (${defaultStart} - ${defaultEnd})`,
      from_day: defaultFrom,
      to_day: defaultTo,
      days: `${defaultFrom} – ${defaultTo}`,
      start_time: defaultStart,
      end_time: defaultEnd,
      max_students: maxStudents || 10,
      is_active: 1,
    };
    setTimeSlots([...timeSlots, newSlot]);
  };

  const handleUpdateTimeSlot = (index: number, field: keyof TimeSlot, value: string | number) => {
    const updated = [...timeSlots];
    const current = { ...updated[index], [field]: value };

    // Auto compute days display string from from_day & to_day
    if (field === "from_day" || field === "to_day") {
      const from = field === "from_day" ? value : current.from_day || "Thứ 2";
      const to = field === "to_day" ? value : current.to_day || "Thứ 7";
      current.days = String(from) === String(to) ? String(from) : `${from} – ${to}`;
    }

    // Auto smart name if name is empty or starts with "Ca " or "Khung giờ"
    if (
      field === "start_time" ||
      field === "end_time" ||
      field === "from_day" ||
      field === "to_day"
    ) {
      const prevName = current.name || "";
      if (!prevName || prevName.startsWith("Ca ") || prevName.includes("Khung giờ")) {
        const start = field === "start_time" ? value : current.start_time;
        const end = field === "end_time" ? value : current.end_time;
        if (start && end) {
          current.name = `Ca ${index + 1} (${start} - ${end})`;
        }
      }
    }

    updated[index] = current;
    setTimeSlots(updated);
  };

  const handleRemoveTimeSlot = (index: number) => {
    setTimeSlots(timeSlots.filter((_, i) => i !== index));
  };

  // Level surcharge helpers
  const handleAddLevel = () => {
    const newLvl: LevelSurcharge = {
      id: `lvl-${Date.now()}`,
      level_name: "Level mới",
      surcharge_amount: 100000,
      sort_order: levels.length + 1,
    };
    setLevels([...levels, newLvl]);
  };

  const handleUpdateLevel = (
    index: number,
    field: keyof LevelSurcharge,
    value: string | number
  ) => {
    const updated = [...levels];
    updated[index] = { ...updated[index], [field]: value };
    setLevels(updated);
  };

  const handleMoveLevel = (index: number, direction: "up" | "down") => {
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= levels.length) return;
    const reordered = [...levels];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);
    const updated = reordered.map((l, i) => ({ ...l, sort_order: i + 1 }));
    setLevels(updated);
  };

  const handleDragStartLevel = (e: React.DragEvent, index: number) => {
    e.dataTransfer.setData("text/plain", String(index));
  };

  const handleDropLevel = (e: React.DragEvent, dropIndex: number) => {
    e.preventDefault();
    const dragIndexStr = e.dataTransfer.getData("text/plain");
    if (!dragIndexStr) return;
    const dragIndex = parseInt(dragIndexStr, 10);
    if (isNaN(dragIndex) || dragIndex === dropIndex) return;
    const reordered = [...levels];
    const [moved] = reordered.splice(dragIndex, 1);
    reordered.splice(dropIndex, 0, moved);
    const updated = reordered.map((l, i) => ({ ...l, sort_order: i + 1 }));
    setLevels(updated);
  };

  const handleRemoveLevel = (index: number) => {
    const updated = levels
      .filter((_, i) => i !== index)
      .map((l, i) => ({ ...l, sort_order: i + 1 }));
    setLevels(updated);
  };

  // Discount presets helpers
  const handleAddDiscount = () => {
    const nextVal = 10;
    const newDisc: DiscountOption = {
      id: `disc-${Date.now()}`,
      percentage: nextVal,
      label: `Giảm ${nextVal}%`,
    };
    setDiscounts([...discounts, newDisc]);
  };

  const handleUpdateDiscount = (
    index: number,
    field: "percentage" | "label",
    val: string | number
  ) => {
    const updated = [...discounts];
    if (field === "percentage") {
      const numVal = Number(val) || 0;
      const prevLabel = updated[index].label;
      const isAutoLabel = !prevLabel || prevLabel.startsWith("Giảm ");
      updated[index] = {
        ...updated[index],
        percentage: numVal,
        label: isAutoLabel ? `Giảm ${numVal}%` : prevLabel,
      };
    } else {
      updated[index] = {
        ...updated[index],
        label: String(val),
      };
    }
    setDiscounts(updated);
  };

  const handleRemoveDiscount = (index: number) => {
    setDiscounts(discounts.filter((_, i) => i !== index));
  };

  const handleAddSubject = async (e: React.FormEvent) => {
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
          name: newSubjectName.trim(),
          description: newSubjectDesc.trim(),
          color: newSubjectColor,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(data.message, "success");
        setSubjects([
          ...subjects,
          {
            id: data.subject_id,
            name: newSubjectName.trim(),
            description: newSubjectDesc.trim(),
            color: newSubjectColor,
            is_active: 1,
          },
        ]);
        setNewSubjectName("");
        setNewSubjectDesc("");
      } else {
        showToast(data.message || "Thêm thất bại", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ", "error");
    } finally {
      setIsAddingSubject(false);
    }
  };

  const handleDeleteSubject = async (id: string) => {
    try {
      const res = await fetch("/api/subjects", {
        method: "POST",
        headers: getRequestHeaders(),
        body: JSON.stringify({ action: "delete", id }),
      });
      const data = await res.json();
      if (data.success) {
        showToast("Đã xóa môn học!", "success");
        setSubjects(subjects.filter((s) => s.id !== id));
      } else {
        showToast(data.message || "Xóa thất bại", "error");
      }
    } catch {
      showToast("Lỗi kết nối máy chủ", "error");
    }
  };

  const handleSave = async () => {
    try {
      setIsSaving(true);
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: getRequestHeaders(),
        body: JSON.stringify({
          school_id: schoolId || undefined,
          base_tuition: Number(baseTuition) || 0,
          duration_mode: durationMode,
          app_language: appLanguage,
          month_format: monthFormat,
          default_hours_per_week: Number(defaultHours) || 3,
          default_sessions_per_week: Number(defaultSessions) || 3,
          default_study_time: defaultStudyTime.trim() || "18:00 - 19:00",
          max_students_per_slot: Number(maxStudents) || 10,
          crowded_threshold_percent: Number(crowdedThreshold) || 80,
          capacity_mode: capacityMode,
          reconciliation_mode: reconciliationMode,
          default_minutes_per_session: Number(defaultMinutesPerSession) || 90,
          sepay_api_key: sepayApiKey.trim(),
          sepay_account_number: sepayAccountNumber.trim(),
          sepay_bank_name: sepayBankName.trim(),
          sepay_prefix: sepayPrefix.trim().toUpperCase() || "HP",
          zalo_reminder_mode: zaloReminderMode,
          zalo_bot_token: zaloBotToken.trim(),
          zalo_bot_name: zaloBotName.trim(),
          zalo_admin_chat_id: zaloAdminChatId.trim(),
          zalo_notify_payment: zaloNotifyPayment ? 1 : 0,
          zalo_notify_student_absence: zaloNotifyStudentAbsence ? 1 : 0,
          zalo_notify_teacher_leave: zaloNotifyTeacherLeave ? 1 : 0,
          zalo_notify_parent_feedback: zaloNotifyParentFeedback ? 1 : 0,
          zalo_oa_secret_key: zaloOaSecretKey,
          zalo_access_token: zaloAccessToken,
          zalo_template_id: zaloTemplateId,
          time_slots: timeSlots,
          level_surcharges: levels,
          discount_presets: discounts,
          schedule_presets: schedulePresets,
        }),
      });

      const data = await res.json();
      if (data.success) {
        showToast("Lưu cấu hình hệ thống thành công!", "success");
        setGlobalLanguage(appLanguage);
        onSaved();
        onClose();
      } else {
        showToast(data.message || "Có lỗi xảy ra khi lưu!", "error");
      }
    } catch {
      showToast("Không thể kết nối đến máy chủ", "error");
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl w-full max-w-5xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Modal Header */}
        <div className="px-6 py-4.5 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-950/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 flex items-center justify-center shadow-xs">
              <Sliders className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-slate-900 dark:text-white tracking-tight">
                Cài Đặt Hệ Thống Cơ Sở
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Cấu hình học phí cơ bản, hình thức học, khung giờ, level và kiểm soát sĩ số
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modern 2-Column Layout Container */}
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
          {/* Left Sidebar Navigation Tabs */}
          <div className="w-full md:w-60 border-b md:border-b-0 md:border-r border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-3 flex md:flex-col gap-1 overflow-x-auto md:overflow-y-auto shrink-0 scrollbar-none">
            <button
              onClick={() => setActiveTab("general")}
              className={`flex items-center justify-between px-3.5 py-2.5 text-xs font-bold rounded-xl transition shrink-0 md:w-full ${
                activeTab === "general"
                  ? "bg-indigo-600 text-white shadow-sm shadow-indigo-600/25"
                  : "text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Clock className="w-4 h-4 shrink-0" />
                <span>Thời lượng & Sĩ số</span>
              </div>
            </button>

            <button
              onClick={() => setActiveTab("packages")}
              className={`flex items-center justify-between px-3.5 py-2.5 text-xs font-bold rounded-xl transition shrink-0 md:w-full ${
                activeTab === "packages"
                  ? "bg-indigo-600 text-white shadow-sm shadow-indigo-600/25"
                  : "text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Package className="w-4 h-4 shrink-0" />
                <span>Gói Học Phí</span>
              </div>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-md font-bold hidden md:inline ${activeTab === "packages" ? "bg-white/20 text-white" : "bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400"}`}
              >
                {packages.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab("reconciliation")}
              className={`flex items-center justify-between px-3.5 py-2.5 text-xs font-bold rounded-xl transition shrink-0 md:w-full ${
                activeTab === "reconciliation"
                  ? "bg-indigo-600 text-white shadow-sm shadow-indigo-600/25"
                  : "text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <CreditCard className="w-4 h-4 shrink-0" />
                <span>Đối Soát SePay</span>
              </div>
            </button>

            <button
              onClick={() => setActiveTab("zalo")}
              className={`flex items-center justify-between px-3.5 py-2.5 text-xs font-bold rounded-xl transition shrink-0 md:w-full ${
                activeTab === "zalo"
                  ? "bg-indigo-600 text-white shadow-sm shadow-indigo-600/25"
                  : "text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <MessageSquare className="w-4 h-4 shrink-0" />
                <span>Nhắc Zalo Bot</span>
              </div>
            </button>

            <button
              onClick={() => setActiveTab("subjects")}
              className={`flex items-center justify-between px-3.5 py-2.5 text-xs font-bold rounded-xl transition shrink-0 md:w-full ${
                activeTab === "subjects"
                  ? "bg-indigo-600 text-white shadow-sm shadow-indigo-600/25"
                  : "text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <BookOpen className="w-4 h-4 shrink-0" />
                <span>Môn học ({subjects.length})</span>
              </div>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-md font-bold hidden md:inline ${activeTab === "subjects" ? "bg-white/20 text-white" : "bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400"}`}
              >
                {subjects.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab("slots")}
              className={`flex items-center justify-between px-3.5 py-2.5 text-xs font-bold rounded-xl transition shrink-0 md:w-full ${
                activeTab === "slots"
                  ? "bg-indigo-600 text-white shadow-sm shadow-indigo-600/25"
                  : "text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Clock className="w-4 h-4 shrink-0" />
                <span>Khung giờ ca</span>
              </div>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-md font-bold hidden md:inline ${activeTab === "slots" ? "bg-white/20 text-white" : "bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400"}`}
              >
                {timeSlots.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab("levels")}
              className={`flex items-center justify-between px-3.5 py-2.5 text-xs font-bold rounded-xl transition shrink-0 md:w-full ${
                activeTab === "levels"
                  ? "bg-indigo-600 text-white shadow-sm shadow-indigo-600/25"
                  : "text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Layers className="w-4 h-4 shrink-0" />
                <span>Phụ thu Level</span>
              </div>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-md font-bold hidden md:inline ${activeTab === "levels" ? "bg-white/20 text-white" : "bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400"}`}
              >
                {levels.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab("discounts")}
              className={`flex items-center justify-between px-3.5 py-2.5 text-xs font-bold rounded-xl transition shrink-0 md:w-full ${
                activeTab === "discounts"
                  ? "bg-indigo-600 text-white shadow-sm shadow-indigo-600/25"
                  : "text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Percent className="w-4 h-4 shrink-0" />
                <span>Mức chiết khấu</span>
              </div>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-md font-bold hidden md:inline ${activeTab === "discounts" ? "bg-white/20 text-white" : "bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400"}`}
              >
                {discounts.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab("password")}
              className={`flex items-center justify-between px-3.5 py-2.5 text-xs font-bold rounded-xl transition shrink-0 md:w-full ${
                activeTab === "password"
                  ? "bg-indigo-600 text-white shadow-sm shadow-indigo-600/25"
                  : "text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <KeyRound className="w-4 h-4 shrink-0" />
                <span>Đổi Mật Khẩu</span>
              </div>
            </button>
          </div>

          {/* Right Panel: Scrollable Tab Content */}
          <div className="p-6 overflow-y-auto flex-1 space-y-6">
            {activeTab === "general" && (
              <GeneralScheduleTab
                weekdays={WEEKDAYS}
                schedulePresets={schedulePresets}
                isEditingPreset={isEditingPreset}
                editingPresetId={editingPresetId}
                presetFormName={presetFormName}
                presetFormDays={presetFormDays}
                presetFormHours={presetFormHours}
                presetFormStartTime={presetFormStartTime}
                onOpenAddPreset={handleOpenAddPreset}
                onOpenEditPreset={handleOpenEditPreset}
                onCancelPresetEdit={handleCancelPresetEdit}
                onPresetFormNameChange={setPresetFormName}
                onPresetFormStartTimeChange={setPresetFormStartTime}
                onPresetFormHoursChange={setPresetFormHours}
                onTogglePresetDay={handleTogglePresetDay}
                onSavePresetForm={handleSavePresetForm}
                onSetDefaultPreset={handleSetDefaultPreset}
                onDeletePreset={handleDeletePreset}
                capacityMode={capacityMode}
                onCapacityModeChange={setCapacityMode}
                maxStudents={maxStudents}
                onMaxStudentsChange={setMaxStudents}
                crowdedThreshold={crowdedThreshold}
                onCrowdedThresholdChange={setCrowdedThreshold}
                defaultMinutesPerSession={defaultMinutesPerSession}
                onDefaultMinutesPerSessionChange={setDefaultMinutesPerSession}
              />
            )}

            {activeTab === "packages" && (
              <PackagesTab
                packages={packages}
                baseTuition={baseTuition}
                newPkgName={newPkgName}
                newPkgAmount={newPkgAmount}
                newPkgOriginalAmount={newPkgOriginalAmount}
                newPkgCycleUnit={newPkgCycleUnit}
                newPkgCycleValue={newPkgCycleValue}
                newPkgDiscountType={newPkgDiscountType}
                newPkgDiscountValue={newPkgDiscountValue}
                newPkgBenefits={newPkgBenefits}
                isEditingPkgId={isEditingPkgId}
                onNewPkgNameChange={setNewPkgName}
                onNewPkgAmountChange={setNewPkgAmount}
                onNewPkgOriginalAmountChange={setNewPkgOriginalAmount}
                onNewPkgCycleUnitChange={setNewPkgCycleUnit}
                onNewPkgCycleValueChange={setNewPkgCycleValue}
                onNewPkgDiscountTypeChange={setNewPkgDiscountType}
                onNewPkgDiscountValueChange={setNewPkgDiscountValue}
                onNewPkgBenefitsChange={setNewPkgBenefits}
                onCancelEditPackage={() => {
                  setIsEditingPkgId(null);
                  setNewPkgName("");
                  setNewPkgAmount(1000000);
                  setNewPkgCycleUnit("month");
                  setNewPkgCycleValue(1);
                }}
                onStartEditPackage={(pkg) => {
                  setIsEditingPkgId(pkg.id);
                  setNewPkgName(pkg.name);
                  setNewPkgAmount(pkg.amount);
                  setNewPkgOriginalAmount(pkg.original_amount || pkg.amount);
                  setNewPkgCycleUnit(pkg.cycle_unit);
                  setNewPkgCycleValue(pkg.cycle_value);
                  setNewPkgDiscountType(pkg.discount_type || "none");
                  setNewPkgDiscountValue(pkg.discount_value || 0);
                  setNewPkgBenefits(pkg.benefits || "");
                }}
                onSubmit={handleCreateOrUpdatePackage}
                onToggleActive={handleTogglePackageActive}
                onDelete={handleDeletePackage}
                formatMoney={formatVND}
              />
            )}

            {activeTab === "reconciliation" && (
              <ReconciliationTab
                reconciliationMode={reconciliationMode}
                onReconciliationModeChange={setReconciliationMode}
                sepayApiKey={sepayApiKey}
                onSepayApiKeyChange={setSepayApiKey}
                sepayPrefix={sepayPrefix}
                onSepayPrefixChange={setSepayPrefix}
                sepayAccountNumber={sepayAccountNumber}
                onSepayAccountNumberChange={setSepayAccountNumber}
                sepayBankName={sepayBankName}
                onSepayBankNameChange={setSepayBankName}
                isSimulatingSepay={isSimulatingSepay}
                onSimulateSepay={handleSimulateSepay}
                onCopyWebhookUrl={handleCopyWebhookUrl}
              />
            )}

            {activeTab === "zalo" && (
              <ZaloBotTab
                zaloReminderMode={zaloReminderMode}
                onZaloReminderModeChange={setZaloReminderMode}
                zaloBotToken={zaloBotToken}
                onZaloBotTokenChange={setZaloBotToken}
                zaloBotName={zaloBotName}
                zaloBotAccountName={zaloBotAccountName}
                zaloAdminChatId={zaloAdminChatId}
                onZaloAdminChatIdChange={setZaloAdminChatId}
                zaloNotifyPayment={zaloNotifyPayment}
                onZaloNotifyPaymentChange={setZaloNotifyPayment}
                zaloNotifyStudentAbsence={zaloNotifyStudentAbsence}
                onZaloNotifyStudentAbsenceChange={setZaloNotifyStudentAbsence}
                zaloNotifyTeacherLeave={zaloNotifyTeacherLeave}
                onZaloNotifyTeacherLeaveChange={setZaloNotifyTeacherLeave}
                zaloNotifyParentFeedback={zaloNotifyParentFeedback}
                onZaloNotifyParentFeedbackChange={setZaloNotifyParentFeedback}
                isTestingBot={isTestingBot}
                isSettingWebhook={isSettingWebhook}
                isFetchingUpdates={isFetchingUpdates}
                isSendingAdminTest={isSendingAdminTest}
                webhookUrl={getZaloWebhookUrl()}
                onTestBotConnection={handleTestBotConnection}
                onAutoSetWebhook={handleAutoSetWebhook}
                onFetchRecentChats={handleFetchRecentChats}
                onTestAdminMessage={handleTestAdminMessage}
                onCopyWebhookUrl={handleCopyWebhookUrl}
              />
            )}

            {activeTab === "subjects" && (
              <SubjectsTab
                subjects={subjects}
                newSubjectName={newSubjectName}
                newSubjectColor={newSubjectColor}
                isAddingSubject={isAddingSubject}
                onNewSubjectNameChange={setNewSubjectName}
                onNewSubjectColorChange={setNewSubjectColor}
                onSubmit={handleAddSubject}
                onDelete={handleDeleteSubject}
              />
            )}

            {activeTab === "slots" && (
              <SlotsTab
                timeSlots={timeSlots}
                weekdays={WEEKDAYS}
                maxStudents={maxStudents}
                onAdd={handleAddTimeSlot}
                onUpdate={handleUpdateTimeSlot}
                onRemove={handleRemoveTimeSlot}
              />
            )}

            {activeTab === "levels" && (
              <LevelsTab
                levels={levels}
                onAdd={handleAddLevel}
                onUpdate={handleUpdateLevel}
                onRemove={handleRemoveLevel}
                onMove={handleMoveLevel}
                onDragStart={handleDragStartLevel}
                onDrop={handleDropLevel}
                formatMoney={formatVND}
              />
            )}

            {activeTab === "discounts" && (
              <DiscountsTab
                discounts={discounts}
                onAdd={handleAddDiscount}
                onUpdate={handleUpdateDiscount}
                onRemove={handleRemoveDiscount}
              />
            )}

            {activeTab === "password" && (
              <PasswordTab
                currentPassword={currentPassword}
                newPassword={newPassword}
                confirmPassword={confirmPassword}
                isChangingPassword={isChangingPassword}
                onCurrentPasswordChange={setCurrentPassword}
                onNewPasswordChange={setNewPassword}
                onConfirmPasswordChange={setConfirmPassword}
                onSubmit={handleChangePassword}
              />
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-end gap-3 bg-slate-50/70 dark:bg-slate-950/40">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold rounded-xl text-slate-600 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            Đóng
          </button>
          {activeTab !== "password" && (
            <button
              onClick={handleSave}
              disabled={isSaving}
              className="flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-md shadow-indigo-600/25 transition disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {isSaving ? "Đang lưu..." : "Lưu tất cả thay đổi"}
            </button>
          )}
        </div>
      </div>

      {/* POPUP CHỌN CHAT ID TỪ TIN NHẮN GẦN ĐÂY VỚI BOT */}
      <ZaloRecentChatsModal
        isOpen={showRecentChatsModal}
        recentChatsList={recentChatsList}
        onClose={() => setShowRecentChatsModal(false)}
        onSelectChat={(chatId, fromName) => {
          setZaloAdminChatId(chatId);
          setShowRecentChatsModal(false);
          showToast(`Đã chọn Chat ID của ${fromName}!`, "success");
        }}
      />
    </div>
  );
};
