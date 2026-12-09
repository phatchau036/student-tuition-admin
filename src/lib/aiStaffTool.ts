import { getDb, initDb } from "@/lib/db";
import { hashPassword } from "@/lib/passwordHash";
import {
  matchCatalogItem,
  normalizeVietnameseText,
  stripVietnameseDiacritics,
} from "@/lib/aiCatalogMatch";
import { formatConfirmationPrompt } from "@/lib/aiConfirmGuard";
import { validatePhoneInput } from "@/lib/aiZaloChatId";
import { STRICT_SCHOOL_SCOPE } from "@/lib/aiToolsQuery";
import type { AiToolExecutionResult } from "@/lib/aiCenterManageTool";
import { ADMIN_PERMISSION_GROUPS, type DbRow } from "@/lib/types";

function resolvePermissionIds(rawPerms: unknown): { ids: string[]; labels: string[] } {
  const allItems = ADMIN_PERMISSION_GROUPS.flatMap((g) => g.items);
  let tokens: string[] = [];
  if (Array.isArray(rawPerms)) {
    tokens = rawPerms.map((p) => String(p || "").trim()).filter(Boolean);
  } else if (typeof rawPerms === "string") {
    tokens = rawPerms
      .split(/[,;\n]+/)
      .map((p) => p.trim())
      .filter(Boolean);
  }

  const picked = new Map<string, string>();
  for (const tok of tokens) {
    const asciiTok = stripVietnameseDiacritics(tok);
    if (tok === "*" || asciiTok === "all" || asciiTok === "toan quyen") {
      for (const item of allItems) picked.set(item.id, item.label);
      continue;
    }
    const exactId = allItems.find((i) => i.id.toLowerCase() === tok.toLowerCase());
    if (exactId) {
      picked.set(exactId.id, exactId.label);
      continue;
    }
    const matchedLabel = allItems.find(
      (i) =>
        normalizeVietnameseText(i.label).includes(normalizeVietnameseText(tok)) ||
        stripVietnameseDiacritics(i.label).includes(asciiTok)
    );
    if (matchedLabel) picked.set(matchedLabel.id, matchedLabel.label);
  }
  return { ids: Array.from(picked.keys()), labels: Array.from(picked.values()) };
}

export async function manageStaffAction(
  schoolId: string,
  args: DbRow,
  confirmed?: boolean,
  authCtx?: { isOwner?: boolean; permissions?: string[] }
): Promise<AiToolExecutionResult> {
  await initDb();
  const db = getDb();
  const action = String(args.action || "create")
    .trim()
    .toLowerCase();
  const isCallerOwner =
    !authCtx || authCtx.isOwner === true || Boolean(authCtx.permissions?.includes("*"));
  const callerPerms = authCtx?.permissions || [];

  const filterPermIdsByCaller = (
    ids: string[],
    labels: string[]
  ): { ok: true; ids: string[]; labels: string[] } | { ok: false; message: string } => {
    if (isCallerOwner) return { ok: true, ids, labels };
    const disallowed = ids.filter((id) => id === "*" || !callerPerms.includes(id));
    if (disallowed.length > 0) {
      return {
        ok: false,
        message: `Không thể cấp quyền vượt quá phạm vi tài khoản hiện tại (${disallowed.join(", ")})!`,
      };
    }
    return { ok: true, ids, labels };
  };

  const resolveRole = async (
    rawRoleName: unknown
  ): Promise<{ id: string; name: string; forbidden?: boolean } | null> => {
    const q = String(rawRoleName || "").trim();
    if (!q) return null;
    const rolesRes = await db.execute({
      sql: `SELECT id, name, permissions_json FROM admin_roles WHERE ${STRICT_SCHOOL_SCOPE}`,
      args: [schoolId, schoolId],
    });
    const m = matchCatalogItem(
      rolesRes.rows
        .filter((r) => !String(r.id).startsWith("role-system-"))
        .map((r) => ({ id: String(r.id), label: String(r.name || "") })),
      q
    );
    if (!m) return null;
    if (!isCallerOwner) {
      const row = rolesRes.rows.find((r) => String(r.id) === m.id);
      let rolePerms: string[] = [];
      try {
        const parsed = JSON.parse(String(row?.permissions_json || "[]"));
        if (Array.isArray(parsed)) rolePerms = parsed.map((p) => String(p));
      } catch {
        rolePerms = [];
      }
      if (rolePerms.some((p) => p === "*" || !callerPerms.includes(p))) {
        return { id: m.id, name: m.label, forbidden: true };
      }
    }
    return { id: m.id, name: m.label };
  };

  if (action === "create_role" || action === "update_role" || action === "delete_role") {
    const roleKey = String(args.role_name || args.target_name_or_id || args.name || "").trim();
    if (!roleKey) {
      return { success: false, message: "Vui lòng nhập tên nhóm quyền cần thao tác!" };
    }

    if (action === "create_role") {
      const resolved = resolvePermissionIds(args.permissions);
      const checked = filterPermIdsByCaller(resolved.ids, resolved.labels);
      if (!checked.ok) return { success: false, message: checked.message };
      const { ids: permIds, labels: permLabels } = checked;
      if (permIds.length === 0) {
        const allSummary = ADMIN_PERMISSION_GROUPS.flatMap((g) =>
          g.items.map((i) => `${i.id} (${i.label})`)
        ).join(", ");
        return {
          success: false,
          message: `Vui lòng chọn ít nhất 1 quyền hợp lệ cho nhóm "${roleKey}". Danh sách quyền hỗ trợ: ${allSummary}`,
        };
      }
      if (!confirmed) {
        return {
          success: true,
          requires_confirmation: true,
          confirm_args: {
            ...args,
            action: "create_role",
            role_name: roleKey,
            permissions: permIds,
          },
          message: formatConfirmationPrompt({
            actionTitle: "Tạo nhóm quyền RBAC mới",
            targetLabel: roleKey,
            details: [`Quyền cấp (${permIds.length}): ${permLabels.join(", ")}`],
          }),
        };
      }
      const roleId = `role-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      await db.execute({
        sql: `INSERT INTO admin_roles (id, school_id, name, description, permissions_json) VALUES (?, ?, ?, ?, ?)`,
        args: [
          roleId,
          schoolId,
          roleKey,
          String(args.description || "").trim(),
          JSON.stringify(permIds),
        ],
      });
      return {
        success: true,
        message: `✅ Đã tạo nhóm quyền **${roleKey}** (${permIds.length} quyền: ${permLabels.join(", ")}).`,
        data: { role_id: roleId, permissions: permIds },
      };
    }

    const rolesRes = await db.execute({
      sql: `SELECT id, name, description, permissions_json FROM admin_roles WHERE ${STRICT_SCHOOL_SCOPE} ORDER BY created_at ASC`,
      args: [schoolId, schoolId],
    });
    const matchedRole =
      rolesRes.rows.find((r) => String(r.id) === roleKey) ||
      (() => {
        const m = matchCatalogItem(
          rolesRes.rows.map((r) => ({ id: String(r.id), label: String(r.name || "") })),
          roleKey
        );
        return m ? rolesRes.rows.find((r) => String(r.id) === m.id) : undefined;
      })();
    if (!matchedRole) {
      return { success: false, message: `Không tìm thấy nhóm quyền nào khớp với "${roleKey}".` };
    }
    const roleId = String(matchedRole.id);
    if (roleId === "role-system-teacher" || roleId.startsWith("role-system-")) {
      return { success: false, message: "Không thể sửa hoặc xóa vai trò hệ thống mặc định!" };
    }
    if (!isCallerOwner) {
      let existingPerms: string[] = [];
      try {
        const parsed = JSON.parse(String(matchedRole.permissions_json || "[]"));
        if (Array.isArray(parsed)) existingPerms = parsed.map((p) => String(p));
      } catch {
        existingPerms = [];
      }
      if (existingPerms.some((p) => p === "*" || !callerPerms.includes(p))) {
        return {
          success: false,
          message:
            "Không thể chỉnh sửa hoặc xóa nhóm quyền có quyền hạn vượt quá phạm vi tài khoản hiện tại!",
        };
      }
    }

    if (action === "delete_role") {
      const staffUsingRes = await db.execute({
        sql: "SELECT COUNT(*) AS c FROM school_admins WHERE role_id = ?",
        args: [roleId],
      });
      const usingCount = Number(staffUsingRes.rows[0]?.c || 0);
      if (!confirmed) {
        return {
          success: true,
          requires_confirmation: true,
          confirm_args: { action: "delete_role", role_name: roleId },
          message: formatConfirmationPrompt({
            actionTitle: "Xóa nhóm quyền quản trị",
            targetLabel: String(matchedRole.name),
            details: [`Đang có ${usingCount} nhân viên thuộc nhóm này (sẽ bị gỡ vai trò).`],
            warning: "Hành động này không thể tự hoàn tác.",
          }),
        };
      }
      await db.execute({
        sql: "UPDATE school_admins SET role_id = NULL WHERE role_id = ?",
        args: [roleId],
      });
      await db.execute({ sql: "DELETE FROM admin_roles WHERE id = ?", args: [roleId] });
      return {
        success: true,
        message: `✅ Đã xóa nhóm quyền **${matchedRole.name}** và gỡ khỏi ${usingCount} nhân viên.`,
      };
    }

    const nextName = args.new_name ? String(args.new_name).trim() : String(matchedRole.name);
    const nextDesc =
      args.description !== undefined
        ? String(args.description || "").trim()
        : String(matchedRole.description || "");
    const rawResolvedPerms =
      args.permissions !== undefined ? resolvePermissionIds(args.permissions) : null;
    if (args.permissions !== undefined && rawResolvedPerms && rawResolvedPerms.ids.length === 0) {
      return { success: false, message: "Danh sách quyền mới không hợp lệ hoặc bị trống." };
    }
    let resolvedPerms = rawResolvedPerms;
    if (rawResolvedPerms) {
      const checked = filterPermIdsByCaller(rawResolvedPerms.ids, rawResolvedPerms.labels);
      if (!checked.ok) return { success: false, message: checked.message };
      resolvedPerms = { ids: checked.ids, labels: checked.labels };
    }
    const preview: string[] = [];
    if (args.new_name) preview.push(`Đổi tên thành: ${nextName}`);
    if (args.description !== undefined) preview.push("Cập nhật mô tả");
    if (resolvedPerms)
      preview.push(
        `Cập nhật quyền (${resolvedPerms.ids.length}): ${resolvedPerms.labels.join(", ")}`
      );
    if (preview.length === 0) {
      return { success: false, message: "Chưa có thay đổi mới nào cho nhóm quyền." };
    }
    if (!confirmed) {
      return {
        success: true,
        requires_confirmation: true,
        confirm_args: {
          ...args,
          action: "update_role",
          role_name: roleId,
          ...(resolvedPerms ? { permissions: resolvedPerms.ids } : {}),
        },
        message: formatConfirmationPrompt({
          actionTitle: "Cập nhật nhóm quyền quản trị",
          targetLabel: String(matchedRole.name),
          details: preview,
        }),
      };
    }
    await db.execute({
      sql: "UPDATE admin_roles SET name = ?, description = ?, permissions_json = COALESCE(?, permissions_json) WHERE id = ?",
      args: [nextName, nextDesc, resolvedPerms ? JSON.stringify(resolvedPerms.ids) : null, roleId],
    });
    return {
      success: true,
      message: `✅ Đã cập nhật nhóm quyền **${nextName}**: ${preview.join(" | ")}.`,
    };
  }

  if (action === "create") {
    const username = String(args.username || "")
      .trim()
      .toLowerCase();
    const fullName = String(args.full_name || "").trim();
    const password = String(args.password || args.new_password || "").trim();
    if (!username || !fullName || !password) {
      return {
        success: false,
        message:
          "Để tạo tài khoản nhân viên quản trị, vui lòng cung cấp đầy đủ: tên đăng nhập (username), họ tên và mật khẩu!",
      };
    }

    const phoneRes = validatePhoneInput(args.phone);
    if (phoneRes.mode === "zalo_chat_id") {
      return {
        success: false,
        message: `Giá trị "${phoneRes.chatId}" là mã Zalo Chat ID, không phải SĐT nhân viên.`,
      };
    }
    if (phoneRes.mode === "invalid") {
      return { success: false, message: phoneRes.reason };
    }
    const cleanStaffPhone = phoneRes.mode === "valid" ? phoneRes.phone : "";

    const dupRes = await db.execute({
      sql: "SELECT id FROM school_admins WHERE LOWER(username) = ?",
      args: [username],
    });
    if (dupRes.rows.length > 0) {
      return { success: false, message: `Tên đăng nhập "${username}" đã tồn tại!` };
    }

    const roleMatch = args.role_name ? await resolveRole(args.role_name) : null;
    if (args.role_name && !roleMatch) {
      return {
        success: false,
        message: `Không tìm thấy nhóm quyền khớp với "${String(args.role_name)}".`,
      };
    }
    if (roleMatch?.forbidden) {
      return {
        success: false,
        message: `Không thể gán nhóm quyền "${roleMatch.name}" vì vượt quá phạm vi quyền hiện tại của bạn!`,
      };
    }

    if (!confirmed) {
      return {
        success: true,
        requires_confirmation: true,
        confirm_args: { ...args, action: "create" },
        message: formatConfirmationPrompt({
          actionTitle: "Tạo tài khoản nhân viên quản trị mới",
          targetLabel: `${fullName} (@${username})`,
          details: [
            `Nhóm quyền: ${roleMatch?.name || "Chưa gán nhóm quyền"}`,
            ...(cleanStaffPhone ? [`SĐT: ${cleanStaffPhone}`] : []),
            "Mật khẩu: •••••• (được mã hóa bảo mật khi lưu)",
          ],
          warning:
            "Tài khoản này sẽ có quyền đăng nhập vào cổng quản trị /admin theo nhóm quyền được cấp.",
        }),
      };
    }

    const newId = `admin-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    await db.execute({
      sql: `INSERT INTO school_admins (id, school_id, username, password, full_name, phone, role_id, is_active, is_owner)
            VALUES (?, ?, ?, ?, ?, ?, ?, 1, 0)`,
      args: [
        newId,
        schoolId,
        username,
        hashPassword(password),
        fullName,
        cleanStaffPhone,
        roleMatch?.id || null,
      ],
    });
    return {
      success: true,
      message: `✅ Đã tạo tài khoản nhân viên **${fullName}** (\`@${username}\`${roleMatch ? ` • Quyền: ${roleMatch.name}` : ""}).`,
      data: { staff_id: newId, username },
    };
  }

  const lookupKey = String(args.username_or_name || args.username || args.full_name || "").trim();
  const staffRes = await db.execute({
    sql: `SELECT id, username, full_name, phone, role_id, is_active, is_owner FROM school_admins WHERE ${STRICT_SCHOOL_SCOPE}`,
    args: [schoolId, schoolId],
  });
  const target =
    staffRes.rows.find(
      (r) =>
        String(r.id) === lookupKey ||
        String(r.username || "").toLowerCase() === lookupKey.toLowerCase()
    ) ||
    (() => {
      const m = matchCatalogItem(
        staffRes.rows.map((r) => ({ id: String(r.id), label: String(r.full_name || "") })),
        lookupKey
      );
      return m ? staffRes.rows.find((r) => String(r.id) === m.id) : undefined;
    })();

  if (!target) {
    return {
      success: false,
      message: `Không tìm thấy tài khoản nhân viên nào khớp với "${lookupKey}".`,
    };
  }
  if (Number(target.is_owner || 0) === 1) {
    return {
      success: false,
      message:
        "Tuyệt đối không thể khóa, xóa, đặt lại mật khẩu hay chỉnh sửa tài khoản Chủ cơ sở qua Trợ lý Bot!",
    };
  }
  if (!isCallerOwner && target.role_id) {
    const targetRoleRes = await db.execute({
      sql: "SELECT permissions_json FROM admin_roles WHERE id = ? LIMIT 1",
      args: [String(target.role_id)],
    });
    let targetPerms: string[] = [];
    try {
      const parsed = JSON.parse(String(targetRoleRes.rows[0]?.permissions_json || "[]"));
      if (Array.isArray(parsed)) targetPerms = parsed.map((p) => String(p));
    } catch {
      targetPerms = [];
    }
    if (targetPerms.some((p) => p === "*" || !callerPerms.includes(p))) {
      return {
        success: false,
        message:
          "Không thể chỉnh sửa, khóa, xóa hoặc đặt lại mật khẩu tài khoản có quyền hạn vượt quá phạm vi tài khoản hiện tại!",
      };
    }
  }

  const staffId = String(target.id);
  const label = `${target.full_name} (@${target.username})`;

  if (action === "delete") {
    if (!confirmed) {
      return {
        success: true,
        requires_confirmation: true,
        confirm_args: { action: "delete", username_or_name: String(target.username) },
        message: formatConfirmationPrompt({
          actionTitle: "Xóa vĩnh viễn tài khoản nhân viên quản trị",
          targetLabel: label,
          details: ["Tài khoản sẽ mất toàn bộ quyền truy cập cổng /admin ngay lập tức."],
          warning: "Hành động này không thể tự hoàn tác.",
        }),
      };
    }
    await db.execute({ sql: "DELETE FROM school_admins WHERE id = ?", args: [staffId] });
    return {
      success: true,
      message: `✅ Đã xóa tài khoản nhân viên **${label}**.`,
      data: { deleted_staff_id: staffId },
    };
  }

  if (action === "toggle_active") {
    const nextState =
      args.is_active !== undefined
        ? args.is_active
          ? 1
          : 0
        : Number(target.is_active ?? 1) === 1
          ? 0
          : 1;
    if (!confirmed) {
      return {
        success: true,
        requires_confirmation: true,
        confirm_args: {
          action: "toggle_active",
          username_or_name: String(target.username),
          is_active: nextState === 1,
        },
        message: formatConfirmationPrompt({
          actionTitle:
            nextState === 1 ? "Mở khóa tài khoản nhân viên" : "Tạm khóa tài khoản nhân viên",
          targetLabel: label,
          details: [
            nextState === 1
              ? "Cho phép tài khoản đăng nhập lại cổng /admin."
              : "Chặn đăng nhập cổng /admin đối với tài khoản này.",
          ],
        }),
      };
    }
    await db.execute({
      sql: "UPDATE school_admins SET is_active = ? WHERE id = ?",
      args: [nextState, staffId],
    });
    return {
      success: true,
      message: `✅ ${nextState === 1 ? "Đã mở khóa" : "Đã tạm khóa"} tài khoản **${label}**.`,
    };
  }

  if (action === "reset_password" || action === "update") {
    const newPwd = String(args.new_password || args.password || "").trim();
    if (action === "reset_password" && !newPwd) {
      return { success: false, message: "Vui lòng nhập mật khẩu mới cần đặt lại cho nhân viên!" };
    }
    const roleMatch = args.role_name ? await resolveRole(args.role_name) : null;
    if (args.role_name && !roleMatch) {
      return {
        success: false,
        message: `Không tìm thấy nhóm quyền khớp với "${String(args.role_name)}".`,
      };
    }
    if (roleMatch?.forbidden) {
      return {
        success: false,
        message: `Không thể gán nhóm quyền "${roleMatch.name}" vì vượt quá phạm vi quyền hiện tại của bạn!`,
      };
    }

    const phoneCheck = args.phone !== undefined ? validatePhoneInput(args.phone) : null;
    if (phoneCheck?.mode === "zalo_chat_id") {
      return {
        success: false,
        message: `Giá trị "${phoneCheck.chatId}" là mã Zalo Chat ID, không phải SĐT.`,
      };
    }
    if (phoneCheck?.mode === "invalid") {
      return { success: false, message: phoneCheck.reason };
    }

    const previewDetails: string[] = [];
    if (args.full_name) previewDetails.push(`Đổi họ tên thành: ${String(args.full_name).trim()}`);
    if (phoneCheck?.mode === "valid") previewDetails.push(`Cập nhật SĐT: ${phoneCheck.phone}`);
    if (phoneCheck?.mode === "empty" && args.phone !== undefined)
      previewDetails.push("Xóa SĐT nhân viên");
    if (roleMatch) previewDetails.push(`Đổi nhóm quyền thành: ${roleMatch.name}`);
    if (newPwd) previewDetails.push("Đặt lại mật khẩu mới (được mã hóa scrypt)");
    if (previewDetails.length === 0) {
      return { success: false, message: "Chưa có thông tin mới để cập nhật tài khoản nhân viên." };
    }

    if (!confirmed) {
      return {
        success: true,
        requires_confirmation: true,
        confirm_args: { ...args, action, username_or_name: String(target.username) },
        message: formatConfirmationPrompt({
          actionTitle: "Cập nhật quyền / bảo mật tài khoản nhân viên",
          targetLabel: label,
          details: previewDetails,
        }),
      };
    }

    const updates: string[] = [];
    const sqlArgs: Array<string | null> = [];
    if (args.full_name) {
      updates.push("full_name = ?");
      sqlArgs.push(String(args.full_name).trim());
    }
    if (phoneCheck) {
      updates.push("phone = ?");
      sqlArgs.push(phoneCheck.mode === "valid" ? phoneCheck.phone : "");
    }
    if (roleMatch) {
      updates.push("role_id = ?");
      sqlArgs.push(roleMatch.id);
    }
    if (newPwd) {
      updates.push("password = ?");
      sqlArgs.push(hashPassword(newPwd));
    }
    await db.execute({
      sql: `UPDATE school_admins SET ${updates.join(", ")} WHERE id = ?`,
      args: [...sqlArgs, staffId],
    });
    return {
      success: true,
      message: `✅ Đã cập nhật tài khoản **${label}**: ${previewDetails.join(" | ")}.`,
    };
  }

  return { success: false, message: `Hành động nhân viên không hợp lệ: ${action}` };
}
