/**
 * Unit & integration tests cho chuẩn hóa danh mục đa chi nhánh (`subject_id`, `level_id`, `tuition_package_id`)
 * và đồng bộ hiển thị giữa `StudentTable` và `StudentFormModal`:
 *  - src/server/db/migrate-school-catalog.ts (`healCrossSchoolStudentCatalogs`, `validateStudentCatalogScope`)
 *  - src/server/db/seed.ts (không tự ghi đè `tuition_package_id IS NULL` toàn hệ thống)
 *  - src/features/students/utils/studentCatalogSelection.ts (`resolveStudentFormCatalogSelection`)
 *
 * Chạy: npm test
 */

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const moduleApi = require("node:module");
const { fileURLToPath, pathToFileURL } = require("node:url");

const SRC_ROOT = path.resolve(__dirname, "../../src");

function resolveAliasPath(specifier, parentURL) {
  let base = null;
  if (specifier.startsWith("@/")) {
    base = path.join(SRC_ROOT, specifier.slice(2));
  } else if (
    (specifier.startsWith("./") || specifier.startsWith("../")) &&
    parentURL &&
    /\.(ts|tsx)$/.test(parentURL) &&
    !path.extname(specifier)
  ) {
    const parentDir = path.dirname(fileURLToPath(parentURL));
    base = path.resolve(parentDir, specifier);
  }
  if (!base) return null;
  if (fs.existsSync(base + ".ts")) return base + ".ts";
  if (fs.existsSync(base + ".tsx")) return base + ".tsx";
  if (fs.existsSync(path.join(base, "index.ts"))) return path.join(base, "index.ts");
  return null;
}

if (typeof moduleApi.registerHooks === "function") {
  moduleApi.registerHooks({
    resolve(specifier, context, nextResolve) {
      const target = resolveAliasPath(specifier, context.parentURL);
      if (target) return nextResolve(pathToFileURL(target).href, context);
      return nextResolve(specifier, context);
    },
  });
}

const { createClient } = require("@libsql/client");
const { ensureCoreSchema } = require("../../src/server/db/schema-core.ts");
const { ensureDomainSchema } = require("../../src/server/db/schema-domain.ts");
const { runDataMigrations } = require("../../src/server/db/schema-migrations.ts");
const { seedDefaults } = require("../../src/server/db/seed.ts");
const {
  healCrossSchoolStudentCatalogs,
  validateStudentCatalogScope,
} = require("../../src/server/db/migrate-school-catalog.ts");
const {
  resolveStudentFormCatalogSelection,
} = require("../../src/features/students/utils/studentCatalogSelection.ts");

async function setupMultiSchoolTestDb() {
  const db = createClient({ url: ":memory:" });
  await ensureCoreSchema(db);
  await ensureDomainSchema(db);
  await runDataMigrations(db);

  // Xóa school-default khỏi bảng schools để mô phỏng trường hợp production chỉ còn các cơ sở thật
  await db.execute("DELETE FROM schools WHERE id = 'school-default'");

  await db.execute({
    sql: "INSERT INTO schools (id, name, code, base_tuition) VALUES (?, ?, ?, ?)",
    args: ["school-hcm", "Hồng Ân", "TT-HA", 1000000],
  });
  await db.execute({
    sql: "INSERT INTO schools (id, name, code, base_tuition, parent_school_id) VALUES (?, ?, ?, ?, ?)",
    args: ["school-bt", "Hồng Ân Bến Tre", "CN-HABT", 700000, "school-hcm"],
  });

  // Danh mục ở school-hcm
  await db.execute({
    sql: "INSERT INTO subjects (id, school_id, name, color) VALUES (?, ?, ?, ?)",
    args: ["sub-hcm-piano", "school-hcm", "Piano", "indigo"],
  });
  await db.execute({
    sql: "INSERT INTO tuition_packages (id, school_id, name, amount, cycle_unit, cycle_value) VALUES (?, ?, ?, ?, 'month', 1)",
    args: ["pkg-hcm-1m", "school-hcm", "Học phí 1 tháng", 1000000],
  });

  // Danh mục mặc định seeded sẵn ở school-bt
  await db.execute({
    sql: "INSERT INTO subjects (id, school_id, name, color) VALUES (?, ?, ?, ?)",
    args: ["sub-bt-piano", "school-bt", "Piano", "indigo"],
  });
  await db.execute({
    sql: "INSERT INTO level_surcharges (id, school_id, level_name, surcharge_amount, surcharge_type, sort_order) VALUES (?, ?, ?, ?, ?, ?)",
    args: ["lvl-school-bt-1", "school-bt", "Grade 1", 0, "fixed", 1],
  });
  await db.execute({
    sql: "INSERT INTO level_surcharges (id, school_id, level_name, surcharge_amount, surcharge_type, sort_order) VALUES (?, ?, ?, ?, ?, ?)",
    args: ["lvl-school-bt-2", "school-bt", "Grade 2", 100000, "fixed", 2],
  });
  await db.execute({
    sql: "INSERT INTO tuition_packages (id, school_id, name, amount, cycle_unit, cycle_value) VALUES (?, ?, ?, ?, 'month', 1)",
    args: ["pkg-bt-organ", "school-bt", "Học phí Organ Bến Tre", 600000],
  });

  // Dữ liệu bị trỏ chéo sang school-default (level + gói 1tr) & school-hcm (subject)
  await db.execute({
    sql: "INSERT INTO level_surcharges (id, school_id, level_name, surcharge_amount, surcharge_type, sort_order) VALUES (?, 'school-default', ?, ?, ?, ?)",
    args: ["lvl-def-pianovl", "Piano VL", 0, "fixed", 1],
  });
  await db.execute({
    sql: "INSERT INTO level_surcharges (id, school_id, level_name, surcharge_amount, surcharge_type, sort_order) VALUES (?, 'school-default', ?, ?, ?, ?)",
    args: ["lvl-def-g2", "Grade 2", 10, "percent", 5],
  });
  await db.execute({
    sql: "INSERT INTO level_surcharges (id, school_id, level_name, surcharge_amount, surcharge_type, sort_order) VALUES (?, 'school-default', ?, ?, ?, ?)",
    args: ["lvl-def-g6", "Grade 6", 20, "percent", 9],
  });
  await db.execute({
    sql: "INSERT INTO tuition_packages (id, school_id, name, amount, cycle_unit, cycle_value) VALUES (?, 'school-default', ?, ?, 'month', 1)",
    args: ["pkg-def-1m", "Theo tháng", 1000000],
  });

  // Học sinh Bến Tre: trỏ chéo sang sub-hcm-piano, lvl-def-pianovl/lvl-def-g2, pkg-def-1m & pkg đã xóa
  await db.execute({
    sql: `INSERT INTO students (id, school_id, student_code, name, phone, level_id, subject_id, time_slot_id, tuition_package_id)
          VALUES (?, 'school-bt', 'HS9984', 'Phạm Vũ Âu', '0983450401', 'lvl-def-pianovl', 'sub-hcm-piano', '', 'pkg-def-1m')`,
    args: ["stu-bt-1"],
  });
  await db.execute({
    sql: `INSERT INTO students (id, school_id, student_code, name, phone, level_id, subject_id, time_slot_id, tuition_package_id)
          VALUES (?, 'school-bt', 'HS9956', 'Võ Phương Anh', '0900000001', 'lvl-def-g2', 'sub-hcm-piano', '', 'pkg-deleted-orphan')`,
    args: ["stu-bt-2"],
  });

  // Học sinh Hồng Ân HCM: giữ gói 1tr của HCM và level cũ đã xóa (orphan) -> không bị xóa hay ghi đè
  await db.execute({
    sql: `INSERT INTO students (id, school_id, student_code, name, phone, level_id, subject_id, time_slot_id, tuition_package_id)
          VALUES (?, 'school-hcm', 'HS01', 'Đặng Phúc An', '0900000002', 'lvl-hcm-legacy-orphan', 'sub-hcm-piano', '', 'pkg-hcm-1m')`,
    args: ["stu-hcm-1"],
  });

  return db;
}

test("healCrossSchoolStudentCatalogs chuẩn hóa danh mục chéo chi nhánh, bảo toàn idempotent & seedDefaults không ghi đè gói NULL", async () => {
  const db = await setupMultiSchoolTestDb();

  await healCrossSchoolStudentCatalogs(db);
  // Chạy lần 2 để kiểm tra idempotent và chạy seedDefaults() để chắc chắn gói NULL không bị ghi đè
  await healCrossSchoolStudentCatalogs(db);
  await seedDefaults(db);

  const btStudentsRes = await db.execute(
    "SELECT id, level_id, subject_id, tuition_package_id FROM students WHERE school_id = 'school-bt' ORDER BY id ASC"
  );
  assert.equal(btStudentsRes.rows.length, 2);

  const bt1 = btStudentsRes.rows[0];
  const bt2 = btStudentsRes.rows[1];

  // Subject quy về sub-bt-piano
  assert.equal(bt1.subject_id, "sub-bt-piano");
  assert.equal(bt2.subject_id, "sub-bt-piano");

  // Tuition package quy về NULL (mặc định theo giá chuẩn 700k của Bến Tre), không bị seedDefaults() ghi đè
  assert.equal(bt1.tuition_package_id, null);
  assert.equal(bt2.tuition_package_id, null);

  // Level Piano VL được copy sang school-bt; Grade 2 ở school-bt được cập nhật từ dummy 100k sang +10%
  const btLevelsRes = await db.execute(
    "SELECT id, level_name, surcharge_amount, surcharge_type FROM level_surcharges WHERE school_id = 'school-bt'"
  );
  const pianoVl = btLevelsRes.rows.find((r) => r.level_name === "Piano VL");
  const grade2 = btLevelsRes.rows.find((r) => r.level_name === "Grade 2");
  const grade6 = btLevelsRes.rows.find((r) => r.level_name === "Grade 6");

  assert.ok(pianoVl, "Piano VL phải được tự động copy về danh mục Bến Tre");
  assert.equal(bt1.level_id, pianoVl.id);
  assert.ok(grade2, "Grade 2 phải tồn tại trong Bến Tre");
  assert.equal(Number(grade2.surcharge_amount), 10);
  assert.equal(grade2.surcharge_type, "percent");
  assert.equal(bt2.level_id, grade2.id);
  assert.ok(grade6, "Grade 6 còn sót từ school-default phải được khôi phục về Bến Tre");
  assert.equal(Number(grade6.surcharge_amount), 20);
  assert.equal(grade6.surcharge_type, "percent");

  // Học sinh Hồng Ân HCM giữ nguyên gói 1tr & level cũ
  const hcmRes = await db.execute(
    "SELECT level_id, subject_id, tuition_package_id FROM students WHERE id = 'stu-hcm-1'"
  );
  assert.equal(hcmRes.rows[0].subject_id, "sub-hcm-piano");
  assert.equal(hcmRes.rows[0].tuition_package_id, "pkg-hcm-1m");
  assert.equal(hcmRes.rows[0].level_id, "lvl-hcm-legacy-orphan");

  await db.close();
});

test("validateStudentCatalogScope chặn ID chéo chi nhánh và cho phép ID cùng chi nhánh hoặc rỗng", async () => {
  const db = await setupMultiSchoolTestDb();

  const errCrossSub = await validateStudentCatalogScope(db, "school-bt", {
    subjectId: "sub-hcm-piano",
  });
  assert.ok(errCrossSub && errCrossSub.includes("Môn học"));

  const errCrossPkg = await validateStudentCatalogScope(db, "school-bt", {
    tuitionPackageId: "pkg-hcm-1m",
  });
  assert.ok(errCrossPkg && errCrossPkg.includes("Gói học phí"));

  const errCrossLvl = await validateStudentCatalogScope(db, "school-bt", {
    levelId: "lvl-def-pianovl",
  });
  assert.ok(errCrossLvl && errCrossLvl.includes("Level"));

  const okSameSchool = await validateStudentCatalogScope(db, "school-bt", {
    levelId: "lvl-school-bt-1",
    subjectId: "sub-bt-piano",
    tuitionPackageId: null,
  });
  assert.equal(okSameSchool, null);

  await db.close();
});

test("resolveStudentFormCatalogSelection đồng bộ đúng dropdown & học phí xem trước khi dữ liệu lệch danh mục", () => {
  const catalogs = {
    levels: [
      { id: "lvl-bt-1", level_name: "Grade 1", surcharge_amount: 0, surcharge_type: "fixed" },
      { id: "lvl-bt-2", level_name: "Grade 2", surcharge_amount: 100000, surcharge_type: "fixed" },
    ],
    subjects: [{ id: "sub-bt-piano", name: "Piano" }],
    tuitionPackages: [
      {
        id: "pkg-bt-organ",
        name: "Học phí Organ Bến Tre",
        amount: 600000,
        cycle_unit: "month",
        cycle_value: 1,
        is_active: 1,
      },
    ],
    classes: [{ id: "cls-bt-1", school_id: "school-bt", name: "Piano Trệt", max_students: 8 }],
  };

  // Trường hợp A: ID trỏ chéo chi nhánh (subject khớp tên, level & package chưa có trong danh mục chi nhánh)
  const crossSchoolRes = resolveStudentFormCatalogSelection(
    {
      id: "stu-1",
      name: "Phạm Vũ Âu",
      phone: "0983450401",
      zalo_link: "",
      level_id: "lvl-def-pianovl",
      level_name: "Piano VL",
      level_surcharge: 0,
      level_surcharge_raw: 0,
      level_surcharge_type: "fixed",
      subject_id: "sub-hcm-piano",
      subject_name: "Piano",
      tuition_package_id: "pkg-def-1m",
      tuition_package_name: "Theo tháng",
      tuition_base_amount: 1000000,
      time_slot_id: "",
      duration_mode: "by_sessions",
      sessions_per_week: 2,
      hours_per_week: 2,
      registered_days: "Thứ 3, Thứ 5",
      is_discount_enabled: 0,
      discount_percent: 0,
    },
    catalogs
  );

  assert.equal(crossSchoolRes.subjectId, "sub-bt-piano");
  assert.equal(crossSchoolRes.fallbackSubjectOption, null);
  assert.equal(crossSchoolRes.levelId, "lvl-def-pianovl");
  assert.equal(crossSchoolRes.fallbackLevelOption.label, "Piano VL (ngoài danh mục chi nhánh)");
  assert.equal(crossSchoolRes.tuitionPackageId, "pkg-def-1m");
  assert.equal(crossSchoolRes.fallbackPackageOption.amount, 1000000);
  assert.equal(crossSchoolRes.fallbackPackageOption.label, "Theo tháng (ngoài danh mục chi nhánh)");

  // Trường hợp B: Gói đã bị xóa hoàn toàn (orphan) & Level cũ đã bị xóa ("Chưa phân loại")
  const orphanRes = resolveStudentFormCatalogSelection(
    {
      id: "stu-2",
      name: "Bé Cũ",
      phone: "0900000000",
      zalo_link: "",
      level_id: "lvl-deleted",
      level_name: "Chưa phân loại",
      tuition_package_id: "pkg-deleted",
      time_slot_id: "",
      duration_mode: "by_sessions",
      sessions_per_week: 2,
      hours_per_week: 2,
      registered_days: "Thứ 2",
      is_discount_enabled: 0,
      discount_percent: 0,
    },
    catalogs
  );

  assert.equal(orphanRes.tuitionPackageId, "");
  assert.equal(orphanRes.fallbackPackageOption, null);
  assert.equal(orphanRes.levelId, "lvl-deleted");
  assert.equal(
    orphanRes.fallbackLevelOption.label,
    "-- Chưa phân loại (Level cũ đã xóa — chọn lại) --"
  );
});
