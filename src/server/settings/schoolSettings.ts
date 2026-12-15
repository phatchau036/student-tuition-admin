import { getDb } from "@/server/db";

/**
 * schoolSettings.ts — Nguồn sự thật duy nhất cho cấu hình của một cơ sở.
 *
 * Trước đây hệ thống có 2 nguồn song song: bảng `settings` (toàn cục) và các cột
 * trong bảng `schools` (theo cơ sở). Điều này gây rò rỉ cấu hình giữa các cơ sở và
 * khiến cùng một cấu hình có thể đọc ra 2 giá trị khác nhau.
 *
 * Quy tắc mới:
 *   1. Cấu hình **theo cơ sở** (SePay, Zalo Bot, học phí chuẩn, kiểu lịch) → đọc
 *      và ghi trên bảng `schools` thông qua module này.
 *   2. Cấu hình **toàn hệ thống** (AI, system admin, closed_dates) → vẫn ở `settings`.
 *   3. Bảng `settings` chỉ còn giữ bản sao tương thích ngược cho cơ sở mặc định,
 *      được đồng bộ tự động bởi `syncLegacyDefaultSchoolSettings()`.
 */

/** Giá trị cấu hình theo cơ sở, đã chuẩn hóa kiểu. */
export interface SchoolSettings {
  sepay_bank_name: string;
  sepay_account_number: string;
  sepay_api_key: string;
  sepay_prefix: string;
  reconciliation_mode: "manual" | "auto";
  base_tuition: number;
  schedule_presets: string;
  zalo_bot_token: string;
  zalo_bot_name: string;
  zalo_admin_chat_id: string;
  default_minutes_per_session: number;
  crowded_threshold_percent: number;
  max_students_per_slot: number;
  zalo_notify_payment: number;
  zalo_notify_student_absence: number;
  zalo_notify_teacher_leave: number;
  zalo_notify_parent_feedback: number;
}

const DEFAULTS: SchoolSettings = {
  sepay_bank_name: "",
  sepay_account_number: "",
  sepay_api_key: "",
  sepay_prefix: "HP",
  reconciliation_mode: "manual",
  base_tuition: 1000000,
  schedule_presets: "",
  zalo_bot_token: "",
  zalo_bot_name: "",
  zalo_admin_chat_id: "",
  default_minutes_per_session: 90,
  crowded_threshold_percent: 80,
  max_students_per_slot: 10,
  zalo_notify_payment: 1,
  zalo_notify_student_absence: 1,
  zalo_notify_teacher_leave: 1,
  zalo_notify_parent_feedback: 1,
};

const COLUMNS = Object.keys(DEFAULTS) as (keyof SchoolSettings)[];

/**
 * Đọc cấu hình của một cơ sở từ bảng `schools`.
 * Trả về giá trị mặc định an toàn nếu cơ sở không tồn tại.
 */
export async function getSchoolSettings(schoolId: string): Promise<SchoolSettings> {
  const result: SchoolSettings = { ...DEFAULTS };
  if (!schoolId) return result;

  try {
    const db = getDb();
    const res = await db.execute({
      sql: `SELECT ${COLUMNS.join(", ")} FROM schools WHERE id = ? LIMIT 1`,
      args: [schoolId],
    });
    if (res.rows.length === 0) return result;

    const row = res.rows[0];
    const isDefaultSchool = schoolId === "school-default";
    let legacyMap: Record<string, string> = {};
    if (isDefaultSchool) {
      try {
        const legRes = await db.execute(
          `SELECT key, value FROM settings WHERE key IN (
            'default_minutes_per_session', 'crowded_threshold_percent', 'max_students_per_slot',
            'zalo_notify_payment', 'zalo_notify_student_absence', 'zalo_notify_teacher_leave',
            'zalo_notify_parent_feedback', 'zalo_bot_token', 'zalo_bot_name', 'zalo_admin_chat_id'
          )`
        );
        for (const r of legRes.rows) {
          legacyMap[String(r.key)] = String(r.value ?? "");
        }
      } catch {
        legacyMap = {};
      }
    }

    const readNumCol = (colVal: unknown, legacyKey: string, fallback: number): number => {
      if (colVal !== null && colVal !== undefined && colVal !== "") {
        const n = Number(colVal);
        if (Number.isFinite(n) && n > 0) return n;
      }
      if (isDefaultSchool && legacyMap[legacyKey] !== undefined && legacyMap[legacyKey] !== "") {
        const n = Number(legacyMap[legacyKey]);
        if (Number.isFinite(n) && n > 0) return n;
      }
      return fallback;
    };

    const readFlagCol = (colVal: unknown, legacyKey: string): number => {
      if (colVal !== null && colVal !== undefined && colVal !== "") {
        return Number(colVal) === 0 ? 0 : 1;
      }
      if (isDefaultSchool && legacyMap[legacyKey] !== undefined) {
        return legacyMap[legacyKey] === "0" ? 0 : 1;
      }
      return 1;
    };

    const readStrCol = (colVal: unknown, legacyKey: string, fallback = ""): string => {
      if (colVal !== null && colVal !== undefined) {
        return String(colVal);
      }
      if (isDefaultSchool && legacyMap[legacyKey] !== undefined) {
        return String(legacyMap[legacyKey]);
      }
      return fallback;
    };

    result.sepay_bank_name = String(row.sepay_bank_name ?? "");
    result.sepay_account_number = String(row.sepay_account_number ?? "");
    result.sepay_api_key = String(row.sepay_api_key ?? "");
    result.sepay_prefix = String(row.sepay_prefix || "HP");
    result.reconciliation_mode = row.reconciliation_mode === "auto" ? "auto" : "manual";
    result.base_tuition =
      row.base_tuition !== null && row.base_tuition !== undefined && row.base_tuition !== ""
        ? Math.max(0, Number(row.base_tuition) || 0)
        : 1000000;
    result.schedule_presets = String(row.schedule_presets ?? "");
    result.zalo_bot_token = readStrCol(row.zalo_bot_token, "zalo_bot_token");
    result.zalo_bot_name = readStrCol(row.zalo_bot_name, "zalo_bot_name");
    result.zalo_admin_chat_id = readStrCol(row.zalo_admin_chat_id, "zalo_admin_chat_id");
    result.default_minutes_per_session = readNumCol(
      row.default_minutes_per_session,
      "default_minutes_per_session",
      90
    );
    result.crowded_threshold_percent = readNumCol(
      row.crowded_threshold_percent,
      "crowded_threshold_percent",
      80
    );
    result.max_students_per_slot = readNumCol(
      row.max_students_per_slot,
      "max_students_per_slot",
      10
    );
    result.zalo_notify_payment = readFlagCol(row.zalo_notify_payment, "zalo_notify_payment");
    result.zalo_notify_student_absence = readFlagCol(
      row.zalo_notify_student_absence,
      "zalo_notify_student_absence"
    );
    result.zalo_notify_teacher_leave = readFlagCol(
      row.zalo_notify_teacher_leave,
      "zalo_notify_teacher_leave"
    );
    result.zalo_notify_parent_feedback = readFlagCol(
      row.zalo_notify_parent_feedback,
      "zalo_notify_parent_feedback"
    );
  } catch {
    return result;
  }

  return result;
}

/**
 * Trả về mức học phí cơ bản hiệu lực của cơ sở:
 * Ưu tiên `schools.base_tuition > 0` -> gói 1 tháng đang bật (`is_active = 1`) -> `1.000.000đ`.
 */
export async function resolveEffectiveBaseTuition(schoolId: string): Promise<number> {
  const cfg = await getSchoolSettings(schoolId);
  if (cfg.base_tuition > 0) return cfg.base_tuition;
  try {
    const db = getDb();
    const pkgRes = await db.execute({
      sql: `SELECT amount FROM tuition_packages
            WHERE cycle_unit = 'month' AND cycle_value = 1 AND COALESCE(is_active, 1) = 1
              AND (school_id = ? OR (? = 'school-default' AND (school_id IS NULL OR school_id = '' OR school_id = 'school-default')))
            ORDER BY amount DESC
            LIMIT 1`,
      args: [schoolId, schoolId],
    });
    if (pkgRes.rows.length > 0) {
      const amt = Number(pkgRes.rows[0].amount);
      if (Number.isFinite(amt) && amt > 0) return amt;
    }
  } catch {
    /* Fallback về mức chuẩn 1.000.000đ */
  }
  return 1000000;
}

/**
 * Ghi cấu hình theo cơ sở vào bảng `schools`.
 * Chỉ cập nhật các khóa được truyền vào (partial update).
 * Trả về true nếu câu lệnh chạy thành công.
 */
export async function updateSchoolSettings(
  schoolId: string,
  patch: Partial<SchoolSettings>
): Promise<boolean> {
  if (!schoolId) return false;

  const keys = (Object.keys(patch) as (keyof SchoolSettings)[]).filter(
    (key) => patch[key] !== undefined
  );
  if (keys.length === 0) return true;

  const assignments = keys.map((key) => `${key} = ?`).join(", ");
  const args = keys.map((key) => {
    const value = patch[key];
    return typeof value === "number" ? value : String(value ?? "");
  });

  try {
    const db = getDb();
    await db.execute({
      sql: `UPDATE schools SET ${assignments} WHERE id = ?`,
      args: [...args, schoolId],
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Đồng bộ cấu hình của cơ sở mặc định sang bảng `settings` (tương thích ngược).
 *
 * Một số module cũ (ví dụ `lib/wallet.ts`) vẫn đọc `settings` cho các khóa toàn
 * hệ thống. Với cơ sở `school-default` ta giữ 2 nơi luôn khớp nhau để tránh lệch.
 */
export async function syncLegacyDefaultSchoolSettings(schoolId: string): Promise<void> {
  if (schoolId !== "school-default") return;

  try {
    const settings = await getSchoolSettings(schoolId);
    const db = getDb();

    const pairs: [string, string][] = [
      ["sepay_bank_name", settings.sepay_bank_name],
      ["sepay_account_number", settings.sepay_account_number],
      ["sepay_api_key", settings.sepay_api_key],
      ["sepay_prefix", settings.sepay_prefix],
      ["reconciliation_mode", settings.reconciliation_mode],
      ["base_tuition", String(settings.base_tuition)],
      ["schedule_presets", settings.schedule_presets],
      ["zalo_bot_token", settings.zalo_bot_token],
      ["zalo_bot_name", settings.zalo_bot_name],
      ["zalo_admin_chat_id", settings.zalo_admin_chat_id],
      ["default_minutes_per_session", String(settings.default_minutes_per_session)],
      ["crowded_threshold_percent", String(settings.crowded_threshold_percent)],
      ["max_students_per_slot", String(settings.max_students_per_slot)],
      ["zalo_notify_payment", String(settings.zalo_notify_payment)],
      ["zalo_notify_student_absence", String(settings.zalo_notify_student_absence)],
      ["zalo_notify_teacher_leave", String(settings.zalo_notify_teacher_leave)],
      ["zalo_notify_parent_feedback", String(settings.zalo_notify_parent_feedback)],
    ];

    for (const [key, value] of pairs) {
      await db.execute({
        sql: "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = ?",
        args: [key, value, value],
      });
    }
  } catch {
    /* Bỏ qua có chủ đích: đồng bộ tương thích ngược, lỗi không ảnh hưởng nghiệp vụ. */
  }
}
