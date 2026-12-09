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
const {
  extractDaysFromScheduleClause,
  resolveFormScheduleEntries,
} = require("../../src/lib/scheduleDetailParser.ts");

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

test("checkClassCapacityForSchedule tự cập nhật Thứ & giờ khi người dùng đổi ô Khung giờ vào lớp (VD: T7-CN -> T4, T5 (18h-19h30))", () => {
  const fullSatStudents = Array.from({ length: 7 }, (_, i) => ({
    id: `sat-${i + 1}`,
    name: `HS Thứ 7 #${i + 1}`,
    class_id: "cls-piano",
    status: "studying",
    registered_days: "Thứ 7",
    study_time_detail: "T7 (18h-19h30)",
    schedule_details_json: JSON.stringify([
      { id: "1", day: "Thứ 7", start_time: "18:00", end_time: "19:30", hours: 1.5 },
    ]),
  }));
  const wedStudent = {
    id: "wed-1",
    name: "HS Thứ 4",
    class_id: "cls-piano",
    status: "studying",
    registered_days: "Thứ 4",
    study_time_detail: "T4 (18h-19h30)",
    schedule_details_json: JSON.stringify([
      { id: "1", day: "Thứ 4", start_time: "18:00", end_time: "19:30", hours: 1.5 },
    ]),
  };
  const allStudents = [...fullSatStudents, wedStudent];

  // Khi đang để T7, CN (18h-19h30) -> Thứ 7 đầy 7/7
  const beforeEdit = checkClassCapacityForSchedule({
    selectedClassId: "cls-piano",
    selectedDays: ["Thứ 7", "Chủ Nhật"],
    sessionTimeStr: "18:00 - 19:30",
    classes: [{ id: "cls-piano", name: "Piano Tối", max_students: 7 }],
    allStudents,
  });
  assert.equal(beforeEdit.isOverCapacity, true);
  assert.deepEqual(
    beforeEdit.dayDetails.map((d) => d.day),
    ["Thứ 7", "Chủ Nhật"]
  );

  // Người dùng sửa ô Khung giờ sang "T4, T5 (18h-19h30)" (selectedDays cũ vẫn là T7, CN)
  const afterEdit = checkClassCapacityForSchedule({
    selectedClassId: "cls-piano",
    selectedDays: ["Thứ 7", "Chủ Nhật"],
    sessionTimeStr: "T4, T5 (18h-19h30)",
    classes: [{ id: "cls-piano", name: "Piano Tối", max_students: 7 }],
    allStudents,
  });
  assert.equal(afterEdit.isOverCapacity, false);
  assert.equal(afterEdit.timeRangeDisplay, "18:00 - 19:30");
  assert.deepEqual(
    afterEdit.dayDetails.map((d) => d.day),
    ["Thứ 4", "Thứ 5"]
  );
  assert.equal(afterEdit.dayDetails[0].occupiedCount, 1);
  assert.equal(afterEdit.dayDetails[1].occupiedCount, 0);

  // Người dùng đổi tiếp sang ca 17h-18h trên T4, T5 -> không còn trùng HS Thứ 4 học 18h-19h30
  const afterShiftTime = checkClassCapacityForSchedule({
    selectedClassId: "cls-piano",
    selectedDays: ["Thứ 7", "Chủ Nhật"],
    sessionTimeStr: "T4, T5 (17h-18h)",
    classes: [{ id: "cls-piano", name: "Piano Tối", max_students: 7 }],
    allStudents,
  });
  assert.equal(afterShiftTime.timeRangeDisplay, "17:00 - 18:00");
  assert.equal(afterShiftTime.dayDetails[0].occupiedCount, 0);
  assert.equal(afterShiftTime.dayDetails[1].occupiedCount, 0);
});

test("checkClassCapacityForSchedule kiểm tra đúng khung giờ riêng theo từng ngày khi nhập nhiều mệnh đề", () => {
  const result = checkClassCapacityForSchedule({
    selectedClassId: "cls-1",
    selectedDays: ["Thứ 2", "Thứ 4"],
    sessionTimeStr: "T6 18h-19h30, T7 9h-10h30",
    classes: [{ id: "cls-1", name: "Lớp A", max_students: 5 }],
    allStudents: [
      {
        id: "st-fri-eve",
        name: "HS T6 tối",
        class_id: "cls-1",
        status: "studying",
        registered_days: "Thứ 6",
        study_time_detail: "T6 (18h-19h30)",
        schedule_details_json: "[]",
      },
      {
        id: "st-sat-eve",
        name: "HS T7 tối",
        class_id: "cls-1",
        status: "studying",
        registered_days: "Thứ 7",
        study_time_detail: "T7 (18h-19h30)",
        schedule_details_json: "[]",
      },
      {
        id: "st-sat-morn",
        name: "HS T7 sáng",
        class_id: "cls-1",
        status: "studying",
        registered_days: "Thứ 7",
        study_time_detail: "T7 (9h-10h30)",
        schedule_details_json: "[]",
      },
    ],
  });

  assert.equal(result.dayDetails.length, 2);
  const fri = result.dayDetails.find((d) => d.day === "Thứ 6");
  const sat = result.dayDetails.find((d) => d.day === "Thứ 7");
  assert.ok(fri && sat);
  assert.equal(fri.timeRangeDisplay, "18:00 - 19:30");
  assert.deepEqual(
    fri.overlappingStudents.map((s) => s.id),
    ["st-fri-eve"]
  );
  assert.equal(sat.timeRangeDisplay, "09:00 - 10:30");
  assert.deepEqual(
    sat.overlappingStudents.map((s) => s.id),
    ["st-sat-morn"]
  );
});

test("resolveFormScheduleEntries & extractDaysFromScheduleClause chuẩn hóa đầy đủ các định dạng lịch tiếng Việt", () => {
  assert.deepEqual(extractDaysFromScheduleClause("T4, T5 (18h-19h30)"), ["Thứ 4", "Thứ 5"]);
  assert.deepEqual(extractDaysFromScheduleClause("T4, 5 (18h-19h30)"), ["Thứ 4", "Thứ 5"]);
  assert.deepEqual(extractDaysFromScheduleClause("T4-5 (18h-19h30)"), ["Thứ 4", "Thứ 5"]);
  assert.deepEqual(extractDaysFromScheduleClause("Thứ 2-4-6 (17h-18h)"), [
    "Thứ 2",
    "Thứ 4",
    "Thứ 6",
  ]);
  assert.deepEqual(extractDaysFromScheduleClause("T2, T4, T7 (18h-19h30)"), [
    "Thứ 2",
    "Thứ 4",
    "Thứ 7",
  ]);
  assert.deepEqual(extractDaysFromScheduleClause("2-4-6 (17h-18h)"), ["Thứ 2", "Thứ 4", "Thứ 6"]);
  assert.deepEqual(extractDaysFromScheduleClause("T7, CN (9h-10h30)"), ["Thứ 7", "Chủ Nhật"]);
  assert.deepEqual(extractDaysFromScheduleClause("17h-18h"), []);

  // Đổi giờ không ghi Thứ -> giữ nguyên fallbackDays
  const timeOnly = resolveFormScheduleEntries({
    sessionTimeStr: "17h-18h",
    fallbackDays: ["Thứ 7", "Chủ Nhật"],
    fallbackSessionHours: 1.5,
  });
  assert.equal(timeOnly.hasExplicitDays, false);
  assert.deepEqual(timeOnly.effectiveDays, ["Thứ 7", "Chủ Nhật"]);
  assert.equal(timeOnly.totalSessions, 2);
  assert.equal(timeOnly.totalHoursPerWeek, 2);

  // Nhiều ca khác thời lượng -> tổng giờ cộng đúng theo từng buổi
  const varied = resolveFormScheduleEntries({
    sessionTimeStr: "T4 17h-18h, T7 9h-11h",
    fallbackDays: ["Thứ 2"],
    fallbackSessionHours: 1.5,
  });
  assert.equal(varied.hasExplicitDays, true);
  assert.equal(varied.isUniformTime, false);
  assert.deepEqual(varied.effectiveDays, ["Thứ 4", "Thứ 7"]);
  assert.equal(varied.totalSessions, 2);
  assert.equal(varied.totalHoursPerWeek, 3);

  // Đang gõ dở Thứ chưa gõ giờ -> vẫn cập nhật ngày hiệu lực ngay
  const daysOnly = resolveFormScheduleEntries({
    sessionTimeStr: "T4, T5",
    fallbackDays: ["Thứ 7", "Chủ Nhật"],
    fallbackSessionHours: 1.5,
  });
  assert.equal(daysOnly.hasExplicitDays, true);
  assert.deepEqual(daysOnly.effectiveDays, ["Thứ 4", "Thứ 5"]);
  assert.equal(daysOnly.timeRangeDisplay, "18:00 - 19:30");
});

test("checkClassCapacityForSchedule dùng sweep-line tính sĩ số đồng thời cực đại (không cộng dồn 17h-18h với 18h-19h30)", () => {
  const fourAt17 = Array.from({ length: 4 }, (_, i) => ({
    id: `s17-${i + 1}`,
    name: `Bé 17h #${i + 1}`,
    class_id: "cls-1",
    status: "studying",
    registered_days: "Thứ 2, Thứ 4",
    study_time_detail: "T2, T4 (17h-18h)",
    schedule_details_json: JSON.stringify([
      { id: "1", day: "Thứ 2", start_time: "17:00", end_time: "18:00", hours: 1 },
      { id: "2", day: "Thứ 4", start_time: "17:00", end_time: "18:00", hours: 1 },
    ]),
  }));
  const threeAt18 = Array.from({ length: 3 }, (_, i) => ({
    id: `s18-${i + 1}`,
    name: `Bé 18h #${i + 1}`,
    class_id: "cls-1",
    status: "studying",
    registered_days: "Thứ 2, Thứ 4",
    study_time_detail: "T2, T4 (18h-19h30)",
    schedule_details_json: JSON.stringify([
      { id: "1", day: "Thứ 2", start_time: "18:00", end_time: "19:30", hours: 1.5 },
      { id: "2", day: "Thứ 4", start_time: "18:00", end_time: "19:30", hours: 1.5 },
    ]),
  }));

  // 4 bé 17h-18h + 3 bé 18h-19h30 không bao giờ ngồi chung phòng -> đỉnh đồng thời chỉ là 4/7 (KHÔNG phải 7/7)
  const nonSimultaneous = checkClassCapacityForSchedule({
    selectedClassId: "cls-1",
    selectedDays: ["Thứ 2", "Thứ 4"],
    sessionTimeStr: "17:00 - 18:30",
    classes: [{ id: "cls-1", name: "Piano", max_students: 7 }],
    allStudents: [...fourAt17, ...threeAt18],
  });
  assert.equal(nonSimultaneous.peakOccupiedCount, 4);
  assert.equal(nonSimultaneous.isOverCapacity, false);
  assert.equal(nonSimultaneous.isBlockingOverCapacity, false);
  assert.equal(nonSimultaneous.dayDetails[0].occupiedCount, 4);
  assert.equal(nonSimultaneous.dayDetails[0].remainingSlots, 3);
  assert.equal(nonSimultaneous.dayDetails[0].overlappingStudents.length, 4);
});

test("checkClassCapacityForSchedule không khóa lưu học phí/chiết khấu khi học sinh đã ở sẵn ca đầy 7/7, nhưng vẫn chặn thêm/chuyển mới vào ca đầy", () => {
  const sevenOthers = Array.from({ length: 7 }, (_, i) => ({
    id: `other-${i + 1}`,
    name: `HS Khác #${i + 1}`,
    class_id: "cls-full",
    status: "studying",
    registered_days: "Thứ 2, Thứ 4",
    study_time_detail: "T2, T4 (17h-18h30)",
    schedule_details_json: JSON.stringify([
      { id: "1", day: "Thứ 2", start_time: "17:00", end_time: "18:30", hours: 1.5 },
      { id: "2", day: "Thứ 4", start_time: "17:00", end_time: "18:30", hours: 1.5 },
    ]),
  }));

  const currentStudent = {
    id: "st-existing",
    name: "HS Đang Sửa Chiết Khấu",
    class_id: "cls-full",
    status: "studying",
    registered_days: "Thứ 2, Thứ 4",
    study_time_detail: "T2, T4 (17h-18h30)",
    schedule_details_json: JSON.stringify([
      { id: "1", day: "Thứ 2", start_time: "17:00", end_time: "18:30", hours: 1.5 },
      { id: "2", day: "Thứ 4", start_time: "17:00", end_time: "18:30", hours: 1.5 },
    ]),
  };

  // 1. Sửa học phí/chiết khấu của HS đã ở sẵn đúng lớp & ca 17:00-18:30 -> KHÔNG khóa lưu
  const editSameSlot = checkClassCapacityForSchedule({
    selectedClassId: "cls-full",
    selectedDays: ["Thứ 2", "Thứ 4"],
    sessionTimeStr: "17:00 - 18:30",
    classes: [{ id: "cls-full", name: "Piano", max_students: 7 }],
    allStudents: [...sevenOthers, currentStudent],
    excludeStudentId: currentStudent.id,
    existingStudent: currentStudent,
  });
  assert.equal(editSameSlot.isOverCapacity, true);
  assert.equal(editSameSlot.isBlockingOverCapacity, false);
  assert.ok(editSameSlot.warningMessage?.includes("vẫn lưu được"));

  // 2. Tạo HS mới vào ca đầy 7/7 -> BẮT BUỘC chặn
  const createNewInFull = checkClassCapacityForSchedule({
    selectedClassId: "cls-full",
    selectedDays: ["Thứ 2", "Thứ 4"],
    sessionTimeStr: "17:00 - 18:30",
    classes: [{ id: "cls-full", name: "Piano", max_students: 7 }],
    allStudents: sevenOthers,
  });
  assert.equal(createNewInFull.isOverCapacity, true);
  assert.equal(createNewInFull.isBlockingOverCapacity, true);

  // 3. Chuyển HS từ Thứ 7 sang Thứ 2, Thứ 4 đang đầy 7/7 -> BẮT BUỘC chặn
  const satStudent = {
    id: "st-sat",
    name: "HS Thứ 7",
    class_id: "cls-full",
    status: "studying",
    registered_days: "Thứ 7",
    study_time_detail: "T7 (9h-10h30)",
    schedule_details_json: JSON.stringify([
      { id: "1", day: "Thứ 7", start_time: "09:00", end_time: "10:30", hours: 1.5 },
    ]),
  };
  const moveIntoFull = checkClassCapacityForSchedule({
    selectedClassId: "cls-full",
    selectedDays: ["Thứ 7"],
    sessionTimeStr: "T2, T4 (17h-18h30)",
    classes: [{ id: "cls-full", name: "Piano", max_students: 7 }],
    allStudents: [...sevenOthers, satStudent],
    excludeStudentId: satStudent.id,
    existingStudent: satStudent,
  });
  assert.equal(moveIntoFull.isBlockingOverCapacity, true);
});
