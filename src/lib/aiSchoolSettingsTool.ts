import { getDb, initDb } from "@/lib/db";
import { formatVND } from "@/lib/tuition";
import {
  getSchoolSettings,
  syncLegacyDefaultSchoolSettings,
  updateSchoolSettings,
} from "@/server/settings/schoolSettings";
import { maskSepayApiKey } from "@/lib/aiSepaySettings";
import { parseZaloChatIdInput, validatePhoneInput } from "@/lib/aiZaloChatId";
import { formatConfirmationPrompt } from "@/lib/aiConfirmGuard";
import type { AiToolExecutionResult } from "@/lib/aiCenterManageTool";
import type { DbRow } from "@/lib/types";

export async function updateSchoolGeneralSettings(
  schoolId: string,
  args: DbRow,
  confirmed?: boolean
): Promise<AiToolExecutionResult> {
  await initDb();
  const db = getDb();

  const hasSensitive =
    args.zalo_bot_token !== undefined ||
    args.zalo_admin_chat_id !== undefined ||
    args.ip_restriction_enabled !== undefined ||
    args.allowed_ips !== undefined;

  if (hasSensitive && !confirmed) {
    const details: string[] = [];
    if (args.zalo_bot_token !== undefined) {
      details.push(
        `Đổi Zalo Bot Token thành: ${maskSepayApiKey(String(args.zalo_bot_token || ""))}`
      );
    }
    if (args.zalo_admin_chat_id !== undefined) {
      details.push(
        `Đổi Zalo Admin Chat ID thành: ${String(args.zalo_admin_chat_id || "").trim() || "(xóa)"}`
      );
    }
    if (args.ip_restriction_enabled !== undefined) {
      details.push(
        `${args.ip_restriction_enabled ? "Bật" : "Tắt"} khóa truy cập theo IP Whitelist`
      );
    }
    if (args.allowed_ips !== undefined) {
      details.push(
        `Cập nhật danh sách IP cho phép: ${String(args.allowed_ips || "").trim() || "(trống)"}`
      );
    }
    return {
      success: true,
      requires_confirmation: true,
      confirm_args: { ...args, entity: "school_settings", action: "update" },
      message: formatConfirmationPrompt({
        actionTitle: "Thay đổi cài đặt bảo mật & kết nối trung tâm",
        targetLabel: `Cơ sở ${schoolId}`,
        details,
        warning:
          "Thay đổi token hoặc giới hạn IP có thể ảnh hưởng ngay tới kết nối Bot hoặc quyền truy cập /admin.",
      }),
    };
  }

  const patch: Record<string, string | number> = {};
  const changed: string[] = [];
  if (args.base_tuition !== undefined && Number(args.base_tuition) >= 0) {
    patch.base_tuition = Math.round(Number(args.base_tuition));
    changed.push(`Học phí chuẩn: ${formatVND(patch.base_tuition)}`);
  }
  if (args.zalo_bot_name !== undefined) {
    patch.zalo_bot_name = String(args.zalo_bot_name || "").trim();
    changed.push(`Tên Zalo Bot: ${patch.zalo_bot_name}`);
  }
  if (args.zalo_bot_token !== undefined) {
    patch.zalo_bot_token = String(args.zalo_bot_token || "").trim();
    changed.push(`Zalo Bot Token: ${maskSepayApiKey(patch.zalo_bot_token)}`);
  }
  if (args.zalo_admin_chat_id !== undefined) {
    const p = parseZaloChatIdInput(args.zalo_admin_chat_id);
    if (p.mode === "invalid") return { success: false, message: p.reason };
    patch.zalo_admin_chat_id = p.mode === "set" ? p.value : "";
    changed.push(`Zalo Admin Chat ID: ${patch.zalo_admin_chat_id || "Đã gỡ"}`);
  }
  if (Object.keys(patch).length > 0) {
    await updateSchoolSettings(schoolId, patch);
    await syncLegacyDefaultSchoolSettings(schoolId);
  }

  const schoolDirectCols: string[] = [];
  const schoolDirectArgs: Array<string | number> = [];
  if (args.school_name !== undefined && String(args.school_name).trim()) {
    schoolDirectCols.push("name = ?");
    schoolDirectArgs.push(String(args.school_name).trim());
    changed.push(`Tên trung tâm: ${String(args.school_name).trim()}`);
  }
  if (args.school_phone !== undefined) {
    const phoneCheck = validatePhoneInput(args.school_phone);
    if (phoneCheck.mode === "empty") {
      schoolDirectCols.push("phone = ?");
      schoolDirectArgs.push("");
      changed.push("Đã xóa SĐT trung tâm");
    } else if (phoneCheck.mode === "zalo_chat_id") {
      return {
        success: false,
        message: `Giá trị "${phoneCheck.chatId}" là mã Zalo Chat ID, không phải SĐT trung tâm.`,
      };
    } else if (phoneCheck.mode === "invalid") {
      return { success: false, message: phoneCheck.reason };
    } else {
      schoolDirectCols.push("phone = ?");
      schoolDirectArgs.push(phoneCheck.phone);
      changed.push(`SĐT trung tâm: ${phoneCheck.phone}`);
    }
  }
  if (args.school_address !== undefined) {
    schoolDirectCols.push("address = ?");
    schoolDirectArgs.push(String(args.school_address || "").trim());
    changed.push("Địa chỉ trung tâm");
  }
  if (args.ip_restriction_enabled !== undefined) {
    schoolDirectCols.push("ip_restriction_enabled = ?");
    schoolDirectArgs.push(args.ip_restriction_enabled ? 1 : 0);
    changed.push(`IP Whitelist: ${args.ip_restriction_enabled ? "Bật" : "Tắt"}`);
  }
  if (args.allowed_ips !== undefined) {
    schoolDirectCols.push("allowed_ips = ?");
    schoolDirectArgs.push(String(args.allowed_ips || "").trim());
    changed.push("Danh sách IP");
  }
  if (schoolDirectCols.length > 0) {
    await db.execute({
      sql: `UPDATE schools SET ${schoolDirectCols.join(", ")} WHERE id = ?`,
      args: [...schoolDirectArgs, schoolId],
    });
  }

  if (
    args.default_minutes_per_session !== undefined &&
    Number(args.default_minutes_per_session) > 0
  ) {
    const mins = String(Math.round(Number(args.default_minutes_per_session)));
    await db.execute({
      sql: "INSERT INTO settings (key, value) VALUES ('default_minutes_per_session', ?) ON CONFLICT(key) DO UPDATE SET value = ?",
      args: [mins, mins],
    });
    changed.push(`Thời lượng mặc định: ${mins} phút/buổi`);
  }
  if (args.max_students_per_slot !== undefined && Number(args.max_students_per_slot) > 0) {
    const cap = String(Math.round(Number(args.max_students_per_slot)));
    await db.execute({
      sql: "INSERT INTO settings (key, value) VALUES ('max_students_per_slot', ?) ON CONFLICT(key) DO UPDATE SET value = ?",
      args: [cap, cap],
    });
    changed.push(`Sĩ số/ca tối đa: ${cap}`);
  }
  if (args.crowded_threshold_percent !== undefined) {
    const num = Number(args.crowded_threshold_percent);
    if (Number.isFinite(num)) {
      const clamped = String(Math.min(100, Math.max(50, Math.round(num))));
      await db.execute({
        sql: "INSERT INTO settings (key, value) VALUES ('crowded_threshold_percent', ?) ON CONFLICT(key) DO UPDATE SET value = ?",
        args: [clamped, clamped],
      });
      changed.push(`Ngưỡng cảnh báo lớp đông: ${clamped}%`);
    }
  }

  const notifyKeys: Array<[string, string]> = [
    ["zalo_notify_payment", "Báo Zalo khi thu tiền SePay"],
    ["zalo_notify_student_absence", "Báo Zalo khi HS báo nghỉ"],
    ["zalo_notify_teacher_leave", "Báo Zalo khi GV xin nghỉ"],
    ["zalo_notify_parent_feedback", "Báo Zalo khi có góp ý PH"],
  ];
  for (const [key, label] of notifyKeys) {
    const val = args[key];
    if (
      typeof val === "boolean" ||
      val === "true" ||
      val === "false" ||
      val === 1 ||
      val === 0 ||
      val === "1" ||
      val === "0"
    ) {
      const enabled = val === true || val === "true" || val === 1 || val === "1";
      await db.execute({
        sql: "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = ?",
        args: [key, enabled ? "1" : "0", enabled ? "1" : "0"],
      });
      changed.push(`${label}: ${enabled ? "Bật" : "Tắt"}`);
    }
  }

  if (changed.length === 0) {
    const cfg = await getSchoolSettings(schoolId);
    return {
      success: false,
      message: `Chưa có cài đặt mới để cập nhật (Học phí chuẩn hiện tại: ${formatVND(cfg.base_tuition)}).`,
    };
  }
  return {
    success: true,
    message: `✅ Đã cập nhật cài đặt cơ sở: ${changed.join(" | ")}.`,
    data: { updated: changed },
  };
}
