import { getDb, initDb } from "@/lib/db";
import { formatMinutes, formatVND, getDayNameVi, getTodayDateStr } from "@/lib/tuition";
import { appendLedger, getStudentSessionMinutes, getWalletBalance } from "@/lib/wallet";
import { normalizeVietnameseTimeRange } from "@/lib/aiStudentSchedule";
import { findScopedCatalog } from "@/lib/aiCatalogDb";
import { formatConfirmationPrompt } from "@/lib/aiConfirmGuard";
import { checkAiClassScheduleCapacity } from "@/lib/aiPaymentAndCapacityHelpers";
import { findStudentInSchool, normalizeMonthParam } from "@/lib/aiToolsQuery";
import { cleanupMakeupLessonOnReset } from "@/server/services/attendance-helpers";
import type { AiToolExecutionResult } from "@/lib/aiCenterManageTool";
import type { DbRow } from "@/lib/types";

export async function deleteStudentAction(
  schoolId: string,
  args: DbRow,
  confirmed?: boolean
): Promise<AiToolExecutionResult> {
  await initDb();
  const db = getDb();
  const key = String(args.student_name_or_code || "").trim();
  if (!key) return { success: false, message: "Thiếu tên hoặc mã học sinh cần xóa!" };

  const st = await findStudentInSchool(schoolId, key);
  if (!st) return { success: false, message: `Không tìm thấy học sinh nào khớp với "${key}"!` };

  const [payRes, lesRes] = await Promise.all([
    db.execute({
      sql: "SELECT COUNT(*) AS c FROM student_payments WHERE student_id = ?",
      args: [st.id],
    }),
    db.execute({ sql: "SELECT COUNT(*) AS c FROM lessons WHERE student_id = ?", args: [st.id] }),
  ]);

  if (!confirmed) {
    return {
      success: true,
      requires_confirmation: true,
      confirm_args: { student_name_or_code: st.student_code || st.name },
      message: formatConfirmationPrompt({
        actionTitle: "XÓA VĨNH VIỄN hồ sơ học sinh",
        targetLabel: `${st.name} (${st.student_code || st.phone || st.id})`,
        details: [
          `Sẽ xóa toàn bộ dữ liệu liên quan: ${Number(payRes.rows[0]?.c || 0)} phiếu học phí, ${Number(lesRes.rows[0]?.c || 0)} buổi điểm danh, ví giờ học bù và nhật ký trạng thái.`,
        ],
        warning:
          "Nếu chỉ muốn cho nghỉ/bảo lưu mà vẫn giữ lịch sử, hãy dùng 'Bảo lưu' hoặc 'Nghỉ học'. Xóa sẽ mất vĩnh viễn dữ liệu!",
      }),
    };
  }

  const depTables = [
    "student_monthly_tuitions",
    "makeup_classes",
    "student_payments",
    "student_status_logs",
    "lessons",
    "hour_ledger",
    "billing_cycles",
    "student_plans",
    "tuition_reminders",
  ];
  for (const tbl of depTables) {
    await db.execute({ sql: `DELETE FROM ${tbl} WHERE student_id = ?`, args: [st.id] });
  }
  await db.execute({ sql: "DELETE FROM students WHERE id = ?", args: [st.id] });

  return {
    success: true,
    message: `✅ Đã xóa vĩnh viễn học sinh **${st.name}** (\`${st.student_code}\`) và toàn bộ dữ liệu liên quan.`,
    data: { deleted_student_id: st.id },
  };
}

export async function manageTuitionOverrideAction(
  schoolId: string,
  args: DbRow
): Promise<AiToolExecutionResult> {
  await initDb();
  const db = getDb();
  const st = await findStudentInSchool(schoolId, String(args.student_name_or_code || "").trim());
  if (!st) {
    return {
      success: false,
      message: `Không tìm thấy học sinh khớp với "${String(args.student_name_or_code || "")}".`,
    };
  }

  const month = normalizeMonthParam(args.month);
  if (args.action === "reset") {
    await db.execute({
      sql: "DELETE FROM student_monthly_tuitions WHERE student_id = ? AND month = ?",
      args: [st.id, month],
    });
    return {
      success: true,
      message: `✅ Đã khôi phục mức học phí chuẩn cho **${st.name}** (\`${st.student_code}\`) kỳ **${month}**.`,
      data: { student_id: st.id, month, reset: true },
    };
  }

  const parsedAmount = Number(args.amount);
  if (!Number.isFinite(parsedAmount) || parsedAmount < 0) {
    return { success: false, message: "Vui lòng nhập số tiền học phí điều chỉnh hợp lệ (>= 0đ)." };
  }
  const finalAmount = Math.round(parsedAmount);
  const note = String(args.note || "Điều chỉnh qua Trợ lý AI/Zalo").trim();
  const id = `override-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;

  await db.execute({
    sql: `INSERT INTO student_monthly_tuitions (id, student_id, month, amount, note, items_json, updated_at)
          VALUES (?, ?, ?, ?, ?, '[]', CURRENT_TIMESTAMP)
          ON CONFLICT(student_id, month) DO UPDATE SET
            amount = excluded.amount, note = excluded.note, items_json = excluded.items_json, updated_at = CURRENT_TIMESTAMP`,
    args: [id, st.id, month, finalAmount, note],
  });

  return {
    success: true,
    message: `✅ Đã điều chỉnh học phí kỳ **${month}** của **${st.name}** (\`${st.student_code}\`) thành **${formatVND(finalAmount)}**${note ? ` (${note})` : ""}.`,
    data: { student_id: st.id, month, amount: finalAmount },
  };
}

export async function scheduleMakeupAction(
  schoolId: string,
  args: DbRow
): Promise<AiToolExecutionResult> {
  await initDb();
  const db = getDb();
  const st = await findStudentInSchool(schoolId, String(args.student_name_or_code || "").trim());
  if (!st) {
    return {
      success: false,
      message: `Không tìm thấy học sinh khớp với "${String(args.student_name_or_code || "")}".`,
    };
  }

  const action = String(args.action || "schedule")
    .trim()
    .toLowerCase();
  const note = String(args.note || args.reason || "").trim();

  if (action === "report_absence") {
    const reqAbs = String(args.absence_date || args.makeup_date || "").trim();
    const absDate = /^\d{4}-\d{2}-\d{2}$/.test(reqAbs) ? reqAbs : getTodayDateStr();
    const existRes = await db.execute({
      sql: "SELECT id FROM makeup_classes WHERE student_id = ? AND absence_date = ? LIMIT 1",
      args: [st.id, absDate],
    });
    if (existRes.rows.length > 0) {
      return {
        success: false,
        message: `Học sinh **${st.name}** (\`${st.student_code}\`) đã có bản ghi báo nghỉ ngày ${absDate} rồi.`,
      };
    }
    const plannedMin = (await getStudentSessionMinutes(st.id)) || 90;
    const mkId = `mk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    await db.execute({
      sql: `INSERT INTO makeup_classes (
              id, student_id, student_name, student_phone, absence_date, absence_reason, absence_minutes, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')`,
      args: [
        mkId,
        st.id,
        st.name,
        st.phone || "",
        absDate,
        note || "Báo nghỉ qua Trợ lý AI/Zalo",
        plannedMin,
      ],
    });
    await appendLedger({
      studentId: st.id,
      type: "REFUND",
      minutes: plannedMin,
      refType: "absence",
      refId: mkId,
      note: `Báo nghỉ ngày ${absDate} qua Trợ lý AI (+${formatMinutes(plannedMin)})`,
      createdBy: "ai_assistant",
    });
    return {
      success: true,
      message: `✅ Đã ghi nhận báo nghỉ ngày **${absDate}** cho **${st.name}** (\`${st.student_code}\`) và cộng **+${formatMinutes(plannedMin)}** vào Ví Giờ Học (chờ xếp bù).`,
      data: { makeup_id: mkId, absence_date: absDate, credited_minutes: plannedMin },
    };
  }

  if (action === "complete") {
    const dateFilter = String(args.makeup_date || "").trim();
    const mkRes = await db.execute({
      sql: `SELECT * FROM makeup_classes
            WHERE student_id = ? AND status IN ('scheduled', 'pending')
            ORDER BY CASE WHEN makeup_date = ? THEN 0 ELSE 1 END,
                     CASE WHEN status = 'scheduled' THEN 0 ELSE 1 END,
                     created_at DESC LIMIT 1`,
      args: [st.id, dateFilter],
    });
    if (mkRes.rows.length === 0) {
      return {
        success: false,
        message: `Học sinh **${st.name}** hiện không có buổi học bù nào đang chờ hoàn thành.`,
      };
    }
    const mk = mkRes.rows[0];
    const usedMin =
      Number(mk.makeup_minutes) ||
      Number(mk.absence_minutes) ||
      (await getStudentSessionMinutes(st.id)) ||
      60;
    await db.execute({
      sql: "UPDATE makeup_classes SET status = 'completed' WHERE id = ?",
      args: [mk.id],
    });
    if (mk.lesson_id) {
      await db.execute({
        sql: "UPDATE lessons SET status = 'attended', actual_minutes = ? WHERE id = ?",
        args: [usedMin, String(mk.lesson_id)],
      });
    }
    await appendLedger({
      studentId: st.id,
      type: "CONSUME",
      minutes: -usedMin,
      refType: "makeup_completed",
      refId: String(mk.id),
      note: `Hoàn thành học bù qua Trợ lý AI (-${formatMinutes(usedMin)})`,
      createdBy: "ai_assistant",
    });
    return {
      success: true,
      message: `✅ Đã xác nhận hoàn thành buổi học bù cho **${st.name}** (\`${st.student_code}\`) và khấu trừ **-${formatMinutes(usedMin)}** từ Ví Giờ Học.`,
      data: { makeup_id: String(mk.id), consumed_minutes: usedMin },
    };
  }

  if (action === "cancel") {
    const dateFilter = String(args.makeup_date || "").trim();
    const mkRes = await db.execute({
      sql: `SELECT * FROM makeup_classes WHERE student_id = ? AND status = 'scheduled'
            ORDER BY CASE WHEN makeup_date = ? THEN 0 ELSE 1 END, created_at DESC LIMIT 1`,
      args: [st.id, dateFilter],
    });
    if (mkRes.rows.length === 0) {
      return {
        success: false,
        message: `Học sinh **${st.name}** hiện không có lịch học bù đã xếp nào để hủy.`,
      };
    }
    const mk = mkRes.rows[0];
    await cleanupMakeupLessonOnReset(db, {
      id: String(mk.id),
      student_id: mk.student_id,
      makeup_date: mk.makeup_date,
      makeup_start_time: mk.makeup_start_time,
      lesson_id: mk.lesson_id,
    });
    await db.execute({
      sql: `UPDATE makeup_classes
            SET makeup_date = NULL, makeup_time = NULL, makeup_start_time = NULL,
                makeup_end_time = NULL, makeup_slot_id = NULL, lesson_id = NULL, status = 'pending'
            WHERE id = ?`,
      args: [mk.id],
    });
    return {
      success: true,
      message: `✅ Đã hủy lịch học bù đã xếp (ngày nghỉ ${mk.absence_date}) của **${st.name}** (\`${st.student_code}\`) và hoàn trả giờ về quỹ chờ xếp lại.`,
      data: { makeup_id: String(mk.id), status: "pending" },
    };
  }

  const makeupDate = String(args.makeup_date || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(makeupDate)) {
    return {
      success: false,
      message: "Vui lòng nhập ngày học bù dạng YYYY-MM-DD (VD: 2026-12-02).",
    };
  }

  const timeRange = normalizeVietnameseTimeRange(args.makeup_time || "18:00 - 19:30");
  const plannedMin = Math.max(30, Math.round(timeRange.hoursPerSession * 60));
  const clsMatch = args.class_name
    ? await findScopedCatalog("class", schoolId, args.class_name, false)
    : null;
  const targetClassId = clsMatch?.id || st.class_id || null;

  const [wallet, pendingRes] = await Promise.all([
    getWalletBalance(st.id),
    db.execute({
      sql: `SELECT id, absence_date, absence_reason, absence_minutes
            FROM makeup_classes WHERE student_id = ? AND status = 'pending' ORDER BY created_at ASC LIMIT 1`,
      args: [st.id],
    }),
  ]);

  if (wallet.available_minutes < plannedMin) {
    return {
      success: false,
      message: `Học sinh **${st.name}** (\`${st.student_code}\`) hiện chỉ còn **${formatMinutes(wallet.available_minutes)}** trong Ví giờ học bù (cần **${formatMinutes(plannedMin)}**). Vui lòng ghi nhận báo nghỉ buổi chính khóa trước khi xếp bù!`,
    };
  }

  if (targetClassId) {
    const capCheck = await checkAiClassScheduleCapacity({
      classId: targetClassId,
      scheduleSlots: [
        {
          day: getDayNameVi(makeupDate),
          start_time: timeRange.startTime,
          end_time: timeRange.endTime,
        },
      ],
      makeupDate,
    });
    if (!capCheck.ok) {
      return { success: false, message: capCheck.error || "Lớp học bù đã đầy sĩ số!" };
    }
  }

  const pendingRow = pendingRes.rows[0];
  let makeupId = pendingRow?.id ? String(pendingRow.id) : "";
  let absenceDate = pendingRow?.absence_date ? String(pendingRow.absence_date) : "";
  const origMinutes = Number(pendingRow?.absence_minutes || 0);

  if (!makeupId) {
    const reqAbs = String(args.absence_date || "").trim();
    absenceDate = /^\d{4}-\d{2}-\d{2}$/.test(reqAbs) ? reqAbs : getTodayDateStr();
    makeupId = `mk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    await db.execute({
      sql: `INSERT INTO makeup_classes (
              id, student_id, student_name, student_phone, absence_date, absence_reason, absence_minutes, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')`,
      args: [
        makeupId,
        st.id,
        st.name,
        st.phone || "",
        absenceDate,
        note || "Sử dụng quỹ giờ tích lũy qua Trợ lý AI/Zalo",
        plannedMin,
      ],
    });
  } else if (origMinutes > plannedMin) {
    const remMin = origMinutes - plannedMin;
    const remId = `mk-rem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    await db.execute({
      sql: `INSERT INTO makeup_classes (
              id, student_id, student_name, student_phone, absence_date, absence_reason, absence_minutes, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')`,
      args: [
        remId,
        st.id,
        st.name,
        st.phone || "",
        absenceDate,
        `Phần dư còn lại (${remMin} phút) từ ca nghỉ ${absenceDate}`,
        remMin,
      ],
    });
  }

  const tcMatch = args.teacher_name
    ? await findScopedCatalog("teacher", schoolId, args.teacher_name, false)
    : null;
  const teacherId = tcMatch?.id || st.teacher_id || null;
  const lessonId = `ls-mk-${st.id}-${makeupDate}-${timeRange.startTime.replace(/:/g, "")}`;

  await db.execute({
    sql: `INSERT INTO lessons (id, student_id, date, start_time, planned_minutes, class_id, teacher_id, kind, status, reason, created_by)
          VALUES (?, ?, ?, ?, ?, ?, ?, 'makeup', 'scheduled', ?, 'ai_schedule_makeup')
          ON CONFLICT(student_id, date, start_time, kind) DO UPDATE SET
            planned_minutes = excluded.planned_minutes,
            class_id = COALESCE(excluded.class_id, lessons.class_id),
            teacher_id = COALESCE(excluded.teacher_id, lessons.teacher_id),
            kind = 'makeup', status = 'scheduled', reason = excluded.reason`,
    args: [
      lessonId,
      st.id,
      makeupDate,
      timeRange.startTime,
      plannedMin,
      targetClassId,
      teacherId,
      note || `Bù buổi nghỉ ${absenceDate}`,
    ],
  });

  const persistedLessonRes = await db.execute({
    sql: "SELECT id FROM lessons WHERE student_id = ? AND date = ? AND start_time = ? AND kind = 'makeup' LIMIT 1",
    args: [st.id, makeupDate, timeRange.startTime],
  });
  const persistedLessonId =
    persistedLessonRes.rows.length > 0 ? String(persistedLessonRes.rows[0].id) : lessonId;

  await db.execute({
    sql: `UPDATE makeup_classes
          SET makeup_date = ?, makeup_time = ?, makeup_start_time = ?, makeup_end_time = ?,
              makeup_minutes = ?, class_id = ?, makeup_teacher_id = ?, lesson_id = ?, note = ?, status = 'scheduled'
          WHERE id = ?`,
    args: [
      makeupDate,
      timeRange.detail,
      timeRange.startTime,
      timeRange.endTime,
      plannedMin,
      targetClassId,
      teacherId,
      persistedLessonId,
      note,
      makeupId,
    ],
  });

  return {
    success: true,
    message: `✅ Đã xếp lịch học bù cho **${st.name}** (\`${st.student_code}\`): Ngày **${makeupDate}** lúc **${timeRange.detail}**${tcMatch ? ` (GV: ${tcMatch.label})` : ""}.`,
    data: {
      makeup_id: makeupId,
      lesson_id: persistedLessonId,
      makeup_date: makeupDate,
      makeup_time: timeRange.detail,
    },
  };
}
