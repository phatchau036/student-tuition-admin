/**
 * scheduleDetailParser.ts — Bộ phân tích chuẩn hóa chuỗi lịch học tiếng Việt dùng chung
 * cho Client (`StudentFormModal`) và Server (`shiftDetection`, `teacher.service`).
 *
 * Hỗ trợ các định dạng tự nhiên:
 * - Chỉ giờ: "18:00 - 19:30", "17h-18h", "17h30 - 19h"
 * - Nhiều thứ chung 1 giờ: "T4, T5 (18h-19h30)", "T4, 5 (18h-19h30)", "T4-5 (18h-19h30)",
 *   "T2-4-6 (17h-18h)", "Thứ 2, 4, 6 (17h-18h)", "T7, CN (9h-10h30)", "2-4-6 (17h-18h)"
 * - Nhiều mệnh đề khác giờ theo từng ngày: "T6 18h-19h30, t7 9h-10h30",
 *   "T4 (17h-18h), T5 (18h-19h30)", "T2 17h-18h | T5 18h-19h30"
 */

export const DAYS_ORDER_MAP: Record<string, number> = {
  "Thứ 2": 1,
  "Thứ 3": 2,
  "Thứ 4": 3,
  "Thứ 5": 4,
  "Thứ 6": 5,
  "Thứ 7": 6,
  "Chủ Nhật": 7,
};

const SHORT_DAY_LABEL: Record<string, string> = {
  "Thứ 2": "T2",
  "Thứ 3": "T3",
  "Thứ 4": "T4",
  "Thứ 5": "T5",
  "Thứ 6": "T6",
  "Thứ 7": "T7",
  "Chủ Nhật": "CN",
};

export interface ParsedTimeRange {
  startMin: number;
  endMin: number;
  startTime: string;
  endTime: string;
  display: string;
  hours: number;
}

export interface ResolvedScheduleEntry {
  day: string;
  startMin: number;
  endMin: number;
  startTime: string;
  endTime: string;
  display: string;
  hours: number;
}

export interface ResolvedFormSchedule {
  entries: ResolvedScheduleEntry[];
  effectiveDays: string[];
  hasExplicitDays: boolean;
  hasExplicitTime: boolean;
  totalSessions: number;
  totalHoursPerWeek: number;
  avgHoursPerSession: number;
  isUniformTime: boolean;
  timeRangeDisplay: string;
}

/**
 * Chuẩn hóa tên Thứ trong tuần: "T3" -> "Thứ 3", "CN" -> "Chủ Nhật"
 */
export function normalizeDayOfWeek(d?: string): string {
  if (!d) return "";
  const s = d.trim().toLowerCase();
  if (s.includes("chủ nhật") || s.includes("chu nhat") || s === "cn") return "Chủ Nhật";
  if (s.includes("thứ 2") || s.includes("thu 2") || s === "t2" || s === "2") return "Thứ 2";
  if (s.includes("thứ 3") || s.includes("thu 3") || s === "t3" || s === "3") return "Thứ 3";
  if (s.includes("thứ 4") || s.includes("thu 4") || s === "t4" || s === "4") return "Thứ 4";
  if (s.includes("thứ 5") || s.includes("thu 5") || s === "t5" || s === "5") return "Thứ 5";
  if (s.includes("thứ 6") || s.includes("thu 6") || s === "t6" || s === "6") return "Thứ 6";
  if (
    s.includes("thứ 7") ||
    s.includes("thu 7") ||
    s === "t7" ||
    s === "7" ||
    s === "s7" ||
    s === "c7"
  ) {
    return "Thứ 7";
  }
  return d.trim();
}

function formatRangeFromMinutes(startMin: number, rawEndMin: number): ParsedTimeRange {
  const safeStart = Math.max(0, Math.min(23 * 60 + 59, Math.round(startMin)));
  let safeEnd = Math.round(rawEndMin);
  if (safeEnd <= safeStart) safeEnd = safeStart + 60;
  safeEnd = Math.min(23 * 60 + 59, safeEnd);

  const sH = Math.floor(safeStart / 60);
  const sM = safeStart % 60;
  const eH = Math.floor(safeEnd / 60);
  const eM = safeEnd % 60;
  const startTime = `${String(sH).padStart(2, "0")}:${String(sM).padStart(2, "0")}`;
  const endTime = `${String(eH).padStart(2, "0")}:${String(eM).padStart(2, "0")}`;
  const hours = Math.max(0.5, Math.round(((safeEnd - safeStart) / 60) * 10) / 10);

  return {
    startMin: safeStart,
    endMin: safeEnd,
    startTime,
    endTime,
    display: `${startTime} - ${endTime}`,
    hours,
  };
}

/**
 * Tách chuỗi lịch nhiều mệnh đề:
 * - "T4 17h-18h | T5 18h-19h30" -> ["T4 17h-18h", "T5 18h-19h30"]
 * - "T4 (17h-18h), T5 (18h-19h30)" -> ["T4 (17h-18h)", "T5 (18h-19h30)"]
 * - "T6 18h-19h30, t7 9h-10h30" -> ["T6 18h-19h30", "t7 9h-10h30"]
 * - Giữ nguyên "T4, T5 (18h-19h30)" thành 1 mệnh đề duy nhất.
 */
export function splitScheduleClauses(raw: string): string[] {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return [];

  const primaryParts = trimmed
    .split(/[|;]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const result: string[] = [];
  for (const part of primaryParts) {
    if (/\)\s*,\s*(?=[A-Za-zÀ-ỹ0-9])/.test(part)) {
      const sub = part
        .split(/\)\s*,\s*(?=[A-Za-zÀ-ỹ0-9])/)
        .map((s, idx, arr) => {
          let res = s.trim();
          if (idx < arr.length - 1 && !res.endsWith(")")) res += ")";
          return res;
        })
        .filter(Boolean);
      result.push(...sub);
      continue;
    }

    if (
      /(?:\d\s*(?:h\d{0,2}|:\d{2}))\s*,\s*(?=(?:Thứ\s*[2-7]|Thu\s*[2-7]|Chủ\s*Nhật|Chu\s*Nhat|CN|T[2-7]|S7|C7)\b)/i.test(
        part
      )
    ) {
      const sub = part
        .split(
          /(?<=\d\s*(?:h\d{0,2}|:\d{2}))\s*,\s*(?=(?:Thứ\s*[2-7]|Thu\s*[2-7]|Chủ\s*Nhật|Chu\s*Nhat|CN|T[2-7]|S7|C7)\b)/i
        )
        .map((s) => s.trim())
        .filter(Boolean);
      result.push(...sub);
      continue;
    }

    result.push(part);
  }

  return result;
}

/**
 * Trích xuất tất cả các Thứ được ghi tường minh trong 1 mệnh đề lịch học.
 * Loại bỏ biểu thức giờ trước khi dò để không nhầm số giờ (17h-18h, 9h-10h30) thành Thứ.
 */
export function extractDaysFromScheduleClause(clause: string): string[] {
  if (!clause) return [];

  // Gỡ các cụm giờ tường minh có 'h', 'giờ', ':' trước để không bắt nhầm chữ số
  const stripped = clause
    .replace(
      /\b\d{1,2}\s*(?:h|giờ|gio|:)\s*\d{0,2}\s*[-–—~tođến]+\s*\d{1,2}(?:\s*(?:h|giờ|gio|:)\s*\d{0,2})?\b/gi,
      " "
    )
    .replace(/\b\d{1,2}\s*[-–—~tođến]+\s*\d{1,2}\s*(?:h|giờ|gio|:)\s*\d{0,2}\b/gi, " ")
    .replace(/\b\d{1,2}\s*(?:h|giờ|gio|:)\s*\d{0,2}\b/gi, " ");

  const picked = new Set<string>();

  // 1. Chuỗi nhiều thứ có tiền tố Thứ / Thu / T: "T2-4-6", "T4, 5", "T4-T5", "Thứ 2, 4, 6"
  const chainRegex =
    /(?:Thứ\s*|Thu\s*|\bT)([2-7])((?:\s*[-_,/&+]\s*(?:Thứ\s*|Thu\s*|T)?[2-7])+)(?!\d)/gi;
  for (const m of stripped.matchAll(chainRegex)) {
    picked.add(`Thứ ${m[1]}`);
    const restDigits = m[2].match(/[2-7]/g) || [];
    for (const d of restDigits) {
      picked.add(`Thứ ${d}`);
    }
  }

  // 2. Các thứ đơn lẻ tường minh
  for (const m of stripped.matchAll(/(?:Thứ|Thu)\s*([2-7])\b/gi)) {
    picked.add(`Thứ ${m[1]}`);
  }
  for (const m of stripped.matchAll(/\bT([2-7])\b/gi)) {
    picked.add(`Thứ ${m[1]}`);
  }
  if (/\b(?:S7|C7)\b/i.test(stripped)) {
    picked.add("Thứ 7");
  }
  if (/(?:Chủ\s*Nhật|Chu\s*Nhat|\bCN\b)/i.test(stripped)) {
    picked.add("Chủ Nhật");
  }

  // 3. Mẫu thứ ngắn quen thuộc không tiền tố ("2-4-6", "3-5-7")
  if (/\b2\s*[-,/]\s*4\s*[-,/]\s*6\b/.test(stripped)) {
    picked.add("Thứ 2");
    picked.add("Thứ 4");
    picked.add("Thứ 6");
  }
  if (/\b3\s*[-,/]\s*5\s*[-,/]\s*7\b/.test(stripped)) {
    picked.add("Thứ 3");
    picked.add("Thứ 5");
    picked.add("Thứ 7");
  }

  return Array.from(picked).sort((a, b) => (DAYS_ORDER_MAP[a] || 99) - (DAYS_ORDER_MAP[b] || 99));
}

/**
 * Trích xuất khoảng thời gian tường minh từ chuỗi văn bản.
 * Hỗ trợ: "18:00 - 19:30", "T4, T5 (18h-19h30)", "Thứ 2-4-6 (17h-18h)", "18h", "18:00".
 * Trả về `null` nếu chuỗi không chứa mốc giờ cụ thể.
 */
export function parseExplicitTimeRangeMinutes(str?: string): ParsedTimeRange | null {
  if (!str) return null;
  const clean = str
    .replace(/(?:Thứ\s*|Thu\s*|\bT)[2-7](?:\s*[-_,/&+]\s*(?:Thứ\s*|Thu\s*|T)?[2-7])+(?!\d)/gi, " ")
    .replace(
      /(?:Thứ\s*[2-7]|Thu\s*[2-7]|Chủ\s*Nhật|Chu\s*Nhat|\bCN\b|\bT[2-7]\b|\bS7\b|\bC7\b)/gi,
      " "
    )
    .replace(/\b(?:2\s*[-,/]\s*4\s*[-,/]\s*6|3\s*[-,/]\s*5\s*[-,/]\s*7)\b/g, " ");

  let sH: number | null = null;
  let sM = 0;
  let eH = 0;
  let eM = 0;

  // 1. Ưu tiên khớp khoảng giờ có ít nhất 1 dấu hiệu giờ ('h', 'giờ', ':') để tránh nhầm dãy số thứ
  const explicitUnitRangeMatch =
    clean.match(
      /(\d{1,2})\s*(?:h\s*(\d{2})?|giờ\s*(\d{2})?|:\s*(\d{2}))\s*[-–—~tođến]+\s*(\d{1,2})(?:\s*(?:h\s*(\d{2})?|giờ\s*(\d{2})?|:\s*(\d{2})))?/i
    ) ||
    clean.match(
      /(\d{1,2})()()()\s*[-–—~tođến]+\s*(\d{1,2})\s*(?:h\s*(\d{2})?|giờ\s*(\d{2})?|:\s*(\d{2}))/i
    );

  if (explicitUnitRangeMatch) {
    const parsedSH = parseInt(explicitUnitRangeMatch[1], 10);
    const parsedSM = parseInt(
      explicitUnitRangeMatch[2] || explicitUnitRangeMatch[3] || explicitUnitRangeMatch[4] || "0",
      10
    );
    let parsedEH = parseInt(explicitUnitRangeMatch[5], 10);
    const parsedEM = parseInt(
      explicitUnitRangeMatch[6] || explicitUnitRangeMatch[7] || explicitUnitRangeMatch[8] || "0",
      10
    );
    if (
      !isNaN(parsedSH) &&
      parsedSH >= 0 &&
      parsedSH <= 23 &&
      parsedSM >= 0 &&
      parsedSM <= 59 &&
      parsedEM >= 0 &&
      parsedEM <= 59
    ) {
      if (!isNaN(parsedEH) && parsedEH < parsedSH && parsedEH <= 5) parsedEH += 12;
      const validEH = !isNaN(parsedEH) && parsedEH <= 23 ? parsedEH : parsedSH + 1;
      sH = parsedSH;
      sM = parsedSM;
      eH = validEH;
      eM = parsedEM;
    }
  } else {
    // 2. Fallback khoảng số trần hợp lệ như "17-18" hoặc "18 - 19"
    const bareRangeMatch = clean.match(/\b(\d{1,2})\s*[-–—~tođến]+\s*(\d{1,2})\b/i);
    if (bareRangeMatch) {
      const parsedSH = parseInt(bareRangeMatch[1], 10);
      let parsedEH = parseInt(bareRangeMatch[2], 10);
      if (!isNaN(parsedSH) && !isNaN(parsedEH) && parsedSH >= 6 && parsedSH <= 22) {
        if (parsedEH < parsedSH && parsedEH <= 5) parsedEH += 12;
        if (parsedEH > parsedSH && parsedEH <= 23) {
          sH = parsedSH;
          sM = 0;
          eH = parsedEH;
          eM = 0;
        }
      }
    } else {
      // 3. Khớp mốc giờ đơn tường minh: "18h", "18h30", "18:00"
      const singleMatch = clean.match(/(\d{1,2})\s*(?:h\s*(\d{2})?|giờ\s*(\d{2})?|:\s*(\d{2}))/i);
      if (singleMatch) {
        const parsedSH = parseInt(singleMatch[1], 10);
        const parsedSM = parseInt(singleMatch[2] || singleMatch[3] || singleMatch[4] || "0", 10);
        if (
          !isNaN(parsedSH) &&
          parsedSH >= 0 &&
          parsedSH <= 23 &&
          parsedSM >= 0 &&
          parsedSM <= 59
        ) {
          sH = parsedSH;
          sM = parsedSM;
          eH = Math.min(23, parsedSH + 1);
          eM = parsedSM;
        }
      }
    }
  }

  if (sH === null) return null;
  return formatRangeFromMinutes(sH * 60 + sM, eH * 60 + eM);
}

export function extractTimeRangeMinutes(str?: string, fallbackHours = 1.5): ParsedTimeRange {
  const parsed = parseExplicitTimeRangeMinutes(str);
  if (parsed) return parsed;
  const durationMin = Math.max(30, Math.round((fallbackHours || 1.5) * 60));
  return formatRangeFromMinutes(18 * 60, 18 * 60 + durationMin);
}

/**
 * Hợp nhất chuỗi `Khung giờ vào lớp mỗi buổi` với danh sách ngày dự phòng (`selectedDays`)
 * thành danh sách ca học chuẩn hóa theo từng ngày để dùng đồng nhất cho:
 * 1) Ma trận thời lượng tự động (`StudentFormModal`)
 * 2) Kiểm tra sĩ số ca lớp thực tế (`checkClassCapacityForSchedule`)
 * 3) Dữ liệu lưu DB (`registered_days`, `sessions_per_week`, `hours_per_week`, `schedule_details_json`)
 */
export function resolveFormScheduleEntries(params: {
  sessionTimeStr?: string;
  fallbackDays?: string[];
  fallbackSessionHours?: number;
}): ResolvedFormSchedule {
  const { sessionTimeStr = "", fallbackDays = [], fallbackSessionHours = 1.5 } = params;
  const normalizedFallbackDays = Array.from(
    new Set(fallbackDays.map((d) => normalizeDayOfWeek(d)).filter(Boolean))
  ).sort((a, b) => (DAYS_ORDER_MAP[a] || 99) - (DAYS_ORDER_MAP[b] || 99));

  const raw = sessionTimeStr.trim();
  const clauses = splitScheduleClauses(raw);
  const wholeParsedTime = parseExplicitTimeRangeMinutes(raw);
  const fallbackRange = wholeParsedTime || extractTimeRangeMinutes("", fallbackSessionHours);

  const parsedClauses = clauses.map((clause) => ({
    days: extractDaysFromScheduleClause(clause),
    time: parseExplicitTimeRangeMinutes(clause),
  }));

  const hasExplicitDays = parsedClauses.some((c) => c.days.length > 0);
  const hasExplicitTime = parsedClauses.some((c) => c.time !== null) || wholeParsedTime !== null;

  const rawEntries: ResolvedScheduleEntry[] = [];

  if (hasExplicitDays) {
    // Ưu tiên mốc giờ của mệnh đề có giờ gần nhất nếu một mệnh đề chỉ liệt kê Thứ
    const firstClauseTime = parsedClauses.find((c) => c.time !== null)?.time || fallbackRange;
    for (const c of parsedClauses) {
      if (c.days.length === 0) continue;
      const range = c.time || firstClauseTime;
      for (const day of c.days) {
        rawEntries.push({
          day,
          startMin: range.startMin,
          endMin: range.endMin,
          startTime: range.startTime,
          endTime: range.endTime,
          display: range.display,
          hours: range.hours,
        });
      }
    }
  } else {
    for (const day of normalizedFallbackDays) {
      rawEntries.push({
        day,
        startMin: fallbackRange.startMin,
        endMin: fallbackRange.endMin,
        startTime: fallbackRange.startTime,
        endTime: fallbackRange.endTime,
        display: fallbackRange.display,
        hours: fallbackRange.hours,
      });
    }
  }

  // Khử trùng lặp theo (day, startTime, endTime) và sắp xếp theo thứ trong tuần -> giờ bắt đầu
  const seen = new Set<string>();
  const entries = rawEntries
    .filter((item) => {
      const key = `${item.day}|${item.startTime}|${item.endTime}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => {
      const dayDiff = (DAYS_ORDER_MAP[a.day] || 99) - (DAYS_ORDER_MAP[b.day] || 99);
      return dayDiff !== 0 ? dayDiff : a.startMin - b.startMin;
    });

  const effectiveDays = Array.from(new Set(entries.map((e) => e.day))).sort(
    (a, b) => (DAYS_ORDER_MAP[a] || 99) - (DAYS_ORDER_MAP[b] || 99)
  );

  const totalSessions = entries.length;
  const totalHoursPerWeek =
    Math.round(entries.reduce((sum, item) => sum + item.hours, 0) * 10) / 10;
  const avgHoursPerSession =
    totalSessions > 0
      ? Math.round((totalHoursPerWeek / totalSessions) * 10) / 10
      : fallbackSessionHours;

  const uniqueDisplays = Array.from(new Set(entries.map((e) => e.display)));
  const isUniformTime = uniqueDisplays.length <= 1;
  const timeRangeDisplay =
    uniqueDisplays.length === 1
      ? uniqueDisplays[0]
      : uniqueDisplays.length > 1
        ? entries
            .map((e) => `${SHORT_DAY_LABEL[e.day] || e.day} ${e.startTime}-${e.endTime}`)
            .join(" • ")
        : fallbackRange.display;

  return {
    entries,
    effectiveDays,
    hasExplicitDays,
    hasExplicitTime,
    totalSessions,
    totalHoursPerWeek,
    avgHoursPerSession,
    isUniformTime,
    timeRangeDisplay,
  };
}
