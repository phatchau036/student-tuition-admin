/**
 * classes-occupancy.service.ts - Tang nghiep vu & truy cap du lieu cho endpoint tuong ung.
 *
 * Toan bo truy van SQL cua endpoint nam tai day. Cac file route handler
 * chi con lop chuyen tiep mong (nhan Request -> goi handler -> tra Response).
 *
 * Tu dong tach tu route handler trong Giai doan 2.
 */
import { NextResponse } from "next/server";
import { getDb, initDb } from "@/lib/db";
import { isDayInSlot, getDayNameVi, timeToMinutes } from "@/lib/tuition";
import { isTimeOverlap } from "@/lib/shiftDetection";
import { getSchoolSettings } from "@/server/settings/schoolSettings";
import {
  getAdminFromRequest,
  getParentFromRequest,
  resolveSchoolIdByHost,
  resolveSchoolScopeForAdmin,
} from "@/lib/authHelper";
import { doesScheduleDayMatch, parseExplicitTimeRangeMinutes } from "@/lib/scheduleDetailParser";
import {
  computePeakConcurrentOccupancy,
  getStudentShiftIntervalsOnDay,
} from "@/lib/studentShiftMatcher";
import { createLogger } from "@/lib/logger";
import type { DbRow } from "@/lib/types";

const log = createLogger("api/classes/occupancy");

// Trích xuất giờ bắt đầu và kết thúc học trong ngày của học sinh theo đúng Thứ (dùng studentShiftMatcher SSOT)
function getStudentStudyTimeForDay(
  st: DbRow,
  dayName: string,
  targetClassId?: string
): { start_time: string; end_time: string } {
  const { intervals } = getStudentShiftIntervalsOnDay(
    {
      class_id: st.class_id ? String(st.class_id) : "",
      registered_days: String(st.registered_days || ""),
      study_time_detail: String(st.study_time_detail || ""),
      schedule_details_json: String(st.schedule_details_json || "[]"),
    },
    dayName,
    0,
    24 * 60,
    { fallbackToDefaultShift: true, targetClassId }
  );
  if (intervals.length > 0) {
    const first = intervals[0];
    const fmt = (m: number) =>
      `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
    return { start_time: fmt(first.startMin), end_time: fmt(first.endMin) };
  }
  return { start_time: "", end_time: "" };
}

function getMakeupTimeRange(mk: DbRow): {
  startMin: number;
  endMin: number;
  startTime: string;
  endTime: string;
} {
  const mkStart = String(
    mk.makeup_start_time ||
      (mk.makeup_time ? String(mk.makeup_time).split("-")[0]?.trim() : "") ||
      ""
  );
  const mkEnd = String(
    mk.makeup_end_time || (mk.makeup_time ? String(mk.makeup_time).split("-")[1]?.trim() : "") || ""
  );
  const parsed = parseExplicitTimeRangeMinutes(
    mkStart && mkEnd ? `${mkStart} - ${mkEnd}` : String(mk.makeup_time || "")
  );
  if (parsed) {
    return {
      startMin: parsed.startMin,
      endMin: parsed.endMin,
      startTime: parsed.startTime,
      endTime: parsed.endTime,
    };
  }
  return { startMin: 18 * 60, endMin: 19 * 60, startTime: "18:00", endTime: "19:00" };
}

export async function handleClassesOccupancyGet(req: Request) {
  let dateStr = "";
  let requestedSchoolId = "";
  try {
    const { searchParams } = new URL(req.url);
    dateStr = searchParams.get("date") || "";
    requestedSchoolId = searchParams.get("school_id")?.trim() || "";
  } catch {
    return NextResponse.json({ success: true, data: { slots: [] } });
  }

  if (!dateStr) {
    return NextResponse.json({ success: true, data: { slots: [] } });
  }

  try {
    await initDb();
    const db = getDb();

    const dayName = getDayNameVi(dateStr); // e.g. "Thứ 2", "Thứ 7", "Chủ Nhật"

    const admin = await getAdminFromRequest(req);
    const parent = admin ? null : await getParentFromRequest(req);
    const rawHost = req.headers.get("x-forwarded-host") || req.headers.get("host") || "";
    const domainSchoolId = await resolveSchoolIdByHost(rawHost);

    let schoolId = domainSchoolId || "school-default";
    if (admin) {
      schoolId = await resolveSchoolScopeForAdmin(req, admin);
    } else if (parent) {
      schoolId = parent.school_id;
      if (
        requestedSchoolId &&
        requestedSchoolId !== parent.school_id &&
        parent.student_ids.length > 0
      ) {
        const ph = parent.student_ids.map(() => "?").join(",");
        const checkChild = await db.execute({
          sql: `SELECT 1 FROM students WHERE id IN (${ph}) AND school_id = ? LIMIT 1`,
          args: [...parent.student_ids, requestedSchoolId],
        });
        if (checkChild.rows.length > 0) {
          schoolId = requestedSchoolId;
        }
      }
    }

    // 1. Get per-school threshold & max capacity + capacity_mode (cô lập theo school_id)
    const isDefaultSchool = !schoolId || schoolId === "school-default";
    const [schoolCfg, capModeRes] = await Promise.all([
      getSchoolSettings(schoolId),
      db.execute({
        sql: "SELECT key, value FROM settings WHERE key IN (?, 'capacity_mode')",
        args: [isDefaultSchool ? "capacity_mode" : `school:${schoolId}:capacity_mode`],
      }),
    ]);
    const capModeMap = new Map(capModeRes.rows.map((r) => [String(r.key), String(r.value || "")]));
    const defaultMaxCapacity = schoolCfg.max_students_per_slot || 10;
    const thresholdPercent = schoolCfg.crowded_threshold_percent || 80;
    const capacityMode =
      (!isDefaultSchool ? capModeMap.get(`school:${schoolId}:capacity_mode`) : undefined) ||
      capModeMap.get("capacity_mode") ||
      "by_slot"; // "by_slot" hoặc "by_teacher"

    // 2. Get active time slots for this school
    const slotsRes = await db.execute({
      sql: "SELECT * FROM time_slots WHERE is_active = 1 AND (school_id = ? OR (? = 'school-default' AND (school_id IS NULL OR school_id = '' OR school_id = 'school-default'))) ORDER BY start_time ASC",
      args: [schoolId, schoolId],
    });

    // 3. Get all teachers with their assigned slots and working shifts for this school
    const teachersRes = await db.execute({
      sql: "SELECT * FROM teachers WHERE is_active = 1 AND (school_id = ? OR (? = 'school-default' AND (school_id IS NULL OR school_id = '' OR school_id = 'school-default')))",
      args: [schoolId, schoolId],
    });

    // 4. Get all active studying students (không tính học sinh đã nghỉ hoặc đang bảo lưu vào sĩ số ca thực tế)
    const studentsRes = await db.execute({
      sql: "SELECT id, name, class_id, time_slot_id, teacher_id, registered_days, study_time_detail, schedule_details_json, status FROM students WHERE (school_id = ? OR (? = 'school-default' AND (school_id IS NULL OR school_id = '' OR school_id = 'school-default'))) AND (status IS NULL OR status = '' OR status = 'studying')",
      args: [schoolId, schoolId],
    });

    // 5. Get all scheduled makeup classes on this date with times
    const makeupsRes = await db.execute({
      sql: `SELECT m.id, m.student_id, m.makeup_slot_id, m.makeup_teacher_id, m.makeup_time, m.makeup_start_time, m.makeup_end_time, m.class_id, s.name as student_name 
            FROM makeup_classes m
            JOIN students s ON m.student_id = s.id
            WHERE m.makeup_date = ? AND m.status IN ('scheduled', 'completed') AND (s.school_id = ? OR (? = 'school-default' AND (s.school_id IS NULL OR s.school_id = '' OR s.school_id = 'school-default')))`,
      args: [dateStr, schoolId, schoolId],
    });

    // 6. Get all active classes for this school
    const classesRes = await db.execute({
      sql: `SELECT c.*, sub.name as subject_name 
            FROM classes c 
            LEFT JOIN subjects sub ON c.subject_id = sub.id
            WHERE (c.school_id = ? OR (? = 'school-default' AND (c.school_id IS NULL OR c.school_id = '' OR c.school_id = 'school-default')))
              AND (c.status = 'active' OR c.status IS NULL OR c.status = '')
            ORDER BY c.name ASC`,
      args: [schoolId, schoolId],
    });

    // Map teacher id to name
    const teacherNameMap: Record<string, string> = {};
    for (const tc of teachersRes.rows) {
      teacherNameMap[String(tc.id)] = String(tc.name);
    }

    // Process classes operating on this day (dayName)
    const classesOccupancy: DbRow[] = [];
    for (const cRow of classesRes.rows) {
      const cId = String(cRow.id);
      let schedList: DbRow[] = [];
      try {
        if (cRow.schedule_json) schedList = JSON.parse(String(cRow.schedule_json));
      } catch (err) {
        log.debug("Bỏ qua lỗi không ảnh hưởng luồng chính (route)", { error: err });
      }

      // Lớp có mở cửa vào Thứ này không?
      const matchingSchedOnDay = schedList.filter(
        (sc) =>
          !sc.day || sc.day === "Tất cả các ngày" || doesScheduleDayMatch(String(sc.day), dayName)
      );
      if (matchingSchedOnDay.length === 0 && schedList.length > 0) continue;

      let assignList: DbRow[] = [];
      try {
        if (cRow.teacher_assignments_json)
          assignList = JSON.parse(String(cRow.teacher_assignments_json));
      } catch (err) {
        log.debug("Bỏ qua lỗi không ảnh hưởng luồng chính (route)", { error: err });
      }

      // Lọc các ca phân công của giáo viên trong ngày này; nếu lớp chỉ cấu hình schedule_json + GV chủ nhiệm thì tổng hợp từ schedule_json
      const rawShiftsOnDay = assignList.filter((a) => {
        if (!a.day || a.day === "Tất cả các ngày") return true;
        return doesScheduleDayMatch(String(a.day), dayName);
      });
      const shiftsOnDay: DbRow[] =
        rawShiftsOnDay.length > 0
          ? rawShiftsOnDay
          : matchingSchedOnDay.map((sc) => ({
              teacher_id: cRow.teacher_id ? String(cRow.teacher_id) : "",
              start_time: sc.start_time || "17:00",
              end_time: sc.end_time || "20:00",
              role: "Đứng lớp",
            }));

      // Học sinh chính khóa có lịch vào ngày này tại đúng lớp cId (hỗ trợ ghi đè lớp theo buổi)
      const classStudentsWithIntervals = studentsRes.rows
        .map((st: DbRow) => {
          const { intervals } = getStudentShiftIntervalsOnDay(
            {
              class_id: st.class_id ? String(st.class_id) : "",
              registered_days: String(st.registered_days || ""),
              study_time_detail: String(st.study_time_detail || ""),
              schedule_details_json: String(st.schedule_details_json || "[]"),
            },
            dayName,
            0,
            24 * 60,
            { fallbackToDefaultShift: true, targetClassId: cId }
          );
          return { st, intervals };
        })
        .filter((x) => x.intervals.length > 0);
      const classStudentsOnDay = classStudentsWithIntervals.map((x) => x.st);

      // Học sinh học bù được xếp vào lớp này vào ngày này
      const classMakeupsOnDay = makeupsRes.rows.filter(
        (mk: DbRow) => String(mk.class_id || "") === cId
      );

      const allOccupancyItems = [
        ...classStudentsWithIntervals.map(({ st, intervals }) => ({
          item: { id: `reg-${st.id}` },
          intervals,
        })),
        ...classMakeupsOnDay.map((mk: DbRow) => {
          const r = getMakeupTimeRange(mk);
          return {
            item: { id: `mk-${mk.id}` },
            intervals: [{ startMin: r.startMin, endMin: r.endMin }],
          };
        }),
      ];

      const maxCap = Number(cRow.max_students || 15);

      // Tính toán sĩ số đồng thời cực đại (sweep-line) cho từng Ca của Giáo viên trong lớp
      const calculatedShifts = shiftsOnDay.map((sh) => {
        const shStart = sh.start_time || "17:00";
        const shEnd = sh.end_time || "20:00";
        const shStartMin = timeToMinutes(shStart);
        const shEndMin = timeToMinutes(shEnd);

        const { peakCount: shiftOccupied } = computePeakConcurrentOccupancy(
          shStartMin,
          shEndMin,
          allOccupancyItems
        );
        const shiftMax = maxCap;
        const shiftRemaining = Math.max(0, shiftMax - shiftOccupied);

        return {
          teacher_id: sh.teacher_id,
          teacher_name: teacherNameMap[sh.teacher_id] || sh.teacher_name || "Giáo viên",
          start_time: shStart,
          end_time: shEnd,
          role: sh.role || "",
          student_count: shiftOccupied,
          max_capacity: shiftMax,
          remaining_slots: shiftRemaining,
          is_full: shiftOccupied >= shiftMax,
        };
      });

      // Sĩ số cấp lớp: dùng đỉnh đồng thời theo khung giờ mở cửa (KHÔNG cộng dồn HS cả ngày không ngồi chung)
      // Lớp chỉ bị đánh dấu is_full = true khi TẤT CẢ các ca trong ngày đều đầy (hoặc không có ca nào trống)
      const { peakCount: peakClassOccupied } = computePeakConcurrentOccupancy(
        0,
        24 * 60,
        allOccupancyItems
      );
      const classIsFull =
        calculatedShifts.length > 0
          ? calculatedShifts.every((s) => s.is_full)
          : peakClassOccupied >= maxCap;
      const effectiveOccupied =
        calculatedShifts.length > 0
          ? Math.min(...calculatedShifts.map((s) => s.student_count))
          : peakClassOccupied;
      const remaining = Math.max(0, maxCap - effectiveOccupied);
      const classOccupancyRate = maxCap > 0 ? Math.round((effectiveOccupied / maxCap) * 100) : 0;
      const classIsCrowded = classOccupancyRate >= thresholdPercent && !classIsFull;

      // Danh sách học sinh trong ngày (ẩn danh tên & ID khi không phải Admin để bảo vệ PII)
      const studentsInDay: Array<{
        id: string;
        name: string;
        start_time: string;
        end_time: string;
        kind: "regular" | "makeup";
      }> = [
        ...classStudentsOnDay.map((st: DbRow, idx: number) => {
          const { start_time, end_time } = getStudentStudyTimeForDay(st, dayName, cId);
          return {
            id: admin ? String(st.id) : `anon-reg-${idx}`,
            name: admin ? String(st.name) : "",
            start_time: start_time || "17:00",
            end_time: end_time || "20:00",
            kind: "regular" as const,
          };
        }),
        ...classMakeupsOnDay.map((mk: DbRow, idx: number) => {
          const mkStart = String(
            mk.makeup_start_time ||
              (mk.makeup_time ? String(mk.makeup_time).split("-")[0]?.trim() : "") ||
              "18:00"
          );
          const mkEnd = String(
            mk.makeup_end_time ||
              (mk.makeup_time ? String(mk.makeup_time).split("-")[1]?.trim() : "") ||
              "19:00"
          );
          return {
            id: admin ? String(mk.student_id) : `anon-mk-${idx}`,
            name: admin ? String(mk.student_name || "Học sinh bù") : "",
            start_time: mkStart,
            end_time: mkEnd,
            kind: "makeup" as const,
          };
        }),
      ];

      classesOccupancy.push({
        class_id: cId,
        class_name: String(cRow.name),
        subject_name: String(cRow.subject_name || "Piano"),
        room: String(cRow.room || ""),
        max_capacity: maxCap,
        student_count: effectiveOccupied,
        remaining_slots: remaining,
        occupancy_rate: classOccupancyRate,
        is_crowded: classIsCrowded,
        is_full: classIsFull,
        shifts: calculatedShifts,
        students_in_day: studentsInDay,
      });
    }

    const slotsOccupancy = slotsRes.rows.map((slot) => {
      const slotId = String(slot.id);
      const slotDays = String(slot.days || "");
      const slotStartTime = String(slot.start_time || "17:00");
      const slotEndTime = String(slot.end_time || "20:00");

      // Check if this time slot operates on this day of week using robust day-in-slot parser
      const isDaySupported = isDayInSlot(dayName, {
        days: slotDays,
        from_day: String(slot.from_day || ""),
        to_day: String(slot.to_day || ""),
      });

      let slotMax = Number(slot.max_students || defaultMaxCapacity);

      // 1. Tính tổng sức chứa của các Lớp học mở cửa trong khung giờ này
      const classesInThisSlot = classesRes.rows.filter((cRow) => {
        let schedList: DbRow[] = [];
        try {
          if (cRow.schedule_json) schedList = JSON.parse(String(cRow.schedule_json));
        } catch (err) {
          log.debug("Bỏ qua lỗi không ảnh hưởng luồng chính (route)", { error: err });
        }
        const dayMatch = schedList.some(
          (sc) =>
            !sc.day || sc.day === "Tất cả các ngày" || doesScheduleDayMatch(String(sc.day), dayName)
        );
        if (!dayMatch && schedList.length > 0) return false;
        if (schedList.length === 0) return true;
        return schedList.some((sc) => {
          if (
            sc.day &&
            sc.day !== "Tất cả các ngày" &&
            !doesScheduleDayMatch(String(sc.day), dayName)
          )
            return false;
          const cStart = sc.start_time || "17:00";
          const cEnd = sc.end_time || "20:00";
          return isTimeOverlap(cStart, cEnd, slotStartTime, slotEndTime);
        });
      });

      const totalClassCapacity = classesInThisSlot.reduce(
        (sum, cRow) => sum + Number(cRow.max_students || defaultMaxCapacity),
        0
      );

      // 2. Nếu tính theo giáo viên: Tính tổng capacity của các giáo viên đứng lớp trong ca này
      // (bao gồm cả phân công từ lớp học teacher_assignments_json và phân công trực tiếp ở bảng teachers)
      if (capacityMode === "by_teacher") {
        let teacherCapacityTotal = 0;
        const countedTeacherIds = new Set<string>();

        // Thêm các giáo viên được phân công ca trong các Lớp học mở vào khung giờ này
        for (const cRow of classesInThisSlot) {
          let assignList: DbRow[] = [];
          try {
            if (cRow.teacher_assignments_json)
              assignList = JSON.parse(String(cRow.teacher_assignments_json));
          } catch (err) {
            log.debug("Bỏ qua lỗi không ảnh hưởng luồng chính (route)", { error: err });
          }
          for (const a of assignList) {
            if (
              !a.day ||
              a.day === "Tất cả các ngày" ||
              doesScheduleDayMatch(String(a.day), dayName)
            ) {
              const aStart = a.start_time || "17:00";
              const aEnd = a.end_time || "20:00";
              if (isTimeOverlap(aStart, aEnd, slotStartTime, slotEndTime) && a.teacher_id) {
                const tid = String(a.teacher_id);
                if (!countedTeacherIds.has(tid)) {
                  countedTeacherIds.add(tid);
                  const tc = teachersRes.rows.find((t) => String(t.id) === tid);
                  teacherCapacityTotal += Number(tc?.max_students || defaultMaxCapacity);
                }
              }
            }
          }
        }

        // Thêm các giáo viên có ca làm trực tiếp trong bảng teachers
        for (const tc of teachersRes.rows) {
          const tid = String(tc.id);
          if (countedTeacherIds.has(tid)) continue;

          let assignedSlots: string[] = [];
          try {
            if (tc.assigned_slot_ids) {
              const parsed = JSON.parse(String(tc.assigned_slot_ids));
              if (Array.isArray(parsed)) assignedSlots = parsed;
            }
          } catch (err) {
            log.debug("Bỏ qua lỗi không ảnh hưởng luồng chính (route)", { error: err });
          }

          let shifts: DbRow[] = [];
          try {
            if (tc.working_shifts_json) {
              const parsed = JSON.parse(String(tc.working_shifts_json));
              if (Array.isArray(parsed)) shifts = parsed;
            }
          } catch (err) {
            log.debug("Bỏ qua lỗi không ảnh hưởng luồng chính (route)", { error: err });
          }

          const worksOnThisDayAndSlot =
            (assignedSlots.includes(slotId) && isDaySupported) ||
            shifts.some(
              (s: DbRow) =>
                s.day === dayName &&
                isTimeOverlap(
                  String(s.start_time || "00:00"),
                  String(s.end_time || "23:59"),
                  slotStartTime,
                  slotEndTime
                )
            );

          if (worksOnThisDayAndSlot) {
            countedTeacherIds.add(tid);
            teacherCapacityTotal += Number(tc.max_students || defaultMaxCapacity);
          }
        }

        if (teacherCapacityTotal > 0) {
          slotMax = teacherCapacityTotal;
        }
      }

      // Ưu tiên sức chứa theo tổng các lớp mở cửa nếu có lớp được tạo
      if (totalClassCapacity > 0) {
        slotMax = Math.max(slotMax, totalClassCapacity);
      }

      // Tính sĩ số đồng thời cực đại (sweep-line) cho khung giờ mở cửa này
      const slotStartMin = timeToMinutes(slotStartTime);
      const slotEndMin = timeToMinutes(slotEndTime);
      const regOccupancyItems: Array<{
        item: { id: string };
        intervals: Array<{ startMin: number; endMin: number }>;
      }> = [];

      for (const st of studentsRes.rows) {
        const isAssignedToSlot = String(st.time_slot_id || "") === slotId;
        const { intervals: stIntervals } = getStudentShiftIntervalsOnDay(
          {
            registered_days: String(st.registered_days || ""),
            study_time_detail: String(st.study_time_detail || ""),
            schedule_details_json: String(st.schedule_details_json || "[]"),
          },
          dayName,
          slotStartMin,
          slotEndMin,
          { fallbackToDefaultShift: isAssignedToSlot }
        );

        if (stIntervals.length > 0) {
          regOccupancyItems.push({ item: { id: `reg-${st.id}` }, intervals: stIntervals });
        }
      }

      const mkOccupancyItems: Array<{
        item: { id: string };
        intervals: Array<{ startMin: number; endMin: number }>;
      }> = [];
      for (const mk of makeupsRes.rows) {
        if (mk.makeup_slot_id && String(mk.makeup_slot_id) === slotId) {
          const mkRange = getMakeupTimeRange(mk);
          const iv =
            Math.max(slotStartMin, mkRange.startMin) < Math.min(slotEndMin, mkRange.endMin)
              ? [{ startMin: mkRange.startMin, endMin: mkRange.endMin }]
              : [{ startMin: slotStartMin, endMin: slotEndMin }];
          mkOccupancyItems.push({ item: { id: `mk-${mk.id}` }, intervals: iv });
        } else if (!mk.makeup_slot_id && !mk.class_id) {
          const mkRange = getMakeupTimeRange(mk);
          if (Math.max(slotStartMin, mkRange.startMin) < Math.min(slotEndMin, mkRange.endMin)) {
            mkOccupancyItems.push({
              item: { id: `mk-${mk.id}` },
              intervals: [{ startMin: mkRange.startMin, endMin: mkRange.endMin }],
            });
          }
        }
      }

      const regularCount = computePeakConcurrentOccupancy(
        slotStartMin,
        slotEndMin,
        regOccupancyItems
      ).peakCount;
      const makeupCount = mkOccupancyItems.length;
      const totalCount = computePeakConcurrentOccupancy(slotStartMin, slotEndMin, [
        ...regOccupancyItems,
        ...mkOccupancyItems,
      ]).peakCount;
      const occupancyRate = slotMax > 0 ? Math.round((totalCount / slotMax) * 100) : 0;
      const isFull = totalCount >= slotMax;
      const isCrowded = occupancyRate >= thresholdPercent && !isFull;
      const remainingSlots = Math.max(0, slotMax - totalCount);

      return {
        slot_id: slotId,
        slot_name: String(slot.name),
        days: slotDays,
        start_time: String(slot.start_time),
        end_time: String(slot.end_time),
        time_range: `${slot.start_time} - ${slot.end_time}`,
        regular_count: regularCount,
        makeup_count: makeupCount,
        total_count: totalCount,
        total_occupied: totalCount, // Đảm bảo trường total_occupied luôn có giá trị số
        remaining_slots: remainingSlots, // Số chỗ trống còn lại chính xác
        max_capacity: slotMax,
        occupancy_rate: occupancyRate,
        is_crowded: isCrowded,
        is_full: isFull,
        is_day_supported: isDaySupported,
      };
    });

    return NextResponse.json({
      success: true,
      data: {
        date: dateStr,
        day_name: dayName,
        threshold_percent: thresholdPercent,
        capacity_mode: capacityMode,
        slots: slotsOccupancy,
        classes: classesOccupancy,
      },
    });
  } catch (error: unknown) {
    log.error("Occupancy GET Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Internal Server Error" },
      { status: 500 }
    );
  }
}
