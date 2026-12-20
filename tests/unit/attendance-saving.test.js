/**
 * Real-DB integration & pure-helper regression tests for Phase A (M1):
 *  - Isolated Temp SQLite DB seam & resetDbForTesting() (production guard + Windows close)
 *  - All 6 R1 Attendance Bug Classes across:
 *      * src/app/api/admin/attendance/route.ts
 *      * src/app/api/teacher/route.ts
 *      * src/app/api/students/route.ts
 *      * src/app/api/makeups/route.ts
 *      * src/lib/aiToolsCoreActions.ts & src/lib/aiStudentExtraTool.ts
 *      * src/features/schedule/utils/dailyAttendanceUtils.ts
 *      * src/features/teacher/utils/teacherAttendanceUtils.ts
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
const {
  GET: adminAttendanceGet,
  POST: adminAttendancePost,
} = require("../../src/app/api/admin/attendance/route.ts");
const { GET: teacherGet, POST: teacherPost } = require("../../src/app/api/teacher/route.ts");
const { GET: studentsGet } = require("../../src/app/api/students/route.ts");
const { POST: makeupsPost } = require("../../src/app/api/makeups/route.ts");
const { resolveStudentShiftSlotOnDay } = require("../../src/server/services/teacher-attendance.ts");
const { executeAiCoreActionTool } = require("../../src/lib/aiToolsCoreActions.ts");
const { scheduleMakeupAction } = require("../../src/lib/aiStudentExtraTool.ts");
const {
  mergeDailyUserEditsAfterSave,
  parseLoadedLessons,
} = require("../../src/features/schedule/utils/dailyAttendanceUtils.ts");
const {
  bucketTeacherAttendanceForDate,
  buildTeacherAttendancePayload,
  getTeacherAttendanceRecordKey,
  markTeacherShiftSavedState,
  mergeTeacherAttendanceAfterLoad,
} = require("../../src/features/teacher/utils/teacherAttendanceUtils.ts");

function clearTestCaches() {
  clearDomainCache();
  globalThis.__aiPendingConfirmations = undefined;
  globalThis.__zaloAdminHistory = undefined;
  globalThis.__zaloInboundDedupe = undefined;
  globalThis.__zaloBotPollers = undefined;
}

async function createIsolatedDbContext() {
  const prevUrl = process.env.ADMIN_DB_URL;
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "sta-m1-test-"));
  const dbFile = path.join(tmpDir, "test.db");
  process.env.ADMIN_DB_URL = `file:${dbFile}`;
  clearTestCaches();
  await resetDbForTesting();
  await initDb();
  const ctx = {
    db: getDb(),
    tmpDir,
    dbFile,
    async cleanup() {
      ctx.db = null;
      clearTestCaches();
      await resetDbForTesting();
      if (prevUrl === undefined) {
        delete process.env.ADMIN_DB_URL;
      } else {
        process.env.ADMIN_DB_URL = prevUrl;
      }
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

async function seedAdminContext(
  db,
  {
    schoolId = "school-default",
    adminId = "adm-test",
    permissions = ["*"],
    isOwner = 1,
    roleId = null,
  } = {}
) {
  const pwd = "TestPassword123!";
  if (roleId && permissions && isOwner === 0) {
    await db.execute({
      sql: `INSERT OR REPLACE INTO admin_roles (id, school_id, name, permissions_json) VALUES (?, ?, ?, ?)`,
      args: [roleId, schoolId, "Attendance Staff", JSON.stringify(permissions)],
    });
  }
  await db.execute({
    sql: `INSERT OR REPLACE INTO school_admins (id, school_id, username, password, full_name, role_id, is_owner, is_active)
          VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
    args: [adminId, schoolId, `user_${adminId}`, pwd, "Test Admin", roleId, isOwner],
  });
  const token = createSchoolAdminToken({
    adminId,
    schoolId,
    pwdHash: getPwdHash(pwd),
  });
  return {
    token,
    headers(extra = {}) {
      return {
        Authorization: `Bearer ${token}`,
        "x-school-id": schoolId,
        ...extra,
      };
    },
  };
}

async function seedTeacherContext(
  db,
  {
    teacherId = "tc-test-1",
    schoolId = "school-default",
    name = "GV Test",
    phone = "0901234001",
  } = {}
) {
  const pwd = "TeacherPass123!";
  await db.execute({
    sql: `INSERT OR REPLACE INTO teachers (id, school_id, name, phone, password, is_active)
          VALUES (?, ?, ?, ?, ?, 1)`,
    args: [teacherId, schoolId, name, phone, pwd],
  });
  const token = createTeacherToken({
    teacherId,
    schoolId,
    pwdHash: getPwdHash(pwd),
  });
  return {
    teacherId,
    token,
    headers(extra = {}) {
      return {
        Authorization: `Bearer ${token}`,
        ...extra,
      };
    },
  };
}

async function seedStudent(
  db,
  {
    id,
    schoolId = "school-default",
    name = "Hoc Vien Test",
    phone = "0901112233",
    studentCode = "HS-T1",
    classId = null,
    teacherId = null,
    status = "studying",
    registeredDays = "Thứ 2",
    studyTimeDetail = "18:00 - 19:30",
    scheduleDetailsJson = JSON.stringify([
      { day: "Thứ 2", start_time: "18:00", end_time: "19:30" },
    ]),
  } = {}
) {
  await db.execute({
    sql: `INSERT OR REPLACE INTO students (
            id, school_id, name, phone, student_code, level_id, time_slot_id,
            class_id, teacher_id, status, registered_days, study_time_detail, schedule_details_json
          ) VALUES (?, ?, ?, ?, ?, 'lvl-1', 'slot-1', ?, ?, ?, ?, ?, ?)`,
    args: [
      id,
      schoolId,
      name,
      phone,
      studentCode,
      classId,
      teacherId,
      status,
      registeredDays,
      studyTimeDetail,
      scheduleDetailsJson,
    ],
  });
}

// =====================================================================
// §3.1.1 — Isolated DB Seam & Production Guard
// =====================================================================
test("DB test seam: ADMIN_DB_URL isolates temp DB, resetDbForTesting guards production and unlocks file on Windows", async () => {
  const ctx = await createIsolatedDbContext();
  try {
    assert.ok(fs.existsSync(ctx.dbFile), "Temp SQLite file should exist via ADMIN_DB_URL");

    // Production guard check
    const prevNodeEnv = process.env.NODE_ENV;
    const prevDbUrl = process.env.ADMIN_DB_URL;
    try {
      process.env.NODE_ENV = "production";
      delete process.env.ADMIN_DB_URL;
      await assert.rejects(() => resetDbForTesting(), /production/i);
    } finally {
      if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = prevNodeEnv;
      process.env.ADMIN_DB_URL = prevDbUrl;
    }

    // Write a row, verify isolation & reset
    await ctx.db.execute({
      sql: `INSERT INTO students (id, school_id, name, phone, level_id, time_slot_id) VALUES (?, 'school-default', 'Isolation Check', '0901000001', 'lvl-1', 'slot-1')`,
      args: ["stu-isolation-only"],
    });
    const res = await ctx.db.execute({
      sql: "SELECT id FROM students WHERE id = ?",
      args: ["stu-isolation-only"],
    });
    assert.equal(res.rows.length, 1);
  } finally {
    await ctx.cleanup();
    assert.equal(
      fs.existsSync(ctx.tmpDir),
      false,
      "Temp DB dir must be cleanly removable after resetDbForTesting()"
    );
  }
});

// =====================================================================
// Bug 1 — lessons.id PK Collision (Shared 8-char prefix)
// =====================================================================
test("Bug 1: Multiple students sharing 8-char ID prefix save simultaneously without PK collision across Admin, Teacher, AI, and Makeups", async () => {
  const ctx = await createIsolatedDbContext();
  try {
    const admin = await seedAdminContext(ctx.db);
    const teacher = await seedTeacherContext(ctx.db, { teacherId: "tc-b1" });

    const s1 = "stu-17950000-alpha1";
    const s2 = "stu-17950000-beta22";
    const targetDate = "2026-12-21"; // Thứ 2

    await seedStudent(ctx.db, {
      id: s1,
      name: "Be A",
      studentCode: "HS101",
      teacherId: teacher.teacherId,
    });
    await seedStudent(ctx.db, {
      id: s2,
      name: "Be B",
      studentCode: "HS102",
      teacherId: teacher.teacherId,
    });

    // 1. Admin attendance batch save
    const adminRes = await adminAttendancePost(
      new Request("http://localhost/api/admin/attendance", {
        method: "POST",
        headers: admin.headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          date: targetDate,
          records: [
            { student_id: s1, start_time: "18:00", planned_minutes: 90, status: "attended" },
            { student_id: s2, start_time: "18:00", planned_minutes: 90, status: "attended" },
          ],
        }),
      })
    );
    assert.equal(adminRes.status, 200);
    const adminJson = await adminRes.json();
    assert.equal(adminJson.success, true);
    assert.equal(adminJson.saved_count, 2);

    // 2. Teacher attendance batch save on next Monday
    const teacherDate = "2026-12-28";
    const teacherRes = await teacherPost(
      new Request("http://localhost/api/teacher", {
        method: "POST",
        headers: teacher.headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          action: "save_attendance",
          date: teacherDate,
          records: [
            { student_id: s1, start_time: "18:00", planned_minutes: 90, status: "attended" },
            {
              student_id: s2,
              start_time: "18:00",
              planned_minutes: 90,
              status: "absent_unexcused",
            },
          ],
        }),
      })
    );
    assert.equal(teacherRes.status, 200);
    const teacherJson = await teacherRes.json();
    assert.equal(teacherJson.success, true);
    assert.equal(teacherJson.saved_count, 2);

    // 3. AI mark_attendance_action for both students on another Monday
    const aiDate = "2027-01-04";
    const ai1 = await executeAiCoreActionTool(
      "mark_attendance_action",
      { student_name_or_code: "HS101", status: "attended", date: aiDate, start_time: "18:00" },
      "school-default"
    );
    const ai2 = await executeAiCoreActionTool(
      "mark_attendance_action",
      { student_name_or_code: "HS102", status: "attended", date: aiDate, start_time: "18:00" },
      "school-default"
    );
    assert.equal(ai1.success, true);
    assert.equal(ai2.success, true);

    // 4. Makeups report_absence + AI schedule_makeup_action for both students at same makeup slot
    const abs1 = await makeupsPost(
      new Request("http://localhost/api/makeups", {
        method: "POST",
        headers: admin.headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          action: "report_absence",
          student_id: s1,
          absence_date: "2027-01-11",
          absence_start_time: "18:00",
        }),
      })
    );
    const abs2 = await makeupsPost(
      new Request("http://localhost/api/makeups", {
        method: "POST",
        headers: admin.headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          action: "report_absence",
          student_id: s2,
          absence_date: "2027-01-11",
          absence_start_time: "18:00",
        }),
      })
    );
    assert.equal(abs1.status, 200);
    assert.equal(abs2.status, 200);

    const mkAi1 = await scheduleMakeupAction("school-default", {
      student_name_or_code: "HS101",
      makeup_date: "2027-01-15",
      makeup_time: "19:30 - 21:00",
    });
    const mkAi2 = await scheduleMakeupAction("school-default", {
      student_name_or_code: "HS102",
      makeup_date: "2027-01-15",
      makeup_time: "19:30 - 21:00",
    });
    assert.equal(mkAi1.success, true);
    assert.equal(mkAi2.success, true);

    const lessonsCount = await ctx.db.execute("SELECT COUNT(*) as c FROM lessons");
    assert.equal(Number(lessonsCount.rows[0].c), 10);
  } finally {
    await ctx.cleanup();
  }
});

// =====================================================================
// Bug 2 — Makeup lesson_id Collision, Re-Query Back-Link & Stale Undo
// =====================================================================
test("Bug 2: Makeup lesson_id back-links authoritative ID on conflict, recovers stale lesson_id, and cleans legacy ref_type='makeup' on undo", async () => {
  const ctx = await createIsolatedDbContext();
  try {
    const admin = await seedAdminContext(ctx.db);
    const teacher = await seedTeacherContext(ctx.db, { teacherId: "tc-b2" });
    const sid = "stu-makeup-backlink-1";
    const mkDate = "2026-12-23";
    await seedStudent(ctx.db, {
      id: sid,
      name: "Be Bu",
      studentCode: "HS201",
      teacherId: teacher.teacherId,
    });

    // Pre-existing makeup lesson with a custom ID at (sid, mkDate, 18:00)
    const preexistingLessonId = "les-preexisting-custom-id";
    await ctx.db.execute({
      sql: `INSERT INTO lessons (id, student_id, date, start_time, planned_minutes, kind, status)
            VALUES (?, ?, ?, '18:00', 90, 'makeup', 'cancelled')`,
      args: [preexistingLessonId, sid, mkDate],
    });

    // Credit wallet via pending makeup
    const mkId = "mk-b2-1";
    await ctx.db.execute({
      sql: `INSERT INTO makeup_classes (id, student_id, student_name, student_phone, absence_date, absence_minutes, status)
            VALUES (?, ?, 'Be Bu', '0901112233', '2026-12-21', 90, 'pending')`,
      args: [mkId, sid],
    });
    await ctx.db.execute({
      sql: `INSERT INTO hour_ledger (id, student_id, type, minutes, ref_type, ref_id, note)
            VALUES ('lg-b2-ref', ?, 'REFUND', 90, 'absence', ?, 'Credit')`,
      args: [sid, mkId],
    });

    // AI schedule_makeup_action hits ON CONFLICT(student_id, date, start_time, kind) and MUST re-query & persist preexistingLessonId
    const schRes = await scheduleMakeupAction("school-default", {
      student_name_or_code: "HS201",
      makeup_date: mkDate,
      makeup_time: "18:00 - 19:30",
    });
    assert.equal(schRes.success, true);
    assert.equal(schRes.data.lesson_id, preexistingLessonId);

    const mkAfterSch = await ctx.db.execute({
      sql: "SELECT lesson_id FROM makeup_classes WHERE id = ?",
      args: [mkId],
    });
    assert.equal(String(mkAfterSch.rows[0].lesson_id), preexistingLessonId);

    // Admin marks makeup attended even if start_time passed differs from preexisting lesson's start_time (no PK collision!)
    const adminMark = await adminAttendancePost(
      new Request("http://localhost/api/admin/attendance", {
        method: "POST",
        headers: admin.headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          date: mkDate,
          records: [
            {
              student_id: sid,
              start_time: "18:15",
              planned_minutes: 90,
              status: "attended",
              is_makeup: true,
              makeup_id: mkId,
            },
          ],
        }),
      })
    );
    assert.equal(adminMark.status, 200);

    // Simulate stale lesson_id (lesson deleted) + legacy ref_type='makeup' on hour_ledger, then teacher recovers & undoes
    await ctx.db.execute({ sql: "DELETE FROM lessons WHERE id = ?", args: [preexistingLessonId] });
    await ctx.db.execute({
      sql: "UPDATE hour_ledger SET ref_type = 'makeup' WHERE ref_id = ? AND ref_type = 'makeup_completed'",
      args: [mkId],
    });

    // Teacher saves makeup as attended -> stale lesson_id must recover and back-link new lesson_id
    const tAttend = await teacherPost(
      new Request("http://localhost/api/teacher", {
        method: "POST",
        headers: teacher.headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          action: "save_attendance",
          date: mkDate,
          records: [
            {
              student_id: sid,
              start_time: "18:00",
              planned_minutes: 90,
              status: "attended",
              is_makeup: true,
              makeup_id: mkId,
            },
          ],
        }),
      })
    );
    assert.equal(tAttend.status, 200);
    const mkAfterRecover = await ctx.db.execute({
      sql: "SELECT lesson_id FROM makeup_classes WHERE id = ?",
      args: [mkId],
    });
    const newLessonId = String(mkAfterRecover.rows[0].lesson_id || "");
    assert.ok(
      newLessonId && newLessonId !== preexistingLessonId,
      "Must back-link newly persisted lessons.id"
    );

    // Teacher undoes makeup (absent_unexcused) -> reverts makeup_classes to 'scheduled' and deletes legacy ref_type='makeup' ledger
    const tUndo = await teacherPost(
      new Request("http://localhost/api/teacher", {
        method: "POST",
        headers: teacher.headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          action: "save_attendance",
          date: mkDate,
          records: [
            {
              student_id: sid,
              start_time: "18:00",
              planned_minutes: 90,
              status: "absent_unexcused",
              is_makeup: true,
              makeup_id: mkId,
            },
          ],
        }),
      })
    );
    assert.equal(tUndo.status, 200);
    const mkReverted = await ctx.db.execute({
      sql: "SELECT status FROM makeup_classes WHERE id = ?",
      args: [mkId],
    });
    assert.equal(String(mkReverted.rows[0].status), "scheduled");
    const consumeLedgers = await ctx.db.execute({
      sql: "SELECT id FROM hour_ledger WHERE ref_id = ? AND ref_type IN ('makeup_completed', 'makeup')",
      args: [mkId],
    });
    assert.equal(
      consumeLedgers.rows.length,
      0,
      "Undo must remove both makeup_completed and legacy makeup ledger rows"
    );
  } finally {
    await ctx.cleanup();
  }
});

// =====================================================================
// Bug 3 — Same-day Multi-Shift Regular & absent_excused Collision
// =====================================================================
test("Bug 3: Multi-shift same day keeps separate regular lessons, separate absent_excused makeups, and scoped revert", async () => {
  const ctx = await createIsolatedDbContext();
  try {
    const admin = await seedAdminContext(ctx.db);
    const teacher = await seedTeacherContext(ctx.db, { teacherId: "tc-b3" });

    const sid = "stu-multishift-1";
    const multiSchedule = JSON.stringify([
      { day: "Thứ 2", start_time: "09:00", end_time: "10:30" },
      { day: "Thứ 2", start_time: "18:00", end_time: "19:30" },
    ]);
    await seedStudent(ctx.db, {
      id: sid,
      name: "Be 2 Ca",
      studentCode: "HS301",
      teacherId: teacher.teacherId,
      registeredDays: "Thứ 2",
      studyTimeDetail: "09:00 - 10:30, 18:00 - 19:30",
      scheduleDetailsJson: multiSchedule,
    });

    // resolveStudentShiftSlotOnDay must match the requested fallbackShiftStart
    const slotEvening = resolveStudentShiftSlotOnDay(
      { schedule_details_json: multiSchedule },
      "Thứ 2",
      "18:00",
      90
    );
    assert.equal(slotEvening.start_time, "18:00");
    assert.equal(slotEvening.planned_minutes, 90);

    const targetDate = "2026-12-21"; // Thứ 2
    // Mark shift 1 (09:00) absent_excused via Teacher portal
    const res1 = await teacherPost(
      new Request("http://localhost/api/teacher", {
        method: "POST",
        headers: teacher.headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          action: "save_attendance",
          date: targetDate,
          records: [
            { student_id: sid, start_time: "09:00", planned_minutes: 90, status: "absent_excused" },
          ],
        }),
      })
    );
    assert.equal(res1.status, 200);

    // Mark shift 2 (18:00) absent_excused via Admin portal
    const res2 = await adminAttendancePost(
      new Request("http://localhost/api/admin/attendance", {
        method: "POST",
        headers: admin.headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          date: targetDate,
          records: [
            { student_id: sid, start_time: "18:00", planned_minutes: 90, status: "absent_excused" },
          ],
        }),
      })
    );
    assert.equal(res2.status, 200);

    const lessonsAfterBoth = await ctx.db.execute({
      sql: "SELECT start_time, status FROM lessons WHERE student_id = ? AND date = ? ORDER BY start_time ASC",
      args: [sid, targetDate],
    });
    assert.equal(
      lessonsAfterBoth.rows.length,
      2,
      "Both shifts on same day must persist independently"
    );
    assert.equal(String(lessonsAfterBoth.rows[0].start_time), "09:00");
    assert.equal(String(lessonsAfterBoth.rows[1].start_time), "18:00");

    const mksAfterBoth = await ctx.db.execute({
      sql: "SELECT id, absence_start_time FROM makeup_classes WHERE student_id = ? AND absence_date = ? ORDER BY absence_start_time ASC",
      args: [sid, targetDate],
    });
    assert.equal(
      mksAfterBoth.rows.length,
      2,
      "Each absent_excused shift must create its own pending makeup"
    );
    assert.equal(String(mksAfterBoth.rows[0].absence_start_time), "09:00");
    assert.equal(String(mksAfterBoth.rows[1].absence_start_time), "18:00");

    // Revert shift 1 (09:00) to attended via AI tool -> shift 2 (18:00) makeup & ledger must remain untouched!
    const aiRevert = await executeAiCoreActionTool(
      "mark_attendance_action",
      { student_name_or_code: "HS301", status: "attended", date: targetDate, start_time: "09:00" },
      "school-default"
    );
    assert.equal(aiRevert.success, true);

    const remainingMks = await ctx.db.execute({
      sql: "SELECT id, absence_start_time FROM makeup_classes WHERE student_id = ? AND absence_date = ?",
      args: [sid, targetDate],
    });
    assert.equal(remainingMks.rows.length, 1);
    assert.equal(String(remainingMks.rows[0].absence_start_time), "18:00");

    const remainingLedgers = await ctx.db.execute({
      sql: "SELECT ref_id FROM hour_ledger WHERE student_id = ? AND ref_type = 'absence'",
      args: [sid],
    });
    assert.equal(remainingLedgers.rows.length, 1);
    assert.equal(String(remainingLedgers.rows[0].ref_id), String(remainingMks.rows[0].id));

    // Legacy NULL absence_start_time fallback: works when no time-matched row exists, ignored when time-matched exists
    const legSid = "stu-legacy-abs-null";
    await seedStudent(ctx.db, {
      id: legSid,
      name: "Legacy Abs",
      studentCode: "HS302",
      teacherId: teacher.teacherId,
    });
    await ctx.db.execute({
      sql: `INSERT INTO makeup_classes (id, student_id, student_name, student_phone, absence_date, absence_start_time, absence_minutes, status)
            VALUES ('mk-leg-null', ?, 'Legacy Abs', '0901112233', ?, NULL, 90, 'pending')`,
      args: [legSid, targetDate],
    });
    await ctx.db.execute({
      sql: `INSERT INTO hour_ledger (id, student_id, type, minutes, ref_type, ref_id, note)
            VALUES ('lg-leg-null', ?, 'REFUND', 90, 'absence', 'mk-leg-null', 'Legacy')`,
      args: [legSid],
    });
    // Saving absent_excused at 18:00 when only a legacy NULL row exists should NOT duplicate it
    await adminAttendancePost(
      new Request("http://localhost/api/admin/attendance", {
        method: "POST",
        headers: admin.headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          date: targetDate,
          records: [
            {
              student_id: legSid,
              start_time: "18:00",
              planned_minutes: 90,
              status: "absent_excused",
            },
          ],
        }),
      })
    );
    const legCount = await ctx.db.execute({
      sql: "SELECT COUNT(*) as c FROM makeup_classes WHERE student_id = ? AND absence_date = ?",
      args: [legSid, targetDate],
    });
    assert.equal(
      Number(legCount.rows[0].c),
      1,
      "Legacy NULL absence_start_time should prevent duplicate when no time-matched row exists"
    );

    // Reverting 18:00 to attended should clean up the legacy NULL row when no time-matched row exists
    await adminAttendancePost(
      new Request("http://localhost/api/admin/attendance", {
        method: "POST",
        headers: admin.headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          date: targetDate,
          records: [
            { student_id: legSid, start_time: "18:00", planned_minutes: 90, status: "attended" },
          ],
        }),
      })
    );
    const legAfterRevert = await ctx.db.execute({
      sql: "SELECT COUNT(*) as c FROM makeup_classes WHERE student_id = ? AND absence_date = ?",
      args: [legSid, targetDate],
    });
    assert.equal(Number(legAfterRevert.rows[0].c), 0);
  } finally {
    await ctx.cleanup();
  }
});

// =====================================================================
// Bug 4 — Scope, RBAC & Silent 0 Saved
// =====================================================================
test("Bug 4: school-default normalization, non-existent/cross-school student rejection, attendance.manage GET /api/students redaction, and 400 on 0 saved", async () => {
  const ctx = await createIsolatedDbContext();
  try {
    const admin = await seedAdminContext(ctx.db, {
      schoolId: "school-default",
      adminId: "adm-owner",
    });
    const attStaff = await seedAdminContext(ctx.db, {
      schoolId: "school-default",
      adminId: "adm-att",
      roleId: "role-att",
      isOwner: 0,
      permissions: ["attendance.manage"],
    });
    const teacher = await seedTeacherContext(ctx.db, {
      teacherId: "tc-b4",
      schoolId: "school-default",
    });

    // Create second school & student
    await ctx.db.execute({
      sql: `INSERT OR REPLACE INTO schools (id, name, code) VALUES ('school-other', 'Other School', 'OTH')`,
    });
    await seedStudent(ctx.db, {
      id: "stu-other-school",
      schoolId: "school-other",
      name: "Other Student",
      studentCode: "HS-OTH",
    });

    // Legacy school-default student with NULL school_id and NULL status
    await ctx.db.execute({
      sql: `INSERT INTO students (id, school_id, name, phone, student_code, level_id, time_slot_id, teacher_id, status, registered_days, study_time_detail)
            VALUES ('stu-legacy-null', NULL, 'Legacy Null Student', '0901999888', 'HS-LEG', 'lvl-1', 'slot-1', ?, NULL, 'Thứ 2', '18:00 - 19:30')`,
      args: [teacher.teacherId],
    });

    // 1. Teacher GET includes legacy NULL school_id & NULL status student
    const tGetRes = await teacherGet(
      new Request("http://localhost/api/teacher?teacher_id=me&date=2026-12-21", {
        headers: teacher.headers(),
      })
    );
    assert.equal(tGetRes.status, 200);
    const tGetJson = await tGetRes.json();
    assert.ok(
      tGetJson.data.students.some((s) => s.id === "stu-legacy-null"),
      "Teacher GET must include legacy NULL school_id / NULL status student"
    );

    // 2. Teacher save_attendance succeeds on legacy NULL school_id student
    const tSaveLegacy = await teacherPost(
      new Request("http://localhost/api/teacher", {
        method: "POST",
        headers: teacher.headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          action: "save_attendance",
          date: "2026-12-21",
          records: [{ student_id: "stu-legacy-null", start_time: "18:00", status: "attended" }],
        }),
      })
    );
    assert.equal(tSaveLegacy.status, 200);

    // 3. Teacher save_attendance returns 400 when 0 valid records saved
    const tSaveZero = await teacherPost(
      new Request("http://localhost/api/teacher", {
        method: "POST",
        headers: teacher.headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          action: "save_attendance",
          date: "2026-12-21",
          records: [{ student_id: "stu-other-school", start_time: "18:00", status: "attended" }],
        }),
      })
    );
    assert.equal(tSaveZero.status, 400);
    const tSaveZeroJson = await tSaveZero.json();
    assert.equal(tSaveZeroJson.success, false);
    assert.equal(tSaveZeroJson.saved_count, 0);

    // 4. Admin attendance rejects non-existent student_id (400) & cross-school student_id (403)
    const missingRes = await adminAttendancePost(
      new Request("http://localhost/api/admin/attendance", {
        method: "POST",
        headers: admin.headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          date: "2026-12-21",
          records: [{ student_id: "stu-does-not-exist", start_time: "18:00", status: "attended" }],
        }),
      })
    );
    assert.equal(missingRes.status, 400);

    const crossRes = await adminAttendancePost(
      new Request("http://localhost/api/admin/attendance", {
        method: "POST",
        headers: admin.headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          date: "2026-12-21",
          records: [{ student_id: "stu-other-school", start_time: "18:00", status: "attended" }],
        }),
      })
    );
    assert.equal(crossRes.status, 403);

    // 5. Admin attendance returns 400 when all records invalid (savedCount === 0)
    const adminZeroRes = await adminAttendancePost(
      new Request("http://localhost/api/admin/attendance", {
        method: "POST",
        headers: admin.headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          date: "2026-12-21",
          records: [
            { student_id: "stu-legacy-null", start_time: "18:00", status: "invalid_status" },
          ],
        }),
      })
    );
    assert.equal(adminZeroRes.status, 400);

    // Also seed a standard school-default student with tuition fields for redaction check
    await seedStudent(ctx.db, {
      id: "stu-default-redaction",
      schoolId: "school-default",
      name: "Default Student",
      studentCode: "HS-DEF",
    });

    // 6. attendance.manage staff can GET /api/students with financial fields redacted
    const staffStudentsRes = await studentsGet(
      new Request("http://localhost/api/students?month=2026-12", {
        headers: attStaff.headers(),
      })
    );
    assert.equal(staffStudentsRes.status, 200);
    const staffStudentsJson = await staffStudentsRes.json();
    assert.equal(staffStudentsJson.success, true);
    assert.ok(staffStudentsJson.data.students.length >= 2);
    assert.equal(staffStudentsJson.data.base_tuition, 0);
    assert.equal(staffStudentsJson.data.students[0].standard_tuition, 0);
    assert.equal(staffStudentsJson.data.students[0].payment_status, undefined);
  } finally {
    await ctx.cleanup();
  }
});

// =====================================================================
// Bug 5 — Regular vs Makeup Key Separation, Multi-Shift Alias & AI Makeup-Only
// =====================================================================
test("Bug 5: lessons_map separates makeup vs regular keys, avoids multi-shift alias leakage, and AI handles makeup-only date", async () => {
  const ctx = await createIsolatedDbContext();
  try {
    const admin = await seedAdminContext(ctx.db);
    const teacher = await seedTeacherContext(ctx.db, { teacherId: "tc-b5" });
    const sid = "stu-key-sep-1";

    const clsId = "cls-b5";
    await ctx.db.execute({
      sql: `INSERT INTO classes (id, school_id, name, teacher_id, max_students, schedule_json, status)
            VALUES (?, 'school-default', 'Lop 2 Ca', ?, 10, ?, 'active')`,
      args: [
        clsId,
        teacher.teacherId,
        JSON.stringify([
          { day: "Thứ 2", start_time: "09:00", end_time: "10:30" },
          { day: "Thứ 2", start_time: "18:00", end_time: "19:30" },
        ]),
      ],
    });

    await seedStudent(ctx.db, {
      id: sid,
      name: "Be Key Sep",
      studentCode: "HS501",
      classId: clsId,
      teacherId: teacher.teacherId,
      registeredDays: "Thứ 2",
      studyTimeDetail: "09:00 - 10:30, 18:00 - 19:30",
      scheduleDetailsJson: JSON.stringify([
        { day: "Thứ 2", start_time: "09:00", end_time: "10:30" },
        { day: "Thứ 2", start_time: "18:00", end_time: "19:30" },
      ]),
    });

    const targetDate = "2026-12-21"; // Thứ 2
    // Save ONLY morning shift (09:00)
    await teacherPost(
      new Request("http://localhost/api/teacher", {
        method: "POST",
        headers: teacher.headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          action: "save_attendance",
          date: targetDate,
          records: [{ student_id: sid, class_id: clsId, start_time: "09:00", status: "attended" }],
        }),
      })
    );

    // Also add a makeup lesson on same date at 18:00 (different shift)
    const mkId = "mk-b5-sep";
    await ctx.db.execute({
      sql: `INSERT INTO makeup_classes (id, student_id, student_name, student_phone, absence_date, makeup_date, makeup_start_time, makeup_end_time, makeup_minutes, class_id, makeup_teacher_id, status)
            VALUES (?, ?, 'Be Key Sep', '0901112233', '2026-12-14', ?, '18:00', '19:30', 90, ?, ?, 'scheduled')`,
      args: [mkId, sid, targetDate, clsId, teacher.teacherId],
    });
    await teacherPost(
      new Request("http://localhost/api/teacher", {
        method: "POST",
        headers: teacher.headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          action: "save_attendance",
          date: targetDate,
          records: [
            {
              student_id: sid,
              class_id: clsId,
              start_time: "18:00",
              status: "attended",
              is_makeup: true,
              makeup_id: mkId,
            },
          ],
        }),
      })
    );

    // Teacher GET: 09:00 regular present, 18:00 regular MUST NOT be polluted by either 09:00 alias OR 18:00 makeup!
    const tGet = await teacherGet(
      new Request(`http://localhost/api/teacher?teacher_id=me&date=${targetDate}`, {
        headers: teacher.headers(),
      })
    );
    const tJson = await tGet.json();
    const lessonsOnDate = tJson.data.lessons_on_date;
    assert.ok(lessonsOnDate[`${sid}_09:00`], "09:00 regular must be present");
    assert.equal(
      lessonsOnDate[`${sid}_18:00`],
      undefined,
      "18:00 regular must NOT receive 09:00 alias or 18:00 makeup key"
    );
    assert.ok(lessonsOnDate[`mk_${mkId}`], "Makeup must be keyed under mk_<id>");

    // Admin GET: makeup lesson must NOT be keyed under `${sid}_${start_time}`
    const aGet = await adminAttendanceGet(
      new Request(`http://localhost/api/admin/attendance?date=${targetDate}`, {
        headers: admin.headers(),
      })
    );
    const aJson = await aGet.json();
    assert.equal(aJson.data.lessons_map[`${sid}_18:00`], undefined);
    assert.ok(aJson.data.lessons_map[`${sid}_mk_${mkId}`]);
    const parsed = parseLoadedLessons(aJson.data.lessons_map);
    assert.equal(parsed.initialMap[`${sid}_18:00`], undefined);

    // AI mark_attendance_action: invalid status, start_time normalization, and makeup-only date (Wednesday 2026-12-23)
    const badStatusRes = await executeAiCoreActionTool(
      "mark_attendance_action",
      { student_name_or_code: "HS501", status: "bogus", date: "2026-12-23" },
      "school-default"
    );
    assert.equal(badStatusRes.success, false);

    const wedDate = "2026-12-23"; // Thứ 4 (student has NO regular schedule on Thứ 4)
    const mkWedId = "mk-b5-wed";
    await ctx.db.execute({
      sql: `INSERT INTO makeup_classes (id, student_id, student_name, student_phone, absence_date, makeup_date, makeup_start_time, makeup_end_time, makeup_minutes, status)
            VALUES (?, ?, 'Be Key Sep', '0901112233', '2026-12-16', ?, '17:30', '19:00', 90, 'scheduled')`,
      args: [mkWedId, sid, wedDate],
    });
    const aiMkOnly = await executeAiCoreActionTool(
      "mark_attendance_action",
      { student_name_or_code: "HS501", status: "attended", date: wedDate, start_time: "17h30" },
      "school-default"
    );
    assert.equal(aiMkOnly.success, true);

    const wedLessons = await ctx.db.execute({
      sql: "SELECT kind, status, start_time FROM lessons WHERE student_id = ? AND date = ?",
      args: [sid, wedDate],
    });
    assert.equal(wedLessons.rows.length, 1);
    assert.equal(
      String(wedLessons.rows[0].kind),
      "makeup",
      "Makeup-only date must NOT create a spurious regular lesson"
    );
    assert.equal(String(wedLessons.rows[0].start_time), "17:30");

    const wedMkRow = await ctx.db.execute({
      sql: "SELECT status FROM makeup_classes WHERE id = ?",
      args: [mkWedId],
    });
    assert.equal(String(wedMkRow.rows[0].status), "completed");
  } finally {
    await ctx.cleanup();
  }
});

// =====================================================================
// Bug 6 — Pure Client State Merge & Makeup Bucketing (.ts utils)
// =====================================================================
test("Bug 6: Pure client utils preserve unsaved edits & dirtyRecordKeys across other shifts after saving one shift", () => {
  // 1. Admin DailyAttendanceModal helper
  const prevDailyEdits = {
    "stu1_09:00": {
      status: "attended",
      teacher_notes: "Shift 1 saved",
      homework: "HW1",
      rating: 5,
      isMarked: false,
    },
    "stu2_18:00": {
      status: "absent_excused",
      teacher_notes: "Unsaved edit in shift 2",
      homework: "",
      rating: 4,
      isMarked: false,
    },
  };
  const nextDailyEdits = mergeDailyUserEditsAfterSave(prevDailyEdits, ["stu1_09:00"]);
  assert.equal(nextDailyEdits["stu1_09:00"], undefined, "Saved shift key should be cleared");
  assert.deepEqual(
    nextDailyEdits["stu2_18:00"],
    prevDailyEdits["stu2_18:00"],
    "Unsaved shift 2 edit must be preserved"
  );

  // 2. TeacherAttendanceTab bucketing + recordKey
  const shifts = [
    {
      id: "sh-1",
      class_id: "cls-1",
      class_name: "Lop Sang",
      day: "Thứ 2",
      start_time: "09:00",
      end_time: "10:30",
      role: "Đứng lớp",
      max_students: 10,
      students: [
        { id: "stu1", name: "Be 1", phone: "0901", start_time: "09:00", planned_minutes: 90 },
      ],
    },
    {
      id: "sh-2",
      class_id: "cls-1",
      class_name: "Lop Toi",
      day: "Thứ 2",
      start_time: "18:00",
      end_time: "19:30",
      role: "Đứng lớp",
      max_students: 10,
      students: [
        { id: "stu2", name: "Be 2", phone: "0902", start_time: "18:00", planned_minutes: 90 },
      ],
    },
  ];
  const makeups = [
    {
      id: "mk-1",
      student_id: "stu3",
      student_name: "Be Bu Ca Sang",
      student_phone: "0903",
      level_id: "lvl-1",
      level_name: "Co ban",
      class_id: "cls-1",
      absence_date: "2026-12-14",
      makeup_date: "2026-12-21",
      makeup_start_time: "09:00",
      makeup_end_time: "10:30",
      status: "scheduled",
    },
    {
      id: "mk-standalone",
      student_id: "stu4",
      student_name: "Be Bu Ngoai Ca",
      student_phone: "0904",
      level_id: "lvl-1",
      level_name: "Co ban",
      absence_date: "2026-12-14",
      makeup_date: "2026-12-21",
      makeup_start_time: "15:00",
      makeup_end_time: "16:30",
      status: "scheduled",
    },
  ];

  const { shiftBuckets, standaloneMakeupGroups } = bucketTeacherAttendanceForDate(shifts, makeups);
  assert.equal(shiftBuckets[0].shiftStudents.length, 2, "09:00 shift claims matching makeup");
  assert.equal(
    shiftBuckets[1].shiftStudents.length,
    1,
    "18:00 shift does not duplicate claimed makeup"
  );
  assert.equal(standaloneMakeupGroups.length, 1, "Unmatched 15:00 makeup goes to standalone group");

  const mkKey = getTeacherAttendanceRecordKey(shiftBuckets[0].shiftStudents[1], "09:00");
  assert.equal(mkKey, "mk_mk-1");

  // 3. Payload builder + post-save dirtyRecordKeys preservation
  const stateBeforeSave = {
    records: {
      "stu1_09:00": { status: "attended", teacher_notes: "Tot", homework: "Bai 1", rating: 5 },
      "stu2_18:00": {
        status: "absent_unexcused",
        teacher_notes: "Dang nhap do",
        homework: "",
        rating: 3,
      },
    },
    savedKeys: new Set(),
    dirtyKeys: new Set(["stu1_09:00", "stu2_18:00"]),
  };

  const payload = buildTeacherAttendancePayload({
    shiftStartTime: "09:00",
    shiftClassId: "cls-1",
    shiftStudents: [shifts[0].students[0]],
    attendanceRecords: stateBeforeSave.records,
  });
  assert.equal(payload[0].student_id, "stu1");
  assert.equal(payload[0].teacher_notes, "Tot");

  const afterMarkSaved = markTeacherShiftSavedState(stateBeforeSave, ["stu1_09:00"]);
  assert.equal(afterMarkSaved.dirtyKeys.has("stu1_09:00"), false);
  assert.equal(afterMarkSaved.dirtyKeys.has("stu2_18:00"), true);

  const afterReload = mergeTeacherAttendanceAfterLoad(
    afterMarkSaved,
    {
      "stu1_09:00": { status: "attended", teacher_notes: "Tot", homework: "Bai 1", rating: 5 },
    },
    { preserveDirty: true, clearDirtyKeys: ["stu1_09:00"] }
  );
  assert.equal(afterReload.savedKeys.has("stu1_09:00"), true);
  assert.equal(
    afterReload.dirtyKeys.has("stu2_18:00"),
    true,
    "Unsaved shift 2 dirty key must survive reload"
  );
  assert.equal(
    afterReload.records["stu2_18:00"].teacher_notes,
    "Dang nhap do",
    "Unsaved shift 2 edits must survive reload"
  );
});
