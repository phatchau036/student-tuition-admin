/**
 * Unit & Real-SQLite E2E tests for:
 *  1. Multi-Domain SaaS & Organization-wide Isolation (1 domain shared across branches,
 *     cross-center login & stolen token rejection for Admin/Teacher/Parent, Root VPS IP allows all schools,
 *     Caddy On-Demand TLS `?ask=` endpoint)
 *  2. School Public Website CMS, Media Upload/Streaming (magic-byte check + path-traversal defense),
 *     Events/News slug detail, and Trial Leads capture!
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
    !/\.(ts|tsx|js|mjs|cjs|json)$/.test(specifier)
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
const { clearDomainCache } = require("../../src/lib/authHelper.ts");
const {
  isRootPortalHost,
  normalizeDomainHost,
  slugifyVi,
} = require("../../src/lib/domainScope.ts");
const {
  buildBranchDirectionsUrl,
  buildBranchMapEmbedUrl,
  buildDisciplinesTicker,
  buildPostHref,
  buildSiteHref,
  normalizeWebsiteSectionSlug,
  resolveSlideHref,
  stripMarkdownForPreview,
} = require("../../src/lib/websiteDefaults.ts");
const {
  cleanExternalUrl,
  cleanMapEmbedUrl,
  cleanSiteHref,
  cleanSiteUrl,
} = require("../../src/server/services/admin-site-helpers.ts");
const { GET: resolveDomainGet } = require("../../src/app/api/resolve-domain/route.ts");
const { POST: adminAuthPost } = require("../../src/app/api/admin/auth/route.ts");
const { GET: studentsGet } = require("../../src/app/api/students/route.ts");
const { GET: teacherGet, POST: teacherPost } = require("../../src/app/api/teacher/route.ts");
const { POST: parentPost } = require("../../src/app/api/parent/route.ts");
const { GET: sitePublicGet } = require("../../src/app/api/site/public/route.ts");
const { POST: siteLeadsPost } = require("../../src/app/api/site/leads/route.ts");
const { GET: adminSiteGet, POST: adminSitePost } = require("../../src/app/api/admin/site/route.ts");
const { PATCH: adminBranchesPatch } = require("../../src/app/api/admin/branches/route.ts");
const {
  POST: adminSiteUploadPost,
  DELETE: adminSiteUploadDelete,
} = require("../../src/app/api/admin/site/upload/route.ts");
const {
  GET: siteMediaGet,
} = require("../../src/app/api/site/media/[schoolId]/[filename]/route.ts");

// Minimal valid 1x1 PNG binary
const TINY_PNG = Buffer.from(
  "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000000020001e221bc330000000049454e44ae426082",
  "hex"
);

async function createIsolatedDbContext() {
  const prevUrl = process.env.ADMIN_DB_URL;
  const prevUploads = process.env.UPLOADS_DIR;
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "sta-saas-site-test-"));
  const dbFile = path.join(tmpDir, "test.db");
  const uploadsDir = path.join(tmpDir, "uploads");
  process.env.ADMIN_DB_URL = `file:${dbFile}`;
  process.env.UPLOADS_DIR = uploadsDir;
  clearDomainCache();
  await resetDbForTesting();
  await initDb();
  const ctx = {
    db: getDb(),
    uploadsDir,
    async cleanup() {
      ctx.db = null;
      clearDomainCache();
      await resetDbForTesting();
      if (prevUrl === undefined) delete process.env.ADMIN_DB_URL;
      else process.env.ADMIN_DB_URL = prevUrl;
      if (prevUploads === undefined) delete process.env.UPLOADS_DIR;
      else process.env.UPLOADS_DIR = prevUploads;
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

test("domainScope normalizes hosts, recognizes VPS IP & ROOT_DOMAINS, and slugifies Vietnamese", () => {
  assert.equal(normalizeDomainHost("https://WWW.TrungTamA.vn:443/admin"), "trungtama.vn");
  assert.equal(normalizeDomainHost("103.252.93.54:3000"), "103.252.93.54");
  assert.equal(isRootPortalHost("103.252.93.54"), true);
  assert.equal(isRootPortalHost("localhost:3000"), true);
  assert.equal(isRootPortalHost("trungtama.vn"), false);
  assert.equal(
    isRootPortalHost("www.app.saas-goc.vn", { ROOT_DOMAINS: "app.saas-goc.vn, saas-goc.vn" }),
    true
  );
  assert.equal(
    isRootPortalHost("hongan.saas-goc.vn", { ROOT_DOMAINS: "app.saas-goc.vn, saas-goc.vn" }),
    false
  );
  assert.equal(
    slugifyVi("Đêm Nhạc Biểu Diễn Tổng Kết Hè 2026!"),
    "dem-nhac-bieu-dien-tong-ket-he-2026"
  );
});

test("Real-SQLite E2E: Multi-Domain Org Isolation (1 domain for multi-branch center, VPS IP allows all, Caddy ask)", async () => {
  const ctx = await createIsolatedDbContext();
  try {
    const { db } = ctx;

    // Seed Center A (2 branches sharing 1 custom domain trungtama.vn) & Center B (trungtamb.vn)
    await db.execute({
      sql: `INSERT INTO schools (id, name, code, address, phone, domain, subdomain, parent_school_id, website_enabled)
            VALUES ('sch-a1', 'Trung Tâm A - CN1', 'TTA1', '123 Lê Lợi', '0901000111', 'trungtama.vn', 'trungtama', NULL, 1),
                   ('sch-a2', 'Trung Tâm A - CN2', 'TTA2', '456 Nguyễn Trãi', '0901000222', '', '', 'sch-a1', 0),
                   ('sch-b1', 'Trung Tâm B', 'TTB1', '789 Hai Bà Trưng', '0902000111', 'trungtamb.vn', 'trungtamb', NULL, 0)`,
      args: [],
    });

    await db.execute({
      sql: `INSERT INTO level_surcharges (id, school_id, level_name, surcharge_amount, sort_order)
            VALUES ('lvl-a1', 'sch-a1', 'Grade 1', 0, 1),
                   ('lvl-a2', 'sch-a2', 'Grade 1', 0, 1),
                   ('lvl-b1', 'sch-b1', 'Grade 1', 0, 1)`,
      args: [],
    });

    await db.execute({
      sql: `INSERT INTO school_admins (id, school_id, username, password, full_name, is_owner, is_active)
            VALUES ('adm-a1', 'sch-a1', 'admin_a1', 'PassA123!', 'Chủ A1', 1, 1),
                   ('adm-a2', 'sch-a2', 'admin_a2', 'PassA234!', 'QL A2', 1, 1),
                   ('adm-b1', 'sch-b1', 'admin_b1', 'PassB123!', 'Chủ B1', 1, 1)`,
      args: [],
    });

    await db.execute({
      sql: `INSERT INTO teachers (id, school_id, name, phone, password, specialty, is_active)
            VALUES ('tc-a1', 'sch-a1', 'Cô Lan A1', '0911111111', '123456', 'Piano', 1),
                   ('tc-a2', 'sch-a2', 'Thầy Hùng A2', '0912222222', '123456', 'Guitar', 1),
                   ('tc-b1', 'sch-b1', 'Cô Mai B1', '0913333333', '123456', 'Organ', 1)`,
      args: [],
    });

    await db.execute({
      sql: `INSERT INTO students (id, school_id, student_code, name, phone, level_id, time_slot_id, status)
            VALUES ('stu-a1', 'sch-a1', 'HS01', 'Bé An A1', '0981111111', 'lvl-a1', '', 'studying'),
                   ('stu-a2', 'sch-a2', 'HS02', 'Bé Bình A2', '0982222222', 'lvl-a2', '', 'studying'),
                   ('stu-b1', 'sch-b1', 'HS01', 'Bé Chi B1', '0983333333', 'lvl-b1', '', 'studying')`,
      args: [],
    });

    // 1) Caddy On-Demand TLS `?ask=` endpoint
    const askA = await resolveDomainGet(
      new Request("http://localhost/api/resolve-domain?ask=www.trungtama.vn")
    );
    assert.equal(askA.status, 200);
    const askRoot = await resolveDomainGet(
      new Request("http://localhost/api/resolve-domain?ask=103.252.93.54")
    );
    assert.equal(askRoot.status, 200);
    const askUnknown = await resolveDomainGet(
      new Request("http://localhost/api/resolve-domain?ask=attacker-unknown.com")
    );
    assert.equal(askUnknown.status, 404);

    // 2) Admin login on Center A domain (www.trungtama.vn):
    //    - Admin A1 & Admin A2 (chi nhánh cùng tổ chức) -> 200 PASS
    //    - Admin B1 (trung tâm khác) -> 403 BLOCKED
    const loginA1 = await adminAuthPost(
      new Request("http://www.trungtama.vn/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json", host: "www.trungtama.vn" },
        body: JSON.stringify({ username: "admin_a1", password: "PassA123!" }),
      })
    );
    assert.equal(loginA1.status, 200);
    const tokenA1 = (await loginA1.json()).token;

    const loginA2 = await adminAuthPost(
      new Request("http://trungtama.vn/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json", host: "trungtama.vn" },
        body: JSON.stringify({ username: "admin_a2", password: "PassA234!" }),
      })
    );
    assert.equal(loginA2.status, 200);
    const tokenA2 = (await loginA2.json()).token;

    const loginBOnA = await adminAuthPost(
      new Request("http://trungtama.vn/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json", host: "trungtama.vn" },
        body: JSON.stringify({ username: "admin_b1", password: "PassB123!" }),
      })
    );
    assert.equal(loginBOnA.status, 403);

    // 3) Admin B1 logs in on VPS IP (Root Host) -> 200 PASS!
    const loginBOnVps = await adminAuthPost(
      new Request("http://103.252.93.54/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json", host: "103.252.93.54" },
        body: JSON.stringify({ username: "admin_b1", password: "PassB123!" }),
      })
    );
    assert.equal(loginBOnVps.status, 200);
    const tokenB1 = (await loginBOnVps.json()).token;

    // 4) Request-level domain isolation: using Admin B1's valid token on Host trungtama.vn -> 401 REJECTED!
    const stolenAdminReq = await studentsGet(
      new Request("http://trungtama.vn/api/students?month=2026-12", {
        headers: { Authorization: `Bearer ${tokenB1}`, host: "trungtama.vn" },
      })
    );
    assert.equal(stolenAdminReq.status, 401);

    // Meanwhile Admin A2's token works cleanly on Host trungtama.vn!
    const validBranchAdminReq = await studentsGet(
      new Request("http://trungtama.vn/api/students?month=2026-12", {
        headers: { Authorization: `Bearer ${tokenA2}`, host: "trungtama.vn" },
      })
    );
    assert.equal(validBranchAdminReq.status, 200);

    // 5) Teacher login across branches on 1 domain:
    //    - Teacher A2 logs in on trungtama.vn -> 200 PASS
    //    - Teacher B1 tries to log in on trungtama.vn -> 404 BLOCKED
    //    - Teacher B1 logs in on VPS IP 103.252.93.54 -> 200 PASS, but token rejected on trungtama.vn -> 401
    const tcA2Login = await teacherPost(
      new Request("http://trungtama.vn/api/teacher", {
        method: "POST",
        headers: { "Content-Type": "application/json", host: "trungtama.vn" },
        body: JSON.stringify({ action: "login_by_phone", phone: "0912222222", password: "123456" }),
      })
    );
    assert.equal(tcA2Login.status, 200);

    const tcBOnA = await teacherPost(
      new Request("http://trungtama.vn/api/teacher", {
        method: "POST",
        headers: { "Content-Type": "application/json", host: "trungtama.vn" },
        body: JSON.stringify({ action: "login_by_phone", phone: "0913333333", password: "123456" }),
      })
    );
    assert.equal(tcBOnA.status, 404);

    const tcBOnVps = await teacherPost(
      new Request("http://103.252.93.54/api/teacher", {
        method: "POST",
        headers: { "Content-Type": "application/json", host: "103.252.93.54" },
        body: JSON.stringify({ action: "login_by_phone", phone: "0913333333", password: "123456" }),
      })
    );
    assert.equal(tcBOnVps.status, 200);
    const tcBToken = (await tcBOnVps.json()).token;

    const stolenTeacherReq = await teacherGet(
      new Request("http://trungtama.vn/api/teacher?teacher_id=me", {
        headers: { Authorization: `Bearer ${tcBToken}`, host: "trungtama.vn" },
      })
    );
    assert.equal(stolenTeacherReq.status, 401);

    // 6) Parent login across branches on 1 domain:
    //    - Parent A2 logs in on trungtama.vn -> 200 PASS
    //    - Parent B1 tries to log in on trungtama.vn -> 404 BLOCKED
    //    - Parent B1 logs in on VPS IP 103.252.93.54 -> 200 PASS
    const parentA2Login = await parentPost(
      new Request("http://trungtama.vn/api/parent", {
        method: "POST",
        headers: { "Content-Type": "application/json", host: "trungtama.vn" },
        body: JSON.stringify({ action: "login", phone: "0982222222" }),
      })
    );
    assert.equal(parentA2Login.status, 200);

    const parentBOnA = await parentPost(
      new Request("http://trungtama.vn/api/parent", {
        method: "POST",
        headers: { "Content-Type": "application/json", host: "trungtama.vn" },
        body: JSON.stringify({ action: "login", phone: "0983333333" }),
      })
    );
    assert.equal(parentBOnA.status, 404);

    const parentBOnVps = await parentPost(
      new Request("http://103.252.93.54/api/parent", {
        method: "POST",
        headers: { "Content-Type": "application/json", host: "103.252.93.54" },
        body: JSON.stringify({ action: "login", phone: "0983333333" }),
      })
    );
    assert.equal(parentBOnVps.status, 200);

    // =========================================================================
    // 7) School Website CMS + Local VPS Media Upload + Public API + Leads E2E
    // =========================================================================
    const headersA2 = {
      Authorization: `Bearer ${tokenA2}`,
      "Content-Type": "application/json",
      host: "103.252.93.54",
    };
    const headersB1 = {
      Authorization: `Bearer ${tokenB1}`,
      "Content-Type": "application/json",
      host: "103.252.93.54",
    };

    // Upload valid PNG image as Admin A2 (stored under root school sch-a1!)
    const formGood = new FormData();
    formGood.append("file", new File([TINY_PNG], "banner.png", { type: "image/png" }));
    const uploadRes = await adminSiteUploadPost(
      new Request("http://103.252.93.54/api/admin/site/upload", {
        method: "POST",
        headers: { Authorization: `Bearer ${tokenA2}`, host: "103.252.93.54" },
        body: formGood,
      })
    );
    assert.equal(uploadRes.status, 200);
    const uploadJson = await uploadRes.json();
    assert.ok(uploadJson.data.url.startsWith("/api/site/media/sch-a1/"));

    // Reject fake non-image file
    const formFake = new FormData();
    formFake.append(
      "file",
      new File(["<script>alert(1)</script>"], "evil.png", { type: "image/png" })
    );
    const badUploadRes = await adminSiteUploadPost(
      new Request("http://103.252.93.54/api/admin/site/upload", {
        method: "POST",
        headers: { Authorization: `Bearer ${tokenA2}`, host: "103.252.93.54" },
        body: formFake,
      })
    );
    assert.equal(badUploadRes.status, 400);

    // Stream uploaded image & verify path traversal is blocked
    const [, , , , mediaSchool, mediaFile] = uploadJson.data.url.split("/");
    const mediaRes = await siteMediaGet(new Request(`http://103.252.93.54${uploadJson.data.url}`), {
      params: Promise.resolve({ schoolId: mediaSchool, filename: mediaFile }),
    });
    assert.equal(mediaRes.status, 200);
    assert.equal(mediaRes.headers.get("content-type"), "image/png");

    const traversalRes = await siteMediaGet(
      new Request("http://103.252.93.54/api/site/media/x/y"),
      {
        params: Promise.resolve({ schoolId: "..", filename: "admin.db" }),
      }
    );
    assert.equal(traversalRes.status, 404);

    // Cross-tenant media delete must be forbidden (403)
    const crossDelRes = await adminSiteUploadDelete(
      new Request(
        `http://103.252.93.54/api/admin/site/upload?url=${encodeURIComponent(uploadJson.data.url)}`,
        { method: "DELETE", headers: { Authorization: `Bearer ${tokenB1}`, host: "103.252.93.54" } }
      )
    );
    assert.equal(crossDelRes.status, 403);

    // Admin A2 saves shared org website profile, program, teacher public showcase, and event post
    const saveProf = await adminSitePost(
      new Request("http://103.252.93.54/api/admin/site", {
        method: "POST",
        headers: headersA2,
        body: JSON.stringify({
          action: "save_profile",
          website_enabled: true,
          tagline: "Học viện Âm nhạc Chuẩn Quốc Tế",
          hero_title: "Trung Tâm Âm Nhạc A",
          hero_subtitle: "Lộ trình bài bản cho mọi lứa tuổi",
          hero_image_url: uploadJson.data.url,
          theme_color: "emerald",
          about_content: "Thành lập từ 2016 với 2 cơ sở hiện đại.",
          stats: [{ value: "10+", label: "Năm kinh nghiệm" }],
        }),
      })
    );
    assert.equal(saveProf.status, 200);

    const saveProg = await adminSitePost(
      new Request("http://103.252.93.54/api/admin/site", {
        method: "POST",
        headers: headersA2,
        body: JSON.stringify({
          action: "save_program",
          title: "Piano Cổ Điển & Đệm Hát",
          target_audience: "Từ 5 tuổi",
          duration_text: "2 buổi/tuần",
          tuition_text: "1.000.000đ/tháng",
          highlights: ["Sĩ số nhỏ", "Học 1 kèm 1 thực hành"],
        }),
      })
    );
    assert.equal(saveProg.status, 200);

    // Publish teachers from BOTH branches A1 and A2
    for (const tid of ["tc-a1", "tc-a2"]) {
      const tRes = await adminSitePost(
        new Request("http://103.252.93.54/api/admin/site", {
          method: "POST",
          headers: headersA2,
          body: JSON.stringify({
            action: "save_teacher_public",
            teacher_id: tid,
            public_title: "Giảng viên chuyên môn",
            public_bio: "Kinh nghiệm 7 năm giảng dạy.",
            show_on_website: true,
          }),
        })
      );
      assert.equal(tRes.status, 200);
    }

    // Cannot edit Center B's teacher (403)
    const crossTeacherEdit = await adminSitePost(
      new Request("http://103.252.93.54/api/admin/site", {
        method: "POST",
        headers: headersA2,
        body: JSON.stringify({
          action: "save_teacher_public",
          teacher_id: "tc-b1",
          show_on_website: true,
        }),
      })
    );
    assert.equal(crossTeacherEdit.status, 403);

    // Publish event post
    const savePost = await adminSitePost(
      new Request("http://103.252.93.54/api/admin/site", {
        method: "POST",
        headers: headersA2,
        body: JSON.stringify({
          action: "save_post",
          title: "Đêm Nhạc Giáng Sinh 2026",
          category: "recital",
          event_date: "2026-12-24",
          event_location: "Hội trường Cơ sở 1",
          content: "Kính mời quý phụ huynh tham dự đêm nhạc biểu diễn cuối năm.",
          is_pinned: true,
          is_published: true,
        }),
      })
    );
    assert.equal(savePost.status, 200);
    const postSlug = (await savePost.json()).slug;
    assert.equal(postSlug, "dem-nhac-giang-sinh-2026");

    // Public API on custom domain trungtama.vn returns full shared website (2 branches, 2 teachers, 1 program, 1 post)
    const pubRes = await sitePublicGet(
      new Request("http://trungtama.vn/api/site/public", { headers: { host: "trungtama.vn" } })
    );
    assert.equal(pubRes.status, 200);
    const pubJson = await pubRes.json();
    assert.equal(pubJson.matched, true);
    assert.equal(pubJson.website_enabled, true);
    assert.equal(pubJson.data.branches.length, 2);
    assert.equal(pubJson.data.programs.length, 1);
    assert.equal(pubJson.data.teachers.length, 2);
    assert.equal(pubJson.data.posts.length, 1);
    assert.equal(pubJson.data.profile.theme_color, "emerald");

    // Public post detail API
    const postDetailRes = await sitePublicGet(
      new Request(`http://trungtama.vn/api/site/public?post_slug=${postSlug}`, {
        headers: { host: "trungtama.vn" },
      })
    );
    assert.equal(postDetailRes.status, 200);
    const postDetailJson = await postDetailRes.json();
    assert.equal(postDetailJson.data.post.title, "Đêm Nhạc Giáng Sinh 2026");

    // Submit trial lead on trungtama.vn choosing branch sch-a2
    const leadRes = await siteLeadsPost(
      new Request("http://trungtama.vn/api/site/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json", host: "trungtama.vn" },
        body: JSON.stringify({
          parent_name: "Chị Thu Hà",
          student_name: "Bé Bảo Ngọc",
          phone: "0909888777",
          branch_school_id: "sch-a2",
          program_interest: "Piano Cổ Điển & Đệm Hát",
          note: "Muốn học thử tối Thứ 4",
        }),
      })
    );
    assert.equal(leadRes.status, 200);

    // Admin A1 (root) sees the lead; Admin B1 sees ZERO leads
    const adminSiteA1 = await (
      await adminSiteGet(
        new Request("http://103.252.93.54/api/admin/site", {
          headers: { Authorization: `Bearer ${tokenA1}`, host: "103.252.93.54" },
        })
      )
    ).json();
    assert.equal(adminSiteA1.data.leads.length, 1);
    assert.equal(adminSiteA1.data.leads[0].parent_name, "Chị Thu Hà");
    assert.equal(adminSiteA1.data.leads[0].branch_school_id, "sch-a2");

    const adminSiteB1 = await (
      await adminSiteGet(new Request("http://103.252.93.54/api/admin/site", { headers: headersB1 }))
    ).json();
    assert.equal(adminSiteB1.data.leads.length, 0);

    // =========================================================================
    // 8) Commercial Editorial Partial-Save Preservation & 1-Click Template Seeder
    // =========================================================================
    // Seed a real subject for Center B so seed_commercial_template converts it into starter programs
    await db.execute({
      sql: `INSERT INTO subjects (id, name, school_id) VALUES ('sub-b-piano', 'Piano Thiếu Nhi', 'sch-b1'), ('sub-b-violin', 'Violin Cổ Điển', 'sch-b1')`,
      args: [],
    });

    // Save editorial fields (Mission/Vision/Core Values/FAQs) on Center A
    const saveEditorialA = await adminSitePost(
      new Request("http://103.252.93.54/api/admin/site", {
        method: "POST",
        headers: headersA2,
        body: JSON.stringify({
          action: "save_profile",
          mission_text: "Sứ mệnh riêng của Trung Tâm A",
          vision_text: "Tầm nhìn riêng của Trung Tâm A",
          core_values: [{ title: "TẬN TÂM", description: "Luôn đồng hành", color: "crimson" }],
          faqs: [{ question: "Có học thử không?", answer: "Miễn phí 1 buổi." }],
        }),
      })
    );
    assert.equal(saveEditorialA.status, 200);

    // Next save ONLY theme/announcement from Profile tab -> MUST preserve mission_text, core_values, faqs!
    const saveThemeOnlyA = await adminSitePost(
      new Request("http://103.252.93.54/api/admin/site", {
        method: "POST",
        headers: headersA2,
        body: JSON.stringify({
          action: "save_profile",
          website_enabled: true,
          announcement_text: "Chào mừng học kỳ mới!",
          promo_banner_text: "Ưu đãi 20% tháng khai giảng!",
        }),
      })
    );
    assert.equal(saveThemeOnlyA.status, 200);

    const pubAfterPartial = await (
      await sitePublicGet(
        new Request("http://trungtama.vn/api/site/public", { headers: { host: "trungtama.vn" } })
      )
    ).json();
    assert.equal(pubAfterPartial.data.profile.announcement_text, "Chào mừng học kỳ mới!");
    assert.equal(pubAfterPartial.data.profile.promo_banner_text, "Ưu đãi 20% tháng khai giảng!");
    assert.equal(pubAfterPartial.data.profile.mission_text, "Sứ mệnh riêng của Trung Tâm A");
    assert.equal(pubAfterPartial.data.profile.core_values.length, 1);
    assert.equal(pubAfterPartial.data.profile.core_values[0].title, "TẬN TÂM");
    assert.equal(pubAfterPartial.data.profile.faqs.length, 1);

    // 1-Click seed_commercial_template for Center B (auto-creates programs from subjects & starter posts)
    const seedBRes = await adminSitePost(
      new Request("http://103.252.93.54/api/admin/site", {
        method: "POST",
        headers: headersB1,
        body: JSON.stringify({ action: "seed_commercial_template" }),
      })
    );
    assert.equal(seedBRes.status, 200);
    const seedBJson = await seedBRes.json();
    assert.equal(seedBJson.data.programsCreated, 2);
    assert.equal(seedBJson.data.postsCreated, 2);

    // Re-running seed_commercial_template must be idempotent (0 duplicates created)
    const seedB2Json = await (
      await adminSitePost(
        new Request("http://103.252.93.54/api/admin/site", {
          method: "POST",
          headers: headersB1,
          body: JSON.stringify({ action: "seed_commercial_template" }),
        })
      )
    ).json();
    assert.equal(seedB2Json.data.programsCreated, 0);
    assert.equal(seedB2Json.data.postsCreated, 0);

    // Public API for Center B: website_enabled = 0 -> public data is hidden unless preview=1!
    const pubBHidden = await (
      await sitePublicGet(
        new Request("http://trungtamb.vn/api/site/public", { headers: { host: "trungtamb.vn" } })
      )
    ).json();
    assert.equal(pubBHidden.website_enabled, false);
    assert.equal(pubBHidden.data, null);

    // Lead submission to Center B (website_enabled = 0) must be rejected (403)
    const leadBBlocked = await siteLeadsPost(
      new Request("http://trungtamb.vn/api/site/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json", host: "trungtamb.vn" },
        body: JSON.stringify({
          parent_name: "Phụ huynh thử",
          phone: "0909111222",
        }),
      })
    );
    assert.equal(leadBBlocked.status, 403);

    // Enable Center B website, verify public API returns real subjects & seeded programs/posts
    await adminSitePost(
      new Request("http://103.252.93.54/api/admin/site", {
        method: "POST",
        headers: headersB1,
        body: JSON.stringify({ action: "save_profile", website_enabled: true }),
      })
    );
    const pubBJson = await (
      await sitePublicGet(
        new Request("http://trungtamb.vn/api/site/public", { headers: { host: "trungtamb.vn" } })
      )
    ).json();
    assert.equal(pubBJson.website_enabled, true);
    assert.ok(pubBJson.data.subjects.includes("Piano Thiếu Nhi"));
    assert.equal(pubBJson.data.programs.length, 2);
    assert.equal(pubBJson.data.posts.length, 2);

    // Malformed URI encoding in slug must NOT throw 500
    const badSlugRes = await sitePublicGet(
      new Request("http://103.252.93.54/api/site/public?slug=%E0%A4%A", {
        headers: { host: "103.252.93.54" },
      })
    );
    assert.equal(badSlugRes.status, 200);
    assert.equal((await badSlugRes.json()).matched, false);

    // Clearing FAQs explicitly (`[]`) persists empty instead of resurrecting defaults,
    // and turning OFF website_enabled disables ALL branches in the org!
    await db.execute({
      sql: "UPDATE schools SET website_enabled = 1 WHERE id = 'sch-a2'",
      args: [],
    });
    await adminSitePost(
      new Request("http://103.252.93.54/api/admin/site", {
        method: "POST",
        headers: headersA2,
        body: JSON.stringify({ action: "save_profile", website_enabled: false, faqs: [] }),
      })
    );
    const pubAAfterOff = await (
      await sitePublicGet(
        new Request("http://trungtama.vn/api/site/public?preview=1", {
          headers: { host: "trungtama.vn" },
        })
      )
    ).json();
    assert.equal(pubAAfterOff.website_enabled, false);
    assert.equal(pubAAfterOff.data.profile.faqs.length, 0);
  } finally {
    await ctx.cleanup();
  }
});

test("websiteDefaults & URL sanitizers: chuẩn hóa URL đa trang, chặn open-redirect //evil.com và iframe spoof", () => {
  assert.equal(normalizeWebsiteSectionSlug("ve-chung-toi"), "about");
  assert.equal(normalizeWebsiteSectionSlug("bo-mon-dao-tao"), "programs");
  assert.equal(normalizeWebsiteSectionSlug("doi-ngu-giao-vien"), "teachers");
  assert.equal(normalizeWebsiteSectionSlug("tin-tuc"), "news");
  assert.equal(normalizeWebsiteSectionSlug("lien-he"), "contact");
  assert.equal(normalizeWebsiteSectionSlug("unknown-page"), null);

  assert.equal(
    buildSiteHref("about", { isSlugRoute: false, siteSlug: "tt-ha", isPreview: false }),
    "/ve-chung-toi"
  );
  assert.equal(
    buildSiteHref(
      "contact",
      { isSlugRoute: true, siteSlug: "tt-ha", isPreview: true },
      "dang-ky-hoc-thu",
      { program: "Piano" }
    ),
    "/truong/tt-ha/lien-he?preview=1&program=Piano#dang-ky-hoc-thu"
  );
  assert.equal(
    resolveSlideHref(
      "/chuong-trinh",
      { isSlugRoute: true, siteSlug: "tt-ha", isPreview: true },
      true
    ).href,
    "/truong/tt-ha/chuong-trinh?preview=1"
  );
  assert.equal(
    resolveSlideHref(
      "#dang-ky-hoc-thu",
      { isSlugRoute: false, siteSlug: "tt-ha", isPreview: false },
      false
    ).href,
    "/lien-he"
  );
  assert.equal(
    buildPostHref("dem-nhac-2026", { isSlugRoute: true, siteSlug: "tt-ha", isPreview: true }),
    "/tin-tuc/dem-nhac-2026?school=tt-ha&preview=1"
  );
  assert.equal(
    buildPostHref("dem-nhac-2026", { isSlugRoute: false, siteSlug: "tt-ha", isPreview: false }),
    "/tin-tuc/dem-nhac-2026"
  );
  assert.ok(
    buildDisciplinesTicker("", [], ["Piano", "Violin"]).includes("PIANO") &&
      buildDisciplinesTicker("", [], ["Piano", "Violin"]).includes("VIOLIN")
  );

  // Security sanitizer checks
  assert.equal(cleanSiteUrl("//evil.com/x.png"), "");
  assert.equal(cleanSiteUrl("/\\evil.com/x.png"), "");
  assert.equal(cleanSiteUrl("/admin"), "");
  assert.equal(
    cleanSiteUrl("/api/site/media/sch-a1/img-1.webp"),
    "/api/site/media/sch-a1/img-1.webp"
  );
  assert.equal(cleanExternalUrl("/admin"), "");
  assert.equal(cleanExternalUrl("javascript:alert(1)"), "");
  assert.equal(cleanExternalUrl("https://zalo.me/123456"), "https://zalo.me/123456");
  assert.equal(cleanSiteHref("#dang-ky-hoc-thu"), "#dang-ky-hoc-thu");
  assert.equal(cleanSiteHref("/chuong-trinh"), "/chuong-trinh");
  assert.equal(cleanSiteHref("//evil.com"), "");
  assert.equal(cleanMapEmbedUrl("https://maps.google.com.evil.com/phish"), "");
  assert.equal(cleanMapEmbedUrl("https://maps.google.com@evil.com/phish"), "");
  assert.equal(
    cleanMapEmbedUrl('<iframe src="https://www.google.com/maps/embed?pb=!1m18"></iframe>'),
    "https://www.google.com/maps/embed?pb=!1m18"
  );
});

test("Real-SQLite E2E: PATCH /api/admin/branches edits name/code/address/phone with strict org isolation & validation", async () => {
  const ctx = await createIsolatedDbContext();
  try {
    const { db } = ctx;
    await db.execute({
      sql: `INSERT INTO schools (id, name, code, address, phone, parent_school_id)
            VALUES ('org-a1', 'Hồng Ân', 'TT-HA', '', '0939488539', NULL),
                   ('org-a2', 'Hồng Ân Bến Tre', 'CN-02', '251 Nguyễn Văn Tư', '0939488539', 'org-a1'),
                   ('org-b1', 'Trung Tâm Khác', 'TT-KH', '99 Trần Phú', '0901222333', NULL)`,
      args: [],
    });
    await db.execute({
      sql: `INSERT INTO admin_roles (id, school_id, name, description, permissions_json)
            VALUES ('role-view', 'org-a1', 'Chỉ xem', '', '["students.view"]')`,
      args: [],
    });
    await db.execute({
      sql: `INSERT INTO school_admins (id, school_id, username, password, full_name, is_owner, is_active, role_id)
            VALUES ('adm-owner-a', 'org-a1', 'owner_a', 'OwnerPass1!', 'Chủ A', 1, 1, NULL),
                   ('adm-staff-a', 'org-a1', 'staff_a', 'StaffPass1!', 'NV A', 0, 1, 'role-view')`,
      args: [],
    });

    const loginRes = async (username, password) => {
      const r = await adminAuthPost(
        new Request("http://localhost/api/admin/auth", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username, password }),
        })
      );
      const j = await r.json();
      assert.equal(r.status, 200);
      return j.token;
    };

    const ownerToken = await loginRes("owner_a", "OwnerPass1!");
    const staffToken = await loginRes("staff_a", "StaffPass1!");

    const patchBranch = (token, payload) =>
      adminBranchesPatch(
        new Request("http://localhost/api/admin/branches", {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        })
      );

    // 1) Staff without settings.manage -> 403
    const deniedStaff = await patchBranch(staffToken, {
      id: "org-a1",
      name: "Hack Name",
      code: "TT-HA",
    });
    assert.equal(deniedStaff.status, 403);

    // 2) Cross-org isolation: owner of Org A cannot edit Org B branch -> 403
    const deniedCrossOrg = await patchBranch(ownerToken, {
      id: "org-b1",
      name: "Hacked B",
      code: "TT-KH",
    });
    assert.equal(deniedCrossOrg.status, 403);

    // 3) Duplicate code -> 400
    const dupCode = await patchBranch(ownerToken, {
      id: "org-a1",
      name: "Hồng Ân Trụ Sở",
      code: "CN-02",
    });
    assert.equal(dupCode.status, 400);

    // 4) Duplicate name within org -> 400
    const dupName = await patchBranch(ownerToken, {
      id: "org-a1",
      name: "Hồng Ân Bến Tre",
      code: "TT-HA",
    });
    assert.equal(dupName.status, 400);

    // 5) Valid root branch rename + address + phone update -> 200
    const okRoot = await patchBranch(ownerToken, {
      id: "org-a1",
      name: "Hồng Ân Music - CS1",
      code: "TT-HA1",
      address: "100 Lê Lợi, Q.1, TP.HCM",
      phone: "0939488539",
    });
    assert.equal(okRoot.status, 200);
    const okRootJson = await okRoot.json();
    assert.equal(okRootJson.branch.name, "Hồng Ân Music - CS1");
    assert.equal(okRootJson.branch.code, "TT-HA1");
    assert.equal(okRootJson.branch.address, "100 Lê Lợi, Q.1, TP.HCM");

    // 6) Valid child branch edit -> 200 and persisted in DB
    const okChild = await patchBranch(ownerToken, {
      id: "org-a2",
      name: "Hồng Ân Bến Tre - CS2",
      code: "CN-BT2",
      address: "251 Nguyễn Văn Tư, P. Bến Tre, Vĩnh Long",
      phone: "0939488540",
    });
    assert.equal(okChild.status, 200);
    const row = (
      await db.execute({
        sql: "SELECT name, code, address, phone FROM schools WHERE id = 'org-a2'",
        args: [],
      })
    ).rows[0];
    assert.equal(String(row.name), "Hồng Ân Bến Tre - CS2");
    assert.equal(String(row.code), "CN-BT2");
    assert.equal(String(row.address), "251 Nguyễn Văn Tư, P. Bến Tre, Vĩnh Long");
    assert.equal(String(row.phone), "0939488540");

    // 7) Invalid phone / blank name / malicious Google Maps URL -> 400
    assert.equal(
      (await patchBranch(ownerToken, { id: "org-a1", name: "  ", code: "TT-HA1" })).status,
      400
    );
    assert.equal(
      (
        await patchBranch(ownerToken, {
          id: "org-a1",
          name: "Hồng Ân",
          code: "TT-HA1",
          phone: "<script>alert(1)</script>",
        })
      ).status,
      400
    );
    assert.equal(
      (
        await patchBranch(ownerToken, {
          id: "org-a2",
          name: "Hồng Ân Bến Tre - CS2",
          code: "CN-BT2",
          address: "251 Nguyễn Văn Tư, P. Bến Tre, Vĩnh Long",
          phone: "0939488540",
          map_embed_url: "https://maps.google.com.evil.com/phish",
        })
      ).status,
      400
    );

    // 8) Valid Google Maps iframe snippet saved & returned via /api/site/public
    const withMap = await patchBranch(ownerToken, {
      id: "org-a2",
      name: "Hồng Ân Bến Tre - CS2",
      code: "CN-BT2",
      address: "251 Nguyễn Văn Tư, P. Bến Tre, Vĩnh Long",
      phone: "0939488540",
      map_embed_url: '<iframe src="https://www.google.com/maps/embed?pb=!1m18"></iframe>',
    });
    assert.equal(withMap.status, 200);
    const withMapJson = await withMap.json();
    assert.equal(withMapJson.branch.map_embed_url, "https://www.google.com/maps/embed?pb=!1m18");

    // Omitting map_embed_url preserves stored value
    const omitMap = await patchBranch(ownerToken, {
      id: "org-a2",
      name: "Hồng Ân Bến Tre - CS2",
      code: "CN-BT2",
      address: "251 Nguyễn Văn Tư, P. Bến Tre, Vĩnh Long",
      phone: "0939488540",
    });
    assert.equal(omitMap.status, 200);
    assert.equal(
      (await omitMap.json()).branch.map_embed_url,
      "https://www.google.com/maps/embed?pb=!1m18"
    );

    // Public API exposes branches[].map_embed_url
    const pubRes = await sitePublicGet(
      new Request("http://localhost/api/site/public?school_id=org-a1&preview=1")
    );
    const pubJson = await pubRes.json();
    assert.equal(pubRes.status, 200);
    const pubCs2 = pubJson.data.branches.find((b) => b.id === "org-a2");
    assert.equal(pubCs2.map_embed_url, "https://www.google.com/maps/embed?pb=!1m18");

    // Empty string clears map_embed_url
    const clearMap = await patchBranch(ownerToken, {
      id: "org-a2",
      name: "Hồng Ân Bến Tre - CS2",
      code: "CN-BT2",
      address: "251 Nguyễn Văn Tư, P. Bến Tre, Vĩnh Long",
      phone: "0939488540",
      map_embed_url: "",
    });
    assert.equal(clearMap.status, 200);
    assert.equal((await clearMap.json()).branch.map_embed_url, "");
  } finally {
    await ctx.cleanup();
  }
});

test("buildBranchMapEmbedUrl & buildBranchDirectionsUrl: ưu tiên URL riêng, dự phòng trụ sở chính và tự định vị theo địa chỉ", () => {
  const custom = "https://www.google.com/maps/embed?pb=!1m18";
  const orgFallback = "https://www.google.com/maps/embed?pb=!1m99";

  // 1) Custom URL always wins
  assert.equal(
    buildBranchMapEmbedUrl(
      { address: "123 Lê Lợi", map_embed_url: custom, is_root: true },
      orgFallback
    ),
    custom
  );
  // 2) Root falls back to org map URL when branch map is blank
  assert.equal(
    buildBranchMapEmbedUrl({ address: "", map_embed_url: "", is_root: true }, orgFallback),
    orgFallback
  );
  // 3) Child branch ignores org fallback and auto-generates from address
  assert.equal(
    buildBranchMapEmbedUrl(
      { address: "251 Nguyễn Văn Tư, Bến Tre", map_embed_url: "", is_root: false },
      orgFallback
    ),
    "https://maps.google.com/maps?q=251%20Nguy%E1%BB%85n%20V%C4%83n%20T%C6%B0%2C%20B%E1%BA%BFn%20Tre&t=&z=16&ie=UTF8&iwloc=&output=embed"
  );
  // 4) Malicious URL is ignored cleanly
  assert.equal(
    buildBranchMapEmbedUrl({
      address: "",
      map_embed_url: "https://maps.google.com.evil.com/phish",
      is_root: false,
    }),
    ""
  );
  // 5) Directions URL prioritizes address or ?q= param
  assert.equal(
    buildBranchDirectionsUrl({ address: "251 Nguyễn Văn Tư" }),
    "https://www.google.com/maps/search/?api=1&query=251%20Nguy%E1%BB%85n%20V%C4%83n%20T%C6%B0"
  );
  assert.equal(buildBranchDirectionsUrl({ address: "", map_embed_url: custom }), "");
});

test("stripMarkdownForPreview gỡ sạch ##, ###, **bold**, *italic* và dấu gạch đầu dòng", () => {
  const sample =
    "## GIỚI THIỆU TRUNG TÂM\n\n- Giảm đến **20% học phí** khi đăng ký\n*Học thử* miễn phí!\n\n1. Bước một";
  assert.equal(
    stripMarkdownForPreview(sample),
    "GIỚI THIỆU TRUNG TÂM Giảm đến 20% học phí khi đăng ký Học thử miễn phí! Bước một"
  );
  assert.equal(stripMarkdownForPreview(""), "");
});
