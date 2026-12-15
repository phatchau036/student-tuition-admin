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

function stripLeadingWeekdayPrefix(raw: string): { cleaned: string; isAfternoon: boolean } {
  let s = raw.trim().replace(/[()[\]]/g, " ");
  let isAfternoon = false;
  if (
    /(?:^|[\s,;])(?:chiều|chieu)(?=$|[\s,;:0-9])|(?:^|[\s,;])c(?:t[2-7]|cn)(?=$|[\s,;:0-9])/i.test(
      s
    )
  ) {
    isAfternoon = true;
  }
  s = s
    .replace(
      /^(?:\s*(?:(?:sáng|chiều|tối|sang|chieu|toi)\s*)?(?:(?:thứ|thu)\s*[2-7]|chủ\s*nhật|chu\s*nhat|[sct]?t[2-7]|[sct]?cn)\s*(?:[,;/+&]|và|va)?\s*)+[:.,\-]?\s*/i,
      ""
    )
    .replace(/^(?:lúc|luc|ca|khung\s*giờ|giờ|gio)\s*[:.]?\s*/i, "")
    .trim();
  return { cleaned: s, isAfternoon };
}

function parseSingleTimeToken(raw: string, shiftAfternoon = false): number | null {
  const cleaned = stripLeadingWeekdayPrefix(raw);
  const m = cleaned.cleaned.match(/(\d{1,2})(?::(\d{1,2})|\s*[hg]\s*(\d{1,2})?)?/i);
  if (!m) return null;
  let hour = parseInt(m[1], 10);
  const minRaw = m[2] ?? m[3];
  const minute = minRaw !== undefined && minRaw !== "" ? parseInt(minRaw, 10) : 0;
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return null;
  if ((shiftAfternoon || cleaned.isAfternoon) && hour >= 1 && hour <= 11) {
    hour += 12;
  }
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
    .replace(/\b([sct])t([2-7])\b/g, " t$2 ")
    .replace(/\b([sct])cn\b/g, " cn ")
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

  const stripped = stripLeadingWeekdayPrefix(input);
  const parts = stripped.cleaned
    .split(/\s*(?:-|–|—|~|đến|den|to)\s*/i)
    .map((p) => p.trim())
    .filter(Boolean);

  const startMin = parts[0] ? parseSingleTimeToken(parts[0], stripped.isAfternoon) : null;
  let endMin = parts[1] ? parseSingleTimeToken(parts[1], stripped.isAfternoon) : null;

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
