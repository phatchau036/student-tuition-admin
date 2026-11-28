/**
 * feedbacks-system.service.ts - Tang nghiep vu & truy cap du lieu cho endpoint tuong ung.
 *
 * Toan bo truy van SQL cua endpoint nam tai day. Cac file route handler
 * chi con lop chuyen tiep mong (nhan Request -> goi handler -> tra Response).
 *
 * Tu dong tach tu route handler trong Giai doan 2.
 */
import { NextResponse } from "next/server";
import { getDb, initDb } from "@/lib/db";
import { createLogger } from "@/lib/logger";
import {
  getSystemAdminFromRequest,
  requireAdminPermission,
  resolveSchoolScopeForAdmin,
} from "@/lib/authHelper";

const log = createLogger("api/feedbacks/system");

export async function handleFeedbacksSystemGet(req: Request) {
  try {
    await initDb();
    const db = getDb();
    const { searchParams } = new URL(req.url);

    // 1. Super Admin (/he-thong): xem toàn bộ và đầy đủ thông tin nội bộ TpTeam
    const sysAdmin = await getSystemAdminFromRequest(req);
    if (sysAdmin) {
      const schoolId = searchParams.get("school_id") || "";
      let sql = "SELECT * FROM system_feedbacks";
      const args: (string | number | null)[] = [];
      if (schoolId) {
        sql += " WHERE school_id = ?";
        args.push(schoolId);
      }
      sql += " ORDER BY created_at DESC";

      const res = await db.execute({ sql, args });
      return NextResponse.json({
        success: true,
        data: res.rows.map((r) => ({
          id: String(r.id),
          school_id: String(r.school_id),
          school_name: String(r.school_name || ""),
          school_code: String(r.school_code || ""),
          sender_name: String(r.sender_name || ""),
          sender_contact: String(r.sender_contact || ""),
          category: String(r.category || "feature_request"),
          priority: String(r.priority || "medium"),
          title: String(r.title || ""),
          content: String(r.content || ""),
          status: String(r.status || "pending"),
          admin_reply: String(r.admin_reply || ""),
          images_json: String(r.images_json || "[]"),
          images: (() => {
            try {
              const arr = JSON.parse(String(r.images_json || "[]"));
              return Array.isArray(arr) ? arr : [];
            } catch {
              return [];
            }
          })(),
          assignee_id: r.assignee_id ? String(r.assignee_id) : undefined,
          assignee_name: r.assignee_name ? String(r.assignee_name) : undefined,
          assigned_at: r.assigned_at ? String(r.assigned_at) : undefined,
          completed_at: r.completed_at ? String(r.completed_at) : undefined,
          completed_by: r.completed_by ? String(r.completed_by) : undefined,
          created_at: String(r.created_at || ""),
        })),
      });
    }

    // 2. Admin cơ sở (/admin): bắt buộc quyền settings.manage, chỉ xem ticket của cơ sở mình
    // và TUYỆT ĐỐI ẨN mọi trường nội bộ TpTeam (Strict Backoffice Rule).
    const auth = await requireAdminPermission(req, "settings.manage");
    if (!auth.authorized) return auth.errorResponse!;

    const scopedSchoolId = await resolveSchoolScopeForAdmin(req, auth.admin!);
    const res = await db.execute({
      sql: "SELECT * FROM system_feedbacks WHERE school_id = ? ORDER BY created_at DESC",
      args: [scopedSchoolId],
    });

    return NextResponse.json({
      success: true,
      data: res.rows.map((r) => ({
        id: String(r.id),
        school_id: String(r.school_id),
        school_name: String(r.school_name || ""),
        school_code: String(r.school_code || ""),
        sender_name: String(r.sender_name || ""),
        sender_contact: String(r.sender_contact || ""),
        category: String(r.category || "feature_request"),
        priority: String(r.priority || "medium"),
        title: String(r.title || ""),
        content: String(r.content || ""),
        status: String(r.status || "pending"),
        admin_reply: String(r.admin_reply || ""),
        images_json: String(r.images_json || "[]"),
        images: (() => {
          try {
            const arr = JSON.parse(String(r.images_json || "[]"));
            return Array.isArray(arr) ? arr : [];
          } catch {
            return [];
          }
        })(),
        created_at: String(r.created_at || ""),
      })),
    });
  } catch (error: unknown) {
    log.error("System Feedback GET Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Lỗi máy chủ" },
      { status: 500 }
    );
  }
}

export async function handleFeedbacksSystemPost(req: Request) {
  try {
    await initDb();
    const auth = await requireAdminPermission(req, "settings.manage");
    if (!auth.authorized) return auth.errorResponse!;
    const db = getDb();
    const body = await req.json();

    const {
      school_id,
      school_name = "",
      school_code = "",
      sender_name = "",
      sender_contact = "",
      category = "feature_request",
      priority = "medium",
      title = "",
      content = "",
      images = [],
      images_json,
    } = body;

    if (!String(content).trim() || !String(title).trim()) {
      return NextResponse.json(
        { success: false, message: "Vui lòng nhập tiêu đề và nội dung góp ý!" },
        { status: 400 }
      );
    }

    const scopedSchoolId = await resolveSchoolScopeForAdmin(req, auth.admin!, school_id);
    const finalImagesJson =
      typeof images_json === "string"
        ? images_json
        : JSON.stringify(Array.isArray(images) ? images : []);

    const id = `sfb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    await db.execute({
      sql: `INSERT INTO system_feedbacks (
              id, school_id, school_name, school_code,
              sender_name, sender_contact, category, priority,
              title, content, status, images_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
      args: [
        id,
        scopedSchoolId,
        String(school_name).trim(),
        String(school_code).trim(),
        String(sender_name).trim(),
        String(sender_contact).trim(),
        category,
        priority,
        String(title).trim(),
        String(content).trim(),
        finalImagesJson,
      ],
    });

    return NextResponse.json({
      success: true,
      message:
        "Góp ý đã được gửi đến đội ngũ phát triển TpTeam thành công! Chúng tôi sẽ xem xét và phản hồi sớm nhất.",
      data: { id },
    });
  } catch (error: unknown) {
    log.error("System Feedback POST Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Lỗi máy chủ" },
      { status: 500 }
    );
  }
}

export async function handleFeedbacksSystemPatch(req: Request) {
  try {
    await initDb();
    // Chỉ Super Admin (/he-thong) mới có quyền phân công, xử lý & phản hồi system feedbacks
    const sysAdmin = await getSystemAdminFromRequest(req);
    if (!sysAdmin) {
      return NextResponse.json(
        { success: false, message: "Chỉ Quản trị hệ thống mới có quyền xử lý góp ý này!" },
        { status: 401 }
      );
    }

    const db = getDb();
    const body = await req.json();
    const { id, status, admin_reply, action, assignee_id, assignee_name, completed_by } = body;

    if (!id) {
      return NextResponse.json(
        { success: false, message: "Thiếu mã phản hồi (id)" },
        { status: 400 }
      );
    }

    // 1. Nhận nhiệm vụ (Assign task)
    if (action === "assign") {
      if (!assignee_name || !String(assignee_name).trim()) {
        return NextResponse.json(
          { success: false, message: "Vui lòng chọn người nhận việc!" },
          { status: 400 }
        );
      }
      const nowStr = new Date().toISOString();
      await db.execute({
        sql: `UPDATE system_feedbacks 
              SET status = 'in_progress',
                  assignee_id = ?,
                  assignee_name = ?,
                  assigned_at = ?
              WHERE id = ?`,
        args: [assignee_id || null, String(assignee_name).trim(), nowStr, id],
      });
      return NextResponse.json({
        success: true,
        message: `Đã giao nhiệm vụ cho "${String(assignee_name).trim()}"! Trạng thái: Đang làm.`,
      });
    }

    // 2. Hủy nhận nhiệm vụ (Trả về Chưa làm)
    if (action === "unassign") {
      await db.execute({
        sql: `UPDATE system_feedbacks 
              SET status = 'pending',
                  assignee_id = NULL,
                  assignee_name = NULL,
                  assigned_at = NULL
              WHERE id = ?`,
        args: [id],
      });
      return NextResponse.json({
        success: true,
        message: "Đã hủy nhận nhiệm vụ, đưa về mục Chưa làm!",
      });
    }

    // 3. Đánh dấu làm xong (Complete task)
    if (action === "complete") {
      const nowStr = new Date().toISOString();
      await db.execute({
        sql: `UPDATE system_feedbacks 
              SET status = 'completed',
                  completed_at = ?,
                  completed_by = COALESCE(?, assignee_name),
                  admin_reply = CASE WHEN ? != '' THEN ? ELSE admin_reply END
              WHERE id = ?`,
        args: [
          nowStr,
          completed_by || null,
          admin_reply ? String(admin_reply).trim() : "",
          admin_reply ? String(admin_reply).trim() : "",
          id,
        ],
      });
      return NextResponse.json({
        success: true,
        message: "Tuyệt vời! Đã đánh dấu hoàn thành nhiệm vụ này!",
      });
    }

    // 4. Mở lại nhiệm vụ (Reopen)
    if (action === "reopen") {
      await db.execute({
        sql: `UPDATE system_feedbacks 
              SET status = 'in_progress',
                  completed_at = NULL,
                  completed_by = NULL
              WHERE id = ?`,
        args: [id],
      });
      return NextResponse.json({
        success: true,
        message: "Đã mở lại nhiệm vụ sang trạng thái Đang làm!",
      });
    }

    // 5. Cập nhật thông thường (Status + Reply)
    await db.execute({
      sql: `UPDATE system_feedbacks 
            SET status = COALESCE(?, status),
                admin_reply = COALESCE(?, admin_reply)
            WHERE id = ?`,
      args: [status || null, admin_reply !== undefined ? admin_reply : null, id],
    });

    return NextResponse.json({
      success: true,
      message: "Cập nhật trạng thái góp ý cho cơ sở thành công!",
    });
  } catch (error: unknown) {
    log.error("System Feedback PATCH Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Lỗi máy chủ" },
      { status: 500 }
    );
  }
}
