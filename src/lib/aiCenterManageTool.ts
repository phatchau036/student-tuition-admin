import { getDb, initDb } from "@/lib/db";
import { hashPassword } from "@/lib/passwordHash";
import { matchCatalogItem } from "@/lib/aiCatalogMatch";
import { findOrCreateSubject, findScopedCatalog } from "@/lib/aiCatalogDb";
import { resolvePhoneAndZaloChatIdArgs, validatePhoneInput } from "@/lib/aiZaloChatId";
import { formatConfirmationPrompt } from "@/lib/aiConfirmGuard";
import { STRICT_SCHOOL_SCOPE } from "@/lib/aiToolsQuery";
import type { DbRow } from "@/lib/types";

export interface AiToolExecutionResult {
  success: boolean;
  message: string;
  data?: DbRow;
  requires_confirmation?: boolean;
  confirm_args?: DbRow;
}

interface ScopedTeacherRow {
  id: string;
  name: string;
  phone: string;
  email: string;
  specialty: string;
  color: string;
  max_students: number;
  zalo_chat_id: string;
  is_active: number;
}

async function findTeacherInSchool(
  schoolId: string,
  rawQuery: unknown
): Promise<ScopedTeacherRow | null> {
  const key = String(rawQuery || "").trim();
  if (!key) return null;
  const db = getDb();
  const res = await db.execute({
    sql: `SELECT id, name, phone, email, specialty, color, max_students, zalo_chat_id, is_active
          FROM teachers WHERE ${STRICT_SCHOOL_SCOPE} ORDER BY created_at ASC`,
    args: [schoolId, schoolId],
  });
  const rows: ScopedTeacherRow[] = res.rows.map((r) => ({
    id: String(r.id),
    name: String(r.name || ""),
    phone: String(r.phone || ""),
    email: String(r.email || ""),
    specialty: String(r.specialty || ""),
    color: String(r.color || "indigo"),
    max_students: Number(r.max_students || 10),
    zalo_chat_id: String(r.zalo_chat_id || ""),
    is_active: Number(r.is_active ?? 1),
  }));

  const byId = rows.find((r) => r.id === key);
  if (byId) return byId;

  const digits = key.replace(/\D/g, "");
  if (digits.length >= 6) {
    const byPhone = rows.find((r) => r.phone.replace(/\D/g, "").includes(digits));
    if (byPhone) return byPhone;
  }

  return (
    matchCatalogItem(
      rows.map((r) => ({ id: r.id, label: r.name, raw: r })),
      key
    )?.raw || null
  );
}

export async function manageTeacherAction(
  schoolId: string,
  args: DbRow,
  confirmed?: boolean
): Promise<AiToolExecutionResult> {
  await initDb();
  const db = getDb();
  const action = String(args.action || "create")
    .trim()
    .toLowerCase();

  if (action === "create") {
    const cleanName = String(args.name || "").trim();
    if (!cleanName) {
      return { success: false, message: "Vui lòng cung cấp họ tên giáo viên mới!" };
    }
    const phoneCheck = validatePhoneInput(args.phone);
    if (phoneCheck.mode === "empty") {
      return {
        success: false,
        message: `Thiếu số điện thoại cho giáo viên "${cleanName}" (SĐT là tài khoản đăng nhập Cổng Giáo Viên /giao-vien).`,
      };
    }
    if (phoneCheck.mode === "zalo_chat_id") {
      return {
        success: false,
        message: `Giá trị "${phoneCheck.chatId}" là mã Zalo Chat ID, không phải SĐT. Giáo viên cần SĐT thật (8–13 chữ số) để đăng nhập Cổng Giáo Viên (/giao-vien), còn mã Chat ID truyền vào trường zalo_chat_id.`,
      };
    }
    if (phoneCheck.mode === "invalid") {
      return { success: false, message: phoneCheck.reason };
    }
    const cleanPhone = phoneCheck.phone;
    const cleanDigits = phoneCheck.digits;

    const existingRes = await db.execute({
      sql: `SELECT id, name, phone FROM teachers WHERE ${STRICT_SCHOOL_SCOPE}`,
      args: [schoolId, schoolId],
    });
    const duplicate = existingRes.rows.find(
      (r) => cleanDigits.length >= 6 && String(r.phone || "").replace(/\D/g, "") === cleanDigits
    );
    if (duplicate) {
      return {
        success: false,
        message: `Số điện thoại ${cleanPhone} đã trùng với giáo viên "${duplicate.name}".`,
      };
    }

    const contactZalo = resolvePhoneAndZaloChatIdArgs(undefined, args.zalo_chat_id);
    if (!contactZalo.ok) {
      return { success: false, message: contactZalo.error };
    }
    const zaloChatId = contactZalo.zaloChatId.mode === "set" ? contactZalo.zaloChatId.value : null;
    const rawPwd = String(args.password || args.new_password || "123456").trim() || "123456";
    const id = `tc-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;

    await db.execute({
      sql: `INSERT INTO teachers (id, school_id, name, phone, password, email, specialty, color, max_students, zalo_chat_id, is_active)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      args: [
        id,
        schoolId,
        cleanName,
        cleanPhone,
        hashPassword(rawPwd),
        String(args.email || "").trim(),
        String(args.specialty || "").trim(),
        String(args.color || "indigo").trim() || "indigo",
        Math.max(1, Number(args.max_students) || 10),
        zaloChatId,
      ],
    });

    return {
      success: true,
      message: `✅ Đã thêm giáo viên **${cleanName}** (SĐT đăng nhập \`/giao-vien\`: \`${cleanPhone}\`${args.specialty ? ` | Chuyên môn: ${String(args.specialty).trim()}` : ""}${zaloChatId ? ` | Zalo Chat ID: ${zaloChatId}` : ""}).`,
      data: { teacher_id: id, name: cleanName, phone: cleanPhone, zalo_chat_id: zaloChatId },
    };
  }

  const target = await findTeacherInSchool(
    schoolId,
    args.teacher_name_or_phone || args.name || args.phone
  );
  if (!target) {
    return {
      success: false,
      message: `Không tìm thấy giáo viên nào khớp với "${String(args.teacher_name_or_phone || args.name || "")}".`,
    };
  }

  if (action === "delete") {
    const [stRes, clsRes] = await Promise.all([
      db.execute({
        sql: "SELECT COUNT(*) AS c FROM students WHERE teacher_id = ?",
        args: [target.id],
      }),
      db.execute({
        sql: "SELECT COUNT(*) AS c FROM classes WHERE teacher_id = ?",
        args: [target.id],
      }),
    ]);
    const stCount = Number(stRes.rows[0]?.c || 0);
    const clsCount = Number(clsRes.rows[0]?.c || 0);

    if (!confirmed) {
      return {
        success: true,
        requires_confirmation: true,
        confirm_args: { action: "delete", teacher_name_or_phone: target.id },
        message: formatConfirmationPrompt({
          actionTitle: "Xóa giáo viên khỏi trung tâm",
          targetLabel: `${target.name} (SĐT: ${target.phone || "--"})`,
          details: [
            `Hệ thống sẽ gỡ phân công khỏi ${stCount} học sinh và ${clsCount} lớp học, sau đó xóa vĩnh viễn hồ sơ giáo viên này.`,
          ],
          warning: "Hành động này không thể tự hoàn tác sau khi xóa.",
        }),
      };
    }

    await db.execute({
      sql: "UPDATE students SET teacher_id = NULL WHERE teacher_id = ?",
      args: [target.id],
    });
    await db.execute({
      sql: "UPDATE classes SET teacher_id = NULL WHERE teacher_id = ?",
      args: [target.id],
    });
    await db.execute({ sql: "DELETE FROM teachers WHERE id = ?", args: [target.id] });

    return {
      success: true,
      message: `✅ Đã xóa giáo viên **${target.name}** (${target.phone}) và gỡ phân công khỏi ${stCount} học sinh, ${clsCount} lớp học.`,
      data: { deleted_teacher_id: target.id },
    };
  }

  if (action === "update") {
    const newName =
      args.new_name !== undefined ? String(args.new_name).trim() : String(args.name || "").trim();
    const contact = resolvePhoneAndZaloChatIdArgs(args.phone, args.zalo_chat_id);
    if (!contact.ok) {
      return { success: false, message: contact.error };
    }
    const newPwd = String(args.new_password || args.password || "").trim();
    const hasIsActive = typeof args.is_active === "boolean";

    const isSecuritySensitive = Boolean(newPwd) || (hasIsActive && args.is_active === false);
    if (isSecuritySensitive && !confirmed) {
      const sensitiveDetails: string[] = [];
      if (newPwd)
        sensitiveDetails.push(
          "Đặt lại mật khẩu đăng nhập Cổng Giáo Viên thành mật khẩu mới (được mã hóa bảo mật)."
        );
      if (hasIsActive && args.is_active === false) {
        sensitiveDetails.push(
          "Tạm khóa tài khoản giáo viên (ngừng cho phép đăng nhập Cổng Giáo Viên)."
        );
      }
      return {
        success: true,
        requires_confirmation: true,
        confirm_args: { ...args, action: "update", teacher_name_or_phone: target.id },
        message: formatConfirmationPrompt({
          actionTitle: "Cập nhật bảo mật tài khoản giáo viên",
          targetLabel: `${target.name} (${target.phone})`,
          details: sensitiveDetails,
        }),
      };
    }

    const updates: string[] = [];
    const sqlArgs: Array<string | number | null> = [];
    const summary: string[] = [];

    if (newName && newName !== target.name) {
      updates.push("name = ?");
      sqlArgs.push(newName);
      summary.push(`Tên: ${newName}`);
    }
    if (contact.phone.mode === "set") {
      updates.push("phone = ?");
      sqlArgs.push(contact.phone.phone);
      summary.push(`SĐT: ${contact.phone.phone}`);
    }
    if (args.specialty !== undefined) {
      updates.push("specialty = ?");
      sqlArgs.push(String(args.specialty || "").trim());
      summary.push(`Chuyên môn: ${String(args.specialty || "").trim() || "Trống"}`);
    }
    if (args.email !== undefined) {
      updates.push("email = ?");
      sqlArgs.push(String(args.email || "").trim());
      summary.push("Email");
    }
    if (args.max_students !== undefined && Number(args.max_students) > 0) {
      const maxSt = Math.max(1, Math.round(Number(args.max_students)));
      updates.push("max_students = ?");
      sqlArgs.push(maxSt);
      summary.push(`Sĩ số max: ${maxSt}`);
    }
    if (contact.zaloChatId.mode === "clear") {
      updates.push("zalo_chat_id = ?");
      sqlArgs.push(null);
      summary.push("Zalo Chat ID: Đã gỡ");
    } else if (contact.zaloChatId.mode === "set") {
      updates.push("zalo_chat_id = ?");
      sqlArgs.push(contact.zaloChatId.value);
      summary.push(`Zalo Chat ID: ${contact.zaloChatId.value}`);
    }
    if (hasIsActive) {
      updates.push("is_active = ?");
      sqlArgs.push(args.is_active ? 1 : 0);
      summary.push(args.is_active ? "Mở khóa hoạt động" : "Tạm khóa");
    }
    if (newPwd) {
      updates.push("password = ?");
      sqlArgs.push(hashPassword(newPwd));
      summary.push("Mật khẩu: Đã đặt lại mới");
    }

    if (updates.length === 0) {
      return { success: false, message: "Chưa có thông tin mới nào để cập nhật cho giáo viên." };
    }

    await db.execute({
      sql: `UPDATE teachers SET ${updates.join(", ")} WHERE id = ?`,
      args: [...sqlArgs, target.id],
    });
    return {
      success: true,
      message: `✅ Đã cập nhật giáo viên **${target.name}**: ${summary.join(" | ")}.`,
      data: { teacher_id: target.id, updated_fields: summary },
    };
  }

  return { success: false, message: `Hành động giáo viên không hợp lệ: ${action}` };
}

export async function manageClassAction(
  schoolId: string,
  args: DbRow,
  confirmed?: boolean
): Promise<AiToolExecutionResult> {
  await initDb();
  const db = getDb();
  const action = String(args.action || "create")
    .trim()
    .toLowerCase();

  if (action === "create") {
    const cleanName = String(args.name || "").trim();
    if (!cleanName) return { success: false, message: "Vui lòng nhập tên lớp học mới!" };

    const [subMatch, tMatch] = await Promise.all([
      args.subject_name ? findOrCreateSubject(schoolId, args.subject_name) : Promise.resolve(null),
      args.teacher_name
        ? findScopedCatalog("teacher", schoolId, args.teacher_name, false)
        : Promise.resolve(null),
    ]);
    if (args.teacher_name && !tMatch) {
      return {
        success: false,
        message: `Không tìm thấy giáo viên khớp với "${String(args.teacher_name).trim()}".`,
      };
    }

    const id = `cls-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const code = String(args.code || "").trim() || `L-${Math.floor(100 + Math.random() * 900)}`;
    const maxSt = Math.max(1, Number(args.max_students) || 8);

    await db.execute({
      sql: `INSERT INTO classes (id, school_id, name, code, subject_id, teacher_id, max_students, room, schedule_json, teacher_assignments_json, color, note, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, '[]', '[]', ?, ?, 'active')`,
      args: [
        id,
        schoolId,
        cleanName,
        code,
        subMatch?.id || null,
        tMatch?.id || null,
        maxSt,
        String(args.room || "").trim(),
        String(args.color || "indigo").trim() || "indigo",
        String(args.note || "").trim(),
      ],
    });

    return {
      success: true,
      message: `✅ Đã tạo lớp học **${cleanName}** (Mã: \`${code}\`, Sĩ số tối đa: ${maxSt}${subMatch ? `, Môn: ${subMatch.label}` : ""}${tMatch ? `, GV: ${tMatch.label}` : ""}${args.room ? `, Phòng: ${String(args.room).trim()}` : ""}).`,
      data: { class_id: id, name: cleanName, code },
    };
  }

  const searchKey = String(args.class_name_or_code || args.name || "").trim();
  const clsRes = await db.execute({
    sql: `SELECT id, name, code FROM classes WHERE ${STRICT_SCHOOL_SCOPE} ORDER BY created_at ASC`,
    args: [schoolId, schoolId],
  });
  const matched =
    clsRes.rows.find(
      (r) =>
        String(r.id) === searchKey || String(r.code || "").toLowerCase() === searchKey.toLowerCase()
    ) ||
    matchCatalogItem(
      clsRes.rows.map((r) => ({ id: String(r.id), label: String(r.name || "") })),
      searchKey
    );
  const targetRow = matched
    ? clsRes.rows.find((r) => String(r.id) === String(matched.id))
    : undefined;

  if (!targetRow) {
    return { success: false, message: `Không tìm thấy lớp học nào khớp với "${searchKey}".` };
  }
  const classId = String(targetRow.id);
  const classLabel = `${targetRow.name}${targetRow.code ? ` (${targetRow.code})` : ""}`;

  if (action === "delete") {
    const stRes = await db.execute({
      sql: "SELECT COUNT(*) AS c FROM students WHERE class_id = ? AND COALESCE(status, 'studying') != 'dropped'",
      args: [classId],
    });
    const stCount = Number(stRes.rows[0]?.c || 0);
    if (!confirmed) {
      return {
        success: true,
        requires_confirmation: true,
        confirm_args: { action: "delete", class_name_or_code: classId },
        message: formatConfirmationPrompt({
          actionTitle: "Xóa lớp học",
          targetLabel: classLabel,
          details: [`Sẽ gỡ ${stCount} học sinh khỏi lớp (không xóa học sinh) rồi xóa lớp học này.`],
          warning: "Hành động này không thể tự hoàn tác.",
        }),
      };
    }

    await db.execute({
      sql: "UPDATE students SET class_id = NULL WHERE class_id = ?",
      args: [classId],
    });
    await db.execute({ sql: "DELETE FROM classes WHERE id = ?", args: [classId] });
    return {
      success: true,
      message: `✅ Đã xóa lớp học **${classLabel}** và gỡ ${stCount} học sinh khỏi lớp.`,
      data: { deleted_class_id: classId },
    };
  }

  if (action === "update") {
    const updates: string[] = [];
    const sqlArgs: Array<string | number | null> = [];
    const summary: string[] = [];

    const newName = args.new_name ? String(args.new_name).trim() : "";
    if (newName) {
      updates.push("name = ?");
      sqlArgs.push(newName);
      summary.push(`Tên mới: ${newName}`);
    }
    if (args.subject_name) {
      const sub = await findOrCreateSubject(schoolId, args.subject_name);
      if (sub) {
        updates.push("subject_id = ?");
        sqlArgs.push(sub.id);
        summary.push(`Môn: ${sub.label}`);
      }
    }
    if (args.teacher_name !== undefined && String(args.teacher_name).trim()) {
      const clearTok = String(args.teacher_name).trim().toLowerCase();
      if (["clear", "none", "gỡ", "go", "xóa", "xoa"].includes(clearTok)) {
        updates.push("teacher_id = ?");
        sqlArgs.push(null);
        summary.push("GV: Đã gỡ");
      } else {
        const tc = await findScopedCatalog("teacher", schoolId, args.teacher_name, false);
        if (!tc)
          return {
            success: false,
            message: `Không tìm thấy giáo viên "${String(args.teacher_name)}".`,
          };
        updates.push("teacher_id = ?");
        sqlArgs.push(tc.id);
        summary.push(`GV: ${tc.label}`);
      }
    }
    if (args.code !== undefined && String(args.code).trim()) {
      const nextCode = String(args.code).trim();
      updates.push("code = ?");
      sqlArgs.push(nextCode);
      summary.push(`Mã lớp: ${nextCode}`);
    }
    if (args.note !== undefined) {
      updates.push("note = ?");
      sqlArgs.push(String(args.note || "").trim());
      summary.push("Ghi chú");
    }
    if (args.max_students !== undefined && Number(args.max_students) > 0) {
      const maxSt = Math.max(1, Math.round(Number(args.max_students)));
      updates.push("max_students = ?");
      sqlArgs.push(maxSt);
      summary.push(`Sĩ số max: ${maxSt}`);
    }
    if (args.room !== undefined) {
      updates.push("room = ?");
      sqlArgs.push(String(args.room || "").trim());
      summary.push(`Phòng: ${String(args.room || "").trim() || "Trống"}`);
    }
    if (args.status === "active" || args.status === "closed") {
      updates.push("status = ?");
      sqlArgs.push(args.status);
      summary.push(`Trạng thái: ${args.status === "closed" ? "Đã đóng" : "Đang mở"}`);
    }
    if (updates.length === 0) {
      return { success: false, message: "Chưa có trường thông tin mới để cập nhật lớp học." };
    }

    await db.execute({
      sql: `UPDATE classes SET ${updates.join(", ")} WHERE id = ?`,
      args: [...sqlArgs, classId],
    });
    return {
      success: true,
      message: `✅ Đã cập nhật lớp **${classLabel}**: ${summary.join(" | ")}.`,
      data: { class_id: classId, updated_fields: summary },
    };
  }

  return { success: false, message: `Hành động lớp học không hợp lệ: ${action}` };
}
