/**
 * scheduleDetailParser.ts — Bộ phân tích chuẩn hóa chuỗi lịch học tiếng Việt dùng chung
 * cho Client (`StudentFormModal`) và Server (`shiftDetection`, `teacher.service`, `tuition/schedule`).
 *
 * Hỗ trợ các định dạng tự nhiên:
 * - Chỉ giờ: "18:00 - 19:30", "17h-18h", "17h30 - 19h", "18g30 - 20g", "18h den 19h30"
 * - Nhiều thứ chung 1 giờ: "T4, T5 (18h-19h30)", "T4, 5 (18h-19h30)", "T4-5 (18h-19h30)",
 *   "T2-4-6 (17h-18h)", "Thứ 2, 4, 6 (17h-18h)", "T7, CN (9h-10h30)", "ST7, SCN (9h-10h30)"
 * - Nhiều mệnh đề khác giờ theo từng ngày: "T6 18h-19h30, t7 9h-10h30",
 *   "T5 (17h-18h30), ST7 (9h-10h30)", "CT7 (2h-3h30), SCN (9h-10h30)"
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
  hasInvalidTime: boolean;
  invalidTimeReason: string | null;
  totalSessions: number;
  totalHoursPerWeek: number;
  avgHoursPerSession: number;
  isUniformTime: boolean;
  timeRangeDisplay: string;
}

/**
 * Chuẩn hóa tên Thứ trong tuần: "T3" / "ST3" / "CT3" -> "Thứ 3", "CN" / "SCN" / "CCN" -> "Chủ Nhật"
 */
export function normalizeDayOfWeek(d?: string): string {
  if (!d) return "";
  const s = d.trim().toLowerCase();
  if (
    s.includes("chủ nhật") ||
    s.includes("chu nhat") ||
    /^(?:sáng\s*|sang\s*|chiều\s*|chieu\s*|tối\s*|toi\s*)?cn$/.test(s) ||
    /^[sct]cn$/.test(s)
  ) {
    return "Chủ Nhật";
  }
  const numMatch = s.match(/(?:thứ|thu)\s*([2-7])\b/) || s.match(/^(?:[sct]?t|[sc])?([2-7])$/);
  if (numMatch) {
    return `Thứ ${numMatch[1]}`;
  }
  return d.trim();
}

/**
 * Kiểm tra chuỗi ngày cấu hình của lớp/ca (`"Thứ 2"`, `"Thứ 2, Thứ 4"`, `"Tất cả các ngày"`, `"T2-4-6"`)
 * có khớp với `targetDayName` (`"Thứ 2"`..`"Chủ Nhật"`) hay không.
 */
export function doesScheduleDayMatch(rawDay: unknown, targetDayName: string): boolean {
  const target = normalizeDayOfWeek(targetDayName);
  if (!target) return false;
  const text = String(rawDay ?? "").trim();
  if (!text || text === "Tất cả các ngày") return true;
  if (normalizeDayOfWeek(text) === target) return true;
  const extracted = extractDaysFromScheduleClause(text);
  if (extracted.length > 0) return extracted.includes(target);
  return text.split(/[,|;/]+/).some((part) => normalizeDayOfWeek(part) === target);
}

/**
 * Làm sạch dấu phẩy/chấm phẩy thừa ở cuối và ngoặc đóng `)` dư (VD: `"T2,4 (18h30-20h)),"`).
 */
export function sanitizeStudyTimeDetail(raw?: string): string {
  let s = String(raw || "")
    .trim()
    .replace(/[,;|]+$/g, "")
    .trim();
  if (!s) return "";
  let openCount = 0;
  let closeCount = 0;
  for (const ch of s) {
    if (ch === "(") openCount++;
    else if (ch === ")") closeCount++;
  }
  while (closeCount > openCount && s.endsWith(")")) {
    s = s
      .slice(0, -1)
      .replace(/[,;|]+$/g, "")
      .trim();
    closeCount--;
  }
  return s;
}

function formatRangeFromMinutes(startMin: number, rawEndMin: number): ParsedTimeRange {
  const safeStart = Math.max(0, Math.min(23 * 60 + 30, Math.round(startMin)));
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

const DAY_LOOKAHEAD_PATTERN =
  "(?:(?:Sáng|Sang|Chiều|Chieu|Tối|Toi)\\s*)?(?:Thứ\\s*[2-7]|Thu\\s*[2-7]|Chủ\\s*Nhật|Chu\\s*Nhat|[SCT]?CN|[SCT]?T[2-7]|[SC][2-7])\\b";

/**
 * Tách chuỗi lịch nhiều mệnh đề:
 * - "T4 17h-18h | T5 18h-19h30" -> ["T4 17h-18h", "T5 18h-19h30"]
 * - "T4 (17h-18h), T5 (18h-19h30)" -> ["T4 (17h-18h)", "T5 (18h-19h30)"]
 * - "T5 (17h-18h30), ST7 (9h-10h30)" -> ["T5 (17h-18h30)", "ST7 (9h-10h30)"]
 * - "T6 18h-19h30, t7 9h-10h30" -> ["T6 18h-19h30", "t7 9h-10h30"]
 * - Giữ nguyên "T4, T5 (18h-19h30)" hoặc "ST7, SCN (9h-10h30)" thành 1 mệnh đề.
 */
export function splitScheduleClauses(raw: string): string[] {
  const trimmed = sanitizeStudyTimeDetail(raw);
  if (!trimmed) return [];

  const primaryParts = trimmed
    .split(/[|;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const clauseSplitRe = new RegExp(
    `(?<=\\d\\s*(?:(?:h|giờ|gio|g)\\s*\\d{0,2}|:\\s*\\d{1,2}))\\s*,\\s*(?=${DAY_LOOKAHEAD_PATTERN})`,
    "i"
  );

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

    if (clauseSplitRe.test(part)) {
      const sub = part
        .split(clauseSplitRe)
        .map((s) => s.trim())
        .filter(Boolean);
      result.push(...sub);
      continue;
    }

    result.push(part);
  }

  return result;
}

function stripDayTokensForTimeParsing(str: string): string {
  return str
    .replace(
      /(?:(?:Sáng|Sang|Chiều|Chieu|Tối|Toi)\s*)?(?:Thứ\s*|Thu\s*|\b[SCT]?T|\b[SC])[2-7](?:\s*[-_,/&+]\s*(?:(?:Sáng|Sang|Chiều|Chieu|Tối|Toi)\s*)?(?:Thứ\s*|Thu\s*|[SCT]?T|[SC])?(?:[2-7]|CN))+(?!\d)/gi,
      " "
    )
    .replace(
      /(?:(?:Sáng|Sang|Chiều|Chieu|Tối|Toi)\s*)?(?:Thứ\s*[2-7]|Thu\s*[2-7]|Chủ\s*Nhật|Chu\s*Nhat|\b[SCT]?CN\b|\b[SCT]?T[2-7]\b|\b[SC][2-7]\b)/gi,
      " "
    )
    .replace(/\b(?:2\s*[-,/]\s*4\s*[-,/]\s*6|3\s*[-,/]\s*5\s*[-,/]\s*7)\b/g, " ");
}

/**
 * Trích xuất tất cả các Thứ được ghi tường minh trong 1 mệnh đề lịch học.
 * Hỗ trợ T2..T7, Thứ 2..7, CN, Chủ Nhật, ST2..ST7, CT2..CT7, TT2..TT7, S2..S7, C2..C7, SCN, CCN, TCN.
 */
export function extractDaysFromScheduleClause(clause: string): string[] {
  if (!clause) return [];

  const stripped = clause
    .replace(
      /(?<!\d)\d+\s*(?:h|giờ|gio|g|:)\s*\d*(?:\s*(?:[-–—~]+|\bto\b|\bđến\b|\bden\b)\s*\d+(?:\s*(?:h|giờ|gio|g|:)\s*\d*)?)?/gi,
      " "
    )
    .replace(
      /(?<!\d)\d+\s*(?:[-–—~]+|\bto\b|\bđến\b|\bden\b)\s*\d+\s*(?:h|giờ|gio|g|:)\s*\d*/gi,
      " "
    );

  const picked = new Set<string>();

  // 1. Chuỗi nhiều thứ nối tiếp: "T2-4-6", "T4, 5", "ST7, SCN", "Thứ 2, 4, CN"
  const chainRegex =
    /(?:(?:Sáng|Sang|Chiều|Chieu|Tối|Toi)\s*)?(?:Thứ\s*|Thu\s*|\b[SCT]?T|\b[SC])([2-7])((?:\s*[-_,/&+]\s*(?:(?:Sáng|Sang|Chiều|Chieu|Tối|Toi)\s*)?(?:Thứ\s*|Thu\s*|[SCT]?T|[SC])?(?:[2-7]|CN))+)(?!\d)/gi;
  for (const m of stripped.matchAll(chainRegex)) {
    picked.add(`Thứ ${m[1]}`);
    const restTokens = m[2].match(/CN|[2-7]/gi) || [];
    for (const tok of restTokens) {
      if (tok.toUpperCase() === "CN") picked.add("Chủ Nhật");
      else picked.add(`Thứ ${tok}`);
    }
  }

  // 2. Các thứ đơn lẻ tường minh
  for (const m of stripped.matchAll(/(?:Thứ|Thu)\s*([2-7])\b/gi)) {
    picked.add(`Thứ ${m[1]}`);
  }
  for (const m of stripped.matchAll(/\b(?:[SCT]?T|[SC])([2-7])\b/gi)) {
    picked.add(`Thứ ${m[1]}`);
  }
  if (/(?:Chủ\s*Nhật|Chu\s*Nhat|\b[SCT]?CN\b)/i.test(stripped)) {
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

const TIME_RANGE_SEP = "(?:\\s*(?:[-–—~]+|\\bto\\b|\\bđến\\b|\\bden\\b)\\s*)";
const EXPLICIT_UNIT_FIRST_RE = new RegExp(
  `(?<!\\d)(\\d+)\\s*(?:(?:h|giờ|gio|g)\\s*(\\d+)?|:\\s*(\\d+))(?!\\d)${TIME_RANGE_SEP}(\\d+)(?:\\s*(?:(?:h|giờ|gio|g)\\s*(\\d+)?|:\\s*(\\d+)))?(?!\\d)`,
  "i"
);
const EXPLICIT_UNIT_SECOND_RE = new RegExp(
  `(?<!\\d)(\\d+)(?!\\d)${TIME_RANGE_SEP}(\\d+)\\s*(?:(?:h|giờ|gio|g)\\s*(\\d+)?|:\\s*(\\d+))(?!\\d)`,
  "i"
);
const BARE_RANGE_RE = new RegExp(`(?<!\\d)(\\d+)(?!\\d)${TIME_RANGE_SEP}(\\d+)(?!\\d)`, "i");
const SINGLE_TIME_RE = /(?<!\d)(\d+)\s*(?:(?:h|giờ|gio|g)\s*(\d+)?|:\s*(\d+))(?!\d)/i;

function hasAfternoonEveningHint(str: string): boolean {
  return /\b(?:CT[2-7]|C[2-7]|CCN|TT[2-7]|TCN|Chiều|Chieu|Tối|Toi)\b/i.test(str);
}

/**
 * Kiểm tra chuỗi lịch có chứa biểu thức giờ bị lỗi (VD: `177h30`, `18h75`, `19h-18h`, `17h-25h`) không.
 * Trả về thông báo lỗi tiếng Việt nếu phát hiện lỗi, hoặc `null` nếu hợp lệ.
 */
export function detectInvalidScheduleTime(str?: string): string | null {
  if (!str || !str.trim()) return null;
  const clauses = splitScheduleClauses(str);
  for (const clause of clauses) {
    const clean = stripDayTokensForTimeParsing(clause);
    const pmHint = hasAfternoonEveningHint(clause);
    const m1 = clean.match(EXPLICIT_UNIT_FIRST_RE);
    if (m1) {
      let sh = parseInt(m1[1], 10);
      const sm = parseInt(m1[2] || m1[3] || "0", 10);
      let eh = parseInt(m1[4], 10);
      const em = parseInt(m1[5] || m1[6] || "0", 10);
      if (sh > 23 || eh > 23 || sm > 59 || em > 59) {
        return `Giờ hoặc phút không hợp lệ trong "${clause}" (phải nằm trong 00:00 - 23:59)!`;
      }
      if (pmHint && sh >= 1 && sh <= 6) sh += 12;
      if (eh < sh && eh <= 7) eh += 12;
      if (eh * 60 + em <= sh * 60 + sm) {
        return `Giờ kết thúc phải lớn hơn giờ bắt đầu trong "${clause}"!`;
      }
      continue;
    }
    const m2 = clean.match(EXPLICIT_UNIT_SECOND_RE);
    if (m2) {
      let sh = parseInt(m2[1], 10);
      let eh = parseInt(m2[2], 10);
      const em = parseInt(m2[3] || m2[4] || "0", 10);
      if (sh > 23 || eh > 23 || em > 59) {
        return `Giờ hoặc phút không hợp lệ trong "${clause}" (phải nằm trong 00:00 - 23:59)!`;
      }
      if (pmHint && sh >= 1 && sh <= 6) sh += 12;
      if (eh < sh && eh <= 7) eh += 12;
      if (eh * 60 + em <= sh * 60) {
        return `Giờ kết thúc phải lớn hơn giờ bắt đầu trong "${clause}"!`;
      }
      continue;
    }
    const mSingle = clean.match(SINGLE_TIME_RE);
    if (mSingle) {
      const sh = parseInt(mSingle[1], 10);
      const sm = parseInt(mSingle[2] || mSingle[3] || "0", 10);
      if (sh > 23 || sm > 59) {
        return `Giờ hoặc phút không hợp lệ trong "${clause}" (phải nằm trong 00:00 - 23:59)!`;
      }
    }
  }
  return null;
}

/**
 * Trích xuất khoảng thời gian tường minh từ chuỗi văn bản.
 * Trả về `null` nếu chuỗi không chứa mốc giờ hợp lệ.
 */
export function parseExplicitTimeRangeMinutes(str?: string): ParsedTimeRange | null {
  if (!str) return null;
  const pmHint = hasAfternoonEveningHint(str);
  const clean = stripDayTokensForTimeParsing(str);

  let sH: number | null = null;
  let sM = 0;
  let eH = 0;
  let eM = 0;

  const m1 = clean.match(EXPLICIT_UNIT_FIRST_RE);
  const m2 = !m1 ? clean.match(EXPLICIT_UNIT_SECOND_RE) : null;

  if (m1) {
    let parsedSH = parseInt(m1[1], 10);
    const parsedSM = parseInt(m1[2] || m1[3] || "0", 10);
    let parsedEH = parseInt(m1[4], 10);
    const parsedEM = parseInt(m1[5] || m1[6] || "0", 10);
    if (parsedSH <= 23 && parsedEH <= 23 && parsedSM <= 59 && parsedEM <= 59) {
      if (pmHint && parsedSH >= 1 && parsedSH <= 6) parsedSH += 12;
      if (parsedEH < parsedSH && parsedEH <= 7) parsedEH += 12;
      if (parsedEH * 60 + parsedEM > parsedSH * 60 + parsedSM) {
        sH = parsedSH;
        sM = parsedSM;
        eH = parsedEH;
        eM = parsedEM;
      }
    }
  } else if (m2) {
    let parsedSH = parseInt(m2[1], 10);
    let parsedEH = parseInt(m2[2], 10);
    const parsedEM = parseInt(m2[3] || m2[4] || "0", 10);
    if (parsedSH <= 23 && parsedEH <= 23 && parsedEM <= 59) {
      if (pmHint && parsedSH >= 1 && parsedSH <= 6) parsedSH += 12;
      if (parsedEH < parsedSH && parsedEH <= 7) parsedEH += 12;
      if (parsedEH * 60 + parsedEM > parsedSH * 60) {
        sH = parsedSH;
        sM = 0;
        eH = parsedEH;
        eM = parsedEM;
      }
    }
  } else {
    const bareMatch = clean.match(BARE_RANGE_RE);
    if (bareMatch) {
      let parsedSH = parseInt(bareMatch[1], 10);
      let parsedEH = parseInt(bareMatch[2], 10);
      if (pmHint && parsedSH >= 1 && parsedSH <= 6) parsedSH += 12;
      if (parsedSH >= 6 && parsedSH <= 22) {
        if (parsedEH < parsedSH && parsedEH <= 7) parsedEH += 12;
        if (parsedEH > parsedSH && parsedEH <= 23) {
          sH = parsedSH;
          sM = 0;
          eH = parsedEH;
          eM = 0;
        }
      }
    } else {
      const singleMatch = clean.match(SINGLE_TIME_RE);
      if (singleMatch) {
        let parsedSH = parseInt(singleMatch[1], 10);
        const parsedSM = parseInt(singleMatch[2] || singleMatch[3] || "0", 10);
        if (parsedSH <= 23 && parsedSM <= 59) {
          if (pmHint && parsedSH >= 1 && parsedSH <= 6) parsedSH += 12;
          sH = parsedSH;
          sM = parsedSM;
          const endTotal = Math.min(23 * 60 + 59, parsedSH * 60 + parsedSM + 60);
          eH = Math.floor(endTotal / 60);
          eM = endTotal % 60;
        }
      }
    }
  }

  if (sH === null) return null;
  return formatRangeFromMinutes(sH * 60 + sM, eH * 60 + eM);
}

export function extractTimeRangeMinutes(
  str?: string,
  fallbackHours = 1.5,
  defaultStartHour = 18
): ParsedTimeRange {
  const parsed = parseExplicitTimeRangeMinutes(str);
  if (parsed) return parsed;
  const durationMin = Math.max(30, Math.round((fallbackHours || 1.5) * 60));
  const startMin = Math.max(0, Math.min(22, defaultStartHour)) * 60;
  return formatRangeFromMinutes(startMin, startMin + durationMin);
}

/**
 * Hợp nhất chuỗi `Khung giờ vào lớp mỗi buổi` với danh sách ngày dự phòng (`selectedDays`)
 * thành danh sách ca học chuẩn hóa theo từng ngày.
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

  const raw = sanitizeStudyTimeDetail(sessionTimeStr);
  const invalidTimeReason = detectInvalidScheduleTime(raw);
  const clauses = splitScheduleClauses(raw);
  const wholeParsedTime = parseExplicitTimeRangeMinutes(raw);

  const parsedClauses = clauses.map((clause) => ({
    days: extractDaysFromScheduleClause(clause),
    time: parseExplicitTimeRangeMinutes(clause),
  }));

  const hasExplicitDays = parsedClauses.some((c) => c.days.length > 0);
  const hasExplicitTime = parsedClauses.some((c) => c.time !== null) || wholeParsedTime !== null;

  const rawEntries: ResolvedScheduleEntry[] = [];

  if (hasExplicitDays) {
    const firstExplicitTime = parsedClauses.find((c) => c.time !== null)?.time || wholeParsedTime;
    for (const c of parsedClauses) {
      if (c.days.length === 0) continue;
      for (const day of c.days) {
        const isWeekend = day === "Thứ 7" || day === "Chủ Nhật";
        const range =
          c.time ||
          firstExplicitTime ||
          extractTimeRangeMinutes("", fallbackSessionHours, isWeekend ? 9 : 18);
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
      const isWeekend = day === "Thứ 7" || day === "Chủ Nhật";
      const range =
        wholeParsedTime || extractTimeRangeMinutes("", fallbackSessionHours, isWeekend ? 9 : 18);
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
  const fallbackDisplay =
    wholeParsedTime?.display || extractTimeRangeMinutes("", fallbackSessionHours).display;
  const timeRangeDisplay =
    uniqueDisplays.length === 1
      ? uniqueDisplays[0]
      : uniqueDisplays.length > 1
        ? entries
            .map((e) => `${SHORT_DAY_LABEL[e.day] || e.day} ${e.startTime}-${e.endTime}`)
            .join(" • ")
        : fallbackDisplay;

  return {
    entries,
    effectiveDays,
    hasExplicitDays,
    hasExplicitTime,
    hasInvalidTime: Boolean(invalidTimeReason),
    invalidTimeReason,
    totalSessions,
    totalHoursPerWeek,
    avgHoursPerSession,
    isUniformTime,
    timeRangeDisplay,
  };
}
