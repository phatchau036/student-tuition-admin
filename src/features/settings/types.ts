import type {
  CapacityMode,
  DiscountOption,
  LevelSurcharge,
  MonthFormat,
  ReconciliationMode,
  SchedulePreset,
  Subject,
  TimeSlot,
  TuitionPackage,
  ZaloReminderMode,
} from "@/lib/types";

export type SettingsTabId = "training" | "tuition" | "payment" | "zalo";

export interface SchoolBranchSummary {
  id: string;
  name: string;
  code: string;
  address?: string;
  phone?: string;
  map_embed_url?: string;
  active_student_count?: number;
  teacher_count?: number;
}

export interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  inlineMode?: boolean;
  onSaved: () => void;
  initialBaseTuition: number;
  initialDurationMode?: "by_hours" | "by_sessions";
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
  branches?: SchoolBranchSummary[];
  onEditBranch?: (branch: SchoolBranchSummary) => void;
  onCreateBranch?: () => void;
  syncVersion?: number;
}

export const DEFAULT_SCHEDULE_PRESETS: SchedulePreset[] = [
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

export interface SavedSettingsConfig {
  baseTuition: number;
  defaultHours: number;
  defaultSessions: number;
  crowdedThreshold: number;
  defaultMinutesPerSession: number;
  reconciliationMode: ReconciliationMode;
  sepayApiKey: string;
  sepayAccountNumber: string;
  sepayBankName: string;
  sepayPrefix: string;
  zaloBotToken: string;
  zaloBotName: string;
  zaloAdminChatId: string;
  zaloNotifyPayment: boolean;
  zaloNotifyStudentAbsence: boolean;
  zaloNotifyTeacherLeave: boolean;
  zaloNotifyParentFeedback: boolean;
  timeSlots: TimeSlot[];
  levels: LevelSurcharge[];
  discounts: DiscountOption[];
  schedulePresets: SchedulePreset[];
}

export function serializeSettingsConfig(cfg: SavedSettingsConfig): string {
  return JSON.stringify({
    ...cfg,
    sepayApiKey: cfg.sepayApiKey.trim(),
    sepayAccountNumber: cfg.sepayAccountNumber.trim(),
    sepayBankName: cfg.sepayBankName.trim(),
    sepayPrefix: cfg.sepayPrefix.trim().toUpperCase() || "HP",
    zaloBotToken: cfg.zaloBotToken.trim(),
    zaloBotName: cfg.zaloBotName.trim(),
    zaloAdminChatId: cfg.zaloAdminChatId.trim(),
  });
}
