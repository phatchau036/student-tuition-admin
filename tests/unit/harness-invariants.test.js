/**
 * Unit tests xác minh các bất biến kiến trúc (Harness Invariants):
 *  - AI_ADMIN_TOOLS <-> AI_TOOL_PERMISSION_MAP 1-1 parity
 *  - src/lib/zaloBotPayload.ts thuần client (không import module Node/server)
 *  - Toàn bộ 40 API route wrappers <= 60 dòng, export HTTP method hợp lệ, ủy quyền cho @/server/services/
 *  - Toàn bộ docs/*.md được đánh chỉ mục trong docs/INDEX.md và CI đồng bộ scripts trong package.json
 *
 * Chạy: npm test
 */

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "../..");

function walkFiles(dir, matcher, results = []) {
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, matcher, results);
    } else if (!matcher || matcher(full)) {
      results.push(full);
    }
  }
  return results;
}

test("AI_ADMIN_TOOLS và AI_TOOL_PERMISSION_MAP khớp 1-1 (không bỏ sót quyền RBAC)", () => {
  const aiToolsPath = path.join(ROOT, "src", "lib", "aiTools.ts");
  const content = fs.readFileSync(aiToolsPath, "utf8");

  const mapMatch = /export const AI_TOOL_PERMISSION_MAP[^=]*=\s*\{([\s\S]*?)\};/.exec(content);
  const toolsMatch =
    /export const AI_ADMIN_TOOLS\s*=\s*\[([\s\S]*?)\];\s*(?:\n|async function)/.exec(content);

  assert.ok(mapMatch, "Phải tồn tại AI_TOOL_PERMISSION_MAP");
  assert.ok(toolsMatch, "Phải tồn tại AI_ADMIN_TOOLS");

  const mapKeys = [...mapMatch[1].matchAll(/([a-zA-Z0-9_]+)\s*:/g)].map((m) => m[1]).sort();
  const toolNames = [...toolsMatch[1].matchAll(/function:\s*\{\s*name:\s*["']([^"']+)["']/g)]
    .map((m) => m[1])
    .sort();

  assert.ok(toolNames.length >= 12, "Phải có đầy đủ tối thiểu 12 AI Admin tools");
  assert.deepEqual(mapKeys, toolNames, "Danh sách key quyền và tên tool phải khớp 1-1");
});

test("src/lib/zaloBotPayload.ts thuần client, không chứa import Node built-in hoặc tầng server", () => {
  const payloadPath = path.join(ROOT, "src", "lib", "zaloBotPayload.ts");
  const content = fs.readFileSync(payloadPath, "utf8");

  const bannedPattern =
    /from\s+["'](?:crypto|node:crypto|fs|node:fs|path|node:path|child_process|@libsql\/client|@\/server\/|@\/lib\/db)["']/;
  assert.equal(
    bannedPattern.test(content),
    false,
    "zaloBotPayload.ts được Client Component import nên không được kéo module Node/server"
  );
});

test("Mọi API route.ts đều mỏng <= 60 dòng, export HTTP method chuẩn và ủy quyền cho @/server/services/", () => {
  const apiDir = path.join(ROOT, "src", "app", "api");
  const routeFiles = walkFiles(apiDir, (f) => path.basename(f) === "route.ts");

  assert.ok(routeFiles.length >= 40, "Hệ thống phải có đủ tối thiểu 40 API endpoints");

  for (const file of routeFiles) {
    const rel = path.relative(ROOT, file).split(path.sep).join("/");
    const content = fs.readFileSync(file, "utf8");
    const lines = content.split("\n").length;

    assert.ok(lines <= 60, `${rel} có ${lines} dòng (> 60)`);
    assert.equal(
      /from\s+["']@\/(lib|server)\/db/.test(content),
      false,
      `${rel} không được import DB trực tiếp`
    );
    assert.ok(
      /from\s+["']@\/server\/services\//.test(content),
      `${rel} phải ủy quyền cho @/server/services/`
    );
    assert.ok(
      /export\s+(?:async\s+)?(?:function\s+(?:GET|POST|PUT|PATCH|DELETE)|const\s+(?:GET|POST|PUT|PATCH|DELETE)|\{\s*(?:GET|POST|PUT|PATCH|DELETE))/.test(
        content
      ),
      `${rel} phải export HTTP method hợp lệ`
    );
  }
});

test("Hệ thống docs/*.md, package.json và GitHub CI workflow đồng bộ đầy đủ lệnh harness", () => {
  const docsDir = path.join(ROOT, "docs");
  const docFiles = walkFiles(docsDir, (f) => f.endsWith(".md"));
  const indexContent = fs.readFileSync(path.join(docsDir, "INDEX.md"), "utf8");

  assert.equal(docFiles.length, 13, "Giữ đúng 13 tài liệu chuẩn hóa trong docs/ (chống phân mảnh)");
  for (const df of docFiles) {
    const base = path.basename(df);
    if (base === "INDEX.md") continue;
    assert.ok(
      indexContent.includes(`./${base}`),
      `docs/${base} phải được khai báo trong docs/INDEX.md`
    );
  }

  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
  for (const scriptName of [
    "format:check",
    "typecheck",
    "lint",
    "check:guardrails",
    "test",
    "build",
    "verify",
  ]) {
    assert.ok(pkg.scripts?.[scriptName], `package.json thiếu script '${scriptName}'`);
  }

  const ciText = fs.readFileSync(path.join(ROOT, ".github", "workflows", "ci.yml"), "utf8");
  for (const stepCmd of [
    "npm run format:check",
    "npm run typecheck",
    "npm run lint",
    "npm run check:guardrails",
    "npm test",
    "npm run build",
  ]) {
    assert.ok(ciText.includes(stepCmd), `ci.yml thiếu bước '${stepCmd}'`);
  }
});

test("aiStudentSchedule.ts thuần pure helper và create_student_action điền đủ cột NOT NULL của bảng students", () => {
  const schedHelperPath = path.join(ROOT, "src", "lib", "aiStudentSchedule.ts");
  const schedContent = fs.readFileSync(schedHelperPath, "utf8");
  assert.equal(
    /^\s*import\s+/m.test(schedContent),
    false,
    "aiStudentSchedule.ts phải là pure helper không import module Node/DB/server"
  );

  const schemaText = fs.readFileSync(
    path.join(ROOT, "src", "server", "db", "schema-domain.ts"),
    "utf8"
  );
  const tableMatch = /CREATE TABLE IF NOT EXISTS students\s*\(([\s\S]*?)\);/.exec(schemaText);
  assert.ok(tableMatch, "Phải tìm thấy định nghĩa CREATE TABLE IF NOT EXISTS students");

  const requiredCols = tableMatch[1]
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("--"))
    .filter((line) => /\b(NOT NULL|PRIMARY KEY)\b/i.test(line) && !/\bDEFAULT\b/i.test(line))
    .map((line) => line.split(/\s+/)[0]);

  assert.ok(
    requiredCols.includes("time_slot_id"),
    "Kiểm tra parser phải phát hiện cột time_slot_id NOT NULL"
  );

  const actionsText = fs.readFileSync(path.join(ROOT, "src", "lib", "aiToolsActions.ts"), "utf8");
  const insertMatch = /INSERT INTO students\s*\(([\s\S]*?)\)\s*VALUES/.exec(actionsText);
  assert.ok(insertMatch, "Phải có câu lệnh INSERT INTO students trong aiToolsActions.ts");

  const insertedCols = insertMatch[1]
    .split(",")
    .map((c) => c.trim())
    .filter(Boolean);

  for (const col of requiredCols) {
    assert.ok(
      insertedCols.includes(col),
      `create_student_action thiếu cột NOT NULL bắt buộc '${col}' khi INSERT INTO students`
    );
  }
});
