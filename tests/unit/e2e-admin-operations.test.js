/**
 * Real-DB integration & pure-helper E2E tests for Phase B — Milestone 2 (M2):
 *  - A1: Auth, Session, Password Change & IP Whitelist
 *  - A2: Multi-Branch & RBAC + Staff/Roles CRUD + Privilege Escalation Prevention
 *  - A3: Students CRUD, Full-Class Edits, remove_slot, Status Transitions & Bulk Actions
 *  - A4: Classes, Sweep-Line Occupancy & Teachers CRUD (`/api/teachers`, `/api/teachers/[id]`)
 *  - A5: Schedule Matrix Expansion, Shorthand Parsing, Invalid Time & Availability Consultation
 *  - A6: Daily Attendance (M1 integration), Teacher Leaves & AI `suggest_feedback`
 *  - A7: Make-up Classes Lifecycle & Hour Wallet Ledger
 *  - A9: Settings Isolation, Secrets Masking, `resolveEffectiveBaseTuition`, Catalog Delete FK Cleanup & Language Prefs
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
const { createParentToken, createSchoolAdminToken } = require("../../src/lib/sessionToken.ts");
const { hashPassword, isPasswordHashed, verifyPassword } = require("../../src/lib/passwordHash.ts");
const { resolveEffectiveBaseTuition } = require("../../src/server/settings/schoolSettings.ts");
const { checkClassCapacityForSchedule } = require("../../src/lib/shiftDetection.ts");
const {
  detectInvalidScheduleTime,
  normalizeDayOfWeek,
  resolveFormScheduleEntries,
} = require("../../src/lib/scheduleDetailParser.ts");
const {
  buildScheduleMatrixData,
} = require("../../src/features/schedule/components/scheduleMatrixUtils.ts");
const {
  buildSlotVacanciesByDay,
  buildVacancyConsultationText,
} = require("../../src/features/schedule/utils/scheduleAvailabilityUtils.ts");
const { buildClassMetrics } = require("../../src/features/classes/components/classMetrics.ts");
const {
  buildEditScheduleState,
} = require("../../src/features/students/utils/studentFormHelpers.ts");
const {
  resolveStudentFormCatalogSelection,
} = require("../../src/features/students/utils/studentCatalogSelection.ts");

// Route handlers
const { GET: adminAuthGet, POST: adminAuthPost } = require("../../src/app/api/admin/auth/route.ts");
const {
  POST: adminChangePasswordPost,
} = require("../../src/app/api/admin/change-password/route.ts");
const { GET: adminCheckIpGet } = require("../../src/app/api/admin/check-ip/route.ts");
const {
  GET: adminBranchesGet,
  POST: adminBranchesPost,
} = require("../../src/app/api/admin/branches/route.ts");
const {
  GET: adminRolesGet,
  POST: adminRolesPost,
  DELETE: adminRolesDelete,
} = require("../../src/app/api/admin/roles/route.ts");
const {
  GET: adminStaffGet,
  POST: adminStaffPost,
  DELETE: adminStaffDelete,
} = require("../../src/app/api/admin/staff/route.ts");
const {
  GET: adminTeacherLeavesGet,
  POST: adminTeacherLeavesPost,
} = require("../../src/app/api/admin/teacher-leaves/route.ts");
const {
  GET: adminAttendanceGet,
  POST: adminAttendancePost,
} = require("../../src/app/api/admin/attendance/route.ts");
const { POST: aiChatPost } = require("../../src/app/api/ai/chat/route.ts");
const { GET: studentsGet, POST: studentsPost } = require("../../src/app/api/students/route.ts");
const {
  PUT: studentIdPut,
  PATCH: studentIdPatch,
  DELETE: studentIdDelete,
} = require("../../src/app/api/students/[id]/route.ts");
const { POST: studentsStatusPost } = require("../../src/app/api/students/status/route.ts");
const { POST: studentsBulkActionPost } = require("../../src/app/api/students/bulk-action/route.ts");
const { GET: statusLogsGet } = require("../../src/app/api/status-logs/route.ts");
const {
  GET: classesGet,
  POST: classesPost,
  DELETE: classesDelete,
} = require("../../src/app/api/classes/route.ts");
const { GET: classesOccupancyGet } = require("../../src/app/api/classes/occupancy/route.ts");
const { GET: teachersGet, POST: teachersPost } = require("../../src/app/api/teachers/route.ts");
const {
  PUT: teacherIdPut,
  DELETE: teacherIdDelete,
} = require("../../src/app/api/teachers/[id]/route.ts");
const { GET: subjectsGet, POST: subjectsPost } = require("../../src/app/api/subjects/route.ts");
const { GET: settingsGet, POST: settingsPost } = require("../../src/app/api/settings/route.ts");
const { GET: makeupsGet, POST: makeupsPost } = require("../../src/app/api/makeups/route.ts");

function clearTestCaches() {
  clearDomainCache();
  globalThis.__aiPendingConfirmations = undefined;
  globalThis.__zaloAdminHistory = undefined;
  globalThis.__zaloInboundDedupe = undefined;
  globalThis.__zaloBotPollers = undefined;
}

async function createIsolatedDbContext() {
  const prevUrl = process.env.ADMIN_DB_URL;
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "sta-m2-test-"));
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
    adminId = "adm-owner",
    username = `user_${adminId}`,
    password = "Password123!",
    hashed = true,
    permissions = ["*"],
    isOwner = 1,
    roleId = null,
    isActive = 1,
  } = {}
) {
  if (roleId && isOwner === 0) {
    await db.execute({
      sql: "INSERT OR REPLACE INTO admin_roles (id, school_id, name, permissions_json) VALUES (?, ?, ?, ?)",
      args: [roleId, schoolId, `Role ${roleId}`, JSON.stringify(permissions)],
    });
  }
  const storedPwd = hashed ? hashPassword(password) : password;
  await db.execute({
    sql: `INSERT OR REPLACE INTO school_admins (id, school_id, username, password, full_name, role_id, is_owner, is_active)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [adminId, schoolId, username, storedPwd, `Admin ${adminId}`, roleId, isOwner, isActive],
  });
  const token = createSchoolAdminToken({
    adminId,
    schoolId,
    pwdHash: getPwdHash(storedPwd),
  });
  return {
    adminId,
    username,
    password,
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

function jsonReq(url, method, body, headers = {}) {
  return new Request(url, {
    method,
    headers: { "Content-Type": "application/json", ...headers },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

// =============================================================================
// A1: Auth, Session, Password Change & IP Whitelist
// =============================================================================
test("A1: Auth login (scrypt + plaintext upgrade), pwdHash instant invalidation, IP whitelist & HMAC strict check", async () => {
  const ctx = await createIsolatedDbContext();
  try {
    const db = ctx.db;

    // 1. Seed a legacy plaintext admin to verify automatic scrypt$ upgrade on login
    await seedAdmin(db, {
      adminId: "adm-legacy",
      username: "legacy_admin",
      password: "OldPlainPassword1",
      hashed: false,
      isOwner: 1,
    });

    // Wrong password -> 401
    const badLoginRes = await adminAuthPost(
      jsonReq("http://localhost/api/admin/auth", "POST", {
        username: "legacy_admin",
        password: "WrongPassword",
      })
    );
    assert.equal(badLoginRes.status, 401);

    // Valid plaintext login -> 200 + upgrades DB password to scrypt$
    const loginRes = await adminAuthPost(
      jsonReq("http://localhost/api/admin/auth", "POST", {
        username: "legacy_admin",
        password: "OldPlainPassword1",
      })
    );
    assert.equal(loginRes.status, 200);
    const loginJson = await loginRes.json();
    assert.equal(loginJson.success, true);
    assert.ok(loginJson.token);
    assert.ok(loginRes.headers.get("set-cookie")?.includes("admin_session_token="));

    const upgradedRow = await db.execute({
      sql: "SELECT password FROM school_admins WHERE id = 'adm-legacy'",
      args: [],
    });
    assert.ok(isPasswordHashed(String(upgradedRow.rows[0].password)));

    // 2. GET /api/admin/auth with Bearer token -> 200, and tampered HMAC -> 401
    const checkGood = await adminAuthGet(
      new Request("http://localhost/api/admin/auth", {
        headers: { Authorization: `Bearer ${loginJson.token}` },
      })
    );
    assert.equal(checkGood.status, 200);

    const tamperedToken = loginJson.token.slice(0, -4) + "beef";
    const checkTampered = await adminAuthGet(
      new Request("http://localhost/api/admin/auth", {
        headers: { Authorization: `Bearer ${tamperedToken}` },
      })
    );
    assert.equal(checkTampered.status, 401);

    // 3. Change password -> returns new token, old token immediately rejected (401)
    const cpBadRes = await adminChangePasswordPost(
      jsonReq(
        "http://localhost/api/admin/change-password",
        "POST",
        {
          current_password: "OldPlainPassword1",
          new_password: "123",
          confirm_password: "123",
        },
        { Authorization: `Bearer ${loginJson.token}` }
      )
    );
    assert.equal(cpBadRes.status, 400);

    const cpRes = await adminChangePasswordPost(
      jsonReq(
        "http://localhost/api/admin/change-password",
        "POST",
        {
          current_password: "OldPlainPassword1",
          new_password: "NewStrongPassword9",
          confirm_password: "NewStrongPassword9",
        },
        { Authorization: `Bearer ${loginJson.token}` }
      )
    );
    assert.equal(cpRes.status, 200);
    const cpJson = await cpRes.json();
    assert.ok(cpJson.token);
    assert.notEqual(cpJson.token, loginJson.token);

    // Old token must fail immediately on GET /api/admin/auth & protected routes
    const oldTokenCheck = await adminAuthGet(
      new Request("http://localhost/api/admin/auth", {
        headers: { Authorization: `Bearer ${loginJson.token}` },
      })
    );
    assert.equal(oldTokenCheck.status, 401);

    const newTokenCheck = await adminAuthGet(
      new Request("http://localhost/api/admin/auth", {
        headers: { Authorization: `Bearer ${cpJson.token}` },
      })
    );
    assert.equal(newTokenCheck.status, 200);

    // 4. IP Whitelist + loopback normalization (::ffff:127.0.0.1 -> 127.0.0.1)
    await db.execute({
      sql: "UPDATE schools SET ip_restriction_enabled = 1, allowed_ips = '203.0.113.10, 127.0.0.1' WHERE id = 'school-default'",
      args: [],
    });

    const ipBlockedCheck = await adminCheckIpGet(
      new Request("http://localhost/api/admin/check-ip?school_id=school-default", {
        headers: { "x-forwarded-for": "198.51.100.99" },
      })
    );
    const ipBlockedJson = await ipBlockedCheck.json();
    assert.equal(ipBlockedJson.allowed, false);

    const loginBlockedIp = await adminAuthPost(
      jsonReq(
        "http://localhost/api/admin/auth",
        "POST",
        { username: "legacy_admin", password: "NewStrongPassword9" },
        { "x-forwarded-for": "198.51.100.99" }
      )
    );
    assert.equal(loginBlockedIp.status, 403);

    const ipLoopbackNorm = await adminCheckIpGet(
      new Request("http://localhost/api/admin/check-ip?school_id=school-default", {
        headers: { "x-forwarded-for": "::ffff:127.0.0.1" },
      })
    );
    const ipLoopbackJson = await ipLoopbackNorm.json();
    assert.equal(ipLoopbackJson.allowed, true);
    assert.equal(ipLoopbackJson.client_ip, "127.0.0.1");

    const loginAllowedIp = await adminAuthPost(
      jsonReq(
        "http://localhost/api/admin/auth",
        "POST",
        { username: "legacy_admin", password: "NewStrongPassword9" },
        { "x-forwarded-for": "203.0.113.10" }
      )
    );
    assert.equal(loginAllowedIp.status, 200);

    // 5. Logout clears cookie
    const logoutRes = await adminAuthPost(
      jsonReq("http://localhost/api/admin/auth", "POST", { action: "logout" })
    );
    assert.equal(logoutRes.status, 200);
    assert.ok(logoutRes.headers.get("set-cookie")?.includes("admin_session_token=;"));
  } finally {
    await ctx.cleanup();
  }
});

// =============================================================================
// A2: Multi-Branch, Cross-Org Isolation, RBAC & Privilege Escalation Prevention
// =============================================================================
test("A2: Multi-branch creation, cross-org isolation, role/staff CRUD, privilege escalation & locked staff", async () => {
  const ctx = await createIsolatedDbContext();
  try {
    const db = ctx.db;
    const owner = await seedAdmin(db, {
      schoolId: "school-default",
      adminId: "adm-owner-a2",
      isOwner: 1,
    });

    // Create unrelated second organization school-other
    await db.execute({
      sql: "INSERT INTO schools (id, name, code, domain) VALUES ('school-other', 'Other School', 'OTH', 'other.local')",
      args: [],
    });
    const otherOwner = await seedAdmin(db, {
      schoolId: "school-other",
      adminId: "adm-other",
      isOwner: 1,
    });

    // 1. Owner creates a branch under school-default -> succeeds & appears in GET branches
    const branchRes = await adminBranchesPost(
      jsonReq(
        "http://localhost/api/admin/branches",
        "POST",
        { name: "Chi Nhánh Quận 7", code: "CN-Q7", address: "123 Nguyễn Văn Linh" },
        owner.headers()
      )
    );
    assert.equal(branchRes.status, 200);
    const branchJson = await branchRes.json();
    assert.equal(branchJson.success, true);
    const branchId = branchJson.branch.id;
    assert.ok(branchId);

    const branchesListRes = await adminBranchesGet(
      new Request("http://localhost/api/admin/branches", { headers: owner.headers() })
    );
    assert.equal(branchesListRes.status, 200);
    const branchesListJson = await branchesListRes.json();
    assert.ok(branchesListJson.data.some((b) => b.id === branchId));
    assert.ok(!branchesListJson.data.some((b) => b.id === "school-other"));

    // Cross-org isolation: owner of school-default trying to access school-other settings/students via x-school-id
    // resolves back to school-default, never reading school-other's secret!
    await db.execute({
      sql: "UPDATE schools SET sepay_api_key = 'SECRET-OTHER-KEY' WHERE id = 'school-other'",
      args: [],
    });
    const crossSettingsRes = await settingsGet(
      new Request("http://localhost/api/settings", {
        headers: { Authorization: `Bearer ${owner.token}`, "x-school-id": "school-other" },
      })
    );
    const crossSettingsJson = await crossSettingsRes.json();
    assert.equal(crossSettingsJson.data.current_school.id, "school-default");
    assert.notEqual(crossSettingsJson.data.sepay_api_key, "SECRET-OTHER-KEY");

    // 2. Role CRUD & Privilege Escalation Prevention
    // Attempt to create role with wildcard "*" -> 403
    const wildcardRoleRes = await adminRolesPost(
      jsonReq(
        "http://localhost/api/admin/roles",
        "POST",
        { name: "Bad Wildcard Role", permissions: ["*"] },
        owner.headers()
      )
    );
    assert.equal(wildcardRoleRes.status, 403);

    // Owner creates a limited manager role (staff.manage + students.view) and an elevated role (staff.manage + tuition.audit)
    const mgrRoleRes = await adminRolesPost(
      jsonReq(
        "http://localhost/api/admin/roles",
        "POST",
        { name: "Limited Staff Manager", permissions: ["staff.manage", "students.view"] },
        owner.headers()
      )
    );
    assert.equal(mgrRoleRes.status, 200);
    const mgrRoleId = (await mgrRoleRes.json()).id;

    const higherRoleRes = await adminRolesPost(
      jsonReq(
        "http://localhost/api/admin/roles",
        "POST",
        { name: "Higher Accountant", permissions: ["staff.manage", "tuition.audit"] },
        owner.headers()
      )
    );
    assert.equal(higherRoleRes.status, 200);
    const higherRoleId = (await higherRoleRes.json()).id;

    // Owner creates limited staff manager account
    const staffCreateRes = await adminStaffPost(
      jsonReq(
        "http://localhost/api/admin/staff",
        "POST",
        {
          username: "mgr_staff",
          password: "StaffPass123",
          full_name: "Quản lý hạn chế",
          role_id: mgrRoleId,
        },
        owner.headers()
      )
    );
    assert.equal(staffCreateRes.status, 200);
    const mgrStaffId = (await staffCreateRes.json()).id;

    const mgrLoginRes = await adminAuthPost(
      jsonReq("http://localhost/api/admin/auth", "POST", {
        username: "mgr_staff",
        password: "StaffPass123",
      })
    );
    assert.equal(mgrLoginRes.status, 200);
    const mgrToken = (await mgrLoginRes.json()).token;

    // Limited manager CANNOT create a branch (403)
    const mgrBranchRes = await adminBranchesPost(
      jsonReq(
        "http://localhost/api/admin/branches",
        "POST",
        { name: "Unauthorized Branch" },
        { Authorization: `Bearer ${mgrToken}` }
      )
    );
    assert.equal(mgrBranchRes.status, 403);

    // Limited manager CANNOT grant a permission they lack (tuition.audit -> 403)
    const escalateRoleRes = await adminRolesPost(
      jsonReq(
        "http://localhost/api/admin/roles",
        "POST",
        { name: "Escalated Role", permissions: ["students.view", "tuition.audit"] },
        { Authorization: `Bearer ${mgrToken}` }
      )
    );
    assert.equal(escalateRoleRes.status, 403);

    // Limited manager CANNOT edit or delete higherRoleId (403) or system role (403)
    const editHigherRes = await adminRolesPost(
      jsonReq(
        "http://localhost/api/admin/roles",
        "POST",
        { id: higherRoleId, name: "Hacked", permissions: ["students.view"] },
        { Authorization: `Bearer ${mgrToken}` }
      )
    );
    assert.equal(editHigherRes.status, 403);

    const editSysRoleRes = await adminRolesPost(
      jsonReq(
        "http://localhost/api/admin/roles",
        "POST",
        { id: "role-system-teacher", name: "Hacked", permissions: ["students.view"] },
        owner.headers()
      )
    );
    assert.equal(editSysRoleRes.status, 403);

    // Limited manager CANNOT assign higherRoleId to new staff (403), CANNOT self-change role (403), CANNOT edit/lock/delete owner
    const assignHigherRes = await adminStaffPost(
      jsonReq(
        "http://localhost/api/admin/staff",
        "POST",
        {
          username: "bad_staff",
          password: "Password1!",
          full_name: "Bad Staff",
          role_id: higherRoleId,
        },
        { Authorization: `Bearer ${mgrToken}` }
      )
    );
    assert.equal(assignHigherRes.status, 403);

    const selfChangeRoleRes = await adminStaffPost(
      jsonReq(
        "http://localhost/api/admin/staff",
        "POST",
        {
          id: mgrStaffId,
          full_name: "Self Change",
          role_id: null,
        },
        { Authorization: `Bearer ${mgrToken}` }
      )
    );
    assert.equal(selfChangeRoleRes.status, 403);

    const editOwnerRes = await adminStaffPost(
      jsonReq(
        "http://localhost/api/admin/staff",
        "POST",
        { id: owner.adminId, full_name: "Hacked Owner", role_id: mgrRoleId },
        { Authorization: `Bearer ${mgrToken}` }
      )
    );
    assert.equal(editOwnerRes.status, 403);

    const lockOwnerRes = await adminStaffPost(
      jsonReq(
        "http://localhost/api/admin/staff",
        "POST",
        { action: "toggle_active", id: owner.adminId, is_active: 0 },
        owner.headers()
      )
    );
    assert.equal(lockOwnerRes.status, 400);

    const delOwnerRes = await adminStaffDelete(
      new Request(`http://localhost/api/admin/staff?id=${owner.adminId}`, {
        method: "DELETE",
        headers: owner.headers(),
      })
    );
    assert.equal(delOwnerRes.status, 400);

    // Cannot delete role currently used by staff -> 400
    const delUsedRoleRes = await adminRolesDelete(
      new Request(`http://localhost/api/admin/roles?id=${mgrRoleId}`, {
        method: "DELETE",
        headers: owner.headers(),
      })
    );
    assert.equal(delUsedRoleRes.status, 400);

    // 3. Locking staff (is_active=0) -> protected endpoints return 401, login returns 403
    const lockStaffRes = await adminStaffPost(
      jsonReq(
        "http://localhost/api/admin/staff",
        "POST",
        { action: "toggle_active", id: mgrStaffId, is_active: 0 },
        owner.headers()
      )
    );
    assert.equal(lockStaffRes.status, 200);

    const lockedApiRes = await adminRolesGet(
      new Request("http://localhost/api/admin/roles", {
        headers: { Authorization: `Bearer ${mgrToken}` },
      })
    );
    assert.equal(lockedApiRes.status, 401);

    const lockedLoginRes = await adminAuthPost(
      jsonReq("http://localhost/api/admin/auth", "POST", {
        username: "mgr_staff",
        password: "StaffPass123",
      })
    );
    assert.equal(lockedLoginRes.status, 403);

    // Cross-school IDOR on other school's admin -> 403
    const crossStaffDel = await adminStaffDelete(
      new Request(`http://localhost/api/admin/staff?id=${otherOwner.adminId}`, {
        method: "DELETE",
        headers: owner.headers(),
      })
    );
    assert.equal(crossStaffDel.status, 403);

    // Delete unlocked/locked staff then delete mgrRoleId -> succeeds
    const delStaffRes = await adminStaffDelete(
      new Request(`http://localhost/api/admin/staff?id=${mgrStaffId}`, {
        method: "DELETE",
        headers: owner.headers(),
      })
    );
    assert.equal(delStaffRes.status, 200);

    const delUnusedRoleRes = await adminRolesDelete(
      new Request(`http://localhost/api/admin/roles?id=${mgrRoleId}`, {
        method: "DELETE",
        headers: owner.headers(),
      })
    );
    assert.equal(delUnusedRoleRes.status, 200);
  } finally {
    await ctx.cleanup();
  }
});

// =============================================================================
// A3: Students CRUD, Full-Class Edits, remove_slot, Status Logs & Bulk Action
// =============================================================================
test("A3: Students CRUD, Zalo Chat ID validation, cross-school catalog rejection, full-class edit unlock, remove_slot, status & bulk actions", async () => {
  const ctx = await createIsolatedDbContext();
  try {
    const db = ctx.db;
    const owner = await seedAdmin(db, {
      schoolId: "school-default",
      adminId: "adm-a3",
      isOwner: 1,
    });
    const attOnly = await seedAdmin(db, {
      schoolId: "school-default",
      adminId: "adm-att-only",
      isOwner: 0,
      roleId: "role-att-only",
      permissions: ["attendance.manage"],
    });

    // Seed secondary school catalog to test cross-school rejection
    await db.execute({
      sql: "INSERT INTO schools (id, name, code) VALUES ('school-b', 'School B', 'SCB')",
      args: [],
    });
    await db.execute({
      sql: "INSERT INTO level_surcharges (id, school_id, level_name, surcharge_amount) VALUES ('lvl-b-1', 'school-b', 'B1', 0)",
      args: [],
    });

    // Create a class with max_students = 7 and add 8 students (over capacity 8/7!)
    const clsRes = await classesPost(
      jsonReq(
        "http://localhost/api/classes",
        "POST",
        {
          name: "Piano Full 7",
          max_students: 7,
          schedule_json: JSON.stringify([
            { day: "Thứ 2", start_time: "18:00", end_time: "19:30" },
            { day: "Thứ 4", start_time: "18:00", end_time: "19:30" },
          ]),
        },
        owner.headers()
      )
    );
    const classId = (await clsRes.json()).id;

    // Cross-school catalog rejection on POST /api/students -> 400
    const crossCatalogRes = await studentsPost(
      jsonReq(
        "http://localhost/api/students",
        "POST",
        {
          name: "Bad Catalog Kid",
          phone: "0901112233",
          level_id: "lvl-b-1",
        },
        owner.headers()
      )
    );
    assert.equal(crossCatalogRes.status, 400);

    // Invalid Zalo Chat ID (phone number) rejected on POST -> 400
    const badChatPost = await studentsPost(
      jsonReq(
        "http://localhost/api/students",
        "POST",
        {
          name: "Phone Chat Kid",
          phone: "0901112233",
          zalo_chat_id: "0901112233",
          level_id: "lvl-school-default-1",
        },
        owner.headers()
      )
    );
    assert.equal(badChatPost.status, 400);

    const createdIds = [];
    for (let i = 1; i <= 8; i++) {
      const sRes = await studentsPost(
        jsonReq(
          "http://localhost/api/students",
          "POST",
          {
            name: `Học Sinh ${i}`,
            phone: `090111000${i}`,
            zalo_chat_id: i === 1 ? "zalo_chat_001" : "",
            level_id: "lvl-school-default-1",
            subject_id: "sub-school-default-1",
            class_id: classId,
            time_slot_id: "slot-school-default-1",
            tuition_package_id: "pkg-school-default-1",
            registered_days: "Thứ 2, Thứ 4",
            study_time_detail: "18:00 - 19:30",
            schedule_details_json: JSON.stringify([
              { id: "1", day: "Thứ 2", start_time: "18:00", end_time: "19:30", hours: 1.5 },
              { id: "2", day: "Thứ 4", start_time: "18:00", end_time: "19:30", hours: 1.5 },
            ]),
          },
          owner.headers()
        )
      );
      assert.equal(sRes.status, 200);
      createdIds.push((await sRes.json()).student_id);
    }

    // Sequential student_code HS01..HS08
    const listOwnerRes = await studentsGet(
      new Request("http://localhost/api/students", { headers: owner.headers() })
    );
    assert.equal(listOwnerRes.status, 200);
    const listOwnerJson = await listOwnerRes.json();
    assert.equal(listOwnerJson.data.students.length, 8);
    assert.ok(listOwnerJson.data.students.some((s) => s.student_code === "HS01"));
    assert.ok(listOwnerJson.data.students.some((s) => s.student_code === "HS08"));

    // attendance.manage read access -> 200 with tuition fields redacted!
    const listAttRes = await studentsGet(
      new Request("http://localhost/api/students", { headers: attOnly.headers() })
    );
    assert.equal(listAttRes.status, 200);
    const listAttJson = await listAttRes.json();
    assert.equal(listAttJson.data.students.length, 8);
    assert.equal(listAttJson.data.base_tuition, 0);
    assert.equal(listAttJson.data.students[0].standard_tuition, 0);
    assert.equal(listAttJson.data.students[0].payment_status, undefined);

    // Pure helper verification: full-class (8/7) tuition/discount edit is UNLOCKED for existing student
    const allStudentsList = listOwnerJson.data.students;
    const student1 = allStudentsList.find((s) => s.id === createdIds[0]);
    const capCheckExisting = checkClassCapacityForSchedule({
      selectedClassId: classId,
      selectedDays: ["Thứ 2", "Thứ 4"],
      sessionTimeStr: "18:00 - 19:30",
      classes: [{ id: classId, name: "Piano Full 7", max_students: 7 }],
      allStudents: allStudentsList,
      excludeStudentId: student1.id,
      existingStudent: student1,
      isScheduleUnchanged: true,
    });
    assert.equal(capCheckExisting.isBlockingOverCapacity, false);

    // New student attempting to join full class 8/7 IS blocked
    const capCheckNew = checkClassCapacityForSchedule({
      selectedClassId: classId,
      selectedDays: ["Thứ 2", "Thứ 4"],
      sessionTimeStr: "18:00 - 19:30",
      classes: [{ id: classId, name: "Piano Full 7", max_students: 7 }],
      allStudents: allStudentsList,
    });
    assert.equal(capCheckNew.isBlockingOverCapacity, true);

    // PUT /api/students/[id]: invalid zalo_chat_id rejected (400); omitting zalo_chat_id preserves existing; discount 33.3% saves!
    const badChatPut = await studentIdPut(
      jsonReq(
        `http://localhost/api/students/${student1.id}`,
        "PUT",
        {
          name: student1.name,
          phone: student1.phone,
          zalo_chat_id: "0901110001",
          level_id: student1.level_id,
        },
        owner.headers()
      ),
      { params: Promise.resolve({ id: student1.id }) }
    );
    assert.equal(badChatPut.status, 400);

    const goodPut = await studentIdPut(
      jsonReq(
        `http://localhost/api/students/${student1.id}`,
        "PUT",
        {
          name: "Học Sinh 1 Updated",
          phone: student1.phone,
          level_id: student1.level_id,
          class_id: classId,
          tuition_package_id: "pkg-school-default-1",
          is_discount_enabled: 1,
          discount_percent: 33.3,
          discount_reason: "Ưu đãi 33.3%",
          registered_days: "Thứ 2, Thứ 4",
          study_time_detail: "18:00 - 19:30",
          schedule_details_json: student1.schedule_details_json,
        },
        owner.headers()
      ),
      { params: Promise.resolve({ id: student1.id }) }
    );
    assert.equal(goodPut.status, 200);

    // Verify zalo_chat_id preserved & discount 33.3% persisted
    const afterPutRow = await db.execute({
      sql: "SELECT zalo_chat_id, discount_percent, is_discount_enabled FROM students WHERE id = ?",
      args: [student1.id],
    });
    assert.equal(afterPutRow.rows[0].zalo_chat_id, "zalo_chat_001");
    assert.equal(Number(afterPutRow.rows[0].discount_percent), 33.3);
    assert.equal(Number(afterPutRow.rows[0].is_discount_enabled), 1);

    // PATCH remove_slot: remove Thứ 2, then remove Thứ 4 -> preserves 0 sessions & detaches class_id
    const remSlot1 = await studentIdPatch(
      jsonReq(
        `http://localhost/api/students/${student1.id}`,
        "PATCH",
        { action: "remove_slot", day: "Thứ 2", start_time: "18:00", end_time: "19:30" },
        owner.headers()
      ),
      { params: Promise.resolve({ id: student1.id }) }
    );
    assert.equal(remSlot1.status, 200);
    const remSlot1Json = await remSlot1.json();
    assert.equal(remSlot1Json.data.remaining_sessions, 1);

    const remSlot2 = await studentIdPatch(
      jsonReq(
        `http://localhost/api/students/${student1.id}`,
        "PATCH",
        { action: "remove_slot", day: "Thứ 4", start_time: "18:00", end_time: "19:30" },
        owner.headers()
      ),
      { params: Promise.resolve({ id: student1.id }) }
    );
    assert.equal(remSlot2.status, 200);
    const remSlot2Json = await remSlot2.json();
    assert.equal(remSlot2Json.data.remaining_sessions, 0);
    assert.equal(remSlot2Json.data.class_id, null);

    // Status transitions: studying -> reserved -> studying (student 2), & bulk reserve/drop/delete
    const st2Id = createdIds[1];
    const invalidReserve = await studentsStatusPost(
      jsonReq(
        "http://localhost/api/students/status",
        "POST",
        {
          student_id: st2Id,
          action_type: "reserve",
          effective_date: "2026-12-10",
          return_date: "2026-12-01",
        },
        owner.headers()
      )
    );
    assert.equal(invalidReserve.status, 400);

    const reserveRes = await studentsStatusPost(
      jsonReq(
        "http://localhost/api/students/status",
        "POST",
        {
          student_id: st2Id,
          action_type: "reserve",
          effective_date: "2026-12-10",
          return_date: "2027-01-10",
          reason: "Nghỉ phép gia đình",
        },
        owner.headers()
      )
    );
    assert.equal(reserveRes.status, 200);

    // Resume student 2 when remaining 6 active students are in class (max 7) -> stays in class;
    // Wait: student 3..8 are 6 active students (<7), so student 2 keeps class; if we test full class resume:
    // Create a class max_students=1, assign student 1 & reserve student 2? Better: test status-logs API directly!
    const resumeRes = await studentsStatusPost(
      jsonReq(
        "http://localhost/api/students/status",
        "POST",
        {
          student_id: st2Id,
          action_type: "resume",
          effective_date: "2026-12-15",
          reason: "Học lại",
        },
        owner.headers()
      )
    );
    assert.equal(resumeRes.status, 200);

    const logsRes = await statusLogsGet(
      new Request(`http://localhost/api/status-logs?student_id=${st2Id}`, {
        headers: owner.headers(),
      })
    );
    assert.equal(logsRes.status, 200);
    const logsJson = await logsRes.json();
    assert.equal(logsJson.data.length, 2);

    // Resume student in full class (max_students=1 already occupied) -> auto-detaches class_id
    const smallClsId = (
      await (
        await classesPost(
          jsonReq(
            "http://localhost/api/classes",
            "POST",
            {
              name: "Lớp Kèm 1-1",
              max_students: 1,
              schedule_json: [{ day: "Thứ 6", start_time: "18:00", end_time: "19:00" }],
            },
            owner.headers()
          )
        )
      ).json()
    ).id;
    const holderId = (
      await (
        await studentsPost(
          jsonReq(
            "http://localhost/api/students",
            "POST",
            {
              name: "Holder 1-1",
              phone: "0901999111",
              level_id: "lvl-school-default-1",
              class_id: smallClsId,
              registered_days: "Thứ 6",
              study_time_detail: "18:00 - 19:00",
              schedule_details_json: JSON.stringify([
                { id: "1", day: "Thứ 6", start_time: "18:00", end_time: "19:00", hours: 1 },
              ]),
            },
            owner.headers()
          )
        )
      ).json()
    ).student_id;
    const resumerId = (
      await (
        await studentsPost(
          jsonReq(
            "http://localhost/api/students",
            "POST",
            {
              name: "Resumer 1-1",
              phone: "0901999222",
              level_id: "lvl-school-default-1",
              class_id: smallClsId,
              registered_days: "Thứ 6",
              study_time_detail: "18:00 - 19:00",
              schedule_details_json: JSON.stringify([
                { id: "1", day: "Thứ 6", start_time: "18:00", end_time: "19:00", hours: 1 },
              ]),
            },
            owner.headers()
          )
        )
      ).json()
    ).student_id;
    assert.ok(holderId);
    await studentsStatusPost(
      jsonReq(
        "http://localhost/api/students/status",
        "POST",
        { student_id: resumerId, action_type: "reserve", effective_date: "2026-12-10" },
        owner.headers()
      )
    );
    const resumeFullRes = await studentsStatusPost(
      jsonReq(
        "http://localhost/api/students/status",
        "POST",
        { student_id: resumerId, action_type: "resume", effective_date: "2026-12-15" },
        owner.headers()
      )
    );
    assert.equal(resumeFullRes.status, 200);
    const resumerAfter = await db.execute({
      sql: "SELECT class_id FROM students WHERE id = ?",
      args: [resumerId],
    });
    assert.equal(resumerAfter.rows[0].class_id, null);

    // Bulk action: drop [st3, st4] then delete [st7, st8], plus single DELETE /api/students/[id]
    const bulkDropRes = await studentsBulkActionPost(
      jsonReq(
        "http://localhost/api/students/bulk-action",
        "POST",
        {
          action: "drop",
          student_ids: [createdIds[2], createdIds[3]],
          effective_date: "2026-12-15",
          reason: "Tạm nghỉ",
        },
        owner.headers()
      )
    );
    assert.equal(bulkDropRes.status, 200);
    assert.equal((await bulkDropRes.json()).to_status, "dropped");

    const bulkDelRes = await studentsBulkActionPost(
      jsonReq(
        "http://localhost/api/students/bulk-action",
        "POST",
        { action: "delete", student_ids: [createdIds[6], createdIds[7]] },
        owner.headers()
      )
    );
    assert.equal(bulkDelRes.status, 200);

    const singleDelRes = await studentIdDelete(
      new Request(`http://localhost/api/students/${createdIds[5]}`, {
        method: "DELETE",
        headers: owner.headers(),
      }),
      { params: Promise.resolve({ id: createdIds[5] }) }
    );
    assert.equal(singleDelRes.status, 200);
  } finally {
    await ctx.cleanup();
  }
});

// =============================================================================
// A4: Classes, Sweep-Line Occupancy & Teachers CRUD (`/api/teachers`, `/api/teachers/[id]`)
// =============================================================================
test("A4: Classes CRUD, Teachers CRUD/slot updates/password reset/delete cleanup, sweep-line peak occupancy & crowded/full", async () => {
  const ctx = await createIsolatedDbContext();
  try {
    const db = ctx.db;
    const owner = await seedAdmin(db, {
      schoolId: "school-default",
      adminId: "adm-a4",
      isOwner: 1,
    });

    // 1. Create Teachers + duplicate phone check
    const tc1Res = await teachersPost(
      jsonReq(
        "http://localhost/api/teachers",
        "POST",
        {
          name: "Thầy Minh",
          phone: "0903334455",
          specialty: "Piano",
          max_students: 5,
          assigned_slot_ids: ["slot-school-default-1"],
          working_shifts_json: [{ day: "Thứ 2", start_time: "17:00", end_time: "20:00" }],
        },
        owner.headers()
      )
    );
    assert.equal(tc1Res.status, 200);
    const tc1Id = (await tc1Res.json()).teacher_id;

    // Duplicate phone with +84 normalization -> 400
    const dupPhoneRes = await teachersPost(
      jsonReq(
        "http://localhost/api/teachers",
        "POST",
        { name: "Thầy Khác", phone: "84903334455" },
        owner.headers()
      )
    );
    assert.equal(dupPhoneRes.status, 400);

    // Update teacher slots + password reset via PUT /api/teachers/[id]
    const tcUpdateRes = await teacherIdPut(
      jsonReq(
        `http://localhost/api/teachers/${tc1Id}`,
        "PUT",
        {
          name: "Thầy Minh Pro",
          phone: "0903334455",
          assigned_slot_ids: ["slot-school-default-1", "slot-school-default-2"],
          working_shifts_json: [{ day: "Thứ 2", start_time: "17:00", end_time: "20:30" }],
          password: "NewTeacherPass9",
        },
        owner.headers()
      ),
      { params: Promise.resolve({ id: tc1Id }) }
    );
    assert.equal(tcUpdateRes.status, 200);

    const tcPwdRow = await db.execute({
      sql: "SELECT password, assigned_slot_ids FROM teachers WHERE id = ?",
      args: [tc1Id],
    });
    assert.ok(verifyPassword("NewTeacherPass9", String(tcPwdRow.rows[0].password)));
    assert.ok(String(tcPwdRow.rows[0].assigned_slot_ids).includes("slot-school-default-2"));

    // Reset teacher password back to default 123456
    const tcResetRes = await teacherIdPut(
      jsonReq(
        `http://localhost/api/teachers/${tc1Id}`,
        "PUT",
        { name: "Thầy Minh Pro", phone: "0903334455", reset_password: true },
        owner.headers()
      ),
      { params: Promise.resolve({ id: tc1Id }) }
    );
    assert.equal(tcResetRes.status, 200);
    const tcResetRow = await db.execute({
      sql: "SELECT password FROM teachers WHERE id = ?",
      args: [tc1Id],
    });
    assert.ok(verifyPassword("123456", String(tcResetRow.rows[0].password)));

    const tcListRes = await teachersGet(
      new Request("http://localhost/api/teachers", { headers: owner.headers() })
    );
    assert.equal(tcListRes.status, 200);
    assert.equal((await tcListRes.json()).data.length, 1);

    // 2. Classes CRUD: invalid time rejected (400), create class max_students = 5, crowded_threshold_percent = 80
    const badClsRes = await classesPost(
      jsonReq(
        "http://localhost/api/classes",
        "POST",
        {
          name: "Bad Time Class",
          schedule_json: [{ day: "Thứ 2", start_time: "19:00", end_time: "18:00" }],
        },
        owner.headers()
      )
    );
    assert.equal(badClsRes.status, 400);

    const clsRes = await classesPost(
      jsonReq(
        "http://localhost/api/classes",
        "POST",
        {
          name: "Piano Sweep Test",
          max_students: 5,
          teacher_id: tc1Id,
          schedule_json: [{ day: "Thứ 2", start_time: "17:00", end_time: "20:00" }],
          teacher_assignments_json: [
            { teacher_id: tc1Id, day: "Thứ 2", start_time: "17:00", end_time: "20:00" },
          ],
        },
        owner.headers()
      )
    );
    assert.equal(clsRes.status, 200);
    const classId = (await clsRes.json()).id;

    // 3. Sweep-line concurrent occupancy:
    // Put 3 students in 17:00-18:00 and 4 students in 18:00-19:30 on Thứ 2 -> peak must be 4/5 (80% -> is_crowded=true, is_full=false!), NOT 7!
    for (let i = 1; i <= 3; i++) {
      await studentsPost(
        jsonReq(
          "http://localhost/api/students",
          "POST",
          {
            name: `Early ${i}`,
            phone: `090400000${i}`,
            level_id: "lvl-school-default-1",
            class_id: classId,
            registered_days: "Thứ 2",
            study_time_detail: "17:00 - 18:00",
            schedule_details_json: JSON.stringify([
              { id: "1", day: "Thứ 2", start_time: "17:00", end_time: "18:00", hours: 1 },
            ]),
          },
          owner.headers()
        )
      );
    }
    for (let i = 1; i <= 4; i++) {
      await studentsPost(
        jsonReq(
          "http://localhost/api/students",
          "POST",
          {
            name: `Late ${i}`,
            phone: `090500000${i}`,
            level_id: "lvl-school-default-1",
            class_id: classId,
            registered_days: "Thứ 2",
            study_time_detail: "18:00 - 19:30",
            schedule_details_json: JSON.stringify([
              { id: "1", day: "Thứ 2", start_time: "18:00", end_time: "19:30", hours: 1.5 },
            ]),
          },
          owner.headers()
        )
      );
    }

    // 2026-12-14 is a Monday ("Thứ 2")
    const occRes = await classesOccupancyGet(
      new Request("http://localhost/api/classes/occupancy?date=2026-12-14", {
        headers: owner.headers(),
      })
    );
    assert.equal(occRes.status, 200);
    const occJson = await occRes.json();
    const clsOcc = occJson.data.classes.find((c) => c.class_id === classId);
    assert.ok(clsOcc);
    assert.equal(clsOcc.max_capacity, 5);
    assert.equal(clsOcc.student_count, 4); // sweep-line peak (4 in 18:00-19:30, NOT 3+4=7)
    assert.equal(clsOcc.occupancy_rate, 80);
    assert.equal(clsOcc.is_crowded, true);
    assert.equal(clsOcc.is_full, false);

    // Add 5th student at 18:00-19:30 -> peak = 5/5 -> is_full = true, is_crowded = false
    await studentsPost(
      jsonReq(
        "http://localhost/api/students",
        "POST",
        {
          name: "Late 5",
          phone: "0905000005",
          level_id: "lvl-school-default-1",
          class_id: classId,
          registered_days: "Thứ 2",
          study_time_detail: "18:00 - 19:30",
          schedule_details_json: JSON.stringify([
            { id: "1", day: "Thứ 2", start_time: "18:00", end_time: "19:30", hours: 1.5 },
          ]),
        },
        owner.headers()
      )
    );
    const occFullRes = await classesOccupancyGet(
      new Request("http://localhost/api/classes/occupancy?date=2026-12-14", {
        headers: owner.headers(),
      })
    );
    const clsOccFull = (await occFullRes.json()).data.classes.find((c) => c.class_id === classId);
    assert.equal(clsOccFull.student_count, 5);
    assert.equal(clsOccFull.is_full, true);
    assert.equal(clsOccFull.is_crowded, false);

    // Anonymous / Parent PII redaction on occupancy
    const parentToken = createParentToken({
      identifier: "0905000005",
      schoolId: "school-default",
      studentIds: [],
    });
    const anonOccRes = await classesOccupancyGet(
      new Request("http://localhost/api/classes/occupancy?date=2026-12-14", {
        headers: { Authorization: `Bearer ${parentToken}` },
      })
    );
    const anonCls = (await anonOccRes.json()).data.classes.find((c) => c.class_id === classId);
    assert.equal(anonCls.students_in_day[0].name, "");
    assert.ok(anonCls.students_in_day[0].id.startsWith("anon-"));

    // 4. Delete teacher -> cleans up classes.teacher_id & teacher_assignments_json
    const delTcRes = await teacherIdDelete(
      new Request(`http://localhost/api/teachers/${tc1Id}`, {
        method: "DELETE",
        headers: owner.headers(),
      }),
      { params: Promise.resolve({ id: tc1Id }) }
    );
    assert.equal(delTcRes.status, 200);
    const clsAfterTcDel = await db.execute({
      sql: "SELECT teacher_id, teacher_assignments_json FROM classes WHERE id = ?",
      args: [classId],
    });
    assert.equal(clsAfterTcDel.rows[0].teacher_id, null);
    assert.equal(clsAfterTcDel.rows[0].teacher_assignments_json, "[]");

    // 5. Delete class -> unassigns students.class_id = NULL
    const delClsRes = await classesDelete(
      new Request(`http://localhost/api/classes?id=${classId}`, {
        method: "DELETE",
        headers: owner.headers(),
      })
    );
    assert.equal(delClsRes.status, 200);
    const remainingWithCls = await db.execute({
      sql: "SELECT COUNT(*) as c FROM students WHERE class_id = ?",
      args: [classId],
    });
    assert.equal(Number(remainingWithCls.rows[0].c), 0);
  } finally {
    await ctx.cleanup();
  }
});

// =============================================================================
// A5: Schedule Matrix, Shorthand Parsing, Invalid Time & Availability Pure Utils
// =============================================================================
test("A5: Pure schedule matrix expansion, shorthand parsing (ST7/CT7/SCN), invalid time rejection & availability capacity", () => {
  // 1. Shorthand parsing
  assert.equal(normalizeDayOfWeek("ST7"), "Thứ 7");
  assert.equal(normalizeDayOfWeek("CT7"), "Thứ 7");
  assert.equal(normalizeDayOfWeek("SCN"), "Chủ Nhật");

  const resolved = resolveFormScheduleEntries({
    sessionTimeStr: "ST7 (9h-10h30), CT7 (2h-3h30), SCN (8h30-10h)",
  });
  assert.equal(resolved.hasInvalidTime, false);
  assert.equal(resolved.entries.length, 3);
  assert.deepEqual(
    resolved.entries.map((e) => `${e.day}:${e.startTime}-${e.endTime}`),
    ["Thứ 7:09:00-10:30", "Thứ 7:14:00-15:30", "Chủ Nhật:08:30-10:00"]
  );

  // Invalid time rejection
  assert.ok(detectInvalidScheduleTime("T2 18h75-19h30"));
  assert.ok(detectInvalidScheduleTime("T4 19:00 - 18:00"));
  assert.equal(detectInvalidScheduleTime("T2, T4 (18h-19h30)"), null);

  // 2. 7-day matrix slot expansion (18:00 - 20:00 expands across 18h primary + 19h continuing)
  const teachers = [{ id: "tc-1", name: "Cô Lan", phone: "0901112222", color: "indigo" }];
  const students = [
    {
      id: "st-long",
      name: "Bé An",
      phone: "0901113333",
      level_id: "lvl-1",
      time_slot_id: "slot-1",
      teacher_id: "tc-1",
      registered_days: "Thứ 2",
      study_time_detail: "18:00 - 20:00",
      schedule_details_json: JSON.stringify([
        { id: "1", day: "Thứ 2", start_time: "18:00", end_time: "20:00", hours: 2 },
      ]),
      sessions_per_week: 1,
      hours_per_week: 2,
      status: "studying",
    },
  ];
  const matrix = buildScheduleMatrixData(students, teachers);
  assert.equal(matrix["Thứ 2"]["18h"]["tc-1"][0].isContinuing, false);
  assert.equal(matrix["Thứ 2"]["19h"]["tc-1"][0].isContinuing, true);
  assert.equal(matrix["Thứ 2"]["19h"]["tc-1"][0].primaryHour, "18h");

  // 3. Availability & ClassMetrics
  const classes = [
    {
      id: "cls-1",
      school_id: "school-default",
      name: "Lớp Sáng T7",
      max_students: 4,
      teacher_id: "tc-1",
      schedule_json: JSON.stringify([{ day: "Thứ 7", start_time: "09:00", end_time: "11:00" }]),
      teacher_assignments_json: JSON.stringify([
        { id: "ta-1", teacher_id: "tc-1", day: "Thứ 7", start_time: "09:00", end_time: "11:00" },
      ]),
      status: "active",
    },
  ];
  const t7Students = [
    {
      id: "st-t7-1",
      name: "Bé Bình",
      phone: "0902221111",
      level_id: "lvl-1",
      time_slot_id: "slot-1",
      class_id: "cls-1",
      registered_days: "Thứ 7",
      study_time_detail: "09:00 - 11:00",
      schedule_details_json: JSON.stringify([
        { id: "1", day: "Thứ 7", start_time: "09:00", end_time: "11:00", hours: 2 },
      ]),
      status: "studying",
    },
  ];
  const vacancies = buildSlotVacanciesByDay({
    classes,
    students: t7Students,
    activeTeachers: teachers,
    timeSlots: [],
    subjects: [],
    effectiveSubject: "all",
    effectiveClass: "all",
    effectiveTeacher: "all",
    onlySpacious: false,
    teacherMap: new Map(teachers.map((t) => [t.id, t])),
    subjectMap: new Map(),
  });
  assert.equal(vacancies["Thứ 7"].length, 1);
  assert.equal(vacancies["Thứ 7"][0].occupied, 1);
  assert.equal(vacancies["Thứ 7"][0].remaining, 3);
  const consultText = buildVacancyConsultationText({
    vacanciesByDay: vacancies,
    selectedDay: "Thứ 7",
    effectiveSubject: "all",
    subjects: [],
  });
  assert.ok(consultText.includes("Lớp Sáng T7"));
  assert.ok(consultText.includes("Còn 3 chỗ"));

  const metrics = buildClassMetrics(classes, teachers, t7Students, 80);
  assert.equal(metrics[0].peakCount, 1);
  assert.equal(metrics[0].hasAvailableShift, true);

  // 4. StudentFormModal helpers: deleted level fallback + edit schedule state
  const editSched = buildEditScheduleState(t7Students[0], []);
  assert.deepEqual(editSched.selectedDays, ["Thứ 7"]);
  const catSel = resolveStudentFormCatalogSelection(
    { ...t7Students[0], level_id: "lvl-deleted", level_name: "Chưa phân loại" },
    {
      levels: [{ id: "lvl-1", level_name: "Grade 1", surcharge_amount: 0 }],
      subjects: [],
      tuitionPackages: [],
      classes,
    }
  );
  assert.ok(catSel.fallbackLevelOption);
  assert.equal(catSel.fallbackLevelOption.id, "lvl-deleted");
});

// =============================================================================
// A6: Daily Attendance (M1 Integration), Teacher Leaves & AI suggest_feedback
// =============================================================================
test("A6: Daily attendance integration, teacher leave approve/reject/delete with substitute & AI suggest_feedback", async () => {
  const ctx = await createIsolatedDbContext();
  try {
    const db = ctx.db;
    const owner = await seedAdmin(db, {
      schoolId: "school-default",
      adminId: "adm-a6",
      isOwner: 1,
    });

    // Seed 2 teachers + 1 class + 2 students
    const tc1Id = (
      await (
        await teachersPost(
          jsonReq(
            "http://localhost/api/teachers",
            "POST",
            { name: "Cô Hoa", phone: "0906111222" },
            owner.headers()
          )
        )
      ).json()
    ).teacher_id;
    const tcSubId = (
      await (
        await teachersPost(
          jsonReq(
            "http://localhost/api/teachers",
            "POST",
            { name: "Thầy Bảo", phone: "0906111333" },
            owner.headers()
          )
        )
      ).json()
    ).teacher_id;

    const st1Id = (
      await (
        await studentsPost(
          jsonReq(
            "http://localhost/api/students",
            "POST",
            {
              name: "Bé Chi",
              phone: "0906222111",
              level_id: "lvl-school-default-1",
              teacher_id: tc1Id,
              registered_days: "Thứ 2",
              study_time_detail: "18:00 - 19:30",
              schedule_details_json: JSON.stringify([
                { id: "1", day: "Thứ 2", start_time: "18:00", end_time: "19:30", hours: 1.5 },
              ]),
            },
            owner.headers()
          )
        )
      ).json()
    ).student_id;

    // 1. Admin attendance save + GET
    const attSaveRes = await adminAttendancePost(
      jsonReq(
        "http://localhost/api/admin/attendance",
        "POST",
        {
          date: "2026-12-14",
          records: [
            {
              student_id: st1Id,
              status: "attended",
              start_time: "18:00",
              end_time: "19:30",
              teacher_id: tc1Id,
              rating: 5,
              teacher_notes: "Tập trung tốt",
              homework: "Ôn Gam Đô trưởng",
            },
          ],
        },
        owner.headers()
      )
    );
    assert.equal(attSaveRes.status, 200);
    const attGetRes = await adminAttendanceGet(
      new Request("http://localhost/api/admin/attendance?date=2026-12-14", {
        headers: owner.headers(),
      })
    );
    assert.equal(attGetRes.status, 200);
    const attGetJson = await attGetRes.json();
    assert.ok(attGetJson.data.lessons_map[`${st1Id}_18:00`]);

    // 2. Teacher leaves: seed leave in school-default and cross-school leave in school-b
    await db.execute({
      sql: "INSERT INTO schools (id, name, code) VALUES ('school-b', 'School B', 'SCB')",
      args: [],
    });
    await db.execute({
      sql: "INSERT INTO teachers (id, school_id, name, phone) VALUES ('tc-b', 'school-b', 'GV B', '0906999888')",
      args: [],
    });
    await db.execute({
      sql: `INSERT INTO teacher_leaves (id, school_id, teacher_id, leave_date, shift_desc, reason, status)
            VALUES ('lv-1', 'school-default', ?, '2026-12-21', '18:00 - 19:30', 'Việc riêng', 'pending'),
                   ('lv-2', 'school-default', ?, '2026-12-28', '18:00 - 19:30', 'Ốm', 'pending'),
                   ('lv-b', 'school-b', 'tc-b', '2026-12-21', 'Cả ngày', 'Nghỉ B', 'pending')`,
      args: [tc1Id, tc1Id],
    });

    const leavesGetRes = await adminTeacherLeavesGet(
      new Request("http://localhost/api/admin/teacher-leaves", { headers: owner.headers() })
    );
    assert.equal(leavesGetRes.status, 200);
    const leavesJson = await leavesGetRes.json();
    assert.equal(leavesJson.data.leaves.length, 2);
    assert.equal(leavesJson.data.pending_count, 2);

    // Cross-school approve -> 403; cross-school substitute teacher -> 403
    const crossLeaveRes = await adminTeacherLeavesPost(
      jsonReq(
        "http://localhost/api/admin/teacher-leaves",
        "POST",
        { action: "approve", leave_id: "lv-b" },
        owner.headers()
      )
    );
    assert.equal(crossLeaveRes.status, 403);

    const crossSubRes = await adminTeacherLeavesPost(
      jsonReq(
        "http://localhost/api/admin/teacher-leaves",
        "POST",
        { action: "approve", leave_id: "lv-1", substitute_teacher_id: "tc-b" },
        owner.headers()
      )
    );
    assert.equal(crossSubRes.status, 403);

    // Valid approve with substitute teacher, reject lv-2, then delete lv-2
    const approveRes = await adminTeacherLeavesPost(
      jsonReq(
        "http://localhost/api/admin/teacher-leaves",
        "POST",
        {
          action: "approve",
          leave_id: "lv-1",
          substitute_teacher_id: tcSubId,
          admin_note: "Đã bố trí Thầy Bảo dạy thay",
        },
        owner.headers()
      )
    );
    assert.equal(approveRes.status, 200);

    const rejectRes = await adminTeacherLeavesPost(
      jsonReq(
        "http://localhost/api/admin/teacher-leaves",
        "POST",
        { action: "reject", leave_id: "lv-2", admin_note: "Thiếu GV thay" },
        owner.headers()
      )
    );
    assert.equal(rejectRes.status, 200);

    const leavesAfterRes = await adminTeacherLeavesGet(
      new Request("http://localhost/api/admin/teacher-leaves", { headers: owner.headers() })
    );
    const leavesAfter = (await leavesAfterRes.json()).data;
    assert.equal(leavesAfter.pending_count, 0);
    const approvedLv = leavesAfter.leaves.find((l) => l.id === "lv-1");
    assert.equal(approvedLv.status, "approved");
    assert.equal(approvedLv.substitute_teacher_name, "Thầy Bảo");

    // 3. AI suggest_feedback integration:
    // 3a. Unauthenticated -> 401; missing student_name -> 400; unconfigured AI -> graceful { success: false }
    const unauthSuggest = await aiChatPost(
      jsonReq("http://localhost/api/ai/chat", "POST", {
        action: "suggest_feedback",
        student_name: "Bé Chi",
      })
    );
    assert.equal(unauthSuggest.status, 401);

    const missingNameSuggest = await aiChatPost(
      jsonReq(
        "http://localhost/api/ai/chat",
        "POST",
        { action: "suggest_feedback" },
        owner.headers()
      )
    );
    assert.equal(missingNameSuggest.status, 400);

    const unconfiguredSuggest = await aiChatPost(
      jsonReq(
        "http://localhost/api/ai/chat",
        "POST",
        {
          action: "suggest_feedback",
          student_name: "Bé Chi",
          subject_name: "Piano",
          rating: 5,
          keywords: "thuộc nốt nhanh",
        },
        owner.headers()
      )
    );
    assert.equal(unconfiguredSuggest.status, 200);
    assert.equal((await unconfiguredSuggest.json()).success, false);

    // 3b. Configured AI in DB settings + external AI HTTP stub -> returns structured teacher_notes & homework
    await db.execute({
      sql: `INSERT OR REPLACE INTO settings (key, value) VALUES
            ('ai_base_url', 'https://mock-ai.local/v1'),
            ('ai_api_key', 'test-key'),
            ('ai_model', 'gemini-test'),
            ('ai_is_active', '1')`,
      args: [],
    });
    const origFetch = globalThis.fetch;
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  teacher_notes: "Bé Chi hôm nay đọc nốt rất nhanh và giữ nhịp ổn định.",
                  homework: "Luyện tập lại gam Đô trưởng 15 phút mỗi ngày.",
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    try {
      const suggestRes = await aiChatPost(
        jsonReq(
          "http://localhost/api/ai/chat",
          "POST",
          {
            action: "suggest_feedback",
            student_name: "Bé Chi",
            subject_name: "Piano",
            rating: 5,
            keywords: "thuộc nốt nhanh",
          },
          owner.headers()
        )
      );
      assert.equal(suggestRes.status, 200);
      const suggestJson = await suggestRes.json();
      assert.equal(suggestJson.success, true);
      assert.ok(suggestJson.teacher_notes.includes("Bé Chi"));
      assert.ok(suggestJson.homework.length > 0);
    } finally {
      globalThis.fetch = origFetch;
    }
  } finally {
    await ctx.cleanup();
  }
});

// =============================================================================
// A7: Make-up Classes Lifecycle & Hour Wallet Ledger
// =============================================================================
test("A7: Makeups lifecycle (report_absence, duplicate guard, schedule_makeup open-window + capacity + split remainder, complete, reset_pending, delete)", async () => {
  const ctx = await createIsolatedDbContext();
  try {
    const db = ctx.db;
    const owner = await seedAdmin(db, {
      schoolId: "school-default",
      adminId: "adm-a7",
      isOwner: 1,
    });

    // Create a class open Monday 18:00-20:00 with max_students = 2
    const clsRes = await classesPost(
      jsonReq(
        "http://localhost/api/classes",
        "POST",
        {
          name: "Lớp Bù T2",
          max_students: 2,
          schedule_json: [{ day: "Thứ 2", start_time: "18:00", end_time: "20:00" }],
        },
        owner.headers()
      )
    );
    const classId = (await clsRes.json()).id;

    // Put 2 active students in cls at Thứ 2 18:00-19:00 -> 18:00-19:00 is FULL (2/2), while 19:00-20:00 has 0/2!
    for (let i = 1; i <= 2; i++) {
      await studentsPost(
        jsonReq(
          "http://localhost/api/students",
          "POST",
          {
            name: `Regular ${i}`,
            phone: `090700000${i}`,
            level_id: "lvl-school-default-1",
            class_id: classId,
            registered_days: "Thứ 2",
            study_time_detail: "18:00 - 19:00",
            schedule_details_json: JSON.stringify([
              { id: "1", day: "Thứ 2", start_time: "18:00", end_time: "19:00", hours: 1 },
            ]),
          },
          owner.headers()
        )
      );
    }

    // Create target student (90-minute regular session)
    const stRes = await studentsPost(
      jsonReq(
        "http://localhost/api/students",
        "POST",
        {
          name: "Bé Bù",
          phone: "0907999000",
          level_id: "lvl-school-default-1",
          registered_days: "Thứ 4",
          study_time_detail: "18:00 - 19:30",
          schedule_details_json: JSON.stringify([
            { id: "1", day: "Thứ 4", start_time: "18:00", end_time: "19:30", hours: 1.5 },
          ]),
        },
        owner.headers()
      )
    );
    const studentId = (await stRes.json()).student_id;

    // 1. report_absence (2026-12-16 Wednesday 90 mins)
    const repRes = await makeupsPost(
      jsonReq(
        "http://localhost/api/makeups",
        "POST",
        {
          action: "report_absence",
          student_id: studentId,
          absence_date: "2026-12-16",
          absence_start_time: "18:00",
          absence_end_time: "19:30",
          absence_minutes: 90,
          absence_reason: "Đi khám",
        },
        owner.headers()
      )
    );
    assert.equal(repRes.status, 200);
    const repJson = await repRes.json();
    const mkId = repJson.id;
    assert.equal(repJson.wallet.balance_minutes, 90);
    assert.equal(repJson.wallet.available_minutes, 90);

    // Duplicate report_absence on same date -> 400
    const dupRepRes = await makeupsPost(
      jsonReq(
        "http://localhost/api/makeups",
        "POST",
        { action: "report_absence", student_id: studentId, absence_date: "2026-12-16" },
        owner.headers()
      )
    );
    assert.equal(dupRepRes.status, 400);

    // 2. schedule_makeup validations:
    // 2a. Balance check (120m > 90m) -> 400
    const overBalanceRes = await makeupsPost(
      jsonReq(
        "http://localhost/api/makeups",
        "POST",
        {
          action: "schedule_makeup",
          makeup_id: mkId,
          makeup_date: "2026-12-21",
          class_id: classId,
          makeup_start_time: "19:00",
          makeup_end_time: "21:00",
          makeup_minutes: 120,
        },
        owner.headers()
      )
    );
    assert.equal(overBalanceRes.status, 400);

    // 2b. Outside open class window (2026-12-15 Tuesday when class only opens Thứ 2) -> 400
    const offWindowRes = await makeupsPost(
      jsonReq(
        "http://localhost/api/makeups",
        "POST",
        {
          action: "schedule_makeup",
          makeup_id: mkId,
          makeup_date: "2026-12-15",
          class_id: classId,
          makeup_start_time: "18:00",
          makeup_end_time: "19:00",
          makeup_minutes: 60,
        },
        owner.headers()
      )
    );
    assert.equal(offWindowRes.status, 400);

    // 2c. Full slot capacity check (2026-12-21 Monday 18:00-19:00 is 2/2 FULL) -> 400
    const fullCapRes = await makeupsPost(
      jsonReq(
        "http://localhost/api/makeups",
        "POST",
        {
          action: "schedule_makeup",
          makeup_id: mkId,
          makeup_date: "2026-12-21",
          class_id: classId,
          makeup_start_time: "18:00",
          makeup_end_time: "19:00",
          makeup_minutes: 60,
        },
        owner.headers()
      )
    );
    assert.equal(fullCapRes.status, 400);

    // 2d. Valid schedule_makeup 60m at 19:00-20:00 (0/2 occupied!) -> splits 30m remainder into new pending ticket!
    const schedRes = await makeupsPost(
      jsonReq(
        "http://localhost/api/makeups",
        "POST",
        {
          action: "schedule_makeup",
          makeup_id: mkId,
          makeup_date: "2026-12-21",
          class_id: classId,
          makeup_start_time: "19:00",
          makeup_end_time: "20:00",
          makeup_minutes: 60,
          note: "Bù ca 1",
        },
        owner.headers()
      )
    );
    assert.equal(schedRes.status, 200);
    assert.equal((await schedRes.json()).remaining_minutes, 30);

    const listAfterSplit = (
      await (
        await makeupsGet(
          new Request(`http://localhost/api/makeups?student_id=${studentId}`, {
            headers: owner.headers(),
          })
        )
      ).json()
    ).data;
    assert.equal(listAfterSplit.length, 2);
    const remTicket = listAfterSplit.find((m) => m.id !== mkId);
    assert.equal(remTicket.status, "pending");
    assert.equal(remTicket.absence_minutes, 30);

    // 3. reset_pending on mkId -> deletes scheduled makeup lesson and frees 60m back to available_minutes (90m)
    const resetRes = await makeupsPost(
      jsonReq(
        "http://localhost/api/makeups",
        "POST",
        { action: "reset_pending", makeup_id: mkId },
        owner.headers()
      )
    );
    assert.equal(resetRes.status, 200);

    const schedLessonsAfterReset = await db.execute({
      sql: "SELECT COUNT(*) as c FROM lessons WHERE student_id = ? AND kind = 'makeup' AND status = 'scheduled'",
      args: [studentId],
    });
    assert.equal(Number(schedLessonsAfterReset.rows[0].c), 0);

    // Re-schedule mkId for 60m and complete it -> CONSUME -60m in hour_ledger, lesson status = 'attended'
    const reschedRes = await makeupsPost(
      jsonReq(
        "http://localhost/api/makeups",
        "POST",
        {
          action: "schedule_makeup",
          makeup_id: mkId,
          makeup_date: "2026-12-21",
          class_id: classId,
          makeup_start_time: "19:00",
          makeup_end_time: "20:00",
          makeup_minutes: 60,
        },
        owner.headers()
      )
    );
    assert.equal(reschedRes.status, 200);

    const completeRes = await makeupsPost(
      jsonReq(
        "http://localhost/api/makeups",
        "POST",
        { action: "complete", makeup_id: mkId },
        owner.headers()
      )
    );
    assert.equal(completeRes.status, 200);

    // Check history filters out GRANT and reflects +60, +30, -60 = balance 30
    // Also insert a dummy GRANT row to prove action=history excludes type='GRANT'
    await db.execute({
      sql: `INSERT INTO hour_ledger (id, student_id, type, minutes, ref_type, ref_id, note)
            VALUES ('lg-grant-test', ?, 'GRANT', 540, 'payment', 'cyc-test', 'Cấp giờ gói')`,
      args: [studentId],
    });
    const histRes = await makeupsGet(
      new Request(`http://localhost/api/makeups?action=history&student_id=${studentId}`, {
        headers: owner.headers(),
      })
    );
    assert.equal(histRes.status, 200);
    const histJson = await histRes.json();
    assert.equal(histJson.data.balance.balance_minutes, 30);
    assert.ok(histJson.data.history.every((h) => h.type !== "GRANT"));

    // 4. Delete remainder ticket first (sibling still exists -> keeps absent_excused regular lesson),
    // then delete mkId (no siblings left -> cleans up absent_excused regular lesson + hour_ledger -> balance 0!)
    const delRemRes = await makeupsPost(
      jsonReq(
        "http://localhost/api/makeups",
        "POST",
        { action: "delete", makeup_id: remTicket.id },
        owner.headers()
      )
    );
    assert.equal(delRemRes.status, 200);
    const absentStillExists = await db.execute({
      sql: "SELECT COUNT(*) as c FROM lessons WHERE student_id = ? AND date = '2026-12-16' AND status = 'absent_excused'",
      args: [studentId],
    });
    assert.equal(Number(absentStillExists.rows[0].c), 1);

    const delMkRes = await makeupsPost(
      jsonReq(
        "http://localhost/api/makeups",
        "POST",
        { action: "delete", makeup_id: mkId },
        owner.headers()
      )
    );
    assert.equal(delMkRes.status, 200);
    const absentCleaned = await db.execute({
      sql: "SELECT COUNT(*) as c FROM lessons WHERE student_id = ? AND date = '2026-12-16' AND status = 'absent_excused'",
      args: [studentId],
    });
    assert.equal(Number(absentCleaned.rows[0].c), 0);
    const ledgerAfterDel = await db.execute({
      sql: "SELECT COUNT(*) as c FROM hour_ledger WHERE student_id = ? AND type != 'GRANT'",
      args: [studentId],
    });
    assert.equal(Number(ledgerAfterDel.rows[0].c), 0);
  } finally {
    await ctx.cleanup();
  }
});

// =============================================================================
// A9: Settings, Catalogs, Secret Masking, Branch Isolation & FK Cleanup
// =============================================================================
test("A9: Per-school settings isolation (including capacity_mode), secret masking, base_tuition, catalog delete FK cleanup & language pref", async () => {
  const ctx = await createIsolatedDbContext();
  try {
    const db = ctx.db;
    const owner = await seedAdmin(db, {
      schoolId: "school-default",
      adminId: "adm-a9",
      isOwner: 1,
    });
    const branchRes = await adminBranchesPost(
      jsonReq(
        "http://localhost/api/admin/branches",
        "POST",
        { name: "Branch A9", code: "BR-A9" },
        owner.headers()
      )
    );
    const branchId = (await branchRes.json()).branch.id;

    // Non-manager staff in default school (only students.view, NO settings.manage, NO tuition.view)
    const staff = await seedAdmin(db, {
      schoolId: "school-default",
      adminId: "adm-a9-staff",
      isOwner: 0,
      roleId: "role-a9-staff",
      permissions: ["students.view"],
    });

    // 1. Update settings on default school vs branch A9 -> strictly isolated
    const postDef = await settingsPost(
      jsonReq(
        "http://localhost/api/settings",
        "POST",
        {
          school_id: "school-default",
          base_tuition: 1200000,
          capacity_mode: "by_slot",
          sepay_api_key: "DEFAULT-SECRET-KEY",
          zalo_bot_token: "111:DEF-BOT",
          zalo_admin_chat_id: "chat_default_admin",
        },
        owner.headers()
      )
    );
    assert.equal(postDef.status, 200);

    const postBranch = await settingsPost(
      jsonReq(
        "http://localhost/api/settings",
        "POST",
        {
          school_id: branchId,
          base_tuition: 1500000,
          capacity_mode: "by_teacher",
          sepay_api_key: "BRANCH-SECRET-KEY",
          zalo_bot_token: "222:BR-BOT",
          zalo_admin_chat_id: "chat_branch_admin",
        },
        owner.headers({ "x-school-id": branchId })
      )
    );
    assert.equal(postBranch.status, 200);

    assert.equal(await resolveEffectiveBaseTuition("school-default"), 1200000);
    assert.equal(await resolveEffectiveBaseTuition(branchId), 1500000);

    // Verify occupancy capacity_mode is isolated per school!
    const occDef = await (
      await classesOccupancyGet(
        new Request("http://localhost/api/classes/occupancy?date=2026-12-14", {
          headers: owner.headers(),
        })
      )
    ).json();
    const occBr = await (
      await classesOccupancyGet(
        new Request("http://localhost/api/classes/occupancy?date=2026-12-14", {
          headers: owner.headers({ "x-school-id": branchId }),
        })
      )
    ).json();
    assert.equal(occDef.data.capacity_mode, "by_slot");
    assert.equal(occBr.data.capacity_mode, "by_teacher");

    // 2. Non-manager staff GET /api/settings -> secrets & tuition masked
    const maskedGet = await settingsGet(
      new Request("http://localhost/api/settings", { headers: staff.headers() })
    );
    assert.equal(maskedGet.status, 200);
    const maskedJson = await maskedGet.json();
    assert.equal(maskedJson.data.sepay_api_key, "");
    assert.equal(maskedJson.data.zalo_bot_token, "");
    assert.equal(maskedJson.data.zalo_admin_chat_id, "");
    assert.equal(maskedJson.data.base_tuition, 0);

    // Non-manager staff CANNOT update general settings (403)
    const staffBadPost = await settingsPost(
      jsonReq("http://localhost/api/settings", "POST", { base_tuition: 999999 }, staff.headers())
    );
    assert.equal(staffBadPost.status, 403);

    // Non-manager staff CAN update language preference (app_language, month_format -> 200)
    const staffLangPost = await settingsPost(
      jsonReq(
        "http://localhost/api/settings",
        "POST",
        { app_language: "en", month_format: "english" },
        staff.headers()
      )
    );
    assert.equal(staffLangPost.status, 200);
    const afterLangGet = await (
      await settingsGet(new Request("http://localhost/api/settings", { headers: staff.headers() }))
    ).json();
    assert.equal(afterLangGet.data.app_language, "en");
    assert.equal(afterLangGet.data.month_format, "english");

    // 3. Subject CRUD + Delete FK cleanup (students.subject_id & classes.subject_id -> NULL)
    const subCreateRes = await subjectsPost(
      jsonReq(
        "http://localhost/api/subjects",
        "POST",
        { action: "create", name: "Violin", color: "purple" },
        owner.headers()
      )
    );
    assert.equal(subCreateRes.status, 200);
    const subId = (await subCreateRes.json()).subject_id;

    const subGetRes = await subjectsGet(
      new Request("http://localhost/api/subjects", { headers: owner.headers() })
    );
    assert.equal(subGetRes.status, 200);
    assert.ok((await subGetRes.json()).data.some((s) => s.id === subId));

    const clsSubId = (
      await (
        await classesPost(
          jsonReq(
            "http://localhost/api/classes",
            "POST",
            { name: "Violin Class", subject_id: subId },
            owner.headers()
          )
        )
      ).json()
    ).id;
    const stSubId = (
      await (
        await studentsPost(
          jsonReq(
            "http://localhost/api/students",
            "POST",
            {
              name: "Violin Kid",
              phone: "0908111222",
              level_id: "lvl-school-default-1",
              subject_id: subId,
              time_slot_id: "slot-school-default-2",
            },
            owner.headers()
          )
        )
      ).json()
    ).student_id;

    const subDelRes = await subjectsPost(
      jsonReq(
        "http://localhost/api/subjects",
        "POST",
        { action: "delete", id: subId },
        owner.headers()
      )
    );
    assert.equal(subDelRes.status, 200);
    const stAfterSubDel = await db.execute({
      sql: "SELECT subject_id FROM students WHERE id = ?",
      args: [stSubId],
    });
    const clsAfterSubDel = await db.execute({
      sql: "SELECT subject_id FROM classes WHERE id = ?",
      args: [clsSubId],
    });
    assert.equal(stAfterSubDel.rows[0].subject_id, null);
    assert.equal(clsAfterSubDel.rows[0].subject_id, null);

    // 4. Time slot & level delete FK cleanup via POST /api/settings
    const catalogCleanupRes = await settingsPost(
      jsonReq(
        "http://localhost/api/settings",
        "POST",
        {
          time_slots: [
            {
              id: "slot-school-default-1",
              name: "Ca Tối (2-4-6)",
              from_day: "Thứ 2",
              to_day: "Thứ 6",
              start_time: "18:00",
              end_time: "19:30",
              max_students: 10,
              is_active: 1,
            },
          ],
          level_surcharges: [
            { id: "lvl-school-default-2", level_name: "Grade 2", surcharge_amount: 100000 },
          ],
          discount_presets: [{ id: "disc-school-default-1", percentage: 10, label: "10%" }],
        },
        owner.headers()
      )
    );
    assert.equal(catalogCleanupRes.status, 200);
    const stAfterSlotDel = await db.execute({
      sql: "SELECT time_slot_id FROM students WHERE id = ?",
      args: [stSubId],
    });
    assert.equal(stAfterSlotDel.rows[0].time_slot_id, "");

    // GET /api/students still renders fallback level_name "Chưa phân loại" for deleted level_id
    const stListAfterLvlDel = await (
      await studentsGet(new Request("http://localhost/api/students", { headers: owner.headers() }))
    ).json();
    const kid = stListAfterLvlDel.data.students.find((s) => s.id === stSubId);
    assert.equal(kid.level_name, "Chưa phân loại");
  } finally {
    await ctx.cleanup();
  }
});
