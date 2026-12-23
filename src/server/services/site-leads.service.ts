/**
 * site-leads.service.ts — Tiếp nhận đăng ký học thử / tư vấn từ Website công khai
 * và tự động gửi chuông cảnh báo về Zalo Bot của trung tâm.
 */
import { NextResponse } from "next/server";
import { getDb, initDb } from "@/lib/db";
import { getOrgSchoolScope, isRootPortalHost, resolveSchoolIdByHost } from "@/lib/authHelper";
import { clientIpFromHeaders } from "@/lib/localhostGuard";
import { notifyAdminViaZaloBot } from "@/lib/zaloBot";
import { createLogger } from "@/lib/logger";
import { getErrorMessage } from "@/lib/errors";
import { resolveSchoolIdBySiteSlug } from "@/server/services/site-public.service";

const log = createLogger("api/site/leads");

const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_PER_IP = 6;
const leadRateMap = new Map<string, number[]>();

function checkLeadRateLimit(ip: string): boolean {
  const key = ip || "local";
  const now = Date.now();
  const recent = (leadRateMap.get(key) || []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (recent.length >= RATE_MAX_PER_IP) {
    leadRateMap.set(key, recent);
    return false;
  }
  recent.push(now);
  leadRateMap.set(key, recent);
  return true;
}

export async function handleSiteLeadsPost(req: Request) {
  try {
    await initDb();
    const db = getDb();
    const clientIp = clientIpFromHeaders(req.headers) || "direct";
    if (!checkLeadRateLimit(clientIp)) {
      return NextResponse.json(
        {
          success: false,
          message: "Bạn vừa gửi quá nhiều yêu cầu liên tiếp. Vui lòng thử lại sau vài phút!",
        },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parentName = String(body.parent_name || "").trim();
    const studentName = String(body.student_name || "").trim();
    const phone = String(body.phone || "").trim();
    const programInterest = String(body.program_interest || "").trim();
    const note = String(body.note || "").trim();
    const requestedBranchId = String(body.branch_school_id || "").trim();
    const requestedSchoolId = String(body.school_id || "").trim();
    const requestedSlug = String(body.site_slug || "").trim();

    if (!parentName || parentName.length < 2) {
      return NextResponse.json(
        { success: false, message: "Vui lòng nhập họ tên phụ huynh hoặc người liên hệ!" },
        { status: 400 }
      );
    }
    const cleanDigits = phone.replace(/\D/g, "");
    if (cleanDigits.length < 8 || cleanDigits.length > 15) {
      return NextResponse.json(
        { success: false, message: "Vui lòng nhập số điện thoại liên hệ hợp lệ!" },
        { status: 400 }
      );
    }

    const rawHost = req.headers.get("x-forwarded-host") || req.headers.get("host") || "";
    let targetSchoolId: string | null = null;
    if (!isRootPortalHost(rawHost)) {
      targetSchoolId = await resolveSchoolIdByHost(rawHost);
    }
    if (!targetSchoolId && requestedSlug) {
      targetSchoolId = await resolveSchoolIdBySiteSlug(requestedSlug);
    }
    if (!targetSchoolId && requestedSchoolId) {
      const checkRes = await db.execute({
        sql: "SELECT id FROM schools WHERE id = ? LIMIT 1",
        args: [requestedSchoolId],
      });
      if (checkRes.rows.length > 0) targetSchoolId = String(checkRes.rows[0].id);
    }

    if (!targetSchoolId) {
      return NextResponse.json(
        { success: false, message: "Không xác định được trung tâm tiếp nhận đăng ký!" },
        { status: 400 }
      );
    }

    const org = await getOrgSchoolScope(db, targetSchoolId);
    const rootSchoolId = org.rootSchoolId;
    const orgPlaceholders = org.schoolIds.map(() => "?").join(",");
    const [enabledRes, profRes] = await Promise.all([
      db.execute({
        sql: `SELECT MAX(COALESCE(website_enabled, 0)) as enabled FROM schools WHERE id IN (${orgPlaceholders})`,
        args: org.schoolIds,
      }),
      db.execute({
        sql: "SELECT COALESCE(show_trial_form, 1) as show_trial_form FROM school_site_profiles WHERE school_id = ? LIMIT 1",
        args: [rootSchoolId],
      }),
    ]);
    const isWebsiteOn = Number(enabledRes.rows[0]?.enabled || 0) === 1;
    const isFormOn = profRes.rows[0] ? Number(profRes.rows[0].show_trial_form ?? 1) === 1 : true;
    if (!isWebsiteOn || !isFormOn) {
      return NextResponse.json(
        {
          success: false,
          message: "Biểu mẫu đăng ký học thử trực tuyến của trung tâm hiện đang tạm đóng!",
        },
        { status: 403 }
      );
    }

    const validBranchId =
      requestedBranchId && org.schoolIds.includes(requestedBranchId)
        ? requestedBranchId
        : rootSchoolId;

    const leadId = `lead-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    await db.execute({
      sql: `INSERT INTO school_leads (
              id, school_id, branch_school_id, parent_name, student_name,
              phone, program_interest, note, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'new')`,
      args: [
        leadId,
        rootSchoolId,
        validBranchId,
        parentName.slice(0, 120),
        studentName.slice(0, 120),
        phone.slice(0, 30),
        programInterest.slice(0, 160),
        note.slice(0, 600),
      ],
    });

    // Tự động bắn thông báo Zalo về Admin trung tâm (chạy an toàn, không làm lỗi form nếu chưa cấu hình Bot)
    try {
      const branchRes = await db.execute({
        sql: "SELECT name FROM schools WHERE id = ? LIMIT 1",
        args: [validBranchId],
      });
      const branchName = branchRes.rows[0]?.name ? String(branchRes.rows[0].name) : "";
      const lines = [
        "🎓 ĐĂNG KÝ HỌC THỬ / TƯ VẤN MỚI TỪ WEBSITE",
        `• Phụ huynh: ${parentName}`,
        `• SĐT: ${phone}`,
        studentName ? `• Học viên: ${studentName}` : "",
        programInterest ? `• Chương trình quan tâm: ${programInterest}` : "",
        branchName ? `• Cơ sở: ${branchName}` : "",
        note ? `• Ghi chú: ${note}` : "",
      ].filter(Boolean);
      const sent = await notifyAdminViaZaloBot(lines.join("\n"), undefined, validBranchId);
      if (!sent && validBranchId !== rootSchoolId) {
        await notifyAdminViaZaloBot(lines.join("\n"), undefined, rootSchoolId);
      }
    } catch (err) {
      log.debug("Bỏ qua thông báo Zalo lead (chưa cấu hình hoặc lỗi mạng)", { error: err });
    }

    return NextResponse.json({
      success: true,
      message: "Cảm ơn bạn đã đăng ký! Trung tâm sẽ liên hệ tư vấn trong thời gian sớm nhất.",
      data: { id: leadId },
    });
  } catch (error: unknown) {
    log.error("Site Leads POST Error:", { error });
    return NextResponse.json(
      { success: false, message: getErrorMessage(error) || "Không thể gửi đăng ký lúc này!" },
      { status: 500 }
    );
  }
}
