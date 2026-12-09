import type { Student } from "@/lib/types";

export interface SlotOccupancyInfo {
  slot_id: string;
  slot_name: string;
  days: string;
  start_time: string;
  end_time: string;
  time_range: string;
  regular_count: number;
  makeup_count: number;
  total_count: number;
  max_capacity: number;
  occupancy_rate: number;
  is_crowded: boolean;
  is_full: boolean;
  is_day_supported: boolean;
}

export interface ClassOccupancyInfo {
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
    is_full?: boolean;
  }>;
}

export interface LedgerHistoryItem {
  id: string;
  type: string;
  minutes: number;
  ref_type: string;
  note: string;
  created_at: string;
}

export interface MakeUpClassesModalProps {
  isOpen: boolean;
  onClose: () => void;
  inlineMode?: boolean;
  students: Student[];
  initialStudentId?: string;
  schoolId?: string;
  refreshVersion?: number;
  onRefresh: () => void;
}
