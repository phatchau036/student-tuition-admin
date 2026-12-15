/**
 * Regression test suite cho đợt tổng kiểm tra lỗi vặt & mở khóa chỉnh sửa học viên lớp đầy (7/7, 8/7):
 *  1. Mở khóa chỉnh sửa học phí / chiết khấu / hồ sơ cho học viên có sẵn trong lớp đã đầy (7/7, 8/7)
 *     kể cả khi `schedule_details_json` cũ lệch `study_time_detail` hoặc trạng thái `reserved`/`dropped`.
 *  2. Vẫn chặn thêm mới học viên hoặc đổi sang ca khác đã đầy `7/7`.
 *  3. Chuẩn hóa tốc ký lịch học (`ST7`, `CT7 (2h-3h30)`, `SCN`, `18h den 19h30`) và bắt lỗi gõ sai giờ (`177h30`, `19h-18h`, `17h-25h`).
 *  4. Không tự bịa lịch Thứ 2 `18:00` cho học viên import Excel chưa xếp lịch.
 *  5. Học bổng `0 đ` trong `calculateStudentTuition`, SePay `HP.HS05.T1.2027`, chặn dán SĐT vào Zalo Chat ID,
 *     và parser lịch AI `"Thứ 6: 18:00 - 19:30"`.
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

const { checkClassCapacityForSchedule } = require("../../src/lib/shiftDetection.ts");
const {
  detectInvalidScheduleTime,
  doesScheduleDayMatch,
  resolveFormScheduleEntries,
} = require("../../src/lib/scheduleDetailParser.ts");
const {
  buildEditScheduleState,
} = require("../../src/features/students/utils/studentFormHelpers.ts");
const { calculateStudentTuition } = require("../../src/lib/tuition/calculation.ts");
const { parseStudentScheduleSlots } = require("../../src/lib/tuition/schedule.ts");
const { parseSepayTransactionPeriod } = require("../../src/lib/sepayWebhookParser.ts");
const { parseZaloChatIdInput } = require("../../src/lib/zaloBotPayload.ts");
const { normalizeVietnameseTimeRange } = require("../../src/lib/aiStudentSchedule.ts");

function makePeer(id, dayList, start, end, status = "studying") {
  return {
    id,
    name: `Học viên ${id}`,
    class_id: "cls-piano",
    status,
    registered_days: dayList.join(", "),
    study_time_detail: `${start} - ${end}`,
    sessions_per_week: dayList.length,
    hours_per_week: dayList.length * 1.5,
    schedule_details_json: JSON.stringify(
      dayList.map((d, idx) => ({
        id: String(idx + 1),
        day: d,
        start_time: start,
        end_time: end,
        hours: 1.5,
      }))
    ),
  };
}

test("Học viên đang học trong ca đầy 7/7 hoặc vượt 8/7 (kể cả stale JSON) luôn được phép sửa học phí & chiết khấu", () => {
  const classes = [{ id: "cls-piano", name: "Lớp Piano Tối", max_students: 7 }];
  const peers = Array.from({ length: 7 }, (_, i) =>
    makePeer(`peer-${i + 1}`, ["Thứ 7", "Chủ Nhật"], "18:00", "19:30")
  );

  // Học viên thứ 8 bị lệch schedule_details_json cũ (T2,T4,T6) so với study_time_detail thực tế (T7, CN 18h-19h30)
  const staleStudent = {
    id: "st-stale-8",
    name: "Bé Đang Học 8/7",
    class_id: "cls-piano",
    status: "studying",
    registered_days: "Thứ 2, Thứ 4, Thứ 6",
    study_time_detail: "T7, CN (18h-19h30)",
    sessions_per_week: 2,
    hours_per_week: 3,
    schedule_details_json: JSON.stringify([
      { id: "1", day: "Thứ 2", start_time: "18:00", end_time: "19:00", hours: 1 },
      { id: "2", day: "Thứ 4", start_time: "18:00", end_time: "19:00", hours: 1 },
      { id: "3", day: "Thứ 6", start_time: "18:00", end_time: "19:00", hours: 1 },
    ]),
  };

  const allStudents = [...peers, staleStudent];
  const initForm = buildEditScheduleState(staleStudent, []);
  const baseline = `${staleStudent.class_id}|${initForm.selectedDays.join(",")}|${initForm.fixedSessionTime}`;
  const currentKey = `${staleStudent.class_id}|${initForm.selectedDays.join(",")}|${initForm.fixedSessionTime}`;

  const check = checkClassCapacityForSchedule({
    selectedClassId: "cls-piano",
    selectedDays: initForm.selectedDays,
    sessionTimeStr: initForm.fixedSessionTime,
    fallbackSessionHours: initForm.sessionHours,
    classes,
    allStudents,
    excludeStudentId: staleStudent.id,
    isScheduleUnchanged: baseline === currentKey,
  });

  assert.ok(check);
  assert.equal(
    check.isBlockingOverCapacity,
    false,
    "Không được khóa nút Lưu khi sửa học phí/chiết khấu của học viên đã ở trong lớp đầy"
  );
  assert.equal(check.isInclusiveFull, true);
  assert.equal(check.peakInclusiveCount, 8);
});

test("Học viên vừa đủ 7/7 hiển thị sĩ số 7/7 và không chặn sửa học phí, nhưng chặn học viên MỚI thứ 8", () => {
  const classes = [{ id: "cls-piano", name: "Lớp Piano Tối", max_students: 7 }];
  const sevenStudents = Array.from({ length: 7 }, (_, i) =>
    makePeer(`st-${i + 1}`, ["Thứ 2", "Thứ 4"], "17:00", "18:30")
  );
  // Thêm 1 học viên bảo lưu và 1 học viên đã nghỉ trong cùng ca -> không được tính chiếm chỗ
  const reservedPeer = makePeer("st-res", ["Thứ 2", "Thứ 4"], "17:00", "18:30", "reserved");
  const droppedPeer = makePeer("st-drop", ["Thứ 2", "Thứ 4"], "17:00", "18:30", "dropped");
  const allStudents = [...sevenStudents, reservedPeer, droppedPeer];

  // 1. Sửa học viên đang học st-1 (7/7) -> inclusive = 7/7, KHÔNG chặn
  const editActive = checkClassCapacityForSchedule({
    selectedClassId: "cls-piano",
    selectedDays: ["Thứ 2", "Thứ 4"],
    sessionTimeStr: "17:00 - 18:30",
    fallbackSessionHours: 1.5,
    classes,
    allStudents,
    excludeStudentId: "st-1",
  });
  assert.equal(editActive.peakOccupiedCount, 6);
  assert.equal(editActive.peakInclusiveCount, 7);
  assert.equal(editActive.isInclusiveFull, true);
  assert.equal(editActive.isBlockingOverCapacity, false);

  // 2. Sửa học phí/ghi chú của học viên đang bảo lưu st-res trong ca 7/7 -> KHÔNG chặn
  const editReserved = checkClassCapacityForSchedule({
    selectedClassId: "cls-piano",
    selectedDays: ["Thứ 2", "Thứ 4"],
    sessionTimeStr: "17:00 - 18:30",
    fallbackSessionHours: 1.5,
    classes,
    allStudents,
    excludeStudentId: "st-res",
  });
  assert.equal(editReserved.isBlockingOverCapacity, false);

  // 3. Thêm học viên MỚI vào ca 7/7 -> BẮT BUỘC chặn
  const createNew = checkClassCapacityForSchedule({
    selectedClassId: "cls-piano",
    selectedDays: ["Thứ 2", "Thứ 4"],
    sessionTimeStr: "17:00 - 18:30",
    fallbackSessionHours: 1.5,
    classes,
    allStudents,
  });
  assert.equal(createNew.peakOccupiedCount, 7);
  assert.equal(createNew.isBlockingOverCapacity, true);
});

test("Parser lịch học hỗ trợ tốc ký ST7/CT7/SCN/den và bắt lỗi gõ sai giờ", () => {
  const { entries } = resolveFormScheduleEntries({
    sessionTimeStr: "ST7 (8h-9h30), CT7 (2h-3h30), SCN (9h den 10h30)",
    fallbackDays: [],
    fallbackSessionHours: 1.5,
  });
  assert.equal(entries.length, 3);
  assert.deepEqual(
    entries.map((e) => `${e.day} ${e.startTime}-${e.endTime}`),
    ["Thứ 7 08:00-09:30", "Thứ 7 14:00-15:30", "Chủ Nhật 09:00-10:30"]
  );

  assert.equal(doesScheduleDayMatch("ST7, SCN", "Thứ 7"), true);
  assert.equal(doesScheduleDayMatch("ST7, SCN", "Chủ Nhật"), true);
  assert.equal(doesScheduleDayMatch("ST7, SCN", "Thứ 6"), false);

  assert.ok(detectInvalidScheduleTime("177h30 - 19h") !== null);
  assert.ok(detectInvalidScheduleTime("19h - 18h") !== null);
  assert.ok(detectInvalidScheduleTime("17h - 25h") !== null);
  assert.equal(detectInvalidScheduleTime("T3, T5 (18h-19h30)"), null);
  assert.equal(detectInvalidScheduleTime("CT7 (2h-3h30)"), null);
});

test("Học viên import Excel chưa có lịch không bị bịa lịch Thứ 2 18:00", () => {
  const unscheduled = {
    id: "st-excel-empty",
    name: "Bé Chưa Xếp Lịch",
    registered_days: "",
    study_time_detail: "",
    schedule_details_json: "[]",
    sessions_per_week: 0,
    hours_per_week: 0,
  };
  const initForm = buildEditScheduleState(unscheduled, []);
  assert.deepEqual(initForm.selectedDays, []);
  assert.equal(initForm.fixedSessionTime, "");

  const slots = parseStudentScheduleSlots(unscheduled);
  assert.equal(slots.length, 0);
});

test("Gói học bổng 0đ, SePay có dấu chấm trước năm, Zalo Chat ID chặn SĐT và AI parser bỏ tiền tố Thứ", () => {
  const scholarship = calculateStudentTuition({
    baseTuition: 1000000,
    packageAmount: 0,
    packageName: "Học bổng 100%",
  });
  assert.equal(scholarship.finalTuition, 0);

  const sepayParsed = parseSepayTransactionPeriod({
    content: "CHUYEN KHOAN HP.HS05.T1.2027",
    transactionDate: "2026-12-15 10:00:00",
  });
  assert.equal(sepayParsed.explicit, true);
  assert.equal(sepayParsed.period, "2027-01");

  assert.equal(parseZaloChatIdInput("0901234567").ok, false);
  assert.equal(parseZaloChatIdInput("+84983450401").ok, false);
  assert.equal(parseZaloChatIdInput("246845883529197922").ok, true);
  assert.equal(parseZaloChatIdInput("246845883529197922").chatId, "246845883529197922");

  const aiRange1 = normalizeVietnameseTimeRange("Thứ 6: 18:00 - 19:30");
  assert.equal(aiRange1.startTime, "18:00");
  assert.equal(aiRange1.endTime, "19:30");

  const aiRange2 = normalizeVietnameseTimeRange("CT7 (2h-3h30)");
  assert.equal(aiRange2.startTime, "14:00");
  assert.equal(aiRange2.endTime, "15:30");
});
