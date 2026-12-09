import { getDb, initDb } from "@/lib/db";
import { formatVND } from "@/lib/tuition";
import { matchCatalogItem } from "@/lib/aiCatalogMatch";
import { normalizeVietnameseDays } from "@/lib/aiStudentSchedule";
import { formatConfirmationPrompt } from "@/lib/aiConfirmGuard";
import { updateSchoolGeneralSettings } from "@/lib/aiSchoolSettingsTool";
import { STRICT_SCHOOL_SCOPE } from "@/lib/aiToolsQuery";
import type { AiToolExecutionResult } from "@/lib/aiCenterManageTool";
import type { DbRow } from "@/lib/types";

export async function manageCatalogAction(
  schoolId: string,
  args: DbRow,
  confirmed?: boolean
): Promise<AiToolExecutionResult> {
  await initDb();
  const db = getDb();
  const entity = String(args.entity || "")
    .trim()
    .toLowerCase();
  const action = String(
    args.action ||
      (entity === "school_settings" || entity === "parent_feedback" ? "update" : "create")
  )
    .trim()
    .toLowerCase();

  if (entity === "subject") {
    const cleanName = String(args.name || "").trim();
    const targetKey = String(args.target_name_or_id || cleanName).trim();
    if (action === "create") {
      if (!cleanName) return { success: false, message: "Thiếu tên môn học cần tạo!" };
      const res = await db.execute({
        sql: `SELECT id, name FROM subjects WHERE ${STRICT_SCHOOL_SCOPE}`,
        args: [schoolId, schoolId],
      });
      const dup = matchCatalogItem(
        res.rows.map((r) => ({ id: String(r.id), label: String(r.name || "") })),
        cleanName
      );
      if (dup)
        return {
          success: true,
          message: `Môn học **${dup.label}** đã tồn tại sẵn trong trung tâm.`,
        };
      const id = `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      await db.execute({
        sql: `INSERT INTO subjects (id, school_id, name, description, color, is_active) VALUES (?, ?, ?, ?, ?, 1)`,
        args: [
          id,
          schoolId,
          cleanName,
          String(args.description || "").trim(),
          String(args.color || "indigo").trim() || "indigo",
        ],
      });
      return {
        success: true,
        message: `✅ Đã thêm môn học **${cleanName}**.`,
        data: { subject_id: id, name: cleanName },
      };
    }

    const allRes = await db.execute({
      sql: `SELECT id, name FROM subjects WHERE ${STRICT_SCHOOL_SCOPE}`,
      args: [schoolId, schoolId],
    });
    const matched =
      allRes.rows.find((r) => String(r.id) === targetKey) ||
      (() => {
        const m = matchCatalogItem(
          allRes.rows.map((r) => ({ id: String(r.id), label: String(r.name || "") })),
          targetKey
        );
        return m ? allRes.rows.find((r) => String(r.id) === m.id) : undefined;
      })();
    if (!matched) return { success: false, message: `Không tìm thấy môn học "${targetKey}".` };
    const subId = String(matched.id);

    if (action === "delete") {
      const [stC, clsC] = await Promise.all([
        db.execute({
          sql: "SELECT COUNT(*) AS c FROM students WHERE subject_id = ?",
          args: [subId],
        }),
        db.execute({
          sql: "SELECT COUNT(*) AS c FROM classes WHERE subject_id = ?",
          args: [subId],
        }),
      ]);
      if (!confirmed) {
        return {
          success: true,
          requires_confirmation: true,
          confirm_args: { entity: "subject", action: "delete", target_name_or_id: subId },
          message: formatConfirmationPrompt({
            actionTitle: "Xóa môn học",
            targetLabel: String(matched.name),
            details: [
              `Sẽ gỡ khỏi ${Number(stC.rows[0]?.c || 0)} học sinh và ${Number(clsC.rows[0]?.c || 0)} lớp học rồi xóa môn này.`,
            ],
            warning: "Hành động này không thể hoàn tác.",
          }),
        };
      }
      await db.execute({
        sql: "UPDATE students SET subject_id = NULL WHERE subject_id = ?",
        args: [subId],
      });
      await db.execute({
        sql: "UPDATE classes SET subject_id = NULL WHERE subject_id = ?",
        args: [subId],
      });
      await db.execute({ sql: "DELETE FROM subjects WHERE id = ?", args: [subId] });
      return {
        success: true,
        message: `✅ Đã xóa môn học **${matched.name}**.`,
        data: { deleted_subject_id: subId },
      };
    }

    const nextName = String(args.new_name || cleanName || matched.name).trim();
    const hasActive = typeof args.is_active === "boolean";
    await db.execute({
      sql: `UPDATE subjects
            SET name = ?, description = COALESCE(?, description), is_active = COALESCE(?, is_active)
            WHERE id = ?`,
      args: [
        nextName,
        args.description !== undefined ? String(args.description).trim() : null,
        hasActive ? (args.is_active ? 1 : 0) : null,
        subId,
      ],
    });
    return {
      success: true,
      message: `✅ Đã cập nhật môn học thành **${nextName}**${hasActive ? (args.is_active ? " (Đang mở)" : " (Đã ẩn)") : ""}.`,
      data: { subject_id: subId },
    };
  }

  if (entity === "package") {
    const cleanName = String(args.name || "").trim();
    const targetKey = String(args.target_name_or_id || cleanName).trim();
    if (action === "create") {
      if (!cleanName) return { success: false, message: "Thiếu tên gói học phí!" };
      const amt = Math.max(0, Math.round(Number(args.amount) || 0));
      const unit = args.cycle_unit === "week" ? "week" : "month";
      const val = Math.max(1, Math.round(Number(args.cycle_value) || 1));
      const id = `pkg-${Date.now()}`;
      await db.execute({
        sql: `INSERT INTO tuition_packages (id, school_id, name, amount, original_amount, cycle_unit, cycle_value, benefits, is_active)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        args: [id, schoolId, cleanName, amt, amt, unit, val, String(args.benefits || "").trim()],
      });
      return {
        success: true,
        message: `✅ Đã thêm gói học phí **${cleanName}** (${val} ${unit === "week" ? "tuần" : "tháng"}): **${formatVND(amt)}**.`,
        data: { package_id: id, name: cleanName, amount: amt },
      };
    }

    const allRes = await db.execute({
      sql: `SELECT id, name FROM tuition_packages WHERE ${STRICT_SCHOOL_SCOPE}`,
      args: [schoolId, schoolId],
    });
    const matched =
      allRes.rows.find((r) => String(r.id) === targetKey) ||
      (() => {
        const m = matchCatalogItem(
          allRes.rows.map((r) => ({ id: String(r.id), label: String(r.name || "") })),
          targetKey
        );
        return m ? allRes.rows.find((r) => String(r.id) === m.id) : undefined;
      })();
    if (!matched) return { success: false, message: `Không tìm thấy gói học phí "${targetKey}".` };
    const pkgId = String(matched.id);

    if (action === "delete") {
      const stC = await db.execute({
        sql: "SELECT COUNT(*) AS c FROM students WHERE tuition_package_id = ?",
        args: [pkgId],
      });
      if (!confirmed) {
        return {
          success: true,
          requires_confirmation: true,
          confirm_args: { entity: "package", action: "delete", target_name_or_id: pkgId },
          message: formatConfirmationPrompt({
            actionTitle: "Xóa gói học phí",
            targetLabel: String(matched.name),
            details: [
              `Hiện có ${Number(stC.rows[0]?.c || 0)} học sinh đang áp dụng gói này (sẽ chuyển về học phí chuẩn cơ sở).`,
            ],
            warning: "Hành động này không thể hoàn tác.",
          }),
        };
      }
      await db.execute({
        sql: "UPDATE students SET tuition_package_id = NULL WHERE tuition_package_id = ?",
        args: [pkgId],
      });
      await db.execute({ sql: "DELETE FROM tuition_packages WHERE id = ?", args: [pkgId] });
      return {
        success: true,
        message: `✅ Đã xóa gói học phí **${matched.name}**.`,
        data: { deleted_package_id: pkgId },
      };
    }

    const hasPkgActive = typeof args.is_active === "boolean";
    const parsedPkgAmount = args.amount !== undefined ? Number(args.amount) : null;
    if (parsedPkgAmount !== null && !Number.isFinite(parsedPkgAmount)) {
      return { success: false, message: "Số tiền gói học phí không hợp lệ!" };
    }
    const parsedCycleValue = args.cycle_value !== undefined ? Number(args.cycle_value) : null;
    if (parsedCycleValue !== null && !Number.isFinite(parsedCycleValue)) {
      return { success: false, message: "Giá trị chu kỳ gói học phí không hợp lệ!" };
    }
    await db.execute({
      sql: `UPDATE tuition_packages
            SET name = COALESCE(?, name), amount = COALESCE(?, amount),
                cycle_unit = COALESCE(?, cycle_unit), cycle_value = COALESCE(?, cycle_value),
                benefits = COALESCE(?, benefits), is_active = COALESCE(?, is_active)
            WHERE id = ?`,
      args: [
        args.new_name ? String(args.new_name).trim() : null,
        parsedPkgAmount !== null ? Math.max(0, Math.round(parsedPkgAmount)) : null,
        args.cycle_unit === "week" || args.cycle_unit === "month" ? args.cycle_unit : null,
        parsedCycleValue !== null ? Math.max(1, Math.round(parsedCycleValue)) : null,
        args.benefits !== undefined ? String(args.benefits).trim() : null,
        hasPkgActive ? (args.is_active ? 1 : 0) : null,
        pkgId,
      ],
    });
    return {
      success: true,
      message: `✅ Đã cập nhật gói học phí **${args.new_name || matched.name}**.`,
      data: { package_id: pkgId },
    };
  }

  if (entity === "level") {
    const cleanName = String(args.name || "").trim();
    const targetKey = String(args.target_name_or_id || cleanName).trim();
    const res = await db.execute({
      sql: `SELECT id, level_name, surcharge_type, sort_order FROM level_surcharges WHERE ${STRICT_SCHOOL_SCOPE} ORDER BY sort_order ASC`,
      args: [schoolId, schoolId],
    });

    if (action === "create") {
      if (!cleanName) return { success: false, message: "Thiếu tên trình độ mới!" };
      const stype = args.surcharge_type === "percent" ? "percent" : "fixed";
      const rawSurcharge = Number(args.surcharge_amount ?? 0);
      if (!Number.isFinite(rawSurcharge)) {
        return { success: false, message: "Mức phụ thu trình độ không hợp lệ!" };
      }
      const amt =
        stype === "percent"
          ? Math.max(0, Math.round(rawSurcharge * 100) / 100)
          : Math.max(0, Math.round(rawSurcharge));
      const nextSort = res.rows.reduce((m, r) => Math.max(m, Number(r.sort_order || 0)), 0) + 1;
      const id = `lvl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      await db.execute({
        sql: `INSERT INTO level_surcharges (id, school_id, level_name, surcharge_amount, surcharge_type, sort_order) VALUES (?, ?, ?, ?, ?, ?)`,
        args: [id, schoolId, cleanName, amt, stype, nextSort],
      });
      return {
        success: true,
        message: `✅ Đã thêm trình độ **${cleanName}** (phụ thu: ${stype === "percent" ? `${amt}%` : formatVND(amt)}).`,
        data: { level_id: id, level_name: cleanName },
      };
    }

    const matched =
      res.rows.find((r) => String(r.id) === targetKey) ||
      (() => {
        const m = matchCatalogItem(
          res.rows.map((r) => ({ id: String(r.id), label: String(r.level_name || "") })),
          targetKey
        );
        return m ? res.rows.find((r) => String(r.id) === m.id) : undefined;
      })();
    if (!matched) return { success: false, message: `Không tìm thấy trình độ "${targetKey}".` };
    const lvlId = String(matched.id);

    if (action === "delete") {
      const stC = await db.execute({
        sql: "SELECT COUNT(*) AS c FROM students WHERE level_id = ?",
        args: [lvlId],
      });
      const usedCount = Number(stC.rows[0]?.c || 0);
      const fallback = res.rows.find((r) => String(r.id) !== lvlId);
      if (usedCount > 0 && !fallback) {
        return {
          success: false,
          message: `Không thể xóa trình độ duy nhất khi còn ${usedCount} học sinh đang dùng!`,
        };
      }
      if (!confirmed) {
        return {
          success: true,
          requires_confirmation: true,
          confirm_args: { entity: "level", action: "delete", target_name_or_id: lvlId },
          message: formatConfirmationPrompt({
            actionTitle: "Xóa trình độ",
            targetLabel: String(matched.level_name),
            details: [
              usedCount > 0
                ? `Có ${usedCount} học sinh đang thuộc trình độ này (sẽ chuyển sang "${fallback?.level_name}").`
                : "Chưa có học sinh nào phụ thuộc.",
            ],
            warning: "Hành động này không thể hoàn tác.",
          }),
        };
      }
      if (usedCount > 0 && fallback) {
        await db.execute({
          sql: "UPDATE students SET level_id = ? WHERE level_id = ?",
          args: [fallback.id, lvlId],
        });
      }
      await db.execute({ sql: "DELETE FROM level_surcharges WHERE id = ?", args: [lvlId] });
      return {
        success: true,
        message: `✅ Đã xóa trình độ **${matched.level_name}**.`,
        data: { deleted_level_id: lvlId },
      };
    }

    const effectiveSurchargeType =
      args.surcharge_type === "percent" || args.surcharge_type === "fixed"
        ? args.surcharge_type
        : String(matched.surcharge_type || "fixed") === "percent"
          ? "percent"
          : "fixed";
    const parsedSurcharge =
      args.surcharge_amount !== undefined ? Number(args.surcharge_amount) : null;
    if (parsedSurcharge !== null && !Number.isFinite(parsedSurcharge)) {
      return { success: false, message: "Mức phụ thu trình độ không hợp lệ!" };
    }
    const nextSurchargeAmount =
      parsedSurcharge !== null
        ? effectiveSurchargeType === "percent"
          ? Math.max(0, Math.round(parsedSurcharge * 100) / 100)
          : Math.max(0, Math.round(parsedSurcharge))
        : null;
    await db.execute({
      sql: `UPDATE level_surcharges SET level_name = COALESCE(?, level_name), surcharge_amount = COALESCE(?, surcharge_amount), surcharge_type = COALESCE(?, surcharge_type) WHERE id = ?`,
      args: [
        args.new_name ? String(args.new_name).trim() : null,
        nextSurchargeAmount,
        args.surcharge_type === "percent" || args.surcharge_type === "fixed"
          ? args.surcharge_type
          : null,
        lvlId,
      ],
    });
    return {
      success: true,
      message: `✅ Đã cập nhật trình độ **${args.new_name || matched.level_name}**.`,
      data: { level_id: lvlId },
    };
  }

  if (entity === "discount") {
    if (action === "create") {
      const pct = Math.min(
        100,
        Math.max(0, Math.round((Number(args.percentage) || 0) * 100) / 100)
      );
      const label = String(args.label || args.name || `${pct}%`).trim();
      const id = `disc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      await db.execute({
        sql: "INSERT INTO discount_presets (id, school_id, percentage, label) VALUES (?, ?, ?, ?)",
        args: [id, schoolId, pct, label],
      });
      return {
        success: true,
        message: `✅ Đã thêm mức chiết khấu **${label}** (-${pct}%).`,
        data: { discount_id: id },
      };
    }
    const targetKey = String(args.target_name_or_id || args.label || args.name || "").trim();
    const res = await db.execute({
      sql: `SELECT id, label, percentage FROM discount_presets WHERE ${STRICT_SCHOOL_SCOPE}`,
      args: [schoolId, schoolId],
    });
    const pureNumericTarget = /^\d+(?:[.,]\d+)?\s*%?$/.test(targetKey);
    const normalizedTargetNum = pureNumericTarget
      ? targetKey.replace(",", ".").replace(/[^0-9.]/g, "")
      : "";
    const matched =
      res.rows.find((r) => String(r.id) === targetKey) ||
      (() => {
        const m = matchCatalogItem(
          res.rows.map((r) => ({ id: String(r.id), label: String(r.label || "") })),
          targetKey
        );
        return m ? res.rows.find((r) => String(r.id) === m.id) : undefined;
      })() ||
      (normalizedTargetNum !== ""
        ? res.rows.find((r) => Number(r.percentage) === Number(normalizedTargetNum))
        : undefined);
    if (!matched)
      return { success: false, message: `Không tìm thấy mức chiết khấu "${targetKey}".` };
    if (action === "delete") {
      if (!confirmed) {
        return {
          success: true,
          requires_confirmation: true,
          confirm_args: {
            entity: "discount",
            action: "delete",
            target_name_or_id: String(matched.id),
          },
          message: formatConfirmationPrompt({
            actionTitle: "Xóa mức chiết khấu mẫu",
            targetLabel: `${matched.label} (-${matched.percentage}%)`,
            details: ["Xóa mức chiết khấu khỏi danh mục gợi ý."],
          }),
        };
      }
      await db.execute({ sql: "DELETE FROM discount_presets WHERE id = ?", args: [matched.id] });
      return { success: true, message: `✅ Đã xóa mức chiết khấu **${matched.label}**.` };
    }
    if (action === "update") {
      const nextLabel = String(args.new_name || args.label || args.name || matched.label).trim();
      const nextPct =
        args.percentage !== undefined
          ? Math.min(100, Math.max(0, Math.round((Number(args.percentage) || 0) * 100) / 100))
          : Number(matched.percentage || 0);
      await db.execute({
        sql: "UPDATE discount_presets SET label = ?, percentage = ? WHERE id = ?",
        args: [nextLabel, nextPct, matched.id],
      });
      return {
        success: true,
        message: `✅ Đã cập nhật mức chiết khấu thành **${nextLabel}** (-${nextPct}%).`,
      };
    }
    return { success: false, message: "Chỉ hỗ trợ thêm, sửa hoặc xóa mức chiết khấu mẫu." };
  }

  if (entity === "operating_hour") {
    const normalizeClock = (val: unknown, fallback: string) => {
      const m = /(\d{1,2})\s*(?::|h|giờ)?\s*(\d{1,2})?/i.exec(String(val || "").trim());
      if (!m) return fallback;
      const h = Math.min(23, Math.max(0, parseInt(m[1], 10)));
      const min = Math.min(59, Math.max(0, m[2] ? parseInt(m[2], 10) : 0));
      return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
    };

    if (action === "create") {
      const fromDay = String(args.from_day || "Thứ 2").trim();
      const toDay = String(args.to_day || "Chủ Nhật").trim();
      const startTime = normalizeClock(args.start_time, "08:00");
      const endTime = normalizeClock(args.end_time, "21:00");
      const daysList = args.days ? normalizeVietnameseDays(args.days) : [];
      const daysStr = daysList.length > 0 ? daysList.join(", ") : `${fromDay} - ${toDay}`;
      const cleanName =
        String(args.name || "").trim() || `Khung giờ ${fromDay}–${toDay} (${startTime}-${endTime})`;
      const id = `slot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      await db.execute({
        sql: `INSERT INTO time_slots (id, school_id, name, from_day, to_day, days, start_time, end_time, max_students, is_active)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, 10, 1)`,
        args: [id, schoolId, cleanName, fromDay, toDay, daysStr, startTime, endTime],
      });
      return {
        success: true,
        message: `✅ Đã thêm khung giờ mở cửa **${cleanName}**: ${daysStr} (${startTime} – ${endTime}).`,
        data: { slot_id: id, name: cleanName },
      };
    }

    const targetKey = String(args.target_name_or_id || args.name || "").trim();
    const slotsRes = await db.execute({
      sql: `SELECT id, name, from_day, to_day, days, start_time, end_time, is_active FROM time_slots WHERE ${STRICT_SCHOOL_SCOPE} ORDER BY start_time ASC`,
      args: [schoolId, schoolId],
    });
    const matched =
      slotsRes.rows.find((r) => String(r.id) === targetKey) ||
      (() => {
        const m = matchCatalogItem(
          slotsRes.rows.map((r) => ({ id: String(r.id), label: String(r.name || "") })),
          targetKey
        );
        return m ? slotsRes.rows.find((r) => String(r.id) === m.id) : undefined;
      })();
    if (!matched) {
      return { success: false, message: `Không tìm thấy khung giờ mở cửa "${targetKey}".` };
    }
    const slotId = String(matched.id);

    if (action === "delete") {
      if (!confirmed) {
        return {
          success: true,
          requires_confirmation: true,
          confirm_args: { entity: "operating_hour", action: "delete", target_name_or_id: slotId },
          message: formatConfirmationPrompt({
            actionTitle: "Xóa khung giờ mở cửa cơ sở",
            targetLabel: `${matched.name} (${matched.start_time} - ${matched.end_time})`,
            details: ["Xóa khung giờ mở cửa này khỏi lịch phân bổ phòng của cơ sở."],
          }),
        };
      }
      await db.execute({ sql: "DELETE FROM time_slots WHERE id = ?", args: [slotId] });
      return {
        success: true,
        message: `✅ Đã xóa khung giờ mở cửa **${matched.name}**.`,
        data: { deleted_slot_id: slotId },
      };
    }

    const nextDays = args.days ? normalizeVietnameseDays(args.days).join(", ") : null;
    await db.execute({
      sql: `UPDATE time_slots
            SET name = COALESCE(?, name),
                from_day = COALESCE(?, from_day),
                to_day = COALESCE(?, to_day),
                days = COALESCE(?, days),
                start_time = COALESCE(?, start_time),
                end_time = COALESCE(?, end_time),
                is_active = COALESCE(?, is_active)
            WHERE id = ?`,
      args: [
        args.new_name ? String(args.new_name).trim() : null,
        args.from_day ? String(args.from_day).trim() : null,
        args.to_day ? String(args.to_day).trim() : null,
        nextDays || null,
        args.start_time ? normalizeClock(args.start_time, String(matched.start_time)) : null,
        args.end_time ? normalizeClock(args.end_time, String(matched.end_time)) : null,
        typeof args.is_active === "boolean" ? (args.is_active ? 1 : 0) : null,
        slotId,
      ],
    });
    return {
      success: true,
      message: `✅ Đã cập nhật khung giờ mở cửa **${args.new_name || matched.name}**.`,
      data: { slot_id: slotId },
    };
  }

  if (entity === "parent_feedback") {
    const key = String(args.target_name_or_id || "").trim();
    const fbRes = await db.execute({
      sql: `SELECT id, student_name, parent_name FROM parent_feedbacks WHERE ${STRICT_SCHOOL_SCOPE} ORDER BY created_at DESC LIMIT 20`,
      args: [schoolId, schoolId],
    });
    const matched = key
      ? fbRes.rows.find((r) => String(r.id) === key) ||
        (() => {
          const m = matchCatalogItem(
            fbRes.rows.map((r) => ({
              id: String(r.id),
              label: `${r.student_name || ""} ${r.parent_name || ""}`,
            })),
            key
          );
          return m ? fbRes.rows.find((r) => String(r.id) === m.id) : undefined;
        })()
      : fbRes.rows[0];
    if (!matched)
      return { success: false, message: "Không tìm thấy góp ý phụ huynh cần phản hồi." };
    const nextStatus = args.status === "reviewed" ? "reviewed" : "resolved";
    const respNote = String(args.response_note || "Đã tiếp nhận và xử lý qua Trợ lý Admin").trim();
    await db.execute({
      sql: "UPDATE parent_feedbacks SET status = ?, response_note = ? WHERE id = ?",
      args: [nextStatus, respNote, matched.id],
    });
    return {
      success: true,
      message: `✅ Đã cập nhật phản hồi góp ý của PH bé **${matched.student_name || matched.parent_name}** (${nextStatus}).`,
    };
  }

  if (entity === "school_settings") {
    return updateSchoolGeneralSettings(schoolId, args, confirmed);
  }

  return { success: false, message: `Không hỗ trợ danh mục "${entity}".` };
}
