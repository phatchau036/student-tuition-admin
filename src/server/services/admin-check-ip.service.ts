/**
 * admin-check-ip.service.ts - Tang nghiep vu & truy cap du lieu cho endpoint tuong ung.
 *
 * Toan bo truy van SQL cua endpoint nam tai day. Cac file route handler
 * chi con lop chuyen tiep mong (nhan Request -> goi handler -> tra Response).
 *
 * Tu dong tach tu route handler trong Giai doan 2.
 */
import { NextResponse } from "next/server";
import { initDb } from "@/lib/db";
import { checkSchoolIpAccess, getAdminFromRequest, resolveSchoolIdByHost } from "@/lib/authHelper";
import { createLogger } from "@/lib/logger";

const log = createLogger("api/admin/check-ip");

export async function handleAdminCheckIpGet(req: Request) {
  try {
    await initDb();

    const { searchParams } = new URL(req.url);
    const querySchoolId = (searchParams.get("school_id") || "").trim();
    const rawHost = req.headers.get("x-forwarded-host") || req.headers.get("host") || "";
    const domainSchoolId = await resolveSchoolIdByHost(rawHost);

    let schoolId = querySchoolId || domainSchoolId || "";
    if (!schoolId) {
      const admin = await getAdminFromRequest(req);
      schoolId = admin?.school_id || "school-default";
    }

    const result = await checkSchoolIpAccess(req, schoolId);
    return NextResponse.json(result);
  } catch (error: unknown) {
    if ((error as { digest?: string })?.digest === "NEXT_PRERENDER_INTERRUPTED") {
      throw error;
    }
    log.error("Check IP Error:", { error: error });
    return NextResponse.json(
      { allowed: false, message: (error as Error).message || "Internal Server Error" },
      { status: 500 }
    );
  }
}
