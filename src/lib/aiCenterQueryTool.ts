import { getDb, initDb } from "@/lib/db";
import { formatVND } from "@/lib/tuition";
import { normalizeVietnameseText, stripVietnameseDiacritics } from "@/lib/aiCatalogMatch";
import {
  type AiQueryAuthContext,
  STRICT_SCHOOL_SCOPE,
  strictScopedAlias,
} from "@/lib/aiToolsQuery";
import type { DbRow } from "@/lib/types";

type CatalogCategory =
  "teachers" | "classes" | "subjects" | "packages" | "levels" | "discounts" | "staff" | "all";

const VALID_CATEGORIES = new Set<CatalogCategory>([
  "teachers",
  "classes",
  "subjects",
  "packages",
  "levels",
  "discounts",
  "staff",
  "all",
]);

function matchesSearchFilter(text: string, qNorm: string, qAscii: string): boolean {
  if (!qNorm) return true;
  return (
    normalizeVietnameseText(text).includes(qNorm) ||
    stripVietnameseDiacritics(text).includes(qAscii)
  );
}

export async function listCenterCatalog(
  schoolId: string,
  args: DbRow,
  authCtx?: AiQueryAuthContext
): Promise<{ success: boolean; message: string; data?: DbRow }> {
  await initDb();
  const db = getDb();

  const rawCat = String(args.category || "all")
    .trim()
    .toLowerCase() as CatalogCategory;
  const category: CatalogCategory = VALID_CATEGORIES.has(rawCat) ? rawCat : "all";
  const search = String(args.search || "").trim();
  const qNorm = normalizeVietnameseText(search);
  const qAscii = stripVietnameseDiacritics(search);

  const perms = authCtx?.permissions || [];
  const isFull = !authCtx || Boolean(authCtx.isOwner) || perms.includes("*");
  const canViewTuition =
    isFull || perms.includes("tuition.view") || perms.includes("settings.manage");
  const canViewStaff = isFull || perms.includes("staff.manage");

  if (category === "staff" && !canViewStaff) {
    return {
      success: false,
      message: "Tài khoản không có quyền xem danh sách nhân viên quản trị (staff.manage)!",
    };
  }

  const sections: string[] = [];
  const dataOut: DbRow = { category };

  if (category === "all" || category === "teachers") {
    const res = await db.execute({
      sql: `SELECT t.id, t.name, t.phone, t.specialty, t.is_active, t.zalo_chat_id,
                   COUNT(s.id) AS student_count
            FROM teachers t
            LEFT JOIN students s ON s.teacher_id = t.id AND COALESCE(s.status, 'studying') != 'dropped'
            WHERE ${strictScopedAlias("t")}
            GROUP BY t.id
            ORDER BY t.created_at ASC`,
      args: [schoolId, schoolId],
    });
    const rows = res.rows.filter((r) =>
      matchesSearchFilter(`${r.name} ${r.phone || ""} ${r.specialty || ""}`, qNorm, qAscii)
    );
    dataOut.teachers_count = rows.length;
    sections.push(`👩‍🏫 GIÁO VIÊN (${rows.length}):`);
    if (rows.length === 0) {
      sections.push("  • Không có giáo viên phù hợp.");
    } else {
      for (const r of rows.slice(0, 20)) {
        const statusLabel = Number(r.is_active ?? 1) === 1 ? "Hoạt động" : "Tạm khóa";
        const spec = r.specialty ? ` • ${r.specialty}` : "";
        const zalo = r.zalo_chat_id ? " • Zalo: Đã gắn" : "";
        sections.push(
          `  • ${r.name} — SĐT: ${r.phone || "--"}${spec} • ${Number(r.student_count || 0)} HS (${statusLabel}${zalo})`
        );
      }
    }
  }

  if (category === "all" || category === "classes") {
    const res = await db.execute({
      sql: `SELECT c.id, c.name, c.code, c.room, c.max_students, c.status,
                   sub.name AS subject_name, tc.name AS teacher_name,
                   COUNT(s.id) AS student_count
            FROM classes c
            LEFT JOIN subjects sub ON c.subject_id = sub.id
            LEFT JOIN teachers tc ON c.teacher_id = tc.id
            LEFT JOIN students s ON s.class_id = c.id AND COALESCE(s.status, 'studying') != 'dropped'
            WHERE ${strictScopedAlias("c")}
            GROUP BY c.id
            ORDER BY c.created_at ASC`,
      args: [schoolId, schoolId],
    });
    const rows = res.rows.filter((r) =>
      matchesSearchFilter(
        `${r.name} ${r.code || ""} ${r.subject_name || ""} ${r.teacher_name || ""} ${r.room || ""}`,
        qNorm,
        qAscii
      )
    );
    dataOut.classes_count = rows.length;
    sections.push(`🏫 LỚP HỌC (${rows.length}):`);
    if (rows.length === 0) {
      sections.push("  • Không có lớp học phù hợp.");
    } else {
      for (const r of rows.slice(0, 20)) {
        const meta = [
          r.subject_name ? String(r.subject_name) : "",
          r.teacher_name ? `GV: ${r.teacher_name}` : "",
          r.room ? `Phòng: ${r.room}` : "",
        ]
          .filter(Boolean)
          .join(" • ");
        const stCount = Number(r.student_count || 0);
        const maxSt = Number(r.max_students || 8);
        const state = r.status === "closed" ? "Đã đóng" : "Đang mở";
        sections.push(
          `  • ${r.name}${r.code ? ` (${r.code})` : ""} — ${stCount}/${maxSt} HS [${state}]${meta ? ` (${meta})` : ""}`
        );
      }
    }
  }

  if (category === "all" || category === "subjects") {
    const res = await db.execute({
      sql: `SELECT id, name, description, is_active FROM subjects WHERE ${STRICT_SCHOOL_SCOPE} ORDER BY created_at ASC`,
      args: [schoolId, schoolId],
    });
    const rows = res.rows.filter((r) =>
      matchesSearchFilter(`${r.name} ${r.description || ""}`, qNorm, qAscii)
    );
    dataOut.subjects_count = rows.length;
    sections.push(`🎼 MÔN HỌC (${rows.length}):`);
    sections.push(
      rows.length === 0
        ? "  • Chưa có môn học."
        : rows
            .map((r) => `  • ${r.name}${Number(r.is_active ?? 1) === 0 ? " (Ẩn)" : ""}`)
            .join("\n")
    );
  }

  if (category === "all" || category === "packages") {
    const res = await db.execute({
      sql: `SELECT id, name, amount, cycle_unit, cycle_value, is_active
            FROM tuition_packages WHERE ${STRICT_SCHOOL_SCOPE}
            ORDER BY cycle_value ASC, amount ASC`,
      args: [schoolId, schoolId],
    });
    const rows = res.rows.filter((r) => matchesSearchFilter(String(r.name || ""), qNorm, qAscii));
    dataOut.packages_count = rows.length;
    sections.push(`📦 GÓI HỌC PHÍ (${rows.length}):`);
    if (rows.length === 0) {
      sections.push("  • Chưa có gói học phí.");
    } else {
      for (const r of rows) {
        const unitLabel = r.cycle_unit === "week" ? "tuần" : "tháng";
        const priceLabel = canViewTuition ? formatVND(Number(r.amount || 0)) : "••••••";
        sections.push(`  • ${r.name} (${r.cycle_value} ${unitLabel}): ${priceLabel}`);
      }
    }
  }

  if (category === "all" || category === "levels") {
    const res = await db.execute({
      sql: `SELECT id, level_name, surcharge_amount, surcharge_type
            FROM level_surcharges WHERE ${STRICT_SCHOOL_SCOPE}
            ORDER BY sort_order ASC, level_name ASC`,
      args: [schoolId, schoolId],
    });
    const rows = res.rows.filter((r) =>
      matchesSearchFilter(String(r.level_name || ""), qNorm, qAscii)
    );
    dataOut.levels_count = rows.length;
    sections.push(`🎯 TRÌNH ĐỘ / PHỤ THU (${rows.length}):`);
    if (rows.length === 0) {
      sections.push("  • Chưa cài đặt trình độ.");
    } else {
      for (const r of rows) {
        const amt = Number(r.surcharge_amount || 0);
        const surchargeStr = !canViewTuition
          ? "••••••"
          : r.surcharge_type === "percent"
            ? `+${amt}%`
            : `+${formatVND(amt)}`;
        sections.push(`  • ${r.level_name} (${surchargeStr})`);
      }
    }
  }

  if (category === "all" || category === "discounts") {
    const res = await db.execute({
      sql: `SELECT id, label, percentage FROM discount_presets WHERE ${STRICT_SCHOOL_SCOPE} ORDER BY percentage ASC`,
      args: [schoolId, schoolId],
    });
    const rows = res.rows.filter((r) =>
      matchesSearchFilter(`${r.label} ${r.percentage}`, qNorm, qAscii)
    );
    dataOut.discounts_count = rows.length;
    sections.push(`🏷️ MỨC CHIẾT KHẤU (${rows.length}):`);
    sections.push(
      rows.length === 0
        ? "  • Chưa có mức chiết khấu."
        : rows.map((r) => `  • ${r.label} (-${r.percentage}%)`).join("\n")
    );
  }

  if ((category === "staff" || category === "all") && canViewStaff) {
    const [staffRes, rolesRes] = await Promise.all([
      db.execute({
        sql: `SELECT a.id, a.username, a.full_name, a.is_active, a.is_owner, r.name AS role_name
              FROM school_admins a
              LEFT JOIN admin_roles r ON a.role_id = r.id
              WHERE ${strictScopedAlias("a")}
              ORDER BY a.is_owner DESC, a.created_at ASC`,
        args: [schoolId, schoolId],
      }),
      db.execute({
        sql: `SELECT id, name FROM admin_roles WHERE ${STRICT_SCHOOL_SCOPE} ORDER BY created_at ASC`,
        args: [schoolId, schoolId],
      }),
    ]);
    const rows = staffRes.rows.filter((r) =>
      matchesSearchFilter(`${r.full_name} ${r.username} ${r.role_name || ""}`, qNorm, qAscii)
    );
    dataOut.staff_count = rows.length;
    sections.push(`🔐 TÀI KHOẢN QUẢN TRỊ (${rows.length}):`);
    for (const r of rows) {
      const roleLabel =
        Number(r.is_owner || 0) === 1
          ? "Chủ Cơ Sở (Khóa bảo vệ)"
          : r.role_name
            ? String(r.role_name)
            : "Chưa phân vai trò";
      const state = Number(r.is_active ?? 1) === 1 ? "Hoạt động" : "Đang khóa";
      sections.push(`  • ${r.full_name} (@${r.username}) — ${roleLabel} [${state}]`);
    }
    if (rolesRes.rows.length > 0) {
      sections.push(
        `  • Nhóm quyền hiện có: ${rolesRes.rows.map((role) => String(role.name)).join(", ")}`
      );
    }
  }

  return {
    success: true,
    message: sections.join("\n"),
    data: dataOut,
  };
}
