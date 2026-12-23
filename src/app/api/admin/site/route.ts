/** Thin route wrapper — nghiệp vụ & SQL nằm tại src/server/services/admin-site.service.ts. */
import { handleAdminSiteGet, handleAdminSitePost } from "@/server/services/admin-site.service";

export async function GET(req: Request) {
  return handleAdminSiteGet(req);
}

export async function POST(req: Request) {
  return handleAdminSitePost(req);
}
