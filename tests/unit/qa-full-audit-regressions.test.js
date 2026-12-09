/**
 * Regression tests cho đợt QA Audit toàn diện (Batches 1-6):
 *  - sessionToken.ts: mặc định bật strict HMAC (từ chối unsigned token khi không đặt SESSION_STRICT=off)
 *  - shiftDetection.ts: isTimeOverlap so sánh số phút (fix "9:00" vs "11:00")
 *  - studentShiftMatcher.ts: computePeakConcurrentOccupancy (sweep-line 17h-18h & 18h-19h30 không cộng dồn)
 *  - tuition/schedule.ts: parseStudyTimeToSchedule đa thứ & khung giờ
 *  - tuition/cycle.ts: parseRegisteredDaysToWeekdays nhận dạng viết tắt T2, 4, 6 / CN
 *  - tuition/upcoming.ts: resolveStudentTeachers khớp nhiều GV giao thoa phút & trả allTeacherIds
 *  - tuitionReminderTemplate.ts: nhãn số tháng nợ quá khứ không bị off-by-one
 *
 * Chạy: npm test
 */

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const moduleApi = require("node:module");
const { pathToFileURL, fileURLToPath } = require("node:url");

const SRC_ROOT = path.resolve(__dirname, "../../src");

if (typeof moduleApi.registerHooks === "function") {
  moduleApi.registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier.startsWith("@/")) {
        const base = path.join(SRC_ROOT, specifier.slice(2));
        for (const c of [base + ".ts", path.join(base, "index.ts")]) {
          if (fs.existsSync(c)) {
            return nextResolve(pathToFileURL(c).href, context);
          }
        }
      }
      if (
        (specifier.startsWith("./") || specifier.startsWith("../")) &&
        !path.extname(specifier) &&
        context.parentURL &&
        context.parentURL.startsWith("file:")
      ) {
        const base = path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier);
        for (const c of [base + ".ts", path.join(base, "index.ts")]) {
          if (fs.existsSync(c)) {
            return nextResolve(pathToFileURL(c).href, context);
          }
        }
      }
      return nextResolve(specifier, context);
    },
  });
}

const sessionToken = require("../../src/lib/sessionToken.ts");
const shiftDetection = require("../../src/lib/shiftDetection.ts");
const studentShiftMatcher = require("../../src/lib/studentShiftMatcher.ts");
const tuitionSchedule = require("../../src/lib/tuition/schedule.ts");
const tuitionCycle = require("../../src/lib/tuition/cycle.ts");
const tuitionDates = require("../../src/lib/tuition/dates.ts");
const tuitionUpcoming = require("../../src/lib/tuition/upcoming.ts");
const reminderTemplate = require("../../src/lib/tuitionReminderTemplate.ts");
const parentMakeupUtils = require("../../src/features/parent/components/parentMakeupUtils.ts");

test("sessionToken mặc định strict HMAC khi SESSION_STRICT không được thiết lập", () => {
  const prev = process.env.SESSION_STRICT;
  try {
    delete process.env.SESSION_STRICT;
    const unsignedLegacy = Buffer.from("school_admin:adm1:school-default:abc", "utf8").toString(
      "base64"
    );
    assert.equal(sessionToken.decodeSchoolAdminToken(unsignedLegacy), null);

    const signed = sessionToken.createSchoolAdminToken({
      adminId: "adm1",
      schoolId: "school-default",
      pwdHash: "abc123",
    });
    const decoded = sessionToken.decodeSchoolAdminToken(signed);
    assert.ok(decoded);
    assert.equal(decoded.signed, true);
    assert.equal(decoded.segments.length >= 5, true);
  } finally {
    if (prev === undefined) delete process.env.SESSION_STRICT;
    else process.env.SESSION_STRICT = prev;
  }
});

test("isTimeOverlap so sánh chính xác bằng số phút kể cả khi giờ không có số 0 ở đầu", () => {
  assert.equal(shiftDetection.isTimeOverlap("08:30", "11:00", "9:00", "10:30"), true);
  assert.equal(shiftDetection.isTimeOverlap("17:00", "18:00", "18:00", "19:30"), false);
  assert.equal(shiftDetection.isTimeOverlap("17:00", "18:30", "18:00", "19:30"), true);
});

test("computePeakConcurrentOccupancy tính đỉnh đồng thời sweep-line, không cộng dồn 2 ca liền kề", () => {
  const items = [
    { item: { id: "s1" }, intervals: [{ startMin: 17 * 60, endMin: 18 * 60 }] },
    { item: { id: "s2" }, intervals: [{ startMin: 17 * 60, endMin: 18 * 60 }] },
    { item: { id: "s3" }, intervals: [{ startMin: 17 * 60, endMin: 18 * 60 }] },
    { item: { id: "s4" }, intervals: [{ startMin: 18 * 60, endMin: 19 * 60 + 30 }] },
    { item: { id: "s5" }, intervals: [{ startMin: 18 * 60, endMin: 19 * 60 + 30 }] },
  ];
  assert.equal(
    studentShiftMatcher.computePeakConcurrentOccupancy(17 * 60, 20 * 60, items).peakCount,
    3
  );

  // Khi có thêm 1 HS học xuyên 17:30-19:00 -> đỉnh tại 17:30-18:00 là 4
  const withCross = [
    ...items,
    { item: { id: "s6" }, intervals: [{ startMin: 17 * 60 + 30, endMin: 19 * 60 }] },
  ];
  assert.equal(
    studentShiftMatcher.computePeakConcurrentOccupancy(17 * 60, 20 * 60, withCross).peakCount,
    4
  );
});

test("parseStudyTimeToSchedule phân tách chuẩn lịch đa thứ, đa ca và giờ chiều viết gọn", () => {
  const a = tuitionSchedule.parseStudyTimeToSchedule("T2, 4, 7 (18h-19h30)");
  assert.ok(a);
  const aItems = JSON.parse(a.schedule_details_json);
  assert.equal(a.sessions_per_week, 3);
  assert.deepEqual(
    aItems.map((x) => [x.day, x.start_time, x.end_time]),
    [
      ["Thứ 2", "18:00", "19:30"],
      ["Thứ 4", "18:00", "19:30"],
      ["Thứ 7", "18:00", "19:30"],
    ]
  );

  const b = tuitionSchedule.parseStudyTimeToSchedule("T6 18h-19h30, T7 9h-10h30");
  assert.ok(b);
  const bItems = JSON.parse(b.schedule_details_json);
  assert.equal(b.sessions_per_week, 2);
  assert.deepEqual(
    bItems.map((x) => [x.day, x.start_time, x.end_time]),
    [
      ["Thứ 6", "18:00", "19:30"],
      ["Thứ 7", "09:00", "10:30"],
    ]
  );

  const c = tuitionSchedule.parseStudyTimeToSchedule("T7 (11h-1h)");
  assert.ok(c);
  const cItems = JSON.parse(c.schedule_details_json);
  assert.equal(cItems.length, 1);
  assert.equal(cItems[0].start_time, "11:00");
  assert.equal(cItems[0].end_time, "13:00");
});

test("parseRegisteredDaysToWeekdays nhận dạng viết tắt T2, T4, 6 và CN", () => {
  assert.deepEqual(tuitionCycle.parseRegisteredDaysToWeekdays("T2, T4"), [2, 4]);
  assert.deepEqual(tuitionCycle.parseRegisteredDaysToWeekdays("Thứ 2, 4, 6"), [2, 4, 6]);
  assert.deepEqual(tuitionCycle.parseRegisteredDaysToWeekdays("T7, CN"), [7, 8]);
});

test("resolveStudentTeachers trả về đầy đủ giáo viên đứng các ca giao thoa phút và allTeacherIds", () => {
  const teachers = [
    { id: "tc-1", name: "Cô Lan" },
    { id: "tc-2", name: "Thầy Nam" },
  ];
  const assignments = JSON.stringify([
    { teacher_id: "tc-1", day: "Thứ 2", start_time: "17:00", end_time: "18:00" },
    { teacher_id: "tc-2", day: "Thứ 2", start_time: "18:00", end_time: "19:30" },
  ]);
  const res = tuitionUpcoming.resolveStudentTeachers(
    {
      class_id: "cls-1",
      class_teacher_assignments_json: assignments,
      study_time_detail: "T2 (17h30-19h)",
      registered_days: "Thứ 2",
    },
    teachers
  );
  assert.deepEqual(res.allTeacherIds, ["tc-1", "tc-2"]);
  assert.equal(res.teacherDisplay.includes("Cô Lan"), true);
  assert.equal(res.teacherDisplay.includes("Thầy Nam"), true);
});

test("buildTuitionReminderMessage hiển thị đúng số tháng nợ cũ (không off-by-one)", () => {
  const resUnpaid = reminderTemplate.buildTuitionReminderMessage({
    student: {
      id: "st-1",
      name: "Bé An",
      student_code: "HS01",
      current_tuition: 1000000,
      standard_tuition: 1000000,
      payment_status: "unpaid",
      is_overdue: true,
      unpaid_months_count: 2,
      previous_debt_amount: 1000000,
      total_tuition_due: 2000000,
    },
    month: "2026-12",
    monthFormat: "vietnamese",
    schoolName: "Trung tâm A",
  });
  assert.equal(resUnpaid.message.includes("1 tháng trước"), true);
  assert.equal(resUnpaid.message.includes("2 tháng trước"), false);

  const resPaidWithPastDebt = reminderTemplate.buildTuitionReminderMessage({
    student: {
      id: "st-2",
      name: "Bé Bình",
      student_code: "HS02",
      current_tuition: 1000000,
      standard_tuition: 1000000,
      payment_status: "paid",
      is_overdue: true,
      unpaid_months_count: 2,
      previous_debt_amount: 2000000,
      total_tuition_due: 2000000,
    },
    month: "2026-12",
    monthFormat: "vietnamese",
    schoolName: "Trung tâm A",
  });
  assert.equal(resPaidWithPastDebt.message.includes("2 tháng trước"), true);
});

test("getPackageCycleMonths quy đổi chính xác gói tháng và gói tuần (12 tuần = 3 tháng)", () => {
  assert.equal(tuitionDates.getPackageCycleMonths("month", 1), 1);
  assert.equal(tuitionDates.getPackageCycleMonths("month", 3), 3);
  assert.equal(tuitionDates.getPackageCycleMonths("week", 12), 3);
  assert.equal(tuitionDates.getPackageCycleMonths("week", 24), 6);
  assert.equal(tuitionDates.getPackageCycleMonths("week", 2), 1);
});

test("computeMakeupRangeCapacity dùng sweep-line đỉnh đồng thời, không cộng dồn 2 ca nối tiếp", () => {
  const pickedClass = {
    class_id: "cls-1",
    class_name: "Piano 1",
    subject_name: "Piano",
    max_capacity: 10,
    student_count: 6,
    remaining_slots: 4,
    is_full: false,
    shifts: [
      {
        teacher_id: "t1",
        teacher_name: "GV A",
        start_time: "17:00",
        end_time: "18:00",
        max_capacity: 10,
      },
      {
        teacher_id: "t2",
        teacher_name: "GV B",
        start_time: "18:00",
        end_time: "19:30",
        max_capacity: 10,
      },
    ],
    students_in_day: [
      { id: "a1", name: "A1", start_time: "17:00", end_time: "18:00", kind: "regular" },
      { id: "a2", name: "A2", start_time: "17:00", end_time: "18:00", kind: "regular" },
      { id: "a3", name: "A3", start_time: "17:00", end_time: "18:00", kind: "regular" },
      { id: "a4", name: "A4", start_time: "17:00", end_time: "18:00", kind: "regular" },
      { id: "a5", name: "A5", start_time: "17:00", end_time: "18:00", kind: "regular" },
      { id: "a6", name: "A6", start_time: "17:00", end_time: "18:00", kind: "regular" },
      { id: "b1", name: "B1", start_time: "18:00", end_time: "19:30", kind: "regular" },
      { id: "b2", name: "B2", start_time: "18:00", end_time: "19:30", kind: "regular" },
      { id: "b3", name: "B3", start_time: "18:00", end_time: "19:30", kind: "regular" },
      { id: "b4", name: "B4", start_time: "18:00", end_time: "19:30", kind: "regular" },
    ],
  };
  const cap = parentMakeupUtils.computeMakeupRangeCapacity(pickedClass, "17:30", "19:30");
  assert.equal(cap.overlapCount, 6);
  assert.equal(cap.remaining, 4);
  assert.equal(cap.isFull, false);
});
