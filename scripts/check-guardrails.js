/**
 * check-guardrails.js — Automated Engineering Harness cho Student Tuition Admin.
 *
 * Chạy: npm run check:guardrails (tích hợp trong `npm run check`, `npm run verify` và GitHub CI).
 * Độc lập thư viện ngoài — hoạt động đồng nhất trên Windows và Linux.
 */

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const SRC_DIR = path.join(ROOT, "src");
const DOCS_DIR = path.join(ROOT, "docs");

const violations = [];
const warnings = [];

function toPosix(filePath) {
  return path.relative(ROOT, filePath).split(path.sep).join("/");
}

function walkFiles(dir, matcher, results = []) {
  if (!fs.existsSync(dir)) return results;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === ".next") continue;
      walkFiles(full, matcher, results);
    } else if (!matcher || matcher(full)) {
      results.push(full);
    }
  }
  return results;
}

function readText(filePath) {
  return fs.readFileSync(filePath, "utf8");
}

function lineNumberAt(text, index) {
  return text.slice(0, index).split("\n").length;
}

// ---------------------------------------------------------------------------
// 1. Zero-Residue, Browser Popup Guard, Test Placement & File Size Budget
// ---------------------------------------------------------------------------
const srcCodeFiles = walkFiles(SRC_DIR, (f) => /\.(ts|tsx)$/.test(f));

for (const file of srcCodeFiles) {
  const rel = toPosix(file);
  const content = readText(file);
  const lines = content.split("\n");

  // Không đặt unit/integration test bên trong src/
  if (/\.(test|spec)\.(ts|tsx|js|jsx)$/.test(rel)) {
    violations.push(`[Test Placement] Di chuyển file test ra khỏi src/: ${rel}`);
  }

  // Ngân sách kích thước file
  if (lines.length > 1900) {
    violations.push(
      `[File Size Hard Limit] ${rel} có ${lines.length} dòng (giới hạn cứng 1900 dòng). Hãy tách module.`
    );
  } else if (lines.length > 800) {
    warnings.push(
      `[File Size Budget] ${rel} có ${lines.length} dòng (> 800 dòng) — cân nhắc tách nhỏ trước khi mở rộng thêm.`
    );
  }

  // Kiểm tra từng dòng cho pattern cấm
  lines.forEach((line, idx) => {
    const ln = idx + 1;

    if (rel !== "src/lib/logger.ts" && /\bconsole\.(log|warn|info|debug|error)\s*\(/.test(line)) {
      violations.push(`[Zero-Residue] Cấm console.* ngoài logger.ts tại ${rel}:${ln}`);
    }

    if (/\bdebugger\b/.test(line)) {
      violations.push(`[Zero-Residue] Tìm thấy debugger tại ${rel}:${ln}`);
    }

    if (/\b(alert|confirm|prompt)\s*\(/.test(line)) {
      violations.push(
        `[UX & Harness Guard] Cấm dùng native alert/confirm/prompt tại ${rel}:${ln} — dùng Toast hoặc inline 2-step UI`
      );
    }

    if (/\b(slate-850|amber-850)\b/.test(line)) {
      violations.push(`[UI Guard] Class Tailwind không hợp lệ (850) tại ${rel}:${ln}`);
    }

    if (rel !== "src/server/db/schema-core.ts" && line.includes("0909123456")) {
      violations.push(
        `[Zero-Residue] Không dùng SĐT giả 0909123456 trong mã nguồn tại ${rel}:${ln}`
      );
    }
  });
}

// Không để sót script debug tạm trong scripts/dev/
const devScriptsDir = path.join(ROOT, "scripts", "dev");
if (fs.existsSync(devScriptsDir)) {
  const leftover = walkFiles(devScriptsDir);
  if (leftover.length > 0) {
    violations.push(
      `[Zero-Residue] Còn script tạm chưa xóa trong scripts/dev/: ${leftover.map(toPosix).join(", ")}`
    );
  }
}

// ---------------------------------------------------------------------------
// 2. Thin API Route Wrapper Invariant (<= 60 dòng, không import DB trực tiếp)
// ---------------------------------------------------------------------------
const apiDir = path.join(SRC_DIR, "app", "api");
const routeFiles = walkFiles(apiDir, (f) => path.basename(f) === "route.ts");

for (const file of routeFiles) {
  const rel = toPosix(file);
  const content = readText(file);
  const lineCount = content.split("\n").length;

  if (lineCount > 60) {
    violations.push(
      `[Thin API Wrapper] ${rel} dài ${lineCount} dòng (> 60). Hãy chuyển logic sang src/server/services/.`
    );
  }

  if (/from\s+["']@\/(lib|server)\/db/.test(content)) {
    violations.push(
      `[Thin API Wrapper] ${rel} import DB trực tiếp — API route chỉ được ủy quyền cho src/server/services/.`
    );
  }
}

// ---------------------------------------------------------------------------
// 3. Public Portal Backoffice Isolation (Strict Backoffice Rule)
// ---------------------------------------------------------------------------
const publicPortalDirs = [
  "src/features/dashboard",
  "src/features/parent",
  "src/features/teacher",
  "src/app/admin",
  "src/app/giao-vien",
  "src/app/phu-huynh",
];

for (const dirRel of publicPortalDirs) {
  const files = walkFiles(path.join(ROOT, dirRel), (f) => /\.(ts|tsx)$/.test(f));
  for (const file of files) {
    const rel = toPosix(file);
    const content = readText(file);
    const match = /\/he-thong/.exec(content);
    if (match) {
      const ln = lineNumberAt(content, match.index);
      violations.push(
        `[Backoffice Isolation] Lộ đường dẫn nội bộ /he-thong trong giao diện public tại ${rel}:${ln}`
      );
    }
  }
}

// ---------------------------------------------------------------------------
// 4. Markdown Link Integrity across README, AGENTS, CLAUDE & docs/*.md
// ---------------------------------------------------------------------------
const markdownFiles = [
  path.join(ROOT, "README.md"),
  path.join(ROOT, "AGENTS.md"),
  path.join(ROOT, "CLAUDE.md"),
  ...walkFiles(DOCS_DIR, (f) => f.endsWith(".md")),
].filter((f) => fs.existsSync(f));

const linkPattern = /(?<!!)\[[^\]]+\]\(([^)]+)\)/g;

for (const mdFile of markdownFiles) {
  const rel = toPosix(mdFile);
  const raw = readText(mdFile);

  // Loại bỏ fenced code blocks ```...``` và inline code `...` trước khi quét link
  const withoutFences = raw.replace(/```[\s\S]*?```/g, (block) => block.replace(/[^\n]/g, " "));
  const sanitized = withoutFences.replace(/`[^`\n]+`/g, (span) => " ".repeat(span.length));

  let match;
  while ((match = linkPattern.exec(sanitized)) !== null) {
    const rawTarget = match[1].trim();
    if (
      !rawTarget ||
      rawTarget.startsWith("http://") ||
      rawTarget.startsWith("https://") ||
      rawTarget.startsWith("mailto:") ||
      rawTarget.startsWith("tel:") ||
      rawTarget.startsWith("#")
    ) {
      continue;
    }

    const targetNoAnchor = rawTarget.split("#")[0].split(" ")[0];
    if (!targetNoAnchor) continue;

    const resolved = path.resolve(path.dirname(mdFile), targetNoAnchor);
    if (!fs.existsSync(resolved)) {
      const ln = lineNumberAt(sanitized, match.index);
      violations.push(
        `[Broken Doc Link] ${rel}:${ln} trỏ tới '${rawTarget}' nhưng tệp không tồn tại (${toPosix(resolved)})`
      );
    }
  }
}

// ---------------------------------------------------------------------------
// 5. Env & Git Safety Parity (.env.example + .gitignore)
// ---------------------------------------------------------------------------
const envExamplePath = path.join(ROOT, ".env.example");
if (!fs.existsSync(envExamplePath)) {
  violations.push("[Env Safety] Thiếu file mẫu .env.example ở thư mục gốc");
} else {
  const envExample = readText(envExamplePath);
  for (const key of [
    "SYSTEM_ADMIN_USERNAME",
    "SYSTEM_ADMIN_PASSWORD",
    "SYSTEM_ADMIN_SECRET",
    "SESSION_SECRET",
    "HETHONG_GUARD",
  ]) {
    if (!new RegExp(`^${key}=`, "m").test(envExample)) {
      violations.push(`[Env Safety] .env.example thiếu khai báo biến ${key}`);
    }
  }
}

const gitignorePath = path.join(ROOT, ".gitignore");
if (!fs.existsSync(gitignorePath)) {
  violations.push("[Git Safety] Thiếu file .gitignore ở thư mục gốc");
} else {
  const gitignore = readText(gitignorePath);
  if (!gitignore.includes("data/*.db")) {
    violations.push("[Git Safety] .gitignore phải chặn data/*.db");
  }
  if (!/^\.env$/m.test(gitignore)) {
    violations.push("[Git Safety] .gitignore phải chặn file .env");
  }
}

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------
if (warnings.length > 0) {
  console.log("⚠️ Guardrails Warnings:");
  for (const w of warnings) console.log(`  - ${w}`);
}

if (violations.length > 0) {
  console.error(`\n❌ Guardrails Check FAILED (${violations.length} vi phạm):`);
  for (const v of violations) console.error(`  - ${v}`);
  process.exit(1);
}

console.log(
  `✅ Guardrails Check PASSED (${srcCodeFiles.length} TS/TSX files, ${routeFiles.length} API wrappers, ${markdownFiles.length} docs checked).`
);
