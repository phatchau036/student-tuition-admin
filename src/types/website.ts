/**
 * website.ts — Kiểu dữ liệu cho Website Giới Thiệu Trung Tâm (Public & CMS).
 */

export type WebsiteThemeColor = "indigo" | "emerald" | "rose" | "amber" | "sky" | "violet";
export type WebsitePostCategory = "event" | "news" | "enrollment" | "recital" | "notice";
export type WebsiteLeadStatus = "new" | "contacted" | "trial_scheduled" | "enrolled" | "cancelled";

export interface WebsiteStatItem {
  label: string;
  value: string;
}

export interface WebsiteGalleryItem {
  url: string;
  caption: string;
}

export interface WebsiteTestimonialItem {
  author: string;
  role: string;
  content: string;
  rating: number;
}

export interface SchoolSiteProfile {
  school_id: string;
  tagline: string;
  hero_title: string;
  hero_subtitle: string;
  hero_image_url: string;
  logo_url: string;
  theme_color: WebsiteThemeColor;
  about_title: string;
  about_content: string;
  stats: WebsiteStatItem[];
  gallery: WebsiteGalleryItem[];
  testimonials: WebsiteTestimonialItem[];
  contact_email: string;
  facebook_url: string;
  zalo_url: string;
  youtube_url: string;
  tiktok_url: string;
  map_embed_url: string;
  working_hours: string;
  show_programs: boolean;
  show_teachers: boolean;
  show_events: boolean;
  show_gallery: boolean;
  show_testimonials: boolean;
  show_trial_form: boolean;
  updated_at?: string;
}

export interface SchoolProgramItem {
  id: string;
  school_id: string;
  title: string;
  subtitle: string;
  description: string;
  target_audience: string;
  duration_text: string;
  tuition_text: string;
  image_url: string;
  badge: string;
  highlights: string[];
  sort_order: number;
  is_published: boolean;
  created_at?: string;
}

export interface SchoolPublicTeacher {
  id: string;
  school_id: string;
  school_name?: string;
  name: string;
  specialty: string;
  color: string;
  avatar_url: string;
  public_title: string;
  public_bio: string;
  show_on_website: boolean;
  website_sort_order: number;
}

export interface SchoolPostItem {
  id: string;
  school_id: string;
  slug: string;
  title: string;
  summary: string;
  content: string;
  category: WebsitePostCategory;
  cover_image_url: string;
  event_date: string;
  event_location: string;
  video_url: string;
  is_pinned: boolean;
  is_published: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface SchoolLeadItem {
  id: string;
  school_id: string;
  branch_school_id: string;
  branch_name?: string;
  parent_name: string;
  student_name: string;
  phone: string;
  program_interest: string;
  note: string;
  status: WebsiteLeadStatus;
  admin_note: string;
  created_at: string;
  updated_at?: string;
}

export interface PublicSchoolBranch {
  id: string;
  name: string;
  code: string;
  address: string;
  phone: string;
  is_root: boolean;
}

export interface PublicSchoolSummary {
  id: string;
  name: string;
  code: string;
  address: string;
  phone: string;
  domain: string;
  subdomain: string;
  website_enabled: boolean;
  site_slug: string;
}

export interface PublicSchoolWebsiteData {
  school: PublicSchoolSummary;
  branches: PublicSchoolBranch[];
  profile: SchoolSiteProfile;
  programs: SchoolProgramItem[];
  teachers: SchoolPublicTeacher[];
  posts: SchoolPostItem[];
}
