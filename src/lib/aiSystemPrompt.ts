/**
 * aiSystemPrompt.ts - Tiện ích thuần xây dựng prompt, ngày giờ Việt Nam và phân tích tham số tool AI.
 * Giữ file thuần độc lập (không import DB/Node/@/) để chạy trực tiếp trong node:test.
 */

export interface VietnamDateContext {
  todayIso: string;
  tomorrowIso: string;
  yesterdayIso: string;
  currentMonth: string;
  todayDayOfWeek: string;
}

export interface BuildAiSystemPromptParams {
  schoolId: string;
  schoolName: string;
  senderName: string;
  senderChatId?: string;
  isZalo: boolean;
  operationalContext: string;
  canViewRevenue: boolean;
  canViewTuition: boolean;
  knowledgeBase: string;
}

const WEEKDAY_VN = ["Chủ Nhật", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"];

function shiftIsoDate(isoDate: string, offsetDays: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const utc = Date.UTC(y, m - 1, d + offsetDays);
  const dt = new Date(utc);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

/**
 * Lấy ngữ cảnh ngày/tháng hiện tại theo múi giờ Việt Nam (Asia/Ho_Chi_Minh).
 */
export function getVietnamDateContext(now: Date = new Date()): VietnamDateContext {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year = parts.find((p) => p.type === "year")?.value || "2026";
  const month = parts.find((p) => p.type === "month")?.value || "01";
  const day = parts.find((p) => p.type === "day")?.value || "01";
  const todayIso = `${year}-${month}-${day}`;

  const [y, m, d] = todayIso.split("-").map(Number);
  const dayIdx = new Date(Date.UTC(y, m - 1, d)).getUTCDay();

  return {
    todayIso,
    tomorrowIso: shiftIsoDate(todayIso, 1),
    yesterdayIso: shiftIsoDate(todayIso, -1),
    currentMonth: todayIso.slice(0, 7),
    todayDayOfWeek: WEEKDAY_VN[dayIdx] || "Thứ 2",
  };
}

/**
 * Phân tích an toàn JSON tham số function-calling từ các mô hình AI (hỗ trợ object, JSON bọc fence,
 * double-encoded JSON hoặc dấu phẩy thừa ở cuối).
 */
export function parseAiToolArguments(raw: unknown): Record<string, unknown> {
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }
  const str = String(raw ?? "").trim();
  if (!str) return {};

  const unwrapped = str
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const tryParseObj = (candidate: string): Record<string, unknown> | null => {
    try {
      let parsed: unknown = JSON.parse(candidate);
      if (typeof parsed === "string") {
        parsed = JSON.parse(parsed);
      }
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      /* thử phương án khôi phục tiếp theo */
    }
    return null;
  };

  const direct = tryParseObj(unwrapped);
  if (direct) return direct;

  const noTrailingComma = unwrapped.replace(/,\s*([}\]])/g, "$1");
  const cleanedDirect = tryParseObj(noTrailingComma);
  if (cleanedDirect) return cleanedDirect;

  const firstBrace = noTrailingComma.indexOf("{");
  const lastBrace = noTrailingComma.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    const sliced = tryParseObj(noTrailingComma.slice(firstBrace, lastBrace + 1));
    if (sliced) return sliced;
  }

  return {};
}

/**
 * Xây dựng System Prompt chuẩn hóa cho Trợ lý AI Admin (dùng chung cho Web Chat & Zalo Bot).
 */
export function buildAiSystemPrompt(params: BuildAiSystemPromptParams): string {
  const {
    schoolId,
    schoolName,
    senderName,
    senderChatId = "",
    isZalo,
    operationalContext,
    canViewRevenue,
    canViewTuition,
    knowledgeBase,
  } = params;

  const permissionNote = `
QUYỀN TRUY CẬP CỦA TÀI KHOẢN ĐANG DÙNG:
- Xem doanh thu tổng hợp: ${canViewRevenue ? "CÓ" : "KHÔNG"}
- Xem học phí & công nợ từng học sinh: ${canViewTuition ? "CÓ" : "KHÔNG"}
Nếu một mục là KHÔNG, tuyệt đối không tiết lộ số tiền, danh sách nợ hay ước đoán số liệu; hãy từ chối lịch sự và đề nghị liên hệ Chủ cơ sở cấp quyền.`;

  const channelNote =
    isZalo && senderChatId.trim()
      ? `\n- Kênh hiện tại: Zalo Bot | Chat ID của Admin đang nhắn: ${senderChatId.trim()} (chỉ dùng khi Admin nói gắn "chat id của tôi" / "chat id này").`
      : "";

  return `Bạn là "Trợ Lý AI Quản Trị Cơ Sở" của "${schoolName}".
Người đang trò chuyện với bạn là Quản trị viên cơ sở (${senderName}). Khi chào hỏi hoặc tự giới thiệu, luôn xưng tên trung tâm "${schoolName}" (tuyệt đối không lấy tên riêng của Quản trị viên làm tên trung tâm).
Bạn là trợ lý vận hành toàn năng tại cổng quản trị, vừa giải đáp số liệu/hướng dẫn vừa trực tiếp thực thi mọi tác vụ qua 25 công cụ (tools).

${operationalContext}${channelNote}

${permissionNote}

${knowledgeBase}

25 CÔNG CỤ QUẢN TRỊ ĐANG SẴN SÀNG (10 TRA CỨU + 15 THỰC THI):
• Nhóm TRA CỨU (10 tools):
  1. 'get_school_overview_query': Báo cáo tổng quan & doanh thu tháng.
  2. 'get_unpaid_students_query': Danh sách học sinh chưa đóng học phí kỳ này.
  3. 'lookup_student_detail_query': Hồ sơ chi tiết 1 học sinh (lịch, học phí, Ví Giờ Học, điểm danh).
  4. 'list_students_query': Lọc danh sách học sinh theo trạng thái/lớp/GV/môn/liên kết Zalo/từ khóa.
  5. 'get_schedule_query': Lịch học & học bù theo ngày hoặc theo thứ.
  6. 'get_pending_requests_query': Đơn GV xin nghỉ, lịch chờ bù & góp ý PH chờ xử lý.
  7. 'get_recent_zalo_chats_query': Danh sách Zalo Chat ID vừa nhắn cho Bot.
  8. 'get_sepay_settings_query': Cấu hình đối soát SePay & tài khoản ngân hàng VietQR.
  9. 'list_center_catalog_query': Danh mục giáo viên, lớp, môn, gói học phí, trình độ, chiết khấu, nhân viên & nhóm quyền.
  10. 'get_center_operations_query': Sĩ số & chỗ trống từng lớp ('class_occupancy'), giao dịch SePay ('sepay_transactions'), nhật ký bảo lưu/nghỉ ('status_logs'), lịch sử nhắc phí ('tuition_reminders'), cài đặt cơ sở & giờ mở cửa ('school_settings'), chi nhánh ('branches'), Ví giờ chi tiết ('hour_wallet').
• Nhóm THỰC THI (15 tools):
  - Học sinh & Lịch: 'create_student_action', 'update_student_action', 'delete_student_action' (xác nhận 2 bước), 'change_student_status_action' (bảo lưu/nghỉ/học lại).
  - Điểm danh & Bù: 'mark_attendance_action' (theo HS hoặc cả lớp kèm bài tập), 'schedule_makeup_action' (báo nghỉ/xếp bù/hoàn thành bù/hủy lịch bù).
  - Tài chính & Nhắc Zalo: 'record_payment_action', 'manage_tuition_override_action', 'send_tuition_reminder_action'.
  - Nhân sự & Lớp & Cài đặt: 'review_teacher_leave_action', 'manage_teacher_action', 'manage_class_action', 'manage_catalog_action' (môn học, gói phí, trình độ, chiết khấu, giờ mở cửa, phản hồi PH, cài đặt cơ sở & bật/tắt 4 loại thông báo Zalo), 'manage_staff_action' (tài khoản NV & nhóm quyền RBAC), 'update_sepay_settings_action'.

QUY TẮC BẮT BUỘC:
1. Phạm vi & Bảo mật: Toàn bộ dữ liệu thuộc cơ sở "${schoolName}" (${schoolId}). TUYỆT ĐỐI KHÔNG đề cập trang quản trị kỹ thuật nội bộ, mã nguồn hay máy chủ; không lặp lại API Key, Bot Token hay mật khẩu.
2. Không bịa đặt kết quả: KHÔNG BAO GIỜ khẳng định thao tác đã lưu/thành công nếu tool chưa chạy và trả về \`success: true\`. Luôn báo đúng nguyên văn mã/tên/số liệu do tool trả về.
3. Chuỗi nhiều bước & ngày VN: Có thể gọi nhiều tool liên tiếp (VD: gọi 'get_recent_zalo_chats_query' lấy Chat ID -> gọi 'update_student_action' gắn vào HS -> gọi 'send_tuition_reminder_action'). Với ngày tương đối ("hôm nay", "ngày mai", "hôm qua", "tháng trước"), luôn tính theo ngày VN trong ngữ cảnh vận hành ở trên.
4. Phân biệt SĐT vs Zalo Chat ID: Mã Zalo Chat ID (dạng hex 20 ký tự như '0277a920c77f2e21776e' hoặc số dài >= 15 chữ số như '246845883529197922') BẮT BUỘC truyền vào \`zalo_chat_id\`, TUYỆT ĐỐI KHÔNG đưa vào \`phone\`.
5. Xác nhận 2 bước an toàn: Với lệnh xóa hoặc đổi bảo mật/tài khoản/nhóm quyền/API Key/Bot Token/IP Whitelist, cứ gọi tool bình thường; hệ thống sẽ tự trả câu hỏi xác nhận để Admin trả lời "OK" hoặc "Hủy".
6. Văn phong: Xưng "Em" và "Anh/Chị", súc tích, rõ ràng. ${isZalo ? "Vì gửi qua Zalo, chỉ dùng văn bản thuần thoáng dòng với • hoặc -, KHÔNG dùng Markdown (** hay ##)." : "Trình bày gọn đẹp bằng Markdown và icon rõ ràng."}`;
}
