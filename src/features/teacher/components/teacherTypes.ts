export interface TeacherProfile {
  id: string;
  name: string;
  phone: string;
  email?: string;
  color?: string;
  specialty?: string;
  zalo_chat_id?: string;
  zalo_link?: string;
  assigned_slot_ids?: string[];
  school_id?: string;
  school_name?: string;
  school_code?: string;
  student_count?: number;
}

export interface TeacherStudent {
  id: string;
  name: string;
  phone: string;
  zalo_link?: string;
  level_id: string;
  level_name: string;
  level_surcharge: number;
  class_id?: string;
  class_name?: string;
  class_room?: string;
  duration_mode: string;
  sessions_per_week: number;
  hours_per_week: number;
  registered_days: string;
  study_time_detail?: string;
  schedule_details_json?: string;
  schedule_preset_name?: string;
  is_makeup?: boolean;
  balance_minutes?: number;
  available_minutes?: number;
}

export interface TeacherClassItem {
  id: string;
  name: string;
  code?: string;
  subject_name?: string;
  room?: string;
  max_students: number;
  student_count: number;
  schedule_json?: string;
  teacher_assignments_json?: string;
  color?: string;
}

export interface TeacherMakeupItem {
  id: string;
  student_id: string;
  student_name: string;
  student_phone: string;
  level_id: string;
  level_name: string;
  class_id?: string;
  absence_date: string;
  absence_reason?: string;
  makeup_date: string;
  makeup_time?: string;
  makeup_start_time?: string;
  makeup_end_time?: string;
  status: string;
  note?: string;
}

export interface TeacherLevelOption {
  id: string;
  level_name: string;
  surcharge_amount: number;
  sort_order: number;
}

export interface AttendanceRecordState {
  status: "attended" | "absent_excused" | "absent_unexcused";
  teacher_notes: string;
  homework: string;
  rating: number;
}

export interface AttendanceShiftStudentInput {
  id: string;
  name: string;
  phone?: string;
  student_code?: string;
  level_name?: string;
  time_label?: string;
  start_time?: string;
  planned_minutes?: number;
  is_makeup?: boolean;
  makeup_id?: string;
}
