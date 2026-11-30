/**
 * Unit tests cho chuẩn hóa lịch học tiếng Việt của Trợ lý AI / Zalo:
 *  - src/lib/aiStudentSchedule.ts
 *
 * Chạy: npm test
 */

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  normalizeVietnameseDays,
  normalizeVietnameseTimeRange,
  buildAiStudentSchedule,
} = require("../../src/lib/aiStudentSchedule.ts");

test("normalizeVietnameseDays đọc chuẩn 'thứ 7, cn', '2-4-6', 'cuối tuần' và khử trùng sắp xếp thứ tự tuần", () => {
  assert.deepEqual(normalizeVietnameseDays("thứ 7, cn"), ["Thứ 7", "Chủ Nhật"]);
  assert.deepEqual(normalizeVietnameseDays("CN, T7, thứ 7"), ["Thứ 7", "Chủ Nhật"]);
  assert.deepEqual(normalizeVietnameseDays("cuối tuần"), ["Thứ 7", "Chủ Nhật"]);
  assert.deepEqual(normalizeVietnameseDays("2-4-6"), ["Thứ 2", "Thứ 4", "Thứ 6"]);
  assert.deepEqual(normalizeVietnameseDays("T3, T5, CN"), ["Thứ 3", "Thứ 5", "Chủ Nhật"]);
  assert.deepEqual(normalizeVietnameseDays("thu 7 va chu nhat"), ["Thứ 7", "Chủ Nhật"]);
  assert.deepEqual(normalizeVietnameseDays(""), ["Thứ 2", "Thứ 4", "Thứ 6"]);
});

test("normalizeVietnameseTimeRange chuẩn hóa '9h30-11h', '18h đến 19h30' và fallback an toàn khi rỗng/sai", () => {
  assert.deepEqual(normalizeVietnameseTimeRange("9h30-11h"), {
    startTime: "09:30",
    endTime: "11:00",
    hoursPerSession: 1.5,
    detail: "09:30 - 11:00",
  });

  assert.deepEqual(normalizeVietnameseTimeRange("18h đến 19h"), {
    startTime: "18:00",
    endTime: "19:00",
    hoursPerSession: 1,
    detail: "18:00 - 19:00",
  });

  assert.deepEqual(normalizeVietnameseTimeRange("09:00 - 10:30"), {
    startTime: "09:00",
    endTime: "10:30",
    hoursPerSession: 1.5,
    detail: "09:00 - 10:30",
  });

  assert.deepEqual(normalizeVietnameseTimeRange("20:00 - 18:00"), {
    startTime: "18:00",
    endTime: "19:30",
    hoursPerSession: 1.5,
    detail: "18:00 - 19:30",
  });
});

test("buildAiStudentSchedule trả về đúng ScheduleItem[] khớp StudentFormModal và wallet.ts (case Châu Nghiệp Phát)", () => {
  const result = buildAiStudentSchedule("thứ 7, cn", "9h30-11h");
  assert.deepEqual(result, {
    registeredDays: "Thứ 7, Chủ Nhật",
    studyTimeDetail: "09:30 - 11:00",
    sessionsPerWeek: 2,
    hoursPerWeek: 3,
    scheduleDetails: [
      { id: "1", day: "Thứ 7", start_time: "09:30", end_time: "11:00", hours: 1.5 },
      { id: "2", day: "Chủ Nhật", start_time: "09:30", end_time: "11:00", hours: 1.5 },
    ],
  });

  const fallback = buildAiStudentSchedule(undefined, undefined);
  assert.equal(fallback.sessionsPerWeek, 3);
  assert.equal(fallback.hoursPerWeek, 4.5);
  assert.equal(fallback.scheduleDetails.length, 3);
});
