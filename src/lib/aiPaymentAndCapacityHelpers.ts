import { getDb } from "@/lib/db";
import {
  countCoveredMonths,
  getNextMonthStr,
  getPreviousMonthStr,
  proRatePaymentAmount,
} from "@/lib/tuition";
import { grantCycleForPayment, revokeCycleForUnpaid } from "@/lib/wallet";
import { createLogger } from "@/lib/logger";
import { doesScheduleDayMatch } from "@/lib/scheduleDetailParser";
import { timeToMinutes } from "@/lib/shiftDetection";
import {
  computePeakConcurrentOccupancy,
  getStudentShiftIntervalsOnDay,
} from "@/lib/studentShiftMatcher";
import type { Student } from "@/lib/types";

const log = createLogger("lib/aiPaymentAndCapacityHelpers");

export async function grantHoursForPaymentPeriod(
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

export async function revokePaidMonthInAiTool(
  studentId: string,
  targetMonth: string
): Promise<number> {
  const db = getDb();
  const activeRes = await db.execute({
    sql: `SELECT * FROM student_payments
          WHERE student_id = ? AND ? >= start_period AND ? <= end_period AND status = 'paid'`,
    args: [studentId, targetMonth, targetMonth],
  });

  const resetLinkedSepayTx = async (paymentId: string) => {
    try {
      await db.execute({
        sql: `UPDATE sepay_transactions
              SET status = 'unmatched', payment_id = NULL, matched_period = NULL,
                  match_note = 'Đã hủy gạch nợ học phí — cần đối soát lại'
              WHERE payment_id = ?`,
        args: [paymentId],
      });
    } catch {
      // Bỏ qua nếu bảng sepay_transactions chưa có trên DB cũ
    }
  };

  for (const pay of activeRes.rows) {
    const payId = String(pay.id);
    const sp = String(pay.start_period);
    const ep = String(pay.end_period);
    const totalMonths = countCoveredMonths(sp, ep);
    const totalAmount = Number(pay.amount || 0);

    if (sp === ep) {
      await resetLinkedSepayTx(payId);
      await db.execute({ sql: "DELETE FROM student_payments WHERE id = ?", args: [payId] });
    } else if (targetMonth === sp || targetMonth === ep) {
      const nextSp = targetMonth === sp ? getNextMonthStr(targetMonth) : sp;
      const nextEp = targetMonth === ep ? getPreviousMonthStr(targetMonth) : ep;
      if (nextSp <= nextEp) {
        const remMonths = countCoveredMonths(nextSp, nextEp);
        const newAmount = proRatePaymentAmount(totalAmount, totalMonths, remMonths);
        await db.execute({
          sql: "UPDATE student_payments SET start_period = ?, end_period = ?, amount = ? WHERE id = ?",
          args: [nextSp, nextEp, newAmount, payId],
        });
      } else {
        await resetLinkedSepayTx(payId);
        await db.execute({ sql: "DELETE FROM student_payments WHERE id = ?", args: [payId] });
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
        args: [prevEnd, leftAmount, payId],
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

export async function revokePaidPeriodRangeInAiTool(
  studentId: string,
  startPeriod: string,
  endPeriod: string
): Promise<void> {
  let cursor = startPeriod;
  let safety = 0;
  while (cursor <= endPeriod && safety < 24) {
    await revokePaidMonthInAiTool(studentId, cursor);
    if (cursor === endPeriod) break;
    cursor = getNextMonthStr(cursor);
    safety++;
  }
}

/**
 * Kiểm tra sĩ số ca lớp đồng thời khi AI tạo mới học viên vào lớp, đổi lớp/lịch học, hoặc xếp học bù.
 * Lưu ý: KHÔNG BAO GIỜ gọi hàm này khi AI chỉ sửa học phí, chiết khấu, SĐT, Zalo Chat ID hay trình độ!
 */
export async function checkAiClassScheduleCapacity(params: {
  classId: string | null | undefined;
  scheduleSlots: Array<{ day: string; start_time: string; end_time: string }>;
  excludeStudentId?: string;
  makeupDate?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const { classId, scheduleSlots, excludeStudentId, makeupDate } = params;
  if (!classId || scheduleSlots.length === 0) return { ok: true };

  const db = getDb();
  const clsRes = await db.execute({
    sql: "SELECT id, name, max_students FROM classes WHERE id = ? LIMIT 1",
    args: [classId],
  });
  if (clsRes.rows.length === 0) return { ok: true };
  const cls = clsRes.rows[0];
  const maxCap = Math.max(1, Number(cls.max_students || 15));
  const className = String(cls.name || classId);

  const stRes = await db.execute({
    sql: `SELECT id, name, class_id, registered_days, study_time_detail, schedule_details_json,
                 sessions_per_week, hours_per_week
          FROM students
          WHERE (class_id = ? OR schedule_details_json LIKE ?)
            AND COALESCE(status, 'studying') = 'studying'`,
    args: [classId, `%"class_id":"${classId}"%`],
  });

  const activePeers = stRes.rows.filter(
    (r) => !excludeStudentId || String(r.id) !== excludeStudentId
  );

  for (const slot of scheduleSlots) {
    const startMin = timeToMinutes(slot.start_time);
    const endMin = timeToMinutes(slot.end_time);
    if (endMin <= startMin) continue;

    const occupancyItems: Array<{
      item: { id: string };
      intervals: Array<{ startMin: number; endMin: number }>;
    }> = [];

    for (const peer of activePeers) {
      const regDays = String(peer.registered_days || "");
      const hasJsonMatch = (() => {
        if (!peer.schedule_details_json) return false;
        try {
          const arr = JSON.parse(String(peer.schedule_details_json));
          return (
            Array.isArray(arr) &&
            arr.some((it: { day?: string }) =>
              doesScheduleDayMatch(String(it?.day || ""), slot.day)
            )
          );
        } catch {
          return false;
        }
      })();
      if (!hasJsonMatch && !doesScheduleDayMatch(regDays, slot.day)) continue;

      const { intervals } = getStudentShiftIntervalsOnDay(
        peer as unknown as Student,
        slot.day,
        startMin,
        endMin,
        { targetClassId: classId }
      );
      if (intervals.length > 0) {
        occupancyItems.push({ item: { id: String(peer.id) }, intervals });
      }
    }

    if (makeupDate) {
      const mkRes = await db.execute({
        sql: `SELECT id, makeup_start_time, makeup_end_time
              FROM makeup_classes
              WHERE class_id = ? AND makeup_date = ? AND status IN ('scheduled', 'completed')`,
        args: [classId, makeupDate],
      });
      for (const mk of mkRes.rows) {
        const ms = mk.makeup_start_time ? timeToMinutes(String(mk.makeup_start_time)) : startMin;
        const me = mk.makeup_end_time ? timeToMinutes(String(mk.makeup_end_time)) : endMin;
        if (me > ms) {
          occupancyItems.push({
            item: { id: `mk-${mk.id}` },
            intervals: [{ startMin: ms, endMin: me }],
          });
        }
      }
    }

    const { peakCount } = computePeakConcurrentOccupancy(startMin, endMin, occupancyItems);
    if (peakCount >= maxCap) {
      return {
        ok: false,
        error: `Lớp **${className}** đã đầy sĩ số vào **${slot.day} (${slot.start_time} - ${slot.end_time})** (${peakCount}/${maxCap} HS). Vui lòng chọn khung giờ hoặc lớp khác còn chỗ!`,
      };
    }
  }

  return { ok: true };
}
