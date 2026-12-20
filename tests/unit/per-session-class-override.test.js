/**
 * Unit & real-SQLite E2E tests for Per-Session Class Override (`schedule_details_json[].class_id`):
 *  - Capacity checks (`checkClassCapacityForSchedule`, sweep-line isolation across classes)
 *  - Schedule Matrix (`buildScheduleMatrixData`), Class Metrics (`buildClassMetrics`),
 *    Daily Attendance (`buildDailyShifts`)
 *  - Real SQLite E2E: `/api/students` POST/GET, cross-school validation, `/api/classes` GET/DELETE,
 *    `/api/classes/occupancy`, `/api/teacher`, and `healStaleStudentSchedules`
 */

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const moduleApi = require("node:module");
const { fileURLToPath, pathToFileURL } = require("node:url");

const ts = require("typescript");
const v8 = require("node:v8");
const vm = require("node:vm");

v8.setFlagsFromString("--expose_gc");
const triggerGc = vm.runInNewContext("gc");

const ROOT_DIR = path.resolve(__dirname, "../..");
const SRC_ROOT = path.join(ROOT_DIR, "src");

function resolveAliasPath(specifier, parentURL) {
  if (specifier === "next/server") {
    return path.join(ROOT_DIR, "node_modules", "next", "server.js");
  }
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
    load(url, context, nextLoad) {
      if (url.startsWith("file:") && /\.(ts|tsx)$/.test(url)) {
        const filePath = fileURLToPath(url);
        if (filePath.startsWith(SRC_ROOT)) {
          const sourceText = fs.readFileSync(filePath, "utf8");
          const transpiled = ts.transpileModule(sourceText, {
            fileName: filePath,
            compilerOptions: {
              module: ts.ModuleKind.ESNext,
              target: ts.ScriptTarget.ES2022,
              jsx: ts.JsxEmit.ReactJSX,
              esModuleInterop: true,
            },
          });
          return { format: "module", source: transpiled.outputText, shortCircuit: true };
        }
      }
      return nextLoad(url, context);
    },
  });
}

const { getDb, initDb, resetDbForTesting } = require("../../src/server/db/index.ts");
const { clearDomainCache, getPwdHash } = require("../../src/lib/authHelper.ts");
const { createSchoolAdminToken, createTeacherToken } = require("../../src/lib/sessionToken.ts");
const { checkClassCapacityForSchedule } = require("../../src/lib/shiftDetection.ts");
const {
  extractPerSessionClassOverrides,
  getStudentEffectiveClassIds,
  studentAttendsClass,
} = require("../../src/lib/studentShiftMatcher.ts");
const {
  buildScheduleMatrixData,
} = require("../../src/features/schedule/components/scheduleMatrixUtils.ts");
const { buildDailyShifts } = require("../../src/features/schedule/utils/dailyAttendanceUtils.ts");
const { buildClassMetrics } = require("../../src/features/classes/components/classMetrics.ts");
const { healStaleStudentSchedules } = require("../../src/server/db/migrate-student-schedules.ts");
const { GET: studentsGet, POST: studentsPost } = require("../../src/app/api/students/route.ts");
const { GET: classesGet, DELETE: classesDelete } = require("../../src/app/api/classes/route.ts");
const { GET: occupancyGet } = require("../../src/app/api/classes/occupancy/route.ts");
const { GET: teacherGet } = require("../../src/app/api/teacher/route.ts");

async function createIsolatedDbContext() {
  const prevUrl = process.env.ADMIN_DB_URL;
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "sta-persession-test-"));
  const dbFile = path.join(tmpDir, "test.db");
  process.env.ADMIN_DB_URL = `file:${dbFile}`;
  clearDomainCache();
  await resetDbForTesting();
  await initDb();
  const ctx = {
    db: getDb(),
    async cleanup() {
      ctx.db = null;
      clearDomainCache();
      await resetDbForTesting();
      if (prevUrl === undefined) delete process.env.ADMIN_DB_URL;
      else process.env.ADMIN_DB_URL = prevUrl;
      for (let attempt = 0; attempt < 5; attempt++) {
        triggerGc();
        await new Promise((r) => setTimeout(r, 25));
        triggerGc();
        try {
          fs.rmSync(tmpDir, { recursive: true, force: true });
          break;
        } catch (err) {
          if (attempt === 4) throw err;
        }
      }
    },
  };
  return ctx;
}

const makeScheduleJson = (entries) =>
  JSON.stringify(
    entries.map((e, i) => ({
      id: String(i + 1),
      day: e.day,
      start_time: e.start || "18:00",
      end_time: e.end || "19:30",
      hours: 1.5,
      ...(e.class_id ? { class_id: e.class_id } : {}),
    }))
  );

test("Capacity check isolates per-session class overrides without double counting", () => {
  const classes = [
    { id: "cls-lower", name: "Lớp Dưới", max_students: 7 },
    { id: "cls-upper", name: "Lớp Trên", max_students: 7 },
  ];

  // 6 học sinh học cố định Lớp Dưới (T2, T4, T6 18:00-19:30)
  const lowerPeers = Array.from({ length: 6 }, (_, i) => ({
    id: `low-${i + 1}`,
    name: `Bạn Dưới ${i + 1}`,
    class_id: "cls-lower",
    status: "studying",
    registered_days: "Thứ 2, Thứ 4, Thứ 6",
    study_time_detail: "18:00 - 19:30",
    schedule_details_json: makeScheduleJson([{ day: "Thứ 2" }, { day: "Thứ 4" }, { day: "Thứ 6" }]),
  }));

  // 6 học sinh học cố định Lớp Trên vào Thứ 4 (18:00-19:30)
  const upperPeers = Array.from({ length: 6 }, (_, i) => ({
    id: `up-${i + 1}`,
    name: `Bạn Trên ${i + 1}`,
    class_id: "cls-upper",
    status: "studying",
    registered_days: "Thứ 4",
    study_time_detail: "18:00 - 19:30",
    schedule_details_json: makeScheduleJson([{ day: "Thứ 4" }]),
  }));

  // Học sinh ghép: T2, T6 học Lớp Dưới (đủ 7/7); T4 học Lớp Trên (đủ 7/7)
  const hybridStudent = {
    id: "stu-hybrid",
    name: "Bé Học Ghép",
    class_id: "cls-lower",
    status: "studying",
    registered_days: "Thứ 2, Thứ 4, Thứ 6",
    study_time_detail: "18:00 - 19:30",
    schedule_details_json: makeScheduleJson([
      { day: "Thứ 2" },
      { day: "Thứ 4", class_id: "cls-upper" },
      { day: "Thứ 6" },
    ]),
  };

  assert.deepEqual(
    extractPerSessionClassOverrides(hybridStudent.schedule_details_json, "cls-lower"),
    { "Thứ 4": "cls-upper" }
  );
  assert.deepEqual(getStudentEffectiveClassIds(hybridStudent).sort(), ["cls-lower", "cls-upper"]);
  assert.equal(studentAttendsClass(hybridStudent, "cls-upper"), true);

  const allStudents = [...lowerPeers, ...upperPeers, hybridStudent];

  // 1) Sửa học phí của chính Bé Học Ghép dù cả 2 lớp đều đang 7/7 -> KHÔNG được khóa lưu!
  const editSelfRes = checkClassCapacityForSchedule({
    selectedClassId: "cls-lower",
    sessionClassOverrides: { "Thứ 4": "cls-upper" },
    selectedDays: ["Thứ 2", "Thứ 4", "Thứ 6"],
    sessionTimeStr: "18:00 - 19:30",
    classes,
    allStudents,
    excludeStudentId: "stu-hybrid",
    existingStudent: hybridStudent,
    isScheduleUnchanged: true,
  });
  assert.equal(editSelfRes.isBlockingOverCapacity, false);
  assert.equal(editSelfRes.hasMultipleClasses, true);
  assert.equal(editSelfRes.dayDetails.find((d) => d.day === "Thứ 4")?.classId, "cls-upper");
  assert.equal(editSelfRes.dayDetails.find((d) => d.day === "Thứ 4")?.inclusiveOccupiedCount, 7);

  // 2) Học sinh mới đăng ký Thứ 4 ở Lớp Dưới -> Lớp Dưới Thứ 4 chỉ có 6/7 (vì Bé Học Ghép học Lớp Trên vào T4!)
  const newLowerWedRes = checkClassCapacityForSchedule({
    selectedClassId: "cls-lower",
    selectedDays: ["Thứ 4"],
    sessionTimeStr: "18:00 - 19:30",
    classes,
    allStudents,
  });
  assert.equal(newLowerWedRes.isBlockingOverCapacity, false);
  assert.equal(newLowerWedRes.dayDetails[0].occupiedCount, 6);
  assert.equal(newLowerWedRes.dayDetails[0].remainingSlots, 1);

  // 3) Học sinh mới đăng ký Thứ 4 ở Lớp Trên -> Lớp Trên Thứ 4 đã có 7/7 (6 bạn + Bé Học Ghép) -> BỊ CHẶN!
  const newUpperWedRes = checkClassCapacityForSchedule({
    selectedClassId: "cls-upper",
    selectedDays: ["Thứ 4"],
    sessionTimeStr: "18:00 - 19:30",
    classes,
    allStudents,
  });
  assert.equal(newUpperWedRes.isBlockingOverCapacity, true);
  assert.equal(newUpperWedRes.dayDetails[0].occupiedCount, 7);
});

test("Schedule Matrix, Class Metrics, and Daily Attendance route each day to its effective class & teacher", () => {
  const teachers = [
    { id: "tc-a", name: "Cô A" },
    { id: "tc-b", name: "Thầy B" },
  ];
  const classes = [
    {
      id: "cls-lower",
      name: "Lớp Dưới",
      max_students: 7,
      teacher_id: "tc-a",
      schedule_json: JSON.stringify([
        { day: "Thứ 2", start_time: "18:00", end_time: "19:30" },
        { day: "Thứ 4", start_time: "18:00", end_time: "19:30" },
        { day: "Thứ 6", start_time: "18:00", end_time: "19:30" },
      ]),
      teacher_assignments_json: JSON.stringify([
        { teacher_id: "tc-a", day: "Tất cả các ngày", start_time: "18:00", end_time: "19:30" },
      ]),
    },
    {
      id: "cls-upper",
      name: "Lớp Trên",
      max_students: 7,
      teacher_id: "tc-b",
      schedule_json: JSON.stringify([
        { day: "Thứ 2", start_time: "18:00", end_time: "19:30" },
        { day: "Thứ 4", start_time: "18:00", end_time: "19:30" },
        { day: "Thứ 6", start_time: "18:00", end_time: "19:30" },
      ]),
      teacher_assignments_json: JSON.stringify([
        { teacher_id: "tc-b", day: "Tất cả các ngày", start_time: "18:00", end_time: "19:30" },
      ]),
    },
  ];
  const hybridStudent = {
    id: "stu-hybrid",
    name: "Bé Học Ghép",
    phone: "0912345678",
    class_id: "cls-lower",
    class_name: "Lớp Dưới",
    status: "studying",
    registered_days: "Thứ 2, Thứ 4, Thứ 6",
    study_time_detail: "18:00 - 19:30",
    schedule_details_json: makeScheduleJson([
      { day: "Thứ 2" },
      { day: "Thứ 4", class_id: "cls-upper" },
      { day: "Thứ 6" },
    ]),
  };

  // 1) Schedule Matrix
  const matrix = buildScheduleMatrixData([hybridStudent], teachers, classes);
  assert.equal(matrix["Thứ 2"]["18h"]["tc-a"].length, 1);
  assert.equal(matrix["Thứ 2"]["18h"]["tc-a"][0].effectiveClassId, "cls-lower");
  assert.equal(matrix["Thứ 2"]["18h"]["tc-b"].length, 0);

  assert.equal(matrix["Thứ 4"]["18h"]["tc-b"].length, 1);
  assert.equal(matrix["Thứ 4"]["18h"]["tc-b"][0].effectiveClassId, "cls-upper");
  assert.equal(matrix["Thứ 4"]["18h"]["tc-b"][0].effectiveClassName, "Lớp Trên");
  assert.equal(matrix["Thứ 4"]["18h"]["tc-a"].length, 0);

  // 2) Class Metrics
  const metrics = buildClassMetrics(classes, teachers, [hybridStudent], 80);
  const lowerMetric = metrics.find((m) => m.cls.id === "cls-lower");
  const upperMetric = metrics.find((m) => m.cls.id === "cls-upper");
  assert.equal(lowerMetric.enrolledStudents.length, 1);
  assert.equal(upperMetric.enrolledStudents.length, 1);
  assert.equal(
    lowerMetric.shiftsByDay.find((d) => d.dayName === "Thứ 2").shifts[0].studentCount,
    1
  );
  assert.equal(
    lowerMetric.shiftsByDay.find((d) => d.dayName === "Thứ 4").shifts[0].studentCount,
    0
  );
  assert.equal(
    upperMetric.shiftsByDay.find((d) => d.dayName === "Thứ 2").shifts[0].studentCount,
    0
  );
  assert.equal(
    upperMetric.shiftsByDay.find((d) => d.dayName === "Thứ 4").shifts[0].studentCount,
    1
  );

  // 3) Daily Attendance
  const monShifts = buildDailyShifts({
    activeClasses: classes,
    students: [hybridStudent],
    teachers,
    dayName: "Thứ 2",
    selectedClassFilter: "all",
    lessonsByStudent: {},
    makeupsList: [],
    defaultMinutesPerSession: 90,
  });
  assert.equal(monShifts.find((s) => s.class_id === "cls-lower").rows.length, 1);
  assert.equal(monShifts.find((s) => s.class_id === "cls-upper").rows.length, 0);

  const wedShifts = buildDailyShifts({
    activeClasses: classes,
    students: [hybridStudent],
    teachers,
    dayName: "Thứ 4",
    selectedClassFilter: "all",
    lessonsByStudent: {},
    makeupsList: [],
    defaultMinutesPerSession: 90,
  });
  assert.equal(wedShifts.find((s) => s.class_id === "cls-lower").rows.length, 0);
  assert.equal(wedShifts.find((s) => s.class_id === "cls-upper").rows.length, 1);
});

test("Real-SQLite E2E: student creation, validation, occupancy, teacher portal, healer & class deletion", async () => {
  const ctx = await createIsolatedDbContext();
  try {
    const { db } = ctx;
    const schoolId = "school-override-e2e";
    const otherSchoolId = "school-other-e2e";

    await db.execute({
      sql: `INSERT INTO schools (id, name, code) VALUES (?, 'Cơ sở Test Ghép Lớp', 'OV1'), (?, 'Cơ sở Khác', 'OV2')`,
      args: [schoolId, otherSchoolId],
    });
    const adminId = "adm-override-1";
    const adminPwd = "Admin@123";
    await db.execute({
      sql: `INSERT INTO school_admins (id, school_id, username, password, full_name, is_owner, is_active)
            VALUES (?, ?, 'admin_ov', ?, 'Admin OV', 1, 1)`,
      args: [adminId, schoolId, adminPwd],
    });
    const adminToken = createSchoolAdminToken({
      adminId,
      schoolId,
      pwdHash: getPwdHash(adminPwd),
    });
    const adminHeaders = {
      Authorization: `Bearer ${adminToken}`,
      "Content-Type": "application/json",
      "x-school-id": schoolId,
    };

    const levelId = "lvl-ov-1";
    await db.execute({
      sql: `INSERT INTO level_surcharges (id, school_id, level_name, surcharge_amount, surcharge_type, sort_order)
            VALUES (?, ?, 'Cơ bản', 0, 'fixed', 1)`,
      args: [levelId, schoolId],
    });

    const tcPwd = "TeacherPass123!";
    await db.execute({
      sql: `INSERT INTO teachers (id, school_id, name, phone, password, is_active)
            VALUES ('tc-a', ?, 'Cô An', '0911000001', ?, 1),
                   ('tc-b', ?, 'Thầy Bình', '0911000002', ?, 1)`,
      args: [schoolId, tcPwd, schoolId, tcPwd],
    });

    const classScheduleJson = JSON.stringify([
      { day: "Thứ 2", start_time: "18:00", end_time: "19:30" },
      { day: "Thứ 4", start_time: "18:00", end_time: "19:30" },
      { day: "Thứ 6", start_time: "18:00", end_time: "19:30" },
    ]);
    await db.execute({
      sql: `INSERT INTO classes (id, school_id, name, code, teacher_id, max_students, schedule_json, teacher_assignments_json, status)
            VALUES ('cls-lower', ?, 'Lớp Dưới', 'LD', 'tc-a', 7, ?, ?, 'active'),
                   ('cls-upper', ?, 'Lớp Trên', 'LT', 'tc-b', 7, ?, ?, 'active'),
                   ('cls-other-school', ?, 'Lớp Khác CN', 'LK', NULL, 7, '[]', '[]', 'active')`,
      args: [
        schoolId,
        classScheduleJson,
        JSON.stringify([
          { teacher_id: "tc-a", day: "Tất cả các ngày", start_time: "18:00", end_time: "19:30" },
        ]),
        schoolId,
        classScheduleJson,
        JSON.stringify([
          { teacher_id: "tc-b", day: "Tất cả các ngày", start_time: "18:00", end_time: "19:30" },
        ]),
        otherSchoolId,
      ],
    });

    // 1) Cross-school override class_id must be rejected with 400
    const badRes = await studentsPost(
      new Request("http://localhost/api/students", {
        method: "POST",
        headers: adminHeaders,
        body: JSON.stringify({
          school_id: schoolId,
          name: "HS Cross School",
          phone: "0988000111",
          level_id: levelId,
          class_id: "cls-lower",
          registered_days: "Thứ 2, Thứ 4",
          study_time_detail: "18:00 - 19:30",
          schedule_details_json: makeScheduleJson([
            { day: "Thứ 2" },
            { day: "Thứ 4", class_id: "cls-other-school" },
          ]),
        }),
      })
    );
    assert.equal(badRes.status, 400);

    // 2) Valid hybrid student creation
    const createRes = await studentsPost(
      new Request("http://localhost/api/students", {
        method: "POST",
        headers: adminHeaders,
        body: JSON.stringify({
          school_id: schoolId,
          name: "Nguyễn Minh Khôi",
          phone: "0988000222",
          level_id: levelId,
          class_id: "cls-lower",
          sessions_per_week: 3,
          hours_per_week: 4.5,
          registered_days: "Thứ 2, Thứ 4, Thứ 6",
          study_time_detail: "18:00 - 19:30",
          schedule_details_json: makeScheduleJson([
            { day: "Thứ 2" },
            { day: "Thứ 4", class_id: "cls-upper" },
            { day: "Thứ 6" },
          ]),
        }),
      })
    );
    assert.equal(createRes.status, 200);
    const createBody = await createRes.json();
    assert.equal(createBody.success, true);
    const studentId = createBody.student_id;

    // 3) GET /api/students returns extra_class_summary and BOTH teachers
    const listRes = await studentsGet(
      new Request("http://localhost/api/students?month=2026-12", { headers: adminHeaders })
    );
    const listBody = await listRes.json();
    const stItem = listBody.data.students.find((s) => s.id === studentId);
    assert.ok(stItem);
    assert.equal(stItem.class_id, "cls-lower");
    assert.deepEqual(stItem.extra_class_ids, ["cls-upper"]);
    assert.equal(stItem.extra_class_summary[0].class_name, "Lớp Trên");
    assert.deepEqual(stItem.extra_class_summary[0].days, ["Thứ 4"]);
    assert.ok(stItem.teacher_name.includes("Cô An"));
    assert.ok(stItem.teacher_name.includes("Thầy Bình"));

    // 4) GET /api/classes counts the hybrid student in BOTH classes
    const classesRes = await classesGet(
      new Request("http://localhost/api/classes", { headers: adminHeaders })
    );
    const classesBody = await classesRes.json();
    assert.equal(classesBody.data.find((c) => c.id === "cls-lower").student_count, 1);
    assert.equal(classesBody.data.find((c) => c.id === "cls-upper").student_count, 1);

    // 5) GET /api/classes/occupancy: Mon (2026-12-21) -> Lower=1, Upper=0; Wed (2026-12-23) -> Lower=0, Upper=1
    const monOccRes = await occupancyGet(
      new Request("http://localhost/api/classes/occupancy?date=2026-12-21", {
        headers: adminHeaders,
      })
    );
    const monOcc = await monOccRes.json();
    assert.equal(monOcc.data.classes.find((c) => c.class_id === "cls-lower").student_count, 1);
    assert.equal(monOcc.data.classes.find((c) => c.class_id === "cls-upper").student_count, 0);

    const wedOccRes = await occupancyGet(
      new Request("http://localhost/api/classes/occupancy?date=2026-12-23", {
        headers: adminHeaders,
      })
    );
    const wedOcc = await wedOccRes.json();
    assert.equal(wedOcc.data.classes.find((c) => c.class_id === "cls-lower").student_count, 0);
    assert.equal(wedOcc.data.classes.find((c) => c.class_id === "cls-upper").student_count, 1);

    // 6) Teacher Portal: Cô An sees Mon & Fri (NOT Wed); Thầy Bình sees Wed (NOT Mon/Fri) + sees student in students[]
    const tcAToken = createTeacherToken({
      teacherId: "tc-a",
      schoolId,
      pwdHash: getPwdHash(tcPwd),
    });
    const tcARes = await teacherGet(
      new Request("http://localhost/api/teacher?teacher_id=me", {
        headers: { Authorization: `Bearer ${tcAToken}` },
      })
    );
    const tcABody = await tcARes.json();
    assert.equal(
      tcABody.data.weekly_schedule.find((d) => d.day === "Thứ 2").shifts[0].students.length,
      1
    );
    assert.equal(
      tcABody.data.weekly_schedule.find((d) => d.day === "Thứ 4").shifts[0].students.length,
      0
    );
    assert.equal(
      tcABody.data.weekly_schedule.find((d) => d.day === "Thứ 6").shifts[0].students.length,
      1
    );

    const tcBToken = createTeacherToken({
      teacherId: "tc-b",
      schoolId,
      pwdHash: getPwdHash(tcPwd),
    });
    const tcBRes = await teacherGet(
      new Request("http://localhost/api/teacher?teacher_id=me", {
        headers: { Authorization: `Bearer ${tcBToken}` },
      })
    );
    const tcBBody = await tcBRes.json();
    assert.equal(
      tcBBody.data.weekly_schedule.find((d) => d.day === "Thứ 2").shifts[0].students.length,
      0
    );
    assert.equal(
      tcBBody.data.weekly_schedule.find((d) => d.day === "Thứ 4").shifts[0].students.length,
      1
    );
    assert.equal(
      tcBBody.data.students.some((s) => s.id === studentId),
      true
    );

    // 7) healStaleStudentSchedules preserves per-session class_id override when rewriting stale registered_days
    await db.execute({
      sql: `UPDATE students SET study_time_detail = 'T2, T4, T6 (18h-19h30)', registered_days = 'Thứ 2' WHERE id = ?`,
      args: [studentId],
    });
    await healStaleStudentSchedules(db);
    const healedRes = await db.execute({
      sql: "SELECT schedule_details_json FROM students WHERE id = ?",
      args: [studentId],
    });
    const healedItems = JSON.parse(String(healedRes.rows[0].schedule_details_json));
    assert.equal(healedItems.find((i) => i.day === "Thứ 4").class_id, "cls-upper");

    // 8) Deleting Lớp Trên cleanly strips its class_id from schedule_details_json while preserving all 3 sessions
    const delRes = await classesDelete(
      new Request("http://localhost/api/classes?id=cls-upper", {
        method: "DELETE",
        headers: adminHeaders,
      })
    );
    assert.equal(delRes.status, 200);
    const afterDelRes = await db.execute({
      sql: "SELECT class_id, schedule_details_json FROM students WHERE id = ?",
      args: [studentId],
    });
    assert.equal(afterDelRes.rows[0].class_id, "cls-lower");
    const afterDelItems = JSON.parse(String(afterDelRes.rows[0].schedule_details_json));
    assert.equal(afterDelItems.length, 3);
    assert.equal(afterDelItems.find((i) => i.day === "Thứ 4").class_id, undefined);
  } finally {
    await ctx.cleanup();
  }
});
