/**
 * db/seed.ts — Seed cấu hình mặc định và dữ liệu khởi tạo.
 */
import type { Client } from "@libsql/client";
import { createLogger } from "@/lib/logger";

const log = createLogger("server/db");

export async function seedDefaults(db: Client): Promise<void> {
  // Defaults for settings
  const defaults: [string, string][] = [
    ["base_tuition", "1000000"],
    ["duration_mode", "by_sessions"],
    ["default_hours_per_week", "4.5"],
    ["default_sessions_per_week", "3"],
    ["default_study_time", "18:00 - 19:00"],
    ["max_students_per_slot", "10"],
    ["crowded_threshold_percent", "80"],
    ["capacity_mode", "by_slot"],
    ["app_language", "vi"],
    ["reconciliation_mode", "manual"],
    ["sepay_prefix", "HP"],
    ["default_minutes_per_session", "90"], // ⭐ Ví Giờ: 1 buổi học mặc định = 90 phút (admin chỉnh được)
    ["deduct_unexcused", "true"], // Nghỉ không phép vẫn trừ giờ như đã học
    ["min_chunk_minutes", "30"], // Bội số nhỏ nhất khi xếp bù
    ["carry_over_expire_days", ""], // Rỗng = giờ dư không bao giờ hết hạn
    [
      "schedule_presets",
      JSON.stringify([
        {
          id: "preset-even",
          name: "Thứ chẵn (2-4-6)",
          days: ["Thứ 2", "Thứ 4", "Thứ 6"],
          hours_per_session: 1.5,
          default_start_time: "18:00",
          is_default: true,
        },
        {
          id: "preset-odd",
          name: "Thứ lẻ (3-5-7)",
          days: ["Thứ 3", "Thứ 5", "Thứ 7"],
          hours_per_session: 1.5,
          default_start_time: "18:00",
          is_default: false,
        },
        {
          id: "preset-weekend",
          name: "Cuối tuần (T7-CN)",
          days: ["Thứ 7", "Chủ Nhật"],
          hours_per_session: 2.0,
          default_start_time: "09:00",
          is_default: false,
        },
      ]),
    ],
  ];

  for (const [key, val] of defaults) {
    const check = await db.execute({
      sql: "SELECT value FROM settings WHERE key = ?",
      args: [key],
    });
    if (check.rows.length === 0) {
      await db.execute({
        sql: "INSERT INTO settings (key, value) VALUES (?, ?)",
        args: [key, val],
      });
    } else if (key === "base_tuition" && (check.rows[0].value === "0" || !check.rows[0].value)) {
      // Tự động khôi phục mức học phí chuẩn 1.000.000đ nếu đang bị set = 0
      await db.execute({
        sql: "UPDATE settings SET value = '1000000' WHERE key = 'base_tuition'",
      });
    }
  }

  // Khởi tạo dữ liệu mẫu đa cơ sở sau khi toàn bộ bảng nghiệp vụ đã được tạo (ensureDomainSchema)
  try {
    const allSchools = await db.execute("SELECT id FROM schools");
    for (const sc of allSchools.rows) {
      const sId = String(sc.id);

      // 1. Time slots
      const slotsCount = await db.execute({
        sql: "SELECT COUNT(*) as c FROM time_slots WHERE school_id = ?",
        args: [sId],
      });
      if (Number(slotsCount.rows[0]?.c || 0) === 0) {
        await db.execute({
          sql: `INSERT INTO time_slots (id, school_id, name, from_day, to_day, days, start_time, end_time, max_students, is_active)
                  VALUES 
                  (?, ?, 'Ca Tối (2-4-6)', 'Thứ 2', 'Thứ 6', 'Thứ 2 – Thứ 6', '18:00', '19:30', 10, 1),
                  (?, ?, 'Ca Tối (3-5-7)', 'Thứ 3', 'Thứ 7', 'Thứ 3 – Thứ 7', '18:00', '19:30', 10, 1),
                  (?, ?, 'Ca Sáng T7', 'Thứ 7', 'Thứ 7', 'Thứ 7', '09:00', '11:00', 10, 1),
                  (?, ?, 'Ca Sáng CN', 'Chủ Nhật', 'Chủ Nhật', 'Chủ Nhật', '08:00', '11:30', 10, 1)`,
          args: [
            `slot-${sId}-1`,
            sId,
            `slot-${sId}-2`,
            sId,
            `slot-${sId}-3`,
            sId,
            `slot-${sId}-4`,
            sId,
          ],
        });
      }

      // 2. Level Surcharges
      const levelCount = await db.execute({
        sql: "SELECT COUNT(*) as c FROM level_surcharges WHERE school_id = ?",
        args: [sId],
      });
      if (Number(levelCount.rows[0]?.c || 0) === 0) {
        await db.execute({
          sql: `INSERT INTO level_surcharges (id, school_id, level_name, surcharge_amount, surcharge_type, sort_order)
                  VALUES 
                  (?, ?, 'Grade 1', 0, 'fixed', 1),
                  (?, ?, 'Grade 2', 100000, 'fixed', 2)`,
          args: [`lvl-${sId}-1`, sId, `lvl-${sId}-2`, sId],
        });
      }

      // 3. Discount Presets
      const discCount = await db.execute({
        sql: "SELECT COUNT(*) as c FROM discount_presets WHERE school_id = ?",
        args: [sId],
      });
      if (Number(discCount.rows[0]?.c || 0) === 0) {
        await db.execute({
          sql: `INSERT INTO discount_presets (id, school_id, percentage, label)
                  VALUES 
                  (?, ?, 10, 'Anh em ruột cùng học'),
                  (?, ?, 20, 'Đăng ký sớm'),
                  (?, ?, 50, 'Học sinh vượt khó')`,
          args: [`disc-${sId}-1`, sId, `disc-${sId}-2`, sId, `disc-${sId}-3`, sId],
        });
      }

      // 4. Tuition Packages
      const pkgCount = await db.execute({
        sql: "SELECT COUNT(*) as c FROM tuition_packages WHERE school_id = ?",
        args: [sId],
      });
      if (Number(pkgCount.rows[0]?.c || 0) === 0) {
        await db.execute({
          sql: `INSERT INTO tuition_packages (id, school_id, name, amount, original_amount, cycle_unit, cycle_value, discount_type, discount_value, benefits, is_active)
                  VALUES 
                  (?, ?, 'Học phí 1 tháng', 1000000, 1000000, 'month', 1, 'none', 0, '', 1),
                  (?, ?, 'Gói Khóa 3 tháng (-5%)', 2850000, 3000000, 'month', 3, 'percent', 5, 'Tặng 1 buổi học bù', 1)`,
          args: [`pkg-${sId}-1`, sId, `pkg-${sId}-2`, sId],
        });
      }

      // 5. Subjects
      const subCount = await db.execute({
        sql: "SELECT COUNT(*) as c FROM subjects WHERE school_id = ?",
        args: [sId],
      });
      if (Number(subCount.rows[0]?.c || 0) === 0) {
        await db.execute({
          sql: `INSERT INTO subjects (id, school_id, name, description, color, is_active)
                  VALUES 
                  (?, ?, 'Piano', 'Bộ môn Piano cơ bản & nâng cao', 'indigo', 1),
                  (?, ?, 'Guitar', 'Bộ môn Guitar đệm hát & cổ điển', 'amber', 1)`,
          args: [`sub-${sId}-1`, sId, `sub-${sId}-2`, sId],
        });
      }

      // 6. Admin Roles (RBAC)
      const roleCount = await db.execute({
        sql: "SELECT COUNT(*) as c FROM admin_roles WHERE school_id = ?",
        args: [sId],
      });
      if (Number(roleCount.rows[0]?.c || 0) === 0) {
        await db.execute({
          sql: `INSERT INTO admin_roles (id, school_id, name, description, permissions_json)
                  VALUES 
                  (?, ?, 'Nhân Viên Văn Phòng / Lễ Tân', 'Tiếp đón phụ huynh, thêm/sửa học sinh, xem ma trận lịch, tư vấn ca trống, điểm danh và xếp ca học bù.', ?),
                  (?, ?, 'Kế Toán / Thu Ngân', 'Xem học phí, công nợ, đối soát thu tiền, xuất biên lai điện tử, gửi nhắc nợ Zalo và xem tổng kết doanh thu tháng.', ?),
                  (?, ?, 'Quản Lý Đào Tạo / Giáo Vụ', 'Quản lý danh sách học sinh, quản lý lớp học, phân công giáo viên đứng lớp, quản lý bảo lưu/nghỉ học và lịch học bù.', ?)`,
          args: [
            `role-office-${sId}`,
            sId,
            JSON.stringify([
              "students.view",
              "students.create",
              "students.edit",
              "schedule.matrix",
              "attendance.manage",
              "makeups.manage",
              "schedule.consult",
            ]),
            `role-accountant-${sId}`,
            sId,
            JSON.stringify([
              "students.view",
              "tuition.view",
              "tuition.audit",
              "tuition.receipt",
              "tuition.remind",
              "revenue.reports",
            ]),
            `role-academic-${sId}`,
            sId,
            JSON.stringify([
              "students.view",
              "students.create",
              "students.edit",
              "students.status",
              "schedule.matrix",
              "attendance.manage",
              "makeups.manage",
            ]),
          ],
        });
      }
    }
  } catch (err) {
    log.error("Auto Seed Multi-Tenant Data Error:", { error: err });
  }

  // Tự động gán gói học phí chuẩn (Theo tháng) cho những học sinh chưa có gói học phí
  try {
    const pkg1mCheck = await db.execute(
      "SELECT id FROM tuition_packages WHERE cycle_unit = 'month' AND cycle_value = 1 LIMIT 1"
    );
    if (pkg1mCheck.rows.length > 0) {
      const defaultPkgId = String(pkg1mCheck.rows[0].id);
      await db.execute({
        sql: "UPDATE students SET tuition_package_id = ? WHERE tuition_package_id IS NULL OR tuition_package_id = ''",
        args: [defaultPkgId],
      });
    }
  } catch (err) {
    log.debug("Tự gán gói học phí mặc định cho học sinh thất bại", { error: err });
  }
  // Tự động seed một số thành viên mặc định cho TpTeam nếu chưa có
  try {
    const teamCheck = await db.execute("SELECT COUNT(*) as c FROM system_team_members");
    if (Number(teamCheck.rows[0].c) === 0) {
      await db.execute({
        sql: `INSERT INTO system_team_members (id, name, role, avatar_color) VALUES 
                ('mem-1', 'Thầy Phát', 'developer', 'purple'),
                ('mem-2', 'Admin Kỹ Thuật', 'manager', 'emerald')`,
      });
    }
  } catch (err) {
    log.debug("Seed thành viên TpTeam mặc định thất bại", { error: err });
  }
}
