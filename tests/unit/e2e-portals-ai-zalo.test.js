/**
 * Real-DB integration tests for Phase B — Milestone 3 (Portals, AI & Zalo Bot):
 *  - T1–T4: /giao-vien (login scrypt upgrade, domain isolation, inactive block, pwd change invalidation,
 *           schedule/students financial redaction, cross-school update_level 403, suggest_feedback,
 *           request_leave/cancel_leave, update_zalo_chat_id).
 *  - P1–P4: /phu-huynh (lookup phone/code, /api/resolve-domain, confirm_payment 403, student zalo_chat_id,
 *           diary/schedule/tuition/VietQR, report_absence & schedule_makeup & is_full lock,
 *           /api/feedbacks/parent POST/GET/PATCH).
 *  - S1–S3: /he-thong (Localhost Guard proxy.ts + localhostGuard.ts, Super Admin auth + pwdHash invalidation,
 *           multi-school/admin/IP/global AI config, internal feedback tasks, TpTeam CRUD, upgrade/status,
 *           Guardrail #8 no /he-thong leak).
 *  - I1: AI Assistant (all 25 AI_ADMIN_TOOLS + suggest_feedback + RBAC + school_id isolation +
 *        2-step confirm guard OK/Hủy/off-topic/cross-school + askAiAssistantDetailed mocked LLM).
 *  - I2: Zalo Bot (webhook secret, guest welcome + Chat ID auto-reply, slash commands,
 *        set_webhook HTTPS validation, get_me, get_updates, send_message, poller start/stop, RBAC).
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
const { createSchoolAdminToken } = require("../../src/lib/sessionToken.ts");
const { hashPassword } = require("../../src/lib/passwordHash.ts");
const { proxy } = require("../../src/proxy.ts");
const { isLocalhostRequestAllowed } = require("../../src/lib/localhostGuard.ts");
const { computeZaloWebhookSecret } = require("../../src/lib/zaloBotSecret.ts");
const {
  computeMakeupRangeCapacity,
} = require("../../src/features/parent/components/parentMakeupUtils.ts");
const {
  AI_ADMIN_TOOLS,
  AI_TOOL_PERMISSION_MAP,
  executeAiAdminTool,
} = require("../../src/lib/aiTools.ts");
const { askAiAssistantDetailed } = require("../../src/lib/aiBrain.ts");
const {
  classifyConfirmationReply,
  getPendingConfirmation,
  savePendingConfirmation,
} = require("../../src/lib/aiConfirmGuard.ts");

const { GET: teacherGet, POST: teacherPost } = require("../../src/app/api/teacher/route.ts");
const { POST: parentPost } = require("../../src/app/api/parent/route.ts");
const { GET: resolveDomainGet } = require("../../src/app/api/resolve-domain/route.ts");
const { POST: makeupsPost } = require("../../src/app/api/makeups/route.ts");
const {
  GET: feedbacksParentGet,
  POST: feedbacksParentPost,
  PATCH: feedbacksParentPatch,
} = require("../../src/app/api/feedbacks/parent/route.ts");
const {
  GET: feedbacksSystemGet,
  POST: feedbacksSystemPost,
  PATCH: feedbacksSystemPatch,
} = require("../../src/app/api/feedbacks/system/route.ts");
const {
  GET: systemAuthGet,
  POST: systemAuthPost,
  PUT: systemAuthPut,
} = require("../../src/app/api/system/auth/route.ts");
const { GET: systemGet, POST: systemPost } = require("../../src/app/api/system/route.ts");
const {
  GET: systemTeamGet,
  POST: systemTeamPost,
} = require("../../src/app/api/system/team/route.ts");
const { POST: systemUpgradePost } = require("../../src/app/api/system/upgrade/route.ts");
const { GET: systemUpgradeStatusGet } = require("../../src/app/api/system/upgrade/status/route.ts");
const { POST: aiChatPost } = require("../../src/app/api/ai/chat/route.ts");
const { POST: zaloBotPost } = require("../../src/app/api/zalo-bot/route.ts");
const {
  GET: zaloWebhookGet,
  POST: zaloWebhookPost,
} = require("../../src/app/api/zalo-bot/webhook/route.ts");

function clearTestCaches() {
  clearDomainCache();
  globalThis.__aiPendingConfirmations = undefined;
  globalThis.__zaloAdminHistory = undefined;
  globalThis.__zaloInboundDedupe = undefined;
  if (globalThis.__zaloBotPollers) {
    for (const state of globalThis.__zaloBotPollers.values()) {
      state.stopped = true;
      state.abortController?.abort();
    }
  }
  globalThis.__zaloBotPollers = undefined;
}

async function createIsolatedDbContext() {
  const prevUrl = process.env.ADMIN_DB_URL;
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "sta-m3-por-"));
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
      let lastErr = null;
      for (let attempt = 0; attempt < 10; attempt++) {
        triggerGc();
        await new Promise((r) => setTimeout(r, 60));
        triggerGc();
        try {
          fs.rmSync(tmpDir, { recursive: true, force: true });
          lastErr = null;
          break;
        } catch (err) {
          lastErr = err;
        }
      }
      if (lastErr && fs.existsSync(tmpDir)) {
        try {
          fs.rmSync(dbFile, { force: true });
        } catch {}
        try {
          fs.rmSync(tmpDir, { recursive: true, force: true });
        } catch (err) {
          if (!err || err.code !== "EPERM") throw err;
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
    adminId = "adm-p",
    username = `adm_${adminId}`,
    permissions = ["*"],
    isOwner = 1,
    roleId = null,
  } = {}
) {
  const hashed = hashPassword("pass123456");
  let effectiveRoleId = roleId;
  if (!isOwner && !effectiveRoleId) {
    effectiveRoleId = `role-${adminId}`;
    await db.execute({
      sql: `INSERT OR REPLACE INTO admin_roles (id, school_id, name, description, permissions_json)
            VALUES (?, ?, ?, '', ?)`,
      args: [effectiveRoleId, schoolId, `Role ${adminId}`, JSON.stringify(permissions)],
    });
  }
  await db.execute({
    sql: `INSERT OR REPLACE INTO school_admins (id, school_id, username, password, full_name, role_id, is_owner, is_active)
          VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
    args: [adminId, schoolId, username, hashed, `Admin ${adminId}`, effectiveRoleId, isOwner],
  });
  return createSchoolAdminToken({
    adminId,
    schoolId,
    username,
    roleId: effectiveRoleId,
    isOwner: isOwner === 1,
    permissions,
    pwdHash: getPwdHash(hashed),
  });
}

function makeReq(urlPath, { method = "GET", token, headers = {}, body } = {}) {
  const h = new Headers(headers);
  if (token) h.set("authorization", `Bearer ${token}`);
  if (body !== undefined && !h.has("content-type")) {
    h.set("content-type", "application/json");
  }
  return new Request(`http://localhost${urlPath}`, {
    method,
    headers: h,
    body: body !== undefined ? (typeof body === "string" ? body : JSON.stringify(body)) : undefined,
  });
}

// =============================================================================
// T1–T4: /giao-vien (Teacher Portal)
// =============================================================================

test("T1–T4: Teacher login scrypt upgrade, domain isolation, inactive block, pwd change invalidation, schedule/students redaction, update_level 403, suggest_feedback, leaves & Zalo bind", async () => {
  const ctx = await createIsolatedDbContext();
  let db = ctx.db;
  try {
    await db.execute({
      sql: `INSERT INTO schools (id, name, code, domain, subdomain, base_tuition)
            VALUES ('school-b', 'Cơ sở B', 'CSB', 'csb.example.com', 'csb', 1200000)`,
      args: [],
    });
    clearDomainCache();

    // Seed teachers: legacy plaintext '123456' in school-default, inactive teacher, and school-b teacher
    await db.execute({
      sql: `INSERT INTO teachers (id, school_id, name, phone, password, specialty, is_active)
            VALUES
            ('tc-1', 'school-default', 'Cô Lan', '0901110001', '123456', 'Piano', 1),
            ('tc-off', 'school-default', 'Thầy Nghỉ', '0901110002', '123456', 'Guitar', 0),
            ('tc-b', 'school-b', 'Cô B', '0901110003', '123456', 'Vocal', 1)`,
      args: [],
    });

    await db.execute({
      sql: `INSERT INTO level_surcharges (id, school_id, level_name, surcharge_amount, sort_order)
            VALUES
            ('lvl-a1', 'school-default', 'Grade 1', 0, 1),
            ('lvl-a2', 'school-default', 'Grade 2', 100000, 2),
            ('lvl-b1', 'school-b', 'Grade B', 50000, 1)`,
      args: [],
    });

    await db.execute({
      sql: `INSERT INTO classes (id, school_id, name, code, teacher_id, max_students, schedule_json, status)
            VALUES ('cls-t1', 'school-default', 'Piano T2', 'P-T2', 'tc-1', 10, ?, 'active')`,
      args: [JSON.stringify([{ day: "Thứ 2", start_time: "18:00", end_time: "19:30" }])],
    });

    await db.execute({
      sql: `INSERT INTO students (
              id, school_id, student_code, name, phone, level_id, time_slot_id, class_id, teacher_id,
              registered_days, sessions_per_week, hours_per_week, study_time_detail, schedule_details_json,
              is_discount_enabled, discount_percent, tuition_package_id, status
            ) VALUES
            ('stu-t1', 'school-default', 'HS01', 'Bé A1', '0911110001', 'lvl-a1', '', 'cls-t1', 'tc-1',
             'Thứ 2', 1, 1.5, 'Thứ 2 18:00-19:30', ?, 1, 20, 'pkg-1', 'studying'),
            ('stu-tb', 'school-b', 'HS01', 'Bé B1', '0922220001', 'lvl-b1', '', NULL, 'tc-b',
             'Thứ 2', 1, 1.5, 'Thứ 2 18:00-19:30', '[]', 0, 0, NULL, 'studying')`,
      args: [
        JSON.stringify([
          { id: "1", day: "Thứ 2", start_time: "18:00", end_time: "19:30", hours: 1.5 },
        ]),
      ],
    });

    // T1: Missing/wrong password -> 401, inactive -> 404, domain isolation -> 404
    const noPass = await teacherPost(
      makeReq("/api/teacher", {
        method: "POST",
        body: { action: "login_by_phone", phone: "0901110001" },
      })
    );
    assert.equal(noPass.status, 401);

    const wrongPass = await teacherPost(
      makeReq("/api/teacher", {
        method: "POST",
        body: { action: "login_by_phone", phone: "0901110001", password: "wrong" },
      })
    );
    assert.equal(wrongPass.status, 401);

    const inactiveLogin = await teacherPost(
      makeReq("/api/teacher", {
        method: "POST",
        body: { action: "login_by_phone", phone: "0901110002", password: "123456" },
      })
    );
    assert.equal(inactiveLogin.status, 404);

    const crossDomainLogin = await teacherPost(
      makeReq("/api/teacher", {
        method: "POST",
        headers: { host: "csb.example.com" },
        body: { action: "login_by_phone", phone: "0901110001", password: "123456" },
      })
    );
    assert.equal(crossDomainLogin.status, 404);

    // Login with +84 normalization -> upgrades plaintext '123456' to scrypt$
    const loginOk = await teacherPost(
      makeReq("/api/teacher", {
        method: "POST",
        body: { action: "login_by_phone", phone: "84901110001", password: "123456" },
      })
    );
    assert.equal(loginOk.status, 200);
    const loginJson = await loginOk.json();
    const teacherToken1 = loginJson.token;
    assert.ok(teacherToken1);

    const pwdRow = await db.execute("SELECT password FROM teachers WHERE id = 'tc-1'");
    assert.ok(String(pwdRow.rows[0].password).startsWith("scrypt$"));

    // T2: GET /api/teacher?teacher_id=me -> strips financial fields, shows weekly schedule & wallet
    const meRes = await teacherGet(makeReq("/api/teacher?teacher_id=me", { token: teacherToken1 }));
    assert.equal(meRes.status, 200);
    const meJson = await meRes.json();
    assert.equal(meJson.data.students.length, 1);
    const stuView = meJson.data.students[0];
    assert.equal(stuView.level_surcharge, undefined);
    assert.equal(stuView.discount_percent, undefined);
    assert.equal(stuView.tuition_package_id, undefined);
    assert.equal(stuView.balance_minutes, 0);
    const monSchedule = meJson.data.weekly_schedule.find((d) => d.day === "Thứ 2");
    assert.equal(monSchedule.shifts.length, 1);
    assert.equal(monSchedule.shifts[0].students.length, 1);

    // Viewing another teacher -> 403
    const otherTeacher = await teacherGet(
      makeReq("/api/teacher?teacher_id=tc-b", { token: teacherToken1 })
    );
    assert.equal(otherTeacher.status, 403);

    // update_level: cross-school student -> 403; cross-school level -> 403; same-school -> 200
    const crossStuLvl = await teacherPost(
      makeReq("/api/teacher", {
        method: "POST",
        token: teacherToken1,
        body: { action: "update_level", student_id: "stu-tb", new_level_id: "lvl-a2" },
      })
    );
    assert.equal(crossStuLvl.status, 403);

    const crossLvl = await teacherPost(
      makeReq("/api/teacher", {
        method: "POST",
        token: teacherToken1,
        body: { action: "update_level", student_id: "stu-t1", new_level_id: "lvl-b1" },
      })
    );
    assert.equal(crossLvl.status, 403);

    const okLvl = await teacherPost(
      makeReq("/api/teacher", {
        method: "POST",
        token: teacherToken1,
        body: { action: "update_level", student_id: "stu-t1", new_level_id: "lvl-a2" },
      })
    );
    assert.equal(okLvl.status, 200);

    // T3: suggest_feedback as teacher via /api/ai/chat (unconfigured returns false; configured with mocked LLM returns teacher_notes & homework)
    const suggestUnconf = await aiChatPost(
      makeReq("/api/ai/chat", {
        method: "POST",
        token: teacherToken1,
        body: {
          action: "suggest_feedback",
          student_name: "Bé A1",
          subject_name: "Piano",
          rating: 5,
          keywords: "giữ nhịp tốt",
        },
      })
    );
    assert.equal(suggestUnconf.status, 200);
    assert.equal((await suggestUnconf.json()).success, false);

    await db.execute({
      sql: `INSERT OR REPLACE INTO settings (key, value) VALUES
            ('ai_base_url', 'https://mock.ai/v1'),
            ('ai_api_key', 'sk-teacher-mock'),
            ('ai_model', 'gemini-3.8-flash'),
            ('ai_is_active', '1')`,
      args: [],
    });
    const origFetchT3 = globalThis.fetch;
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                role: "assistant",
                content: JSON.stringify({
                  teacher_notes: "Bé A1 hôm nay giữ nhịp rất tốt!",
                  homework: "Luyện tập thêm 15 phút mỗi ngày.",
                }),
              },
            },
          ],
        }),
        { status: 200 }
      );
    try {
      const suggestRes = await aiChatPost(
        makeReq("/api/ai/chat", {
          method: "POST",
          token: teacherToken1,
          body: {
            action: "suggest_feedback",
            student_name: "Bé A1",
            subject_name: "Piano",
            rating: 5,
            keywords: "giữ nhịp tốt",
          },
        })
      );
      assert.equal(suggestRes.status, 200);
      const suggestJson = await suggestRes.json();
      assert.equal(suggestJson.success, true);
      assert.ok(suggestJson.teacher_notes.includes("Bé A1"));
    } finally {
      globalThis.fetch = origFetchT3;
    }

    // T4: request_leave, cancel_leave (pending deleted, approved cannot be deleted), update_zalo_chat_id
    const reqLeaveRes = await teacherPost(
      makeReq("/api/teacher", {
        method: "POST",
        token: teacherToken1,
        body: {
          action: "request_leave",
          leave_date: "2026-12-28",
          shift_desc: "18:00 - 19:30",
          class_id: "cls-t1",
          reason: "Việc gia đình",
        },
      })
    );
    assert.equal(reqLeaveRes.status, 200);
    const leaveId1 = (await reqLeaveRes.json()).leave_id;

    const cancelLeaveRes = await teacherPost(
      makeReq("/api/teacher", {
        method: "POST",
        token: teacherToken1,
        body: { action: "cancel_leave", leave_id: leaveId1 },
      })
    );
    assert.equal(cancelLeaveRes.status, 200);
    const checkDel = await db.execute({
      sql: "SELECT id FROM teacher_leaves WHERE id = ?",
      args: [leaveId1],
    });
    assert.equal(checkDel.rows.length, 0);

    // Approved leave cannot be cancelled
    await db.execute({
      sql: `INSERT INTO teacher_leaves (id, school_id, teacher_id, leave_date, reason, status)
            VALUES ('tl-app', 'school-default', 'tc-1', '2026-12-29', 'Ốm', 'approved')`,
      args: [],
    });
    await teacherPost(
      makeReq("/api/teacher", {
        method: "POST",
        token: teacherToken1,
        body: { action: "cancel_leave", leave_id: "tl-app" },
      })
    );
    const checkApp = await db.execute("SELECT id FROM teacher_leaves WHERE id = 'tl-app'");
    assert.equal(checkApp.rows.length, 1);

    // Zalo Chat ID rejects phone numbers, accepts valid Chat ID
    const badZalo = await teacherPost(
      makeReq("/api/teacher", {
        method: "POST",
        token: teacherToken1,
        body: { action: "update_zalo_chat_id", zalo_chat_id: "0912345678" },
      })
    );
    assert.equal(badZalo.status, 400);

    const goodZalo = await teacherPost(
      makeReq("/api/teacher", {
        method: "POST",
        token: teacherToken1,
        body: { action: "update_zalo_chat_id", zalo_chat_id: "0277a920c77f2e21776e" },
      })
    );
    assert.equal(goodZalo.status, 200);

    // T1: Password change invalidates old token; logout clears cookie
    const chgPassRes = await teacherPost(
      makeReq("/api/teacher", {
        method: "POST",
        token: teacherToken1,
        body: {
          action: "change_password",
          current_password: "123456",
          new_password: "newpass123",
          confirm_password: "newpass123",
        },
      })
    );
    assert.equal(chgPassRes.status, 200);
    const teacherToken2 = (await chgPassRes.json()).token;

    const oldTokenAttempt = await teacherGet(
      makeReq("/api/teacher?teacher_id=me", { token: teacherToken1 })
    );
    assert.equal(oldTokenAttempt.status, 401);

    const newTokenAttempt = await teacherGet(
      makeReq("/api/teacher?teacher_id=me", { token: teacherToken2 })
    );
    assert.equal(newTokenAttempt.status, 200);

    const logoutRes = await teacherPost(
      makeReq("/api/teacher", { method: "POST", body: { action: "logout" } })
    );
    assert.equal(logoutRes.status, 200);
    assert.ok((logoutRes.headers.get("set-cookie") || "").includes("teacher_session_token=;"));
  } finally {
    db = null;
    await ctx.cleanup();
  }
});

// =============================================================================
// P1–P4: /phu-huynh (Parent Portal)
// =============================================================================

test("P1–P4: Parent lookup, /api/resolve-domain, confirm_payment 403, student zalo_chat_id, diary/VietQR, report_absence + schedule_makeup + is_full lock, feedbacks", async () => {
  const ctx = await createIsolatedDbContext();
  let db = ctx.db;
  try {
    const adminToken = await seedAdmin(db, { schoolId: "school-default", adminId: "adm-par" });
    await db.execute({
      sql: `UPDATE schools SET sepay_bank_name = 'MBBank', sepay_account_number = '0123456789', sepay_prefix = 'HP', base_tuition = 1000000 WHERE id = 'school-default'`,
      args: [],
    });
    await db.execute({
      sql: `INSERT INTO schools (id, name, code, domain, subdomain, base_tuition)
            VALUES ('school-b', 'Cơ sở B', 'CSB', 'csb.music.vn', 'csb', 1500000)`,
      args: [],
    });
    clearDomainCache();

    // Resolve domain tests
    const localRes = await resolveDomainGet(
      makeReq("/api/resolve-domain", { headers: { host: "localhost:3000" } })
    );
    assert.equal((await localRes.json()).matched, false);

    const customRes = await resolveDomainGet(
      makeReq("/api/resolve-domain", { headers: { host: "csb.music.vn" } })
    );
    const customJson = await customRes.json();
    assert.equal(customJson.matched, true);
    assert.equal(customJson.school.id, "school-b");

    // Seed teacher, full class (max=1), open class (max=5), students, and lesson diary
    await db.execute({
      sql: `INSERT INTO teachers (id, school_id, name, phone, password, is_active)
            VALUES ('tc-p1', 'school-default', 'Thầy Hùng', '0905551111', '123456', 1)`,
      args: [],
    });
    await db.execute({
      sql: `INSERT INTO classes (id, school_id, name, code, teacher_id, max_students, schedule_json, status)
            VALUES
            ('cls-open', 'school-default', 'Lớp Mở', 'OPEN', 'tc-p1', 5, ?, 'active'),
            ('cls-full', 'school-default', 'Lớp Đầy', 'FULL', 'tc-p1', 1, ?, 'active')`,
      args: [
        JSON.stringify([{ day: "Thứ 3", start_time: "18:00", end_time: "19:30" }]),
        JSON.stringify([{ day: "Thứ 4", start_time: "18:00", end_time: "19:30" }]),
      ],
    });
    const stuSchedule = JSON.stringify([
      { id: "1", day: "Thứ 2", start_time: "18:00", end_time: "19:30", hours: 1.5 },
    ]);
    const fullOccupantSchedule = JSON.stringify([
      { id: "1", day: "Thứ 4", start_time: "18:00", end_time: "19:30", hours: 1.5 },
    ]);
    await db.execute({
      sql: `INSERT INTO students (
              id, school_id, student_code, name, phone, level_id, time_slot_id, class_id, teacher_id,
              registered_days, sessions_per_week, hours_per_week, study_time_detail, schedule_details_json,
              start_date, status
            ) VALUES
            ('stu-p1', 'school-default', 'HS01', 'Bé Nam', '0912000111', '', '', 'cls-open', 'tc-p1',
             'Thứ 2', 1, 1.5, 'Thứ 2 18:00-19:30', ?, '2026-11-01', 'studying'),
            ('stu-p-full', 'school-default', 'HS02', 'Bé Chiếm Chỗ', '0912000222', '', '', 'cls-full', 'tc-p1',
             'Thứ 4', 1, 1.5, 'Thứ 4 18:00-19:30', ?, '2026-11-01', 'studying')`,
      args: [stuSchedule, fullOccupantSchedule],
    });
    await db.execute({
      sql: `INSERT INTO lessons (id, student_id, date, start_time, planned_minutes, actual_minutes, class_id, teacher_id, kind, status, teacher_notes, homework, rating)
            VALUES ('les-p1', 'stu-p1', '2026-12-07', '18:00', 90, 90, 'cls-open', 'tc-p1', 'regular', 'attended', 'Con tập rất tốt', 'Ôn bài trang 12', 5)`,
      args: [],
    });

    // P1 & P2: Login by phone (+84 normalized) and by student_code
    const loginPhoneRes = await parentPost(
      makeReq("/api/parent", { method: "POST", body: { action: "login", phone: "84912000111" } })
    );
    assert.equal(loginPhoneRes.status, 200);
    const loginPhoneJson = await loginPhoneRes.json();
    const parentToken = loginPhoneJson.token;
    assert.ok(parentToken);
    const stuData = loginPhoneJson.data.students[0];
    assert.equal(stuData.student_code, "HS01");
    assert.equal(stuData.teacher_name, "Thầy Hùng");
    assert.equal(stuData.bank_info.account_number, "0123456789");
    assert.equal(stuData.lesson_history.length, 1);
    assert.equal(stuData.lesson_history[0].homework, "Ôn bài trang 12");
    assert.ok(stuData.total_tuition_due >= 1000000);

    const loginCodeRes = await parentPost(
      makeReq("/api/parent", { method: "POST", body: { action: "login", phone: "HS01" } })
    );
    assert.equal(loginCodeRes.status, 200);

    // confirm_payment -> 403
    const confirmPayRes = await parentPost(
      makeReq("/api/parent", {
        method: "POST",
        token: parentToken,
        body: { action: "confirm_payment" },
      })
    );
    assert.equal(confirmPayRes.status, 403);

    // update_student_zalo_chat_id scoped to own child; rejects other child (403) & phone (400)
    const otherChildZalo = await parentPost(
      makeReq("/api/parent", {
        method: "POST",
        token: parentToken,
        body: {
          action: "update_student_zalo_chat_id",
          student_id: "stu-p-full",
          zalo_chat_id: "abc123456789",
        },
      })
    );
    assert.equal(otherChildZalo.status, 403);

    const bindZalo = await parentPost(
      makeReq("/api/parent", {
        method: "POST",
        token: parentToken,
        body: {
          action: "update_student_zalo_chat_id",
          student_id: "stu-p1",
          zalo_chat_id: "0277a920c77f2e21776e",
        },
      })
    );
    assert.equal(bindZalo.status, 200);

    // P3: report_absence + schedule_makeup + is_full lock
    const reportOtherRes = await makeupsPost(
      makeReq("/api/makeups", {
        method: "POST",
        token: parentToken,
        body: {
          action: "report_absence",
          student_id: "stu-p-full",
          absence_date: "2026-12-14",
          absence_reason: "Nghỉ",
        },
      })
    );
    assert.equal(reportOtherRes.status, 403);

    const reportOkRes = await makeupsPost(
      makeReq("/api/makeups", {
        method: "POST",
        token: parentToken,
        body: {
          action: "report_absence",
          student_id: "stu-p1",
          absence_date: "2026-12-14",
          absence_reason: "Bị ốm",
        },
      })
    );
    assert.equal(reportOkRes.status, 200);
    const reportOkJson = await reportOkRes.json();
    const makeupId = reportOkJson.id;
    assert.ok(makeupId);

    // Verify REFUND ledger + absent_excused lesson created
    const refundLedger = await db.execute({
      sql: "SELECT minutes, type FROM hour_ledger WHERE student_id = 'stu-p1' AND ref_id = ?",
      args: [makeupId],
    });
    assert.equal(refundLedger.rows.length, 1);
    assert.equal(refundLedger.rows[0].type, "REFUND");
    assert.equal(Number(refundLedger.rows[0].minutes), 90);

    // Full class blocks self-service schedule_makeup (2026-12-23 is Wednesday = Thứ 4)
    const fullCap = computeMakeupRangeCapacity(
      {
        id: "cls-full",
        name: "Lớp Đầy",
        student_count: 1,
        max_capacity: 1,
        is_full: true,
        shifts: [{ start_time: "18:00", end_time: "19:30", is_full: true, max_capacity: 1 }],
        students_in_day: [{ id: "stu-p-full", start_time: "18:00", end_time: "19:30" }],
      },
      "18:00",
      "19:30"
    );
    assert.equal(fullCap.isFull, true);

    const bookFullRes = await makeupsPost(
      makeReq("/api/makeups", {
        method: "POST",
        token: parentToken,
        body: {
          action: "schedule_makeup",
          makeup_id: makeupId,
          makeup_date: "2026-12-23",
          makeup_start_time: "18:00",
          makeup_end_time: "19:30",
          makeup_minutes: 90,
          class_id: "cls-full",
        },
      })
    );
    assert.equal(bookFullRes.status, 400);
    const bookFullJson = await bookFullRes.json();
    assert.ok(bookFullJson.message.includes("HẾT CHỖ"));

    // Open class succeeds (2026-12-22 is Tuesday = Thứ 3)
    const bookOpenRes = await makeupsPost(
      makeReq("/api/makeups", {
        method: "POST",
        token: parentToken,
        body: {
          action: "schedule_makeup",
          makeup_id: makeupId,
          makeup_date: "2026-12-22",
          makeup_start_time: "18:00",
          makeup_end_time: "19:30",
          makeup_minutes: 90,
          class_id: "cls-open",
        },
      })
    );
    assert.equal(bookOpenRes.status, 200);

    // P4: Parent Feedbacks POST/GET/PATCH
    const fbPostRes = await feedbacksParentPost(
      makeReq("/api/feedbacks/parent", {
        method: "POST",
        token: parentToken,
        body: {
          student_id: "stu-p1",
          student_name: "Bé Nam",
          parent_name: "Mẹ Nam",
          parent_phone: "0912000111",
          category: "teaching",
          rating: 5,
          content: "Thầy giảng rất dễ hiểu!",
        },
      })
    );
    assert.equal(fbPostRes.status, 200);
    const fbId = (await fbPostRes.json()).data.id;

    const fbGetRes = await feedbacksParentGet(
      makeReq("/api/feedbacks/parent", { token: adminToken })
    );
    assert.equal(fbGetRes.status, 200);
    const fbList = (await fbGetRes.json()).data;
    assert.equal(fbList.length, 1);

    const fbPatchRes = await feedbacksParentPatch(
      makeReq("/api/feedbacks/parent", {
        method: "PATCH",
        token: adminToken,
        body: { id: fbId, status: "resolved", response_note: "Cảm ơn phụ huynh!" },
      })
    );
    assert.equal(fbPatchRes.status, 200);

    const fbAfterPatch = await db.execute({
      sql: "SELECT status, response_note FROM parent_feedbacks WHERE id = ?",
      args: [fbId],
    });
    assert.equal(fbAfterPatch.rows[0].status, "resolved");
    assert.equal(fbAfterPatch.rows[0].response_note, "Cảm ơn phụ huynh!");
  } finally {
    db = null;
    await ctx.cleanup();
  }
});

// =============================================================================
// S1–S3: /he-thong (Super Admin Portal + Localhost Guard + Backoffice Isolation)
// =============================================================================

test("S1–S3: Localhost Guard proxy.ts, Super Admin auth & pwdHash invalidation, Schools/Admins/IP/AI config, System Feedbacks, TpTeam CRUD, Upgrade status & Guardrail #8", async () => {
  const ctx = await createIsolatedDbContext();
  let db = ctx.db;
  const origUser = process.env.SYSTEM_ADMIN_USERNAME;
  const origPass = process.env.SYSTEM_ADMIN_PASSWORD;
  process.env.SYSTEM_ADMIN_USERNAME = "sysroot";
  process.env.SYSTEM_ADMIN_PASSWORD = "syspass@2026";
  try {
    // S1: Localhost Guard (proxy.ts + localhostGuard.ts)
    const blockedRes = proxy(
      new Request("http://example.com/he-thong", {
        headers: { host: "example.com", "x-forwarded-for": "203.0.113.5" },
      })
    );
    assert.equal(blockedRes.status, 404);

    // Spoofed Host: localhost behind external x-forwarded-for MUST return 404
    const spoofedRes = proxy(
      new Request("http://localhost/api/system", {
        headers: { host: "localhost", "x-forwarded-for": "203.0.113.5" },
      })
    );
    assert.equal(spoofedRes.status, 404);

    // Loopback allowed
    const loopbackRes = proxy(
      new Request("http://localhost/he-thong", {
        headers: { host: "localhost", "x-forwarded-for": "::ffff:127.0.0.1" },
      })
    );
    assert.equal(loopbackRes.status, 200);

    // HETHONG_ALLOWED_IPS & HETHONG_GUARD=off
    assert.equal(
      isLocalhostRequestAllowed(new Headers({ "x-forwarded-for": "10.8.0.2" }), {
        HETHONG_ALLOWED_IPS: "10.8.0.2",
      }),
      true
    );
    assert.equal(
      isLocalhostRequestAllowed(new Headers({ "x-forwarded-for": "203.0.113.9" }), {
        HETHONG_GUARD: "off",
      }),
      true
    );

    // Super Admin login + PUT change_credentials invalidates old token
    const sysLoginRes = await systemAuthPost(
      makeReq("/api/system/auth", {
        method: "POST",
        body: { username: "sysroot", password: "syspass@2026" },
      })
    );
    assert.equal(sysLoginRes.status, 200);
    const sysToken1 = (await sysLoginRes.json()).token;

    const sysCheck1 = await systemAuthGet(makeReq("/api/system/auth", { token: sysToken1 }));
    assert.equal(sysCheck1.status, 200);

    // S2: Create school, edit school, create school admin, update_school_ip, save_ai_config, delete_school
    const createSchRes = await systemPost(
      makeReq("/api/system", {
        method: "POST",
        token: sysToken1,
        body: {
          action: "create_school",
          name: "Chi nhánh Quận 7",
          code: "CNQ7",
          domain: "q7.academy.vn",
          subdomain: "q7",
        },
      })
    );
    assert.equal(createSchRes.status, 200);
    const newSchoolId = (await createSchRes.json()).school_id;

    // Duplicate school code rejected
    const dupCodeRes = await systemPost(
      makeReq("/api/system", {
        method: "POST",
        token: sysToken1,
        body: { action: "create_school", name: "Trùng mã", code: "cnq7" },
      })
    );
    assert.equal(dupCodeRes.status, 400);

    const createAdmRes = await systemPost(
      makeReq("/api/system", {
        method: "POST",
        token: sysToken1,
        body: {
          action: "create_admin",
          school_id: newSchoolId,
          username: "admin_q7",
          password: "password123",
          full_name: "Quản lý Q7",
        },
      })
    );
    assert.equal(createAdmRes.status, 200);

    const ipCfgRes = await systemPost(
      makeReq("/api/system", {
        method: "POST",
        token: sysToken1,
        body: {
          action: "update_school_ip",
          school_id: newSchoolId,
          ip_restriction_enabled: 1,
          allowed_ips: "127.0.0.1, 10.0.0.5",
        },
      })
    );
    assert.equal(ipCfgRes.status, 200);

    const saveAiRes = await systemPost(
      makeReq("/api/system", {
        method: "POST",
        token: sysToken1,
        body: {
          action: "save_ai_config",
          ai_base_url: "https://api.example.ai/v1",
          ai_api_key: "sk-test-123",
          ai_model: "gemini-3.8-flash",
          ai_is_active: true,
        },
      })
    );
    assert.equal(saveAiRes.status, 200);

    const sysGetRes = await systemGet(makeReq("/api/system", { token: sysToken1 }));
    const sysGetJson = await sysGetRes.json();
    assert.equal(sysGetJson.data.ai_config.ai_api_key, "sk-test-123");
    assert.ok(
      sysGetJson.data.schools.some((s) => s.id === newSchoolId && s.domain === "q7.academy.vn")
    );

    // S3: System Team CRUD + Internal Feedbacks (school admin vs super admin field stripping)
    const teamCreateRes = await systemTeamPost(
      makeReq("/api/system/team", {
        method: "POST",
        token: sysToken1,
        body: { action: "create", name: "Dev A", role: "developer", phone: "0909000111" },
      })
    );
    assert.equal(teamCreateRes.status, 200);
    const memberId = (await teamCreateRes.json()).data.id;

    const schoolAdminToken = await seedAdmin(db, { schoolId: newSchoolId, adminId: "adm-sfb" });
    const sfbPostRes = await feedbacksSystemPost(
      makeReq("/api/feedbacks/system", {
        method: "POST",
        token: schoolAdminToken,
        body: {
          school_id: newSchoolId,
          title: "Thêm báo cáo tuần",
          content: "Mong muốn có báo cáo tuần",
        },
      })
    );
    assert.equal(sfbPostRes.status, 200);
    const sfbId = (await sfbPostRes.json()).data.id;

    const assignRes = await feedbacksSystemPatch(
      makeReq("/api/feedbacks/system", {
        method: "PATCH",
        token: sysToken1,
        body: { id: sfbId, action: "assign", assignee_id: memberId, assignee_name: "Dev A" },
      })
    );
    assert.equal(assignRes.status, 200);

    // School Admin GET /api/feedbacks/system MUST strip TpTeam fields (assignee_name, completed_by)
    const sfbSchoolGet = await feedbacksSystemGet(
      makeReq("/api/feedbacks/system", { token: schoolAdminToken })
    );
    const sfbSchoolRow = (await sfbSchoolGet.json()).data[0];
    assert.equal(sfbSchoolRow.assignee_name, undefined);
    assert.equal(sfbSchoolRow.completed_by, undefined);

    // Super Admin GET /api/feedbacks/system sees assignee_name
    const sfbSysGet = await feedbacksSystemGet(
      makeReq("/api/feedbacks/system", { token: sysToken1 })
    );
    const sfbSysRow = (await sfbSysGet.json()).data.find((r) => r.id === sfbId);
    assert.equal(sfbSysRow.assignee_name, "Dev A");

    const completeRes = await feedbacksSystemPatch(
      makeReq("/api/feedbacks/system", {
        method: "PATCH",
        token: sysToken1,
        body: { id: sfbId, action: "complete", admin_reply: "Đã hoàn thành!" },
      })
    );
    assert.equal(completeRes.status, 200);

    const teamGetRes = await systemTeamGet(makeReq("/api/system/team", { token: sysToken1 }));
    const teamList = (await teamGetRes.json()).data;
    assert.ok(teamList.some((m) => m.id === memberId && m.name === "Dev A"));

    // Upgrade auth guard & upgrade/status public vs super admin gating
    const unauthUpgrade = await systemUpgradePost(
      makeReq("/api/system/upgrade", { method: "POST" })
    );
    assert.equal(unauthUpgrade.status, 401);

    const publicStatusRes = await systemUpgradeStatusGet(
      makeReq("/api/system/upgrade/status?check_git=1")
    );
    const publicStatusJson = await publicStatusRes.json();
    assert.equal(publicStatusJson.success, true);
    assert.equal(publicStatusJson.maintenance, false);
    assert.equal(publicStatusJson.has_update, undefined);
    assert.deepEqual(publicStatusJson.upgrade_logs, []);

    // Change Super Admin credentials -> old token invalidated! (chdir to tmpDir so .env is never touched)
    const prevCwdSys = process.cwd();
    process.chdir(ctx.tmpDir);
    let chgCredsRes;
    try {
      chgCredsRes = await systemAuthPut(
        makeReq("/api/system/auth", {
          method: "PUT",
          token: sysToken1,
          body: {
            current_password: "syspass@2026",
            new_username: "sysroot2",
            new_password: "newsyspass@2026",
            confirm_password: "newsyspass@2026",
          },
        })
      );
    } finally {
      process.chdir(prevCwdSys);
    }
    assert.equal(chgCredsRes.status, 200);
    const sysToken2 = (await chgCredsRes.json()).token;
    assert.equal(
      (await systemAuthGet(makeReq("/api/system/auth", { token: sysToken1 }))).status,
      401
    );
    assert.equal(
      (await systemAuthGet(makeReq("/api/system/auth", { token: sysToken2 }))).status,
      200
    );

    // Cleanup school
    const delSchRes = await systemPost(
      makeReq("/api/system", {
        method: "POST",
        token: sysToken2,
        body: { action: "delete_school", school_id: newSchoolId },
      })
    );
    assert.equal(delSchRes.status, 200);

    // Guardrail #8 check: public portals must never leak /he-thong
    const publicFiles = [
      "src/lib/zaloAssistantCommands.ts",
      "src/features/parent/components/ParentPortal.tsx",
      "src/app/giao-vien/page.tsx",
    ];
    for (const rel of publicFiles) {
      const content = fs.readFileSync(path.join(ROOT_DIR, rel), "utf8");
      assert.ok(!content.includes("/he-thong"), `${rel} must not leak /he-thong`);
    }
  } finally {
    if (origUser === undefined) delete process.env.SYSTEM_ADMIN_USERNAME;
    else process.env.SYSTEM_ADMIN_USERNAME = origUser;
    if (origPass === undefined) delete process.env.SYSTEM_ADMIN_PASSWORD;
    else process.env.SYSTEM_ADMIN_PASSWORD = origPass;
    db = null;
    await ctx.cleanup();
  }
});

// =============================================================================
// I1: AI Assistant (All 25 Tools + RBAC + 2-Step Confirm + askAiAssistantDetailed)
// =============================================================================

test("I1: All 25 AI tools execute cleanly against real SQLite DB with RBAC, school isolation, 2-step confirm & mocked LLM tool loop", async () => {
  const ctx = await createIsolatedDbContext();
  let db = ctx.db;
  try {
    assert.equal(AI_ADMIN_TOOLS.length, 25, "Expected 25 AI tools");
    for (const t of AI_ADMIN_TOOLS) {
      assert.ok(
        AI_TOOL_PERMISSION_MAP[t.function.name],
        `Missing RBAC mapping for ${t.function.name}`
      );
    }

    const ownerToken = await seedAdmin(db, { schoolId: "school-default", adminId: "adm-ai-1" });
    const readOnlyToken = await seedAdmin(db, {
      schoolId: "school-default",
      adminId: "adm-ai-ro",
      isOwner: 0,
      permissions: ["students.view"],
    });
    await db.execute({
      sql: `INSERT INTO schools (id, name, code, base_tuition, zalo_bot_token, zalo_admin_chat_id)
            VALUES ('school-b', 'Cơ sở B', 'CSB', 1000000, '', '')`,
      args: [],
    });
    await db.execute({
      sql: `UPDATE schools SET zalo_bot_token = '123:ai-bot', zalo_admin_chat_id = '999888777' WHERE id = 'school-default'`,
      args: [],
    });
    await db.execute({
      sql: `INSERT INTO zalo_inbound_messages (id, school_id, chat_id, from_name, message_text)
            VALUES ('zmsg-1', 'school-default', '0277a920c77f2e21776e', 'Phụ huynh Hoa', 'Xin chào')`,
      args: [],
    });

    const ownerCtx = { isOwner: true, permissions: ["*"] };
    const roCtx = { isOwner: false, permissions: ["students.view"] };

    // RBAC denial check
    const deniedWrite = await executeAiAdminTool(
      "create_student_action",
      { name: "Blocked" },
      "school-default",
      roCtx
    );
    assert.equal(deniedWrite.success, false);

    // 1–10 + 11–25: Exercise ALL 25 AI tools end-to-end
    // 11. create_student_action (with Vietnamese catalog auto-creation)
    const tCreateSt = await executeAiAdminTool(
      "create_student_action",
      {
        name: "Nguyễn Minh Khang",
        phone: "0912345001",
        zalo_chat_id: "0277a920c77f2e21776e",
        subject_name: "Piano",
        level_name: "Vỡ lòng",
        days_of_week: "Thứ 2, Thứ 4",
        time_detail: "18:00 - 19:30",
        start_date: "2026-11-01",
      },
      "school-default",
      ownerCtx
    );
    assert.equal(tCreateSt.success, true);

    // 12. update_student_action
    const tUpdateSt = await executeAiAdminTool(
      "update_student_action",
      {
        student_name_or_code: "Nguyễn Minh Khang",
        discount_percent: 10,
        discount_reason: "Anh em",
      },
      "school-default",
      ownerCtx
    );
    assert.equal(tUpdateSt.success, true);

    // 22. manage_teacher_action (create -> update -> delete 2-step confirm)
    const tCreateTc = await executeAiAdminTool(
      "manage_teacher_action",
      { action: "create", name: "Thầy Minh", phone: "0903334445", specialty: "Piano" },
      "school-default",
      ownerCtx
    );
    assert.equal(tCreateTc.success, true);

    // 23. manage_class_action (create -> update)
    const tCreateCls = await executeAiAdminTool(
      "manage_class_action",
      {
        action: "create",
        name: "Piano Tối A",
        subject_name: "Piano",
        teacher_name: "Thầy Minh",
        max_students: 8,
        days: "Thứ 2, Thứ 4",
        start_time: "18:00",
        end_time: "19:30",
      },
      "school-default",
      ownerCtx
    );
    assert.equal(tCreateCls.success, true);

    // Assign student to teacher/class
    await executeAiAdminTool(
      "update_student_action",
      {
        student_name_or_code: "Nguyễn Minh Khang",
        class_name: "Piano Tối A",
        teacher_name: "Thầy Minh",
      },
      "school-default",
      ownerCtx
    );

    // 14. mark_attendance_action
    const tMarkAtt = await executeAiAdminTool(
      "mark_attendance_action",
      {
        student_name_or_code: "Nguyễn Minh Khang",
        date: "2026-12-07",
        status: "attended",
        notes: "Tốt",
        homework: "Luyện gam C",
        rating: 5,
      },
      "school-default",
      ownerCtx
    );
    assert.equal(tMarkAtt.success, true);

    // 15. change_student_status_action (reserve -> resume)
    const tReserve = await executeAiAdminTool(
      "change_student_status_action",
      { student_name_or_code: "Nguyễn Minh Khang", action_type: "reserve", reason: "Du lịch" },
      "school-default",
      ownerCtx
    );
    assert.equal(tReserve.success, true);
    const tResume = await executeAiAdminTool(
      "change_student_status_action",
      { student_name_or_code: "Nguyễn Minh Khang", action_type: "resume", reason: "Đi học lại" },
      "school-default",
      ownerCtx
    );
    assert.equal(tResume.success, true);

    // 17. manage_tuition_override_action
    const tOverride = await executeAiAdminTool(
      "manage_tuition_override_action",
      {
        student_name_or_code: "Nguyễn Minh Khang",
        month: "2026-12",
        amount: 850000,
        note: "Ưu đãi AI",
      },
      "school-default",
      ownerCtx
    );
    assert.equal(tOverride.success, true);

    // 16. record_payment_action
    const tPayment = await executeAiAdminTool(
      "record_payment_action",
      { student_name_or_code: "Nguyễn Minh Khang", action_type: "mark_paid", month: "2026-11" },
      "school-default",
      ownerCtx
    );
    assert.equal(tPayment.success, true);

    // 18. schedule_makeup_action (report_absence -> schedule -> complete)
    const tAbs = await executeAiAdminTool(
      "schedule_makeup_action",
      {
        action: "report_absence",
        student_name_or_code: "Nguyễn Minh Khang",
        absence_date: "2026-12-09",
      },
      "school-default",
      ownerCtx
    );
    assert.equal(tAbs.success, true);

    const tSchedMk = await executeAiAdminTool(
      "schedule_makeup_action",
      {
        action: "schedule",
        student_name_or_code: "Nguyễn Minh Khang",
        makeup_date: "2026-12-16",
        makeup_time: "18:00 - 19:30",
      },
      "school-default",
      ownerCtx
    );
    assert.equal(tSchedMk.success, true);

    const tCompMk = await executeAiAdminTool(
      "schedule_makeup_action",
      { action: "complete", student_name_or_code: "Nguyễn Minh Khang", makeup_date: "2026-12-16" },
      "school-default",
      ownerCtx
    );
    assert.equal(tCompMk.success, true);

    // 19. review_teacher_leave_action
    await db.execute({
      sql: `INSERT INTO teacher_leaves (id, school_id, teacher_id, leave_date, reason, status)
            VALUES ('tl-ai-1', 'school-default', (SELECT id FROM teachers WHERE name = 'Thầy Minh' LIMIT 1), '2026-12-20', 'Bận', 'pending')`,
      args: [],
    });
    const tReviewLeave = await executeAiAdminTool(
      "review_teacher_leave_action",
      { teacher_name_or_leave_id: "Thầy Minh", decision: "approve" },
      "school-default",
      ownerCtx
    );
    assert.equal(tReviewLeave.success, true);

    // 20. send_tuition_reminder_action + 21. update_sepay_settings_action
    const origFetch = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      if (String(url).includes("bot-api.zaloplatforms.com")) {
        return new Response(JSON.stringify({ ok: true, result: { message_id: "z-ai" } }), {
          status: 200,
        });
      }
      // Mocked LLM completion for askAiAssistantDetailed
      const reqBody = JSON.parse(String(init.body));
      const hasToolMsg = reqBody.messages.some((m) => m.role === "tool");
      if (!hasToolMsg) {
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  role: "assistant",
                  content: null,
                  tool_calls: [
                    {
                      id: "call_1",
                      type: "function",
                      function: {
                        name: "update_student_action",
                        arguments: JSON.stringify({
                          student_name_or_code: "Nguyễn Minh Khang",
                          discount_percent: 15,
                          discount_reason: "Cập nhật qua AI",
                        }),
                      },
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200 }
        );
      }
      return new Response(
        JSON.stringify({
          choices: [
            { message: { role: "assistant", content: "Đã cập nhật hồ sơ cho Nguyễn Minh Khang!" } },
          ],
        }),
        { status: 200 }
      );
    };

    try {
      const tRemind = await executeAiAdminTool(
        "send_tuition_reminder_action",
        { student_name_or_code: "Nguyễn Minh Khang", month: "2026-12" },
        "school-default",
        ownerCtx
      );
      assert.equal(tRemind.success, true);

      const tSepayUpd = await executeAiAdminTool(
        "update_sepay_settings_action",
        { bank_name: "MBBank", account_number: "9988776655", prefix: "HP" },
        "school-default",
        ownerCtx
      );
      assert.equal(tSepayUpd.success, true);

      const tSepayKeyConfirm = await executeAiAdminTool(
        "update_sepay_settings_action",
        { api_key: "sk_live_sepay_123456" },
        "school-default",
        ownerCtx
      );
      assert.equal(tSepayKeyConfirm.requires_confirmation, true);
      const tSepayKeyDone = await executeAiAdminTool(
        "update_sepay_settings_action",
        tSepayKeyConfirm.confirm_args,
        "school-default",
        ownerCtx,
        { confirmed: true }
      );
      assert.equal(tSepayKeyDone.success, true);

      // 24. manage_catalog_action (subject)
      const tCatalog = await executeAiAdminTool(
        "manage_catalog_action",
        { entity: "subject", action: "create", name: "Guitar" },
        "school-default",
        ownerCtx
      );
      assert.equal(tCatalog.success, true);

      // 25. manage_staff_action (2-step confirmation + privilege escalation guard)
      const tStaffNeedConfirm = await executeAiAdminTool(
        "manage_staff_action",
        { action: "create_role", role_name: "Thu ngân AI", permissions: ["tuition.view"] },
        "school-default",
        ownerCtx
      );
      assert.equal(tStaffNeedConfirm.requires_confirmation, true);
      const tStaffConfirmed = await executeAiAdminTool(
        "manage_staff_action",
        tStaffNeedConfirm.confirm_args,
        "school-default",
        ownerCtx,
        { confirmed: true }
      );
      assert.equal(tStaffConfirmed.success, true);

      // 1–10: All 10 query tools
      const queryCalls = [
        ["get_school_overview_query", { month: "2026-12" }],
        ["get_unpaid_students_query", { month: "2026-12" }],
        [
          "lookup_student_detail_query",
          { student_name_or_code: "Nguyễn Minh Khang", month: "2026-12" },
        ],
        ["list_students_query", { search: "Khang" }],
        ["get_schedule_query", { day_of_week: "Thứ 2" }],
        ["get_pending_requests_query", {}],
        ["get_recent_zalo_chats_query", {}],
        ["get_sepay_settings_query", {}],
        ["list_center_catalog_query", { type: "all" }],
        ["get_center_operations_query", { report_type: "class_occupancy" }],
      ];
      for (const [qName, qArgs] of queryCalls) {
        const qRes = await executeAiAdminTool(qName, qArgs, "school-default", ownerCtx);
        assert.equal(qRes.success, true, `${qName} should succeed`);
      }

      // Cross-school isolation: school-b query sees 0 students
      const schoolBStudents = await executeAiAdminTool(
        "list_students_query",
        {},
        "school-b",
        ownerCtx
      );
      assert.equal(schoolBStudents.data.total, 0);

      // 13. delete_student_action via 2-step Confirm Guard + POST /api/ai/chat
      const tDelConfirm = await executeAiAdminTool(
        "delete_student_action",
        { student_name_or_code: "Nguyễn Minh Khang" },
        "school-default",
        ownerCtx
      );
      assert.equal(tDelConfirm.requires_confirmation, true);

      // Test confirm guard via /api/ai/chat (off-topic clears, then save + OK executes)
      savePendingConfirmation("web:school-default:adm-ai-1", {
        schoolId: "school-default",
        toolName: "delete_student_action",
        args: tDelConfirm.confirm_args,
        summaryText: tDelConfirm.message,
      });
      assert.equal(classifyConfirmationReply("OK"), "confirm");
      assert.equal(classifyConfirmationReply("Hủy"), "cancel");
      assert.equal(classifyConfirmationReply("Xem doanh thu"), "other");

      // Cancel via chat
      const cancelChatRes = await aiChatPost(
        makeReq("/api/ai/chat", {
          method: "POST",
          token: ownerToken,
          body: { action: "chat", message: "Hủy" },
        })
      );
      assert.equal((await cancelChatRes.json()).mutated, false);
      assert.equal(getPendingConfirmation("web:school-default:adm-ai-1"), null);

      // Configure AI in DB and test askAiAssistantDetailed mocked LLM round -> mutated: true
      await db.execute({
        sql: `INSERT OR REPLACE INTO settings (key, value) VALUES
              ('ai_base_url', 'https://mock.ai/v1'),
              ('ai_api_key', 'sk-mock'),
              ('ai_model', 'gemini-3.8-flash'),
              ('ai_is_active', '1')`,
        args: [],
      });
      const aiRes = await askAiAssistantDetailed({
        userMessage: "Cập nhật lý do giảm cho Khang",
        schoolId: "school-default",
        sessionKey: "web:school-default:adm-ai-1",
        isOwner: true,
        permissions: ["*"],
      });
      assert.equal(aiRes.mutated, true);
      assert.ok(aiRes.reply.includes("Nguyễn Minh Khang"));

      // /api/ai/chat status & reset
      const stRes = await aiChatPost(
        makeReq("/api/ai/chat", {
          method: "POST",
          token: readOnlyToken,
          body: { action: "status" },
        })
      );
      assert.equal((await stRes.json()).is_ready, true);

      const rstRes = await aiChatPost(
        makeReq("/api/ai/chat", { method: "POST", token: ownerToken, body: { action: "reset" } })
      );
      assert.equal((await rstRes.json()).success, true);

      // Confirmed delete_student_action
      const tDelDone = await executeAiAdminTool(
        "delete_student_action",
        tDelConfirm.confirm_args,
        "school-default",
        ownerCtx,
        { confirmed: true }
      );
      assert.equal(tDelDone.success, true);
    } finally {
      globalThis.fetch = origFetch;
    }
  } finally {
    db = null;
    await ctx.cleanup();
  }
});

// =============================================================================
// I2: Zalo Bot (Webhook, Guest Welcome, Slash Commands, Poller, RBAC)
// =============================================================================

test("I2: Zalo Bot webhook secret, guest welcome + Chat ID auto-reply, slash commands, set_webhook validation, get_updates, poller & RBAC", async () => {
  const ctx = await createIsolatedDbContext();
  let db = ctx.db;
  try {
    const botToken = "123456:zalo-bot-secret-token";
    const adminChatId = "adm-zalo-001";
    const expectedSecret = computeZaloWebhookSecret(botToken);

    await db.execute({
      sql: `UPDATE schools SET name = 'Trung tâm Zalo', zalo_bot_token = ?, zalo_admin_chat_id = ?, zalo_bot_name = 'BotTT' WHERE id = 'school-default'`,
      args: [botToken, adminChatId],
    });
    await db.execute({
      sql: `INSERT INTO students (id, school_id, student_code, name, phone, level_id, time_slot_id, status)
            VALUES ('stu-z1', 'school-default', 'HS01', 'Bé Zalo', '0911223344', '', '', 'studying')`,
      args: [],
    });

    const ownerToken = await seedAdmin(db, { schoolId: "school-default", adminId: "adm-z-owner" });
    const remindOnlyToken = await seedAdmin(db, {
      schoolId: "school-default",
      adminId: "adm-z-rem",
      isOwner: 0,
      permissions: ["tuition.remind"],
    });

    // GET webhook health check
    const whHealth = await zaloWebhookGet();
    assert.equal(whHealth.status, 200);

    // Invalid secret -> 401
    const badWh = await zaloWebhookPost(
      makeReq("/api/zalo-bot/webhook", {
        method: "POST",
        headers: { "x-bot-api-secret-token": "wrong" },
        body: { message: { chat: { id: "guest-1" }, text: "Hi" } },
      })
    );
    assert.equal(badWh.status, 401);

    const zaloCalls = [];
    const origFetch = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      const u = String(url);
      const b = init?.body ? JSON.parse(String(init.body)) : {};
      zaloCalls.push({ url: u, body: b });
      if (u.endsWith("/getMe")) {
        return new Response(JSON.stringify({ ok: true, result: { display_name: "BotTT" } }), {
          status: 200,
        });
      }
      if (u.endsWith("/getWebhookInfo")) {
        return new Response(JSON.stringify({ ok: true, result: { url: "" } }), { status: 200 });
      }
      if (u.endsWith("/getUpdates")) {
        return new Response(JSON.stringify({ ok: true, result: [] }), { status: 200 });
      }
      if (u.endsWith("/setWebhook") || u.endsWith("/deleteWebhook")) {
        return new Response(JSON.stringify({ ok: true, result: true }), { status: 200 });
      }
      return new Response(JSON.stringify({ ok: true, result: { message_id: "z-m1" } }), {
        status: 200,
      });
    };

    try {
      // Guest welcome + Chat ID auto-reply + DB persistence
      const guestWh = await zaloWebhookPost(
        makeReq("/api/zalo-bot/webhook", {
          method: "POST",
          headers: { "x-bot-api-secret-token": expectedSecret },
          body: {
            message: {
              chat: { id: "guest-chat-999" },
              from: { display_name: "Phụ huynh A" },
              text: "Chào bot",
              date: 1734652800,
            },
          },
        })
      );
      assert.equal(guestWh.status, 200);
      assert.equal((await guestWh.json()).handled, "guest_welcome");
      assert.ok(
        zaloCalls.some(
          (c) =>
            c.body.chat_id === "guest-chat-999" && String(c.body.text).includes("guest-chat-999")
        )
      );

      const inboundDb = await db.execute(
        "SELECT chat_id, school_id FROM zalo_inbound_messages WHERE chat_id = 'guest-chat-999'"
      );
      assert.equal(inboundDb.rows.length, 1);
      assert.equal(inboundDb.rows[0].school_id, "school-default");

      // Admin slash commands over webhook
      const slashCmds = [
        "/menu",
        "/dshs",
        "/catrong",
        "/giaodich",
        "/caidat",
        "/gv",
        "/lop",
        "/chatganday",
        "/setchatid HS01 | 0277a920c77f2e21776e",
        "/sepay",
        "/setsepay MBBank | 0123456789 | HP",
      ];
      for (let i = 0; i < slashCmds.length; i++) {
        const cmdRes = await zaloWebhookPost(
          makeReq("/api/zalo-bot/webhook", {
            method: "POST",
            headers: { "x-bot-api-secret-token": expectedSecret },
            body: {
              message: {
                chat: { id: adminChatId },
                from: { display_name: "Admin" },
                text: slashCmds[i],
                date: 1734652900 + i,
              },
            },
          })
        );
        const cmdJson = await cmdRes.json();
        assert.equal(cmdJson.handled, "admin_assistant", `Failed slash command: ${slashCmds[i]}`);
        assert.equal(cmdJson.mode, "slash_command");
      }

      // Verify /setchatid persisted on HS01
      const hs01Zalo = await db.execute("SELECT zalo_chat_id FROM students WHERE id = 'stu-z1'");
      assert.equal(hs01Zalo.rows[0].zalo_chat_id, "0277a920c77f2e21776e");

      // /api/zalo-bot RBAC & actions
      const deniedSetWh = await zaloBotPost(
        makeReq("/api/zalo-bot", {
          method: "POST",
          token: remindOnlyToken,
          body: { action: "set_webhook", webhook_url: "https://example.com/api/zalo-bot/webhook" },
        })
      );
      assert.equal(deniedSetWh.status, 403);

      const okSendMsg = await zaloBotPost(
        makeReq("/api/zalo-bot", {
          method: "POST",
          token: remindOnlyToken,
          body: { action: "send_message", chat_id: "0277a920c77f2e21776e", text: "Nhắc học phí" },
        })
      );
      assert.equal(okSendMsg.status, 200);

      // set_webhook rejects localhost/HTTP
      const localWh = await zaloBotPost(
        makeReq("/api/zalo-bot", {
          method: "POST",
          token: ownerToken,
          body: {
            action: "set_webhook",
            webhook_url: "http://localhost:3000/api/zalo-bot/webhook",
          },
        })
      );
      assert.equal(localWh.status, 400);

      const httpsWh = await zaloBotPost(
        makeReq("/api/zalo-bot", {
          method: "POST",
          token: ownerToken,
          body: { action: "set_webhook", webhook_url: "https://academy.vn/api/zalo-bot/webhook" },
        })
      );
      assert.equal(httpsWh.status, 200);

      const getMeRes = await zaloBotPost(
        makeReq("/api/zalo-bot", {
          method: "POST",
          token: ownerToken,
          body: { action: "test_connection" },
        })
      );
      assert.equal(getMeRes.status, 200);

      const getUpdRes = await zaloBotPost(
        makeReq("/api/zalo-bot", {
          method: "POST",
          token: ownerToken,
          body: { action: "get_updates", wait_seconds: 3 },
        })
      );
      const getUpdJson = await getUpdRes.json();
      assert.equal(getUpdJson.success, true);
      assert.ok(getUpdJson.recent_chats.some((c) => c.chat_id === "guest-chat-999"));

      // Start and cleanly stop poller
      const startPoll = await zaloBotPost(
        makeReq("/api/zalo-bot", {
          method: "POST",
          token: ownerToken,
          body: { action: "start_assistant_poller" },
        })
      );
      assert.equal((await startPoll.json()).data.running, true);

      const stopPoll = await zaloBotPost(
        makeReq("/api/zalo-bot", {
          method: "POST",
          token: ownerToken,
          body: { action: "stop_assistant_poller" },
        })
      );
      assert.equal((await stopPoll.json()).data.running, false);
    } finally {
      globalThis.fetch = origFetch;
    }
  } finally {
    db = null;
    await ctx.cleanup();
  }
});
