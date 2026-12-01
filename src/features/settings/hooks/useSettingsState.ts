"use client";

import { useState, useCallback, useMemo } from "react";
import {
  TimeSlot,
  LevelSurcharge,
  DiscountOption,
  MonthFormat,
  ReconciliationMode,
  ZaloReminderMode,
  CapacityMode,
  SchedulePreset,
} from "@/lib/types";
import { useToast } from "@/components/ui/Toast";
import {
  DEFAULT_SCHEDULE_PRESETS,
  SavedSettingsConfig,
  SettingsModalProps,
  SettingsTabId,
  serializeSettingsConfig,
} from "../types";
import { useZaloBotSettings } from "./useZaloBotSettings";
import { useCatalogResources } from "./useCatalogResources";
import { useScheduleAndPricingLists } from "./useScheduleAndPricingLists";
import { buildSepayTransferContent, getVietnamNowParts } from "@/lib/sepayWebhookParser";

/** Hook điều phối state tập trung, dirty-tracking và lưu cấu hình cơ sở. */
export function useSettingsState(props: SettingsModalProps) {
  const {
    isOpen,
    onClose,
    inlineMode = false,
    onSaved,
    initialBaseTuition,
    initialDurationMode = "by_hours",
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
  } = props;

  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<SettingsTabId>("training");
  const [isSaving, setIsSaving] = useState(false);

  // Passthrough legacy fields preserved safely across saves
  const [durationMode] = useState<"by_hours" | "by_sessions">(initialDurationMode);
  const [monthFormat] = useState<MonthFormat>(initialMonthFormat);
  const [defaultStudyTime] = useState<string>(initialDefaultStudyTime);
  const [maxStudents] = useState<number>(initialMaxStudents);
  const [capacityMode] = useState<CapacityMode>(initialCapacityMode);
  const [zaloOaSecretKey] = useState<string>(initialZaloOaSecretKey);
  const [zaloAccessToken] = useState<string>(initialZaloAccessToken);
  const [zaloTemplateId] = useState<string>(initialZaloTemplateId);

  const initialConfig: SavedSettingsConfig = {
    baseTuition: initialBaseTuition,
    defaultHours: initialDefaultHours,
    defaultSessions: initialDefaultSessions,
    crowdedThreshold: initialCrowdedThreshold,
    defaultMinutesPerSession: initialDefaultMinutesPerSession,
    reconciliationMode: initialReconciliationMode,
    sepayApiKey: initialSepayApiKey,
    sepayAccountNumber: initialSepayAccountNumber,
    sepayBankName: initialSepayBankName,
    sepayPrefix: initialSepayPrefix,
    zaloBotToken: initialZaloBotToken,
    zaloBotName: initialZaloBotName,
    zaloAdminChatId: initialZaloAdminChatId || "",
    zaloNotifyPayment: initialZaloNotifyPayment !== 0,
    zaloNotifyStudentAbsence: initialZaloNotifyStudentAbsence !== 0,
    zaloNotifyTeacherLeave: initialZaloNotifyTeacherLeave !== 0,
    zaloNotifyParentFeedback: initialZaloNotifyParentFeedback !== 0,
    timeSlots: initialTimeSlots,
    levels: initialLevelSurcharges,
    discounts: initialDiscountPresets,
    schedulePresets:
      initialSchedulePresets && initialSchedulePresets.length > 0
        ? initialSchedulePresets
        : DEFAULT_SCHEDULE_PRESETS,
  };

  const [lastSavedConfig, setLastSavedConfig] = useState<SavedSettingsConfig>(initialConfig);
  const [baseTuition, setBaseTuition] = useState<number>(initialConfig.baseTuition);
  const [defaultHours, setDefaultHours] = useState<number>(initialConfig.defaultHours);
  const [defaultSessions, setDefaultSessions] = useState<number>(initialConfig.defaultSessions);
  const [crowdedThreshold, setCrowdedThreshold] = useState<number>(initialConfig.crowdedThreshold);
  const [defaultMinutesPerSession, setDefaultMinutesPerSession] = useState<number>(
    initialConfig.defaultMinutesPerSession
  );
  const [reconciliationMode, setReconciliationMode] = useState<ReconciliationMode>(
    initialConfig.reconciliationMode
  );
  const [sepayApiKey, setSepayApiKey] = useState<string>(initialConfig.sepayApiKey);
  const [sepayAccountNumber, setSepayAccountNumber] = useState<string>(
    initialConfig.sepayAccountNumber
  );
  const [sepayBankName, setSepayBankName] = useState<string>(initialConfig.sepayBankName);
  const [sepayPrefix, setSepayPrefix] = useState<string>(initialConfig.sepayPrefix);
  const [isSimulatingSepay, setIsSimulatingSepay] = useState(false);

  const [zaloBotToken, setZaloBotToken] = useState<string>(initialConfig.zaloBotToken);
  const [zaloBotName, setZaloBotName] = useState<string>(initialConfig.zaloBotName);
  const [zaloAdminChatId, setZaloAdminChatId] = useState<string>(initialConfig.zaloAdminChatId);
  const [zaloNotifyPayment, setZaloNotifyPayment] = useState<boolean>(
    initialConfig.zaloNotifyPayment
  );
  const [zaloNotifyStudentAbsence, setZaloNotifyStudentAbsence] = useState<boolean>(
    initialConfig.zaloNotifyStudentAbsence
  );
  const [zaloNotifyTeacherLeave, setZaloNotifyTeacherLeave] = useState<boolean>(
    initialConfig.zaloNotifyTeacherLeave
  );
  const [zaloNotifyParentFeedback, setZaloNotifyParentFeedback] = useState<boolean>(
    initialConfig.zaloNotifyParentFeedback
  );

  const [timeSlots, setTimeSlots] = useState<TimeSlot[]>(initialConfig.timeSlots);
  const [levels, setLevels] = useState<LevelSurcharge[]>(initialConfig.levels);
  const [discounts, setDiscounts] = useState<DiscountOption[]>(initialConfig.discounts);
  const [schedulePresets, setSchedulePresets] = useState<SchedulePreset[]>(
    initialConfig.schedulePresets
  );

  const getRequestHeaders = useCallback((): Record<string, string> => {
    const token = typeof window !== "undefined" ? localStorage.getItem("admin_token") : null;
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (token) headers["Authorization"] = `Bearer ${token}`;
    if (schoolId) headers["x-school-id"] = schoolId;
    return headers;
  }, [schoolId]);

  const catalog = useCatalogResources({
    initialSubjects,
    initialPackages: initialTuitionPackages,
    baseTuition,
    schoolId,
    getRequestHeaders,
    onSaved,
    showToast,
  });

  const lists = useScheduleAndPricingLists({
    schedulePresets,
    setSchedulePresets,
    timeSlots,
    setTimeSlots,
    levels,
    setLevels,
    setDiscounts,
    maxStudents,
    setDefaultHours,
    setDefaultSessions,
    showToast,
  });

  const handleZaloPersisted = useCallback(
    (patch: { zaloBotToken?: string; zaloBotName?: string; zaloAdminChatId?: string }) => {
      setLastSavedConfig((prev) => ({
        ...prev,
        ...(patch.zaloBotToken !== undefined ? { zaloBotToken: patch.zaloBotToken } : {}),
        ...(patch.zaloBotName !== undefined ? { zaloBotName: patch.zaloBotName } : {}),
        ...(patch.zaloAdminChatId !== undefined ? { zaloAdminChatId: patch.zaloAdminChatId } : {}),
      }));
      onSaved();
    },
    [onSaved]
  );

  const zaloBot = useZaloBotSettings({
    isOpen,
    isZaloTabActive: activeTab === "zalo",
    schoolId,
    zaloBotToken,
    zaloAdminChatId,
    getRequestHeaders,
    onBotNameAutoDetected: setZaloBotName,
    onZaloPersisted: handleZaloPersisted,
    showToast,
  });

  const currentConfig: SavedSettingsConfig = useMemo(
    () => ({
      baseTuition,
      defaultHours,
      defaultSessions,
      crowdedThreshold,
      defaultMinutesPerSession,
      reconciliationMode,
      sepayApiKey,
      sepayAccountNumber,
      sepayBankName,
      sepayPrefix,
      zaloBotToken,
      zaloBotName,
      zaloAdminChatId,
      zaloNotifyPayment,
      zaloNotifyStudentAbsence,
      zaloNotifyTeacherLeave,
      zaloNotifyParentFeedback,
      timeSlots,
      levels,
      discounts,
      schedulePresets,
    }),
    [
      baseTuition,
      defaultHours,
      defaultSessions,
      crowdedThreshold,
      defaultMinutesPerSession,
      reconciliationMode,
      sepayApiKey,
      sepayAccountNumber,
      sepayBankName,
      sepayPrefix,
      zaloBotToken,
      zaloBotName,
      zaloAdminChatId,
      zaloNotifyPayment,
      zaloNotifyStudentAbsence,
      zaloNotifyTeacherLeave,
      zaloNotifyParentFeedback,
      timeSlots,
      levels,
      discounts,
      schedulePresets,
    ]
  );

  const hasUnsavedChanges = useMemo(
    () => serializeSettingsConfig(currentConfig) !== serializeSettingsConfig(lastSavedConfig),
    [currentConfig, lastSavedConfig]
  );

  const handleResetUnsaved = useCallback(() => {
    setBaseTuition(lastSavedConfig.baseTuition);
    setDefaultHours(lastSavedConfig.defaultHours);
    setDefaultSessions(lastSavedConfig.defaultSessions);
    setCrowdedThreshold(lastSavedConfig.crowdedThreshold);
    setDefaultMinutesPerSession(lastSavedConfig.defaultMinutesPerSession);
    setReconciliationMode(lastSavedConfig.reconciliationMode);
    setSepayApiKey(lastSavedConfig.sepayApiKey);
    setSepayAccountNumber(lastSavedConfig.sepayAccountNumber);
    setSepayBankName(lastSavedConfig.sepayBankName);
    setSepayPrefix(lastSavedConfig.sepayPrefix);
    setZaloBotToken(lastSavedConfig.zaloBotToken);
    setZaloBotName(lastSavedConfig.zaloBotName);
    setZaloAdminChatId(lastSavedConfig.zaloAdminChatId);
    setZaloNotifyPayment(lastSavedConfig.zaloNotifyPayment);
    setZaloNotifyStudentAbsence(lastSavedConfig.zaloNotifyStudentAbsence);
    setZaloNotifyTeacherLeave(lastSavedConfig.zaloNotifyTeacherLeave);
    setZaloNotifyParentFeedback(lastSavedConfig.zaloNotifyParentFeedback);
    setTimeSlots(lastSavedConfig.timeSlots);
    setLevels(lastSavedConfig.levels);
    setDiscounts(lastSavedConfig.discounts);
    setSchedulePresets(lastSavedConfig.schedulePresets);
    showToast("Đã hoàn tác các thay đổi chưa lưu.", "info");
  }, [lastSavedConfig, showToast]);

  const handleSimulateSepay = async () => {
    const cleanKey = sepayApiKey.trim();
    if (!cleanKey) {
      showToast(
        "Vui lòng nhập hoặc bấm Tạo key SePay API Key, sau đó bấm Lưu thay đổi trước khi kiểm thử!",
        "error"
      );
      return;
    }
    if (hasUnsavedChanges) {
      showToast(
        'Bạn có thay đổi chưa lưu — hãy bấm "Lưu thay đổi" để kiểm thử đúng cấu hình mới nhất.',
        "info"
      );
      return;
    }
    try {
      setIsSimulatingSepay(true);
      const vnNow = getVietnamNowParts();
      const testContent = buildSepayTransferContent({
        prefix: sepayPrefix.trim().toUpperCase() || "HP",
        studentCodeOrPhone: "HS00",
        month: vnNow.currentMonth,
        includeMonth: true,
      });
      const res = await fetch("/api/sepay/webhook", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Apikey ${cleanKey}`,
          "x-sepay-dry-run": "1",
        },
        body: JSON.stringify({
          id: Math.floor(100000 + Math.random() * 900000),
          gateway: sepayBankName.trim() || "Vietcombank",
          transactionDate: `${vnNow.todayIso} 12:00:00`,
          accountNumber: sepayAccountNumber.replace(/[\s.-]+/g, "").trim() || "TEST_ACC",
          code: "TESTSEPAY",
          content: `${testContent} KIEM THU WEBHOOK SEPAY`,
          transferType: "in",
          transferAmount: 1000000,
          referenceCode: `TESTDRYRUN${Date.now().toString().slice(-6)}`,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast(data.message || "Kiểm thử Webhook SePay thành công!", "success");
      } else {
        showToast(data.message || "Kiểm thử Webhook thất bại", "error");
      }
    } catch {
      showToast("Lỗi khi gửi yêu cầu kiểm thử webhook!", "error");
    } finally {
      setIsSimulatingSepay(false);
    }
  };

  const handleSave = async () => {
    try {
      setIsSaving(true);
      const derivedZaloMode: ZaloReminderMode = zaloBotToken.trim() ? "bot" : "manual";
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: getRequestHeaders(),
        body: JSON.stringify({
          school_id: schoolId || undefined,
          base_tuition: Number(baseTuition) || 0,
          duration_mode: durationMode,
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
          zalo_reminder_mode: derivedZaloMode,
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
        setLastSavedConfig({
          ...currentConfig,
          sepayApiKey: sepayApiKey.trim(),
          sepayAccountNumber: sepayAccountNumber.trim(),
          sepayBankName: sepayBankName.trim(),
          sepayPrefix: sepayPrefix.trim().toUpperCase() || "HP",
          zaloBotToken: zaloBotToken.trim(),
          zaloBotName: zaloBotName.trim(),
          zaloAdminChatId: zaloAdminChatId.trim(),
        });
        showToast("Đã lưu toàn bộ cấu hình cơ sở!", "success");
        onSaved();
        if (!inlineMode) onClose();
      } else {
        showToast(data.message || "Có lỗi xảy ra khi lưu!", "error");
      }
    } catch {
      showToast("Không thể kết nối đến máy chủ!", "error");
    } finally {
      setIsSaving(false);
    }
  };

  return {
    activeTab,
    setActiveTab,
    isSaving,
    hasUnsavedChanges,
    handleResetUnsaved,
    handleSave,
    catalog,
    lists,
    schedulePresets,
    defaultMinutesPerSession,
    setDefaultMinutesPerSession,
    timeSlots,
    crowdedThreshold,
    setCrowdedThreshold,
    baseTuition,
    setBaseTuition,
    levels,
    discounts,
    reconciliationMode,
    setReconciliationMode,
    sepayApiKey,
    setSepayApiKey,
    sepayAccountNumber,
    setSepayAccountNumber,
    sepayBankName,
    setSepayBankName,
    sepayPrefix,
    setSepayPrefix,
    isSimulatingSepay,
    handleSimulateSepay,
    zaloBotToken,
    setZaloBotToken,
    zaloBotName,
    zaloAdminChatId,
    setZaloAdminChatId,
    zaloNotifyPayment,
    setZaloNotifyPayment,
    zaloNotifyStudentAbsence,
    setZaloNotifyStudentAbsence,
    zaloNotifyTeacherLeave,
    setZaloNotifyTeacherLeave,
    zaloNotifyParentFeedback,
    setZaloNotifyParentFeedback,
    zaloBot,
    showToast,
  };
}
