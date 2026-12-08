/**
 * Unit tests kiểm chứng:
 *  1. Chiết khấu học phí số thập phân (33.3%) trong `calculateStudentTuition`
 *  2. Kiểm tra sĩ số ca lớp (`checkClassCapacityForSchedule`) & đối chiếu ca (`studentOverlapsShiftOnDay`)
 *     — đảm bảo học viên học `17h-18h` không bị hiện chung vào ca `18h-19h30`.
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

const { calculateStudentTuition } = require("../../src/lib/tuition/calculation.ts");
const {
  checkClassCapacityForSchedule,
  studentOverlapsShiftOnDay,
  parseExplicitTimeRangeMinutes,
} = require("../../src/lib/shiftDetection.ts");

test("calculateStudentTuition tính đúng mức chiết khấu thập phân 33.3%", () => {
  const res1m = calculateStudentTuition({
    baseTuition: 1000000,
    isDiscountEnabled: 1,
    discountPercent: 33.3,
  });
  assert.equal(res1m.discountPercent, 33.3);
  assert.equal(res1m.finalTuition, 667000);
  assert.equal(res1m.discountAmount, 333000);
  assert.ok(res1m.formulaText.includes("- 33.3%"));

  const res700k = calculateStudentTuition({
    baseTuition: 700000,
    isDiscountEnabled: 1,
    discountPercent: 33.3,
  });
  assert.equal(res700k.finalTuition, 466900);
  assert.equal(res700k.discountAmount, 233100);
});

test("checkClassCapacityForSchedule không gộp học viên 17h-18h vào ca 18h-19h30", () => {
  const result = checkClassCapacityForSchedule({
    selectedClassId: "cls-1",
    selectedDays: ["Thứ 2", "Thứ 4", "Thứ 6"],
    sessionTimeStr: "18h-19h30",
    classes: [{ id: "cls-1", name: "Lớp dưới", max_students: 6 }],
    allStudents: [
      {
        id: "st-17-json",
        name: "Bé 17h JSON",
        class_id: "cls-1",
        status: "studying",
        registered_days: "Thứ 2, Thứ 4, Thứ 6",
        study_time_detail: "17:00 - 18:00",
        schedule_details_json: JSON.stringify([
          { id: "1", day: "Thứ 2", start_time: "17:00", end_time: "18:00", hours: 1 },
          { id: "2", day: "Thứ 4", start_time: "17:00", end_time: "18:00", hours: 1 },
          { id: "3", day: "Thứ 6", start_time: "17:00", end_time: "18:00", hours: 1 },
        ]),
      },
      {
        id: "st-17-text",
        name: "Bé 17h Text",
        class_id: "cls-1",
        status: "studying",
        registered_days: "Thứ 2, Thứ 4, Thứ 6",
        study_time_detail: "T2, T4, T6 (17h-18h)",
        schedule_details_json: "[]",
      },
      {
        id: "st-1730-overlap",
        name: "Bé 17h30-19h",
        class_id: "cls-1",
        status: "studying",
        registered_days: "Thứ 2",
        study_time_detail: "17:30 - 19:00",
        schedule_details_json: JSON.stringify([
          { id: "1", day: "Thứ 2", start_time: "17:30", end_time: "19:00", hours: 1.5 },
        ]),
      },
      {
        id: "st-18-overlap",
        name: "Bé 18h-19h",
        class_id: "cls-1",
        status: "studying",
        registered_days: "Thứ 2",
        study_time_detail: "18h-19h",
        schedule_details_json: "[]",
      },
      {
        id: "st-1930-after",
        name: "Bé 19h30-20h30",
        class_id: "cls-1",
        status: "studying",
        registered_days: "Thứ 2",
        study_time_detail: "19:30 - 20:30",
        schedule_details_json: JSON.stringify([
          { id: "1", day: "Thứ 2", start_time: "19:30", end_time: "20:30", hours: 1 },
        ]),
      },
      {
        id: "st-legacy-days-only",
        name: "Bé Legacy",
        class_id: "cls-1",
        status: "studying",
        registered_days: "Thứ 2",
        study_time_detail: "",
        schedule_details_json: "[]",
      },
    ],
  });

  const mon = result.dayDetails.find((d) => d.day === "Thứ 2");
  const wed = result.dayDetails.find((d) => d.day === "Thứ 4");
  assert.ok(mon && wed);

  const monIds = mon.overlappingStudents.map((s) => s.id).sort();
  assert.deepEqual(monIds, ["st-1730-overlap", "st-18-overlap", "st-legacy-days-only"]);
  assert.equal(wed.occupiedCount, 0);
});

test("studentOverlapsShiftOnDay tách chính xác 17h-18h và 18h-19h30 cho cả dạng h và dạng HH:MM", () => {
  const st17h = {
    registered_days: "Thứ 2, Thứ 4, Thứ 6",
    study_time_detail: "T2-4-6 (17h-18h)",
    schedule_details_json: "[]",
  };
  assert.equal(studentOverlapsShiftOnDay(st17h, "Thứ 2", "18:00", "19:30"), false);
  assert.equal(studentOverlapsShiftOnDay(st17h, "Thứ 2", "17:00", "18:00"), true);

  const stMultiClause = {
    registered_days: "Thứ 6, Thứ 7",
    study_time_detail: "T6 18h-19h30, t7 9h-10h30",
    schedule_details_json: "[]",
  };
  assert.equal(studentOverlapsShiftOnDay(stMultiClause, "Thứ 6", "17:00", "18:00"), false);
  assert.equal(studentOverlapsShiftOnDay(stMultiClause, "Thứ 6", "18:00", "19:30"), true);
  assert.equal(studentOverlapsShiftOnDay(stMultiClause, "Thứ 7", "09:00", "10:30"), true);
  assert.equal(studentOverlapsShiftOnDay(stMultiClause, "Thứ 7", "18:00", "19:30"), false);

  assert.equal(parseExplicitTimeRangeMinutes("T2, T4"), null);
  assert.equal(parseExplicitTimeRangeMinutes("18h-19h30")?.display, "18:00 - 19:30");
});
