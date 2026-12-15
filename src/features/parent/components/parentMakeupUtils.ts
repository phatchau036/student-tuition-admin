import { isTimeOverlap, timeToMinutes } from "@/lib/shiftDetection";
import { computePeakConcurrentOccupancy } from "@/lib/studentShiftMatcher";
import type { ParentClassOccupancy, SlotOccupancy } from "./parentTypes";

const FALLBACK_START_CHIPS = ["17:00", "17:30", "18:00", "18:30", "19:00"];

function parseHmMinutes(val?: string): number | null {
  if (!val) return null;
  const match = val.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

export function buildStartTimeChips(
  pickedClass: ParentClassOccupancy | undefined,
  occupancySlots: SlotOccupancy[]
): string[] {
  const ranges: Array<[number, number]> = [];
  if (pickedClass?.shifts && pickedClass.shifts.length > 0) {
    for (const sh of pickedClass.shifts) {
      const s = parseHmMinutes(sh.start_time);
      const e = parseHmMinutes(sh.end_time);
      if (s !== null && e !== null && e > s) ranges.push([s, e]);
    }
  }
  if (ranges.length === 0) {
    for (const sl of occupancySlots) {
      const sRaw = sl.start_time || sl.time_range.split("-")[0]?.trim();
      const eRaw = sl.end_time || sl.time_range.split("-")[1]?.trim();
      const s = parseHmMinutes(sRaw);
      const e = parseHmMinutes(eRaw);
      if (s !== null && e !== null && e > s) ranges.push([s, e]);
    }
  }
  if (ranges.length === 0) return FALLBACK_START_CHIPS;

  const chipSet = new Set<string>();
  for (const [startMin, endMin] of ranges) {
    for (let t = startMin; t < endMin; t += 30) {
      const hh = String(Math.floor(t / 60)).padStart(2, "0");
      const mm = String(t % 60).padStart(2, "0");
      chipSet.add(`${hh}:${mm}`);
    }
  }
  const sorted = Array.from(chipSet).sort().slice(0, 12);
  return sorted.length > 0 ? sorted : FALLBACK_START_CHIPS;
}

export function computeMakeupRangeCapacity(
  pickedClass: ParentClassOccupancy | undefined,
  startTime: string,
  endTime: string,
  occupancySlots: SlotOccupancy[] = [],
  hasClassesOnDay = false
): { overlapCount: number; maxCap: number; remaining: number; isFull: boolean } {
  if (!pickedClass) {
    if (hasClassesOnDay) {
      return { overlapCount: 0, maxCap: 0, remaining: 0, isFull: true };
    }
    const matchingSlots = occupancySlots.filter((sl) => {
      const sRaw = sl.start_time || sl.time_range.split("-")[0]?.trim() || "";
      const eRaw = sl.end_time || sl.time_range.split("-")[1]?.trim() || "";
      return sRaw && eRaw ? isTimeOverlap(startTime, endTime, sRaw, eRaw) : false;
    });
    if (occupancySlots.length > 0 && matchingSlots.length === 0) {
      return { overlapCount: 0, maxCap: 0, remaining: 0, isFull: true };
    }
    if (matchingSlots.length > 0) {
      const peakSlot = matchingSlots.reduce((best, cur) =>
        (cur.remaining_slots ?? 0) < (best.remaining_slots ?? 0) ? cur : best
      );
      const maxCap = peakSlot.max_capacity || 10;
      const overlapCount = peakSlot.total_occupied ?? peakSlot.total_count ?? 0;
      const remaining = Math.max(0, maxCap - overlapCount);
      return {
        overlapCount,
        maxCap,
        remaining,
        isFull: Boolean(peakSlot.is_full) || overlapCount >= maxCap,
      };
    }
    return { overlapCount: 0, maxCap: 15, remaining: 15, isFull: false };
  }
  const reqStartMin = timeToMinutes(startTime);
  const reqEndMin = timeToMinutes(endTime);
  const overlappingShifts = (pickedClass.shifts || []).filter((sh) =>
    isTimeOverlap(startTime, endTime, sh.start_time, sh.end_time)
  );
  if (pickedClass.shifts && pickedClass.shifts.length > 0 && overlappingShifts.length === 0) {
    return {
      overlapCount: pickedClass.student_count || 0,
      maxCap: pickedClass.max_capacity || 15,
      remaining: 0,
      isFull: true,
    };
  }
  const occupancyItems = (pickedClass.students_in_day || [])
    .map((st) => {
      const sMin = timeToMinutes(st.start_time);
      const eMin = timeToMinutes(st.end_time);
      if (eMin <= sMin) return null;
      return { item: { id: st.id }, intervals: [{ startMin: sMin, endMin: eMin }] };
    })
    .filter(
      (x): x is { item: { id: string }; intervals: Array<{ startMin: number; endMin: number }> } =>
        Boolean(x)
    );
  const { peakCount: overlapCount } = computePeakConcurrentOccupancy(
    reqStartMin,
    reqEndMin > reqStartMin ? reqEndMin : reqStartMin + 60,
    occupancyItems
  );
  const activeShift = overlappingShifts[0];
  const shiftMarkedFull = overlappingShifts.some((sh) => Boolean(sh.is_full));
  const maxCap = activeShift?.max_capacity || pickedClass.max_capacity || 15;
  const remaining = shiftMarkedFull ? 0 : Math.max(0, maxCap - overlapCount);
  return {
    overlapCount: shiftMarkedFull ? Math.max(overlapCount, maxCap) : overlapCount,
    maxCap,
    remaining,
    isFull: Boolean(pickedClass.is_full) || shiftMarkedFull || overlapCount >= maxCap,
  };
}
