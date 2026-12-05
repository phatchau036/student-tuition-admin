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
import { isDayInSlot, parseStudentScheduleSlots, getDayNameVi } from "@/lib/tuition";
import {
  getAdminFromRequest,
  getParentFromRequest,
  resolveSchoolIdByHost,
  resolveSchoolScopeForAdmin,
} from "@/lib/authHelper";
import { isTimeOverlap } from "@/lib/shiftDetection";
import { createLogger } from "@/lib/logger";
import type { DbRow } from "@/lib/types";

const log = createLogger("api/classes/occupancy");

// Trích xuất giờ bắt đầu và kết thúc học trong ngày của học sinh
function getStudentStudyTimeForDay(
  st: DbRow,
  dayName: string
): { start_time: string; end_time: string } {
  let sStart = "";
  let sEnd = "";
  if (st.schedule_details_json) {
    try {
      const items = JSON.parse(String(st.schedule_details_json));
      if (Array.isArray(items)) {
        const item = items.find((it: DbRow) => it.day === dayName);
        if (item && item.start_time) {
          sStart = String(item.start_time).trim();
          sEnd = String(item.end_time || "").trim();
        }
      }
    } catch (err) {
      log.debug("Bỏ qua lỗi không ảnh hưởng luồng chính (route)", { error: err });
    }
  }
  if (!sStart && st.study_time_detail) {
    const raw = String(st.study_time_detail).trim();
    const m = raw.match(
      /(\d{1,2})(?::(\d{2})|h(\d{2})?)\s*[-–to~]\s*(\d{1,2})(?::(\d{2})|h(\d{2})?)/i
    );
    if (m) {
      const sh = m[1].padStart(2, "0");
      const sm = (m[2] || m[3] || "00").padStart(2, "0");
      const eh = m[4].padStart(2, "0");
      const em = (m[5] || m[6] || "00").padStart(2, "0");
      sStart = `${sh}:${sm}`;
      sEnd = `${eh}:${em}`;
    }
  }
  return { start_time: sStart, end_time: sEnd };
}

export async function handleClassesOccupancyGet(req: Request) {
  let dateStr = "";
  try {
    const { searchParams } = new URL(req.url);
    dateStr = searchParams.get("date") || "";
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

    // 1. Get settings for threshold & max capacity default & capacity_mode
    const settingsRes = await db.execute("SELECT key, value FROM settings");
    const settingsMap: Record<string, string> = {};
    for (const row of settingsRes.rows) {
      settingsMap[String(row.key)] = String(row.value);
    }
    const defaultMaxCapacity = Number(settingsMap["max_students_per_slot"] || 10);
    const thresholdPercent = Number(settingsMap["crowded_threshold_percent"] || 80);
    const capacityMode = settingsMap["capacity_mode"] || "by_slot"; // "by_slot" hoặc "by_teacher"

    const admin = await getAdminFromRequest(req);
    const parent = admin ? null : await getParentFromRequest(req);
    const rawHost = req.headers.get("x-forwarded-host") || req.headers.get("host") || "";
    const domainSchoolId = await resolveSchoolIdByHost(rawHost);

    const schoolId = admin
      ? await resolveSchoolScopeForAdmin(req, admin)
      : parent
        ? parent.school_id
        : domainSchoolId || "school-default";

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

    // 4. Get all active students with their registered days, slot, class & teacher for this school
    const studentsRes = await db.execute({
      sql: "SELECT id, name, class_id, time_slot_id, teacher_id, registered_days, study_time_detail, schedule_details_json, status FROM students WHERE (school_id = ? OR (? = 'school-default' AND (school_id IS NULL OR school_id = '' OR school_id = 'school-default'))) AND status != 'dropped'",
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
      const openOnDay = schedList.some(
        (sc) => !sc.day || sc.day === "Tất cả các ngày" || sc.day === dayName
      );
      if (!openOnDay && schedList.length > 0) continue;

      let assignList: DbRow[] = [];
      try {
        if (cRow.teacher_assignments_json)
          assignList = JSON.parse(String(cRow.teacher_assignments_json));
      } catch (err) {
        log.debug("Bỏ qua lỗi không ảnh hưởng luồng chính (route)", { error: err });
      }

      // Lọc các ca phân công của giáo viên trong ngày này (hỗ trợ "Thứ 2, Thứ 4, Thứ 6" hoặc "Tất cả các ngày")
      const shiftsOnDay = assignList.filter((a) => {
        if (!a.day || a.day === "Tất cả các ngày") return true;
        return a.day.includes(dayName);
      });

      // Đếm học sinh chính khóa của lớp học vào ngày này
      const classStudents = studentsRes.rows.filter(
        (st: DbRow) => String(st.class_id || "") === cId
      );
      const classStudentsOnDay = classStudents.filter((st: DbRow) => {
        const regDays = String(st.registered_days || "");
        if (regDays.includes(dayName)) return true;
        const parsed = parseStudentScheduleSlots({
          schedule_details_json: String(st.schedule_details_json || "[]"),
          study_time_detail: String(st.study_time_detail || ""),
          registered_days: regDays,
        });
        return parsed.some((p) => p.day === dayName);
      });

      // Đếm học sinh học bù được xếp vào lớp này vào ngày này
      const classMakeupsOnDay = makeupsRes.rows.filter(
        (mk: DbRow) => String(mk.class_id || "") === cId
      );
      const totalClassOccupied = classStudentsOnDay.length + classMakeupsOnDay.length;

      const maxCap = Number(cRow.max_students || 15);
      const remaining = Math.max(0, maxCap - totalClassOccupied);
      const classOccupancyRate = maxCap > 0 ? Math.round((totalClassOccupied / maxCap) * 100) : 0;
      const classIsCrowded = classOccupancyRate >= thresholdPercent && totalClassOccupied < maxCap;

      // Tính toán sĩ số chính xác cho từng Ca của Giáo viên trong lớp
      const calculatedShifts = shiftsOnDay.map((sh) => {
        const shStart = sh.start_time || "17:00";
        const shEnd = sh.end_time || "20:00";

        // Học sinh chính khóa có giờ học giao thoa với ca này
        const regInShift = classStudentsOnDay.filter((st: DbRow) => {
          const { start_time: stStart, end_time: stEnd } = getStudentStudyTimeForDay(st, dayName);
          if (!stStart || !stEnd) return true;
          return isTimeOverlap(shStart, shEnd, stStart, stEnd);
        });

        // Học sinh bù có giờ bù giao thoa với ca này
        const makeupsInShift = classMakeupsOnDay.filter((mk: DbRow) => {
          const mkStart = String(
            mk.makeup_start_time ||
              (mk.makeup_time ? mk.makeup_time.split("-")[0]?.trim() : "") ||
              ""
          );
          const mkEnd = String(
            mk.makeup_end_time || (mk.makeup_time ? mk.makeup_time.split("-")[1]?.trim() : "") || ""
          );
          if (!mkStart || !mkEnd) return true;
          return isTimeOverlap(shStart, shEnd, mkStart, mkEnd);
        });

        const shiftOccupied = regInShift.length + makeupsInShift.length;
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

      // Danh sách học sinh trong ngày (ẩn danh tên & ID khi không phải Admin để bảo vệ PII)
      const studentsInDay: Array<{
        id: string;
        name: string;
        start_time: string;
        end_time: string;
        kind: "regular" | "makeup";
      }> = [
        ...classStudentsOnDay.map((st: DbRow, idx: number) => {
          const { start_time, end_time } = getStudentStudyTimeForDay(st, dayName);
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
        student_count: totalClassOccupied,
        remaining_slots: remaining,
        occupancy_rate: classOccupancyRate,
        is_crowded: classIsCrowded,
        is_full: totalClassOccupied >= maxCap,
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
          (sc) => !sc.day || sc.day === "Tất cả các ngày" || sc.day === dayName
        );
        if (!dayMatch && schedList.length > 0) return false;
        if (schedList.length === 0) return true;
        return schedList.some((sc) => {
          if (sc.day && sc.day !== "Tất cả các ngày" && sc.day !== dayName) return false;
          const cStart = sc.start_time || "17:00";
          const cEnd = sc.end_time || "20:00";
          return cStart < slotEndTime && cEnd > slotStartTime;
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
            if (!a.day || a.day === "Tất cả các ngày" || a.day.includes(dayName)) {
              const aStart = a.start_time || "17:00";
              const aEnd = a.end_time || "20:00";
              if (aStart < slotEndTime && aEnd > slotStartTime && a.teacher_id) {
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
                ((s.start_time >= slotStartTime && s.start_time < slotEndTime) ||
                  (s.end_time > slotStartTime && s.end_time <= slotEndTime))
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

      // Count regular students who study on this slot AND this day
      let regularCount = 0;
      const slotStartH = parseInt(slotStartTime.split(":")[0], 10) || 17;
      const slotEndH = parseInt(slotEndTime.split(":")[0], 10) || 20;

      for (const st of studentsRes.rows) {
        // Kiểm tra khớp trực tiếp qua time_slot_id
        if (String(st.time_slot_id) === slotId) {
          const regDays = String(st.registered_days || "");
          if (regDays.includes(dayName)) {
            regularCount++;
            continue;
          }
        }

        // Hoặc phân tích thông minh qua lịch học study_time_detail / schedule_details_json
        const parsedSlots = parseStudentScheduleSlots({
          schedule_details_json: String(st.schedule_details_json || "[]"),
          study_time_detail: String(st.study_time_detail || ""),
          registered_days: String(st.registered_days || ""),
        });

        const isStudyingInThisSlot = parsedSlots.some((ps) => {
          if (ps.day !== dayName) return false;
          const pHour = parseInt(ps.hourSlot.replace("h", ""), 10);
          return pHour >= slotStartH && pHour < slotEndH;
        });

        if (isStudyingInThisSlot) {
          regularCount++;
        }
      }

      // Count makeups booked on this date and slot
      let makeupCount = 0;
      for (const mk of makeupsRes.rows) {
        if (mk.makeup_slot_id && String(mk.makeup_slot_id) === slotId) {
          makeupCount++;
        } else if (!mk.makeup_slot_id) {
          makeupCount++;
        }
      }

      const totalCount = regularCount + makeupCount;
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
