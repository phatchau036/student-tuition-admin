/** Thin route wrapper — upload/xóa ảnh tại src/server/services/site-media.service.ts. */
import {
  handleAdminSiteUploadDelete,
  handleAdminSiteUploadPost,
} from "@/server/services/site-media.service";

export async function POST(req: Request) {
  return handleAdminSiteUploadPost(req);
}

export async function DELETE(req: Request) {
  return handleAdminSiteUploadDelete(req);
}
