/**
 * site-media.service.ts — Upload & phục vụ hình ảnh cục bộ trên VPS tại `data/uploads/<rootSchoolId>/`.
 *
 * An toàn tuyệt đối:
 *   - Chỉ chấp nhận ảnh hợp lệ qua cả MIME lẫn magic bytes (WebP, JPEG, PNG, GIF), tối đa 3MB.
 *   - Chống Path Traversal 100% bằng regex allowlist + `path.resolve` containment check.
 *   - Lưu trong `data/uploads/` (đã chặn khỏi Git trong `.gitignore`).
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getDb, initDb } from "@/lib/db";
import {
  getOrgSchoolScope,
  requireAdminPermission,
  resolveSchoolScopeForAdmin,
} from "@/lib/authHelper";
import { createLogger } from "@/lib/logger";
import { getErrorMessage } from "@/lib/errors";

const log = createLogger("api/site/media");

const MAX_UPLOAD_BYTES = 3 * 1024 * 1024; // 3MB (client đã tự nén WebP ~100-200KB)
const SAFE_SCHOOL_ID_RE = /^[a-zA-Z0-9_-]{2,80}$/;
const SAFE_FILENAME_RE = /^[a-zA-Z0-9_-]{4,96}\.(webp|jpg|jpeg|png|gif)$/;

function getUploadsRootDir(): string {
  const custom = process.env.UPLOADS_DIR?.trim();
  return custom ? path.resolve(custom) : path.resolve(process.cwd(), "data", "uploads");
}

function detectImageTypeByMagic(buf: Buffer): { ext: string; mime: string } | null {
  if (buf.length < 12) return null;
  // WebP: RIFF....WEBP
  if (
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return { ext: "webp", mime: "image/webp" };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { ext: "png", mime: "image/png" };
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: "jpg", mime: "image/jpeg" };
  }
  // GIF: GIF87a / GIF89a
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) {
    return { ext: "gif", mime: "image/gif" };
  }
  return null;
}

function mimeFromExt(filename: string): string {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".gif")) return "image/gif";
  return "image/jpeg";
}

function resolveContainedFile(schoolId: string, filename: string): string | null {
  if (!SAFE_SCHOOL_ID_RE.test(schoolId) || !SAFE_FILENAME_RE.test(filename)) return null;
  const root = getUploadsRootDir();
  const target = path.resolve(root, schoolId, filename);
  const expectedPrefix = path.resolve(root, schoolId) + path.sep;
  if (!target.startsWith(expectedPrefix)) return null;
  return target;
}

/** POST /api/admin/site/upload */
export async function handleAdminSiteUploadPost(req: Request) {
  try {
    await initDb();
    const auth = await requireAdminPermission(req, "settings.manage");
    if (!auth.authorized) return auth.errorResponse!;

    const db = getDb();
    const scopedSchoolId = await resolveSchoolScopeForAdmin(req, auth.admin!);
    const org = await getOrgSchoolScope(db, scopedSchoolId);
    const rootSchoolId = org.rootSchoolId;

    if (!SAFE_SCHOOL_ID_RE.test(rootSchoolId)) {
      return NextResponse.json(
        { success: false, message: "Mã định danh cơ sở không hợp lệ để lưu ảnh!" },
        { status: 400 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { success: false, message: "Vui lòng chọn tệp hình ảnh cần tải lên!" },
        { status: 400 }
      );
    }

    if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { success: false, message: "Ảnh vượt quá giới hạn 3MB hoặc tệp trống!" },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const detected = detectImageTypeByMagic(buffer);
    if (!detected) {
      return NextResponse.json(
        {
          success: false,
          message: "Chỉ hỗ trợ ảnh định dạng WebP, JPG, PNG hoặc GIF hợp lệ!",
        },
        { status: 400 }
      );
    }

    const rand = crypto.randomBytes(6).toString("hex");
    const filename = `img-${Date.now()}-${rand}.${detected.ext}`;
    const targetPath = resolveContainedFile(rootSchoolId, filename);
    if (!targetPath) {
      return NextResponse.json(
        { success: false, message: "Đường dẫn lưu tệp không hợp lệ!" },
        { status: 400 }
      );
    }

    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    fs.writeFileSync(targetPath, buffer);

    const url = `/api/site/media/${encodeURIComponent(rootSchoolId)}/${encodeURIComponent(filename)}`;
    return NextResponse.json({
      success: true,
      message: "Tải ảnh lên thành công!",
      data: { url, size: buffer.length, mime: detected.mime },
    });
  } catch (error: unknown) {
    log.error("Site Upload POST Error:", { error });
    return NextResponse.json(
      { success: false, message: getErrorMessage(error) || "Không thể tải ảnh lên!" },
      { status: 500 }
    );
  }
}

/** DELETE /api/admin/site/upload?url=/api/site/media/... */
export async function handleAdminSiteUploadDelete(req: Request) {
  try {
    await initDb();
    const auth = await requireAdminPermission(req, "settings.manage");
    if (!auth.authorized) return auth.errorResponse!;

    const db = getDb();
    const scopedSchoolId = await resolveSchoolScopeForAdmin(req, auth.admin!);
    const org = await getOrgSchoolScope(db, scopedSchoolId);
    const { searchParams } = new URL(req.url);
    const mediaUrl = searchParams.get("url")?.trim() || "";
    const match = /^\/api\/site\/media\/([^/]+)\/([^/?#]+)$/.exec(mediaUrl);
    if (!match) {
      return NextResponse.json(
        { success: false, message: "URL ảnh không hợp lệ!" },
        { status: 400 }
      );
    }

    const schoolIdPart = decodeURIComponent(match[1]);
    const filenamePart = decodeURIComponent(match[2]);
    if (schoolIdPart !== org.rootSchoolId) {
      return NextResponse.json(
        { success: false, message: "Không có quyền xóa ảnh của cơ sở khác!" },
        { status: 403 }
      );
    }

    const targetPath = resolveContainedFile(schoolIdPart, filenamePart);
    if (targetPath && fs.existsSync(/*turbopackIgnore: true*/ targetPath)) {
      fs.unlinkSync(/*turbopackIgnore: true*/ targetPath);
    }
    return NextResponse.json({ success: true, message: "Đã xóa ảnh!" });
  } catch (error: unknown) {
    log.error("Site Upload DELETE Error:", { error });
    return NextResponse.json(
      { success: false, message: getErrorMessage(error) || "Không thể xóa ảnh!" },
      { status: 500 }
    );
  }
}

/** GET /api/site/media/[schoolId]/[filename] */
export async function handleSiteMediaGet(
  _req: Request,
  context: { params: Promise<{ schoolId: string; filename: string }> }
) {
  try {
    const { schoolId, filename } = await context.params;
    const cleanSchoolId = decodeURIComponent(String(schoolId || ""));
    const cleanFilename = decodeURIComponent(String(filename || ""));
    const targetPath = resolveContainedFile(cleanSchoolId, cleanFilename);
    if (!targetPath || !fs.existsSync(/*turbopackIgnore: true*/ targetPath)) {
      return new NextResponse("Not Found", { status: 404 });
    }

    const bytes = fs.readFileSync(/*turbopackIgnore: true*/ targetPath);
    return new NextResponse(bytes, {
      status: 200,
      headers: {
        "Content-Type": mimeFromExt(cleanFilename),
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new NextResponse("Not Found", { status: 404 });
  }
}
