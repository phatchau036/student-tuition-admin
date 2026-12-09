/**
 * ai-chat.service.ts - Tang nghiep vu & truy cap du lieu cho endpoint tuong ung.
 *
 * Toan bo truy van SQL cua endpoint nam tai day. Cac file route handler
 * chi con lop chuyen tiep mong (nhan Request -> goi handler -> tra Response).
 *
 * Tu dong tach tu route handler trong Giai doan 2.
 */
import { NextResponse } from "next/server";
import { askAiAssistantDetailed, generateLessonReview, getAiConfig } from "@/lib/aiBrain";
import {
  classifyConfirmationReply,
  clearPendingConfirmation,
  consumePendingConfirmation,
  getPendingConfirmation,
} from "@/lib/aiConfirmGuard";
import { executeAiAdminTool } from "@/lib/aiTools";
import { findStudentInSchool } from "@/lib/aiToolsQuery";
import { extractNaturalSetZaloChatIdIntent } from "@/lib/aiZaloChatId";
import { tryHandleZaloAdminSlashCommand } from "@/lib/zaloAssistantCommands";
import {
  getAdminFromRequest,
  getTeacherFromRequest,
  resolveSchoolScopeForAdmin,
} from "@/lib/authHelper";
import { createLogger } from "@/lib/logger";
import type { DbRow } from "@/lib/types";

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

    // 2.1 Đặt lại phiên hội thoại & xóa thao tác chờ xác nhận trên Web Admin Chat
    if (action === "reset") {
      const admin = await getAdminFromRequest(req);
      if (!admin) {
        return NextResponse.json(
          { success: false, message: "Phiên đăng nhập không hợp lệ hoặc đã hết hạn!" },
          { status: 401 }
        );
      }
      const resolvedSchoolId = await resolveSchoolScopeForAdmin(
        req,
        admin,
        body.school_id ? String(body.school_id) : undefined
      );
      clearPendingConfirmation(`web:${resolvedSchoolId}:${admin.id}`);
      return NextResponse.json({ success: true });
    }

    // 3. Admin trò chuyện với Trợ lý AI (Hỏi doanh thu, công nợ, ra lệnh vận hành...)
    if (action === "chat") {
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
      const userText = String(message).trim();
      const senderName = body.sender_name ? String(body.sender_name) : admin.full_name || "Admin";
      const schoolNameHint = body.school_name ? String(body.school_name).trim() : "";
      const isOwnerOrWildcard = admin.is_owner === 1 || admin.permissions.includes("*");
      const canViewRevenue = isOwnerOrWildcard || admin.permissions.includes("revenue.reports");
      const canViewTuition = isOwnerOrWildcard || admin.permissions.includes("tuition.view");
      const authCtx = { isOwner: admin.is_owner === 1, permissions: admin.permissions };
      const sessionKey = `web:${resolvedSchoolId}:${admin.id}`;

      const config = await getAiConfig();
      const aiReady = Boolean(config.baseUrl && config.apiKey && config.isActive);

      // Xử lý xác nhận 2 bước TRƯỚC khi chạy lệnh slash hoặc fast-path để tránh giữ pending cũ xóa nhầm dữ liệu
      const pending = getPendingConfirmation(sessionKey);
      if (pending) {
        if (pending.schoolId !== resolvedSchoolId) {
          clearPendingConfirmation(sessionKey);
        } else {
          const replyKind = classifyConfirmationReply(userText);
          if (replyKind === "confirm") {
            const consumed = consumePendingConfirmation(sessionKey);
            if (consumed) {
              const execResult = await executeAiAdminTool(
                consumed.toolName,
                consumed.args as DbRow,
                consumed.schoolId,
                authCtx,
                { confirmed: true }
              );
              return NextResponse.json({
                success: true,
                answer: execResult.message,
                mutated: execResult.success,
                requires_confirmation: false,
              });
            }
          } else if (replyKind === "cancel") {
            clearPendingConfirmation(sessionKey);
            return NextResponse.json({
              success: true,
              answer:
                "❌ Đã hủy thao tác đang chờ xác nhận. Dữ liệu trung tâm vẫn được giữ nguyên ạ!",
              mutated: false,
              requires_confirmation: false,
            });
          } else {
            clearPendingConfirmation(sessionKey);
          }
        }
      }

      let slashMutated = false;
      let slashRequiresConfirm = false;
      const slashReply = await tryHandleZaloAdminSlashCommand({
        text: userText,
        schoolId: resolvedSchoolId,
        schoolName: schoolNameHint || "Trung tâm",
        aiReady,
        sessionKey,
        authCtx,
        onResetHistory: () => clearPendingConfirmation(sessionKey),
        onToolExecuted: (info) => {
          slashRequiresConfirm = info.requiresConfirmation;
          if (info.success && !info.requiresConfirmation && !info.toolName.endsWith("_query")) {
            slashMutated = true;
          }
        },
      });
      if (slashReply !== null) {
        return NextResponse.json({
          success: true,
          answer: slashReply,
          mutated: slashMutated,
          requires_confirmation: slashRequiresConfirm,
        });
      }

      const canEditStudents = isOwnerOrWildcard || admin.permissions.includes("students.edit");
      if (canEditStudents) {
        const naturalBind = extractNaturalSetZaloChatIdIntent(userText);
        if (naturalBind) {
          const matchedStudent = await findStudentInSchool(
            resolvedSchoolId,
            naturalBind.studentQuery
          );
          if (matchedStudent) {
            const bindRes = await executeAiAdminTool(
              "update_student_action",
              {
                student_name_or_code: matchedStudent.student_code || matchedStudent.name,
                zalo_chat_id: naturalBind.zaloChatId,
              } as DbRow,
              resolvedSchoolId,
              authCtx
            );
            return NextResponse.json({
              success: true,
              answer: bindRes.message,
              mutated: bindRes.success,
              requires_confirmation: false,
            });
          }
        }
      }

      const result = await askAiAssistantDetailed({
        userMessage: userText,
        history,
        schoolId: resolvedSchoolId,
        schoolName: schoolNameHint || undefined,
        senderName,
        sessionKey,
        isZalo: false,
        canViewRevenue,
        canViewTuition,
        isOwner: admin.is_owner === 1,
        permissions: admin.permissions,
      });

      return NextResponse.json({
        success: true,
        answer: result.reply,
        mutated: result.mutated,
        requires_confirmation: result.requiresConfirmation,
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
