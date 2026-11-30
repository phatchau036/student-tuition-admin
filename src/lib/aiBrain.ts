import { getDb, initDb } from "@/lib/db";
import { formatVND } from "@/lib/tuition";
import { AI_ADMIN_TOOLS, AI_TOOL_PERMISSION_MAP, executeAiAdminTool } from "@/lib/aiTools";
import { SYSTEM_FEATURE_KNOWLEDGE_BASE } from "@/lib/aiKnowledgeBase";
import {
  classifyConfirmationReply,
  clearPendingConfirmation,
  consumePendingConfirmation,
  getPendingConfirmation,
  savePendingConfirmation,
} from "@/lib/aiConfirmGuard";
import { createLogger } from "@/lib/logger";
import { isLikelyZaloChatId } from "@/lib/aiZaloChatId";
import {
  buildAiSystemPrompt,
  getVietnamDateContext,
  parseAiToolArguments,
} from "@/lib/aiSystemPrompt";
import { formatReplyForZalo } from "@/lib/zaloBotPayload";
import type { DbRow } from "@/lib/types";

const log = createLogger("lib/aiBrain");

export interface AiConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
  isActive: boolean;
}

export interface AiAssistantDetailedResult {
  reply: string;
  mutated: boolean;
  requiresConfirmation: boolean;
}

/**
 * Đọc cấu hình AI từ bảng settings trong SQLite (ưu tiên DB, fallback sang biến môi trường .env)
 */
export async function getAiConfig(): Promise<AiConfig> {
  await initDb();
  const db = getDb();

  const res = await db.execute(`
    SELECT key, value FROM settings 
    WHERE key IN ('ai_base_url', 'ai_api_key', 'ai_model', 'ai_is_active')
  `);

  let baseUrl = "";
  let apiKey = "";
  let model = "";
  let isActive = true;

  for (const r of res.rows) {
    const k = String(r.key);
    const v = String(r.value || "").trim();
    if (k === "ai_base_url") baseUrl = v;
    if (k === "ai_api_key") apiKey = v;
    if (k === "ai_model") model = v;
    if (k === "ai_is_active") isActive = v !== "0";
  }

  if (!baseUrl && process.env.AI_BASE_URL) {
    baseUrl = process.env.AI_BASE_URL.trim();
  }
  if (!apiKey && process.env.AI_API_KEY) {
    apiKey = process.env.AI_API_KEY.trim();
  }
  if (!model && process.env.AI_MODEL) {
    model = process.env.AI_MODEL.trim();
  }

  if (baseUrl.endsWith("/")) {
    baseUrl = baseUrl.slice(0, -1);
  }

  return { baseUrl, apiKey, model, isActive };
}

/**
 * Thu thập số liệu vận hành của cơ sở trong tháng hiện tại
 */
export async function getSchoolOperationalContext(
  schoolId: string,
  monthParam?: string,
  options?: { canViewRevenue?: boolean; canViewTuition?: boolean }
): Promise<string> {
  try {
    await initDb();
    const db = getDb();
    const vnDate = getVietnamDateContext();
    const currentMonth = monthParam || vnDate.currentMonth;
    const canViewRevenue = options?.canViewRevenue !== false;
    const canViewTuition = options?.canViewTuition !== false;

    // 1. Thông tin trường
    const schoolRes = await db.execute({
      sql: "SELECT name, code, phone, address FROM schools WHERE id = ? LIMIT 1",
      args: [schoolId],
    });
    const schoolName = schoolRes.rows[0]?.name
      ? String(schoolRes.rows[0].name)
      : "Trung tâm đào tạo";

    // 2. Thống kê học sinh
    const studentsRes = await db.execute({
      sql: `SELECT id, name, phone, student_code, status, level_id, tuition_package_id
            FROM students
            WHERE school_id = ? OR (? = 'school-default' AND (school_id IS NULL OR school_id = '' OR school_id = 'school-default'))`,
      args: [schoolId, schoolId],
    });

    let studyingCount = 0;
    let reservedCount = 0;
    let droppedCount = 0;

    for (const s of studentsRes.rows) {
      const st = String(s.status || "studying");
      if (st === "studying") studyingCount++;
      else if (st === "reserved") reservedCount++;
      else if (st === "dropped") droppedCount++;
    }

    // 3. Thống kê thanh toán tháng này (chỉ tải khi tài khoản có quyền tài chính)
    let paidStudentIds = new Set<string>();
    let totalRevenue = 0;
    const unpaidList: Array<{ name: string; phone: string; code?: string }> = [];

    if (canViewRevenue || canViewTuition) {
      const paymentsRes = await db.execute({
        sql: `SELECT p.student_id, p.amount
              FROM student_payments p
              JOIN students s ON s.id = p.student_id
              WHERE ? >= p.start_period AND ? <= p.end_period AND p.status = 'paid'
                AND (s.school_id = ? OR (? = 'school-default' AND (s.school_id IS NULL OR s.school_id = '' OR s.school_id = 'school-default')))`,
        args: [currentMonth, currentMonth, schoolId, schoolId],
      });
      paidStudentIds = new Set(paymentsRes.rows.map((p) => String(p.student_id)));
      for (const p of paymentsRes.rows) {
        totalRevenue += Number(p.amount || 0);
      }

      // 4. Danh sách học sinh chưa đóng tiền kỳ này
      for (const s of studentsRes.rows) {
        if (String(s.status || "studying") === "studying" && !paidStudentIds.has(String(s.id))) {
          unpaidList.push({
            name: String(s.name),
            phone: String(s.phone || ""),
            code: s.student_code ? String(s.student_code) : undefined,
          });
        }
      }
    }

    // 5. Tạo phần báo cáo tài chính theo đúng quyền của tài khoản
    let financeSection = "";
    if (!canViewRevenue && !canViewTuition) {
      financeSection = `- Tình hình học phí kỳ ${currentMonth}: Tài khoản này KHÔNG có quyền xem doanh thu/học phí. Tuyệt đối không tiết lộ hoặc suy đoán số liệu.`;
    } else {
      const financeLines = [`- Tình hình học phí kỳ ${currentMonth}:`];
      if (canViewRevenue) {
        financeLines.push(
          `  • Doanh thu đã thu được: ${formatVND(totalRevenue)} (${paidStudentIds.size} học sinh đã đóng)`
        );
      }
      if (canViewTuition) {
        financeLines.push(`  • Số học sinh chưa đóng tiền: ${unpaidList.length} em`);
        financeLines.push(
          `  • Danh sách các em chưa đóng tiền: ${unpaidList
            .slice(0, 15)
            .map(
              (u) =>
                `${u.name} (${(u.phone && !isLikelyZaloChatId(u.phone) ? u.phone : null) || u.code || "chưa có SĐT"})`
            )
            .join(", ")}${unpaidList.length > 15 ? ` và ${unpaidList.length - 15} em khác...` : ""}`
        );
      }
      financeSection = financeLines.join("\n");
    }

    // 5. Thống kê giáo viên, lớp học, trình độ & bộ môn hiện có
    const scopeFilter =
      "school_id = ? OR (? = 'school-default' AND (school_id IS NULL OR school_id = '' OR school_id = 'school-default'))";
    const [teachersRes, classesRes, levelsRes, subjectsRes, packagesRes] = await Promise.all([
      db.execute({
        sql: `SELECT name FROM teachers WHERE ${scopeFilter} AND COALESCE(is_active, 1) = 1 ORDER BY created_at ASC`,
        args: [schoolId, schoolId],
      }),
      db.execute({
        sql: `SELECT name FROM classes WHERE ${scopeFilter} AND COALESCE(status, 'active') = 'active' ORDER BY created_at ASC`,
        args: [schoolId, schoolId],
      }),
      db.execute({
        sql: `SELECT level_name FROM level_surcharges WHERE ${scopeFilter} ORDER BY sort_order ASC`,
        args: [schoolId, schoolId],
      }),
      db.execute({
        sql: `SELECT name FROM subjects WHERE ${scopeFilter} AND COALESCE(is_active, 1) = 1 ORDER BY created_at ASC`,
        args: [schoolId, schoolId],
      }),
      db.execute({
        sql: `SELECT name FROM tuition_packages WHERE ${scopeFilter} AND COALESCE(is_active, 1) = 1 ORDER BY cycle_value ASC`,
        args: [schoolId, schoolId],
      }),
    ]);

    const teacherNames = teachersRes.rows.map((r) => String(r.name || "").trim()).filter(Boolean);
    const classNames = classesRes.rows.map((r) => String(r.name || "").trim()).filter(Boolean);
    const levelNames = levelsRes.rows.map((r) => String(r.level_name || "").trim()).filter(Boolean);
    const subjectNames = subjectsRes.rows.map((r) => String(r.name || "").trim()).filter(Boolean);
    const packageNames = packagesRes.rows.map((r) => String(r.name || "").trim()).filter(Boolean);

    return `
DỮ LIỆU VẬN HÀNH THỜI GIAN THỰC CỦA CƠ SỞ (KỲ ${currentMonth}):
- Tên cơ sở: ${schoolName}
- Ngày hiện tại (VN): ${vnDate.todayDayOfWeek}, ${vnDate.todayIso} | Ngày mai: ${vnDate.tomorrowIso} | Hôm qua: ${vnDate.yesterdayIso} | Kỳ hiện tại: ${currentMonth}
- Tổng số học sinh: ${studentsRes.rows.length} em (Đang học: ${studyingCount}, Bảo lưu: ${reservedCount}, Nghỉ hẳn: ${droppedCount})
- Giáo viên (${teacherNames.length}): ${teacherNames.slice(0, 15).join(", ") || "Chưa có"}${teacherNames.length > 15 ? "..." : ""}
- Lớp học (${classNames.length}): ${classNames.slice(0, 15).join(", ") || "Chưa có"}${classNames.length > 15 ? "..." : ""}
- Trình độ hiện có: ${levelNames.join(", ") || "Chưa cài đặt"}
- Bộ môn hiện có: ${subjectNames.join(", ") || "Chưa cài đặt"}
- Gói học phí hiện có: ${packageNames.slice(0, 15).join(", ") || "Mặc định cơ sở"}
${financeSection}
`;
  } catch (err) {
    log.error("getSchoolOperationalContext error:", { error: err });
    return "Không thể tải dữ liệu thời gian thực của cơ sở.";
  }
}

export interface AskAiAssistantParams {
  userMessage: string;
  history?: Array<{ role: "user" | "assistant"; content: string }>;
  schoolId?: string;
  schoolName?: string;
  senderName?: string;
  senderChatId?: string;
  sessionKey?: string;
  isZalo?: boolean;
  canViewRevenue?: boolean;
  canViewTuition?: boolean;
  isOwner?: boolean;
  permissions?: string[];
}

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchAiCompletionWithRetry(
  url: string,
  apiKey: string,
  requestBody: DbRow
): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(requestBody),
        signal: AbortSignal.timeout(30000),
      });
      if (response.ok || (response.status !== 429 && response.status < 500) || attempt === 1) {
        return response;
      }
      log.warn("AI API transient status, retrying once", { status: response.status });
    } catch (err) {
      lastError = err;
      if (attempt === 1) throw err;
      log.warn("AI API request error, retrying once", { error: err });
    }
    await sleepMs(1200);
  }
  throw lastError instanceof Error ? lastError : new Error("AI API request failed");
}

/**
 * Trả lời câu hỏi & thực thi thao tác cho Admin kèm cờ `mutated` / `requiresConfirmation`.
 */
export async function askAiAssistantDetailed(
  params: AskAiAssistantParams
): Promise<AiAssistantDetailedResult> {
  const {
    userMessage,
    history = [],
    schoolId = "school-default",
    schoolName = "",
    senderName = "Admin",
    senderChatId = "",
    sessionKey = "",
    isZalo = false,
    canViewRevenue = true,
    canViewTuition = true,
    isOwner,
    permissions = [],
  } = params;
  const effectiveIsOwner = isOwner ?? Boolean(isZalo);
  const finalizeReply = (text: string): string => (isZalo ? formatReplyForZalo(text) : text.trim());

  if (sessionKey) {
    const pending = getPendingConfirmation(sessionKey);
    if (pending) {
      if (pending.schoolId !== schoolId) {
        clearPendingConfirmation(sessionKey);
      } else {
        const replyKind = classifyConfirmationReply(userMessage);
        if (replyKind === "confirm") {
          const consumed = consumePendingConfirmation(sessionKey);
          if (consumed) {
            const execResult = await executeAiAdminTool(
              consumed.toolName,
              consumed.args as DbRow,
              consumed.schoolId,
              { isOwner: effectiveIsOwner, permissions },
              { confirmed: true }
            );
            return {
              reply: finalizeReply(execResult.message),
              mutated: Boolean(execResult.success && !execResult.requires_confirmation),
              requiresConfirmation: Boolean(execResult.requires_confirmation),
            };
          }
        } else if (replyKind === "cancel") {
          clearPendingConfirmation(sessionKey);
          return {
            reply: finalizeReply(
              "❌ Đã hủy thao tác đang chờ xác nhận. Dữ liệu trung tâm vẫn được giữ nguyên ạ!"
            ),
            mutated: false,
            requiresConfirmation: false,
          };
        } else {
          clearPendingConfirmation(sessionKey);
        }
      }
    }
  }

  const config = await getAiConfig();
  if (!config.baseUrl || !config.apiKey || !config.isActive) {
    return {
      reply:
        "Trợ lý AI hiện chưa được bật hoặc thiếu cấu hình API Key. Anh/Chị có thể dùng các lệnh nhanh qua /menu trên Zalo.",
      mutated: false,
      requiresConfirmation: false,
    };
  }

  const operationalContext = await getSchoolOperationalContext(schoolId, undefined, {
    canViewRevenue,
    canViewTuition,
  });

  const allowedTools = AI_ADMIN_TOOLS.filter((tool) => {
    const reqPerm = AI_TOOL_PERMISSION_MAP[tool.function.name];
    if (!reqPerm) return true;
    return effectiveIsOwner || permissions.includes("*") || permissions.includes(reqPerm);
  });

  const resolvedSchoolName =
    schoolName.trim() ||
    /^- Tên cơ sở:\s*(.+)$/m.exec(operationalContext)?.[1]?.trim() ||
    "Trung tâm";

  const systemPrompt = buildAiSystemPrompt({
    schoolId,
    schoolName: resolvedSchoolName,
    senderName,
    senderChatId,
    isZalo,
    operationalContext,
    canViewRevenue,
    canViewTuition,
    knowledgeBase: SYSTEM_FEATURE_KNOWLEDGE_BASE,
  });

  const workingMessages: DbRow[] = [
    { role: "system", content: systemPrompt },
    ...history.slice(-10).map((h) => ({ role: h.role, content: h.content })),
    { role: "user", content: userMessage },
  ];

  let mutated = false;
  const executedToolSummaries: string[] = [];
  const executedActionSummaries: string[] = [];

  try {
    const url = `${config.baseUrl}/chat/completions`;
    const modelToUse = config.model || "gemini-3.8-flash";

    // Tối đa 4 vòng gọi tool liên tiếp + 1 vòng tổng hợp cuối
    for (let round = 0; round < 5; round++) {
      const allowToolsThisRound = round < 4 && allowedTools.length > 0;
      const requestBody: DbRow = {
        model: modelToUse,
        messages: workingMessages,
        temperature: 0.2,
        max_tokens: 2000,
      };
      if (allowToolsThisRound) {
        requestBody.tools = allowedTools;
        requestBody.tool_choice = "auto";
      }

      const response = await fetchAiCompletionWithRetry(url, config.apiKey, requestBody);
      if (!response.ok) {
        const errText = await response.text();
        log.error("AI API returned an error response", {
          status: response.status,
          round,
          body: errText,
        });
        if (executedToolSummaries.length > 0) {
          return {
            reply: finalizeReply(executedToolSummaries.join("\n\n")),
            mutated,
            requiresConfirmation: false,
          };
        }
        return {
          reply:
            "⚠️ Kết nối Trợ lý AI tạm thời bị gián đoạn hoặc quá tải. Anh/Chị vui lòng gửi lại sau vài giây (hoặc dùng các lệnh nhanh qua /menu luôn hoạt động tức thì).",
          mutated: false,
          requiresConfirmation: false,
        };
      }

      const data = await response.json();
      const choiceMessage = data.choices?.[0]?.message;

      if (
        allowToolsThisRound &&
        choiceMessage?.tool_calls &&
        Array.isArray(choiceMessage.tool_calls) &&
        choiceMessage.tool_calls.length > 0
      ) {
        workingMessages.push(choiceMessage);

        for (const tCall of choiceMessage.tool_calls) {
          const fnName = String(tCall.function?.name || "");
          const fnArgs = parseAiToolArguments(tCall.function?.arguments) as DbRow;

          log.debug(`[AI Agent] Round ${round} executing tool: ${fnName}`, fnArgs);
          const result = await executeAiAdminTool(fnName, fnArgs, schoolId, {
            isOwner: effectiveIsOwner,
            permissions,
          });
          if (result.requires_confirmation) {
            if (sessionKey) {
              savePendingConfirmation(sessionKey, {
                schoolId,
                toolName: fnName,
                args: (result.confirm_args as Record<string, unknown>) || fnArgs,
                summaryText: result.message,
              });
            }
            const combinedConfirm =
              executedActionSummaries.length > 0
                ? `${executedActionSummaries.join("\n\n")}\n\n${result.message}`
                : result.message;
            return {
              reply: finalizeReply(combinedConfirm),
              mutated,
              requiresConfirmation: true,
            };
          }

          if (result.success && !fnName.endsWith("_query")) {
            mutated = true;
          }

          if (result.message) {
            executedToolSummaries.push(result.message);
            if (!fnName.endsWith("_query")) {
              executedActionSummaries.push(result.message);
            }
          }

          workingMessages.push({
            role: "tool",
            tool_call_id: tCall.id,
            name: fnName,
            content: JSON.stringify(result),
          });
        }
        continue;
      }

      const content = typeof choiceMessage?.content === "string" ? choiceMessage.content : "";
      if (content.trim()) {
        return { reply: finalizeReply(content), mutated, requiresConfirmation: false };
      }
      if (executedToolSummaries.length > 0) {
        return {
          reply: finalizeReply(executedToolSummaries.join("\n\n")),
          mutated,
          requiresConfirmation: false,
        };
      }
      return {
        reply:
          "⚠️ Trợ lý AI chưa nhận được nội dung phản hồi phù hợp. Anh/Chị thử diễn đạt lại ngắn gọn hơn giúp em nhé!",
        mutated,
        requiresConfirmation: false,
      };
    }

    if (executedToolSummaries.length > 0) {
      return {
        reply: finalizeReply(executedToolSummaries.join("\n\n")),
        mutated,
        requiresConfirmation: false,
      };
    }
    return {
      reply: "Em đã hoàn tất xử lý yêu cầu của Anh/Chị ạ!",
      mutated,
      requiresConfirmation: false,
    };
  } catch (error: unknown) {
    log.error("askAiAssistant error:", { error });
    if (executedToolSummaries.length > 0) {
      return {
        reply: finalizeReply(executedToolSummaries.join("\n\n")),
        mutated,
        requiresConfirmation: false,
      };
    }
    return {
      reply:
        "⚠️ Kết nối Trợ lý AI tạm thời bị gián đoạn hoặc quá tải. Anh/Chị vui lòng gửi lại sau vài giây (hoặc dùng các lệnh nhanh qua /menu luôn hoạt động tức thì).",
      mutated: false,
      requiresConfirmation: false,
    };
  }
}

/**
 * Trả lời câu hỏi của Admin (qua Web Chat hoặc qua Zalo Bot).
 */
export async function askAiAssistant(params: AskAiAssistantParams): Promise<string> {
  const res = await askAiAssistantDetailed(params);
  return res.reply;
}

/**
 * Gợi ý nhận xét buổi học & dặn dò bài tập về nhà cho Giáo viên
 */
export async function generateLessonReview(params: {
  studentName: string;
  subjectName?: string;
  rating: number;
  keywords?: string;
  className?: string;
}): Promise<{
  success: boolean;
  teacher_notes: string;
  homework: string;
  message?: string;
}> {
  const { studentName, subjectName = "Piano", rating = 5, keywords = "", className = "" } = params;

  const config = await getAiConfig();
  if (!config.baseUrl || !config.apiKey || !config.isActive) {
    return {
      success: false,
      teacher_notes: "",
      homework: "",
      message: "Tính năng này hiện chưa được hỗ trợ",
    };
  }

  const prompt = `
Bạn là giáo viên giàu kinh nghiệm môn ${subjectName}.
Hãy soạn lời nhận xét buổi học và bài tập về nhà gửi phụ huynh cho học sinh sau:
- Tên học sinh: ${studentName}
- Bộ môn / Lớp: ${subjectName} ${className ? `(${className})` : ""}
- Đánh giá sao: ${rating}/5 sao
- Từ khóa giáo viên ghi chú nhanh: "${keywords || "chăm chỉ, tiếp thu bài tốt"}"

YÊU CẦU ĐẦU RA BẮT BUỘC DƯỚI ĐỊNH DẠNG JSON DUY NHẤT:
{
  "teacher_notes": "1-2 câu nhận xét tiến bộ ấm áp, chuẩn mực sư phạm, khích lệ bé và nêu điểm cần chú ý nếu có",
  "homework": "1 câu dặn dò bài tập về nhà cụ thể (bài số mấy, luyện bao nhiêu phút)"
}
Chỉ trả về JSON hợp lệ, không kèm văn bản giải thích.
`;

  try {
    const url = `${config.baseUrl}/chat/completions`;
    const modelToUse = config.model || "gemini-3.8-flash";

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: modelToUse,
        messages: [{ role: "user", content: prompt }],
        temperature: 0.6,
        max_tokens: 500,
      }),
    });

    if (!response.ok) {
      return {
        success: false,
        teacher_notes: "",
        homework: "",
        message: "Tính năng này hiện chưa được hỗ trợ",
      };
    }

    const data = await response.json();
    const rawContent = data.choices?.[0]?.message?.content || "";

    const cleanJsonStr = rawContent
      .replace(/```json/g, "")
      .replace(/```/g, "")
      .trim();
    const parsed = JSON.parse(cleanJsonStr);

    return {
      success: true,
      teacher_notes: parsed.teacher_notes || "Hôm nay bé học rất chăm chỉ và tập trung.",
      homework: parsed.homework || "Về nhà ôn lại bài học 15 phút mỗi ngày.",
    };
  } catch (error: unknown) {
    log.error("generateLessonReview error:", { error: error });
    return {
      success: false,
      teacher_notes: "",
      homework: "",
      message: "Tính năng này hiện chưa được hỗ trợ",
    };
  }
}
