/**
 * check-guardrails.js — Automated Engineering Harness cho Student Tuition Admin (13 Invariants).
 *
 * Chạy: npm run check:guardrails (tích hợp trong `.husky/pre-commit`, `npm run check`, `npm run verify` và GitHub CI).
 * Độc lập thư viện ngoài — hoạt động đồng nhất trên Windows và Linux.
 */

const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const SRC_DIR = path.join(ROOT, "src");
const DOCS_DIR = path.join(ROOT, "docs");

const NEW_FILE_SOFT_LIMIT = 500;
const NEW_FILE_HARD_LIMIT = 650;

/**
 * Trần đóng băng (File-Size Ratchet) cho các file hiện hữu đang > 600 dòng.
 * - File cũ không được phép phình vượt trần này.
 * - Mọi file mới (không nằm trong bảng này) bị chặn cứng ở mức 650 dòng để chống phình monolith.
 * - Khi tái cấu trúc giảm một file xuống <= 600 dòng, hãy xóa tên file khỏi danh sách này.
 */
const LEGACY_LINE_CEILINGS = {
  "src/app/giao-vien/page.tsx": 1150,
  "src/app/he-thong/page.tsx": 1550,
  "src/features/classes/components/ClassManagementModal.tsx": 1550,
  "src/features/dashboard/components/Dashboard.tsx": 1850,
  "src/features/dashboard/components/StudentTable.tsx": 950,
  "src/features/parent/components/ParentModals.tsx": 1000,
  "src/features/parent/components/ParentPortal.tsx": 1050,
  "src/features/schedule/components/ClassroomScheduleMatrix.tsx": 950,
  "src/features/schedule/components/DailyAttendanceModal.tsx": 850,
  "src/features/schedule/components/MakeUpClassesModal.tsx": 1650,
  "src/features/schedule/components/ScheduleAvailabilityModal.tsx": 850,
  "src/features/staff/components/StaffManagementModal.tsx": 1900,
  "src/features/students/components/SmartExcelImportModal.tsx": 850,
  "src/features/students/components/StudentDetailModal.tsx": 1000,
  "src/features/students/components/StudentFormModal.tsx": 1450,
  "src/features/system/components/SchoolCrudModals.tsx": 800,
  "src/features/tuition/components/QuickAuditModal.tsx": 750,
  "src/features/tuition/components/TuitionReminderQueueModal.tsx": 1000,
  "src/lib/aiTools.ts": 950,
  "src/lib/aiToolsQuery.ts": 850,
  "src/lib/i18n.tsx": 750,
  "src/server/services/makeups.service.ts": 1050,
  "src/server/services/teacher.service.ts": 1150,
  "src/server/services/zalo-bot.service.ts": 750,
};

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

function extractImportSpecifiers(content) {
  const results = [];
  const importRegex = /(?:import|export)\s+(?:[^"'`]*?\s+from\s+)?["']([^"']+)["']/g;
  let match;
  while ((match = importRegex.exec(content)) !== null) {
    results.push({ specifier: match[1], line: lineNumberAt(content, match.index) });
  }
  return results;
}

const srcCodeFiles = walkFiles(SRC_DIR, (f) => /\.(ts|tsx)$/.test(f));

// Regex nhận diện module chỉ chạy trên server (cấm import vào Client Component / UI features)
const SERVER_ONLY_SPECIFIER_RE =
  /^(@\/server\/|@\/lib\/db$|@\/lib\/zaloBot$|@\/lib\/zaloBotSecret$|@\/lib\/zaloAssistantCommands$|@\/lib\/passwordHash$|@\/lib\/sessionToken$|@\/lib\/aiBrain$|@\/lib\/aiTools|@\/lib\/wallet$|@\/lib\/authHelper$|crypto$|node:crypto$|fs$|node:fs$|path$|node:path$|child_process$|node:child_process$|@libsql\/client$)/;

// ---------------------------------------------------------------------------
// 1, 2, 5, 6, 7, 9. Quét toàn bộ tệp TypeScript/React trong src/
// ---------------------------------------------------------------------------
for (const file of srcCodeFiles) {
  const rel = toPosix(file);
  const content = readText(file);
  const lines = content.split("\n");
  const lineCount = lines.length;

  // [1] Test Placement & Zero-Residue
  if (/\.(test|spec)\.(ts|tsx|js|jsx)$/.test(rel)) {
    violations.push(`[Test Placement] Di chuyển file test ra khỏi src/: ${rel}`);
  }

  // [2] File-Size Ratchet (Anti-Monolith Creep)
  const legacyCeiling = LEGACY_LINE_CEILINGS[rel];
  if (legacyCeiling !== undefined) {
    if (lineCount > legacyCeiling) {
      violations.push(
        `[File-Size Ratchet] ${rel} đạt ${lineCount} dòng (vượt trần đóng băng ${legacyCeiling}). Hãy tách module con thay vì viết dồn vào file lớn.`
      );
    } else if (lineCount <= 600) {
      warnings.push(
        `[Ratchet Cleanup] ${rel} đã rút gọn còn ${lineCount} dòng (<= 600) — có thể xóa khỏi LEGACY_LINE_CEILINGS.`
      );
    } else {
      warnings.push(
        `[Legacy File Budget] ${rel}: ${lineCount}/${legacyCeiling} dòng (trần đóng băng).`
      );
    }
  } else if (lineCount > NEW_FILE_HARD_LIMIT) {
    violations.push(
      `[File-Size Hard Limit] ${rel} dài ${lineCount} dòng (vượt giới hạn ${NEW_FILE_HARD_LIMIT} dòng cho file mới). Hãy tách nhỏ module.`
    );
  } else if (lineCount > NEW_FILE_SOFT_LIMIT) {
    warnings.push(
      `[File-Size Soft Budget] ${rel} có ${lineCount} dòng (> ${NEW_FILE_SOFT_LIMIT} dòng) — cân nhắc tách helper/sub-component.`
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

  // [9] External Integration Single Source of Truth (Zalo Bot URL)
  if (
    rel !== "src/lib/zaloBotPayload.ts" &&
    rel !== "src/features/settings/components/tabs/ZaloBotTab.tsx" &&
    /https?:\/\/bot-api\.(zapps\.me|zaloplatforms\.com)/.test(content)
  ) {
    violations.push(
      `[Zalo URL SSOT] Không hardcode URL bot-api trực tiếp tại ${rel} — hãy dùng buildZaloBotApiUrl() từ @/lib/zaloBotPayload.`
    );
  }

  // Phân tích import boundaries
  const imports = extractImportSpecifiers(content);
  const isClientFile =
    /^\s*["']use client["']/.test(content) ||
    rel.startsWith("src/features/") ||
    rel.startsWith("src/components/");

  for (const imp of imports) {
    // [5] Client / Server Module Boundary Guard
    if (isClientFile && SERVER_ONLY_SPECIFIER_RE.test(imp.specifier)) {
      violations.push(
        `[Client/Server Boundary] File client/UI ${rel}:${imp.line} import module server-only '${imp.specifier}' — hãy tách helper thuần client.`
      );
    }

    // [6a] Pure Types Layer Boundary Guard (src/types/*)
    if (rel.startsWith("src/types/") && !imp.specifier.startsWith("./")) {
      violations.push(
        `[Layer Boundary] ${rel}:${imp.line} trong src/types/ chỉ được import relative ./ từ type cùng tầng (phát hiện '${imp.specifier}').`
      );
    }

    // [6b] Shared UI Primitives Guard (src/components/ui/*)
    if (
      rel.startsWith("src/components/ui/") &&
      (imp.specifier.startsWith("@/features/") || imp.specifier.startsWith("@/server/"))
    ) {
      violations.push(
        `[Layer Boundary] UI primitive dùng chung ${rel}:${imp.line} không được phụ thuộc '${imp.specifier}'.`
      );
    }

    // [7] Feature Portal Isolation Guard (src/features/<domain>/*)
    if (rel.startsWith("src/features/")) {
      const currentDomain = rel.split("/")[2];
      const crossMatch = /^@\/features\/([^/]+)\//.exec(imp.specifier);
      if (crossMatch) {
        const targetDomain = crossMatch[1];
        if (
          targetDomain !== currentDomain &&
          (targetDomain === "system" ||
            targetDomain === "dashboard" ||
            targetDomain === "parent" ||
            targetDomain === "teacher")
        ) {
          violations.push(
            `[Feature Portal Isolation] ${rel}:${imp.line} (domain '${currentDomain}') không được import chéo sang portal '${targetDomain}' ('${imp.specifier}').`
          );
        }
      }
    }
  }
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
// 3 & 4. Thin API Route Wrapper Invariant + Anti-Drift Docs Parity
// ---------------------------------------------------------------------------
const apiDir = path.join(SRC_DIR, "app", "api");
const routeFiles = walkFiles(apiDir, (f) => path.basename(f) === "route.ts");
const apiReferencePath = path.join(DOCS_DIR, "API_REFERENCE.md");
const apiReferenceText = fs.existsSync(apiReferencePath) ? readText(apiReferencePath) : "";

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

  if (!/from\s+["']@\/server\/services\//.test(content)) {
    violations.push(
      `[Thin API Wrapper] ${rel} phải ủy quyền xử lý sang module trong @/server/services/.`
    );
  }

  const endpointPath = "/" + rel.replace(/^src\/app\//, "").replace(/\/route\.ts$/, "");
  if (apiReferenceText && !apiReferenceText.includes("`" + endpointPath + "`")) {
    violations.push(
      `[API Docs Parity] Endpoint '${endpointPath}' (${rel}) chưa được khai báo trong docs/API_REFERENCE.md.`
    );
  }
}

// ---------------------------------------------------------------------------
// 8. Public Portal Backoffice Isolation (Strict Backoffice Rule)
// ---------------------------------------------------------------------------
const publicPortalDirs = [
  "src/features/dashboard",
  "src/features/parent",
  "src/features/teacher",
  "src/features/settings",
  "src/features/students",
  "src/features/tuition",
  "src/features/schedule",
  "src/features/classes",
  "src/features/staff",
  "src/features/ai",
  "src/app/admin",
  "src/app/giao-vien",
  "src/app/phu-huynh",
];
const publicStandaloneFiles = ["src/lib/zaloAssistantCommands.ts"];

const backofficeTargets = [
  ...publicPortalDirs.flatMap((dirRel) =>
    walkFiles(path.join(ROOT, dirRel), (f) => /\.(ts|tsx)$/.test(f))
  ),
  ...publicStandaloneFiles
    .map((fRel) => path.join(ROOT, fRel))
    .filter((full) => fs.existsSync(full)),
];

for (const file of backofficeTargets) {
  const rel = toPosix(file);
  const content = readText(file);
  const match = /\/he-thong/.exec(content);
  if (match) {
    const ln = lineNumberAt(content, match.index);
    violations.push(
      `[Backoffice Isolation] Lộ đường dẫn nội bộ /he-thong trong giao diện/logic public tại ${rel}:${ln}`
    );
  }
}

// ---------------------------------------------------------------------------
// 10. AI Tools <-> RBAC Permission Map Parity
// ---------------------------------------------------------------------------
const aiToolsPath = path.join(SRC_DIR, "lib", "aiTools.ts");
if (fs.existsSync(aiToolsPath)) {
  const aiToolsText = readText(aiToolsPath);
  const mapMatch = /export const AI_TOOL_PERMISSION_MAP[^=]*=\s*\{([\s\S]*?)\};/.exec(aiToolsText);
  const toolsBlockMatch =
    /export const AI_ADMIN_TOOLS\s*=\s*\[([\s\S]*?)\];\s*(?:\n|async function)/.exec(aiToolsText);

  if (!mapMatch || !toolsBlockMatch) {
    violations.push(
      "[AI RBAC Parity] Không đọc được AI_TOOL_PERMISSION_MAP hoặc AI_ADMIN_TOOLS trong src/lib/aiTools.ts."
    );
  } else {
    const mapKeys = new Set([...mapMatch[1].matchAll(/([a-zA-Z0-9_]+)\s*:/g)].map((m) => m[1]));
    const declaredTools = [
      ...toolsBlockMatch[1].matchAll(/function:\s*\{\s*name:\s*["']([^"']+)["']/g),
    ].map((m) => m[1]);

    for (const toolName of declaredTools) {
      if (!mapKeys.has(toolName)) {
        violations.push(
          `[AI RBAC Parity] Tool AI '${toolName}' trong AI_ADMIN_TOOLS thiếu ánh xạ quyền trong AI_TOOL_PERMISSION_MAP.`
        );
      }
    }
    for (const key of mapKeys) {
      if (!declaredTools.includes(key)) {
        violations.push(
          `[AI RBAC Parity] Khóa '${key}' trong AI_TOOL_PERMISSION_MAP không khớp với tool nào trong AI_ADMIN_TOOLS.`
        );
      }
    }
  }
}

// ---------------------------------------------------------------------------
// 11. Markdown Link Integrity & Doc Index Parity across docs/*.md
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

const docsIndexPath = path.join(DOCS_DIR, "INDEX.md");
if (fs.existsSync(docsIndexPath)) {
  const indexText = readText(docsIndexPath);
  const docFiles = walkFiles(DOCS_DIR, (f) => f.endsWith(".md"));
  for (const df of docFiles) {
    const base = path.basename(df);
    if (base === "INDEX.md") continue;
    if (!indexText.includes(`./${base}`) && !indexText.includes(`(${base})`)) {
      violations.push(
        `[Doc Index Parity] Tài liệu docs/${base} chưa được liệt kê trong docs/INDEX.md.`
      );
    }
  }
}

// ---------------------------------------------------------------------------
// 12. Env & Git Safety Parity (.env.example + .gitignore)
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
// 13. Git Index Secret / SQLite DB Leak Guard
// ---------------------------------------------------------------------------
if (fs.existsSync(path.join(ROOT, ".git"))) {
  try {
    const trackedRaw = execSync("git ls-files", { cwd: ROOT, encoding: "utf8" });
    const trackedFiles = trackedRaw.split(/\r?\n/).filter(Boolean);
    for (const tf of trackedFiles) {
      if (/^data\/.*\.db(-wal|-shm|-journal)?$/i.test(tf)) {
        violations.push(
          `[Git Leak Guard] Tệp database '${tf}' đang bị track trong Git! Hãy gỡ bằng git rm --cached.`
        );
      }
      if (/^\.env(\.local|\.production)?$/i.test(tf)) {
        violations.push(
          `[Git Leak Guard] Tệp bí mật '${tf}' đang bị track trong Git! Hãy gỡ bằng git rm --cached.`
        );
      }
      if (/^scripts\/dev\//i.test(tf)) {
        violations.push(`[Git Leak Guard] Script debug tạm '${tf}' đang bị track trong Git.`);
      }
    }
  } catch {
    /* Bỏ qua nếu môi trường CI/sandbox không cho gọi git CLI */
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
  `✅ Guardrails Check PASSED (13 invariants | ${srcCodeFiles.length} TS/TSX files, ${routeFiles.length} API wrappers, ${markdownFiles.length} docs checked).`
);
