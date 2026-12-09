import { getDb, initDb } from "@/lib/db";
import {
  computeEndMonth,
  countCoveredMonths,
  formatVND,
  getNextMonthStr,
  getPreviousMonthStr,
  getTodayDateStr,
  proRatePaymentAmount,
} from "@/lib/tuition";
import { grantCycleForPayment, revokeCycleForUnpaid } from "@/lib/wallet";
import { createLogger } from "@/lib/logger";
import { buildAiStudentSchedule } from "@/lib/aiStudentSchedule";
import { findOrCreateLevel, findOrCreateSubject, findScopedCatalog } from "@/lib/aiCatalogDb";
import { matchCatalogItem } from "@/lib/aiCatalogMatch";
import { isLikelyZaloChatId, resolvePhoneAndZaloChatIdArgs } from "@/lib/aiZaloChatId";
import { updateSepaySettings } from "@/lib/aiSepayTool";
import {
  type AiToolExecutionResult,
  manageClassAction,
  manageTeacherAction,
} from "@/lib/aiCenterManageTool";
import {
  deleteStudentAction,
  manageTuitionOverrideAction,
  scheduleMakeupAction,
} from "@/lib/aiStudentExtraTool";
import { manageCatalogAction } from "@/lib/aiCatalogAndStaffTool";
import { manageStaffAction } from "@/lib/aiStaffTool";
import {
  computeStudentMonthTuition,
  findStudentInSchool,
  normalizeMonthParam,
  STRICT_SCHOOL_SCOPE,
  strictScopedAlias,
} from "@/lib/aiToolsQuery";
import type { DbRow } from "@/lib/types";

const log = createLogger("lib/aiToolsActions");

async function grantHoursForPaymentPeriod(
  studentId: string,
  startPeriod: string,
  endPeriod: string
): Promise<void> {
  try {
    let cursor = startPeriod;
    let safety = 0;
    while (safety < 24) {
      await grantCycleForPayment({
        studentId,
        cycleMonth: cursor,
        createdBy: "ai_assistant",
      });
      if (cursor === endPeriod) break;
      cursor = getNextMonthStr(cursor);
      safety++;
    }
  } catch (err) {
    log.error("grantHoursForPaymentPeriod error (safe continue):", { error: err });
  }
}

async function revokePaidMonthInAiTool(studentId: string, targetMonth: string): Promise<number> {
  const db = getDb();
  const activeRes = await db.execute({
    sql: `SELECT * FROM student_payments
          WHERE student_id = ? AND ? >= start_period AND ? <= end_period AND status = 'paid'`,
    args: [studentId, targetMonth, targetMonth],
  });

  for (const pay of activeRes.rows) {
    const sp = String(pay.start_period);
    const ep = String(pay.end_period);
    const totalMonths = countCoveredMonths(sp, ep);
    const totalAmount = Number(pay.amount || 0);

    if (sp === ep) {
      await db.execute({ sql: "DELETE FROM student_payments WHERE id = ?", args: [pay.id] });
    } else if (targetMonth === sp || targetMonth === ep) {
      const nextSp = targetMonth === sp ? getNextMonthStr(targetMonth) : sp;
      const nextEp = targetMonth === ep ? getPreviousMonthStr(targetMonth) : ep;
      if (nextSp <= nextEp) {
        const remMonths = countCoveredMonths(nextSp, nextEp);
        const newAmount = proRatePaymentAmount(totalAmount, totalMonths, remMonths);
        await db.execute({
          sql: "UPDATE student_payments SET start_period = ?, end_period = ?, amount = ? WHERE id = ?",
          args: [nextSp, nextEp, newAmount, pay.id],
        });
      } else {
        await db.execute({ sql: "DELETE FROM student_payments WHERE id = ?", args: [pay.id] });
      }
    } else {
      const prevEnd = getPreviousMonthStr(targetMonth);
      const nextStart = getNextMonthStr(targetMonth);
      const leftMonths = countCoveredMonths(sp, prevEnd);
      const rightMonths = countCoveredMonths(nextStart, ep);
      const leftAmount = proRatePaymentAmount(totalAmount, totalMonths, leftMonths);
      const rightAmount = proRatePaymentAmount(totalAmount, totalMonths, rightMonths);

      await db.execute({
        sql: "UPDATE student_payments SET end_period = ?, amount = ? WHERE id = ?",
        args: [prevEnd, leftAmount, pay.id],
      });

      if (nextStart <= ep) {
        const splitId = `pay-split-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        await db.execute({
          sql: `INSERT INTO student_payments (id, student_id, package_id, package_name, amount, paid_date, start_period, end_period, status, note, receipt_number)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'paid', ?, ?)`,
          args: [
            splitId,
            pay.student_id,
            pay.package_id,
            pay.package_name,
            rightAmount,
            pay.paid_date,
            nextStart,
            ep,
            pay.note || "Bảo lưu các tháng khác sau khi hủy đối soát tháng giữa",
            pay.receipt_number || null,
          ],
        });
      }
    }
  }

  try {
    await revokeCycleForUnpaid({
      studentId,
      cycleMonth: targetMonth,
      createdBy: "ai_assistant",
    });
  } catch (err) {
    log.error("revokeCycleForUnpaid error (safe continue):", { error: err });
  }

  return activeRes.rows.length;
}

async function requireStudent(schoolId: string, rawKey: unknown, missingMsg: string) {
  const key = String(rawKey || "").trim();
  if (!key) return { st: null, error: { success: false, message: missingMsg } };
  const st = await findStudentInSchool(schoolId, key);
  return st
    ? { st, error: null }
    : {
        st: null,
        error: { success: false, message: `Không tìm thấy học sinh nào khớp với "${key}"!` },
      };
}

function isClearValue(raw: unknown): boolean {
  const tok = String(raw ?? "")
    .trim()
    .toLowerCase();
  return ["clear", "none", "null", "gỡ", "go", "xóa", "xoa", "mặc định", "mac dinh"].includes(tok);
}

async function resolveScopedRelationUpdate(
  kind: "teacher" | "class" | "package",
  schoolId: string,
  rawVal: unknown,
  col: string,
  labelPrefix: string,
  clearLabel: string,
  notFoundTitle: string,
  updates: string[],
  sqlArgs: Array<string | number | null>,
  summaryParts: string[]
): Promise<AiToolExecutionResult | null> {
  if (rawVal === undefined || !String(rawVal).trim()) return null;
  if (isClearValue(rawVal)) {
    updates.push(`${col} = ?`);
    sqlArgs.push(null);
    summaryParts.push(`${labelPrefix}: ${clearLabel}`);
    return null;
  }
  const match = await findScopedCatalog(kind, schoolId, rawVal, false);
  if (!match) {
    return {
      success: false,
      message: `Không tìm thấy ${notFoundTitle} nào khớp với "${String(rawVal).trim()}"!`,
    };
  }
  updates.push(`${col} = ?`);
  sqlArgs.push(match.id);
  summaryParts.push(`${labelPrefix}: ${match.label}`);
  return null;
}

export async function executeAiExtendedActionTool(
  toolName: string,
  args: DbRow,
  schoolId: string,
  confirmed?: boolean,
  authCtx?: { isOwner?: boolean; permissions?: string[] }
): Promise<AiToolExecutionResult> {
  await initDb();
  const db = getDb();

  // ACTION: Tạo học sinh mới (lịch tự chọn, không ép time_slot_id cố định)
  if (toolName === "create_student_action") {
    const studentName = String(args.name || "").trim();
    if (!studentName) return { success: false, message: "Thiếu họ tên học sinh mới!" };

    const [allCodesRes, subResult, lvlResult, clsMatch, teacherMatch, customPkgMatch, pkgRes] =
      await Promise.all([
        db.execute({
          sql: `SELECT student_code FROM students WHERE ${STRICT_SCHOOL_SCOPE}`,
          args: [schoolId, schoolId],
        }),
        findOrCreateSubject(schoolId, args.subject_name),
        findOrCreateLevel(schoolId, args.level_name),
        findScopedCatalog("class", schoolId, args.class_name, false),
        findScopedCatalog("teacher", schoolId, args.teacher_name, false),
        args.package_name
          ? findScopedCatalog("package", schoolId, args.package_name, false)
          : Promise.resolve(null),
        db.execute({
          sql: `SELECT id, name FROM tuition_packages WHERE ${STRICT_SCHOOL_SCOPE} AND cycle_unit = 'month' AND cycle_value = 1 LIMIT 1`,
          args: [schoolId, schoolId],
        }),
      ]);

    let maxNum = 0;
    for (const row of allCodesRes.rows) {
      const m = /^HS[-_]?0*(\d+)$/i.exec(String(row.student_code || "").trim());
      if (m) maxNum = Math.max(maxNum, parseInt(m[1], 10));
    }
    const studentCode = `HS${String(maxNum + 1).padStart(2, "0")}`;
    const studentId = `stu-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;

    const levelId = lvlResult.id;
    const levelLabel = lvlResult.label;
    const levelNote = lvlResult.created ? " (đã tạo mới trình độ này, phụ thu 0đ)" : "";
    const subjectNote = subResult?.created ? " (đã tạo mới môn học)" : "";
    const pkgId = customPkgMatch?.id || (pkgRes.rows[0]?.id ? String(pkgRes.rows[0].id) : null);
    const contact = resolvePhoneAndZaloChatIdArgs(args.phone, args.zalo_chat_id);
    if (!contact.ok) {
      return { success: false, message: contact.error };
    }
    const rawPhone = contact.phone.mode === "set" ? contact.phone.phone : "";
    const zaloLink = contact.phone.mode === "set" ? `https://zalo.me/${contact.phone.digits}` : "";
    const zaloChatId = contact.zaloChatId.mode === "set" ? contact.zaloChatId.value : null;
    const schedule = buildAiStudentSchedule(args.days_of_week, args.time_detail);
    const reqStart = String(args.start_date || "").trim();
    const startDate = /^\d{4}-\d{2}-\d{2}$/.test(reqStart) ? reqStart : getTodayDateStr();
    const discountPct =
      args.discount_percent !== undefined && args.discount_percent !== null
        ? Math.min(100, Math.max(0, Number(args.discount_percent) || 0))
        : 0;
    const discountReason = args.discount_reason ? String(args.discount_reason).trim() : "";

    await db.execute({
      sql: `INSERT INTO students (
        id, school_id, student_code, name, phone, zalo_link, zalo_chat_id, level_id,
        subject_id, class_id, teacher_id, time_slot_id, tuition_package_id,
        start_date, registered_days, study_time_detail,
        schedule_details_json, duration_mode, sessions_per_week, hours_per_week,
        is_discount_enabled, discount_percent, discount_reason, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'by_hours', ?, ?, ?, ?, ?, 'studying')`,
      args: [
        studentId,
        schoolId,
        studentCode,
        studentName,
        rawPhone,
        zaloLink,
        zaloChatId,
        levelId,
        subResult?.id || null,
        clsMatch?.id || null,
        teacherMatch?.id || null,
        "",
        pkgId,
        startDate,
        schedule.registeredDays,
        schedule.studyTimeDetail,
        JSON.stringify(schedule.scheduleDetails),
        schedule.sessionsPerWeek,
        schedule.hoursPerWeek,
        discountPct > 0 ? 1 : 0,
        discountPct,
        discountReason,
      ],
    });

    const extraParts = [
      rawPhone ? `SĐT: ${rawPhone}` : "",
      zaloChatId ? `Zalo Chat ID: ${zaloChatId}` : "",
      clsMatch?.label ? `Lớp: ${clsMatch.label}` : "",
      teacherMatch?.label ? `GV: ${teacherMatch.label}` : "",
      customPkgMatch?.label ? `Gói: ${customPkgMatch.label}` : "",
      discountPct > 0 ? `Giảm ${discountPct}%` : "",
    ].filter(Boolean);
    return {
      success: true,
      message: `✅ Đã thêm học sinh **${studentName}** (Mã: \`${studentCode}\`). Môn: ${subResult?.label || "Cơ bản"}${subjectNote} | Trình độ: ${levelLabel}${levelNote} | Lịch: ${schedule.registeredDays} (${schedule.studyTimeDetail}, ${schedule.hoursPerWeek} giờ/tuần) | Ngày vào học: ${startDate}${extraParts.length ? ` | ${extraParts.join(" | ")}` : ""}.`,
      data: {
        student_id: studentId,
        student_code: studentCode,
        name: studentName,
        zalo_chat_id: zaloChatId,
        level_id: levelId,
        level_name: levelLabel,
        level_created: lvlResult.created,
        subject_name: subResult?.label || null,
      },
    };
  }

  // ACTION: Ghi nhận đóng tiền / hủy đóng tiền học phí
  if (toolName === "record_payment_action") {
    const found = await requireStudent(
      schoolId,
      args.student_name_or_code,
      "Thiếu tên hoặc mã học sinh cần đối soát học phí!"
    );
    if (found.error || !found.st) return found.error!;
    const st = found.st;

    const actionType = args.action_type === "mark_unpaid" ? "mark_unpaid" : "mark_paid";
    const month = normalizeMonthParam(args.month);

    if (actionType === "mark_unpaid") {
      const revokedCount = await revokePaidMonthInAiTool(st.id, month);
      if (revokedCount === 0) {
        return {
          success: true,
          message: `Học sinh ${st.name} (${st.student_code}) hiện chưa có bản ghi đã đóng tiền cho kỳ ${month}.`,
        };
      }
      return {
        success: true,
        message: `Đã chuyển kỳ ${month} của học sinh ${st.name} (${st.student_code}) về trạng thái CHƯA ĐÓNG và thu hồi giờ ví tương ứng.`,
        data: { student_id: st.id, month, status: "unpaid" },
      };
    }

    const computed = await computeStudentMonthTuition(schoolId, st, month);
    const customAmount = Number(args.amount);
    const finalAmount =
      Number.isFinite(customAmount) && customAmount > 0
        ? Math.round(customAmount)
        : computed.amount;
    const startPeriod = month;
    const endPeriod = computeEndMonth(startPeriod, computed.cycleMonths);
    const todayStr = getTodayDateStr();
    const paymentId = `pay-ai-${Date.now()}`;
    const note = args.note ? String(args.note).trim() : "Ghi nhận qua Trợ lý Zalo/AI";

    await db.execute({
      sql: "DELETE FROM student_payments WHERE student_id = ? AND start_period = ?",
      args: [st.id, startPeriod],
    });

    await db.execute({
      sql: `INSERT INTO student_payments (id, student_id, package_id, package_name, amount, paid_date, start_period, end_period, status, note)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'paid', ?)`,
      args: [
        paymentId,
        st.id,
        computed.packageId,
        computed.packageName,
        finalAmount,
        todayStr,
        startPeriod,
        endPeriod,
        note,
      ],
    });

    await grantHoursForPaymentPeriod(st.id, startPeriod, endPeriod);

    const periodDesc =
      computed.cycleMonths > 1 ? `${startPeriod} -> ${endPeriod}` : `tháng ${startPeriod}`;
    return {
      success: true,
      message: `✅ Đã xác nhận ĐÃ ĐÓNG học phí cho ${st.name} (${st.student_code}) kỳ ${periodDesc}: ${formatVND(finalAmount)}. Đã tự động cấp giờ học vào Ví Giờ Học!`,
      data: {
        payment_id: paymentId,
        student_id: st.id,
        amount: finalAmount,
        start_period: startPeriod,
        end_period: endPeriod,
      },
    };
  }

  // ACTION: Cập nhật thông tin học sinh
  if (toolName === "update_student_action") {
    const found = await requireStudent(
      schoolId,
      args.student_name_or_code,
      "Thiếu tên hoặc mã học sinh cần cập nhật!"
    );
    if (found.error || !found.st) return found.error!;
    const st = found.st;

    const updates: string[] = [];
    const sqlArgs: Array<string | number | null> = [];
    const summaryParts: string[] = [];
    let updatedLevelName = "";
    let hasZaloChatIdUpdate = false;
    let updatedZaloChatId: string | null = null;

    if (args.name !== undefined && String(args.name).trim()) {
      const cleanName = String(args.name).trim();
      updates.push("name = ?");
      sqlArgs.push(cleanName);
      summaryParts.push(`Họ tên: ${cleanName}`);
    }

    const contact = resolvePhoneAndZaloChatIdArgs(args.phone, args.zalo_chat_id);
    if (!contact.ok) {
      return { success: false, message: contact.error };
    }

    if (contact.phone.mode === "set") {
      updates.push("phone = ?", "zalo_link = ?");
      sqlArgs.push(contact.phone.phone, `https://zalo.me/${contact.phone.digits}`);
      summaryParts.push(`SĐT: ${contact.phone.phone}`);
    }

    if (contact.zaloChatId.mode === "clear") {
      updates.push("zalo_chat_id = ?");
      sqlArgs.push(null);
      hasZaloChatIdUpdate = true;
      updatedZaloChatId = null;
      summaryParts.push("Zalo Chat ID: Đã gỡ liên kết");
    } else if (contact.zaloChatId.mode === "set") {
      updates.push("zalo_chat_id = ?");
      sqlArgs.push(contact.zaloChatId.value);
      hasZaloChatIdUpdate = true;
      updatedZaloChatId = contact.zaloChatId.value;
      summaryParts.push(`Zalo Chat ID: ${contact.zaloChatId.value}`);

      if (contact.phone.mode === "omit" && isLikelyZaloChatId(st.phone)) {
        updates.push("phone = ?", "zalo_link = ?");
        sqlArgs.push("", "");
        summaryParts.push(
          "Đã dọn mã Chat ID bị lưu nhầm ở ô SĐT (hãy bổ sung lại SĐT thật nếu cần)"
        );
      }
    }

    if (args.level_name !== undefined && String(args.level_name).trim()) {
      const lvlRes = await findOrCreateLevel(schoolId, args.level_name);
      updates.push("level_id = ?");
      sqlArgs.push(lvlRes.id);
      updatedLevelName = lvlRes.label;
      summaryParts.push(
        `Trình độ: ${lvlRes.label}${lvlRes.created ? " (đã tạo mới trình độ, phụ thu 0đ)" : ""}`
      );
    }

    if (args.subject_name !== undefined && String(args.subject_name).trim()) {
      const subRes = await findOrCreateSubject(schoolId, args.subject_name);
      if (subRes) {
        updates.push("subject_id = ?");
        sqlArgs.push(subRes.id);
        summaryParts.push(`Môn: ${subRes.label}${subRes.created ? " (đã tạo mới môn học)" : ""}`);
      }
    }

    const relChecks: Array<
      [Parameters<typeof resolveScopedRelationUpdate>[0], unknown, string, string, string, string]
    > = [
      ["teacher", args.teacher_name, "teacher_id", "GV", "Đã gỡ", "giáo viên"],
      ["class", args.class_name, "class_id", "Lớp", "Đã gỡ", "lớp học"],
      [
        "package",
        args.package_name,
        "tuition_package_id",
        "Gói phí",
        "Mặc định cơ sở",
        "gói học phí",
      ],
    ];
    for (const [kind, val, col, prefix, clearLbl, title] of relChecks) {
      const errRes = await resolveScopedRelationUpdate(
        kind,
        schoolId,
        val,
        col,
        prefix,
        clearLbl,
        title,
        updates,
        sqlArgs,
        summaryParts
      );
      if (errRes) return errRes;
    }

    if (
      args.start_date !== undefined &&
      /^\d{4}-\d{2}-\d{2}$/.test(String(args.start_date).trim())
    ) {
      const sd = String(args.start_date).trim();
      updates.push("start_date = ?");
      sqlArgs.push(sd);
      summaryParts.push(`Ngày vào học: ${sd}`);
    }

    if (args.days_of_week !== undefined || args.time_detail !== undefined) {
      const regDays = args.days_of_week ? String(args.days_of_week).trim() : st.registered_days;
      const studyTime = args.time_detail ? String(args.time_detail).trim() : st.study_time_detail;
      const schedule = buildAiStudentSchedule(regDays, studyTime);
      updates.push(
        "registered_days = ?",
        "study_time_detail = ?",
        "schedule_details_json = ?",
        "sessions_per_week = ?",
        "hours_per_week = ?"
      );
      sqlArgs.push(
        schedule.registeredDays,
        schedule.studyTimeDetail,
        JSON.stringify(schedule.scheduleDetails),
        schedule.sessionsPerWeek,
        schedule.hoursPerWeek
      );
      summaryParts.push(
        `Lịch học: ${schedule.registeredDays} (${schedule.studyTimeDetail}, ${schedule.hoursPerWeek}h/tuần)`
      );
    }

    if (args.discount_percent !== undefined && args.discount_percent !== null) {
      const pct = Math.min(100, Math.max(0, Number(args.discount_percent) || 0));
      updates.push("is_discount_enabled = ?", "discount_percent = ?");
      sqlArgs.push(pct > 0 ? 1 : 0, pct);
      if (args.discount_reason !== undefined) {
        updates.push("discount_reason = ?");
        sqlArgs.push(String(args.discount_reason || "").trim());
      }
      summaryParts.push(`Giảm giá: ${pct}%`);
    }

    if (updates.length === 0) {
      return {
        success: false,
        message: "Chưa có trường thông tin mới nào được cung cấp để cập nhật cho học sinh.",
      };
    }

    await db.execute({
      sql: `UPDATE students SET ${updates.join(", ")} WHERE id = ?`,
      args: [...sqlArgs, st.id],
    });

    return {
      success: true,
      message: `✅ Đã cập nhật hồ sơ ${st.name} (${st.student_code}): ${summaryParts.join(" | ")}.`,
      data: {
        student_id: st.id,
        ...(updatedLevelName ? { level_name: updatedLevelName } : {}),
        ...(hasZaloChatIdUpdate ? { zalo_chat_id: updatedZaloChatId } : {}),
        updated_fields: summaryParts,
      },
    };
  }

  // ACTION: Duyệt / Từ chối đơn xin nghỉ của giáo viên
  if (toolName === "review_teacher_leave_action") {
    const targetKey = String(args.teacher_name_or_leave_id || "").trim();
    if (!targetKey) {
      return { success: false, message: "Vui lòng nhập Tên giáo viên hoặc Mã đơn xin nghỉ!" };
    }

    const leavesRes = await db.execute({
      sql: `SELECT tl.id, tl.leave_date, tl.shift_desc, tc.name as teacher_name
            FROM teacher_leaves tl
            JOIN teachers tc ON tl.teacher_id = tc.id
            WHERE ${strictScopedAlias("tl")} AND tl.status = 'pending'
            ORDER BY tl.leave_date ASC, tl.created_at DESC
            LIMIT 30`,
      args: [schoolId, schoolId],
    });
    const leave =
      leavesRes.rows.find((r) => String(r.id) === targetKey) ||
      (() => {
        const m = matchCatalogItem(
          leavesRes.rows.map((r) => ({ id: String(r.id), label: String(r.teacher_name || "") })),
          targetKey
        );
        return m ? leavesRes.rows.find((r) => String(r.id) === m.id) : undefined;
      })();

    if (!leave) {
      return {
        success: false,
        message: `Không tìm thấy đơn xin nghỉ nào đang chờ duyệt của "${targetKey}".`,
      };
    }
    const decision = args.decision === "reject" ? "reject" : "approve";
    const subMatch =
      decision === "approve"
        ? await findScopedCatalog("teacher", schoolId, args.substitute_teacher_name, false)
        : null;
    const subId = subMatch?.id || null;
    const subName = subMatch?.label || "";

    const newStatus = decision === "approve" ? "approved" : "rejected";
    const adminNote =
      String(args.admin_note || "").trim() ||
      (decision === "approve" ? "Đã duyệt qua Trợ lý Zalo/AI" : "Đã từ chối qua Trợ lý Zalo/AI");

    await db.execute({
      sql: `UPDATE teacher_leaves
            SET status = ?, substitute_teacher_id = ?, admin_note = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?`,
      args: [newStatus, subId, adminNote, leave.id],
    });

    return {
      success: true,
      message:
        decision === "approve"
          ? `✅ Đã DUYỆT đơn nghỉ của GV ${leave.teacher_name} ngày ${leave.leave_date} (${leave.shift_desc || "Cả ngày"})${subName ? ` • Dạy thay: ${subName}` : ""}.`
          : `❌ Đã TỪ CHỐI đơn nghỉ của GV ${leave.teacher_name} ngày ${leave.leave_date}. Lý do: "${adminNote}".`,
      data: { leave_id: String(leave.id), status: newStatus },
    };
  }

  if (toolName === "update_sepay_settings_action")
    return updateSepaySettings(schoolId, args, confirmed);
  if (toolName === "manage_teacher_action") return manageTeacherAction(schoolId, args, confirmed);
  if (toolName === "manage_class_action") return manageClassAction(schoolId, args, confirmed);
  if (toolName === "delete_student_action") return deleteStudentAction(schoolId, args, confirmed);
  if (toolName === "manage_tuition_override_action")
    return manageTuitionOverrideAction(schoolId, args);
  if (toolName === "schedule_makeup_action") return scheduleMakeupAction(schoolId, args);
  if (toolName === "manage_catalog_action") return manageCatalogAction(schoolId, args, confirmed);
  if (toolName === "manage_staff_action")
    return manageStaffAction(schoolId, args, confirmed, authCtx);

  return { success: false, message: `Không hỗ trợ hành động mở rộng: ${toolName}` };
}
