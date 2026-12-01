/**
 * Route handler - lop chuyen tiep mong.
 * Toan bo nghiep vu & SQL nam trong services.
 */
import {
  handleReconciliationSummaryGet,
  handleReconciliationSummaryPost,
} from "@/server/services/reconciliation-summary.service";

export async function GET(req: Request) {
  return handleReconciliationSummaryGet(req);
}

export async function POST(req: Request) {
  return handleReconciliationSummaryPost(req);
}
