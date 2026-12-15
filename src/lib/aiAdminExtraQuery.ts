import { getDb, initDb } from "@/lib/db";
import { formatMinutes, formatVND } from "@/lib/tuition";
import { getWalletBalance } from "@/lib/wallet";
import { getSchoolSettings } from "@/server/settings/schoolSettings";
import { normalizeVietnameseText, stripVietnameseDiacritics } from "@/lib/aiCatalogMatch";
import { maskSepayApiKey } from "@/lib/aiSepaySettings";
import { isLikelyZaloChatId } from "@/lib/aiZaloChatId";
import { getVietnamDateContext } from "@/lib/aiSystemPrompt";
import {
  type AiQueryAuthContext,
  findStudentInSchool,
  STRICT_SCHOOL_SCOPE,
  strictScopedAlias,
} from "@/lib/aiToolsQuery";
import type { DbRow } from "@/lib/types";

function hasPerm(authCtx: AiQueryAuthContext | undefined, perm: string): boolean {
  if (!authCtx || authCtx.isOwner) return true;
  const perms = authCtx.permissions || [];
  return perms.includes("*") || perms.includes(perm);
}

function includesNormalized(haystack: string, rawNeedle: string): boolean {
  const qNorm = normalizeVietnameseText(rawNeedle);
  if (!qNorm) return true;
  const qAscii = stripVietnameseDiacritics(rawNeedle);
  return (
    normalizeVietnameseText(haystack).includes(qNorm) ||
    stripVietnameseDiacritics(haystack).includes(qAscii)
  );
}

/**
 * Tra cứu danh sách học sinh linh hoạt theo trạng thái, lớp, giáo viên, môn học, Zalo Bot hoặc từ khóa.
 */
export async function listStudentsQuery(
  schoolId: string,
  args: DbRow,
  authCtx?: AiQueryAuthContext
): Promise<{ success: boolean; message: string; data?: DbRow }> {
  void authCtx;
  await initDb();
  const db = getDb();

  const rawStatus = String(args.status || "studying")
    .trim()
    .toLowerCase();
  const statusFilter = ["studying", "reserved", "dropped", "all"].includes(rawStatus)
    ? rawStatus
    : "studying";
  const search = String(args.search || "").trim();
  const className = String(args.class_name || "").trim();
  const teacherName = String(args.teacher_name || "").trim();
  const subjectName = String(args.subject_name || "").trim();
  const rawZalo = String(args.zalo_filter || "all")
    .trim()
    .toLowerCase();
  const zaloFilter = ["linked", "unlinked", "all"].includes(rawZalo) ? rawZalo : "all";
  const missingTeacher = args.missing_teacher === true || args.missing_teacher === "true";
  const missingClass = args.missing_class === true || args.missing_class === "true";

  const res = await db.execute({
    sql: `SELECT s.id, s.student_code, s.name, s.phone, s.status, s.zalo_chat_id,
                 s.class_id, s.teacher_id, s.registered_days, s.study_time_detail,
                 c.name AS class_name, c.code AS class_code, c.teacher_assignments_json,
                 COALESCE(t.name, ct.name) AS teacher_name,
                 sub.name AS subject_name, l.level_name AS level_name
          FROM students s
          LEFT JOIN classes c ON s.class_id = c.id
          LEFT JOIN teachers t ON s.teacher_id = t.id
          LEFT JOIN teachers ct ON c.teacher_id = ct.id
          LEFT JOIN subjects sub ON s.subject_id = sub.id
          LEFT JOIN level_surcharges l ON s.level_id = l.id
          WHERE ${strictScopedAlias("s")}
          ORDER BY s.student_code ASC, s.name ASC`,
    args: [schoolId, schoolId],
  });

  const filtered = res.rows.filter((r) => {
    const stStatus = String(r.status || "studying");
    if (statusFilter !== "all" && stStatus !== statusFilter) return false;

    const rawPhone = String(r.phone || "").trim();
    const safePhone = isLikelyZaloChatId(rawPhone) ? "" : rawPhone;
    if (
      search &&
      !includesNormalized(`${r.student_code || ""} ${r.name || ""} ${safePhone}`, search)
    ) {
      return false;
    }
    if (
      className &&
      !includesNormalized(`${r.class_name || ""} ${r.class_code || ""}`, className)
    ) {
      return false;
    }
    if (teacherName && !includesNormalized(String(r.teacher_name || ""), teacherName)) return false;
    if (subjectName && !includesNormalized(String(r.subject_name || ""), subjectName)) return false;

    const hasZalo = Boolean(String(r.zalo_chat_id || "").trim());
    if (zaloFilter === "linked" && !hasZalo) return false;
    if (zaloFilter === "unlinked" && hasZalo) return false;
    const hasAssignedTeacher = Boolean(
      r.teacher_name ||
      (r.teacher_assignments_json && String(r.teacher_assignments_json).trim() !== "[]")
    );
    if (missingTeacher && hasAssignedTeacher) return false;
    if (missingClass && r.class_id) return false;
    return true;
  });

  if (filtered.length === 0) {
    return {
      success: true,
      message: "Không có học sinh nào khớp với điều kiện lọc hiện tại.",
      data: { total: 0, students: [] },
    };
  }

  const statusTag = (s: string) =>
    s === "reserved" ? "Bảo lưu" : s === "dropped" ? "Nghỉ học" : "Đang học";

  const lines = [`👥 DANH SÁCH HỌC SINH (${filtered.length} em):`];
  for (const r of filtered.slice(0, 30)) {
    const rawPhone = String(r.phone || "").trim();
    const safePhone = rawPhone && !isLikelyZaloChatId(rawPhone) ? rawPhone : "";
    const hasZalo = Boolean(String(r.zalo_chat_id || "").trim());
    const meta = [
      r.class_name ? `Lớp: ${r.class_name}` : "Chưa xếp lớp",
      r.teacher_name ? `GV: ${r.teacher_name}` : "Chưa có GV",
      r.subject_name ? String(r.subject_name) : "",
      r.level_name ? String(r.level_name) : "",
      safePhone ? `SĐT: ${safePhone}` : "",
    ]
      .filter(Boolean)
      .join(" • ");
    const botTag = hasZalo ? " [Bot ✓]" : "";
    const stateTag =
      statusFilter === "all" ? ` (${statusTag(String(r.status || "studying"))})` : "";
    lines.push(`• [${r.student_code || "--"}] ${r.name}${stateTag}${botTag} — ${meta}`);
  }
  if (filtered.length > 30) {
    lines.push(`... và ${filtered.length - 30} học sinh khác.`);
  }

  return {
    success: true,
    message: lines.join("\n"),
    data: {
      total: filtered.length,
      students: filtered.slice(0, 30).map((r) => ({
        id: String(r.id),
        student_code: String(r.student_code || ""),
        name: String(r.name || ""),
        status: String(r.status || "studying"),
        zalo_linked: Boolean(String(r.zalo_chat_id || "").trim()),
      })),
    },
  };
}

/**
 * Tra cứu vận hành chuyên sâu: sĩ số/chỗ trống lớp, giao dịch SePay, biến động HS, nhắc phí, cài đặt cơ sở, chi nhánh, Ví giờ chi tiết.
 */
export async function getCenterOperationsQuery(
  schoolId: string,
  args: DbRow,
  authCtx?: AiQueryAuthContext
): Promise<{ success: boolean; message: string; data?: DbRow }> {
  await initDb();
  const db = getDb();
  const vnDate = getVietnamDateContext();
  const reportType = String(args.report_type || "class_occupancy")
    .trim()
    .toLowerCase();
  const monthArg = /^\d{4}-\d{2}$/.test(String(args.month || "").trim())
    ? String(args.month).trim()
    : "";

  if (reportType === "class_occupancy") {
    const [schoolCfg, clsRes] = await Promise.all([
      getSchoolSettings(schoolId),
      db.execute({
        sql: `SELECT c.id, c.name, c.code, c.room, c.max_students, c.status,
                     sub.name AS subject_name, tc.name AS teacher_name,
                     COUNT(s.id) AS student_count
              FROM classes c
              LEFT JOIN subjects sub ON c.subject_id = sub.id
              LEFT JOIN teachers tc ON c.teacher_id = tc.id
              LEFT JOIN students s ON s.class_id = c.id AND COALESCE(s.status, 'studying') = 'studying'
              WHERE ${strictScopedAlias("c")}
              GROUP BY c.id
              ORDER BY c.created_at ASC`,
        args: [schoolId, schoolId],
      }),
    ]);

    const crowdedPct = Math.min(
      100,
      Math.max(10, Number(schoolCfg.crowded_threshold_percent || 80))
    );
    if (clsRes.rows.length === 0) {
      return { success: true, message: "Trung tâm hiện chưa tạo lớp học nào." };
    }

    const lines = [`🏫 SĨ SỐ & CHỖ TRỐNG LỚP HỌC (Ngưỡng cảnh báo đông: ${crowdedPct}%):`];
    for (const r of clsRes.rows) {
      const count = Number(r.student_count || 0);
      const max = Math.max(1, Number(r.max_students || 8));
      const free = Math.max(0, max - count);
      const pct = Math.round((count / max) * 100);
      const badge =
        r.status === "closed"
          ? "Đã đóng"
          : count >= max
            ? "Đã đầy"
            : pct >= crowdedPct
              ? `Sắp đầy (${pct}%)`
              : `Còn ${free} chỗ`;
      const meta = [r.subject_name, r.teacher_name ? `GV: ${r.teacher_name}` : "", r.room]
        .filter(Boolean)
        .join(" • ");
      lines.push(
        `• ${r.name}${r.code ? ` (${r.code})` : ""}: ${count}/${max} HS [${badge}]${meta ? ` (${meta})` : ""}`
      );
    }
    return {
      success: true,
      message: lines.join("\n"),
      data: { count: clsRes.rows.length, crowdedPct },
    };
  }

  if (reportType === "sepay_transactions") {
    if (!hasPerm(authCtx, "revenue.reports") && !hasPerm(authCtx, "tuition.view")) {
      return {
        success: false,
        message:
          "Tài khoản không có quyền xem giao dịch SePay (cần revenue.reports hoặc tuition.view)!",
      };
    }
    const statusFilter = String(args.status || "")
      .trim()
      .toLowerCase();
    const res = await db.execute({
      sql: `SELECT id, gateway, transaction_date, transfer_amount, content, student_name, matched_period, status, match_note, created_at
            FROM sepay_transactions
            WHERE ${STRICT_SCHOOL_SCOPE}
            ORDER BY created_at DESC LIMIT 60`,
      args: [schoolId, schoolId],
    });
    const rows = res.rows.filter((r) => {
      if (
        ["matched", "unmatched", "ignored"].includes(statusFilter) &&
        String(r.status) !== statusFilter
      ) {
        return false;
      }
      if (monthArg) {
        const periodMatch = String(r.matched_period || "") === monthArg;
        const dtMatch = String(r.transaction_date || "").startsWith(monthArg);
        const crtMatch = String(r.created_at || "").startsWith(monthArg);
        if (!periodMatch && !dtMatch && !crtMatch) return false;
      }
      return true;
    });

    if (rows.length === 0) {
      return {
        success: true,
        message: `Chưa ghi nhận giao dịch SePay nào phù hợp${monthArg ? ` trong kỳ ${monthArg}` : ""}.`,
        data: { count: 0 },
      };
    }

    const lines = [`💳 GIAO DỊCH SEPAY GẦN ĐÂY (${rows.length}):`];
    for (const r of rows.slice(0, 20)) {
      const stLabel =
        r.status === "matched" ? "Đã khớp" : r.status === "ignored" ? "Bỏ qua" : "Chưa khớp";
      const dateStr = String(r.transaction_date || r.created_at || "").slice(0, 16);
      const noteText = r.match_note ? ` — ${String(r.match_note)}` : "";
      lines.push(
        `• ${dateStr} | +${formatVND(Number(r.transfer_amount || 0))} [${stLabel}]${r.student_name ? ` (${r.student_name})` : ""} — "${String(r.content || "").slice(0, 50)}"${noteText}`
      );
    }
    return { success: true, message: lines.join("\n"), data: { count: rows.length } };
  }

  if (reportType === "status_logs") {
    const targetMonth = monthArg || vnDate.currentMonth;
    const res = await db.execute({
      sql: `SELECT l.action_type, l.effective_date, l.return_date, l.reason, s.name AS student_name, s.student_code
            FROM student_status_logs l
            JOIN students s ON l.student_id = s.id
            WHERE ${strictScopedAlias("s")} AND (? = '' OR l.month = ?)
            ORDER BY l.logged_at DESC, l.created_at DESC LIMIT 20`,
      args: [schoolId, schoolId, monthArg ? targetMonth : "", targetMonth],
    });
    if (res.rows.length === 0) {
      return {
        success: true,
        message: `Chưa có nhật ký biến động học viên nào${monthArg ? ` trong tháng ${monthArg}` : ""}.`,
      };
    }
    const actLabel = (a: string) =>
      a === "reserve" ? "Bảo lưu" : a === "drop" ? "Nghỉ học" : "Đi học lại";
    const lines = [`📝 NHẬT KÝ BIẾN ĐỘNG HỌC VIÊN (${res.rows.length}):`];
    for (const r of res.rows) {
      const ret = r.return_date ? ` (dự kiến lại: ${r.return_date})` : "";
      const note = r.reason ? ` — "${r.reason}"` : "";
      lines.push(
        `• ${r.effective_date}: [${r.student_code || "--"}] ${r.student_name} ➔ ${actLabel(String(r.action_type))}${ret}${note}`
      );
    }
    return { success: true, message: lines.join("\n"), data: { count: res.rows.length } };
  }

  if (reportType === "tuition_reminders") {
    if (!hasPerm(authCtx, "tuition.view") && !hasPerm(authCtx, "tuition.remind")) {
      return {
        success: false,
        message: "Tài khoản không có quyền xem lịch sử nhắc học phí!",
      };
    }
    const todayOnly = args.today_only === true || args.today_only === "true";
    const res = await db.execute({
      sql: `SELECT r.month, r.amount, r.channel, r.reminded_at, s.name AS student_name, s.student_code
            FROM tuition_reminders r
            JOIN students s ON r.student_id = s.id
            WHERE ${strictScopedAlias("r")}
            ORDER BY r.reminded_at DESC LIMIT 50`,
      args: [schoolId, schoolId],
    });
    const rows = res.rows.filter((r) => {
      if (todayOnly && String(r.reminded_at || "").slice(0, 10) !== vnDate.todayIso) return false;
      if (monthArg && String(r.month || "") !== monthArg) return false;
      return true;
    });
    if (rows.length === 0) {
      return {
        success: true,
        message: "Chưa có lượt nhắc học phí nào trong khoảng thời gian đã chọn.",
      };
    }
    const lines = [`📨 LỊCH SỬ NHẮC HỌC PHÍ (${rows.length}):`];
    for (const r of rows.slice(0, 25)) {
      const ch = r.channel === "zalo_bot" ? "Zalo Bot" : "Zalo thủ công";
      lines.push(
        `• ${String(r.reminded_at || "").slice(0, 16)} — [${r.student_code || "--"}] ${r.student_name} (Kỳ ${r.month}: ${formatVND(Number(r.amount || 0))}, ${ch})`
      );
    }
    return { success: true, message: lines.join("\n"), data: { count: rows.length } };
  }

  if (reportType === "school_settings") {
    const [schoolCfg, schoolRes, slotsRes] = await Promise.all([
      getSchoolSettings(schoolId),
      db.execute({
        sql: "SELECT name, phone, address, ip_restriction_enabled, allowed_ips FROM schools WHERE id = ? LIMIT 1",
        args: [schoolId],
      }),
      db.execute({
        sql: `SELECT name, days, start_time, end_time, is_active FROM time_slots WHERE ${STRICT_SCHOOL_SCOPE} ORDER BY start_time ASC`,
        args: [schoolId, schoolId],
      }),
    ]);

    const sc = schoolRes.rows[0];
    const notifyFlags = [
      `Thu tiền SePay: ${schoolCfg.zalo_notify_payment === 0 ? "Tắt" : "Bật"}`,
      `HS báo nghỉ: ${schoolCfg.zalo_notify_student_absence === 0 ? "Tắt" : "Bật"}`,
      `GV xin nghỉ: ${schoolCfg.zalo_notify_teacher_leave === 0 ? "Tắt" : "Bật"}`,
      `Góp ý PH: ${schoolCfg.zalo_notify_parent_feedback === 0 ? "Tắt" : "Bật"}`,
    ].join(" | ");

    const slotLines =
      slotsRes.rows.length > 0
        ? slotsRes.rows
            .map(
              (sl) =>
                `  - ${sl.name}: ${sl.days} (${sl.start_time}–${sl.end_time})${Number(sl.is_active ?? 1) === 0 ? " [Tạm đóng]" : ""}`
            )
            .join("\n")
        : "  - Chưa cấu hình khung giờ mở cửa.";

    const canManageSettings = hasPerm(authCtx, "settings.manage");
    const lines = [
      `⚙️ CÀI ĐẶT CƠ SỞ: ${sc?.name || "Trung tâm"}`,
      `• SĐT: ${sc?.phone || "--"} | Địa chỉ: ${sc?.address || "--"}`,
      `• Học phí chuẩn: ${hasPerm(authCtx, "tuition.view") || canManageSettings ? formatVND(schoolCfg.base_tuition) : "••••••"} | Thời lượng mặc định: ${schoolCfg.default_minutes_per_session} phút/buổi | Ngưỡng lớp đông: ${schoolCfg.crowded_threshold_percent}%`,
      ...(canManageSettings
        ? [
            `• Đối soát SePay: ${schoolCfg.reconciliation_mode === "auto" ? "Tự động" : "Thủ công"} | Zalo Bot: ${schoolCfg.zalo_bot_name || "Chưa đặt tên"} (Token: ${maskSepayApiKey(schoolCfg.zalo_bot_token)}, Admin ID: ${schoolCfg.zalo_admin_chat_id || "Chưa có"})`,
            `• Cảnh báo Zalo Admin: ${notifyFlags}`,
            `• Bảo mật IP /admin: ${Number(sc?.ip_restriction_enabled || 0) === 1 ? `Đang bật (${sc?.allowed_ips || "chưa có IP"})` : "Đang tắt"}`,
          ]
        : ["• Cấu hình SePay, Zalo Bot & Bảo mật IP: Ẩn (yêu cầu quyền Cài đặt hệ thống)."]),
      `• Khung giờ mở cửa cơ sở (${slotsRes.rows.length}):\n${slotLines}`,
    ];
    return { success: true, message: lines.join("\n") };
  }

  if (reportType === "branches") {
    const curRes = await db.execute({
      sql: "SELECT id, parent_school_id FROM schools WHERE id = ? LIMIT 1",
      args: [schoolId],
    });
    const parentId = curRes.rows[0]?.parent_school_id
      ? String(curRes.rows[0].parent_school_id)
      : null;
    const rootId = parentId || schoolId;
    const branchesRes = await db.execute({
      sql: `SELECT s.id, s.name, s.code, s.address, s.phone,
                   (SELECT COUNT(*) FROM students st WHERE st.school_id = s.id AND COALESCE(st.status, 'studying') = 'studying') AS st_count,
                   (SELECT COUNT(*) FROM teachers tc WHERE tc.school_id = s.id) AS tc_count
            FROM schools s
            WHERE s.id = ? OR s.parent_school_id = ? OR (s.id = ? AND s.parent_school_id IS NULL)
            ORDER BY s.created_at ASC`,
      args: [rootId, rootId, schoolId],
    });
    const lines = [`🏢 CHI NHÁNH TRONG HỆ THỐNG CƠ SỞ (${branchesRes.rows.length}):`];
    for (const r of branchesRes.rows) {
      const currentTag = String(r.id) === schoolId ? " [Đang chọn]" : "";
      lines.push(
        `• ${r.name} (${r.code})${currentTag} — ${Number(r.st_count || 0)} HS • ${Number(r.tc_count || 0)} GV${r.address ? ` • ${r.address}` : ""}`
      );
    }
    return { success: true, message: lines.join("\n"), data: { count: branchesRes.rows.length } };
  }

  if (reportType === "hour_wallet") {
    const key = String(args.student_name_or_code || "").trim();
    if (!key) {
      return { success: false, message: "Vui lòng nhập Tên hoặc Mã học sinh để xem Ví Giờ Học!" };
    }
    const st = await findStudentInSchool(schoolId, key);
    if (!st) {
      return { success: false, message: `Không tìm thấy học sinh nào khớp với "${key}"!` };
    }
    const [wallet, ledgerRes, makeupRes] = await Promise.all([
      getWalletBalance(st.id),
      db.execute({
        sql: "SELECT type, minutes, note, created_at FROM hour_ledger WHERE student_id = ? ORDER BY created_at DESC LIMIT 10",
        args: [st.id],
      }),
      db.execute({
        sql: "SELECT absence_date, makeup_date, makeup_time, status FROM makeup_classes WHERE student_id = ? ORDER BY created_at DESC LIMIT 10",
        args: [st.id],
      }),
    ]);

    const lines = [
      `⏱️ VÍ GIỜ HỌC & BÙ CỦA ${st.name} (${st.student_code}):`,
      `• Số dư khả dụng: ${formatMinutes(wallet.available_minutes)} | Tổng sổ cái: ${formatMinutes(wallet.balance_minutes)} | Đang giữ lịch bù: ${formatMinutes(wallet.scheduled_makeup_minutes)}`,
    ];
    if (makeupRes.rows.length > 0) {
      lines.push("• Lịch sử báo nghỉ / học bù gần đây:");
      for (const m of makeupRes.rows) {
        const stTxt =
          m.status === "completed"
            ? "Đã bù xong"
            : m.status === "scheduled"
              ? `Đã xếp: ${m.makeup_date} ${m.makeup_time || ""}`
              : "Chờ xếp bù";
        lines.push(`  - Nghỉ ${m.absence_date}: ${stTxt}`);
      }
    }
    if (ledgerRes.rows.length > 0) {
      lines.push("• 10 biến động sổ cái giờ gần nhất:");
      for (const l of ledgerRes.rows) {
        const mins = Number(l.minutes || 0);
        const sign = mins >= 0 ? `+${formatMinutes(mins)}` : `-${formatMinutes(Math.abs(mins))}`;
        lines.push(
          `  - ${String(l.created_at || "").slice(0, 10)} [${l.type}] ${sign}: ${l.note || ""}`
        );
      }
    }
    return { success: true, message: lines.join("\n"), data: { student_id: st.id, wallet } };
  }

  return { success: false, message: `Không hỗ trợ loại tra cứu "${reportType}".` };
}

export async function getPendingRequestsQuery(
  schoolId: string
): Promise<{ success: boolean; message: string; data?: DbRow }> {
  await initDb();
  const db = getDb();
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
    lines.push(`  💡 Gợi ý: Nhắn "/duyetdon <Tên GV>" hoặc "/tuchoidon <Tên GV>" để xử lý nhanh.`);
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
