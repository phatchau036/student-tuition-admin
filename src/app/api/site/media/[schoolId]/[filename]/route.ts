/** Thin route wrapper — đọc tệp ảnh cục bộ tại src/server/services/site-media.service.ts. */
import { handleSiteMediaGet } from "@/server/services/site-media.service";

export async function GET(
  req: Request,
  context: { params: Promise<{ schoolId: string; filename: string }> }
) {
  return handleSiteMediaGet(req, context);
}
