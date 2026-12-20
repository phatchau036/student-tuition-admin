import { NextResponse } from "next/server";
import { getDb, initDb } from "@/lib/db";
import { requireAdminPermission, resolveSchoolScopeForAdmin } from "@/lib/authHelper";
import { validateStudentCatalogScope } from "@/server/db/migrate-school-catalog";
import { parseZaloChatIdInput } from "@/lib/zaloBotPayload";
import { createLogger } from "@/lib/logger";

const log = createLogger("api/students/create");

const schoolStudentCreateQueues = new Map<string, Promise<unknown>>();

async function withSchoolStudentCreateLock<T>(schoolId: string, fn: () => Promise<T>): Promise<T> {
  const key = (schoolId || "school-default").trim() || "school-default";
  const prev = schoolStudentCreateQueues.get(key) ?? Promise.resolve();
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const tail = prev.then(
    () => gate,
    () => gate
  );
  schoolStudentCreateQueues.set(key, tail);
  await prev.catch(() => {});
  try {
    return await fn();
  } finally {
    release();
    if (schoolStudentCreateQueues.get(key) === tail) {
      schoolStudentCreateQueues.delete(key);
    }
  }
}

export async function handleStudentsPost(req: Request) {
  try {
    await initDb();
    const authCheck = await requireAdminPermission(req, "students.create");
    if (!authCheck.authorized) {
      return authCheck.errorResponse!;
    }
    const db = getDb();
    const body = await req.json();
    const scopeAdmin = authCheck.admin!;

    const {
      name,
      phone,
      school_id,
      zalo_link,
      zalo_chat_id,
      level_id,
      subject_id,
      class_id,
      time_slot_id,
      teacher_id,
      tuition_package_id,
      start_date,
      duration_mode,
      sessions_per_week,
      hours_per_week,
      registered_days,
      study_time_detail,
      schedule_details_json,
      schedule_preset_name,
      is_discount_enabled,
      discount_percent,
      discount_reason,
    } = body;

    const targetSchoolId = await resolveSchoolScopeForAdmin(req, scopeAdmin, school_id);

    if (!name || !String(name).trim() || !level_id || !String(level_id).trim()) {
      return NextResponse.json(
        { success: false, message: "Vui lòng điền đầy đủ tên học sinh và level!" },
        { status: 400 }
      );
    }

    const parsedChatId = parseZaloChatIdInput(zalo_chat_id);
    if (!parsedChatId.ok) {
      return NextResponse.json(
        { success: false, message: parsedChatId.error || "Mã Zalo Chat ID không hợp lệ!" },
        { status: 400 }
      );
    }

    const canManageTuition =
      scopeAdmin.is_owner === 1 ||
      scopeAdmin.permissions.includes("*") ||
      scopeAdmin.permissions.includes("tuition.override");

    const finalTuitionPkgId =
      canManageTuition && tuition_package_id ? String(tuition_package_id).trim() : null;
    const finalIsDiscountEnabled = canManageTuition && is_discount_enabled ? 1 : 0;
    const finalDiscountPercent = canManageTuition
      ? Math.min(100, Math.max(0, Number(discount_percent) || 0))
      : 0;
    const finalDiscountReason =
      canManageTuition && discount_reason ? String(discount_reason).trim() : "";

    const catalogError = await validateStudentCatalogScope(db, targetSchoolId, {
      levelId: String(level_id),
      subjectId: subject_id ? String(subject_id) : null,
      tuitionPackageId: finalTuitionPkgId,
      classId: class_id ? String(class_id) : null,
      teacherId: teacher_id ? String(teacher_id) : null,
      scheduleDetailsJson: schedule_details_json ? String(schedule_details_json) : null,
    });
    if (catalogError) {
      return NextResponse.json({ success: false, message: catalogError }, { status: 400 });
    }

    const formattedZalo =
      zalo_link && zalo_link.trim() !== ""
        ? zalo_link.startsWith("http")
          ? zalo_link
          : phone
            ? `https://zalo.me/${phone.replace(/\D/g, "")}`
            : ""
        : phone
          ? `https://zalo.me/${phone.replace(/\D/g, "")}`
          : "";

    const parsedSessions =
      sessions_per_week === undefined ||
      sessions_per_week === null ||
      sessions_per_week === "" ||
      Number.isNaN(Number(sessions_per_week))
        ? 3
        : Math.max(0, Number(sessions_per_week));
    const parsedHours =
      hours_per_week === undefined ||
      hours_per_week === null ||
      hours_per_week === "" ||
      Number.isNaN(Number(hours_per_week))
        ? 3
        : Math.max(0, Number(hours_per_week));

    const normalizedSchoolId = (targetSchoolId || "school-default").trim() || "school-default";
    const id = await withSchoolStudentCreateLock(normalizedSchoolId, async () => {
      const studentId = `stu-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
      let studentCode = "";
      try {
        const allCodesRes = await db.execute({
          sql: `SELECT student_code FROM students
                WHERE COALESCE(NULLIF(school_id, ''), 'school-default') = ?`,
          args: [normalizedSchoolId],
        });
        let maxNum = 0;
        const usedCodes = new Set<string>();
        for (const row of allCodesRes.rows) {
          if (!row.student_code) continue;
          const rawCode = String(row.student_code).trim().toUpperCase();
          if (!rawCode) continue;
          usedCodes.add(rawCode);
          const m = rawCode.match(/^HS[-_]?0*(\d+)$/i);
          if (m) {
            const num = parseInt(m[1], 10);
            if (num > maxNum) maxNum = num;
          }
        }
        let nextNum = maxNum;
        do {
          nextNum += 1;
          studentCode = `HS${String(nextNum).padStart(2, "0")}`;
        } while (usedCodes.has(studentCode));
      } catch {
        studentCode = `HS${Math.floor(1000 + Math.random() * 9000)}`;
      }

      await db.execute({
        sql: `INSERT INTO students (
                id, school_id, student_code, name, phone, zalo_link, zalo_chat_id, level_id, subject_id, class_id, time_slot_id, teacher_id, tuition_package_id,
                start_date, duration_mode, sessions_per_week, hours_per_week, registered_days, study_time_detail, schedule_details_json, schedule_preset_name,
                is_discount_enabled, discount_percent, discount_reason
              )
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          studentId,
          normalizedSchoolId,
          studentCode,
          String(name).trim(),
          phone ? String(phone).trim() : "",
          formattedZalo,
          parsedChatId.chatId,
          String(level_id).trim(),
          subject_id || null,
          class_id || null,
          time_slot_id || "",
          teacher_id || null,
          finalTuitionPkgId,
          start_date ? String(start_date).trim() : null,
          duration_mode || "by_hours",
          parsedSessions,
          parsedHours,
          registered_days || "",
          study_time_detail || "",
          schedule_details_json || "[]",
          schedule_preset_name ? String(schedule_preset_name).trim() : "",
          finalIsDiscountEnabled,
          finalDiscountPercent,
          finalDiscountReason,
        ],
      });

      return studentId;
    });

    return NextResponse.json({
      success: true,
      message: "Thêm học sinh mới thành công!",
      student_id: id,
    });
  } catch (error: unknown) {
    log.error("Students POST Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Internal Server Error" },
      { status: 500 }
    );
  }
}
