/**
 * teacher.service.ts - Tang nghiep vu & truy cap du lieu cho endpoint tuong ung.
 *
 * Toan bo truy van SQL cua endpoint nam tai day. Cac file route handler
 * chi con lop chuyen tiep mong (nhan Request -> goi handler -> tra Response).
 *
 * Tu dong tach tu route handler trong Giai doan 2.
 */
import { NextResponse } from "next/server";
import { getDb, initDb } from "@/lib/db";
import {
  timeToMinutes,
  studentAttendsClass,
  studentOverlapsShiftOnDay,
} from "@/lib/shiftDetection";
import {
  DAYS_OF_WEEK,
  type DbRow,
  type TeacherAssignedShift,
  type TeacherDaySchedule,
} from "@/lib/types";
import { getDayNameVi, getTodayDateStr } from "@/lib/tuition";
import { notifyAdminViaZaloBot } from "@/lib/zaloBot";
import { parseZaloChatIdInput } from "@/lib/zaloBotPayload";
import {
  normalizeStartTimeHm,
  resolveStudentShiftSlotOnDay,
  saveTeacherAttendance,
} from "@/server/services/teacher-attendance";
import {
  assertEntityInAdminScope,
  getAdminFromRequest,
  getOrgSchoolScope,
  getPwdHash,
  getTeacherFromRequest,
  resolveSchoolIdByHost,
  resolveSchoolScopeForAdmin,
} from "@/lib/authHelper";
import { createTeacherToken } from "@/lib/sessionToken";
import { hashPassword, isPasswordHashed, verifyPassword } from "@/lib/passwordHash";
import { createLogger } from "@/lib/logger";

const log = createLogger("api/teacher");

function studentMatchesShift(
  st: {
    class_id?: string;
    schedule_details_json?: string;
    registered_days?: string;
    study_time_detail?: string;
  },
  day: string,
  shiftStart: string,
  shiftEnd: string,
  targetClassId?: string
): boolean {
  return studentOverlapsShiftOnDay(st, day, shiftStart, shiftEnd, false, targetClassId);
}

// API phục vụ Trang Giáo viên: Xem ca dạy, học sinh, phát hiện học sinh học bù và nâng level
export async function handleTeacherGet(req: Request) {
  try {
    await initDb();
    const authTeacher = await getTeacherFromRequest(req);
    const authAdmin = authTeacher ? null : await getAdminFromRequest(req);
    if (!authTeacher && !authAdmin) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Phiên đăng nhập giáo viên không hợp lệ hoặc đã hết hạn! Vui lòng đăng nhập lại.",
        },
        { status: 401 }
      );
    }

    const db = getDb();
    const { searchParams } = new URL(req.url);
    const requestedTeacherId = searchParams.get("teacher_id");

    // 1. Danh sách giáo viên cùng cơ sở (chỉ trả các trường an toàn, tuyệt đối không trả password/PII nhạy cảm)
    if (!requestedTeacherId) {
      const scopedSchoolId = authTeacher
        ? authTeacher.school_id
        : await resolveSchoolScopeForAdmin(req, authAdmin!);

      const teachers = await db.execute({
        sql: `
          SELECT t.id, t.school_id, t.name, t.specialty, t.color, t.is_active,
                 s.name as school_name, s.code as school_code, COUNT(st.id) as student_count
          FROM teachers t
          LEFT JOIN schools s ON t.school_id = s.id
          LEFT JOIN students st ON st.teacher_id = t.id AND COALESCE(NULLIF(st.status, ''), 'studying') = 'studying'
          WHERE t.is_active = 1 AND COALESCE(NULLIF(t.school_id, ''), 'school-default') = ?
          GROUP BY t.id
          ORDER BY t.name ASC
        `,
        args: [scopedSchoolId],
      });
      return NextResponse.json({ success: true, data: { teachers: teachers.rows } });
    }

    // Xác định teacherId hợp lệ theo đúng danh tính đăng nhập
    const teacherId =
      requestedTeacherId === "me" && authTeacher ? authTeacher.id : requestedTeacherId;

    if (authTeacher && teacherId !== authTeacher.id) {
      return NextResponse.json(
        { success: false, message: "Không có quyền xem hồ sơ của giáo viên khác!" },
        { status: 403 }
      );
    }

    if (authAdmin) {
      const scopeCheck = await assertEntityInAdminScope("teachers", teacherId, authAdmin);
      if (!scopeCheck.ok) return scopeCheck.errorResponse;
    }

    // Get Teacher Details
    const teacherRes = await db.execute({
      sql: `
        SELECT t.*, s.name as school_name, s.code as school_code
        FROM teachers t
        LEFT JOIN schools s ON t.school_id = s.id
        WHERE t.id = ?
      `,
      args: [teacherId],
    });

    if (teacherRes.rows.length === 0) {
      return NextResponse.json(
        { success: false, message: "Không tìm thấy giáo viên!" },
        { status: 404 }
      );
    }

    const rawTeacher = teacherRes.rows[0];
    const teacherSchoolId = rawTeacher.school_id ? String(rawTeacher.school_id) : "school-default";
    let parsedAssignedSlotIds: string[] = [];
    try {
      if (Array.isArray(rawTeacher.assigned_slot_ids)) {
        parsedAssignedSlotIds = rawTeacher.assigned_slot_ids;
      } else if (rawTeacher.assigned_slot_ids) {
        const p = JSON.parse(String(rawTeacher.assigned_slot_ids));
        if (Array.isArray(p)) parsedAssignedSlotIds = p;
      }
    } catch (err) {
      log.debug("Bỏ qua lỗi không ảnh hưởng luồng chính (route)", { error: err });
    }

    const teacher: Record<string, unknown> = {
      ...rawTeacher,
      assigned_slot_ids: parsedAssignedSlotIds,
    };
    // Không bao giờ trả mật khẩu giáo viên về client
    delete teacher.password;

    // 1. Get Regular Students of this teacher (cô lập chặt theo teacherSchoolId)
    const walletRes = await db.execute({
      sql: `SELECT h.student_id, COALESCE(SUM(h.minutes), 0) as balance
            FROM hour_ledger h
            JOIN students st ON h.student_id = st.id
            WHERE COALESCE(NULLIF(st.school_id, ''), 'school-default') = ? AND h.type != 'GRANT' AND COALESCE(h.ref_type, '') != 'payment_revoke'
            GROUP BY h.student_id`,
      args: [teacherSchoolId],
    });
    const walletMap: Record<string, number> = {};
    for (const row of walletRes.rows) {
      walletMap[String(row.student_id)] = Number(row.balance || 0);
    }

    const scheduledMakeupRes = await db.execute({
      sql: `SELECT l.student_id, COALESCE(SUM(l.planned_minutes), 0) as scheduled
            FROM lessons l
            JOIN students st ON l.student_id = st.id
            WHERE l.kind = 'makeup' AND l.status = 'scheduled' AND COALESCE(NULLIF(st.school_id, ''), 'school-default') = ?
            GROUP BY l.student_id`,
      args: [teacherSchoolId],
    });
    const scheduledMakeupMap: Record<string, number> = {};
    for (const row of scheduledMakeupRes.rows) {
      scheduledMakeupMap[String(row.student_id)] = Number(row.scheduled || 0);
    }

    // 1.1 Get Classes in teacher's school
    const allClassesRes = await db.execute({
      sql: `
        SELECT c.*, 
               sub.name as subject_name, 
               sub.color as subject_color,
               COUNT(s.id) as student_count
        FROM classes c
        LEFT JOIN subjects sub ON c.subject_id = sub.id
        LEFT JOIN students s ON s.class_id = c.id AND COALESCE(NULLIF(s.status, ''), 'studying') = 'studying'
        WHERE c.status = 'active' AND COALESCE(NULLIF(c.school_id, ''), 'school-default') = ?
        GROUP BY c.id
        ORDER BY c.name ASC
      `,
      args: [teacherSchoolId],
    });

    const teacherClasses = allClassesRes.rows.filter((cls) => {
      if (cls.teacher_id === teacherId) return true;
      try {
        if (cls.teacher_assignments_json) {
          const assignments = JSON.parse(String(cls.teacher_assignments_json));
          if (Array.isArray(assignments)) {
            return assignments.some((a: DbRow) => a.teacher_id === teacherId);
          }
        }
      } catch (err) {
        log.debug("Bỏ qua lỗi không ảnh hưởng luồng chính (route)", { error: err });
      }
      return false;
    });

    const teacherClassIds = teacherClasses.map((c) => String(c.id));

    const { getSchoolSettings } = await import("@/server/settings/schoolSettings");
    const schoolCfg = await getSchoolSettings(teacherSchoolId);
    const defaultSessionMin = Number(schoolCfg.default_minutes_per_session || 90);

    // Lấy toàn bộ học sinh đang theo học (loại trừ bảo lưu/nghỉ học khỏi ca dạy thực tế) thuộc cùng cơ sở
    const allActiveStudentsRes = await db.execute({
      sql: `
        SELECT st.*, 
               l.level_name, 
               l.surcharge_amount as level_surcharge,
               c.name as class_name,
               c.room as class_room,
               c.teacher_assignments_json as class_teacher_assignments_json
        FROM students st
        LEFT JOIN level_surcharges l ON st.level_id = l.id
        LEFT JOIN classes c ON st.class_id = c.id
        WHERE COALESCE(NULLIF(st.status, ''), 'studying') = 'studying'
          AND COALESCE(NULLIF(st.school_id, ''), 'school-default') = ?
        ORDER BY st.name ASC
      `,
      args: [teacherSchoolId],
    });

    // 1.2 Xây dựng Thời Khóa Biểu Tuần (Weekly Schedule) cho giáo viên
    const weeklySchedule: TeacherDaySchedule[] = DAYS_OF_WEEK.map((day) => {
      const shifts: TeacherAssignedShift[] = [];

      for (const cls of teacherClasses) {
        let schList: Array<{ day: string; start_time: string; end_time: string }> = [];
        try {
          if (cls.schedule_json) schList = JSON.parse(String(cls.schedule_json));
        } catch (err) {
          log.debug("Bỏ qua lỗi không ảnh hưởng luồng chính (route)", { error: err });
        }

        let assList: Array<{
          teacher_id: string;
          day?: string;
          start_time: string;
          end_time: string;
          role?: string;
        }> = [];
        try {
          if (cls.teacher_assignments_json) {
            const parsed = JSON.parse(String(cls.teacher_assignments_json));
            if (Array.isArray(parsed)) assList = parsed;
          }
        } catch (err) {
          log.debug("Bỏ qua lỗi không ảnh hưởng luồng chính (route)", { error: err });
        }

        const myAss = assList.filter((a) => a.teacher_id === teacherId);

        if (myAss.length > 0) {
          for (const ass of myAss) {
            const assDays =
              !ass.day || ass.day === "Tất cả các ngày"
                ? schList.map((s) => s.day)
                : DAYS_OF_WEEK.filter((d) => ass.day?.includes(d));

            if (assDays.includes(day)) {
              shifts.push({
                id: `shift-${cls.id}-${day}-${ass.start_time}-${ass.end_time}`,
                class_id: String(cls.id),
                class_name: String(cls.name),
                class_code: cls.code ? String(cls.code) : undefined,
                subject_name: cls.subject_name ? String(cls.subject_name) : undefined,
                room: cls.room ? String(cls.room) : undefined,
                day,
                start_time: ass.start_time,
                end_time: ass.end_time,
                role: ass.role || "Đứng lớp",
                max_students: Number(cls.max_students) || 15,
                students: [],
              });
            }
          }
        } else if (cls.teacher_id === teacherId) {
          const daySch = schList.filter((s) => s.day === day);
          for (const s of daySch) {
            shifts.push({
              id: `shift-${cls.id}-${day}-${s.start_time}-${s.end_time}`,
              class_id: String(cls.id),
              class_name: String(cls.name),
              class_code: cls.code ? String(cls.code) : undefined,
              subject_name: cls.subject_name ? String(cls.subject_name) : undefined,
              room: cls.room ? String(cls.room) : undefined,
              day,
              start_time: s.start_time,
              end_time: s.end_time,
              role: "Chủ nhiệm / Đứng lớp",
              max_students: Number(cls.max_students) || 15,
              students: [],
            });
          }
        }
      }

      // Sắp xếp các ca dạy trong ngày theo giờ bắt đầu tăng dần
      shifts.sort((a, b) => timeToMinutes(a.start_time) - timeToMinutes(b.start_time));

      // Ghép học sinh thuộc ca dạy (hỗ trợ học sinh ghi đè lớp theo từng buổi)
      for (const shift of shifts) {
        for (const st of allActiveStudentsRes.rows) {
          const stObj = st as unknown as DbRow;
          const attendsShiftClass = studentAttendsClass(stObj, shift.class_id);
          const isUnassignedDirect = !st.class_id && st.teacher_id === teacherId;
          if (attendsShiftClass || isUnassignedDirect) {
            if (
              studentMatchesShift(
                stObj,
                day,
                shift.start_time,
                shift.end_time,
                attendsShiftClass ? shift.class_id : undefined
              )
            ) {
              const slotInfo = resolveStudentShiftSlotOnDay(
                stObj,
                day,
                shift.start_time,
                defaultSessionMin,
                shift.end_time,
                attendsShiftClass ? shift.class_id : undefined
              );
              shift.students.push({
                id: String(st.id),
                name: String(st.name),
                phone: String(st.phone || ""),
                student_code: st.student_code ? String(st.student_code) : undefined,
                level_name: st.level_name ? String(st.level_name) : undefined,
                time_label: slotInfo.time_label,
                start_time: slotInfo.start_time || shift.start_time,
                planned_minutes: slotInfo.planned_minutes,
              });
            }
          }
        }
      }

      return {
        day,
        shifts,
        total_students: shifts.reduce((sum, sh) => sum + sh.students.length, 0),
      };
    });

    // 1.3 Xác định danh sách học sinh mà giáo viên này phụ trách thực tế
    const taughtStudentIds = new Set<string>();
    for (const daySch of weeklySchedule) {
      for (const sh of daySch.shifts) {
        for (const st of sh.students) {
          taughtStudentIds.add(st.id);
        }
      }
    }

    for (const st of allActiveStudentsRes.rows) {
      if (!st.class_id && st.teacher_id === teacherId) {
        taughtStudentIds.add(String(st.id));
      }
    }

    if (taughtStudentIds.size === 0 && teacherClasses.length > 0) {
      for (const st of allActiveStudentsRes.rows) {
        if (teacherClassIds.includes(String(st.class_id))) {
          const cls = teacherClasses.find((c) => String(c.id) === String(st.class_id));
          if (cls && cls.teacher_id === teacherId && !cls.teacher_assignments_json) {
            taughtStudentIds.add(String(st.id));
          }
        }
      }
    }

    const studentsWithWallet = allActiveStudentsRes.rows
      .filter((st) => taughtStudentIds.has(String(st.id)))
      .map((st) => {
        const sid = String(st.id);
        const bal = walletMap[sid] || 0;
        const sched = scheduledMakeupMap[sid] || 0;
        // Giáo viên không được thấy số tiền học phí/chiết khấu/phụ thu
        const safeStudent: Record<string, unknown> = { ...st };
        delete safeStudent.level_surcharge;
        delete safeStudent.is_discount_enabled;
        delete safeStudent.discount_percent;
        delete safeStudent.discount_reason;
        delete safeStudent.tuition_package_id;
        return {
          ...safeStudent,
          balance_minutes: bal,
          available_minutes: bal - sched,
        };
      });

    // 2. Get MakeUp Students attending classes (cô lập theo teacherSchoolId)
    const makeupsRes = await db.execute({
      sql: `
        SELECT m.*, st.name as student_name, st.phone as student_phone, st.level_id, l.level_name
        FROM makeup_classes m
        JOIN students st ON m.student_id = st.id
        LEFT JOIN level_surcharges l ON st.level_id = l.id
        WHERE COALESCE(NULLIF(st.school_id, ''), 'school-default') = ?
          AND (m.makeup_teacher_id = ? 
               OR (st.class_id IS NULL AND st.teacher_id = ?) 
               OR m.class_id IN (SELECT id FROM classes WHERE COALESCE(NULLIF(school_id, ''), 'school-default') = ? AND (teacher_id = ? OR teacher_assignments_json LIKE ?)))
          AND m.status IN ('scheduled', 'completed', 'pending')
        ORDER BY COALESCE(m.makeup_date, m.absence_date) DESC
      `,
      args: [
        teacherSchoolId,
        teacherId,
        teacherId,
        teacherSchoolId,
        teacherId,
        `%"teacher_id":"${teacherId}"%`,
      ],
    });

    // 3. Get all Levels for Level upgrade dropdown (chỉ thuộc cơ sở của GV)
    const levelsRes = await db.execute({
      sql: "SELECT id, level_name, sort_order FROM level_surcharges WHERE COALESCE(NULLIF(school_id, ''), 'school-default') = ? ORDER BY sort_order ASC",
      args: [teacherSchoolId],
    });

    // 4. Get all Time Slots for teacher's school
    const slotsRes = await db.execute({
      sql: "SELECT * FROM time_slots WHERE COALESCE(NULLIF(school_id, ''), 'school-default') = ? ORDER BY id ASC",
      args: [teacherSchoolId],
    });

    // 5. Zalo Bot của cơ sở mà giáo viên trực thuộc
    const zaloBotName = schoolCfg.zalo_bot_name;
    const isBotConfigured = Boolean(schoolCfg.zalo_bot_token);

    // 6. Get attendance/lessons for the selected date (cô lập theo teacherSchoolId)
    const targetDate = searchParams.get("date") || getTodayDateStr();
    const targetDayName = getDayNameVi(targetDate);
    const shiftsOnTargetDay = weeklySchedule.find((d) => d.day === targetDayName)?.shifts || [];
    const lessonsRes = await db.execute({
      sql: `SELECT l.* FROM lessons l
            JOIN students st ON l.student_id = st.id
            WHERE l.date = ? AND COALESCE(NULLIF(st.school_id, ''), 'school-default') = ?
              AND l.status IN ('attended', 'absent_excused', 'absent_unexcused')`,
      args: [targetDate, teacherSchoolId],
    });
    const lessonsMap: DbRow = {};
    for (const r of lessonsRes.rows) {
      const lessonKind = String(r.kind || "regular");
      const normLessonStart = normalizeStartTimeHm(r.start_time, String(r.start_time || ""));
      const payload = {
        id: String(r.id),
        student_id: String(r.student_id),
        date: String(r.date),
        start_time: String(r.start_time),
        planned_minutes: Number(r.planned_minutes || defaultSessionMin),
        actual_minutes: Number(r.actual_minutes || 0),
        class_id: r.class_id ? String(r.class_id) : undefined,
        teacher_id: r.teacher_id ? String(r.teacher_id) : undefined,
        kind: lessonKind,
        status: String(r.status || "scheduled"),
        teacher_notes: String(r.teacher_notes || ""),
        homework: String(r.homework || ""),
        rating: Number(r.rating || 5),
      };
      if (lessonKind === "makeup") {
        const linkedMk = makeupsRes.rows.find(
          (m) =>
            String(m.lesson_id || "") === String(r.id) ||
            (String(m.student_id) === String(r.student_id) &&
              String(m.makeup_date || "") === targetDate &&
              normalizeStartTimeHm(m.makeup_start_time, "") === normLessonStart)
        );
        if (linkedMk) {
          lessonsMap[`mk_${linkedMk.id}`] = payload;
        }
      } else {
        lessonsMap[`${r.student_id}_${r.start_time}`] = payload;
        if (normLessonStart && normLessonStart !== String(r.start_time)) {
          lessonsMap[`${r.student_id}_${normLessonStart}`] = payload;
        }
        const rStartMin = timeToMinutes(normLessonStart || String(r.start_time));
        const rEndMin = rStartMin + Math.max(15, Number(r.planned_minutes || defaultSessionMin));
        for (const sh of shiftsOnTargetDay) {
          const matchedSt = sh.students.find((s) => s.id === String(r.student_id));
          if (!matchedSt) continue;
          const stSlotStart = String(matchedSt.start_time || sh.start_time);
          const normSlotStart = normalizeStartTimeHm(stSlotStart, stSlotStart);
          const stSlotMin = timeToMinutes(normSlotStart);
          const stSlotEndMin =
            stSlotMin + Math.max(15, Number(matchedSt.planned_minutes || defaultSessionMin));
          const shStartMin = timeToMinutes(sh.start_time);
          const shEndMin = timeToMinutes(sh.end_time);
          const exactMatch =
            normSlotStart === normLessonStart || stSlotStart === String(r.start_time);
          const overlaps = matchedSt.start_time
            ? Math.max(rStartMin, stSlotMin) < Math.min(rEndMin, stSlotEndMin)
            : Math.max(rStartMin, shStartMin) < Math.min(rEndMin, shEndMin);
          if (exactMatch || overlaps) {
            const aliasKey = `${r.student_id}_${stSlotStart}`;
            if (!lessonsMap[aliasKey]) {
              lessonsMap[aliasKey] = payload;
            }
          }
        }
      }
    }

    // 7. Get leave requests submitted by this teacher
    const leavesRes = await db.execute({
      sql: `
        SELECT l.*, sub.name as substitute_teacher_name, c.name as class_name
        FROM teacher_leaves l
        LEFT JOIN teachers sub ON l.substitute_teacher_id = sub.id
        LEFT JOIN classes c ON l.class_id = c.id
        WHERE l.teacher_id = ? AND l.school_id = ?
        ORDER BY l.leave_date DESC, l.created_at DESC
        LIMIT 30
      `,
      args: [teacherId, teacherSchoolId],
    });

    return NextResponse.json({
      success: true,
      data: {
        teacher,
        students: studentsWithWallet,
        weekly_schedule: weeklySchedule,
        classes: teacherClasses,
        makeups: makeupsRes.rows,
        levels: levelsRes.rows.map((lvl) => ({
          id: lvl.id,
          level_name: lvl.level_name,
          sort_order: lvl.sort_order,
        })),
        time_slots: slotsRes.rows,
        zalo_bot_name: zaloBotName,
        is_bot_configured: isBotConfigured,
        selected_date: targetDate,
        lessons_on_date: lessonsMap,
        leaves: leavesRes.rows,
      },
    });
  } catch (error: unknown) {
    log.error("Teacher API Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Internal Server Error" },
      { status: 500 }
    );
  }
}

export async function handleTeacherPost(req: Request) {
  try {
    await initDb();
    const db = getDb();
    const body = await req.json();
    const { action, student_id, new_level_id, phone } = body;

    // 0. Đăng xuất giáo viên
    if (action === "logout") {
      const response = NextResponse.json({
        success: true,
        message: "Đã đăng xuất khỏi Cổng Giáo Viên!",
      });
      response.cookies.set("teacher_session_token", "", {
        httpOnly: true,
        path: "/",
        maxAge: 0,
        expires: new Date(0),
      });
      return response;
    }

    // 1. Giáo viên đăng nhập bằng Số Điện Thoại & Mật Khẩu (mặc định '123456')
    if (action === "login_by_phone") {
      const { password } = body;
      if (!phone || !String(phone).trim()) {
        return NextResponse.json(
          { success: false, message: "Vui lòng nhập số điện thoại của giáo viên!" },
          { status: 400 }
        );
      }

      const cleanPhone = String(phone).trim().replace(/\D/g, "");
      if (cleanPhone.length < 8) {
        return NextResponse.json(
          { success: false, message: "Số điện thoại không hợp lệ!" },
          { status: 400 }
        );
      }
      const normPhone =
        cleanPhone.startsWith("84") && cleanPhone.length >= 10
          ? "0" + cleanPhone.slice(2)
          : cleanPhone;
      const altPhone = normPhone.startsWith("0") ? "84" + normPhone.slice(1) : normPhone;

      // Cô lập tên miền theo tổ chức (nhiều chi nhánh dùng chung 1 domain vẫn đăng nhập được, chặn trung tâm khác)
      const rawHost = req.headers.get("x-forwarded-host") || req.headers.get("host") || "";
      const domainSchoolId = await resolveSchoolIdByHost(rawHost);
      const orgIds = domainSchoolId ? (await getOrgSchoolScope(db, domainSchoolId)).schoolIds : [];
      const orgPlaceholders = orgIds.map(() => "?").join(",");

      const teacherRes = await db.execute({
        sql: `
          SELECT t.*, s.name as school_name, s.code as school_code, s.address as school_address, s.phone as school_phone
          FROM teachers t
          LEFT JOIN schools s ON t.school_id = s.id
          WHERE replace(replace(replace(replace(t.phone, ' ', ''), '.', ''), '-', ''), '+', '') IN (?, ?)
            AND t.is_active = 1
            ${orgIds.length > 0 ? `AND COALESCE(NULLIF(t.school_id, ''), 'school-default') IN (${orgPlaceholders})` : ""}
        `,
        args: orgIds.length > 0 ? [normPhone, altPhone, ...orgIds] : [normPhone, altPhone],
      });

      if (teacherRes.rows.length === 0) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Không tìm thấy giáo viên nào với số điện thoại này tại cơ sở! Vui lòng liên hệ quản trị viên cơ sở.",
          },
          { status: 404 }
        );
      }

      const inputPassword =
        password !== undefined && password !== null ? String(password).trim() : "";

      if (!inputPassword) {
        return NextResponse.json(
          {
            success: false,
            message: "Vui lòng nhập mật khẩu để đăng nhập Cổng Giáo Viên.",
          },
          { status: 401 }
        );
      }

      // Kiểm tra mật khẩu trên tất cả bản ghi trùng SĐT (hỗ trợ GV dạy nhiều chi nhánh)
      const teacher = teacherRes.rows.find((row) => {
        const stored = row.password ? String(row.password).trim() : "123456";
        return verifyPassword(inputPassword, stored);
      });

      if (!teacher) {
        return NextResponse.json(
          {
            success: false,
            message: "Mật khẩu không chính xác! Vui lòng kiểm tra lại.",
          },
          { status: 401 }
        );
      }
      const storedPassword = teacher.password ? String(teacher.password).trim() : "123456";

      const teacherId = String(teacher.id);
      const schoolId = teacher.school_id ? String(teacher.school_id) : "school-default";
      let tokenPasswordRef = storedPassword;

      // Nâng cấp ngầm mật khẩu plaintext/rỗng sang `scrypt$`
      if (!teacher.password || !isPasswordHashed(storedPassword)) {
        const hashed = hashPassword(inputPassword);
        await db.execute({
          sql: "UPDATE teachers SET password = ? WHERE id = ?",
          args: [hashed, teacherId],
        });
        tokenPasswordRef = hashed;
      }

      const token = createTeacherToken({
        teacherId,
        schoolId,
        pwdHash: getPwdHash(tokenPasswordRef),
      });

      const response = NextResponse.json({
        success: true,
        message: `Đăng nhập thành công! Chào mừng thầy/cô ${teacher.name}.`,
        token,
        teacher: {
          id: teacherId,
          name: String(teacher.name),
          phone: String(teacher.phone),
          specialty: String(teacher.specialty || ""),
          color: String(teacher.color || "indigo"),
          zalo_chat_id: teacher.zalo_chat_id ? String(teacher.zalo_chat_id) : undefined,
          zalo_link: teacher.zalo_link ? String(teacher.zalo_link) : undefined,
          school_id: schoolId,
          school_name: String(teacher.school_name || ""),
          school_code: String(teacher.school_code || ""),
        },
      });

      response.cookies.set("teacher_session_token", token, {
        httpOnly: true,
        secure: false,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      });

      return response;
    }

    // Toàn bộ các hành động thay đổi dữ liệu phía dưới BẮT BUỘC phiên Giáo viên hợp lệ
    const authTeacher = await getTeacherFromRequest(req);
    if (!authTeacher) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Phiên đăng nhập giáo viên không hợp lệ hoặc đã hết hạn! Vui lòng đăng nhập lại.",
        },
        { status: 401 }
      );
    }

    const teacherId = authTeacher.id;
    const teacherSchoolId = authTeacher.school_id;

    // 1b. Giáo viên tự đổi mật khẩu cá nhân
    if (action === "change_password") {
      const { current_password, new_password, confirm_password } = body;
      if (!current_password || !new_password || !confirm_password) {
        return NextResponse.json(
          {
            success: false,
            message: "Vui lòng điền đầy đủ mật khẩu hiện tại, mật khẩu mới và xác nhận mật khẩu!",
          },
          { status: 400 }
        );
      }

      const cleanNewPass = String(new_password).trim();
      const cleanConfirmPass = String(confirm_password).trim();
      const cleanCurrentPass = String(current_password).trim();

      if (cleanNewPass.length < 6) {
        return NextResponse.json(
          { success: false, message: "Mật khẩu mới phải có ít nhất 6 ký tự!" },
          { status: 400 }
        );
      }

      if (cleanNewPass !== cleanConfirmPass) {
        return NextResponse.json(
          { success: false, message: "Mật khẩu mới và xác nhận mật khẩu không trùng khớp!" },
          { status: 400 }
        );
      }

      const tcCheck = await db.execute({
        sql: "SELECT id, password FROM teachers WHERE id = ?",
        args: [teacherId],
      });

      if (tcCheck.rows.length === 0) {
        return NextResponse.json(
          { success: false, message: "Không tìm thấy thông tin giáo viên!" },
          { status: 404 }
        );
      }

      const currentDbPass = tcCheck.rows[0].password
        ? String(tcCheck.rows[0].password).trim()
        : "123456";
      if (!verifyPassword(cleanCurrentPass, currentDbPass)) {
        return NextResponse.json(
          { success: false, message: "Mật khẩu hiện tại không chính xác!" },
          { status: 400 }
        );
      }

      const hashedNewPass = hashPassword(cleanNewPass);
      await db.execute({
        sql: "UPDATE teachers SET password = ? WHERE id = ?",
        args: [hashedNewPass, teacherId],
      });

      const newToken = createTeacherToken({
        teacherId,
        schoolId: teacherSchoolId,
        pwdHash: getPwdHash(hashedNewPass),
      });

      const response = NextResponse.json({
        success: true,
        message:
          "Đổi mật khẩu thành công! Thầy/cô hãy ghi nhớ mật khẩu mới để đăng nhập các lần sau.",
        token: newToken,
      });

      response.cookies.set("teacher_session_token", newToken, {
        httpOnly: true,
        secure: false,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      });

      return response;
    }

    // 2. Cập nhật kết nối Zalo Chat ID cho chính giáo viên đang đăng nhập
    if (action === "update_zalo_chat_id") {
      const { zalo_chat_id } = body;
      const parsedChat = parseZaloChatIdInput(zalo_chat_id);
      if (!parsedChat.ok) {
        return NextResponse.json(
          { success: false, message: parsedChat.error || "Mã Zalo Chat ID không hợp lệ!" },
          { status: 400 }
        );
      }
      const val = parsedChat.chatId;
      await db.execute({
        sql: "UPDATE teachers SET zalo_chat_id = ? WHERE id = ?",
        args: [val, teacherId],
      });
      return NextResponse.json({
        success: true,
        message: val ? "Kết nối Zalo thành công!" : "Đã hủy kết nối Zalo!",
        zalo_chat_id: val,
      });
    }

    // 3. Nâng Level học sinh (chỉ học sinh và level thuộc đúng cơ sở của giáo viên)
    if (action === "update_level") {
      if (!student_id || !new_level_id) {
        return NextResponse.json(
          { success: false, message: "Thiếu thông tin học sinh hoặc level mới!" },
          { status: 400 }
        );
      }

      const stCheck = await db.execute({
        sql: "SELECT school_id FROM students WHERE id = ? LIMIT 1",
        args: [student_id],
      });
      if (stCheck.rows.length === 0) {
        return NextResponse.json(
          { success: false, message: "Không tìm thấy học sinh!" },
          { status: 404 }
        );
      }
      const stSchoolId = stCheck.rows[0].school_id
        ? String(stCheck.rows[0].school_id)
        : "school-default";
      if (stSchoolId !== teacherSchoolId) {
        return NextResponse.json(
          { success: false, message: "Không có quyền cập nhật học sinh của cơ sở khác!" },
          { status: 403 }
        );
      }

      const lvlRes = await db.execute({
        sql: "SELECT id, level_name, school_id FROM level_surcharges WHERE id = ? LIMIT 1",
        args: [new_level_id],
      });
      if (lvlRes.rows.length === 0) {
        return NextResponse.json(
          { success: false, message: "Không tìm thấy trình độ / level này!" },
          { status: 404 }
        );
      }
      const lvlSchoolId = lvlRes.rows[0].school_id
        ? String(lvlRes.rows[0].school_id)
        : "school-default";
      if (lvlSchoolId !== teacherSchoolId) {
        return NextResponse.json(
          { success: false, message: "Level không thuộc cơ sở của giáo viên!" },
          { status: 403 }
        );
      }

      await db.execute({
        sql: "UPDATE students SET level_id = ? WHERE id = ? AND COALESCE(NULLIF(school_id, ''), 'school-default') = ?",
        args: [new_level_id, student_id, teacherSchoolId],
      });

      const levelName = String(lvlRes.rows[0].level_name || "mới");
      return NextResponse.json({
        success: true,
        message: `Đã nâng trình độ học sinh lên: ${levelName}!`,
      });
    }

    // 4. Giáo viên Điểm danh & Nhận xét buổi học
    if (action === "save_attendance") {
      const { date, records } = body;
      if (!date || !Array.isArray(records) || records.length === 0) {
        return NextResponse.json(
          { success: false, message: "Vui lòng chọn ngày và danh sách học sinh cần điểm danh!" },
          { status: 400 }
        );
      }
      return saveTeacherAttendance({
        db,
        teacherId,
        teacherSchoolId,
        date: String(date),
        records: records as DbRow[],
      });
    }

    // 5. Giáo viên gửi đơn xin nghỉ dạy
    if (action === "request_leave") {
      const {
        leave_date,
        shift_desc,
        start_time,
        end_time,
        class_id,
        reason,
        substitute_teacher_id,
      } = body;
      if (!leave_date || !reason || !String(reason).trim()) {
        return NextResponse.json(
          { success: false, message: "Vui lòng chọn ngày nghỉ và nhập lý do xin nghỉ!" },
          { status: 400 }
        );
      }

      const teacherName = authTeacher.name || "Giáo viên";
      const leaveId = `tl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

      await db.execute({
        sql: `
          INSERT INTO teacher_leaves (
            id, school_id, teacher_id, leave_date, shift_desc, start_time, end_time,
            class_id, reason, substitute_teacher_id, status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')
        `,
        args: [
          leaveId,
          teacherSchoolId,
          teacherId,
          leave_date,
          shift_desc || "Cả ngày",
          start_time || null,
          end_time || null,
          class_id || null,
          String(reason).trim(),
          substitute_teacher_id || null,
        ],
      });

      let subName = "";
      if (substitute_teacher_id) {
        const subRes = await db.execute({
          sql: "SELECT name FROM teachers WHERE id = ? AND COALESCE(NULLIF(school_id, ''), 'school-default') = ?",
          args: [substitute_teacher_id, teacherSchoolId],
        });
        if (subRes.rows.length > 0) subName = String(subRes.rows[0].name);
      }

      const msgForAdmin = `👨‍🏫 [GIÁO VIÊN XIN NGHỈ]
• Giáo viên: ${teacherName}
• Ngày xin nghỉ: ${leave_date} (${shift_desc || "Cả ngày"})
• Lý do: ${String(reason).trim()}${subName ? `\n• Đề xuất dạy thay: ${subName}` : ""}
• Trạng thái: Đang chờ quản lý cơ sở phê duyệt & phân công dạy thay.`;

      notifyAdminViaZaloBot(msgForAdmin, "teacher_leave", teacherSchoolId).catch(() => {});

      return NextResponse.json({
        success: true,
        message: "Đã gửi đơn xin nghỉ thành công! Quản lý cơ sở sẽ xem xét và phản hồi.",
        leave_id: leaveId,
      });
    }

    // 6. Giáo viên hủy đơn xin nghỉ đang chờ duyệt
    if (action === "cancel_leave") {
      const { leave_id } = body;
      if (!leave_id) {
        return NextResponse.json(
          { success: false, message: "Thiếu mã đơn xin nghỉ!" },
          { status: 400 }
        );
      }

      await db.execute({
        sql: "DELETE FROM teacher_leaves WHERE id = ? AND teacher_id = ? AND status = 'pending'",
        args: [leave_id, teacherId],
      });

      return NextResponse.json({
        success: true,
        message: "Đã hủy đơn xin nghỉ thành công!",
      });
    }

    return NextResponse.json(
      { success: false, message: "Hành động không hợp lệ!" },
      { status: 400 }
    );
  } catch (error: unknown) {
    log.error("Teacher POST Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Internal Server Error" },
      { status: 500 }
    );
  }
}
