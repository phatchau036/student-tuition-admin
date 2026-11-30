/**
 * Pure helper chuẩn hóa lịch học tiếng Việt cho AI/Zalo Assistant (zero DB/Node imports).
 */

export interface AiStudentScheduleItem {
  id: string;
  day: string;
  start_time: string;
  end_time: string;
  hours: number;
}

export interface AiStudentScheduleResult {
  registeredDays: string;
  studyTimeDetail: string;
  sessionsPerWeek: number;
  hoursPerWeek: number;
  scheduleDetails: AiStudentScheduleItem[];
}

const DEFAULT_DAYS = ["Thứ 2", "Thứ 4", "Thứ 6"];
const DEFAULT_START = "18:00";
const DEFAULT_END = "19:30";
const DEFAULT_HOURS = 1.5;

const DAY_ORDER: Record<string, number> = {
  "Thứ 2": 1,
  "Thứ 3": 2,
  "Thứ 4": 3,
  "Thứ 5": 4,
  "Thứ 6": 5,
  "Thứ 7": 6,
  "Chủ Nhật": 7,
};

function formatMinutesToHm(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutes)));
  const hh = String(Math.floor(clamped / 60)).padStart(2, "0");
  const mm = String(clamped % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

function parseSingleTimeToken(raw: string): number | null {
  const m = raw.trim().match(/(\d{1,2})(?:\s*[:hg]\s*(\d{1,2}))?/i);
  if (!m) return null;
  const hour = parseInt(m[1], 10);
  const minute = m[2] !== undefined ? parseInt(m[2], 10) : 0;
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return null;
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return hour * 60 + minute;
}

/**
 * Chuẩn hóa chuỗi các ngày học tiếng Việt ("thứ 7, cn", "2-4-6", "T3, T5") thành danh sách chuẩn.
 */
export function normalizeVietnameseDays(raw?: unknown): string[] {
  const input = String(raw || "")
    .trim()
    .toLowerCase();
  if (!input) return [...DEFAULT_DAYS];

  const normalized = input
    .replace(/chủ\s*nhật|chu\s*nhat/g, " cn ")
    .replace(/cuối\s*tuần|cuoi\s*tuan/g, " t7 cn ")
    .replace(/(?:thứ|thu)\s*([2-7])/g, " t$1 ")
    .replace(/(?:^|[\s,;])(và|va)(?=$|[\s,;])/g, " ");

  const tokens = normalized
    .split(/[\s,;/|&+\-]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  const picked = new Set<string>();
  for (const token of tokens) {
    if (token === "cn") {
      picked.add("Chủ Nhật");
      continue;
    }
    const dayMatch = token.match(/^t?([2-7])$/);
    if (dayMatch) {
      picked.add(`Thứ ${dayMatch[1]}`);
    }
  }

  if (picked.size === 0) return [...DEFAULT_DAYS];
  return Array.from(picked).sort((a, b) => (DAY_ORDER[a] || 99) - (DAY_ORDER[b] || 99));
}

/**
 * Chuẩn hóa khung giờ ("9h30-11h", "09:30 - 11:00", "18h đến 19h30") thành { startTime, endTime, hoursPerSession, detail }.
 */
export function normalizeVietnameseTimeRange(raw?: unknown): {
  startTime: string;
  endTime: string;
  hoursPerSession: number;
  detail: string;
} {
  const input = String(raw || "").trim();
  if (!input) {
    return {
      startTime: DEFAULT_START,
      endTime: DEFAULT_END,
      hoursPerSession: DEFAULT_HOURS,
      detail: `${DEFAULT_START} - ${DEFAULT_END}`,
    };
  }

  const parts = input
    .split(/\s*(?:-|–|—|~|đến|den|to)\s*/i)
    .map((p) => p.trim())
    .filter(Boolean);

  const startMin = parts[0] ? parseSingleTimeToken(parts[0]) : null;
  let endMin = parts[1] ? parseSingleTimeToken(parts[1]) : null;

  if (startMin !== null && endMin === null && parts.length === 1) {
    endMin = Math.min(23 * 60 + 59, startMin + 90);
  }

  if (startMin === null || endMin === null || endMin <= startMin) {
    return {
      startTime: DEFAULT_START,
      endTime: DEFAULT_END,
      hoursPerSession: DEFAULT_HOURS,
      detail: `${DEFAULT_START} - ${DEFAULT_END}`,
    };
  }

  const startTime = formatMinutesToHm(startMin);
  const endTime = formatMinutesToHm(endMin);
  const hoursPerSession = Math.round(((endMin - startMin) / 60) * 100) / 100;

  return {
    startTime,
    endTime,
    hoursPerSession,
    detail: `${startTime} - ${endTime}`,
  };
}

/**
 * Xây dựng dữ liệu lịch học đầy đủ khớp với schema `students` và `ScheduleItem[]` của UI.
 */
export function buildAiStudentSchedule(
  daysInput?: unknown,
  timeInput?: unknown
): AiStudentScheduleResult {
  const days = normalizeVietnameseDays(daysInput);
  const timeRange = normalizeVietnameseTimeRange(timeInput);
  const sessionsPerWeek = days.length;
  const hoursPerWeek = Math.round(timeRange.hoursPerSession * sessionsPerWeek * 10) / 10;

  const scheduleDetails: AiStudentScheduleItem[] = days.map((day, idx) => ({
    id: String(idx + 1),
    day,
    start_time: timeRange.startTime,
    end_time: timeRange.endTime,
    hours: timeRange.hoursPerSession,
  }));

  return {
    registeredDays: days.join(", "),
    studyTimeDetail: timeRange.detail,
    sessionsPerWeek,
    hoursPerWeek,
    scheduleDetails,
  };
}
