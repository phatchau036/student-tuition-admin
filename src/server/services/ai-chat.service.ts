/**
 * ai-chat.service.ts - Tang nghiep vu & truy cap du lieu cho endpoint tuong ung.
 *
 * Toan bo truy van SQL cua endpoint nam tai day. Cac file route handler
 * chi con lop chuyen tiep mong (nhan Request -> goi handler -> tra Response).
 *
 * Tu dong tach tu route handler trong Giai doan 2.
 */
import { NextResponse } from "next/server";
import { askAiAssistant, generateLessonReview, getAiConfig } from "@/lib/aiBrain";
import {
  getAdminFromRequest,
  getTeacherFromRequest,
  resolveSchoolScopeForAdmin,
} from "@/lib/authHelper";
import { createLogger } from "@/lib/logger";

const log = createLogger("api/ai/chat");

// POST /api/ai/chat - Trợ lý AI trung tâm cho Admin & Giáo viên
export async function handleAiChatPost(req: Request) {
  try {
    const body = await req.json();
    const {
      action = "chat",
      message,
      history = [],
      student_name,
      subject_name,
      rating = 5,
      keywords = "",
      class_name,
    } = body;

    // 1. Kiểm tra trạng thái cấu hình AI (Admin hoặc Giáo viên)
    if (action === "status") {
      const admin = await getAdminFromRequest(req);
      const teacher = admin ? null : await getTeacherFromRequest(req);
      if (!admin && !teacher) {
        return NextResponse.json(
          { success: false, message: "Phiên đăng nhập không hợp lệ hoặc đã hết hạn!" },
          { status: 401 }
        );
      }
      const config = await getAiConfig();
      return NextResponse.json({
        success: true,
        is_ready: Boolean(config.baseUrl && config.apiKey && config.isActive),
        is_active: config.isActive,
        model: config.model || "gemini-3.8-flash",
      });
    }

    // 2. Giáo viên / Admin yêu cầu AI Gợi ý nhận xét buổi học & bài tập về nhà
    if (action === "suggest_feedback") {
      const admin = await getAdminFromRequest(req);
      const teacher = admin ? null : await getTeacherFromRequest(req);
      if (!admin && !teacher) {
        return NextResponse.json(
          { success: false, message: "Phiên đăng nhập không hợp lệ hoặc đã hết hạn!" },
          { status: 401 }
        );
      }

      if (!student_name) {
        return NextResponse.json(
          { success: false, message: "Thiếu tên học sinh để gợi ý nhận xét!" },
          { status: 400 }
        );
      }

      const result = await generateLessonReview({
        studentName: String(student_name),
        subjectName: subject_name ? String(subject_name) : undefined,
        rating: Number(rating) || 5,
        keywords: keywords ? String(keywords) : undefined,
        className: class_name ? String(class_name) : undefined,
      });

      return NextResponse.json(result);
    }

    // 3. Admin trò chuyện với Trợ lý AI (Hỏi doanh thu, công nợ, cách dùng phần mềm...)
    if (action === "chat") {
      // Bắt buộc đăng nhập Admin và giới hạn dữ liệu theo đúng quyền & cơ sở
      const admin = await getAdminFromRequest(req);
      if (!admin) {
        return NextResponse.json(
          { success: false, message: "Phiên đăng nhập không hợp lệ hoặc đã hết hạn!" },
          { status: 401 }
        );
      }

      if (!message || !String(message).trim()) {
        return NextResponse.json(
          { success: false, message: "Tin nhắn không được để trống!" },
          { status: 400 }
        );
      }

      const resolvedSchoolId = await resolveSchoolScopeForAdmin(
        req,
        admin,
        body.school_id ? String(body.school_id) : undefined
      );
      const senderName = body.sender_name ? String(body.sender_name) : admin.full_name || "Admin";
      const isOwnerOrWildcard = admin.is_owner === 1 || admin.permissions.includes("*");
      const canViewRevenue = isOwnerOrWildcard || admin.permissions.includes("revenue.reports");
      const canViewTuition = isOwnerOrWildcard || admin.permissions.includes("tuition.view");

      const answer = await askAiAssistant({
        userMessage: String(message).trim(),
        history,
        schoolId: resolvedSchoolId,
        senderName,
        isZalo: false,
        canViewRevenue,
        canViewTuition,
        isOwner: admin.is_owner === 1,
        permissions: admin.permissions,
      });

      return NextResponse.json({
        success: true,
        answer,
      });
    }

    return NextResponse.json(
      { success: false, message: "Hành động không hợp lệ!" },
      { status: 400 }
    );
  } catch (error: unknown) {
    log.error("AI Chat API Error:", { error: error });
    return NextResponse.json(
      { success: false, message: "Tính năng này hiện chưa được hỗ trợ." },
      { status: 500 }
    );
  }
}
