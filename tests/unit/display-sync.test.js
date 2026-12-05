/**
 * Unit tests kiểm chứng các luồng đồng bộ lưu DB -> hiển thị UI & tính toán:
 *  - src/lib/tuition/upcoming.ts (`resolveStudentTeachers`: ưu tiên tên GV sống & lọc theo Thứ)
 *  - src/features/classes/components/classMetrics.ts (`parseTeacherAssignments`: fallback `teacher_id`)
 *  - src/lib/tuition/calculation.ts (phụ thu Level theo %)
 *  - src/lib/tuitionReminderTemplate.ts (hiển thị ghi chú `monthly_override.note`)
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

const { resolveStudentTeachers } = require("../../src/lib/tuition/upcoming.ts");
const { calculateStudentTuition } = require("../../src/lib/tuition/calculation.ts");
const {
  parseTeacherAssignments,
} = require("../../src/features/classes/components/classMetrics.ts");
const { buildTuitionReminderMessage } = require("../../src/lib/tuitionReminderTemplate.ts");

test("resolveStudentTeachers ưu tiên tên giáo viên mới nhất từ bảng teachers và lọc đúng theo Thứ", () => {
  const assignmentsJson = JSON.stringify([
    {
      id: "ta-1",
      teacher_id: "tc-a",
      teacher_name: "Cô Lan Cũ",
      day: "Thứ 2, Thứ 4, Thứ 6",
      start_time: "18:00",
      end_time: "20:00",
    },
    {
      id: "ta-2",
      teacher_id: "tc-b",
      teacher_name: "Thầy Minh",
      day: "Thứ 3, Thứ 5, Thứ 7",
      start_time: "18:00",
      end_time: "20:00",
    },
  ]);

  const resTueThuSat = resolveStudentTeachers(
    {
      class_id: "cls-1",
      class_teacher_assignments_json: assignmentsJson,
      registered_days: "Thứ 3, Thứ 5, Thứ 7",
      study_time_detail: "18:00 - 19:30",
      schedule_details_json: JSON.stringify([
        { day: "Thứ 3", start_time: "18:00", end_time: "19:30" },
      ]),
    },
    [
      { id: "tc-a", name: "Cô Nguyễn Thị Lan" },
      { id: "tc-b", name: "Thầy Minh Mới" },
    ]
  );

  assert.equal(resTueThuSat.primaryTeacherId, "tc-b");
  assert.equal(resTueThuSat.teacherDisplay, "Thầy Minh Mới");

  const resMon = resolveStudentTeachers(
    {
      class_id: "cls-1",
      class_teacher_assignments_json: assignmentsJson,
      schedule_details_json: JSON.stringify([
        { day: "Thứ 2", start_time: "18:00", end_time: "19:30" },
      ]),
    },
    [
      { id: "tc-a", name: "Cô Nguyễn Thị Lan" },
      { id: "tc-b", name: "Thầy Minh Mới" },
    ]
  );

  assert.equal(resMon.primaryTeacherId, "tc-a");
  assert.equal(resMon.teacherDisplay, "Cô Nguyễn Thị Lan");
});

test("parseTeacherAssignments fallback về cls.teacher_id khi teacher_assignments_json là mảng rỗng", () => {
  const assignments = parseTeacherAssignments({
    id: "cls-ai",
    school_id: "school-default",
    name: "Piano AI",
    teacher_id: "tc-1",
    teacher_name: "Cô Hoa",
    max_students: 8,
    teacher_assignments_json: "[]",
    status: "active",
  });

  assert.equal(assignments.length, 1);
  assert.equal(assignments[0].teacher_id, "tc-1");
  assert.equal(assignments[0].teacher_name, "Cô Hoa");
});

test("calculateStudentTuition tính đúng phụ thu Level theo phần trăm khi chọn gói học phí", () => {
  const result = calculateStudentTuition({
    packageAmount: 2700000,
    packageName: "Gói Quý 3 Tháng",
    levelSurcharge: 10,
    levelSurchargeType: "percent",
    levelName: "Nâng cao",
    isDiscountEnabled: 0,
    discountPercent: 0,
  });

  assert.equal(result.levelSurcharge, 270000);
  assert.equal(result.finalTuition, 2970000);
});

test("buildTuitionReminderMessage hiển thị ghi chú monthly_override.note khi không có khoản chi tiết", () => {
  const { message } = buildTuitionReminderMessage({
    month: "2026-12",
    schoolName: "Trung Tâm Test",
    student: {
      id: "stu-1",
      student_code: "HS01",
      name: "Bé An",
      phone: "0901234567",
      zalo_link: "",
      level_id: "lvl-1",
      level_name: "Nâng cao",
      level_surcharge: 100000,
      time_slot_id: "",
      duration_mode: "by_sessions",
      sessions_per_week: 2,
      hours_per_week: 3,
      registered_days: "Thứ 2, Thứ 4",
      is_discount_enabled: 0,
      discount_percent: 0,
      current_tuition: 800000,
      monthly_override: {
        id: "ovr-1",
        student_id: "stu-1",
        month: "2026-12",
        amount: 800000,
        note: "Giảm nghỉ lễ",
        items_json: "[]",
      },
    },
  });

  assert.ok(message.includes("Giảm nghỉ lễ"), "Tin nhắn phải hiển thị ghi chú điều chỉnh tháng");
  assert.ok(message.includes("+100.000"), "Tin nhắn phải hiển thị số tiền phụ thu đã quy đổi");
});
