/**
 * system-upgrade-status.service.ts - Tang nghiep vu & truy cap du lieu cho endpoint tuong ung.
 *
 * Toan bo truy van SQL cua endpoint nam tai day. Cac file route handler
 * chi con lop chuyen tiep mong (nhan Request -> goi handler -> tra Response).
 *
 * Tu dong tach tu route handler trong Giai doan 2.
 */
import { NextResponse } from "next/server";
import { existsSync, readFileSync } from "fs";
import { join } from "path";
import { exec } from "child_process";
import { promisify } from "util";
import { createLogger } from "@/lib/logger";
import { getSystemAdminFromRequest } from "@/lib/authHelper";

const log = createLogger("api/system/upgrade/status");

const execAsync = promisify(exec);

export async function handleSystemUpgradeStatusGet(req: Request) {
  const url = new URL(req.url);
  const wantsGitCheck = url.searchParams.get("check_git") === "1";

  // Chỉ Super Admin được phép đọc upgrade_logs và commit log Git (tránh lộ thông tin nội bộ).
  const systemAdmin = await getSystemAdminFromRequest(req);
  const checkGit = wantsGitCheck && Boolean(systemAdmin);

  const flagPath = join(process.cwd(), ".maintenance");
  const logPath = join(process.cwd(), "upgrade.log");
  const isMaintenance = existsSync(flagPath);

  let maintenanceInfo = null;
  if (isMaintenance) {
    try {
      const content = readFileSync(flagPath, "utf-8");
      maintenanceInfo = JSON.parse(content);
    } catch (err) {
      log.debug("Bỏ qua lỗi không ảnh hưởng luồng chính (route)", { error: err });
    }
  }

  // Đọc nội dung log tiến trình nâng cấp (chỉ trả cho Super Admin đã đăng nhập)
  let upgradeLogs: string[] = [];
  if (systemAdmin && existsSync(logPath)) {
    try {
      const logContent = readFileSync(logPath, "utf-8");
      upgradeLogs = logContent.split("\n").filter((l) => l.trim().length > 0);
    } catch (err) {
      log.debug("Bỏ qua lỗi không ảnh hưởng luồng chính (route)", { error: err });
    }
  }

  // Nếu chỉ kiểm tra trạng thái bảo trì thông thường (cho MaintenanceGuard hoặc trang quản trị gọi định kỳ)
  if (!checkGit) {
    return NextResponse.json({
      success: true,
      maintenance: isMaintenance,
      maintenance_info: systemAdmin ? maintenanceInfo : null,
      upgrade_logs: upgradeLogs,
    });
  }

  // Khi người dùng yêu cầu kiểm tra xem GitHub có bản mới hay không
  try {
    const cwd = process.cwd();
    // Fetch thông tin mới nhất từ GitHub
    await execAsync("git fetch origin main", { cwd, timeout: 15000 });

    const { stdout: localHash } = await execAsync("git rev-parse HEAD", { cwd });
    const { stdout: remoteHash } = await execAsync("git rev-parse origin/main", { cwd });

    const localCommit = localHash.trim();
    const remoteCommit = remoteHash.trim();
    const hasUpdate = localCommit !== remoteCommit;

    // Lấy message của commit mới nhất trên origin/main
    const { stdout: remoteLog } = await execAsync(
      'git log -1 --pretty=format:"%h - %s (%cd)" --date=short origin/main',
      { cwd }
    );
    // Lấy message commit hiện tại của local
    const { stdout: localLog } = await execAsync(
      'git log -1 --pretty=format:"%h - %s (%cd)" --date=short HEAD',
      { cwd }
    );

    let commitsBehind = 0;
    if (hasUpdate) {
      try {
        const { stdout: behindCount } = await execAsync("git rev-list --count HEAD..origin/main", {
          cwd,
        });
        commitsBehind = parseInt(behindCount.trim(), 10) || 1;
      } catch (err) {
        log.debug("Bỏ qua lỗi không ảnh hưởng luồng chính (route)", { error: err });
      }
    }

    return NextResponse.json({
      success: true,
      maintenance: isMaintenance,
      has_update: hasUpdate,
      commits_behind: commitsBehind,
      local_commit: localCommit.slice(0, 7),
      local_log: localLog.trim(),
      remote_commit: remoteCommit.slice(0, 7),
      remote_log: remoteLog.trim(),
    });
  } catch (error: unknown) {
    log.error("Check git error:", { error: error });
    return NextResponse.json({
      success: true,
      maintenance: isMaintenance,
      has_update: false,
      error_message: (error as Error).message || "Không thể kiểm tra kết nối GitHub",
    });
  }
}
