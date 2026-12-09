import type { StudentPayment } from "@/lib/types";

export interface MakeupItem {
  id: string;
  absence_date: string;
  absence_reason?: string;
  absence_minutes?: number;
  status: "pending" | "scheduled" | "completed";
  makeup_date?: string;
  makeup_time?: string;
  makeup_start_time?: string;
  makeup_end_time?: string;
  makeup_minutes?: number;
  class_id?: string;
  note?: string;
}

export interface StudentLessonHistoryItem {
  id: string;
  date: string;
  start_time: string;
  actual_minutes: number;
  status: string;
  teacher_name: string;
  class_name?: string;
  subject_name?: string;
  teacher_notes?: string;
  homework?: string;
  rating?: number;
}

export interface StudentData {
  id: string;
  school_id?: string;
  student_code?: string;
  name: string;
  phone: string;
  zalo_link?: string;
  zalo_chat_id?: string;
  school_name: string;
  school_address?: string;
  school_phone?: string;
  subject_name?: string;
  level_name: string;
  teacher_name: string;
  teacher_phone: string;
  teacher_color?: string;
  duration_mode: string;
  sessions_per_week: number;
  hours_per_week: number;
  registered_days: string;
  schedule_details_json?: string;
  schedule_preset_name?: string;
  study_time_detail?: string;
  tuition_package_name?: string;
  tuition_formula_text?: string;
  tuition_base_amount?: number;
  level_surcharge?: number;
  tuition_discount_amount?: number;
  is_discount_enabled?: number;
  discount_percent?: number;
  discount_reason?: string;
  current_month: string;
  current_tuition: number;
  standard_tuition: number;
  is_paid?: boolean;
  is_overdue?: boolean;
  unpaid_months_count?: number;
  previous_debt_amount?: number;
  total_tuition_due?: number;
  is_override: boolean;
  override_note?: string;
  override_items_json?: string;
  balance_minutes?: number;
  available_minutes?: number;
  wallet_ledger?: Array<{ type: string; minutes: number; note: string; created_at: string }>;
  makeups: MakeupItem[];
  lesson_history?: StudentLessonHistoryItem[];
  current_payment_record?: StudentPayment | null;
  bank_info?: {
    bank_name: string;
    account_number: string;
    prefix: string;
    is_configured?: boolean;
    reconciliation_mode?: string;
  };
  zalo_bot?: {
    name: string;
    is_configured: boolean;
  };
}

export interface SlotOccupancy {
  slot_id: string;
  slot_name: string;
  time_range: string;
  start_time?: string;
  end_time?: string;
  days?: string;
  max_capacity: number;
  regular_count: number;
  makeup_count: number;
  total_count?: number;
  total_occupied: number;
  remaining_slots?: number;
  occupancy_rate: number;
  is_full: boolean;
  is_crowded: boolean;
  is_day_supported: boolean;
}

export interface ParentClassOccupancy {
  class_id: string;
  class_name: string;
  subject_name: string;
  room?: string;
  max_capacity: number;
  student_count: number;
  remaining_slots: number;
  occupancy_rate?: number;
  is_crowded?: boolean;
  is_full: boolean;
  shifts: Array<{
    teacher_id: string;
    teacher_name: string;
    start_time: string;
    end_time: string;
    role?: string;
    student_count?: number;
    max_capacity?: number;
    remaining_slots?: number;
    is_full?: boolean;
  }>;
  students_in_day?: Array<{
    id: string;
    name: string;
    start_time: string;
    end_time: string;
    kind: "regular" | "makeup";
  }>;
}
