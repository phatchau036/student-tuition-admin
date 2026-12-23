/** Thin route wrapper — nghiệp vụ & SQL nằm tại src/server/services/site-public.service.ts. */
import { handleSitePublicGet } from "@/server/services/site-public.service";

export async function GET(req: Request) {
  return handleSitePublicGet(req);
}
