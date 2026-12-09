/**
 * feedbacks-parent.service.ts - Tang nghiep vu & truy cap du lieu cho endpoint tuong ung.
 *
 * Toan bo truy van SQL cua endpoint nam tai day. Cac file route handler
 * chi con lop chuyen tiep mong (nhan Request -> goi handler -> tra Response).
 *
 * Tu dong tach tu route handler trong Giai doan 2.
 */
import { NextResponse } from "next/server";
import { getDb, initDb } from "@/lib/db";
import { notifyAdminViaZaloBot } from "@/lib/zaloBot";
import { createLogger } from "@/lib/logger";
import {
  assertEntityInAdminScope,
  getParentFromRequest,
  requireAdminPermission,
  resolveSchoolIdByHost,
  resolveSchoolScopeForAdmin,
} from "@/lib/authHelper";

const log = createLogger("api/feedbacks/parent");

export async function handleFeedbacksParentGet(req: Request) {
  try {
    await initDb();
    const auth = await requireAdminPermission(req, "settings.manage");
    if (!auth.authorized) return auth.errorResponse!;
    const db = getDb();
    const schoolId = await resolveSchoolScopeForAdmin(req, auth.admin!);

    const res = await db.execute({
      sql: "SELECT * FROM parent_feedbacks WHERE school_id = ? ORDER BY created_at DESC",
      args: [schoolId],
    });
    return NextResponse.json({
      success: true,
      data: res.rows.map((r) => ({
        id: String(r.id),
        school_id: String(r.school_id || "school-default"),
        student_name: String(r.student_name || ""),
        parent_name: String(r.parent_name || ""),
        parent_phone: String(r.parent_phone || ""),
        category: String(r.category || "teaching"),
        rating: Number(r.rating || 5),
        content: String(r.content || ""),
        status: String(r.status || "pending"),
        response_note: String(r.response_note || ""),
        created_at: String(r.created_at || ""),
      })),
    });
  } catch (error: unknown) {
    log.error("Parent Feedback GET Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Lỗi máy chủ" },
      { status: 500 }
    );
  }
}

export async function handleFeedbacksParentPost(req: Request) {
  try {
    await initDb();
    const parent = await getParentFromRequest(req);
    if (!parent) {
      return NextResponse.json(
        {
          success: false,
          message: "Vui lòng đăng nhập Cổng Phụ Huynh bằng SĐT trước khi gửi góp ý!",
        },
        { status: 401 }
      );
    }

    const db = getDb();
    const body = await req.json();

    const {
      student_id = "",
      student_name = "",
      parent_name = "",
      parent_phone = "",
      category = "teaching",
      rating = 5,
      content = "",
    } = body;

    if (!String(content).trim()) {
      return NextResponse.json(
        { success: false, message: "Vui lòng nhập nội dung góp ý!" },
        { status: 400 }
      );
    }

    const rawHost = req.headers.get("x-forwarded-host") || req.headers.get("host") || "";
    const domainSchoolId = await resolveSchoolIdByHost(rawHost);
    let targetSchoolId = domainSchoolId || parent.school_id || "school-default";
    if (!domainSchoolId && student_id && parent.student_ids.includes(String(student_id))) {
      const childRes = await db.execute({
        sql: "SELECT school_id FROM students WHERE id = ? LIMIT 1",
        args: [String(student_id)],
      });
      if (childRes.rows[0]?.school_id) {
        targetSchoolId = String(childRes.rows[0].school_id);
      }
    }

    const id = `pfb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    await db.execute({
      sql: `INSERT INTO parent_feedbacks (
              id, school_id, student_name, parent_name, parent_phone,
              category, rating, content, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      args: [
        id,
        targetSchoolId,
        String(student_name).trim(),
        String(parent_name).trim(),
        String(parent_phone).trim(),
        category,
        Number(rating) || 5,
        String(content).trim(),
      ],
    });

    // 🔔 Bắn thông báo Zalo cho đúng cơ sở nhận góp ý
    const starStr = "⭐".repeat(Math.min(5, Math.max(1, Number(rating) || 5)));
    const msgForAdmin = `💬 [GÓP Ý MỚI TỪ PHỤ HUYNH]
• Phụ huynh: ${String(parent_name).trim() || "Phụ huynh"} (SĐT: ${String(parent_phone).trim() || "—"})
• Học sinh: ${String(student_name).trim() || "—"}
• Đánh giá: ${starStr} (Danh mục: ${category})
• Nội dung: "${String(content).trim()}"`;

    notifyAdminViaZaloBot(msgForAdmin, "parent_feedback", targetSchoolId).catch(() => {});

    return NextResponse.json({
      success: true,
      message:
        "Cảm ơn quý phụ huynh đã gửi ý kiến đóng góp! Trung tâm sẽ ghi nhận và cải thiện dịch vụ.",
      data: { id },
    });
  } catch (error: unknown) {
    log.error("Parent Feedback POST Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Lỗi máy chủ" },
      { status: 500 }
    );
  }
}

export async function handleFeedbacksParentPatch(req: Request) {
  try {
    await initDb();
    const auth = await requireAdminPermission(req, "settings.manage");
    if (!auth.authorized) return auth.errorResponse!;
    const db = getDb();
    const body = await req.json();
    const { id, status, response_note } = body;

    if (!id) {
      return NextResponse.json(
        { success: false, message: "Thiếu mã phản hồi (id)" },
        { status: 400 }
      );
    }

    const scopeCheck = await assertEntityInAdminScope("parent_feedbacks", String(id), auth.admin!);
    if (!scopeCheck.ok) return scopeCheck.errorResponse;

    await db.execute({
      sql: `UPDATE parent_feedbacks 
            SET status = COALESCE(?, status),
                response_note = COALESCE(?, response_note)
            WHERE id = ?`,
      args: [status || null, response_note !== undefined ? response_note : null, id],
    });

    return NextResponse.json({
      success: true,
      message: "Cập nhật trạng thái góp ý thành công!",
    });
  } catch (error: unknown) {
    log.error("Parent Feedback PATCH Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Lỗi máy chủ" },
      { status: 500 }
    );
  }
}
