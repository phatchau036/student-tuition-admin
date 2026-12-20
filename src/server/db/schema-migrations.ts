/**
 * db/schema-migrations.ts — Migration dữ liệu nền (school_id, backfill, chuẩn hóa ví giờ).
 */
import type { Client } from "@libsql/client";
import { createLogger } from "@/lib/logger";
import { safeMigration } from "./client";

const log = createLogger("server/db");

async function migrateLessonsUniqueWithKind(db: Client): Promise<void> {
  try {
    const masterRes = await db.execute(
      "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'lessons' LIMIT 1"
    );
    const tableSql = masterRes.rows[0]?.sql ? String(masterRes.rows[0].sql) : "";
    if (!tableSql) return;
    if (/UNIQUE\s*\(\s*student_id\s*,\s*date\s*,\s*start_time\s*,\s*kind\s*\)/i.test(tableSql)) {
      return;
    }

    const colsRes = await db.execute("PRAGMA table_info(lessons)");
    const existingCols = new Set(colsRes.rows.map((r) => String(r.name)));
    const targetCols = [
      "id",
      "student_id",
      "date",
      "start_time",
      "planned_minutes",
      "actual_minutes",
      "slot_id",
      "subject_id",
      "kind",
      "status",
      "reason",
      "created_by",
      "created_at",
      "class_id",
      "teacher_id",
      "teacher_notes",
      "homework",
      "rating",
    ].filter((c) => existingCols.has(c));

    const selectExprs = targetCols.map((c) =>
      c === "kind" ? "COALESCE(NULLIF(kind, ''), 'regular') AS kind" : c
    );

    await db.execute("PRAGMA foreign_keys = OFF");
    try {
      const tx = await db.transaction("write");
      try {
        await tx.execute("DROP TABLE IF EXISTS lessons_new");
        await tx.execute(`
          CREATE TABLE lessons_new (
            id TEXT PRIMARY KEY,
            student_id TEXT NOT NULL,
            date TEXT NOT NULL,
            start_time TEXT NOT NULL,
            planned_minutes INTEGER NOT NULL DEFAULT 90,
            actual_minutes INTEGER,
            slot_id TEXT,
            subject_id TEXT,
            kind TEXT NOT NULL DEFAULT 'regular',
            status TEXT NOT NULL DEFAULT 'scheduled',
            reason TEXT,
            created_by TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            class_id TEXT DEFAULT NULL,
            teacher_id TEXT DEFAULT NULL,
            teacher_notes TEXT DEFAULT '',
            homework TEXT DEFAULT '',
            rating INTEGER DEFAULT 5,
            UNIQUE(student_id, date, start_time, kind)
          )
        `);
        if (targetCols.length > 0) {
          await tx.execute(
            `INSERT INTO lessons_new (${targetCols.join(", ")}) SELECT ${selectExprs.join(", ")} FROM lessons`
          );
        }
        await tx.execute("DROP TABLE lessons");
        await tx.execute("ALTER TABLE lessons_new RENAME TO lessons");
        await tx.execute("CREATE INDEX IF NOT EXISTS idx_lessons_date ON lessons(date, status)");
        await tx.commit();
      } catch (txErr) {
        await tx.rollback();
        throw txErr;
      }
    } finally {
      await db.execute("PRAGMA foreign_keys = ON");
    }
  } catch (err) {
    log.error("Migration lessons UNIQUE(student_id, date, start_time, kind) thất bại", {
      error: err,
    });
    throw err;
  }
}

export async function runDataMigrations(db: Client): Promise<void> {
  // Migrations for school_id & ip restriction
  await safeMigration(
    db,
    "ALTER TABLE schools ADD COLUMN ip_restriction_enabled INTEGER DEFAULT 0"
  );
  await safeMigration(db, "ALTER TABLE schools ADD COLUMN allowed_ips TEXT DEFAULT ''");
  await safeMigration(
    db,
    "ALTER TABLE schools ADD COLUMN default_minutes_per_session INTEGER DEFAULT NULL"
  );
  await safeMigration(
    db,
    "ALTER TABLE schools ADD COLUMN crowded_threshold_percent INTEGER DEFAULT NULL"
  );
  await safeMigration(
    db,
    "ALTER TABLE schools ADD COLUMN max_students_per_slot INTEGER DEFAULT NULL"
  );
  await safeMigration(
    db,
    "ALTER TABLE schools ADD COLUMN zalo_notify_payment INTEGER DEFAULT NULL"
  );
  await safeMigration(
    db,
    "ALTER TABLE schools ADD COLUMN zalo_notify_student_absence INTEGER DEFAULT NULL"
  );
  await safeMigration(
    db,
    "ALTER TABLE schools ADD COLUMN zalo_notify_teacher_leave INTEGER DEFAULT NULL"
  );
  await safeMigration(
    db,
    "ALTER TABLE schools ADD COLUMN zalo_notify_parent_feedback INTEGER DEFAULT NULL"
  );
  await safeMigration(
    db,
    "ALTER TABLE teachers ADD COLUMN school_id TEXT DEFAULT 'school-default'"
  );
  await safeMigration(db, "ALTER TABLE teachers ADD COLUMN assigned_slot_ids TEXT DEFAULT '[]'");
  await safeMigration(db, "ALTER TABLE teachers ADD COLUMN max_students INTEGER DEFAULT 10");
  await safeMigration(db, "ALTER TABLE teachers ADD COLUMN working_shifts_json TEXT DEFAULT '[]'");
  await safeMigration(
    db,
    "ALTER TABLE time_slots ADD COLUMN school_id TEXT DEFAULT 'school-default'"
  );
  await safeMigration(
    db,
    "ALTER TABLE level_surcharges ADD COLUMN school_id TEXT DEFAULT 'school-default'"
  );
  await safeMigration(
    db,
    "ALTER TABLE discount_presets ADD COLUMN school_id TEXT DEFAULT 'school-default'"
  );
  await safeMigration(
    db,
    "ALTER TABLE students ADD COLUMN school_id TEXT DEFAULT 'school-default'"
  );
  await safeMigration(db, "ALTER TABLE students ADD COLUMN student_code TEXT DEFAULT NULL");
  await safeMigration(db, "ALTER TABLE students ADD COLUMN tuition_package_id TEXT DEFAULT NULL");
  await safeMigration(db, "ALTER TABLE students ADD COLUMN status TEXT DEFAULT 'studying'");
  await safeMigration(db, "ALTER TABLE students ADD COLUMN status_date TEXT DEFAULT NULL");
  await safeMigration(db, "ALTER TABLE students ADD COLUMN expected_return_date TEXT DEFAULT NULL");
  await safeMigration(db, "ALTER TABLE students ADD COLUMN status_note TEXT DEFAULT ''");
  await safeMigration(db, "ALTER TABLE students ADD COLUMN zalo_chat_id TEXT DEFAULT NULL");
  await safeMigration(db, "ALTER TABLE students ADD COLUMN start_date TEXT DEFAULT NULL");
  await safeMigration(db, "ALTER TABLE students ADD COLUMN discount_reason TEXT DEFAULT ''");
  await safeMigration(db, "ALTER TABLE students ADD COLUMN subject_id TEXT DEFAULT NULL");
  await safeMigration(db, "ALTER TABLE students ADD COLUMN level_id TEXT DEFAULT NULL");
  // self-heal cho DB tạo trước khi mở rộng schema bảng students
  await safeMigration(db, "ALTER TABLE students ADD COLUMN phone TEXT NOT NULL DEFAULT ''");
  await safeMigration(db, "ALTER TABLE students ADD COLUMN zalo_link TEXT DEFAULT NULL");
  await safeMigration(db, "ALTER TABLE students ADD COLUMN teacher_id TEXT DEFAULT NULL");
  await safeMigration(db, "ALTER TABLE students ADD COLUMN duration_mode TEXT DEFAULT 'by_hours'");
  await safeMigration(db, "ALTER TABLE students ADD COLUMN sessions_per_week INTEGER DEFAULT 3");
  await safeMigration(db, "ALTER TABLE students ADD COLUMN hours_per_week REAL DEFAULT 3");
  await safeMigration(
    db,
    "ALTER TABLE students ADD COLUMN study_time_detail TEXT DEFAULT '18:00 - 19:00'"
  );
  await safeMigration(
    db,
    "ALTER TABLE students ADD COLUMN schedule_details_json TEXT DEFAULT '[]'"
  );
  await safeMigration(db, "ALTER TABLE students ADD COLUMN schedule_preset_name TEXT DEFAULT ''");
  await safeMigration(
    db,
    "ALTER TABLE students ADD COLUMN is_discount_enabled INTEGER NOT NULL DEFAULT 0"
  );
  await safeMigration(
    db,
    "ALTER TABLE students ADD COLUMN discount_percent REAL NOT NULL DEFAULT 0"
  );
  await safeMigration(db, "ALTER TABLE students ADD COLUMN created_at TEXT DEFAULT NULL");
  await safeMigration(db, "ALTER TABLE teachers ADD COLUMN zalo_chat_id TEXT DEFAULT NULL");
  await safeMigration(db, "ALTER TABLE teachers ADD COLUMN zalo_link TEXT DEFAULT NULL");
  await safeMigration(db, "ALTER TABLE teachers ADD COLUMN password TEXT DEFAULT '123456'");
  await safeMigration(
    db,
    "ALTER TABLE student_monthly_tuitions ADD COLUMN items_json TEXT DEFAULT '[]'"
  );
  await safeMigration(
    db,
    "ALTER TABLE makeup_classes ADD COLUMN makeup_teacher_id TEXT DEFAULT NULL"
  );
  await safeMigration(
    db,
    "ALTER TABLE makeup_classes ADD COLUMN absence_start_time TEXT DEFAULT '18:00'"
  );
  await safeMigration(
    db,
    "ALTER TABLE makeup_classes ADD COLUMN absence_end_time TEXT DEFAULT '19:30'"
  );
  await safeMigration(
    db,
    "ALTER TABLE makeup_classes ADD COLUMN absence_minutes INTEGER DEFAULT 90"
  );
  await safeMigration(
    db,
    "ALTER TABLE makeup_classes ADD COLUMN makeup_start_time TEXT DEFAULT NULL"
  );
  await safeMigration(
    db,
    "ALTER TABLE makeup_classes ADD COLUMN makeup_end_time TEXT DEFAULT NULL"
  );
  await safeMigration(
    db,
    "ALTER TABLE makeup_classes ADD COLUMN makeup_minutes INTEGER DEFAULT 60"
  );
  await safeMigration(db, "ALTER TABLE makeup_classes ADD COLUMN lesson_id TEXT DEFAULT NULL");
  await safeMigration(db, "ALTER TABLE makeup_classes ADD COLUMN student_name TEXT DEFAULT ''");
  await safeMigration(db, "ALTER TABLE makeup_classes ADD COLUMN student_phone TEXT DEFAULT ''");
  await safeMigration(db, "ALTER TABLE makeup_classes ADD COLUMN class_id TEXT DEFAULT NULL");
  // Backfill student_name and student_phone for legacy rows in makeup_classes
  try {
    await db.execute(`
        UPDATE makeup_classes 
        SET student_name = (SELECT name FROM students WHERE students.id = makeup_classes.student_id),
            student_phone = (SELECT phone FROM students WHERE students.id = makeup_classes.student_id)
        WHERE (student_name IS NULL OR student_name = '')
          AND student_id IN (SELECT id FROM students)
      `);
  } catch (err) {
    log.debug("Backfill student_name/student_phone cho makeup_classes thất bại", { error: err });
  }

  // Dọn dẹp các bản ghi hour_ledger bị cộng dư/trùng lặp do khác ref_type ('makeup_absence' vs 'absence')
  try {
    await db.execute(`
        DELETE FROM hour_ledger 
        WHERE ref_type = 'absence' 
          AND created_by = 'sync'
          AND ref_id IN (
            SELECT ref_id FROM hour_ledger WHERE ref_type = 'makeup_absence'
          )
      `);
    // Chuẩn hóa toàn bộ 'makeup_absence' về 'absence'
    await db.execute(`
        UPDATE hour_ledger 
        SET ref_type = 'absence' 
        WHERE ref_type = 'makeup_absence'
      `);
  } catch (err) {
    log.debug("Chuẩn hóa ref_type hour_ledger thất bại", { error: err });
  }
  await safeMigration(
    db,
    "ALTER TABLE student_monthly_tuitions ADD COLUMN receipt_number TEXT DEFAULT NULL"
  );
  await safeMigration(
    db,
    "ALTER TABLE student_payments ADD COLUMN receipt_number TEXT DEFAULT NULL"
  );
  await safeMigration(db, "ALTER TABLE students ADD COLUMN class_id TEXT DEFAULT NULL");
  await safeMigration(db, "ALTER TABLE lessons ADD COLUMN class_id TEXT DEFAULT NULL");
  await safeMigration(db, "ALTER TABLE lessons ADD COLUMN teacher_id TEXT DEFAULT NULL");
  await safeMigration(db, "ALTER TABLE lessons ADD COLUMN teacher_notes TEXT DEFAULT ''");
  await safeMigration(db, "ALTER TABLE lessons ADD COLUMN homework TEXT DEFAULT ''");
  await safeMigration(db, "ALTER TABLE lessons ADD COLUMN rating INTEGER DEFAULT 5");
  await migrateLessonsUniqueWithKind(db);
  await safeMigration(
    db,
    "ALTER TABLE classes ADD COLUMN teacher_assignments_json TEXT DEFAULT '[]'"
  );
  await safeMigration(
    db,
    "ALTER TABLE tuition_packages ADD COLUMN original_amount INTEGER DEFAULT 1000000"
  );
  await safeMigration(
    db,
    "ALTER TABLE tuition_packages ADD COLUMN discount_type TEXT DEFAULT 'none'"
  );
  await safeMigration(
    db,
    "ALTER TABLE tuition_packages ADD COLUMN discount_value INTEGER DEFAULT 0"
  );
  await safeMigration(db, "ALTER TABLE tuition_packages ADD COLUMN benefits TEXT DEFAULT ''");
  await safeMigration(db, "ALTER TABLE system_feedbacks ADD COLUMN images_json TEXT DEFAULT '[]'");
  await safeMigration(db, "ALTER TABLE system_feedbacks ADD COLUMN assignee_id TEXT DEFAULT NULL");
  await safeMigration(
    db,
    "ALTER TABLE system_feedbacks ADD COLUMN assignee_name TEXT DEFAULT NULL"
  );
  await safeMigration(
    db,
    "ALTER TABLE system_feedbacks ADD COLUMN assigned_at DATETIME DEFAULT NULL"
  );
  await safeMigration(
    db,
    "ALTER TABLE system_feedbacks ADD COLUMN completed_at DATETIME DEFAULT NULL"
  );
  await safeMigration(db, "ALTER TABLE system_feedbacks ADD COLUMN completed_by TEXT DEFAULT NULL");
  await safeMigration(db, "ALTER TABLE sepay_transactions ADD COLUMN school_id TEXT DEFAULT NULL");
  await safeMigration(db, "ALTER TABLE sepay_transactions ADD COLUMN match_note TEXT DEFAULT ''");
  try {
    await db.execute(`
        UPDATE sepay_transactions
        SET school_id = (SELECT s.school_id FROM students s WHERE s.id = sepay_transactions.student_id)
        WHERE (school_id IS NULL OR school_id = '')
          AND student_id IN (SELECT id FROM students)
      `);
  } catch (err) {
    log.debug("Backfill school_id cho sepay_transactions thất bại", { error: err });
  }

  // Backfill student_code thật (HS01, HS02...) cho học sinh cũ chưa có mã (tránh lệch giữa VietQR & SePay webhook)
  try {
    const missingCodeRes = await db.execute(
      `SELECT id, COALESCE(NULLIF(school_id, ''), 'school-default') AS scoped_school_id
       FROM students
       WHERE student_code IS NULL OR TRIM(student_code) = ''
       ORDER BY created_at ASC, id ASC`
    );
    if (missingCodeRes.rows.length > 0) {
      const bySchool = new Map<string, string[]>();
      for (const row of missingCodeRes.rows) {
        const scId = String(row.scoped_school_id || "school-default");
        const list = bySchool.get(scId) || [];
        list.push(String(row.id));
        bySchool.set(scId, list);
      }

      for (const [scId, studentIds] of bySchool.entries()) {
        const existingRes = await db.execute({
          sql: `SELECT student_code FROM students
                WHERE COALESCE(NULLIF(school_id, ''), 'school-default') = ?
                  AND student_code IS NOT NULL AND TRIM(student_code) <> ''`,
          args: [scId],
        });
        let maxNum = 0;
        const usedCodes = new Set<string>();
        for (const r of existingRes.rows) {
          const code = String(r.student_code || "")
            .trim()
            .toUpperCase();
          if (!code) continue;
          usedCodes.add(code);
          const m = /^HS[-_]?0*(\d+)$/i.exec(code);
          if (m) {
            const n = parseInt(m[1], 10);
            if (n > maxNum) maxNum = n;
          }
        }
        for (const stId of studentIds) {
          let candidate = "";
          do {
            maxNum += 1;
            candidate = `HS${String(maxNum).padStart(2, "0")}`;
          } while (usedCodes.has(candidate));
          usedCodes.add(candidate);
          await db.execute({
            sql: "UPDATE students SET student_code = ? WHERE id = ?",
            args: [candidate, stId],
          });
        }
      }
    }
  } catch (err) {
    log.debug("Backfill student_code cho học sinh cũ thất bại", { error: err });
  }

  // 17. Zalo Inbound Messages Table (Lưu tin nhắn người dùng gửi tới Bot để lấy Chat ID tức thì theo từng cơ sở)
  await db.execute(`
      CREATE TABLE IF NOT EXISTS zalo_inbound_messages (
        id TEXT PRIMARY KEY,
        school_id TEXT DEFAULT 'school-default',
        chat_id TEXT NOT NULL,
        from_name TEXT NOT NULL,
        message_text TEXT DEFAULT '',
        received_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);
}
