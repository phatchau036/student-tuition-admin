import { getDb, initDb } from "@/lib/db";
import { appendLedger, getStudentSessionMinutes } from "@/lib/wallet";
import {
  formatMinutes,
  formatVND,
  getDayNameVi,
  getTodayDateStr,
  timeToMinutes,
} from "@/lib/tuition";
import { sendZaloBotTextMessage } from "@/lib/zaloBot";
import { getSchoolSettings } from "@/server/settings/schoolSettings";
import { doesScheduleDayMatch } from "@/lib/scheduleDetailParser";
import {
  findMatchingRegularLesson,
  minutesToClampedHm,
  normalizeStartTimeHm,
  resolveStudentShiftSlotOnDay,
  syncAbsenceMakeupForShift,
  upsertMakeupLessonAndBacklink,
} from "@/server/services/teacher-attendance";
import { findScopedCatalog } from "@/lib/aiCatalogDb";
import {
  computeStudentMonthTuition,
  findStudentInSchool,
  normalizeMonthParam,
  STRICT_SCHOOL_SCOPE,
  strictScopedAlias,
} from "@/lib/aiToolsQuery";
import type { DbRow, StudentStatus } from "@/lib/types";
import type { AiToolExecutionResult } from "@/lib/aiCenterManageTool";

async function resolveBotTokenForTools(schoolId: string): Promise<string> {
  const schoolCfg = await getSchoolSettings(schoolId);
  let botToken = schoolCfg.zalo_bot_token.trim();

  if (!botToken && (!schoolId || schoolId === "school-default")) {
    const db = getDb();
    const tokenRes = await db.execute("SELECT value FROM settings WHERE key = 'zalo_bot_token'");
    if (tokenRes.rows.length > 0 && tokenRes.rows[0].value) {
      botToken = String(tokenRes.rows[0].value).trim();
    }
  }
  return botToken;
}

export async function executeAiCoreActionTool(
  toolName: string,
  args: DbRow,
  schoolId: string
): Promise<AiToolExecutionResult> {
  await initDb();
  const db = getDb();

  // ----------------------------------------------------
  // TOOL: Điểm danh & Báo nghỉ (1 học sinh hoặc cả lớp)
  // ----------------------------------------------------
  if (toolName === "mark_attendance_action") {
    const searchKey = String(args.student_name_or_code || "").trim();
    const classQuery = String(args.class_name || "").trim();
    const rawStatus = String(args.status || "").trim();
    if (!["attended", "absent_excused", "absent_unexcused"].includes(rawStatus)) {
      return {
        success: false,
        message:
          "Trạng thái điểm danh không hợp lệ! Chỉ chấp nhận: attended (Có mặt), absent_excused (Vắng có phép), absent_unexcused (Vắng không phép).",
      };
    }
    const status = rawStatus as "attended" | "absent_excused" | "absent_unexcused";

    const rawArgStart = args.start_time ? String(args.start_time).trim() : "";
    const normalizedArgStart = rawArgStart ? normalizeStartTimeHm(rawArgStart, "") : "";
    if (rawArgStart && !normalizedArgStart) {
      return {
        success: false,
        message: `Giờ học "${rawArgStart}" không hợp lệ! Vui lòng nhập dạng HH:MM (VD: 18:00).`,
      };
    }

    const targetDate = /^\d{4}-\d{2}-\d{2}$/.test(String(args.date || "").trim())
      ? String(args.date).trim()
      : getTodayDateStr();
    const notes = args.notes ? String(args.notes).trim() : "";
    const homework = args.homework ? String(args.homework).trim() : "";
    const rating = Math.min(5, Math.max(1, Number(args.rating) || 5));

    const schoolCfg = await getSchoolSettings(schoolId);
    const defaultSessionMin = Number(schoolCfg.default_minutes_per_session || 90);
    const dayName = getDayNameVi(targetDate);

    const hasStudentRegularScheduleOnDay = (st: {
      registered_days?: string;
      schedule_details_json?: string;
    }): boolean => {
      try {
        if (st.schedule_details_json) {
          const parsed = JSON.parse(String(st.schedule_details_json));
          if (Array.isArray(parsed) && parsed.length > 0) {
            return parsed.some((it) => it?.day && doesScheduleDayMatch(String(it.day), dayName));
          }
        }
      } catch {
        /* Fallback xuống registered_days */
      }
      const regDays = String(st.registered_days || "")
        .split(",")
        .map((d) => d.trim())
        .filter(Boolean);
      return regDays.some((d) => doesScheduleDayMatch(d, dayName));
    };

    const markSingleStudent = async (st: {
      id: string;
      student_code: string;
      name: string;
      phone?: string;
      class_id: string | null;
      teacher_id: string | null;
      registered_days?: string;
      study_time_detail: string;
      schedule_details_json?: string;
    }): Promise<string> => {
      const [mkOnDateRes, regOnDateRes] = await Promise.all([
        db.execute({
          sql: `SELECT id, lesson_id, makeup_minutes, absence_minutes, makeup_start_time, class_id, makeup_teacher_id, status
                FROM makeup_classes
                WHERE student_id = ? AND makeup_date = ? AND status IN ('scheduled', 'completed')
                ORDER BY CASE WHEN makeup_start_time = ? THEN 0 ELSE 1 END, created_at ASC`,
          args: [st.id, targetDate, normalizedArgStart || ""],
        }),
        db.execute({
          sql: `SELECT id, start_time FROM lessons
                WHERE student_id = ? AND date = ? AND COALESCE(kind, 'regular') != 'makeup'
                LIMIT 1`,
          args: [st.id, targetDate],
        }),
      ]);

      const hasRegularOnDay = hasStudentRegularScheduleOnDay(st) || regOnDateRes.rows.length > 0;
      const matchedMk =
        (normalizedArgStart
          ? mkOnDateRes.rows.find(
              (m) => normalizeStartTimeHm(m.makeup_start_time, "") === normalizedArgStart
            )
          : undefined) || mkOnDateRes.rows[0];

      // Nếu ngày đó học sinh KHÔNG có lịch chính khóa mà chỉ có lịch học bù -> cập nhật trực tiếp buổi bù, không tạo regular giả
      if (matchedMk && !hasRegularOnDay) {
        const mkId = String(matchedMk.id);
        const mkStartTime = normalizeStartTimeHm(
          normalizedArgStart || matchedMk.makeup_start_time,
          "18:00"
        );
        const usedMin =
          Number(matchedMk.makeup_minutes) ||
          Number(matchedMk.absence_minutes) ||
          defaultSessionMin;

        await upsertMakeupLessonAndBacklink({
          db,
          matchedMk: {
            id: mkId,
            lesson_id: matchedMk.lesson_id ? String(matchedMk.lesson_id) : null,
          },
          studentId: st.id,
          date: targetDate,
          startTime: mkStartTime,
          usedMin,
          classId: matchedMk.class_id ? String(matchedMk.class_id) : st.class_id,
          teacherId: matchedMk.makeup_teacher_id
            ? String(matchedMk.makeup_teacher_id)
            : st.teacher_id,
          status,
          notes,
          homework,
          rating,
          createdBy: "ai_assistant",
        });

        if (status === "attended" && String(matchedMk.status) === "scheduled") {
          await db.execute({
            sql: "UPDATE makeup_classes SET status = 'completed' WHERE id = ?",
            args: [mkId],
          });
          await appendLedger({
            studentId: st.id,
            type: "CONSUME",
            minutes: -usedMin,
            refType: "makeup_completed",
            refId: mkId,
            note: `AI hoàn thành học bù ngày ${targetDate} (-${formatMinutes(usedMin)})`,
            createdBy: "ai_assistant",
          });
        } else if (status !== "attended" && String(matchedMk.status) === "completed") {
          await db.execute({
            sql: "UPDATE makeup_classes SET status = 'scheduled' WHERE id = ?",
            args: [mkId],
          });
          await db.execute({
            sql: "DELETE FROM hour_ledger WHERE student_id = ? AND ref_type IN ('makeup_completed', 'makeup') AND ref_id = ?",
            args: [st.id, mkId],
          });
        }

        return `${st.name} (${st.student_code}, học bù ${mkStartTime})`;
      }

      const slotInfo = resolveStudentShiftSlotOnDay(
        st,
        dayName,
        normalizedArgStart || undefined,
        defaultSessionMin
      );
      const startTime = normalizeStartTimeHm(
        normalizedArgStart || slotInfo.start_time || "18:00",
        "18:00"
      );

      const plannedMinutes =
        slotInfo.planned_minutes || (await getStudentSessionMinutes(st.id)) || defaultSessionMin;
      const actualMinutes = status === "attended" ? plannedMinutes : 0;

      const matchedReg = await findMatchingRegularLesson({
        db,
        studentId: st.id,
        date: targetDate,
        startTime,
        plannedMinutes,
      });
      const canonicalStartTime = matchedReg
        ? normalizeStartTimeHm(matchedReg.start_time, startTime)
        : startTime;

      if (matchedReg) {
        await db.execute({
          sql: `UPDATE lessons
                SET status = ?, planned_minutes = ?, actual_minutes = ?,
                    teacher_notes = ?,
                    homework = CASE WHEN ? != '' THEN ? ELSE homework END,
                    rating = ?
                WHERE id = ?`,
          args: [
            status,
            plannedMinutes,
            actualMinutes,
            notes,
            homework,
            homework,
            rating,
            matchedReg.id,
          ],
        });
      } else {
        const lessonId = `les-${st.id}-${targetDate}-${canonicalStartTime.replace(/:/g, "")}`;
        await db.execute({
          sql: `INSERT INTO lessons (
            id, student_id, date, start_time, planned_minutes, actual_minutes,
            class_id, teacher_id, kind, status, teacher_notes, homework, rating, created_by
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'regular', ?, ?, ?, ?, 'ai_assistant')
          ON CONFLICT(student_id, date, start_time, kind) DO UPDATE SET
            status = excluded.status,
            planned_minutes = excluded.planned_minutes,
            actual_minutes = excluded.actual_minutes,
            teacher_notes = excluded.teacher_notes,
            homework = CASE WHEN excluded.homework != '' THEN excluded.homework ELSE lessons.homework END,
            rating = excluded.rating`,
          args: [
            lessonId,
            st.id,
            targetDate,
            canonicalStartTime,
            plannedMinutes,
            actualMinutes,
            st.class_id,
            st.teacher_id,
            status,
            notes,
            homework,
            rating,
          ],
        });
      }

      const endTime =
        slotInfo.end_time || minutesToClampedHm(timeToMinutes(canonicalStartTime) + plannedMinutes);
      await syncAbsenceMakeupForShift({
        db,
        studentId: st.id,
        studentName: st.name,
        studentPhone: st.phone || "",
        date: targetDate,
        startTime: canonicalStartTime,
        endTime,
        plannedMinutes,
        status,
        absenceReason: notes || "Trợ lý AI điểm danh vắng có phép",
        refundNote: `AI hoàn giờ nghỉ ngày ${targetDate} (+${formatMinutes(plannedMinutes)})`,
        createdBy: "ai_assistant",
      });

      return `${st.name} (${st.student_code}, ca ${canonicalStartTime})`;
    };

    const statusText =
      status === "attended"
        ? "Có mặt"
        : status === "absent_excused"
          ? "Vắng có phép (đã cộng giờ bù)"
          : "Vắng không phép";

    if (!searchKey && classQuery) {
      const cls = await findScopedCatalog("class", schoolId, classQuery, false);
      if (!cls) {
        return { success: false, message: `Không tìm thấy lớp học nào khớp với "${classQuery}"!` };
      }
      const clsStRes = await db.execute({
        sql: `SELECT id, student_code, name, phone, class_id, teacher_id, registered_days, study_time_detail, schedule_details_json
              FROM students
              WHERE class_id = ? AND ${STRICT_SCHOOL_SCOPE} AND COALESCE(NULLIF(status, ''), 'studying') = 'studying'
              ORDER BY name ASC`,
        args: [cls.id, schoolId, schoolId],
      });
      if (clsStRes.rows.length === 0) {
        return { success: false, message: `Lớp **${cls.label}** hiện chưa có học sinh đang học.` };
      }
      const marked: string[] = [];
      for (const r of clsStRes.rows) {
        marked.push(
          await markSingleStudent({
            id: String(r.id),
            student_code: String(r.student_code || ""),
            name: String(r.name || ""),
            phone: String(r.phone || ""),
            class_id: r.class_id ? String(r.class_id) : null,
            teacher_id: r.teacher_id ? String(r.teacher_id) : null,
            registered_days: String(r.registered_days || ""),
            study_time_detail: String(r.study_time_detail || ""),
            schedule_details_json: String(r.schedule_details_json || ""),
          })
        );
      }
      return {
        success: true,
        message: `✅ Đã điểm danh cả lớp **${cls.label}** (${marked.length} em) ngày **${targetDate}**: **${statusText}**.${homework ? ` Bài tập: "${homework}".` : ""}`,
        data: { class_id: cls.id, count: marked.length, status, date: targetDate },
      };
    }

    const st = await findStudentInSchool(schoolId, searchKey);
    if (!st) {
      return {
        success: false,
        message: `Không tìm thấy học sinh nào khớp với "${searchKey || classQuery}"!`,
      };
    }
    const label = await markSingleStudent(st);
    return {
      success: true,
      message: `✅ Đã điểm danh cho bé **${label}** ngày **${targetDate}**: **${statusText}**.${notes ? ` Nhận xét: "${notes}".` : ""}${homework ? ` Bài tập: "${homework}".` : ""}`,
    };
  }

  // ----------------------------------------------------
  // TOOL: Thay đổi trạng thái học viên (Bảo lưu / Nghỉ / Học lại)
  // ----------------------------------------------------
  if (toolName === "change_student_status_action") {
    const searchKey = String(args.student_name_or_code || "").trim();
    const actionType = args.action_type as "reserve" | "drop" | "resume";
    const reason = args.reason ? String(args.reason).trim() : "Trợ lý AI cập nhật theo lệnh Admin";
    const returnDate = args.return_date ? String(args.return_date).trim() : null;
    const effDate = getTodayDateStr();
    if (actionType === "reserve" && returnDate && returnDate < effDate) {
      return {
        success: false,
        message: `Ngày dự kiến đi học lại (${returnDate}) không được nhỏ hơn ngày hiệu lực (${effDate})!`,
      };
    }
    const month = effDate.slice(0, 7);
    const vnTimeParts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Ho_Chi_Minh",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(new Date());
    const nowTimestamp = `${effDate} ${vnTimeParts}`;

    const st = await findStudentInSchool(schoolId, searchKey);
    if (!st) {
      return { success: false, message: `Không tìm thấy học sinh nào khớp với "${searchKey}"!` };
    }

    const fromStatus = (st.status || "studying") as StudentStatus;
    let toStatus: StudentStatus = "studying";
    if (actionType === "reserve") toStatus = "reserved";
    else if (actionType === "drop") toStatus = "dropped";

    await db.execute({
      sql: `UPDATE students 
            SET status = ?, 
                status_date = ?, 
                expected_return_date = ?, 
                status_note = ?
            WHERE id = ?`,
      args: [toStatus, effDate, actionType === "reserve" ? returnDate : null, reason, st.id],
    });

    const logId = `log-${Date.now()}`;
    await db.execute({
      sql: `INSERT INTO student_status_logs 
            (id, student_id, action_type, from_status, to_status, effective_date, return_date, reason, logged_at, month)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        logId,
        st.id,
        actionType,
        fromStatus,
        toStatus,
        effDate,
        actionType === "reserve" ? returnDate : null,
        reason,
        nowTimestamp,
        month,
      ],
    });

    const actionDesc =
      actionType === "reserve"
        ? `Bảo lưu${returnDate ? ` (dự kiến học lại: ${returnDate})` : ""}`
        : actionType === "drop"
          ? "Nghỉ học hẳn"
          : "Đã quay lại đi học";

    return {
      success: true,
      message: `Đã cập nhật trạng thái học sinh **${st.name}** (\`${st.student_code}\`) thành: **${actionDesc}**. Lý do: "${reason}".`,
    };
  }

  // ----------------------------------------------------
  // TOOL: Gửi tin nhắn nhắc học phí Zalo Bot (Đơn lẻ hoặc Hàng loạt)
  // ----------------------------------------------------
  if (toolName === "send_tuition_reminder_action") {
    const botToken = await resolveBotTokenForTools(schoolId);
    if (!botToken) {
      return { success: false, message: "Trung tâm chưa cấu hình Zalo Bot Token!" };
    }

    const currentMonth = normalizeMonthParam(args.month);
    const remindAll = args.remind_all_unpaid === true || args.remind_all_unpaid === "true";
    const forceSend = args.force === true || args.force === "true";

    if (remindAll) {
      const todayStr = getTodayDateStr();
      const [stRes, payRes, todayRemindedRes] = await Promise.all([
        db.execute({
          sql: `SELECT id, student_code, name, level_id, tuition_package_id,
                       is_discount_enabled, discount_percent, zalo_chat_id
                FROM students
                WHERE ${STRICT_SCHOOL_SCOPE} AND COALESCE(status, 'studying') = 'studying'`,
          args: [schoolId, schoolId],
        }),
        db.execute({
          sql: `SELECT p.student_id
                FROM student_payments p
                JOIN students s ON p.student_id = s.id
                WHERE ? >= p.start_period AND ? <= p.end_period AND p.status = 'paid'
                  AND ${strictScopedAlias("s")}`,
          args: [currentMonth, currentMonth, schoolId, schoolId],
        }),
        db.execute({
          sql: `SELECT student_id FROM tuition_reminders
                WHERE ${STRICT_SCHOOL_SCOPE} AND month = ? AND DATE(reminded_at) = ?`,
          args: [schoolId, schoolId, currentMonth, todayStr],
        }),
      ]);

      const paidIds = new Set(payRes.rows.map((r) => String(r.student_id)));
      const remindedTodayIds = new Set(todayRemindedRes.rows.map((r) => String(r.student_id)));

      const unpaidCandidates = stRes.rows.filter(
        (r) => !paidIds.has(String(r.id)) && String(r.zalo_chat_id || "").trim() !== ""
      );

      if (unpaidCandidates.length === 0) {
        return {
          success: false,
          message: `Không có học sinh nào chưa đóng kỳ ${currentMonth} đã liên kết Zalo Chat ID để gửi Bot.`,
        };
      }

      let sentCount = 0;
      let skippedTodayCount = 0;
      let failedCount = 0;

      for (const r of unpaidCandidates) {
        const sid = String(r.id);
        if (!forceSend && remindedTodayIds.has(sid)) {
          skippedTodayCount++;
          continue;
        }

        const tuitionInfo = await computeStudentMonthTuition(
          schoolId,
          {
            id: sid,
            tuition_package_id: r.tuition_package_id ? String(r.tuition_package_id) : null,
            level_id: r.level_id ? String(r.level_id) : null,
            is_discount_enabled: Number(r.is_discount_enabled || 0),
            discount_percent: Number(r.discount_percent || 0),
          },
          currentMonth
        );

        const customMsg = args.custom_message ? String(args.custom_message).trim() : "";
        const msgText =
          customMsg ||
          `🔔 [NHẮC HỌC PHÍ TỰ ĐỘNG]\nTrung tâm xin thông báo học phí kỳ ${currentMonth} của bé ${r.name}: ${formatVND(tuitionInfo.amount)} (${tuitionInfo.packageName}).\nKính mong Quý Phụ Huynh kiểm tra và hoàn tất học phí cho bé. Xin cảm ơn!`;

        const sendRes = await sendZaloBotTextMessage(
          botToken,
          String(r.zalo_chat_id).trim(),
          msgText
        );
        if (sendRes.ok) {
          sentCount++;
          const reminderId = `remind-ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          await db.execute({
            sql: `INSERT INTO tuition_reminders (id, school_id, student_id, month, amount, channel, reminded_by, note)
                  VALUES (?, ?, ?, ?, ?, 'zalo_bot', 'Trợ Lý Admin', 'Nhắc hàng loạt qua Zalo/AI')`,
            args: [reminderId, schoolId, sid, currentMonth, tuitionInfo.amount],
          });
        } else {
          failedCount++;
        }
      }

      return {
        success: sentCount > 0 || skippedTodayCount > 0,
        message: `📨 Kết quả nhắc học phí kỳ ${currentMonth}: Đã gửi ${sentCount} em | Bỏ qua (đã nhắc hôm nay): ${skippedTodayCount} em | Thất bại: ${failedCount} em.`,
        data: { sent: sentCount, skipped_today: skippedTodayCount, failed: failedCount },
      };
    }

    const searchKey = String(args.student_name_or_code || "").trim();
    if (!searchKey) {
      return { success: false, message: "Vui lòng nhập Tên/Mã học sinh cần nhắc học phí!" };
    }

    const st = await findStudentInSchool(schoolId, searchKey);
    if (!st) {
      return { success: false, message: `Không tìm thấy học sinh nào khớp với "${searchKey}"!` };
    }

    if (!st.zalo_chat_id) {
      return {
        success: false,
        message: `Học sinh **${st.name}** (\`${st.student_code}\`) chưa liên kết Zalo Chat ID nên không thể gửi tin nhắn bot tự động!`,
      };
    }

    const tuitionInfo = await computeStudentMonthTuition(schoolId, st, currentMonth);
    const customMsg = args.custom_message ? String(args.custom_message).trim() : "";
    const messageText =
      customMsg ||
      `🔔 [NHẮC HỌC PHÍ TỰ ĐỘNG]\nTrung tâm xin thông báo học phí kỳ ${currentMonth} của bé ${st.name}: ${formatVND(tuitionInfo.amount)} (${tuitionInfo.packageName}).\nKính mong Quý Phụ Huynh kiểm tra và hoàn tất học phí cho bé qua Cổng Phụ Huynh nhé!`;

    const data = await sendZaloBotTextMessage(botToken, st.zalo_chat_id, messageText);
    if (!data.ok) {
      return {
        success: false,
        message: `Zalo Bot báo lỗi: ${data.description || "Gửi thất bại"}`,
      };
    }

    const reminderId = `remind-ai-${Date.now()}`;
    await db.execute({
      sql: `INSERT INTO tuition_reminders (id, school_id, student_id, month, amount, channel, reminded_by, note)
            VALUES (?, ?, ?, ?, ?, 'zalo_bot', 'Trợ Lý AI', 'Nhắc tự động theo lệnh Admin')`,
      args: [reminderId, schoolId, st.id, currentMonth, tuitionInfo.amount],
    });

    return {
      success: true,
      message: `Đã gửi tin nhắn nhắc học phí kỳ **${currentMonth}** (${formatVND(tuitionInfo.amount)}) qua Zalo Bot thành công cho bé **${st.name}**!`,
    };
  }

  return { success: false, message: `Không hỗ trợ công cụ: ${toolName}` };
}
