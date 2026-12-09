/**
 * students.service.ts - Tang nghiep vu & truy cap du lieu cho endpoint tuong ung.
 *
 * Toan bo truy van SQL cua endpoint nam tai day. Cac file route handler
 * chi con lop chuyen tiep mong (nhan Request -> goi handler -> tra Response).
 *
 * Tu dong tach tu route handler trong Giai doan 2.
 */
import { NextResponse } from "next/server";
import { getDb, initDb } from "@/lib/db";
import {
  calculateStudentTuition,
  countCoveredMonths,
  getPackageCycleMonths,
  getPreviousMonthStr,
  resolveStudentTeachers,
} from "@/lib/tuition";
import {
  getAdminFromRequest,
  requireAdminPermission,
  resolveSchoolScopeForAdmin,
} from "@/lib/authHelper";
import { syncPendingMakeupsToWallet } from "@/lib/wallet";
import { getSchoolSettings } from "@/server/settings/schoolSettings";
import { validateStudentCatalogScope } from "@/server/db/migrate-school-catalog";
import { createLogger } from "@/lib/logger";

const log = createLogger("api/students");

export async function handleStudentsGet(req: Request) {
  try {
    await initDb();
    const db = getDb();
    const { searchParams } = new URL(req.url);
    const month = searchParams.get("month") || "";
    const periodFrom = searchParams.get("period_from") || "";
    const periodTo = searchParams.get("period_to") || "";

    // Bắt buộc đăng nhập + có quyền xem học sinh
    const admin = await getAdminFromRequest(req);
    if (!admin) {
      return NextResponse.json(
        {
          success: false,
          message: "Phiên đăng nhập không hợp lệ hoặc đã hết hạn! Vui lòng đăng nhập lại.",
        },
        { status: 401 }
      );
    }

    // Phạm vi cơ sở đáng tin cậy: header/query chỉ được chấp nhận trong cùng tổ chức.
    const finalSchoolId = await resolveSchoolScopeForAdmin(req, admin);

    const isOwnerOrWildcard = admin.is_owner === 1 || admin.permissions.includes("*");
    const canViewStudents = isOwnerOrWildcard || admin.permissions.includes("students.view");
    if (!canViewStudents) {
      return NextResponse.json(
        { success: false, message: "Tài khoản không có quyền xem danh sách học sinh!" },
        { status: 403 }
      );
    }

    // Phân quyền dữ liệu tài chính: không có quyền thì server không trả số tiền/công nợ
    const canViewTuition = isOwnerOrWildcard || admin.permissions.includes("tuition.view");
    const canViewRevenue = isOwnerOrWildcard || admin.permissions.includes("revenue.reports");
    const canViewBaseTuition = canViewTuition || admin.permissions.includes("settings.manage");

    // Doanh thu theo khoảng ngày (chỉ tính cho tài khoản có quyền xem doanh thu)
    const isValidPeriod =
      /^\d{4}-\d{2}-\d{2}$/.test(periodFrom) &&
      /^\d{4}-\d{2}-\d{2}$/.test(periodTo) &&
      periodFrom <= periodTo;
    let periodRevenue: {
      total: number;
      paid_students: number;
      from: string;
      to: string;
    } | null = null;

    if (canViewRevenue && isValidPeriod) {
      // Kỳ học phí được neo theo tháng của ngày bắt đầu (giống trạng thái đóng phí của danh sách học sinh)
      const anchorMonth = periodFrom.slice(0, 7);
      const revenueRes = await db.execute({
        sql: `SELECT COALESCE(SUM(p.amount), 0) AS total,
                     COUNT(DISTINCT p.student_id) AS paid_students
              FROM student_payments p
              JOIN students s ON s.id = p.student_id
              WHERE s.school_id = ?
                AND p.status = 'paid'
                AND p.start_period <= ?
                AND p.end_period >= ?`,
        args: [finalSchoolId, anchorMonth, anchorMonth],
      });
      const revenueRow = revenueRes.rows[0];
      periodRevenue = {
        total: Number(revenueRow?.total || 0),
        paid_students: Number(revenueRow?.paid_students || 0),
        from: periodFrom,
        to: periodTo,
      };
    }

    // Get Base Tuition theo đúng cơ sở (nguồn sự thật: bảng schools via schoolSettings)
    const schoolCfg = await getSchoolSettings(finalSchoolId);
    let baseTuition = schoolCfg.base_tuition;
    if (baseTuition <= 0) {
      const defaultPkgRes = await db.execute({
        sql: "SELECT amount FROM tuition_packages WHERE school_id = ? AND cycle_unit = 'month' AND cycle_value = 1 LIMIT 1",
        args: [finalSchoolId],
      });
      baseTuition = defaultPkgRes.rows.length > 0 ? Number(defaultPkgRes.rows[0].amount) : 1000000;
    }

    // Get All Students belonging to this school
    const studentsRes = await db.execute({
      sql: `
        SELECT 
          s.*,
        l.level_name,
        l.surcharge_amount as level_surcharge,
        l.surcharge_type as level_surcharge_type,
        l.sort_order as level_sort_order,
          sub.name as subject_name,
          sub.color as subject_color,
          t.name as time_slot_name,
          (t.days || ': ' || t.start_time || ' - ' || t.end_time) as time_slot_desc,
          tc.name as teacher_name,
          tc.color as teacher_color,
          pkg.name as tuition_package_name,
          pkg.amount as tuition_package_amount,
          pkg.cycle_unit as tuition_package_cycle_unit,
          pkg.cycle_value as tuition_package_cycle_value,
          c.name as class_name,
          c.room as class_room,
          c.teacher_assignments_json as class_teacher_assignments_json
        FROM students s
        LEFT JOIN level_surcharges l ON s.level_id = l.id
        LEFT JOIN subjects sub ON s.subject_id = sub.id
        LEFT JOIN time_slots t ON s.time_slot_id = t.id
        LEFT JOIN teachers tc ON s.teacher_id = tc.id
        LEFT JOIN tuition_packages pkg ON s.tuition_package_id = pkg.id
        LEFT JOIN classes c ON s.class_id = c.id
        WHERE s.school_id = ?
        ORDER BY s.created_at DESC
      `,
      args: [finalSchoolId],
    });

    // Fetch overrides for month if provided
    const overridesMap: Record<
      string,
      { id: string; amount: number; note: string; items_json: string; month: string }
    > = {};
    if (month) {
      const overridesRes = await db.execute({
        sql: "SELECT * FROM student_monthly_tuitions WHERE month = ?",
        args: [month],
      });
      for (const row of overridesRes.rows) {
        overridesMap[String(row.student_id)] = {
          id: String(row.id),
          amount: Number(row.amount),
          note: String(row.note || ""),
          items_json: String(row.items_json || "[]"),
          month: String(row.month),
        };
      }
    }

    // Fetch payments covering this month for reconciliation check
    // Logic: Nếu có bản ghi payment mà month nằm trong [start_period, end_period] và status = 'paid' => ĐÃ ĐÓNG
    const paymentsMap: Record<
      string,
      { id: string; package_name: string; start_period: string; end_period: string; amount: number }
    > = {};
    if (month) {
      const paymentsRes = await db.execute({
        sql: `SELECT * FROM student_payments 
              WHERE ? >= start_period AND ? <= end_period AND status = 'paid'`,
        args: [month, month],
      });
      for (const row of paymentsRes.rows) {
        paymentsMap[String(row.student_id)] = {
          id: String(row.id),
          package_name: String(row.package_name || ""),
          start_period: String(row.start_period),
          end_period: String(row.end_period),
          amount: Number(row.amount),
        };
      }
    }

    // Fetch all student payments to calculate historical debt and overdue status
    const allPaidRecordsRes = await db.execute(
      "SELECT student_id, start_period, end_period, status FROM student_payments WHERE status = 'paid'"
    );
    const allPaidRecords = allPaidRecordsRes.rows;

    // Helper: kiểm tra xem học sinh đã đóng học phí tháng targetMonth chưa
    const isStudentPaidForMonth = (stId: string, targetMonth: string) => {
      return allPaidRecords.some((p) => {
        if (String(p.student_id) !== stId) return false;
        const sp = String(p.start_period);
        const ep = String(p.end_period);
        return targetMonth >= sp && targetMonth <= ep;
      });
    };

    // Fetch overrides for all months if needed
    const allOverridesRes = await db.execute(
      "SELECT student_id, month, amount FROM student_monthly_tuitions"
    );
    const allOverridesMap: Record<string, number> = {};
    for (const row of allOverridesRes.rows) {
      allOverridesMap[`${row.student_id}_${row.month}`] = Number(row.amount);
    }

    // ⭐ VÍ GIỜ HỌC: Tự động đồng bộ các buổi báo nghỉ chưa có trong sổ cái
    await syncPendingMakeupsToWallet();

    // Số dư quỹ giờ học bù từ sổ cái hour_ledger (tách khỏi GRANT chu kỳ học phí)
    const walletRes = await db.execute(`
      SELECT student_id, COALESCE(SUM(minutes), 0) as balance
      FROM hour_ledger
      WHERE type != 'GRANT' AND COALESCE(ref_type, '') != 'payment_revoke'
      GROUP BY student_id
    `);
    const walletMap: Record<string, number> = {};
    for (const row of walletRes.rows) {
      walletMap[String(row.student_id)] = Number(row.balance || 0);
    }

    // Tổng phút học bù đã xếp nhưng chưa học (trừ vào số dư khả dụng)
    const scheduledMakeupRes = await db.execute(`
      SELECT student_id, COALESCE(SUM(planned_minutes), 0) as scheduled
      FROM lessons
      WHERE kind = 'makeup' AND status = 'scheduled'
      GROUP BY student_id
    `);
    const scheduledMakeupMap: Record<string, number> = {};
    for (const row of scheduledMakeupRes.rows) {
      scheduledMakeupMap[String(row.student_id)] = Number(row.scheduled || 0);
    }

    // Lấy toàn bộ danh sách giáo viên của cơ sở để đối chiếu tên khi suy luận từ lớp
    const teachersListRes = await db.execute({
      sql: "SELECT id, name FROM teachers WHERE is_active = 1 AND school_id = ?",
      args: [finalSchoolId],
    });
    const teachersList = teachersListRes.rows.map((t) => ({
      id: String(t.id),
      name: String(t.name),
    }));

    const students = studentsRes.rows.map((row) => {
      // Tự động giải quyết giáo viên đứng lớp tương ứng theo ca (hỗ trợ hiển thị cả 2 giáo viên nếu cùng ca)
      const teacherResolved = resolveStudentTeachers(
        {
          teacher_id: row.teacher_id ? String(row.teacher_id) : undefined,
          teacher_name: row.teacher_name ? String(row.teacher_name) : undefined,
          class_id: row.class_id ? String(row.class_id) : undefined,
          class_teacher_assignments_json: row.class_teacher_assignments_json
            ? String(row.class_teacher_assignments_json)
            : undefined,
          study_time_detail: String(row.study_time_detail || ""),
          schedule_details_json: String(row.schedule_details_json || "[]"),
          registered_days: String(row.registered_days || ""),
        },
        teachersList
      );

      // 1. Tính học phí tự động:
      // - Học phí gốc (Gói học phí hoặc Học phí cơ bản)
      // - CỘNG Phụ thu Level (Grade, trình độ...)
      // - TRỪ Chiết khấu / Giảm giá (%)
      const pkgAmount = Number(row.tuition_package_amount || 0);
      const breakdown = calculateStudentTuition({
        packageAmount: row.tuition_package_id && pkgAmount > 0 ? pkgAmount : null,
        packageName: row.tuition_package_name ? String(row.tuition_package_name) : null,
        baseTuition,
        levelSurcharge: Number(row.level_surcharge || 0),
        levelSurchargeType: (row.level_surcharge_type as "fixed" | "percent") || "fixed",
        levelName: row.level_name ? String(row.level_name) : null,
        isDiscountEnabled: Number(row.is_discount_enabled || 0),
        discountPercent: Number(row.discount_percent || 0),
      });

      const stdTuition = breakdown.finalTuition;

      const override = overridesMap[String(row.id)] || null;
      const currentTuition = override ? override.amount : stdTuition;

      // Check payment status for this month
      const paymentInfo = paymentsMap[String(row.id)];
      const paymentStatus = paymentInfo ? "paid" : "unpaid";
      let paymentPeriodDesc = "";
      if (paymentInfo) {
        if (paymentInfo.start_period === paymentInfo.end_period) {
          paymentPeriodDesc = `Đã đóng ${paymentInfo.start_period}`;
        } else {
          paymentPeriodDesc = `Đã đóng (${paymentInfo.start_period} - ${paymentInfo.end_period})`;
        }
      }

      // TÍNH TOÁN CÔNG NỢ QUÁ HẠN & CỘNG DỒN SANG THÁNG TIẾP THEO:
      // Chỉ cộng dồn nợ cho học sinh ĐANG HỌC; quy đổi gói nhiều tháng về đơn giá 1 tháng cho từng tháng nợ.
      const studentStatus = (row.status as "studying" | "reserved" | "dropped") || "studying";
      const pkgCycleMonths =
        row.tuition_package_id && pkgAmount > 0
          ? getPackageCycleMonths(
              row.tuition_package_cycle_unit ? String(row.tuition_package_cycle_unit) : "month",
              Number(row.tuition_package_cycle_value || 1)
            )
          : 1;
      const monthlyStdTuition = Math.round(stdTuition / pkgCycleMonths);

      let unpaidMonthsCount = studentStatus === "studying" && paymentStatus === "unpaid" ? 1 : 0;
      let previousDebtAmount = 0;
      const stStartDate = row.start_date
        ? String(row.start_date).slice(0, 7)
        : row.created_at
          ? String(row.created_at).slice(0, 7)
          : "";

      if (month && studentStatus === "studying") {
        let cursorMonth = getPreviousMonthStr(month);
        let lookback = 0;
        while (cursorMonth && lookback < 6) {
          // Nếu tháng lùi trước ngày học sinh bắt đầu học thì dừng
          if (stStartDate && cursorMonth < stStartDate) break;

          const isPaidInCursor = isStudentPaidForMonth(String(row.id), cursorMonth);
          if (!isPaidInCursor) {
            unpaidMonthsCount += 1;
            const pastOverride = allOverridesMap[`${row.id}_${cursorMonth}`];
            const pastMonthTuition = pastOverride !== undefined ? pastOverride : monthlyStdTuition;
            previousDebtAmount += pastMonthTuition;
          } else {
            // Đã trả tháng này thì ngắt chuỗi nợ liên tiếp
            break;
          }

          cursorMonth = getPreviousMonthStr(cursorMonth);
          lookback++;
        }
      }

      // Đánh dấu đỏ khi có nợ quá hạn (từ 2 tháng trở lên hoặc còn nợ tháng cũ dù đã đóng tháng hiện tại)
      const isOverdue =
        studentStatus === "studying" && (unpaidMonthsCount > 1 || previousDebtAmount > 0);
      const totalTuitionDue =
        studentStatus !== "studying"
          ? 0
          : (paymentStatus === "paid" ? 0 : currentTuition) + previousDebtAmount;
      const coveredMonths = paymentInfo
        ? Math.max(1, countCoveredMonths(paymentInfo.start_period, paymentInfo.end_period))
        : 1;

      return {
        id: String(row.id),
        school_id: row.school_id ? String(row.school_id) : finalSchoolId,
        student_code: row.student_code
          ? String(row.student_code)
          : `HS${String(row.id).slice(-4).toUpperCase()}`,
        name: String(row.name),
        phone: String(row.phone),
        zalo_link: String(row.zalo_link || ""),
        zalo_chat_id: row.zalo_chat_id ? String(row.zalo_chat_id) : undefined,
        level_id: String(row.level_id),
        level_name: row.level_name ? String(row.level_name) : "Chưa phân loại",
        level_surcharge: canViewTuition ? breakdown.levelSurcharge : 0,
        level_surcharge_raw: canViewTuition ? Number(row.level_surcharge || 0) : 0,
        level_surcharge_type: (row.level_surcharge_type as "fixed" | "percent") || "fixed",
        level_sort_order: Number(row.level_sort_order || 999),
        subject_id: row.subject_id ? String(row.subject_id) : undefined,
        subject_name: row.subject_name ? String(row.subject_name) : undefined,
        subject_color: row.subject_color ? String(row.subject_color) : undefined,
        time_slot_id: String(row.time_slot_id || ""),
        time_slot_name: row.time_slot_name ? String(row.time_slot_name) : "Khung giờ linh hoạt",
        time_slot_desc: row.time_slot_desc ? String(row.time_slot_desc) : "",
        teacher_id:
          teacherResolved.primaryTeacherId || (row.teacher_id ? String(row.teacher_id) : undefined),
        teacher_ids:
          teacherResolved.allTeacherIds.length > 0
            ? teacherResolved.allTeacherIds
            : row.teacher_id
              ? [String(row.teacher_id)]
              : [],
        teacher_name:
          teacherResolved.teacherDisplay ||
          (row.teacher_name ? String(row.teacher_name) : "Chưa gán GV"),
        teacher_color: row.teacher_color ? String(row.teacher_color) : "indigo",

        // Lớp học
        class_id: row.class_id ? String(row.class_id) : undefined,
        class_name: row.class_name ? String(row.class_name) : undefined,
        class_room: row.class_room ? String(row.class_room) : undefined,
        class_teacher_assignments_json: row.class_teacher_assignments_json
          ? String(row.class_teacher_assignments_json)
          : undefined,

        // Trạng thái học sinh: đang học, bảo lưu, nghỉ học
        status: (row.status as "studying" | "reserved" | "dropped") || "studying",
        status_date: row.status_date ? String(row.status_date) : undefined,
        expected_return_date: row.expected_return_date
          ? String(row.expected_return_date)
          : undefined,
        status_note: String(row.status_note || ""),
        start_date: row.start_date ? String(row.start_date) : undefined,

        // Gói học phí
        tuition_package_id: row.tuition_package_id ? String(row.tuition_package_id) : undefined,
        tuition_package_name: row.tuition_package_name
          ? String(row.tuition_package_name)
          : undefined,

        // Công nợ đối soát tháng này & nợ lũy kế (ẩn hoàn toàn nếu không có quyền học phí)
        payment_status: canViewTuition ? paymentStatus : undefined,
        payment_period_desc: canViewTuition ? paymentPeriodDesc : "",
        payment_id: canViewTuition && paymentInfo ? paymentInfo.id : undefined,
        paid_amount: canViewTuition && paymentInfo ? paymentInfo.amount : undefined,
        monthly_paid_amount:
          canViewTuition && paymentInfo
            ? Math.round(paymentInfo.amount / coveredMonths)
            : undefined,
        unpaid_months_count: canViewTuition ? unpaidMonthsCount : 0,
        is_overdue: canViewTuition ? isOverdue : false,
        previous_debt_amount: canViewTuition ? previousDebtAmount : 0,
        total_tuition_due: canViewTuition ? totalTuitionDue : 0,

        duration_mode: (row.duration_mode as "by_hours" | "by_sessions") || "by_hours",
        sessions_per_week:
          row.sessions_per_week === null || row.sessions_per_week === undefined
            ? 3
            : Number(row.sessions_per_week),
        hours_per_week:
          row.hours_per_week === null || row.hours_per_week === undefined
            ? 3
            : Number(row.hours_per_week),
        registered_days: String(row.registered_days || ""),
        study_time_detail: String(row.study_time_detail || ""),
        schedule_details_json: String(row.schedule_details_json || "[]"),
        schedule_preset_name: String(row.schedule_preset_name || ""),
        pending_makeups_count: Math.max(0, Math.ceil((walletMap[String(row.id)] || 0) / 90)), // Backward compat: quy đổi phút sang "buổi tương đương"
        balance_minutes: walletMap[String(row.id)] || 0,
        available_minutes:
          (walletMap[String(row.id)] || 0) - (scheduledMakeupMap[String(row.id)] || 0),
        is_discount_enabled: canViewTuition ? Number(row.is_discount_enabled || 0) : 0,
        discount_percent: canViewTuition ? Number(row.discount_percent || 0) : 0,
        discount_reason: canViewTuition ? String(row.discount_reason || "") : "",
        created_at: String(row.created_at || ""),
        standard_tuition: canViewTuition || canViewRevenue ? stdTuition : 0,
        current_tuition: canViewTuition || canViewRevenue ? currentTuition : 0,
        tuition_formula_text: canViewTuition ? breakdown.formulaText : "",
        tuition_base_amount: canViewTuition ? breakdown.baseAmount : 0,
        tuition_discount_amount: canViewTuition ? breakdown.discountAmount : 0,
        monthly_override: canViewTuition ? override : null,
      };
    });

    return NextResponse.json({
      success: true,
      data: {
        students,
        base_tuition: canViewBaseTuition ? baseTuition : 0,
        period_revenue: periodRevenue,
      },
    });
  } catch (error: unknown) {
    log.error("Students GET Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Internal Server Error" },
      { status: 500 }
    );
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

    // Ghi dữ liệu vào phạm vi cơ sở đáng tin cậy của tài khoản đang đăng nhập.
    const targetSchoolId = await resolveSchoolScopeForAdmin(req, scopeAdmin, school_id);

    if (!name || !String(name).trim() || !level_id || !String(level_id).trim()) {
      return NextResponse.json(
        { success: false, message: "Vui lòng điền đầy đủ tên học sinh và level!" },
        { status: 400 }
      );
    }

    const canManageTuition =
      scopeAdmin.is_owner === 1 ||
      scopeAdmin.permissions.includes("*") ||
      scopeAdmin.permissions.includes("tuition.view") ||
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
    });
    if (catalogError) {
      return NextResponse.json({ success: false, message: catalogError }, { status: 400 });
    }

    const id = `stu-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;

    // Tự sinh mã học viên kế tiếp có dạng HS01, HS02, HS03... (cô lập theo targetSchoolId)
    let studentCode = "";
    try {
      const allCodesRes = await db.execute({
        sql: "SELECT student_code FROM students WHERE school_id = ?",
        args: [targetSchoolId],
      });
      let maxNum = 0;
      for (const row of allCodesRes.rows) {
        if (!row.student_code) continue;
        const m = String(row.student_code)
          .trim()
          .match(/^HS[-_]?0*(\d+)$/i);
        if (m) {
          const num = parseInt(m[1], 10);
          if (num > maxNum) maxNum = num;
        }
      }
      studentCode = `HS${String(maxNum + 1).padStart(2, "0")}`;
    } catch {
      studentCode = `HS${Math.floor(1000 + Math.random() * 9000)}`;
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

    await db.execute({
      sql: `INSERT INTO students (
              id, school_id, student_code, name, phone, zalo_link, zalo_chat_id, level_id, subject_id, class_id, time_slot_id, teacher_id, tuition_package_id,
              start_date, duration_mode, sessions_per_week, hours_per_week, registered_days, study_time_detail, schedule_details_json, schedule_preset_name,
              is_discount_enabled, discount_percent, discount_reason
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        id,
        targetSchoolId,
        studentCode,
        String(name).trim(),
        phone ? String(phone).trim() : "",
        formattedZalo,
        zalo_chat_id ? String(zalo_chat_id).trim() : null,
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
