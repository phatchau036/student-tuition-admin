/**
 * db/migrate-school-catalog.ts — Chuẩn hóa danh mục đa chi nhánh cho học sinh & kiểm tra phạm vi ID.
 *
 * Tự động phát hiện và đưa các liên kết `subject_id`, `level_id`, `tuition_package_id`
 * bị trỏ chéo sang cơ sở khác (`school-default` hoặc cơ sở cha) hoặc trỏ vào bản ghi đã xóa
 * về đúng phạm vi `school_id` của từng học sinh một cách idempotent.
 */
import type { Client } from "@libsql/client";
import { createLogger } from "@/lib/logger";

const log = createLogger("server/db/migrate-school-catalog");

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

async function healCrossSchoolSubjects(db: Client, activeSchoolIds: Set<string>): Promise<void> {
  const res = await db.execute(`
    SELECT DISTINCT
      s.school_id AS stu_school_id,
      s.subject_id AS old_subject_id,
      sub.id AS existing_sub_id,
      sub.school_id AS sub_school_id,
      sub.name AS sub_name,
      sub.description AS sub_desc,
      sub.color AS sub_color
    FROM students s
    LEFT JOIN subjects sub ON s.subject_id = sub.id
    WHERE s.subject_id IS NOT NULL
      AND TRIM(s.subject_id) != ''
      AND s.school_id IS NOT NULL
      AND TRIM(s.school_id) != ''
      AND (sub.id IS NULL OR sub.school_id != s.school_id)
  `);

  for (const row of res.rows) {
    const stuSchoolId = String(row.stu_school_id);
    if (!activeSchoolIds.has(stuSchoolId)) continue;
    const oldSubjectId = String(row.old_subject_id);

    if (!row.existing_sub_id) {
      await db.execute({
        sql: "UPDATE students SET subject_id = NULL WHERE school_id = ? AND subject_id = ?",
        args: [stuSchoolId, oldSubjectId],
      });
      continue;
    }

    const subName = String(row.sub_name || "").trim();
    if (!subName) {
      await db.execute({
        sql: "UPDATE students SET subject_id = NULL WHERE school_id = ? AND subject_id = ?",
        args: [stuSchoolId, oldSubjectId],
      });
      continue;
    }

    const localMatch = await db.execute({
      sql: "SELECT id FROM subjects WHERE school_id = ? AND LOWER(TRIM(name)) = LOWER(TRIM(?)) LIMIT 1",
      args: [stuSchoolId, subName],
    });

    let targetSubjectId: string;
    if (localMatch.rows.length > 0) {
      targetSubjectId = String(localMatch.rows[0].id);
    } else {
      targetSubjectId = makeId("sub-mig");
      await db.execute({
        sql: "INSERT INTO subjects (id, school_id, name, description, color, is_active) VALUES (?, ?, ?, ?, ?, 1)",
        args: [
          targetSubjectId,
          stuSchoolId,
          subName,
          String(row.sub_desc || ""),
          String(row.sub_color || "indigo"),
        ],
      });
    }

    await db.execute({
      sql: "UPDATE students SET subject_id = ? WHERE school_id = ? AND subject_id = ?",
      args: [targetSubjectId, stuSchoolId, oldSubjectId],
    });
  }
}

async function healCrossSchoolLevels(db: Client, activeSchoolIds: Set<string>): Promise<void> {
  const res = await db.execute(`
    SELECT DISTINCT
      s.school_id AS stu_school_id,
      s.level_id AS old_level_id,
      l.id AS existing_lvl_id,
      l.school_id AS lvl_school_id,
      l.level_name AS level_name,
      l.surcharge_amount AS surcharge_amount,
      l.surcharge_type AS surcharge_type,
      l.sort_order AS sort_order
    FROM students s
    LEFT JOIN level_surcharges l ON s.level_id = l.id
    WHERE s.level_id IS NOT NULL
      AND TRIM(s.level_id) != ''
      AND s.school_id IS NOT NULL
      AND TRIM(s.school_id) != ''
      AND l.id IS NOT NULL
      AND l.school_id != s.school_id
  `);

  const defaultSchoolRefOwners = new Set<string>();

  for (const row of res.rows) {
    const stuSchoolId = String(row.stu_school_id);
    if (!activeSchoolIds.has(stuSchoolId)) continue;
    const oldLevelId = String(row.old_level_id);
    const lvlSchoolId = String(row.lvl_school_id || "");
    if (lvlSchoolId === "school-default") {
      defaultSchoolRefOwners.add(stuSchoolId);
    }

    const levelName = String(row.level_name || "").trim();
    if (!levelName) continue;
    const surchargeAmount = Number(row.surcharge_amount || 0);
    const surchargeType = String(row.surcharge_type || "fixed") === "percent" ? "percent" : "fixed";
    const sortOrder = Number(row.sort_order || 0);

    const localMatch = await db.execute({
      sql: "SELECT id FROM level_surcharges WHERE school_id = ? AND LOWER(TRIM(level_name)) = LOWER(TRIM(?)) LIMIT 1",
      args: [stuSchoolId, levelName],
    });

    let targetLevelId: string;
    if (localMatch.rows.length > 0) {
      targetLevelId = String(localMatch.rows[0].id);
      const isSeededDefault =
        targetLevelId === `lvl-${stuSchoolId}-1` || targetLevelId === `lvl-${stuSchoolId}-2`;
      if (isSeededDefault) {
        const refCountRes = await db.execute({
          sql: "SELECT COUNT(*) AS c FROM students WHERE school_id = ? AND level_id = ?",
          args: [stuSchoolId, targetLevelId],
        });
        if (Number(refCountRes.rows[0]?.c || 0) === 0) {
          await db.execute({
            sql: "UPDATE level_surcharges SET surcharge_amount = ?, surcharge_type = ?, sort_order = ? WHERE id = ?",
            args: [surchargeAmount, surchargeType, sortOrder, targetLevelId],
          });
        }
      }
    } else {
      targetLevelId = makeId("lvl-mig");
      await db.execute({
        sql: "INSERT INTO level_surcharges (id, school_id, level_name, surcharge_amount, surcharge_type, sort_order) VALUES (?, ?, ?, ?, ?, ?)",
        args: [targetLevelId, stuSchoolId, levelName, surchargeAmount, surchargeType, sortOrder],
      });
    }

    await db.execute({
      sql: "UPDATE students SET level_id = ? WHERE school_id = ? AND level_id = ?",
      args: [targetLevelId, stuSchoolId, oldLevelId],
    });
  }

  // Khôi phục các Level còn nằm lại ở 'school-default' (ví dụ Grade 4/6/7) nếu 'school-default' không còn hoạt động
  // và chỉ có duy nhất 1 chi nhánh đang sở hữu bộ level từ 'school-default'.
  if (!activeSchoolIds.has("school-default") && defaultSchoolRefOwners.size === 1) {
    const ownerSchoolId = [...defaultSchoolRefOwners][0];
    const strandedRes = await db.execute({
      sql: "SELECT level_name, surcharge_amount, surcharge_type, sort_order FROM level_surcharges WHERE school_id = 'school-default' ORDER BY sort_order ASC, level_name ASC",
      args: [],
    });
    for (const row of strandedRes.rows) {
      const levelName = String(row.level_name || "").trim();
      if (!levelName) continue;
      const existsRes = await db.execute({
        sql: "SELECT id FROM level_surcharges WHERE school_id = ? AND LOWER(TRIM(level_name)) = LOWER(TRIM(?)) LIMIT 1",
        args: [ownerSchoolId, levelName],
      });
      if (existsRes.rows.length === 0) {
        const newId = makeId("lvl-mig");
        const stype = String(row.surcharge_type || "fixed") === "percent" ? "percent" : "fixed";
        await db.execute({
          sql: "INSERT INTO level_surcharges (id, school_id, level_name, surcharge_amount, surcharge_type, sort_order) VALUES (?, ?, ?, ?, ?, ?)",
          args: [
            newId,
            ownerSchoolId,
            levelName,
            Number(row.surcharge_amount || 0),
            stype,
            Number(row.sort_order || 0),
          ],
        });
      }
    }
  }
}

async function healCrossSchoolPackages(db: Client, activeSchoolIds: Set<string>): Promise<void> {
  const res = await db.execute(`
    SELECT DISTINCT
      s.school_id AS stu_school_id,
      s.tuition_package_id AS old_pkg_id,
      p.id AS existing_pkg_id,
      p.school_id AS pkg_school_id,
      p.name AS pkg_name,
      p.amount AS pkg_amount
    FROM students s
    LEFT JOIN tuition_packages p ON s.tuition_package_id = p.id
    WHERE s.tuition_package_id IS NOT NULL
      AND TRIM(s.tuition_package_id) != ''
      AND s.school_id IS NOT NULL
      AND TRIM(s.school_id) != ''
      AND (p.id IS NULL OR p.school_id != s.school_id)
  `);

  for (const row of res.rows) {
    const stuSchoolId = String(row.stu_school_id);
    if (!activeSchoolIds.has(stuSchoolId)) continue;
    const oldPkgId = String(row.old_pkg_id);

    if (!row.existing_pkg_id) {
      await db.execute({
        sql: "UPDATE students SET tuition_package_id = NULL WHERE school_id = ? AND tuition_package_id = ?",
        args: [stuSchoolId, oldPkgId],
      });
      continue;
    }

    const pkgName = String(row.pkg_name || "").trim();
    const pkgAmount = Number(row.pkg_amount || 0);
    const localMatch = pkgName
      ? await db.execute({
          sql: "SELECT id FROM tuition_packages WHERE school_id = ? AND LOWER(TRIM(name)) = LOWER(TRIM(?)) AND amount = ? LIMIT 1",
          args: [stuSchoolId, pkgName, pkgAmount],
        })
      : { rows: [] };

    if (localMatch.rows.length > 0) {
      await db.execute({
        sql: "UPDATE students SET tuition_package_id = ? WHERE school_id = ? AND tuition_package_id = ?",
        args: [String(localMatch.rows[0].id), stuSchoolId, oldPkgId],
      });
    } else {
      await db.execute({
        sql: "UPDATE students SET tuition_package_id = NULL WHERE school_id = ? AND tuition_package_id = ?",
        args: [stuSchoolId, oldPkgId],
      });
    }
  }
}

export async function healCrossSchoolStudentCatalogs(db: Client): Promise<void> {
  try {
    const schoolsRes = await db.execute("SELECT id FROM schools");
    const activeSchoolIds = new Set(schoolsRes.rows.map((r) => String(r.id)).filter(Boolean));
    if (activeSchoolIds.size === 0) return;

    await healCrossSchoolSubjects(db, activeSchoolIds);
    await healCrossSchoolLevels(db, activeSchoolIds);
    await healCrossSchoolPackages(db, activeSchoolIds);
  } catch (err) {
    log.error("Chuẩn hóa danh mục đa chi nhánh cho học sinh thất bại:", { error: err });
  }
}

/**
 * Kiểm tra các ID danh mục (`levelId`, `subjectId`, `tuitionPackageId`) được gán mới
 * có thực sự thuộc phạm vi `schoolId` của học sinh hay không. Trả về chuỗi thông báo lỗi
 * tiếng Việt nếu không hợp lệ, hoặc `null` nếu hợp lệ.
 */
export async function validateStudentCatalogScope(
  db: Client,
  schoolId: string,
  refs: {
    levelId?: string | null;
    subjectId?: string | null;
    tuitionPackageId?: string | null;
    classId?: string | null;
    teacherId?: string | null;
    scheduleDetailsJson?: string | null;
  }
): Promise<string | null> {
  const cleanSchoolId = String(schoolId || "").trim() || "school-default";

  if (refs.levelId !== undefined && refs.levelId !== null && String(refs.levelId).trim() !== "") {
    const res = await db.execute({
      sql: "SELECT id FROM level_surcharges WHERE id = ? AND school_id = ? LIMIT 1",
      args: [String(refs.levelId).trim(), cleanSchoolId],
    });
    if (res.rows.length === 0) {
      return "Level được chọn không tồn tại trong danh mục của chi nhánh hiện tại!";
    }
  }

  if (
    refs.subjectId !== undefined &&
    refs.subjectId !== null &&
    String(refs.subjectId).trim() !== ""
  ) {
    const res = await db.execute({
      sql: "SELECT id FROM subjects WHERE id = ? AND school_id = ? LIMIT 1",
      args: [String(refs.subjectId).trim(), cleanSchoolId],
    });
    if (res.rows.length === 0) {
      return "Môn học được chọn không tồn tại trong danh mục của chi nhánh hiện tại!";
    }
  }

  if (
    refs.tuitionPackageId !== undefined &&
    refs.tuitionPackageId !== null &&
    String(refs.tuitionPackageId).trim() !== ""
  ) {
    const res = await db.execute({
      sql: "SELECT id FROM tuition_packages WHERE id = ? AND school_id = ? LIMIT 1",
      args: [String(refs.tuitionPackageId).trim(), cleanSchoolId],
    });
    if (res.rows.length === 0) {
      return "Gói học phí được chọn không tồn tại trong danh mục của chi nhánh hiện tại!";
    }
  }

  if (refs.classId !== undefined && refs.classId !== null && String(refs.classId).trim() !== "") {
    const res = await db.execute({
      sql: "SELECT id FROM classes WHERE id = ? AND school_id = ? LIMIT 1",
      args: [String(refs.classId).trim(), cleanSchoolId],
    });
    if (res.rows.length === 0) {
      return "Lớp học được chọn không thuộc chi nhánh hiện tại!";
    }
  }

  if (
    refs.scheduleDetailsJson !== undefined &&
    refs.scheduleDetailsJson !== null &&
    String(refs.scheduleDetailsJson).trim() !== ""
  ) {
    try {
      const parsed = JSON.parse(String(refs.scheduleDetailsJson));
      if (Array.isArray(parsed)) {
        const extraClassIds = Array.from(
          new Set(
            parsed
              .map((it: { class_id?: unknown }) => String(it?.class_id || "").trim())
              .filter(Boolean)
          )
        );
        for (const extraCid of extraClassIds) {
          const res = await db.execute({
            sql: "SELECT id FROM classes WHERE id = ? AND school_id = ? LIMIT 1",
            args: [extraCid, cleanSchoolId],
          });
          if (res.rows.length === 0) {
            return "Lớp học ghi đè theo buổi không thuộc chi nhánh hiện tại!";
          }
        }
      }
    } catch {
      /* Bỏ qua JSON lỗi */
    }
  }

  if (
    refs.teacherId !== undefined &&
    refs.teacherId !== null &&
    String(refs.teacherId).trim() !== ""
  ) {
    const res = await db.execute({
      sql: "SELECT id FROM teachers WHERE id = ? AND school_id = ? LIMIT 1",
      args: [String(refs.teacherId).trim(), cleanSchoolId],
    });
    if (res.rows.length === 0) {
      return "Giáo viên được chọn không thuộc chi nhánh hiện tại!";
    }
  }

  return null;
}
