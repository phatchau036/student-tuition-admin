/**
 * Route handler - lop chuyen tiep mong.
 * Toan bo nghiep vu & SQL nam trong services.
 */
import {
  handleTuitionOverrideGet,
  handleTuitionOverridePost,
} from "@/server/services/tuition-override.service";

export async function GET(req: Request) {
  return handleTuitionOverrideGet(req);
}

export async function POST(req: Request) {
  return handleTuitionOverridePost(req);
}
