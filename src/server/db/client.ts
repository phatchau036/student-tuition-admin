/**
 * db/client.ts — Kết nối SQLite duy nhất (singleton) và helper migration idempotent.
 */
import { createClient, type Client } from "@libsql/client";
import path from "path";
import fs from "fs";
import { createLogger } from "@/lib/logger";

const log = createLogger("server/db");

let dbInstance: Client | null = null;
let initPromise: Promise<void> | null = null;

export function getInitPromise(): Promise<void> | null {
  return initPromise;
}

export function setInitPromise(promise: Promise<void> | null): void {
  initPromise = promise;
}

/**
 * Thực thi một câu lệnh migration (ALTER TABLE / CREATE INDEX) và bỏ qua lỗi
 * "đã tồn tại" — đây là hành vi idempotent có chủ đích của cơ chế in-code migration.
 */
export async function safeMigration(db: Client, sql: string): Promise<void> {
  try {
    await db.execute(sql);
  } catch {
    // Bỏ qua có chủ đích: cột/index đã tồn tại (migration idempotent).
  }
}

export function getDb(): Client {
  if (!dbInstance) {
    const customUrl = process.env.ADMIN_DB_URL?.trim();
    if (customUrl) {
      dbInstance = createClient({
        url: customUrl,
      });
      return dbInstance;
    }

    const dataDir = path.join(process.cwd(), "data");
    if (!fs.existsSync(dataDir)) {
      try {
        fs.mkdirSync(dataDir, { recursive: true });
      } catch (err) {
        log.error("Error creating data directory:", { error: err });
      }
    }
    const dbPath = path.join(dataDir, "admin.db");
    dbInstance = createClient({
      url: `file:${dbPath}`,
    });
  }
  return dbInstance;
}

/**
 * Test seam: đóng kết nối libSQL hiện tại (chống khóa file EBUSY/EPERM trên Windows)
 * trước khi reset singleton và initPromise để chuyển sang DB cô lập mới.
 */
export async function resetDbForTesting(): Promise<void> {
  if (process.env.NODE_ENV === "production" && !process.env.ADMIN_DB_URL) {
    throw new Error(
      "resetDbForTesting() bị chặn ở môi trường production khi chưa đặt ADMIN_DB_URL."
    );
  }
  if (dbInstance) {
    try {
      await dbInstance.close();
    } catch {
      /* Bỏ qua nếu kết nối libSQL đã đóng trước đó */
    }
  }
  dbInstance = null;
  initPromise = null;
}
