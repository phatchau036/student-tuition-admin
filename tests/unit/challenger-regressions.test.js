/**
 * Gate 2 Challenger Empirical Probes & Regression Tests:
 *  - Concurrent/same-ms student creation & attendance saves across Admin, Teacher, AI
 *  - Simultaneous makeup & regular attendance on same (student_id, date, start_time)
 *  - Multi-shift same-day absent_excused revert & reset_pending edge cases (stale lesson_id,
 *    different start_time, absent_unexcused status, sibling scheduled makeup preservation)
 *  - Cross-tenant (class_id / teacher_id / package_id / subject_id), RBAC (attendance.manage),
 *    SePay fail-closed 401 & duplicate retry, Localhost Guard spoofing, resetDbForTesting guard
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
const { POST: teacherPost } = require("../../src/app/api/teacher/route.ts");
const { GET: studentsGet, POST: studentsPost } = require("../../src/app/api/students/route.ts");
const { PUT: studentIdPut } = require("../../src/app/api/students/[id]/route.ts");
const { POST: makeupsPost } = require("../../src/app/api/makeups/route.ts");
const { POST: sepayPost } = require("../../src/app/api/sepay/webhook/route.ts");
const { executeAiCoreActionTool } = require("../../src/lib/aiToolsCoreActions.ts");
const { getWalletBalance } = require("../../src/lib/wallet.ts");
const { isLocalhostRequestAllowed } = require("../../src/lib/localhostGuard.ts");
const { proxy } = require("../../src/proxy.ts");

function clearTestCaches() {
  clearDomainCache();
  globalThis.__aiPendingConfirmations = undefined;
  globalThis.__zaloAdminHistory = undefined;
  globalThis.__zaloInboundDedupe = undefined;
  globalThis.__zaloBotPollers = undefined;
}

async function createIsolatedDbContext() {
  const prevUrl = process.env.ADMIN_DB_URL;
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "sta-challenger-"));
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

async function seedAdmin(
  db,
  {
    schoolId = "school-default",
    adminId = "adm-c1",
    permissions = ["*"],
    isOwner = 1,
    roleId = null,
  } = {}
) {
  const pwd = "TestPassword123!";
  if (roleId && isOwner === 0) {
    await db.execute({
      sql: `INSERT OR REPLACE INTO admin_roles (id, school_id, name, permissions_json) VALUES (?, ?, 'Role', ?)`,
      args: [roleId, schoolId, JSON.stringify(permissions)],
    });
  }
  await db.execute({
    sql: `INSERT OR REPLACE INTO school_admins (id, school_id, username, password, full_name, role_id, is_owner, is_active)
          VALUES (?, ?, ?, ?, 'Admin', ?, ?, 1)`,
    args: [adminId, schoolId, `u_${adminId}`, pwd, roleId, isOwner],
  });
  const token = createSchoolAdminToken({ adminId, schoolId, pwdHash: getPwdHash(pwd) });
  return {
    token,
    headers(extra = {}) {
      return { Authorization: `Bearer ${token}`, "x-school-id": schoolId, ...extra };
    },
  };
}

async function seedTeacher(
  db,
  { teacherId = "tc-c1", schoolId = "school-default", phone = "0901234099" } = {}
) {
  const pwd = "TeacherPass123!";
  await db.execute({
    sql: `INSERT OR REPLACE INTO teachers (id, school_id, name, phone, password, is_active)
          VALUES (?, ?, 'GV Challenger', ?, ?, 1)`,
    args: [teacherId, schoolId, phone, pwd],
  });
  const token = createTeacherToken({ teacherId, schoolId, pwdHash: getPwdHash(pwd) });
  return {
    teacherId,
    headers(extra = {}) {
      return { Authorization: `Bearer ${token}`, ...extra };
    },
  };
}

// =====================================================================
// Probe 1a/1b: 6 students created in same ms + concurrent attendance saves
// =====================================================================
test("Challenger 1a/1b: 6 students created sequentially in same ms + concurrent Admin/Teacher/AI attendance saves", async () => {
  const ctx = await createIsolatedDbContext();
  try {
    const admin = await seedAdmin(ctx.db);
    const teacher = await seedTeacher(ctx.db);
    const origNow = Date.now;
    const fixedNow = 1795000000123;
    const createResults = [];
    Date.now = () => fixedNow;
    try {
      for (let i = 0; i < 6; i++) {
        const res = await studentsPost(
          new Request("http://localhost/api/students", {
            method: "POST",
            headers: admin.headers({ "Content-Type": "application/json" }),
            body: JSON.stringify({
              name: `SameMs Stu ${i}`,
              phone: `090100000${i}`,
              level_id: "lvl-school-default-1",
              teacher_id: teacher.teacherId,
              registered_days: "Thứ 2",
              study_time_detail: "18:00 - 19:30",
              schedule_details_json: JSON.stringify([
                { day: "Thứ 2", start_time: "18:00", end_time: "19:30" },
              ]),
            }),
          })
        );
        createResults.push({ status: res.status, body: await res.json() });
      }
    } finally {
      Date.now = origNow;
    }

    assert.ok(createResults.every((r) => r.status === 200));
    const ids = createResults.map((r) => r.body.student_id);
    assert.equal(new Set(ids).size, 6);

    const dbStudents = await ctx.db.execute({
      sql: `SELECT id, student_code FROM students WHERE id IN (${ids.map(() => "?").join(",")})`,
      args: ids,
    });
    const codes = dbStudents.rows.map((r) => String(r.student_code));
    assert.equal(new Set(codes).size, 6);

    const [adminSaves, teacherSaves, aiSaves] = await Promise.all([
      Promise.all(
        ids.map((sid) =>
          adminAttendancePost(
            new Request("http://localhost/api/admin/attendance", {
              method: "POST",
              headers: admin.headers({ "Content-Type": "application/json" }),
              body: JSON.stringify({
                date: "2026-12-21",
                records: [
                  { student_id: sid, start_time: "18:00", planned_minutes: 90, status: "attended" },
                ],
              }),
            })
          )
        )
      ),
      Promise.all(
        ids.map((sid) =>
          teacherPost(
            new Request("http://localhost/api/teacher", {
              method: "POST",
              headers: teacher.headers({ "Content-Type": "application/json" }),
              body: JSON.stringify({
                action: "save_attendance",
                date: "2026-12-28",
                records: [
                  { student_id: sid, start_time: "18:00", planned_minutes: 90, status: "attended" },
                ],
              }),
            })
          )
        )
      ),
      Promise.all(
        codes.map((code) =>
          executeAiCoreActionTool(
            "mark_attendance_action",
            {
              student_name_or_code: code,
              status: "attended",
              date: "2027-01-04",
              start_time: "18:00",
            },
            "school-default"
          )
        )
      ),
    ]);

    assert.ok(adminSaves.every((r) => r.status === 200));
    assert.ok(teacherSaves.every((r) => r.status === 200));
    assert.ok(aiSaves.every((r) => r.success));
  } finally {
    await ctx.cleanup();
  }
});

// =====================================================================
// BUG 1 REGRESSION: Concurrent POST /api/students duplicates student_code
// =====================================================================
test("Challenger Regression (Bug 1): Concurrent POST /api/students in same millisecond assigns unique student_code to every student", async () => {
  const ctx = await createIsolatedDbContext();
  try {
    const admin = await seedAdmin(ctx.db);
    const teacher = await seedTeacher(ctx.db);
    const origNow = Date.now;
    Date.now = () => 1795000000999;
    let responses;
    try {
      responses = await Promise.all(
        Array.from({ length: 5 }, (_, i) =>
          studentsPost(
            new Request("http://localhost/api/students", {
              method: "POST",
              headers: admin.headers({ "Content-Type": "application/json" }),
              body: JSON.stringify({
                name: `Conc Stu ${i}`,
                phone: `090200000${i}`,
                level_id: "lvl-school-default-1",
                teacher_id: teacher.teacherId,
              }),
            })
          ).then(async (r) => ({ status: r.status, body: await r.json() }))
        )
      );
    } finally {
      Date.now = origNow;
    }

    assert.ok(responses.every((r) => r.status === 200));
    const ids = responses.map((r) => r.body.student_id);
    assert.equal(new Set(ids).size, 5, "All 5 concurrent student IDs must be unique");

    const rowsRes = await ctx.db.execute({
      sql: `SELECT student_code FROM students WHERE id IN (${ids.map(() => "?").join(",")})`,
      args: ids,
    });
    const codes = rowsRes.rows.map((r) => String(r.student_code));
    assert.equal(
      new Set(codes).size,
      5,
      `Concurrent POST /api/students generated duplicate student_codes: ${JSON.stringify(codes)}`
    );
  } finally {
    await ctx.cleanup();
  }
});

// =====================================================================
// BUG 2 REGRESSION: Simultaneous regular & makeup at same (student_id, date, start_time)
// =====================================================================
test("Challenger Regression (Bug 2): Simultaneous makeup and regular attendance on same date and start_time must not overwrite each other", async () => {
  const ctx = await createIsolatedDbContext();
  try {
    const admin = await seedAdmin(ctx.db);
    const sid = "stu-sim-same-slot";
    const simDate = "2027-01-11";
    const mkId = "mk-sim-same-slot";

    await ctx.db.execute({
      sql: `INSERT INTO students (id, school_id, name, phone, student_code, level_id, time_slot_id, status, registered_days, study_time_detail, schedule_details_json)
            VALUES (?, 'school-default', 'Sim Student', '0901000011', 'HS-SIM', 'lvl-school-default-1', 'slot-school-default-1', 'studying', 'Thứ 2', '18:00 - 19:30', ?)`,
      args: [sid, JSON.stringify([{ day: "Thứ 2", start_time: "18:00", end_time: "19:30" }])],
    });
    await ctx.db.execute({
      sql: `INSERT INTO makeup_classes (id, student_id, student_name, student_phone, absence_date, makeup_date, makeup_start_time, makeup_end_time, makeup_minutes, lesson_id, status)
            VALUES (?, ?, 'Sim Student', '0901000011', '2027-01-04', ?, '18:00', '19:30', 90, 'ls-mk-sim-1', 'scheduled')`,
      args: [mkId, sid, simDate],
    });
    await ctx.db.execute({
      sql: `INSERT INTO lessons (id, student_id, date, start_time, planned_minutes, kind, status)
            VALUES ('ls-mk-sim-1', ?, ?, '18:00', 90, 'makeup', 'scheduled')`,
      args: [sid, simDate],
    });

    const res = await adminAttendancePost(
      new Request("http://localhost/api/admin/attendance", {
        method: "POST",
        headers: admin.headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          date: simDate,
          records: [
            {
              student_id: sid,
              start_time: "18:00",
              planned_minutes: 90,
              status: "attended",
              is_makeup: true,
              makeup_id: mkId,
              teacher_notes: "Makeup Note",
            },
            {
              student_id: sid,
              start_time: "18:00",
              planned_minutes: 90,
              status: "absent_unexcused",
              teacher_notes: "Regular Note",
            },
          ],
        }),
      })
    );
    assert.equal(res.status, 200);

    const lessonsRes = await ctx.db.execute({
      sql: "SELECT kind, status, teacher_notes FROM lessons WHERE student_id = ? AND date = ? AND start_time = '18:00' ORDER BY kind ASC",
      args: [sid, simDate],
    });
    assert.equal(
      lessonsRes.rows.length,
      2,
      `Expected both makeup and regular lessons to persist separately, got: ${JSON.stringify(lessonsRes.rows)}`
    );

    const getRes = await adminAttendanceGet(
      new Request(`http://localhost/api/admin/attendance?date=${simDate}`, {
        headers: admin.headers(),
      })
    );
    const getJson = await getRes.json();
    assert.equal(getJson.data.lessons_map[`${sid}_mk_${mkId}`]?.status, "attended");
    assert.equal(getJson.data.lessons_map[`${sid}_18:00`]?.status, "absent_unexcused");
  } finally {
    await ctx.cleanup();
  }
});

// =====================================================================
// BUG 3a/3b/3c REGRESSION: reset_pending edge cases (stale lesson_id + diff start_time,
//                          absent_unexcused makeup lesson, NULL lesson_id sibling safety)
// =====================================================================
test("Challenger Regression (Bug 3a): reset_pending cleans scheduled makeup lesson when lesson_id is stale and start_time differs", async () => {
  const ctx = await createIsolatedDbContext();
  try {
    const admin = await seedAdmin(ctx.db);
    const sid = "stu-reset-edge-a";
    await ctx.db.execute({
      sql: `INSERT INTO students (id, school_id, name, phone, student_code, level_id, time_slot_id, status)
            VALUES (?, 'school-default', 'Reset Edge A', '0902223344', 'HS-RSTA', 'lvl-school-default-1', 'slot-school-default-1', 'studying')`,
      args: [sid],
    });

    await ctx.db.execute({
      sql: `INSERT INTO lessons (id, student_id, date, start_time, planned_minutes, kind, status)
            VALUES ('ls-mk-real-diff-time', ?, '2026-12-23', '18:15', 90, 'makeup', 'scheduled')`,
      args: [sid],
    });
    await ctx.db.execute({
      sql: `INSERT INTO makeup_classes (id, student_id, student_name, student_phone, absence_date, makeup_date, makeup_start_time, makeup_end_time, makeup_minutes, lesson_id, status)
            VALUES ('mk-stale-lid', ?, 'Reset Edge A', '0902223344', '2026-12-14', '2026-12-23', '18:00', '19:30', 90, 'ls-stale-nonexistent', 'scheduled')`,
      args: [sid],
    });
    const resetStale = await makeupsPost(
      new Request("http://localhost/api/makeups", {
        method: "POST",
        headers: admin.headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({ action: "reset_pending", makeup_id: "mk-stale-lid" }),
      })
    );
    assert.equal(resetStale.status, 200);
    const leftoverDiffTime = await ctx.db.execute(
      "SELECT id FROM lessons WHERE id = 'ls-mk-real-diff-time'"
    );
    assert.equal(
      leftoverDiffTime.rows.length,
      0,
      "reset_pending must delete orphaned scheduled makeup lesson even when lesson_id is stale and start_time differs"
    );
    const walletAfterStale = await getWalletBalance(sid);
    assert.equal(walletAfterStale.scheduled_makeup_minutes, 0);
  } finally {
    await ctx.cleanup();
  }
});

test("Challenger Regression (Bug 3b): reset_pending cleans linked makeup lesson even when attendance marked it absent_unexcused", async () => {
  const ctx = await createIsolatedDbContext();
  try {
    const admin = await seedAdmin(ctx.db);
    const sid = "stu-reset-edge-b";
    await ctx.db.execute({
      sql: `INSERT INTO students (id, school_id, name, phone, student_code, level_id, time_slot_id, status)
            VALUES (?, 'school-default', 'Reset Edge B', '0902223345', 'HS-RSTB', 'lvl-school-default-1', 'slot-school-default-1', 'studying')`,
      args: [sid],
    });

    await ctx.db.execute({
      sql: `INSERT INTO lessons (id, student_id, date, start_time, planned_minutes, kind, status)
            VALUES ('ls-mk-absent-reset', ?, '2026-12-24', '18:00', 90, 'makeup', 'absent_unexcused')`,
      args: [sid],
    });
    await ctx.db.execute({
      sql: `INSERT INTO makeup_classes (id, student_id, student_name, student_phone, absence_date, makeup_date, makeup_start_time, makeup_end_time, makeup_minutes, lesson_id, status)
            VALUES ('mk-absent-reset', ?, 'Reset Edge B', '0902223345', '2026-12-15', '2026-12-24', '18:00', '19:30', 90, 'ls-mk-absent-reset', 'scheduled')`,
      args: [sid],
    });
    const resetAbsent = await makeupsPost(
      new Request("http://localhost/api/makeups", {
        method: "POST",
        headers: admin.headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({ action: "reset_pending", makeup_id: "mk-absent-reset" }),
      })
    );
    assert.equal(resetAbsent.status, 200);
    const leftoverAbsent = await ctx.db.execute(
      "SELECT id FROM lessons WHERE id = 'ls-mk-absent-reset'"
    );
    assert.equal(
      leftoverAbsent.rows.length,
      0,
      "reset_pending must delete linked makeup lesson even when attendance had marked it absent_unexcused"
    );
  } finally {
    await ctx.cleanup();
  }
});

test("Challenger Regression (Bug 3c): reset_pending with NULL lesson_id deletes only its own shift and preserves sibling makeup lesson on same date", async () => {
  const ctx = await createIsolatedDbContext();
  try {
    const admin = await seedAdmin(ctx.db);
    const sid = "stu-reset-edge-c";
    await ctx.db.execute({
      sql: `INSERT INTO students (id, school_id, name, phone, student_code, level_id, time_slot_id, status)
            VALUES (?, 'school-default', 'Reset Edge C', '0902223346', 'HS-RSTC', 'lvl-school-default-1', 'slot-school-default-1', 'studying')`,
      args: [sid],
    });

    await ctx.db.execute({
      sql: `INSERT INTO lessons (id, student_id, date, start_time, planned_minutes, kind, status)
            VALUES ('ls-mk-0900', ?, '2026-12-25', '09:00', 90, 'makeup', 'scheduled'),
                   ('ls-mk-1800', ?, '2026-12-25', '18:00', 90, 'makeup', 'scheduled')`,
      args: [sid, sid],
    });
    await ctx.db.execute({
      sql: `INSERT INTO makeup_classes (id, student_id, student_name, student_phone, absence_date, makeup_date, makeup_start_time, makeup_end_time, makeup_minutes, lesson_id, status)
            VALUES ('mk-null-0900', ?, 'Reset Edge C', '0902223346', '2026-12-16', '2026-12-25', '09:00', '10:30', 90, NULL, 'scheduled'),
                   ('mk-sib-1800', ?, 'Reset Edge C', '0902223346', '2026-12-17', '2026-12-25', '18:00', '19:30', 90, 'ls-mk-1800', 'scheduled')`,
      args: [sid, sid],
    });
    const resetNull = await makeupsPost(
      new Request("http://localhost/api/makeups", {
        method: "POST",
        headers: admin.headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({ action: "reset_pending", makeup_id: "mk-null-0900" }),
      })
    );
    assert.equal(resetNull.status, 200);
    const deleted0900 = await ctx.db.execute("SELECT id FROM lessons WHERE id = 'ls-mk-0900'");
    const surviving1800 = await ctx.db.execute("SELECT id FROM lessons WHERE id = 'ls-mk-1800'");
    assert.equal(deleted0900.rows.length, 0);
    assert.equal(
      surviving1800.rows.length,
      1,
      "reset_pending with NULL lesson_id must NOT delete sibling 18:00 makeup lesson on the same date"
    );
  } finally {
    await ctx.cleanup();
  }
});

// =====================================================================
// BUG 4 REGRESSION + Passing Cross-Tenant/RBAC/SePay/Localhost/DB-Guard Probes
// =====================================================================
test("Challenger Regression (Bug 4): POST /api/admin/attendance rejects cross-school class_id and teacher_id", async () => {
  const ctx = await createIsolatedDbContext();
  try {
    await ctx.db.execute(
      "INSERT OR REPLACE INTO schools (id, name, code) VALUES ('school-b', 'School B', 'SCHB')"
    );
    await ctx.db.execute(
      "INSERT OR REPLACE INTO classes (id, school_id, name) VALUES ('cls-b', 'school-b', 'Class B')"
    );
    const teacherB = await seedTeacher(ctx.db, {
      teacherId: "tc-b-cross",
      schoolId: "school-b",
      phone: "0908888888",
    });
    const adminA = await seedAdmin(ctx.db, { schoolId: "school-default", adminId: "adm-a-cross" });

    await ctx.db.execute({
      sql: `INSERT INTO students (id, school_id, name, phone, student_code, level_id, time_slot_id, status)
            VALUES ('stu-a-cross', 'school-default', 'Student A', '0901111111', 'HSA1', 'lvl-school-default-1', 'slot-school-default-1', 'studying')`,
    });

    const res = await adminAttendancePost(
      new Request("http://localhost/api/admin/attendance", {
        method: "POST",
        headers: adminA.headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          date: "2026-12-21",
          records: [
            {
              student_id: "stu-a-cross",
              class_id: "cls-b",
              teacher_id: teacherB.teacherId,
              start_time: "18:00",
              status: "attended",
            },
          ],
        }),
      })
    );
    assert.ok(
      res.status === 400 || res.status === 403,
      `Cross-school class_id/teacher_id in attendance POST must be rejected (400/403), got ${res.status}`
    );
  } finally {
    await ctx.cleanup();
  }
});

test("Challenger Probes: Cross-school student catalog rejection, attendance.manage RBAC, SePay 401/retry, Localhost Guard spoofing, resetDbForTesting guard", async () => {
  const ctx = await createIsolatedDbContext();
  try {
    await ctx.db.execute(
      "INSERT OR REPLACE INTO schools (id, name, code) VALUES ('school-b', 'School B', 'SCHB')"
    );
    await ctx.db.execute(
      "INSERT OR REPLACE INTO subjects (id, school_id, name) VALUES ('sub-b', 'school-b', 'Sub B')"
    );
    await ctx.db.execute(
      "INSERT OR REPLACE INTO tuition_packages (id, school_id, name, amount) VALUES ('pkg-b', 'school-b', 'Pkg B', 1000000)"
    );
    const teacherB = await seedTeacher(ctx.db, {
      teacherId: "tc-b2",
      schoolId: "school-b",
      phone: "0908888777",
    });
    const adminA = await seedAdmin(ctx.db, { schoolId: "school-default", adminId: "adm-a2" });
    const attStaffA = await seedAdmin(ctx.db, {
      schoolId: "school-default",
      adminId: "adm-att-a2",
      roleId: "role-att-a2",
      isOwner: 0,
      permissions: ["attendance.manage"],
    });

    await ctx.db.execute({
      sql: `INSERT INTO students (id, school_id, name, phone, student_code, level_id, time_slot_id, status)
            VALUES ('stu-a2', 'school-default', 'Student A2', '0901111222', 'HSA2', 'lvl-school-default-1', 'slot-school-default-1', 'studying')`,
    });

    // Cross-school package/subject/teacher rejected on create & update
    for (const payload of [
      { name: "X", phone: "0901", level_id: "lvl-school-default-1", tuition_package_id: "pkg-b" },
      { name: "X", phone: "0901", level_id: "lvl-school-default-1", subject_id: "sub-b" },
      {
        name: "X",
        phone: "0901",
        level_id: "lvl-school-default-1",
        teacher_id: teacherB.teacherId,
      },
    ]) {
      const r = await studentsPost(
        new Request("http://localhost/api/students", {
          method: "POST",
          headers: adminA.headers({ "Content-Type": "application/json" }),
          body: JSON.stringify(payload),
        })
      );
      assert.equal(r.status, 400);
    }

    const crossPut = await studentIdPut(
      new Request("http://localhost/api/students/stu-a2", {
        method: "PUT",
        headers: adminA.headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          name: "Student A2",
          level_id: "lvl-school-default-1",
          teacher_id: teacherB.teacherId,
          subject_id: "sub-b",
          tuition_package_id: "pkg-b",
        }),
      }),
      { params: Promise.resolve({ id: "stu-a2" }) }
    );
    assert.equal(crossPut.status, 400);

    // attendance.manage-only staff reads redacted students & saves attendance, denied create
    const staffRead = await studentsGet(
      new Request("http://localhost/api/students?month=2026-12", { headers: attStaffA.headers() })
    );
    assert.equal(staffRead.status, 200);
    const staffReadJson = await staffRead.json();
    assert.equal(staffReadJson.data.students[0].standard_tuition, 0);

    const staffSave = await adminAttendancePost(
      new Request("http://localhost/api/admin/attendance", {
        method: "POST",
        headers: attStaffA.headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          date: "2026-12-22",
          records: [{ student_id: "stu-a2", start_time: "18:00", status: "attended" }],
        }),
      })
    );
    assert.equal(staffSave.status, 200);

    const staffDeniedCreate = await studentsPost(
      new Request("http://localhost/api/students", {
        method: "POST",
        headers: attStaffA.headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({ name: "Denied", level_id: "lvl-school-default-1" }),
      })
    );
    assert.equal(staffDeniedCreate.status, 403);

    // SePay 401 fail-closed & duplicate retry
    const sepayNoKey = await sepayPost(
      new Request("http://localhost/api/sepay/webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: 888001,
          transferType: "in",
          transferAmount: 1000000,
          content: "HP HSA2",
        }),
      })
    );
    assert.equal(sepayNoKey.status, 401);

    await ctx.db.execute(
      "UPDATE schools SET sepay_api_key = 'secret-sepay-c1', sepay_account_number = '123456789' WHERE id = 'school-default'"
    );
    const sepayWrongKey = await sepayPost(
      new Request("http://localhost/api/sepay/webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Apikey wrong" },
        body: JSON.stringify({
          id: 888001,
          transferType: "in",
          transferAmount: 1000000,
          accountNumber: "123456789",
          content: "HP HSA2",
        }),
      })
    );
    assert.equal(sepayWrongKey.status, 401);

    const sepayFirst = await sepayPost(
      new Request("http://localhost/api/sepay/webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Apikey secret-sepay-c1" },
        body: JSON.stringify({
          id: 888001,
          transferType: "in",
          transferAmount: 1000000,
          accountNumber: "123456789",
          content: "HP HSA2 2026-12",
        }),
      })
    );
    assert.equal(sepayFirst.status, 200);

    const sepayRetry = await sepayPost(
      new Request("http://localhost/api/sepay/webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Apikey secret-sepay-c1" },
        body: JSON.stringify({
          id: 888001,
          transferType: "in",
          transferAmount: 1000000,
          accountNumber: "123456789",
          content: "HP HSA2 2026-12",
        }),
      })
    );
    assert.equal(sepayRetry.status, 200);
    const sepayRetryJson = await sepayRetry.json();
    assert.equal(sepayRetryJson.duplicate, true);

    // Localhost Guard header spoofing
    const spoofedProxy = proxy({
      headers: new Headers({
        host: "localhost:3000",
        "x-forwarded-host": "localhost:3000",
        "x-forwarded-for": "203.0.113.99, 127.0.0.1",
      }),
    });
    assert.equal(spoofedProxy.status, 404);
    assert.equal(
      isLocalhostRequestAllowed(
        new Headers({ host: "localhost", "x-real-ip": "198.51.100.1" }),
        {}
      ),
      false
    );

    // resetDbForTesting production guard
    const prevNodeEnv = process.env.NODE_ENV;
    const prevUrl = process.env.ADMIN_DB_URL;
    try {
      process.env.NODE_ENV = "production";
      delete process.env.ADMIN_DB_URL;
      await assert.rejects(() => resetDbForTesting(), /production/i);
    } finally {
      if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = prevNodeEnv;
      process.env.ADMIN_DB_URL = prevUrl;
    }
  } finally {
    await ctx.cleanup();
  }
});
