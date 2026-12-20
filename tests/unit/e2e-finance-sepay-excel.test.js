/**
 * Real-DB integration tests for Phase B — Milestone 3 (Finance, SePay, Excel):
 *  - A8: Tuition formula, decimal 33.3% discount, 0đ scholarship, overrides, packages,
 *        multi-month payments + wallet grant + partial revoke + SePay link reset,
 *        reconciliation summary, tuition reminders + daily dedupe + VietQR template.
 *  - I3: SePay Webhook (Fail-Closed 401, Dry-Run, account check, idempotent retry,
 *        VN period parsing, student/phone/sibling matching, underpayment, overdue bulk,
 *        auto vs manual mode, manual assign/ignore/reopen).
 *  - I4: Smart Excel Import (scoped auto-create levels/subjects, sequential HSxx,
 *        DD/MM/YYYY & serial dates, no fake Monday 18:00, non-destructive update)
 *        and Excel Export workbook validity + formula sanitization.
 */

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const moduleApi = require("node:module");
const { fileURLToPath, pathToFileURL } = require("node:url");
const XLSX = require("xlsx");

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
const {
  calculateStudentTuition,
  countCoveredMonths,
  proRatePaymentAmount,
} = require("../../src/lib/tuition/index.ts");
const {
  buildTuitionReminderMessage,
  getEffectiveReminderAmount,
} = require("../../src/lib/tuitionReminderTemplate.ts");
const { exportStudentsToExcel } = require("../../src/lib/exportExcel.ts");
const { GET: paymentsGet, POST: paymentsPost } = require("../../src/app/api/payments/route.ts");
const { GET: packagesGet, POST: packagesPost } = require("../../src/app/api/packages/route.ts");
const {
  GET: tuitionOverrideGet,
  POST: tuitionOverridePost,
} = require("../../src/app/api/tuition-override/route.ts");
const {
  GET: reconciliationGet,
  POST: reconciliationPost,
} = require("../../src/app/api/reconciliation/summary/route.ts");
const {
  GET: remindersGet,
  POST: remindersPost,
} = require("../../src/app/api/admin/tuition-reminders/route.ts");
const { POST: sepayWebhookPost } = require("../../src/app/api/sepay/webhook/route.ts");
const { POST: studentsImportPost } = require("../../src/app/api/students/import/route.ts");

function clearTestCaches() {
  clearDomainCache();
  globalThis.__aiPendingConfirmations = undefined;
  globalThis.__zaloAdminHistory = undefined;
  globalThis.__zaloInboundDedupe = undefined;
  globalThis.__zaloBotPollers = undefined;
}

async function createIsolatedDbContext() {
  const prevUrl = process.env.ADMIN_DB_URL;
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "sta-m3-fin-"));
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
    adminId = "adm-fin",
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

async function seedSchool(
  db,
  {
    id,
    name,
    code,
    baseTuition = 1000000,
    sepayApiKey = "",
    sepayAccountNumber = "",
    sepayBankName = "",
    sepayPrefix = "HP",
    reconciliationMode = "auto",
    zaloBotToken = "",
    zaloAdminChatId = "",
  }
) {
  await db.execute({
    sql: `INSERT OR REPLACE INTO schools (
            id, name, code, base_tuition, sepay_api_key, sepay_account_number, sepay_bank_name,
            sepay_prefix, reconciliation_mode, zalo_bot_token, zalo_admin_chat_id, zalo_notify_payment
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
    args: [
      id,
      name,
      code,
      baseTuition,
      sepayApiKey,
      sepayAccountNumber,
      sepayBankName,
      sepayPrefix,
      reconciliationMode,
      zaloBotToken,
      zaloAdminChatId,
    ],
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
// A8: Finance, Tuition Formula, Packages, Overrides, Payments, Receipts, Summary, Reminders
// =============================================================================

test("A8: Tuition calculation formula (% surcharge, 33.3% discount, 0đ scholarship) & Packages CRUD + RBAC", async () => {
  const ctx = await createIsolatedDbContext();
  let db = ctx.db;
  try {
    const ownerToken = await seedAdmin(db, { schoolId: "school-default", adminId: "adm-a8-1" });
    const viewerOnlyToken = await seedAdmin(db, {
      schoolId: "school-default",
      adminId: "adm-a8-view",
      isOwner: 0,
      permissions: ["tuition.view"],
    });
    await seedSchool(db, { id: "school-b", name: "Cơ sở B", code: "CSB" });
    const schoolBToken = await seedAdmin(db, { schoolId: "school-b", adminId: "adm-a8-b" });

    // Pure calculation checks
    const pctCalc = calculateStudentTuition({
      packageAmount: 1000000,
      packageName: "Gói 1 tháng",
      levelSurcharge: 15,
      levelSurchargeType: "percent",
      levelName: "Grade 5",
      isDiscountEnabled: 1,
      discountPercent: 33.3,
    });
    // (1,000,000 + 150,000) * (1 - 0.333) = 1,150,000 * 0.667 = 767,050
    assert.equal(pctCalc.levelSurcharge, 150000);
    assert.equal(pctCalc.finalTuition, 767050);

    const scholarshipCalc = calculateStudentTuition({
      packageAmount: 0,
      packageName: "Học bổng 100%",
      baseTuition: 1200000,
      levelSurcharge: 0,
      isDiscountEnabled: 0,
      discountPercent: 0,
    });
    assert.equal(scholarshipCalc.baseAmount, 0);
    assert.equal(scholarshipCalc.finalTuition, 0);

    // RBAC on /api/packages
    const forbiddenPkgRes = await packagesGet(makeReq("/api/packages", { token: viewerOnlyToken }));
    assert.equal(forbiddenPkgRes.status, 403);

    // Create 0đ scholarship package and 3-month package in school-default
    const createPkgRes = await packagesPost(
      makeReq("/api/packages", {
        method: "POST",
        token: ownerToken,
        body: {
          action: "create",
          id: "pkg-scholar-0",
          name: "Học bổng toàn phần",
          amount: 0,
          cycle_unit: "month",
          cycle_value: 1,
          benefits: "Miễn 100% học phí",
        },
      })
    );
    assert.equal(createPkgRes.status, 200);
    const createPkg3mRes = await packagesPost(
      makeReq("/api/packages", {
        method: "POST",
        token: ownerToken,
        body: {
          action: "create",
          id: "pkg-3m-test",
          name: "Gói Quý 3 Tháng",
          amount: 3000000,
          cycle_unit: "month",
          cycle_value: 3,
        },
      })
    );
    assert.equal(createPkg3mRes.status, 200);

    // Update, toggle_active, and cross-school protection
    const crossUpdateRes = await packagesPost(
      makeReq("/api/packages", {
        method: "POST",
        token: schoolBToken,
        body: { action: "update", id: "pkg-3m-test", name: "Hack", amount: 1 },
      })
    );
    assert.equal(crossUpdateRes.status, 403);

    const listPkgRes = await packagesGet(makeReq("/api/packages", { token: ownerToken }));
    const listPkgJson = await listPkgRes.json();
    assert.equal(listPkgJson.success, true);
    assert.ok(listPkgJson.data.some((p) => p.id === "pkg-scholar-0" && p.amount === 0));
    assert.ok(listPkgJson.data.some((p) => p.id === "pkg-3m-test" && p.cycle_value === 3));

    const toggleRes = await packagesPost(
      makeReq("/api/packages", {
        method: "POST",
        token: ownerToken,
        body: { action: "toggle_active", id: "pkg-scholar-0" },
      })
    );
    assert.equal(toggleRes.status, 200);
  } finally {
    db = null;
    await ctx.cleanup();
  }
});

test("A8: Overrides, Multi-month package payment + Hour Wallet grant + middle-month revoke split + SePay reset + Receipt + Summary + Reminders", async () => {
  const ctx = await createIsolatedDbContext();
  let db = ctx.db;
  try {
    const ownerToken = await seedAdmin(db, { schoolId: "school-default", adminId: "adm-a8-2" });
    const viewOnlyToken = await seedAdmin(db, {
      schoolId: "school-default",
      adminId: "adm-a8-view2",
      isOwner: 0,
      permissions: ["tuition.view"],
    });
    await seedSchool(db, {
      id: "school-default",
      name: "Trung tâm Âm nhạc A",
      code: "TTA",
      baseTuition: 1200000,
      sepayBankName: "MBBank",
      sepayAccountNumber: "0123456789",
      sepayPrefix: "HP",
      zaloBotToken: "123:zalo-test-token",
      zaloAdminChatId: "99887766",
    });

    // Seed level, 3-month package, and students
    await db.execute({
      sql: `INSERT INTO level_surcharges (id, school_id, level_name, surcharge_amount, surcharge_type, sort_order)
            VALUES ('lvl-pct', 'school-default', 'Nâng cao', 10, 'percent', 1)`,
      args: [],
    });
    await db.execute({
      sql: `INSERT INTO tuition_packages (id, school_id, name, amount, original_amount, cycle_unit, cycle_value, is_active)
            VALUES ('pkg-3m', 'school-default', 'Gói 3 Tháng', 3000000, 3000000, 'month', 3, 1)`,
      args: [],
    });

    const scheduleJson = JSON.stringify([
      { id: "1", day: "Thứ 2", start_time: "18:00", end_time: "19:30", hours: 1.5 },
      { id: "2", day: "Thứ 4", start_time: "18:00", end_time: "19:30", hours: 1.5 },
    ]);
    await db.execute({
      sql: `INSERT INTO students (
              id, school_id, student_code, name, phone, level_id, time_slot_id, tuition_package_id,
              registered_days, sessions_per_week, hours_per_week, schedule_details_json,
              is_discount_enabled, discount_percent, start_date, status, zalo_chat_id
            ) VALUES
            ('stu-a1', 'school-default', 'HS01', 'Bé An', '0911111111', 'lvl-pct', '', 'pkg-3m',
             'Thứ 2, Thứ 4', 2, 3, ?, 1, 33.3, '2026-09-01', 'studying', 'chat-stu-a1'),
            ('stu-a2', 'school-default', 'HS02', 'Bé Bình', '0922222222', '', '', NULL,
             'Thứ 2', 1, 1.5, '[]', 0, 0, '2026-09-01', 'studying', '')`,
      args: [scheduleJson],
    });

    // 1. Tuition override RBAC & CRUD
    const ovForbidden = await tuitionOverridePost(
      makeReq("/api/tuition-override", {
        method: "POST",
        token: viewOnlyToken,
        body: { student_id: "stu-a1", month: "2026-10", amount: 900000 },
      })
    );
    assert.equal(ovForbidden.status, 403);

    const ovSet = await tuitionOverridePost(
      makeReq("/api/tuition-override", {
        method: "POST",
        token: ownerToken,
        body: {
          student_id: "stu-a1",
          month: "2026-10",
          amount: 950000,
          note: "Giảm học phí tháng 10",
          items_json: [{ name: "Giáo trình", type: "add", amount: 50000 }],
        },
      })
    );
    assert.equal(ovSet.status, 200);

    const ovGet = await tuitionOverrideGet(
      makeReq("/api/tuition-override?student_id=stu-a1&month=2026-10", { token: viewOnlyToken })
    );
    assert.equal(ovGet.status, 200);
    const ovJson = await ovGet.json();
    assert.equal(ovJson.data.amount, 950000);
    assert.equal(ovJson.data.note, "Giảm học phí tháng 10");

    // 2. Payments: mark_paid 3-month package (2026-10 .. 2026-12) with receipt_number
    const payForbidden = await paymentsPost(
      makeReq("/api/payments", {
        method: "POST",
        token: viewOnlyToken,
        body: { action: "mark_paid", student_id: "stu-a1", month: "2026-10" },
      })
    );
    assert.equal(payForbidden.status, 403);

    const markPaidRes = await paymentsPost(
      makeReq("/api/payments", {
        method: "POST",
        token: ownerToken,
        body: {
          action: "mark_paid",
          student_id: "stu-a1",
          month: "2026-10",
          package_id: "pkg-3m",
          amount: 3000000,
          receipt_number: "BL-2026-001",
          note: "Thu trọn gói 3 tháng",
        },
      })
    );
    assert.equal(markPaidRes.status, 200);
    const markPaidJson = await markPaidRes.json();
    assert.equal(markPaidJson.data.start_period, "2026-10");
    assert.equal(markPaidJson.data.end_period, "2026-12");

    // Verify billing_cycles & GRANT ledger created for all 3 months
    const cyclesRes = await db.execute({
      sql: "SELECT cycle_month, granted_minutes FROM billing_cycles WHERE student_id = ? ORDER BY cycle_month ASC",
      args: ["stu-a1"],
    });
    assert.deepEqual(
      cyclesRes.rows.map((r) => String(r.cycle_month)),
      ["2026-10", "2026-11", "2026-12"]
    );
    assert.ok(cyclesRes.rows.every((r) => Number(r.granted_minutes) > 0));

    // Seed a matched SePay tx linked to 2026-11 to verify revokePaidMonth resets it to unmatched
    await db.execute({
      sql: `INSERT INTO sepay_transactions (
              id, school_id, gateway, transaction_date, account_number, sub_account, code,
              content, transfer_type, transfer_amount, reference_code, student_id, student_name,
              matched_period, status, match_note, raw_payload
            ) VALUES (
              'tx-revoke-test', 'school-default', 'MBBank', '2026-11-05 10:00:00', '0123456789', '', '',
              'HP HS01 T11', 'in', 1000000, 'REF11', 'stu-a1', 'Bé An', '2026-11', 'matched', 'Đã khớp', '{}'
            )`,
      args: [],
    });

    // 3. Revoke middle month (2026-11) -> splits into 2026-10 (1,000,000) and 2026-12 (1,000,000)
    assert.equal(countCoveredMonths("2026-10", "2026-12"), 3);
    assert.equal(proRatePaymentAmount(3000000, 3, 1), 1000000);

    const markUnpaidRes = await paymentsPost(
      makeReq("/api/payments", {
        method: "POST",
        token: ownerToken,
        body: { action: "mark_unpaid", student_id: "stu-a1", month: "2026-11" },
      })
    );
    assert.equal(markUnpaidRes.status, 200);

    const payGetRes = await paymentsGet(
      makeReq("/api/payments?student_id=stu-a1", { token: viewOnlyToken })
    );
    const payGetJson = await payGetRes.json();
    assert.equal(payGetJson.data.length, 2);
    assert.deepEqual(
      payGetJson.data.map(
        (p) => `${p.start_period}..${p.end_period}:${p.amount}:${p.receipt_number}`
      ),
      ["2026-12..2026-12:1000000:BL-2026-001", "2026-10..2026-10:1000000:BL-2026-001"]
    );

    // SePay tx for 2026-11 must be reset to unmatched
    const sepayAfterRevoke = await db.execute({
      sql: "SELECT status FROM sepay_transactions WHERE id = 'tx-revoke-test'",
      args: [],
    });
    assert.equal(sepayAfterRevoke.rows[0].status, "unmatched");

    // Wallet revoke ledger created for 2026-11
    const revokeLedger = await db.execute({
      sql: "SELECT ref_type, minutes FROM hour_ledger WHERE student_id = 'stu-a1' AND ref_type = 'payment_revoke'",
      args: [],
    });
    assert.equal(revokeLedger.rows.length, 1);
    assert.ok(Number(revokeLedger.rows[0].minutes) < 0);

    // 4. Reconciliation summary (GET /api/reconciliation/summary)
    const sumForbidden = await reconciliationGet(
      makeReq("/api/reconciliation/summary?month=2026-10", { token: viewOnlyToken })
    );
    assert.equal(sumForbidden.status, 403);

    const sumRes = await reconciliationGet(
      makeReq("/api/reconciliation/summary?month=2026-10", { token: ownerToken })
    );
    assert.equal(sumRes.status, 200);
    const sumJson = await sumRes.json();
    assert.equal(sumJson.data.summary.month, "2026-10");
    assert.equal(sumJson.data.summary.paid_count, 1);
    assert.equal(sumJson.data.summary.unpaid_count, 1);
    // stu-a1 paid 1,000,000 in 2026-10; stu-a2 expected 1,200,000
    assert.equal(sumJson.data.summary.total_actual_revenue, 1000000);
    assert.equal(sumJson.data.summary.total_unpaid_revenue, 1200000);

    // 5. Tuition reminders + daily dedupe + VietQR template
    const remindMsg = buildTuitionReminderMessage({
      student: {
        id: "stu-a1",
        student_code: "HS01",
        name: "Bé An",
        phone: "0911111111",
        registered_days: "Thứ 2",
        sessions_per_week: 1,
        hours_per_week: 1.5,
        study_time_detail: "",
        start_date: "2026-09-01",
        duration_mode: "by_hours",
        is_discount_enabled: 1,
        discount_percent: 33.3,
        discount_reason: "",
        status: "studying",
        current_tuition: 950000,
        standard_tuition: 1000000,
        payment_status: "unpaid",
        is_overdue: true,
        unpaid_months_count: 2,
        previous_debt_amount: 1000000,
        total_tuition_due: 1950000,
        monthly_override: {
          id: "ov1",
          student_id: "stu-a1",
          month: "2026-11",
          amount: 950000,
          note: "Giảm riêng T11",
          items_json: "[]",
        },
      },
      month: "2026-11",
      schoolName: "Trung tâm Âm nhạc A",
      sepayBankName: "MBBank",
      sepayAccountNumber: "0123456789",
      sepayPrefix: "HP",
    });
    assert.equal(remindMsg.amount, 1950000);
    assert.ok(remindMsg.vietQrUrl.includes("img.vietqr.io/image/MB-0123456789"));
    assert.ok(remindMsg.message.includes("Giảm riêng T11"));
    assert.equal(
      getEffectiveReminderAmount({
        payment_status: "paid",
        previous_debt_amount: 500000,
        current_tuition: 1000000,
      }),
      500000
    );

    const logRemForbidden = await remindersPost(
      makeReq("/api/admin/tuition-reminders", {
        method: "POST",
        token: viewOnlyToken,
        body: { action: "log", student_id: "stu-a2", month: "2026-10", amount: 1200000 },
      })
    );
    assert.equal(logRemForbidden.status, 403);

    const logRemRes = await remindersPost(
      makeReq("/api/admin/tuition-reminders", {
        method: "POST",
        token: ownerToken,
        body: { action: "log", student_id: "stu-a2", month: "2026-10", amount: 1200000 },
      })
    );
    assert.equal(logRemRes.status, 200);

    // Mock external fetch for Zalo Bot send_bot & send_bot_batch
    const origFetch = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      assert.ok(String(url).includes("bot-api.zaloplatforms.com"));
      const parsedBody = JSON.parse(String(init.body));
      assert.equal(parsedBody.chat_id, "chat-stu-a1");
      return new Response(JSON.stringify({ ok: true, result: { message_id: "z-1" } }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    };
    try {
      const sendBotRes = await remindersPost(
        makeReq("/api/admin/tuition-reminders", {
          method: "POST",
          token: ownerToken,
          body: {
            action: "send_bot",
            student_id: "stu-a1",
            month: "2026-11",
            amount: 950000,
            text: "Nhắc học phí T11",
          },
        })
      );
      assert.equal(sendBotRes.status, 200);
    } finally {
      globalThis.fetch = origFetch;
    }

    const remGetRes = await remindersGet(
      makeReq("/api/admin/tuition-reminders?month=2026-11", { token: viewOnlyToken })
    );
    assert.equal(remGetRes.status, 200);
    const remGetJson = await remGetRes.json();
    assert.equal(remGetJson.reminders_map["stu-a1"].is_reminded_today, true);
    assert.equal(remGetJson.stats.reminded_today_count, 1);

    // Cross-school package_id check in POST /api/payments
    await seedSchool(db, { id: "school-b", name: "Cơ sở B", code: "CSB" });
    await db.execute({
      sql: `INSERT INTO tuition_packages (id, school_id, name, amount, original_amount, cycle_unit, cycle_value, is_active)
            VALUES ('pkg-school-b', 'school-b', 'Gói Trường B', 5000000, 5000000, 'month', 6, 1)`,
      args: [],
    });
    const crossPkgPayRes = await paymentsPost(
      makeReq("/api/payments", {
        method: "POST",
        token: ownerToken,
        body: {
          action: "mark_paid",
          student_id: "stu-a2",
          month: "2026-12",
          package_id: "pkg-school-b",
        },
      })
    );
    assert.equal(crossPkgPayRes.status, 403);

    // set_months_status: mark 2026-10 unpaid and 2027-02 paid for stu-a1 (with override for 2027-02)
    await db.execute({
      sql: `INSERT INTO student_monthly_tuitions (id, student_id, month, amount, note, items_json)
            VALUES ('ov-2027-02', 'stu-a1', '2027-02', 880000, 'Ưu đãi T2/2027', '[]')`,
      args: [],
    });
    const setMonthsRes = await paymentsPost(
      makeReq("/api/payments", {
        method: "POST",
        token: ownerToken,
        body: {
          action: "set_months_status",
          student_id: "stu-a1",
          unpaid_months: ["2026-10"],
          paid_months: ["2027-02"],
          receipt_number: "BL-MULTI-02",
        },
      })
    );
    assert.equal(setMonthsRes.status, 200);
    const payAfterSet = await paymentsGet(
      makeReq("/api/payments?student_id=stu-a1", { token: viewOnlyToken })
    );
    const payAfterSetJson = await payAfterSet.json();
    assert.ok(!payAfterSetJson.data.some((p) => p.start_period === "2026-10"));
    assert.ok(
      payAfterSetJson.data.some((p) => p.start_period === "2027-02" && p.amount === 880000)
    );
  } finally {
    db = null;
    await ctx.cleanup();
  }
});

// =============================================================================
// I3: SePay Webhook + Manual Reconciliation
// =============================================================================

test("I3: SePay Fail-Closed 401, Dry-Run, Account isolation, Idempotent retry, Period parse, Matching, Underpaid, Overdue bulk, Manual mode & Manual assign/ignore/reopen", async () => {
  const ctx = await createIsolatedDbContext();
  let db = ctx.db;
  try {
    // 1. Fail-Closed 401 when no school has sepay_api_key
    const noKeyRes = await sepayWebhookPost(
      makeReq("/api/sepay/webhook", {
        method: "POST",
        headers: { authorization: "Apikey any-key" },
        body: { id: 1, transferAmount: 1000000, content: "HP HS01" },
      })
    );
    assert.equal(noKeyRes.status, 401);

    // Seed school A (auto) and school B (manual)
    await seedSchool(db, {
      id: "school-default",
      name: "Cơ sở A",
      code: "CSA",
      baseTuition: 1000000,
      sepayApiKey: "secret-key-a",
      sepayAccountNumber: "111222333",
      sepayBankName: "MBBank",
      sepayPrefix: "HP",
      reconciliationMode: "auto",
      zaloBotToken: "123:bot-a",
      zaloAdminChatId: "adm-chat-a",
    });
    await seedSchool(db, {
      id: "school-b",
      name: "Cơ sở B",
      code: "CSB",
      baseTuition: 1500000,
      sepayApiKey: "secret-key-b",
      sepayAccountNumber: "444555666",
      sepayBankName: "VCB",
      sepayPrefix: "CSB",
      reconciliationMode: "manual",
    });
    const adminAToken = await seedAdmin(db, { schoolId: "school-default", adminId: "adm-sepay-a" });
    const adminBToken = await seedAdmin(db, { schoolId: "school-b", adminId: "adm-sepay-b" });

    await db.execute({
      sql: `INSERT INTO students (id, school_id, student_code, name, phone, level_id, time_slot_id, start_date, status, registered_days, sessions_per_week, hours_per_week)
            VALUES
            ('stu-s1', 'school-default', 'HS05', 'Nguyễn Minh An', '0901112233', '', '', '2026-10-01', 'studying', 'Thứ 2, Thứ 4', 2, 3),
            ('stu-sib1', 'school-default', 'HS10', 'Trần Gia Bảo', '0908889999', '', '', '2026-11-01', 'studying', 'Thứ 3', 1, 1.5),
            ('stu-sib2', 'school-default', 'HS11', 'Trần Gia Hân', '0908889999', '', '', '2026-11-01', 'studying', 'Thứ 5', 1, 1.5),
            ('stu-b1', 'school-b', 'HS01', 'Học sinh B1', '0907778888', '', '', '2026-11-01', 'studying', 'Thứ 7', 1, 1.5)`,
      args: [],
    });

    // Wrong API key -> 401
    const badKeyRes = await sepayWebhookPost(
      makeReq("/api/sepay/webhook", {
        method: "POST",
        headers: { authorization: "Apikey wrong-key" },
        body: { id: 2, accountNumber: "111222333", transferAmount: 1000000, content: "HP HS05" },
      })
    );
    assert.equal(badKeyRes.status, 401);

    // Account mismatch -> ignored
    const accMismatchRes = await sepayWebhookPost(
      makeReq("/api/sepay/webhook", {
        method: "POST",
        headers: { authorization: "Apikey secret-key-a" },
        body: { id: 3, accountNumber: "999999999", transferAmount: 1000000, content: "HP HS05" },
      })
    );
    const accMismatchJson = await accMismatchRes.json();
    assert.equal(accMismatchJson.ignored, true);

    // 2. Dry-Run -> leaves DB untouched, ignores FT12 reference token, parses T1.2027
    const dryRes = await sepayWebhookPost(
      makeReq("/api/sepay/webhook", {
        method: "POST",
        headers: { authorization: "Apikey secret-key-a", "x-sepay-dry-run": "1" },
        body: {
          id: 9001,
          accountNumber: "111222333",
          transferAmount: 1000000,
          transactionDate: "2026-12-20 14:30:00",
          content: "FT123456 HP HS5 T1.2027",
        },
      })
    );
    assert.equal(dryRes.status, 200);
    const dryJson = await dryRes.json();
    assert.equal(dryJson.dry_run, true);
    assert.equal(dryJson.diagnostics.parsed_period, "2027-01");
    assert.equal(dryJson.diagnostics.match_kind, "matched");
    const txAfterDry = await db.execute("SELECT COUNT(*) as c FROM sepay_transactions");
    assert.equal(Number(txAfterDry.rows[0].c), 0);

    // Mock external fetch so Zalo alerts don't hit network
    const zaloSentTexts = [];
    const origFetch = globalThis.fetch;
    globalThis.fetch = async (_url, init) => {
      if (init?.body) {
        const b = JSON.parse(String(init.body));
        zaloSentTexts.push(b.text || "");
      }
      return new Response(JSON.stringify({ ok: true, result: {} }), { status: 200 });
    };

    try {
      // 3. Underpayment -> stays unmatched + sends Zalo alert
      const underRes = await sepayWebhookPost(
        makeReq("/api/sepay/webhook", {
          method: "POST",
          headers: { authorization: "Apikey secret-key-a" },
          body: {
            id: 9002,
            accountNumber: "111222333",
            transferAmount: 500000,
            transactionDate: "2026-11-10 09:00:00",
            content: "CT09876 HP HS05 T11 2026",
            referenceCode: "REF9002",
          },
        })
      );
      const underJson = await underRes.json();
      assert.equal(underJson.status, "unmatched");
      assert.equal(underJson.reason, "underpaid");
      await new Promise((r) => setTimeout(r, 40));
      assert.ok(zaloSentTexts.some((t) => t.includes("SEPAY THIẾU TIỀN")));

      // 4. Ambiguous sibling phone without name -> unmatched
      const ambigRes = await sepayWebhookPost(
        makeReq("/api/sepay/webhook", {
          method: "POST",
          headers: { authorization: "Apikey secret-key-a" },
          body: {
            id: 9003,
            accountNumber: "111222333",
            transferAmount: 1000000,
            transactionDate: "2026-11-10 10:00:00",
            content: "Dong hoc phi 0908889999",
          },
        })
      );
      const ambigJson = await ambigRes.json();
      assert.equal(ambigJson.status, "unmatched");

      // Sibling phone WITH name -> matched
      const sibOkRes = await sepayWebhookPost(
        makeReq("/api/sepay/webhook", {
          method: "POST",
          headers: { authorization: "Apikey secret-key-a" },
          body: {
            id: 9004,
            accountNumber: "111222333",
            transferAmount: 1000000,
            transactionDate: "2026-11-10 10:05:00",
            content: "HP 84908889999 Tran Gia Han T11 2026",
          },
        })
      );
      const sibOkJson = await sibOkRes.json();
      assert.equal(sibOkJson.status, "matched");
      assert.equal(sibOkJson.matched_student.id, "stu-sib2");

      // 5. Overdue bulk matching for stu-s1 (unpaid 2026-10 and 2026-11, no explicit month -> 2,000,000 settles 2026-10..2026-11)
      const bulkRes = await sepayWebhookPost(
        makeReq("/api/sepay/webhook", {
          method: "POST",
          headers: { authorization: "Apikey secret-key-a" },
          body: {
            id: 9005,
            accountNumber: "111222333",
            transferAmount: 2000000,
            transactionDate: "2026-11-15 12:00:00",
            content: "HP HS05",
            referenceCode: "FT9005",
          },
        })
      );
      const bulkJson = await bulkRes.json();
      assert.equal(bulkJson.status, "matched");
      assert.equal(bulkJson.matched_student.start_period, "2026-10");
      assert.equal(bulkJson.matched_student.end_period, "2026-11");

      // 6. Idempotent retry with same transaction id
      const retryRes = await sepayWebhookPost(
        makeReq("/api/sepay/webhook", {
          method: "POST",
          headers: { authorization: "Apikey secret-key-a" },
          body: {
            id: 9005,
            accountNumber: "111222333",
            transferAmount: 2000000,
            transactionDate: "2026-11-15 12:00:00",
            content: "HP HS05",
          },
        })
      );
      const retryJson = await retryRes.json();
      assert.equal(retryJson.duplicate, true);
      assert.equal(retryJson.status, "matched");

      // 7. Manual reconciliation mode in school B -> stays unmatched with suggested student
      const manualRes = await sepayWebhookPost(
        makeReq("/api/sepay/webhook", {
          method: "POST",
          headers: { authorization: "Apikey secret-key-b" },
          body: {
            id: 9006,
            subAccount: "444555666",
            transferAmount: 1500000,
            transactionDate: "2026-11-15 13:00:00",
            content: "CSB HS01 T11 2026",
          },
        })
      );
      const manualJson = await manualRes.json();
      assert.equal(manualJson.status, "unmatched");
      assert.equal(manualJson.mode, "manual");

      // 8. Manual reconciliation actions: cross-school 403, ignore -> reopen -> assign
      const crossIgnore = await reconciliationPost(
        makeReq("/api/reconciliation/summary", {
          method: "POST",
          token: adminBToken,
          body: { action: "ignore_transaction", transaction_id: "9002" },
        })
      );
      assert.equal(crossIgnore.status, 403);

      const ignoreRes = await reconciliationPost(
        makeReq("/api/reconciliation/summary", {
          method: "POST",
          token: adminAToken,
          body: { action: "ignore_transaction", transaction_id: "9003" },
        })
      );
      assert.equal(ignoreRes.status, 200);

      const reopenRes = await reconciliationPost(
        makeReq("/api/reconciliation/summary", {
          method: "POST",
          token: adminAToken,
          body: { action: "reopen_transaction", transaction_id: "9003" },
        })
      );
      assert.equal(reopenRes.status, 200);

      // Assign 9003 to stu-sib1 for 2026-11; first verify already_paid 409 if already paid, else 200
      const assignOk = await reconciliationPost(
        makeReq("/api/reconciliation/summary", {
          method: "POST",
          token: adminAToken,
          body: {
            action: "assign_transaction",
            transaction_id: "9003",
            student_id: "stu-sib1",
            month: "2026-11",
          },
        })
      );
      assert.equal(assignOk.status, 200);

      // Re-assigning another tx (9002) to same paid month without force_overwrite -> 409 already_paid
      const conflictAssign = await reconciliationPost(
        makeReq("/api/reconciliation/summary", {
          method: "POST",
          token: adminAToken,
          body: {
            action: "assign_transaction",
            transaction_id: "9002",
            student_id: "stu-sib1",
            month: "2026-11",
          },
        })
      );
      assert.equal(conflictAssign.status, 409);

      // Force overwrite -> 200
      const forceAssign = await reconciliationPost(
        makeReq("/api/reconciliation/summary", {
          method: "POST",
          token: adminAToken,
          body: {
            action: "assign_transaction",
            transaction_id: "9002",
            student_id: "stu-sib1",
            month: "2026-11",
            force_overwrite: true,
          },
        })
      );
      assert.equal(forceAssign.status, 200);
    } finally {
      globalThis.fetch = origFetch;
    }
  } finally {
    db = null;
    await ctx.cleanup();
  }
});

// =============================================================================
// I4: Smart Excel Import & Export
// =============================================================================

test("I4: Smart Excel Import (scoped auto-create, sequential HSxx, dates, unscheduled rows, non-destructive update) & Export workbook", async () => {
  const ctx = await createIsolatedDbContext();
  let db = ctx.db;
  try {
    const ownerToken = await seedAdmin(db, { schoolId: "school-default", adminId: "adm-excel-a" });
    const noExcelToken = await seedAdmin(db, {
      schoolId: "school-default",
      adminId: "adm-no-excel",
      isOwner: 0,
      permissions: ["students.view"],
    });
    await seedSchool(db, { id: "school-b", name: "Cơ sở B", code: "CSB" });

    // Pre-existing HS01 in school-default and HS01 in school-b (tenant isolation check)
    await db.execute({
      sql: `INSERT INTO students (
              id, school_id, student_code, name, phone, zalo_link, level_id, subject_id, time_slot_id,
              registered_days, sessions_per_week, hours_per_week, study_time_detail,
              schedule_details_json, status
            ) VALUES
            ('stu-ex-a', 'school-default', 'HS01', 'Tên Cũ A', '0901234567', 'https://zalo.me/0901234567',
             'lvl-1', 'sub-1', '', 'Thứ 2, Thứ 4', 2, 3, 'Thứ 2, Thứ 4 18:00-19:30',
             '[{"id":"1","day":"Thứ 2","start_time":"18:00","end_time":"19:30","hours":1.5}]', 'studying'),
            ('stu-ex-b', 'school-b', 'HS01', 'Tên Trường B', '0909998888', 'https://zalo.me/0909998888',
             '', NULL, '', 'Thứ 7', 1, 1.5, 'ST7', '[]', 'studying')`,
      args: [],
    });

    // RBAC check
    const forbiddenImport = await studentsImportPost(
      makeReq("/api/students/import", {
        method: "POST",
        token: noExcelToken,
        body: { students: [{ name: "Test" }] },
      })
    );
    assert.equal(forbiddenImport.status, 403);

    // Import:
    // 1) Update HS01 in school-default without phone/schedule (must NOT erase phone or schedule)
    // 2) Create new student with DD/MM/YYYY + schedule "T2, T4 18h-19h30" + new level & subject
    // 3) Create new unscheduled student with Excel serial date 45658 (2025-01-01) -> sessions_per_week=0, NO fake Monday 18:00
    const importRes = await studentsImportPost(
      makeReq("/api/students/import", {
        method: "POST",
        token: ownerToken,
        body: {
          students: [
            {
              student_code: "HS01",
              name: "Tên Mới A",
              note: "Đã cập nhật tên",
            },
            {
              name: "Lê Bảo Ngọc",
              phone: "912345678",
              level_name: "Luyện thi IELTS",
              subject_name: "Tiếng Anh",
              start_date: "15/10/2026",
              study_time_detail: "T2, T4 18h-19h30",
            },
            {
              name: "Phạm Chưa Xếp Lịch",
              phone: "0933445566",
              start_date: 45658,
              study_time_detail: "",
            },
          ],
        },
      })
    );
    assert.equal(importRes.status, 200);
    const importJson = await importRes.json();
    assert.equal(importJson.imported_count, 2);
    assert.equal(importJson.updated_count, 1);
    assert.deepEqual(importJson.new_levels_added, ["Luyện thi IELTS"]);
    assert.deepEqual(importJson.new_subjects_added, ["Tiếng Anh"]);

    // Verify HS01 in school-default updated non-destructively; HS01 in school-b untouched
    const hs01A = await db.execute("SELECT * FROM students WHERE id = 'stu-ex-a'");
    assert.equal(hs01A.rows[0].name, "Tên Mới A");
    assert.equal(hs01A.rows[0].phone, "0901234567");
    assert.equal(hs01A.rows[0].registered_days, "Thứ 2, Thứ 4");
    assert.equal(Number(hs01A.rows[0].sessions_per_week), 2);

    const hs01B = await db.execute("SELECT * FROM students WHERE id = 'stu-ex-b'");
    assert.equal(hs01B.rows[0].name, "Tên Trường B");

    // Verify sequential HS02 and HS03 created cleanly
    const importedRows = await db.execute({
      sql: "SELECT student_code, name, phone, start_date, registered_days, sessions_per_week, schedule_details_json FROM students WHERE school_id = 'school-default' AND id != 'stu-ex-a' ORDER BY student_code ASC",
      args: [],
    });
    assert.equal(importedRows.rows.length, 2);
    assert.equal(importedRows.rows[0].student_code, "HS02");
    assert.equal(importedRows.rows[0].phone, "0912345678");
    assert.equal(importedRows.rows[0].start_date, "2026-10-15");
    assert.equal(importedRows.rows[0].registered_days, "Thứ 2, Thứ 4");
    assert.equal(Number(importedRows.rows[0].sessions_per_week), 2);

    assert.equal(importedRows.rows[1].student_code, "HS03");
    assert.equal(importedRows.rows[1].start_date, "2025-01-01");
    assert.equal(Number(importedRows.rows[1].sessions_per_week), 0);
    assert.equal(importedRows.rows[1].registered_days, "");
    assert.equal(importedRows.rows[1].schedule_details_json, "[]");

    // Scoped auto-created level & subject belong to school-default only
    const lvlRes = await db.execute(
      "SELECT school_id FROM level_surcharges WHERE level_name = 'Luyện thi IELTS'"
    );
    assert.equal(lvlRes.rows[0].school_id, "school-default");

    // Test exportStudentsToExcel in isolated tmpDir + read back workbook
    const prevCwd = process.cwd();
    process.chdir(ctx.tmpDir);
    try {
      exportStudentsToExcel(
        [
          {
            id: "stu-ex-a",
            student_code: "HS01",
            name: "=CMD()",
            phone: "0901234567",
            registered_days: "Thứ 2, Thứ 4",
            sessions_per_week: 2,
            hours_per_week: 3,
            study_time_detail: "Thứ 2, Thứ 4 18:00-19:30",
            start_date: "2026-10-01",
            duration_mode: "by_hours",
            is_discount_enabled: 0,
            discount_percent: 0,
            discount_reason: "",
            status: "studying",
            current_tuition: 1200000,
            payment_status: "unpaid",
            total_tuition_due: 1200000,
          },
        ],
        "2026-11",
        "Trung Tâm Test"
      );
      const outPath = path.join(ctx.tmpDir, "Danh_Sach_Hoc_Vien_Trung_Tam_Test_2026-11.xlsx");
      assert.ok(fs.existsSync(outPath), "Exported Excel file should exist");
      const wb = XLSX.readFile(outPath);
      assert.deepEqual(wb.SheetNames, ["Tháng 2026-11"]);
      const rows = XLSX.utils.sheet_to_json(wb.Sheets["Tháng 2026-11"]);
      assert.equal(rows.length, 1);
      // Formula injection sanitized with leading apostrophe
      assert.equal(rows[0]["Họ Và Tên"], "'=CMD()");
      assert.equal(rows[0]["Học Phí Tháng"], 1200000);
    } finally {
      process.chdir(prevCwd);
    }
  } finally {
    db = null;
    await ctx.cleanup();
  }
});
