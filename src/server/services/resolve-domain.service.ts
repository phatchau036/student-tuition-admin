/**
 * resolve-domain.service.ts — Phân giải Tên Miền (Host) sang Cơ sở & xác thực Caddy On-Demand TLS.
 */
import { NextResponse } from "next/server";
import { getDb, initDb } from "@/lib/db";
import {
  getOrgSchoolScope,
  isRootPortalHost,
  normalizeDomainHost,
  resolveSchoolIdByHost,
} from "@/lib/authHelper";
import { getErrorMessage } from "@/lib/errors";

// GET /api/resolve-domain
// - Nếu có `?ask=<domain>` (Caddy On-Demand TLS): trả 200 nếu là domain gốc hoặc đã đăng ký trong DB, ngược lại 404.
// - Bình thường: trả thông tin cơ sở khớp với Host hiện tại.
export async function handleResolveDomainGet(req: Request) {
  try {
    await initDb();
    const db = getDb();
    const { searchParams } = new URL(req.url);

    const askDomain = searchParams.get("ask")?.trim() || "";
    if (askDomain) {
      const cleanAsk = normalizeDomainHost(askDomain);
      if (!cleanAsk) {
        return NextResponse.json({ success: false, allowed: false }, { status: 404 });
      }
      if (isRootPortalHost(cleanAsk)) {
        return NextResponse.json({ success: true, allowed: true, root: true });
      }
      const matchedId = await resolveSchoolIdByHost(cleanAsk);
      if (matchedId) {
        return NextResponse.json({ success: true, allowed: true, school_id: matchedId });
      }
      return NextResponse.json({ success: false, allowed: false }, { status: 404 });
    }

    const forwardedHost = req.headers.get("x-forwarded-host");
    const rawHost = forwardedHost || req.headers.get("host") || "";
    const cleanHost = normalizeDomainHost(rawHost);

    if (!cleanHost || isRootPortalHost(cleanHost)) {
      return NextResponse.json({
        success: true,
        matched: false,
        is_root_host: true,
        host: cleanHost,
        school: null,
      });
    }

    const schoolId = await resolveSchoolIdByHost(cleanHost);
    if (schoolId) {
      const org = await getOrgSchoolScope(db, schoolId);
      const schoolRes = await db.execute({
        sql: `SELECT id, name, code, domain, subdomain, address, phone, parent_school_id,
                     COALESCE(website_enabled, 0) as website_enabled
              FROM schools WHERE id = ? LIMIT 1`,
        args: [schoolId],
      });

      if (schoolRes.rows.length > 0) {
        const row = schoolRes.rows[0];
        const rootRes =
          org.rootSchoolId !== schoolId
            ? await db.execute({
                sql: "SELECT COALESCE(website_enabled, 0) as website_enabled FROM schools WHERE id = ? LIMIT 1",
                args: [org.rootSchoolId],
              })
            : null;
        const websiteEnabled =
          Number(row.website_enabled || 0) === 1 ||
          Number(rootRes?.rows[0]?.website_enabled || 0) === 1;

        return NextResponse.json({
          success: true,
          matched: true,
          is_root_host: false,
          host: cleanHost,
          root_school_id: org.rootSchoolId,
          org_branch_count: org.schoolIds.length,
          website_enabled: websiteEnabled,
          site_slug: String(row.subdomain || row.code || row.id).toLowerCase(),
          school: row,
        });
      }
    }

    return NextResponse.json({
      success: true,
      matched: false,
      is_root_host: false,
      host: cleanHost,
      school: null,
    });
  } catch (error: unknown) {
    return NextResponse.json(
      { success: false, message: getErrorMessage(error) || "Lỗi khi phân giải tên miền" },
      { status: 500 }
    );
  }
}
