import { getDb, initDb } from "@/lib/db";
import { calculateStudentTuition, formatMinutes, formatVND, getTodayDateStr } from "@/lib/tuition";
import { getWalletBalance } from "@/lib/wallet";
import { getSchoolSettings } from "@/server/settings/schoolSettings";
import { matchCatalogItem } from "@/lib/aiCatalogMatch";
import { queryRecentZaloChats } from "@/lib/aiZaloQuery";
import { querySepaySettings } from "@/lib/aiSepayTool";
import { listCenterCatalog } from "@/lib/aiCenterQueryTool";
import { getCenterOperationsQuery, listStudentsQuery } from "@/lib/aiAdminExtraQuery";
import type { DbRow } from "@/lib/types";

export const STRICT_SCHOOL_SCOPE =
  "(school_id = ? OR (? = 'school-default' AND (school_id IS NULL OR school_id = '' OR school_id = 'school-default')))";

export function strictScopedAlias(alias: string): string {
  return `(${alias}.school_id = ? OR (? = 'school-default' AND (${alias}.school_id IS NULL OR ${alias}.school_id = '' OR ${alias}.school_id = 'school-default')))`;
}

export interface StudentCoreRow {
  id: string;
  student_code: string;
  name: string;
  phone: string;
  status: string;
  level_id: string | null;
  subject_id: string | null;
  class_id: string | null;
  teacher_id: string | null;
  tuition_package_id: string | null;
  registered_days: string;
  study_time_detail: string;
  schedule_details_json: string;
  is_discount_enabled: number;
  discount_percent: number;
  discount_reason: string;
  zalo_chat_id: string;
  expected_return_date: string | null;
  status_note: string;
}

export interface AiQueryAuthContext {
  isOwner?: boolean;
  permissions?: string[];
}

export function normalizeMonthParam(rawMonth: unknown): string {
  const val = String(rawMonth || "").trim();
  if (/^\d{4}-\d{2}$/.test(val)) return val;
  return getTodayDateStr().slice(0, 7);
}

export async function findStudentInSchool(
  schoolId: string,
  searchKey: string
): Promise<StudentCoreRow | null> {
  const key = String(searchKey || "").trim();
  if (!key) return null;

  await initDb();
  const db = getDb();
  const cleanDigits = key.replace(/\D/g, "");
  const hasPhoneDigits = cleanDigits.length >= 6;

  const phoneClause = hasPhoneDigits
    ? " OR REPLACE(REPLACE(COALESCE(phone, ''), ' ', ''), '-', '') LIKE ?"
    : "";
  const queryArgs: Array<string> = [
    schoolId,
    schoolId,
    key,
    `%${key.toLowerCase()}%`,
    ...(hasPhoneDigits ? [`%${cleanDigits}%`] : []),
    key,
  ];

  const res = await db.execute({
    sql: `SELECT id, student_code, name, phone, status, level_id, subject_id, class_id, teacher_id,
                 tuition_package_id, registered_days, study_time_detail, schedule_details_json,
                 is_discount_enabled, discount_percent, discount_reason, zalo_chat_id,
                 expected_return_date, status_note
          FROM students
          WHERE ${STRICT_SCHOOL_SCOPE}
            AND (UPPER(COALESCE(student_code, '')) = UPPER(?) OR LOWER(name) LIKE ?${phoneClause})
          ORDER BY CASE WHEN UPPER(COALESCE(student_code, '')) = UPPER(?) THEN 0 ELSE 1 END, name ASC
          LIMIT 1`,
    args: queryArgs,
  });

  let r: DbRow | undefined = res.rows[0];
  if (!r) {
    const scanRes = await db.execute({
      sql: `SELECT id, student_code, name, phone, status, level_id, subject_id, class_id, teacher_id,
                   tuition_package_id, registered_days, study_time_detail, schedule_details_json,
                   is_discount_enabled, discount_percent, discount_reason, zalo_chat_id,
                   expected_return_date, status_note
            FROM students
            WHERE ${STRICT_SCHOOL_SCOPE}
            ORDER BY name ASC`,
      args: [schoolId, schoolId],
    });
    const matched = matchCatalogItem(
      scanRes.rows.map((row) => ({
        id: String(row.id),
        label: String(row.name || ""),
        raw: row,
      })),
      key
    );
    r = matched?.raw;
  }

  if (!r) return null;
  return {
    id: String(r.id),
    student_code: String(r.student_code || ""),
    name: String(r.name || ""),
    phone: String(r.phone || ""),
    status: String(r.status || "studying"),
    level_id: r.level_id ? String(r.level_id) : null,
    subject_id: r.subject_id ? String(r.subject_id) : null,
    class_id: r.class_id ? String(r.class_id) : null,
    teacher_id: r.teacher_id ? String(r.teacher_id) : null,
    tuition_package_id: r.tuition_package_id ? String(r.tuition_package_id) : null,
    registered_days: String(r.registered_days || ""),
    study_time_detail: String(r.study_time_detail || ""),
    schedule_details_json: String(r.schedule_details_json || "[]"),
    is_discount_enabled: Number(r.is_discount_enabled || 0),
    discount_percent: Number(r.discount_percent || 0),
    discount_reason: String(r.discount_reason || ""),
    zalo_chat_id: String(r.zalo_chat_id || "").trim(),
    expected_return_date: r.expected_return_date ? String(r.expected_return_date) : null,
    status_note: String(r.status_note || ""),
  };
}

export async function computeStudentMonthTuition(
  schoolId: string,
  student: Pick<
    StudentCoreRow,
    "id" | "tuition_package_id" | "level_id" | "is_discount_enabled" | "discount_percent"
  >,
  month: string
): Promise<{
  amount: number;
  packageId: string | null;
  packageName: string;
  cycleMonths: number;
}> {
  const db = getDb();
  const schoolCfg = await getSchoolSettings(schoolId);
  const baseTuition = schoolCfg.base_tuition || 1000000;

  // 1. Kiểm tra override theo tháng nếu có
  const overrideRes = await db.execute({
    sql: "SELECT amount FROM student_monthly_tuitions WHERE student_id = ? AND month = ? LIMIT 1",
    args: [student.id, month],
  });

  let packageAmount: number | null = null;
  let packageName = "Học phí chuẩn cơ sở";
  let packageId: string | null = student.tuition_package_id;
  let cycleMonths = 1;

  if (student.tuition_package_id) {
    const pkgRes = await db.execute({
      sql: "SELECT id, name, amount, cycle_unit, cycle_value FROM tuition_packages WHERE id = ? LIMIT 1",
      args: [student.tuition_package_id],
    });
    if (pkgRes.rows.length > 0) {
      const pkg = pkgRes.rows[0];
      packageId = String(pkg.id);
      packageName = String(pkg.name || "Gói học phí");
      packageAmount = Number(pkg.amount || 0);
      cycleMonths =
        pkg.cycle_unit === "week"
          ? Math.max(1, Math.round(Number(pkg.cycle_value || 4) / 4))
          : Math.max(1, Number(pkg.cycle_value || 1));
    }
  }

  if (overrideRes.rows.length > 0) {
    return {
      amount: Number(overrideRes.rows[0].amount || 0),
      packageId,
      packageName: `${packageName} (Điều chỉnh tháng ${month})`,
      cycleMonths: 1,
    };
  }

  let levelSurcharge = 0;
  let levelSurchargeType: "fixed" | "percent" = "fixed";
  if (student.level_id) {
    const lvlRes = await db.execute({
      sql: "SELECT surcharge_amount, surcharge_type FROM level_surcharges WHERE id = ? LIMIT 1",
      args: [student.level_id],
    });
    if (lvlRes.rows.length > 0) {
      levelSurcharge = Number(lvlRes.rows[0].surcharge_amount || 0);
      levelSurchargeType = lvlRes.rows[0].surcharge_type === "percent" ? "percent" : "fixed";
    }
  }

  const breakdown = calculateStudentTuition({
    packageAmount,
    packageName,
    baseTuition,
    levelSurcharge,
    levelSurchargeType,
    isDiscountEnabled: student.is_discount_enabled,
    discountPercent: student.discount_percent,
  });

  return {
    amount: breakdown.finalTuition,
    packageId,
    packageName,
    cycleMonths,
  };
}

function hasFinanceAccess(authCtx?: AiQueryAuthContext): {
  canViewRevenue: boolean;
  canViewTuition: boolean;
} {
  if (!authCtx) return { canViewRevenue: true, canViewTuition: true };
  const perms = authCtx.permissions || [];
  const full = Boolean(authCtx.isOwner) || perms.includes("*");
  return {
    canViewRevenue: full || perms.includes("revenue.reports"),
    canViewTuition: full || perms.includes("tuition.view"),
  };
}

function normalizeVietnameseDayInput(raw: string): string {
  const s = raw.trim().toLowerCase();
  if (!s) return "";
  if (s === "cn" || s.includes("chủ nhật") || s.includes("chu nhat") || s === "8") {
    return "Chủ Nhật";
  }
  const m = /(?:thứ|thu|t)?\s*([2-7])/.exec(s);
  if (m) return `Thứ ${m[1]}`;
  return "";
}

function dateIsoToVietnameseDay(dateIso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso);
  if (!m) return "Thứ 2";
  const utc = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  const labels = ["Chủ Nhật", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"];
  return labels[utc.getUTCDay()] || "Thứ 2";
}

function studentStatusLabel(status: string): string {
  if (status === "reserved") return "Bảo lưu";
  if (status === "dropped") return "Nghỉ học";
  return "Đang học";
}

export async function executeAiQueryTool(
  toolName: string,
  args: DbRow,
  schoolId: string,
  authCtx?: AiQueryAuthContext
): Promise<{ success: boolean; message: string; data?: DbRow }> {
  await initDb();
  const db = getDb();
  const financeAccess = hasFinanceAccess(authCtx);

  // ----------------------------------------------------
  // QUERY 1: Tổng quan & Doanh thu cơ sở
  // ----------------------------------------------------
  if (toolName === "get_school_overview_query") {
    const month = normalizeMonthParam(args.month);
    const schoolRes = await db.execute({
      sql: "SELECT name FROM schools WHERE id = ? LIMIT 1",
      args: [schoolId],
    });
    const schoolName = schoolRes.rows[0]?.name ? String(schoolRes.rows[0].name) : "Trung tâm";

    const stRes = await db.execute({
      sql: `SELECT id, status, level_id, tuition_package_id, is_discount_enabled, discount_percent
            FROM students WHERE ${STRICT_SCHOOL_SCOPE}`,
      args: [schoolId, schoolId],
    });

    let studying = 0;
    let reserved = 0;
    let dropped = 0;
    for (const r of stRes.rows) {
      const s = String(r.status || "studying");
      if (s === "studying") studying++;
      else if (s === "reserved") reserved++;
      else if (s === "dropped") dropped++;
    }

    const [
      teacherCountRes,
      classCountRes,
      leavesPendingRes,
      makeupsPendingRes,
      feedbacksPendingRes,
    ] = await Promise.all([
      db.execute({
        sql: `SELECT COUNT(*) as c FROM teachers WHERE ${STRICT_SCHOOL_SCOPE}`,
        args: [schoolId, schoolId],
      }),
      db.execute({
        sql: `SELECT COUNT(*) as c FROM classes WHERE ${STRICT_SCHOOL_SCOPE}`,
        args: [schoolId, schoolId],
      }),
      db.execute({
        sql: `SELECT COUNT(*) as c FROM teacher_leaves WHERE ${STRICT_SCHOOL_SCOPE} AND status = 'pending'`,
        args: [schoolId, schoolId],
      }),
      db.execute({
        sql: `SELECT COUNT(*) as c FROM makeup_classes mc JOIN students s ON mc.student_id = s.id WHERE ${strictScopedAlias("s")} AND mc.status = 'pending'`,
        args: [schoolId, schoolId],
      }),
      db.execute({
        sql: `SELECT COUNT(*) as c FROM parent_feedbacks WHERE ${STRICT_SCHOOL_SCOPE} AND status = 'pending'`,
        args: [schoolId, schoolId],
      }),
    ]);

    const teachersCount = Number(teacherCountRes.rows[0]?.c || 0);
    const classesCount = Number(classCountRes.rows[0]?.c || 0);
    const pendingLeaves = Number(leavesPendingRes.rows[0]?.c || 0);
    const pendingMakeups = Number(makeupsPendingRes.rows[0]?.c || 0);
    const pendingFeedbacks = Number(feedbacksPendingRes.rows[0]?.c || 0);

    const lines = [
      `📊 BÁO CÁO TỔNG QUAN — ${schoolName} (Kỳ ${month})`,
      `• Học sinh: ${stRes.rows.length} em (Đang học: ${studying}, Bảo lưu: ${reserved}, Nghỉ hẳn: ${dropped})`,
      `• Giáo viên: ${teachersCount} | Lớp học: ${classesCount}`,
    ];

    let totalRevenue = 0;
    let paidCount = 0;
    let unpaidCount = 0;

    if (financeAccess.canViewRevenue || financeAccess.canViewTuition) {
      const payRes = await db.execute({
        sql: `SELECT p.student_id, p.amount
              FROM student_payments p
              JOIN students s ON p.student_id = s.id
              WHERE ? >= p.start_period AND ? <= p.end_period AND p.status = 'paid'
                AND ${strictScopedAlias("s")}`,
        args: [month, month, schoolId, schoolId],
      });

      const paidSet = new Set<string>();
      for (const p of payRes.rows) {
        paidSet.add(String(p.student_id));
        totalRevenue += Number(p.amount || 0);
      }
      paidCount = paidSet.size;
      unpaidCount = stRes.rows.filter(
        (r) => String(r.status || "studying") === "studying" && !paidSet.has(String(r.id))
      ).length;

      if (financeAccess.canViewRevenue) {
        lines.push(
          `• Doanh thu đã thu kỳ ${month}: ${formatVND(totalRevenue)} (${paidCount} HS đã đóng)`
        );
      }
      if (financeAccess.canViewTuition) {
        lines.push(`• Học sinh chưa đóng kỳ ${month}: ${unpaidCount} em`);
      }
    } else {
      lines.push("• Tài chính: Tài khoản chưa có quyền xem doanh thu/công nợ.");
    }

    lines.push(
      `• Chờ xử lý: ${pendingLeaves} đơn GV xin nghỉ | ${pendingMakeups} lịch học bù | ${pendingFeedbacks} góp ý mới`
    );

    return {
      success: true,
      message: lines.join("\n"),
      data: {
        month,
        total_students: stRes.rows.length,
        studying,
        reserved,
        dropped,
        teachers_count: teachersCount,
        classes_count: classesCount,
        revenue: financeAccess.canViewRevenue ? totalRevenue : null,
        paid_count: financeAccess.canViewTuition || financeAccess.canViewRevenue ? paidCount : null,
        unpaid_count:
          financeAccess.canViewTuition || financeAccess.canViewRevenue ? unpaidCount : null,
        pending_leaves: pendingLeaves,
        pending_makeups: pendingMakeups,
        pending_feedbacks: pendingFeedbacks,
      },
    };
  }

  // ----------------------------------------------------
  // QUERY 2: Danh sách học sinh chưa đóng học phí
  // ----------------------------------------------------
  if (toolName === "get_unpaid_students_query") {
    if (!financeAccess.canViewTuition) {
      return {
        success: false,
        message: "Tài khoản không có quyền xem danh sách công nợ học phí.",
      };
    }

    const month = normalizeMonthParam(args.month);
    const [stRes, payRes] = await Promise.all([
      db.execute({
        sql: `SELECT id, student_code, name, phone, level_id, tuition_package_id,
                     is_discount_enabled, discount_percent, zalo_chat_id
              FROM students
              WHERE ${STRICT_SCHOOL_SCOPE} AND COALESCE(status, 'studying') = 'studying'
              ORDER BY name ASC`,
        args: [schoolId, schoolId],
      }),
      db.execute({
        sql: `SELECT p.student_id
              FROM student_payments p
              JOIN students s ON p.student_id = s.id
              WHERE ? >= p.start_period AND ? <= p.end_period AND p.status = 'paid'
                AND ${strictScopedAlias("s")}`,
        args: [month, month, schoolId, schoolId],
      }),
    ]);

    const paidIds = new Set(payRes.rows.map((r) => String(r.student_id)));
    const unpaidRows = stRes.rows.filter((r) => !paidIds.has(String(r.id)));

    if (unpaidRows.length === 0) {
      return {
        success: true,
        message: `🎉 Tuyệt vời! Tất cả học sinh đang học đều đã hoàn tất học phí kỳ ${month}.`,
        data: { month, count: 0, total_due: 0 },
      };
    }

    let totalDue = 0;
    const itemLines: string[] = [];
    for (let idx = 0; idx < unpaidRows.length; idx++) {
      const r = unpaidRows[idx];
      const tuitionInfo = await computeStudentMonthTuition(
        schoolId,
        {
          id: String(r.id),
          tuition_package_id: r.tuition_package_id ? String(r.tuition_package_id) : null,
          level_id: r.level_id ? String(r.level_id) : null,
          is_discount_enabled: Number(r.is_discount_enabled || 0),
          discount_percent: Number(r.discount_percent || 0),
        },
        month
      );
      totalDue += tuitionInfo.amount;
      if (idx < 25) {
        const codeTag = r.student_code ? `[${r.student_code}] ` : "";
        const botTag = String(r.zalo_chat_id || "").trim() ? " [Bot]" : "";
        const phoneStr = r.phone ? ` - ${r.phone}` : "";
        itemLines.push(
          `${idx + 1}. ${codeTag}${r.name}${phoneStr}: ${formatVND(tuitionInfo.amount)}${botTag}`
        );
      }
    }

    const lines = [
      `💰 DANH SÁCH CHƯA ĐÓNG HỌC PHÍ KỲ ${month}: ${unpaidRows.length} em`,
      `• Tổng dự thu còn lại: ${formatVND(totalDue)}`,
      ...itemLines,
    ];
    if (unpaidRows.length > 25) {
      lines.push(`... và ${unpaidRows.length - 25} học sinh khác.`);
    }
    lines.push(
      `💡 Gợi ý: Nhắn "/dongtien <Mã hoặc Tên HS>" để gạch nợ, hoặc "/nhacphi <Mã hoặc Tên>" để nhắc Zalo Bot.`
    );

    return {
      success: true,
      message: lines.join("\n"),
      data: { month, count: unpaidRows.length, total_due: totalDue },
    };
  }

  // ----------------------------------------------------
  // QUERY 3: Tra cứu hồ sơ chi tiết học sinh & Ví giờ
  // ----------------------------------------------------
  if (toolName === "lookup_student_detail_query") {
    const searchKey = String(args.student_name_or_code || "").trim();
    if (!searchKey) {
      return {
        success: false,
        message: "Vui lòng nhập Tên, Mã HS (VD: HS01) hoặc SĐT để tra cứu.",
      };
    }

    const st = await findStudentInSchool(schoolId, searchKey);
    if (!st) {
      return { success: false, message: `Không tìm thấy học sinh nào khớp với "${searchKey}".` };
    }

    const month = normalizeMonthParam(args.month);
    const [clsRes, subRes, lvlRes, tRes, payRes, wallet, lessonsRes] = await Promise.all([
      st.class_id
        ? db.execute({ sql: "SELECT name FROM classes WHERE id = ? LIMIT 1", args: [st.class_id] })
        : Promise.resolve({ rows: [] as DbRow[] }),
      st.subject_id
        ? db.execute({
            sql: "SELECT name FROM subjects WHERE id = ? LIMIT 1",
            args: [st.subject_id],
          })
        : Promise.resolve({ rows: [] as DbRow[] }),
      st.level_id
        ? db.execute({
            sql: "SELECT level_name FROM level_surcharges WHERE id = ? LIMIT 1",
            args: [st.level_id],
          })
        : Promise.resolve({ rows: [] as DbRow[] }),
      st.teacher_id
        ? db.execute({
            sql: "SELECT name FROM teachers WHERE id = ? LIMIT 1",
            args: [st.teacher_id],
          })
        : Promise.resolve({ rows: [] as DbRow[] }),
      financeAccess.canViewTuition
        ? db.execute({
            sql: `SELECT amount, start_period, end_period, paid_date
                  FROM student_payments
                  WHERE student_id = ? AND ? >= start_period AND ? <= end_period AND status = 'paid'
                  LIMIT 1`,
            args: [st.id, month, month],
          })
        : Promise.resolve({ rows: [] as DbRow[] }),
      getWalletBalance(st.id),
      db.execute({
        sql: `SELECT date, start_time, status, rating, teacher_notes
              FROM lessons
              WHERE student_id = ?
              ORDER BY date DESC, start_time DESC
              LIMIT 3`,
        args: [st.id],
      }),
    ]);

    const className = clsRes.rows[0]?.name ? String(clsRes.rows[0].name) : "Chưa xếp lớp";
    const subjectName = subRes.rows[0]?.name ? String(subRes.rows[0].name) : "Chưa phân môn";
    const levelName = lvlRes.rows[0]?.level_name
      ? String(lvlRes.rows[0].level_name)
      : "Chưa phân trình độ";
    const teacherName = tRes.rows[0]?.name ? String(tRes.rows[0].name) : "Theo lớp / Chưa gán";

    const lines = [
      `👤 HỒ SƠ HỌC SINH: ${st.name} (${st.student_code || "Chưa có mã"})`,
      `• Trạng thái: ${studentStatusLabel(st.status)}${st.expected_return_date ? ` (Dự kiến học lại: ${st.expected_return_date})` : ""}`,
      `• SĐT: ${st.phone || "Chưa có"} | Zalo Bot: ${st.zalo_chat_id ? `Đã liên kết (${st.zalo_chat_id})` : "Chưa liên kết"}`,
      `• Lớp / Môn: ${className} • ${subjectName} (Trình độ: ${levelName} | GV: ${teacherName})`,
      `• Lịch học: ${st.registered_days || "Chưa cài"} (${st.study_time_detail || "--"})`,
      `• Ví giờ học: Khả dụng ${formatMinutes(wallet.available_minutes)} (Tổng dư: ${formatMinutes(wallet.balance_minutes)}${wallet.scheduled_makeup_minutes > 0 ? `, Đã đặt bù: ${formatMinutes(wallet.scheduled_makeup_minutes)}` : ""})`,
    ];

    if (financeAccess.canViewTuition) {
      const tuitionInfo = await computeStudentMonthTuition(schoolId, st, month);
      if (payRes.rows.length > 0) {
        const p = payRes.rows[0];
        lines.push(
          `• Học phí kỳ ${month}: ✅ ĐÃ ĐÓNG ${formatVND(Number(p.amount || 0))} (Phủ ${p.start_period} -> ${p.end_period})`
        );
      } else {
        lines.push(
          `• Học phí kỳ ${month}: ⏳ CHƯA ĐÓNG — Mức cần thu: ${formatVND(tuitionInfo.amount)} (${tuitionInfo.packageName})`
        );
      }
    }

    if (lessonsRes.rows.length > 0) {
      lines.push("• Điểm danh gần đây:");
      for (const l of lessonsRes.rows) {
        const lStatus =
          l.status === "attended"
            ? "Có mặt"
            : l.status === "absent_excused"
              ? "Vắng có phép"
              : l.status === "absent_unexcused"
                ? "Vắng KP"
                : String(l.status || "");
        const note = l.teacher_notes ? ` — "${String(l.teacher_notes)}"` : "";
        lines.push(`  - ${l.date} (${l.start_time}): ${lStatus}${note}`);
      }
    }

    return {
      success: true,
      message: lines.join("\n"),
      data: {
        student_id: st.id,
        student_code: st.student_code,
        name: st.name,
        level_name: levelName,
        zalo_chat_id: st.zalo_chat_id || null,
        available_minutes: wallet.available_minutes,
        ...(financeAccess.canViewTuition ? { is_paid_current_month: payRes.rows.length > 0 } : {}),
      },
    };
  }

  // ----------------------------------------------------
  // QUERY 4: Lịch học & ca dạy trong ngày
  // ----------------------------------------------------
  if (toolName === "get_schedule_query") {
    const targetDate = /^\d{4}-\d{2}-\d{2}$/.test(String(args.date || "").trim())
      ? String(args.date).trim()
      : getTodayDateStr();
    const explicitDay = normalizeVietnameseDayInput(String(args.day_of_week || ""));
    const dayLabel = explicitDay || dateIsoToVietnameseDay(targetDate);

    const [stRes, classesRes, teachersRes, lessonsRes, makeupsRes] = await Promise.all([
      db.execute({
        sql: `SELECT id, student_code, name, class_id, teacher_id, registered_days, study_time_detail, schedule_details_json
              FROM students
              WHERE ${STRICT_SCHOOL_SCOPE} AND COALESCE(status, 'studying') = 'studying'
              ORDER BY name ASC`,
        args: [schoolId, schoolId],
      }),
      db.execute({
        sql: `SELECT id, name FROM classes WHERE ${STRICT_SCHOOL_SCOPE}`,
        args: [schoolId, schoolId],
      }),
      db.execute({
        sql: `SELECT id, name FROM teachers WHERE ${STRICT_SCHOOL_SCOPE}`,
        args: [schoolId, schoolId],
      }),
      db.execute({
        sql: `SELECT l.student_id, l.status
              FROM lessons l
              JOIN students s ON l.student_id = s.id
              WHERE ${strictScopedAlias("s")} AND l.date = ?`,
        args: [schoolId, schoolId, targetDate],
      }),
      db.execute({
        sql: `SELECT mc.makeup_time, mc.absence_date, s.name as student_name, s.student_code
              FROM makeup_classes mc
              JOIN students s ON mc.student_id = s.id
              WHERE ${strictScopedAlias("s")} AND mc.makeup_date = ? AND mc.status = 'scheduled'`,
        args: [schoolId, schoolId, targetDate],
      }),
    ]);

    const classMap = new Map(classesRes.rows.map((r) => [String(r.id), String(r.name)]));
    const teacherMap = new Map(teachersRes.rows.map((r) => [String(r.id), String(r.name)]));
    const lessonStatusMap = new Map(
      lessonsRes.rows.map((r) => [String(r.student_id), String(r.status)])
    );

    const scheduled: Array<{ time: string; text: string }> = [];
    for (const s of stRes.rows) {
      const regDays = String(s.registered_days || "");
      let matchedTime = "";

      if (s.schedule_details_json) {
        try {
          const parsed = JSON.parse(String(s.schedule_details_json));
          if (Array.isArray(parsed)) {
            const match = parsed.find(
              (item: { day?: string }) =>
                String(item?.day || "")
                  .toLowerCase()
                  .trim() === dayLabel.toLowerCase()
            );
            if (match) {
              matchedTime =
                match.start_time && match.end_time
                  ? `${match.start_time} - ${match.end_time}`
                  : String(match.start_time || s.study_time_detail || "18:00");
            }
          }
        } catch {
          /* fallback xuống registered_days */
        }
      }

      if (!matchedTime && regDays.toLowerCase().includes(dayLabel.toLowerCase())) {
        matchedTime = String(s.study_time_detail || "Theo ca");
      }

      if (!matchedTime) continue;

      const attStatus = lessonStatusMap.get(String(s.id));
      const attBadge =
        attStatus === "attended"
          ? " [Có mặt]"
          : attStatus === "absent_excused"
            ? " [Nghỉ phép]"
            : attStatus === "absent_unexcused"
              ? " [Vắng KP]"
              : "";
      const cName = s.class_id ? classMap.get(String(s.class_id)) : "";
      const tName = s.teacher_id ? teacherMap.get(String(s.teacher_id)) : "";
      const meta = [cName, tName].filter(Boolean).join(" • ");
      scheduled.push({
        time: matchedTime,
        text: `${matchedTime} — ${s.student_code ? `[${s.student_code}] ` : ""}${s.name}${meta ? ` (${meta})` : ""}${attBadge}`,
      });
    }

    scheduled.sort((a, b) => a.time.localeCompare(b.time));

    const lines = [`📅 LỊCH HỌC ${dayLabel.toUpperCase()} (${targetDate})`];
    if (scheduled.length === 0) {
      lines.push("• Không có học sinh nào xếp lịch học cố định vào ngày này.");
    } else {
      lines.push(`• Ca chính thức: ${scheduled.length} lượt học sinh`);
      for (const item of scheduled.slice(0, 30)) {
        lines.push(`  - ${item.text}`);
      }
      if (scheduled.length > 30) {
        lines.push(`  ... và ${scheduled.length - 30} học sinh khác.`);
      }
    }

    if (makeupsRes.rows.length > 0) {
      lines.push(`• Lịch học bù đã xếp (${makeupsRes.rows.length}):`);
      for (const mk of makeupsRes.rows) {
        lines.push(
          `  - ${mk.makeup_time || "--"}: ${mk.student_code ? `[${mk.student_code}] ` : ""}${mk.student_name} (bù ngày ${mk.absence_date})`
        );
      }
    }

    return {
      success: true,
      message: lines.join("\n"),
      data: { date: targetDate, day_label: dayLabel, count: scheduled.length },
    };
  }

  // ----------------------------------------------------
  // QUERY 5: Đơn xin nghỉ GV, học bù & góp ý chờ duyệt
  // ----------------------------------------------------
  if (toolName === "get_pending_requests_query") {
    const [leavesRes, makeupsRes, feedbacksRes] = await Promise.all([
      db.execute({
        sql: `SELECT tl.id, tl.leave_date, tl.shift_desc, tl.reason, tc.name as teacher_name
              FROM teacher_leaves tl
              JOIN teachers tc ON tl.teacher_id = tc.id
              WHERE ${strictScopedAlias("tl")} AND tl.status = 'pending'
              ORDER BY tl.leave_date ASC, tl.created_at DESC
              LIMIT 10`,
        args: [schoolId, schoolId],
      }),
      db.execute({
        sql: `SELECT mc.id, mc.absence_date, mc.absence_reason, s.name as student_name, s.student_code
              FROM makeup_classes mc
              JOIN students s ON mc.student_id = s.id
              WHERE ${strictScopedAlias("s")} AND mc.status = 'pending'
              ORDER BY mc.created_at DESC
              LIMIT 10`,
        args: [schoolId, schoolId],
      }),
      db.execute({
        sql: `SELECT id, student_name, parent_name, rating, content
              FROM parent_feedbacks
              WHERE ${STRICT_SCHOOL_SCOPE} AND status = 'pending'
              ORDER BY created_at DESC
              LIMIT 10`,
        args: [schoolId, schoolId],
      }),
    ]);

    const lines = ["📋 DANH SÁCH CHỜ XỬ LÝ"];

    lines.push(`1. Đơn xin nghỉ của Giáo viên (${leavesRes.rows.length}):`);
    if (leavesRes.rows.length === 0) {
      lines.push("  • Không có đơn chờ duyệt.");
    } else {
      for (const l of leavesRes.rows) {
        lines.push(
          `  • ${l.teacher_name} — Ngày ${l.leave_date} (${l.shift_desc || "Cả ngày"}): "${l.reason}" [ID: ${l.id}]`
        );
      }
      lines.push(
        `  💡 Gợi ý: Nhắn "/duyetdon <Tên GV>" hoặc "/tuchoidon <Tên GV>" để xử lý nhanh.`
      );
    }

    lines.push(`2. Học sinh báo nghỉ chờ xếp lịch bù (${makeupsRes.rows.length}):`);
    if (makeupsRes.rows.length === 0) {
      lines.push("  • Không có.");
    } else {
      for (const m of makeupsRes.rows) {
        lines.push(
          `  • ${m.student_code ? `[${m.student_code}] ` : ""}${m.student_name} — Nghỉ ${m.absence_date}: "${m.absence_reason || "Báo nghỉ"}"`
        );
      }
    }

    lines.push(`3. Góp ý phụ huynh mới (${feedbacksRes.rows.length}):`);
    if (feedbacksRes.rows.length === 0) {
      lines.push("  • Không có.");
    } else {
      for (const f of feedbacksRes.rows) {
        const snippet = String(f.content || "").slice(0, 80);
        lines.push(
          `  • PH bé ${f.student_name || f.parent_name || "Học sinh"} (${f.rating || 5}⭐): "${snippet}"`
        );
      }
    }

    return {
      success: true,
      message: lines.join("\n"),
      data: {
        pending_leaves: leavesRes.rows.length,
        pending_makeups: makeupsRes.rows.length,
        pending_feedbacks: feedbacksRes.rows.length,
      },
    };
  }

  if (toolName === "get_recent_zalo_chats_query") {
    return queryRecentZaloChats(schoolId, args.search_name);
  }

  if (toolName === "get_sepay_settings_query") {
    return querySepaySettings(schoolId);
  }

  if (toolName === "list_center_catalog_query") {
    return listCenterCatalog(schoolId, args, authCtx);
  }

  if (toolName === "list_students_query") {
    return listStudentsQuery(schoolId, args, authCtx);
  }

  if (toolName === "get_center_operations_query") {
    return getCenterOperationsQuery(schoolId, args, authCtx);
  }

  return { success: false, message: `Không hỗ trợ công cụ truy vấn: ${toolName}` };
}
