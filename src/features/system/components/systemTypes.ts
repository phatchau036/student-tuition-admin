export interface SystemSchool {
  id: string;
  name: string;
  code: string;
  school_type?: "TT" | "TH";
  street?: string;
  city?: string;
  branch_num?: string | number;
  address: string;
  phone: string;
  domain?: string;
  subdomain?: string;
  website_enabled?: number;
  ip_restriction_enabled?: number;
  allowed_ips?: string;
  created_at: string;
  admin_count: number;
  student_count: number;
  active_student_count?: number;
  reserved_student_count?: number;
  dropped_student_count?: number;
  teacher_count: number;
}

export interface SystemSchoolAdmin {
  id: string;
  school_id: string;
  username: string;
  password?: string;
  full_name: string;
  is_owner?: number;
  school_name: string;
  school_code: string;
  created_at: string;
}

export interface SystemUpdateCheckResult {
  has_update: boolean;
  commits_behind?: number;
  local_commit?: string;
  local_log?: string;
  remote_commit?: string;
  remote_log?: string;
  error_message?: string;
}

export interface SystemToastMessage {
  text: string;
  type: "success" | "error" | "info";
}

export type SystemNavigationTab = "schools" | "feedbacks" | "maintenance" | "ai" | "account";
