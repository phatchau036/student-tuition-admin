import { Student } from "@/lib/types";

export const DAYS_OF_WEEK = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "Chủ Nhật"];

const SUBJECT_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  piano: {
    bg: "bg-indigo-50 dark:bg-indigo-950/40",
    text: "text-indigo-600 dark:text-indigo-300",
    border: "border-indigo-200 dark:border-indigo-800",
  },
  guitar: {
    bg: "bg-amber-50 dark:bg-amber-950/40",
    text: "text-amber-700 dark:text-amber-300",
    border: "border-amber-200 dark:border-amber-800",
  },
  organ: {
    bg: "bg-emerald-50 dark:bg-emerald-950/40",
    text: "text-emerald-700 dark:text-emerald-300",
    border: "border-emerald-200 dark:border-emerald-800",
  },
  "thanh nhạc": {
    bg: "bg-rose-50 dark:bg-rose-950/40",
    text: "text-rose-600 dark:text-rose-300",
    border: "border-rose-200 dark:border-rose-800",
  },
  vocal: {
    bg: "bg-rose-50 dark:bg-rose-950/40",
    text: "text-rose-600 dark:text-rose-300",
    border: "border-rose-200 dark:border-rose-800",
  },
  trống: {
    bg: "bg-purple-50 dark:bg-purple-950/40",
    text: "text-purple-600 dark:text-purple-300",
    border: "border-purple-200 dark:border-purple-800",
  },
  drum: {
    bg: "bg-purple-50 dark:bg-purple-950/40",
    text: "text-purple-600 dark:text-purple-300",
    border: "border-purple-200 dark:border-purple-800",
  },
  default: {
    bg: "bg-slate-100 dark:bg-slate-800",
    text: "text-slate-700 dark:text-slate-300",
    border: "border-slate-200 dark:border-slate-700",
  },
};

export function getSubjectBadge(subjectName?: string) {
  if (!subjectName) return SUBJECT_COLORS.default;
  const key = subjectName.toLowerCase();
  for (const k in SUBJECT_COLORS) {
    if (key.includes(k)) return SUBJECT_COLORS[k];
  }
  return SUBJECT_COLORS.default;
}

const SUBJECT_BORDER_COLORS: Record<string, string> = {
  piano: "border-l-indigo-500",
  guitar: "border-l-amber-500",
  organ: "border-l-emerald-500",
  "thanh nhạc": "border-l-rose-500",
  vocal: "border-l-rose-500",
  trống: "border-l-purple-500",
  drum: "border-l-purple-500",
  default: "border-l-slate-400",
};

export function getSubjectBorderClass(subjectName?: string): string {
  if (!subjectName) return SUBJECT_BORDER_COLORS.default;
  const key = subjectName.toLowerCase();
  for (const k in SUBJECT_BORDER_COLORS) {
    if (key.includes(k)) return SUBJECT_BORDER_COLORS[k];
  }
  return SUBJECT_BORDER_COLORS.default;
}

export function formatHourLabel(h: string): string {
  if (!h) return "18:00";
  const clean = h.replace("h", "").trim();
  const num = parseInt(clean, 10);
  if (isNaN(num)) return "18:00";
  return `${String(num).padStart(2, "0")}:00`;
}

export function formatHourRange(h: string): string {
  const num = parseInt(String(h || "").replace("h", ""), 10);
  if (isNaN(num)) return "18:00 - 19:00";
  const start = `${String(num).padStart(2, "0")}:00`;
  const end = `${String(Math.min(24, num + 1)).padStart(2, "0")}:00`;
  return `${start} - ${end}`;
}

export interface StudentSlotEntry {
  student: Student;
  timeDetail: string;
  subjectName: string;
  teacherId: string;
  teacherName?: string;
  effectiveClassId?: string;
  effectiveClassName?: string;
  isContinuing?: boolean;
  startTime?: string;
  endTime?: string;
  primaryHour?: string;
}

export interface ZoomSlotColumn {
  id: string;
  name: string;
  subjectName?: string;
  teacherName?: string;
  teacherId?: string;
  subjectId?: string;
  room?: string;
  maxStudents: number;
  concurrentCount?: number;
  color: string;
  entries: StudentSlotEntry[];
  isClass: boolean;
}

export interface ZoomSlotData {
  day: string;
  hour: string;
  entries: StudentSlotEntry[];
  columns: ZoomSlotColumn[];
}

export interface HoveredStudentInfo {
  student: Student;
  timeDetail: string;
  subjectName: string;
  x: number;
  leftX?: number;
  y: number;
}

const CLASS_ACCENT_STYLES: Record<
  string,
  { bar: string; chip: string; text: string; softBg: string }
> = {
  indigo: {
    bar: "bg-indigo-500",
    chip: "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800",
    text: "text-indigo-600 dark:text-indigo-400",
    softBg: "bg-indigo-50/60 dark:bg-indigo-950/20",
  },
  emerald: {
    bar: "bg-emerald-500",
    chip: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800",
    text: "text-emerald-600 dark:text-emerald-400",
    softBg: "bg-emerald-50/60 dark:bg-emerald-950/20",
  },
  amber: {
    bar: "bg-amber-500",
    chip: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800",
    text: "text-amber-600 dark:text-amber-400",
    softBg: "bg-amber-50/60 dark:bg-amber-950/20",
  },
  rose: {
    bar: "bg-rose-500",
    chip: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800",
    text: "text-rose-600 dark:text-rose-400",
    softBg: "bg-rose-50/60 dark:bg-rose-950/20",
  },
  purple: {
    bar: "bg-purple-500",
    chip: "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800",
    text: "text-purple-600 dark:text-purple-400",
    softBg: "bg-purple-50/60 dark:bg-purple-950/20",
  },
  sky: {
    bar: "bg-sky-500",
    chip: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800",
    text: "text-sky-600 dark:text-sky-400",
    softBg: "bg-sky-50/60 dark:bg-sky-950/20",
  },
  slate: {
    bar: "bg-slate-400",
    chip: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
    text: "text-slate-600 dark:text-slate-400",
    softBg: "bg-slate-50 dark:bg-slate-950/30",
  },
};

export function getClassAccent(color?: string) {
  return CLASS_ACCENT_STYLES[String(color || "").toLowerCase()] || CLASS_ACCENT_STYLES.indigo;
}
