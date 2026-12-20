import type { Client } from "@libsql/client";
import type { DbRow } from "@/lib/types";

/**
 * Thay thế nguyên tử các danh mục (time_slots, level_surcharges, discount_presets)
 * của một cơ sở trong 1 transaction, tự động sinh ID riêng khi đụng khóa chính cơ sở khác.
 */
export async function replaceSchoolCatalogsTx(
  db: Client,
  schoolId: string,
  catalogs: {
    time_slots?: DbRow[];
    level_surcharges?: DbRow[];
    discount_presets?: DbRow[];
  }
): Promise<void> {
  const { time_slots, level_surcharges, discount_presets } = catalogs;
  if (
    !schoolId ||
    (!Array.isArray(time_slots) &&
      !Array.isArray(level_surcharges) &&
      !Array.isArray(discount_presets))
  ) {
    return;
  }

  const tx = await db.transaction("write");
  try {
    const resolveSafeId = async (table: string, rawId: unknown, prefix: string) => {
      const candidate = typeof rawId === "string" ? rawId.trim() : "";
      if (candidate) {
        const ownerRes = await tx.execute({
          sql: `SELECT school_id FROM ${table} WHERE id = ? LIMIT 1`,
          args: [candidate],
        });
        if (ownerRes.rows.length === 0) {
          return candidate;
        }
      }
      return `${prefix}-${schoolId}-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    };

    if (Array.isArray(time_slots)) {
      await tx.execute({ sql: "DELETE FROM time_slots WHERE school_id = ?", args: [schoolId] });
      const insertedSlotIds: string[] = [];
      for (const slot of time_slots) {
        const id = await resolveSafeId("time_slots", slot.id, "slot");
        insertedSlotIds.push(id);
        const fromDay = String(slot.from_day || "Thứ 2");
        const toDay = String(slot.to_day || "Thứ 7");
        const computedDays = fromDay === toDay ? fromDay : `${fromDay} – ${toDay}`;
        await tx.execute({
          sql: `INSERT INTO time_slots (id, school_id, name, from_day, to_day, days, start_time, end_time, max_students, is_active)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [
            id,
            schoolId,
            String(slot.name || ""),
            fromDay,
            toDay,
            String(slot.days || computedDays),
            String(slot.start_time || "17:00"),
            String(slot.end_time || "20:00"),
            Number(slot.max_students) || 10,
            slot.is_active ? 1 : 0,
          ],
        });
      }
      if (insertedSlotIds.length > 0) {
        const placeholders = insertedSlotIds.map(() => "?").join(", ");
        await tx.execute({
          sql: `UPDATE students SET time_slot_id = '' WHERE school_id = ? AND time_slot_id != '' AND time_slot_id NOT IN (${placeholders})`,
          args: [schoolId, ...insertedSlotIds],
        });
      } else {
        await tx.execute({
          sql: "UPDATE students SET time_slot_id = '' WHERE school_id = ? AND time_slot_id != ''",
          args: [schoolId],
        });
      }
    }

    if (Array.isArray(level_surcharges)) {
      await tx.execute({
        sql: "DELETE FROM level_surcharges WHERE school_id = ?",
        args: [schoolId],
      });
      let sort = 1;
      for (const lvl of level_surcharges) {
        const id = await resolveSafeId("level_surcharges", lvl.id, "lvl");
        const stype = lvl.surcharge_type === "percent" ? "percent" : "fixed";
        await tx.execute({
          sql: `INSERT INTO level_surcharges (id, school_id, level_name, surcharge_amount, surcharge_type, sort_order)
                VALUES (?, ?, ?, ?, ?, ?)`,
          args: [
            id,
            schoolId,
            String(lvl.level_name || "Level mới"),
            Number(lvl.surcharge_amount) || 0,
            stype,
            sort++,
          ],
        });
      }
    }

    if (Array.isArray(discount_presets)) {
      await tx.execute({
        sql: "DELETE FROM discount_presets WHERE school_id = ?",
        args: [schoolId],
      });
      for (const disc of discount_presets) {
        const id = await resolveSafeId("discount_presets", disc.id, "disc");
        const percent = Number(disc.percentage) || 0;
        await tx.execute({
          sql: `INSERT INTO discount_presets (id, school_id, percentage, label) VALUES (?, ?, ?, ?)`,
          args: [id, schoolId, percent, String(disc.label || `${percent}%`)],
        });
      }
    }

    await tx.commit();
  } catch (txErr) {
    await tx.rollback();
    throw txErr;
  }
}

/**
 * Khởi tạo danh mục mẫu (level_surcharges, time_slots, discount_presets) cho chi nhánh mới,
 * ưu tiên sao chép từ cơ sở gốc để chi nhánh mới có thể thêm học sinh ngay lập tức.
 */
export async function seedNewBranchCatalogs(
  db: Client,
  newSchoolId: string,
  rootSchoolId: string
): Promise<void> {
  const [levelsRes, slotsRes, discRes] = await Promise.all([
    db.execute({
      sql: "SELECT level_name, surcharge_amount, surcharge_type, sort_order FROM level_surcharges WHERE school_id = ? ORDER BY sort_order ASC",
      args: [rootSchoolId],
    }),
    db.execute({
      sql: "SELECT name, from_day, to_day, days, start_time, end_time, max_students, is_active FROM time_slots WHERE school_id = ? ORDER BY id ASC",
      args: [rootSchoolId],
    }),
    db.execute({
      sql: "SELECT percentage, label FROM discount_presets WHERE school_id = ? ORDER BY percentage ASC",
      args: [rootSchoolId],
    }),
  ]);

  const levels =
    levelsRes.rows.length > 0
      ? levelsRes.rows.map((r, i) => ({
          id: `lvl-${newSchoolId}-${i + 1}`,
          level_name: String(r.level_name || `Level ${i + 1}`),
          surcharge_amount: Number(r.surcharge_amount || 0),
          surcharge_type: String(r.surcharge_type || "fixed"),
        }))
      : [
          {
            id: `lvl-${newSchoolId}-1`,
            level_name: "Cơ bản",
            surcharge_amount: 0,
            surcharge_type: "fixed",
          },
          {
            id: `lvl-${newSchoolId}-2`,
            level_name: "Nâng cao",
            surcharge_amount: 200000,
            surcharge_type: "fixed",
          },
        ];

  const slots =
    slotsRes.rows.length > 0
      ? slotsRes.rows.map((r, i) => ({
          id: `slot-${newSchoolId}-${i + 1}`,
          name: String(r.name || `Ca ${i + 1}`),
          from_day: String(r.from_day || "Thứ 2"),
          to_day: String(r.to_day || "Chủ Nhật"),
          days: String(r.days || "Thứ 2 – Chủ Nhật"),
          start_time: String(r.start_time || "17:00"),
          end_time: String(r.end_time || "20:00"),
          max_students: Number(r.max_students || 10),
          is_active: Number(r.is_active ?? 1),
        }))
      : [
          {
            id: `slot-${newSchoolId}-1`,
            name: "Ca Tối (17:00 - 20:00)",
            from_day: "Thứ 2",
            to_day: "Chủ Nhật",
            days: "Thứ 2 – Chủ Nhật",
            start_time: "17:00",
            end_time: "20:00",
            max_students: 10,
            is_active: 1,
          },
        ];

  const discounts =
    discRes.rows.length > 0
      ? discRes.rows.map((r, i) => ({
          id: `disc-${newSchoolId}-${i + 1}`,
          percentage: Number(r.percentage || 0),
          label: String(r.label || `${r.percentage}%`),
        }))
      : [
          { id: `disc-${newSchoolId}-1`, percentage: 5, label: "Giảm 5%" },
          { id: `disc-${newSchoolId}-2`, percentage: 10, label: "Giảm 10%" },
        ];

  await replaceSchoolCatalogsTx(db, newSchoolId, {
    time_slots: slots,
    level_surcharges: levels,
    discount_presets: discounts,
  });
}
