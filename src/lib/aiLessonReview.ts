import { createLogger } from "@/lib/logger";
import { parseAiToolArguments } from "@/lib/aiSystemPrompt";
import type { AiConfig } from "@/lib/aiBrain";

const log = createLogger("lib/aiLessonReview");

/**
 * Gợi ý nhận xét buổi học & dặn dò bài tập về nhà cho Giáo viên.
 */
export async function generateLessonReviewWithConfig(
  config: AiConfig,
  params: {
    studentName: string;
    subjectName?: string;
    rating: number;
    keywords?: string;
    className?: string;
  }
): Promise<{
  success: boolean;
  teacher_notes: string;
  homework: string;
  message?: string;
}> {
  const { studentName, subjectName = "Piano", rating = 5, keywords = "", className = "" } = params;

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
      signal: AbortSignal.timeout(25000),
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
    const rawContent = String(data.choices?.[0]?.message?.content || "");
    const parsed = parseAiToolArguments(rawContent);
    if (Object.keys(parsed).length === 0) {
      return {
        success: false,
        teacher_notes: "",
        homework: "",
        message: "AI trả về định dạng chưa hợp lệ, vui lòng thử lại!",
      };
    }

    return {
      success: true,
      teacher_notes:
        typeof parsed.teacher_notes === "string" && parsed.teacher_notes.trim()
          ? parsed.teacher_notes.trim()
          : "Hôm nay bé học rất chăm chỉ và tập trung.",
      homework:
        typeof parsed.homework === "string" && parsed.homework.trim()
          ? parsed.homework.trim()
          : "Về nhà ôn lại bài học 15 phút mỗi ngày.",
    };
  } catch (error: unknown) {
    log.error("generateLessonReview error:", { error });
    return {
      success: false,
      teacher_notes: "",
      homework: "",
      message: "Tính năng này hiện chưa được hỗ trợ",
    };
  }
}
