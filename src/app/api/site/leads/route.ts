/** Thin route wrapper — nghiệp vụ & SQL nằm tại src/server/services/site-leads.service.ts. */
import { handleSiteLeadsPost } from "@/server/services/site-leads.service";

export async function POST(req: Request) {
  return handleSiteLeadsPost(req);
}
