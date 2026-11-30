import { executeAiAdminTool } from "@/lib/aiTools";
import { savePendingConfirmation } from "@/lib/aiConfirmGuard";
import { parseSetSepaySlashArgs } from "@/lib/aiSepaySettings";
import { extractNaturalSetZaloChatIdIntent, parseSetChatIdSlashArgs } from "@/lib/aiZaloChatId";
import { formatReplyForZalo, parseZaloAdminSlashCommand } from "@/lib/zaloBotPayload";
import type { DbRow } from "@/lib/types";

const ADMIN_TOOLS_AUTH = { isOwner: true, permissions: ["*"] };

export function buildAdminMenuText(schoolName: string, aiReady: boolean): string {
  const header = `🤖 TRỢ LÝ QUẢN TRỊ — ${schoolName || "Trung tâm"}`;
  const sections = [
    header,
    "",
    "📊 TRA CỨU DỮ LIỆU TỨC THÌ:",
    "• /doanhthu [YYYY-MM] — Báo cáo doanh thu & sĩ số",
    "• /chuadong [YYYY-MM] — Danh sách HS chưa đóng học phí",
    "• /lich [YYYY-MM-DD | Thứ ...] — Lịch học & ca dạy trong ngày",
    "• /tim <Tên | Mã HS | SĐT> — Hồ sơ, học phí & Ví Giờ Học",
    "• /dshs [từ khóa] — Lọc danh sách học sinh",
    "• /donnghi — Đơn xin nghỉ GV, bù & góp ý chờ xử lý",
    "• /gv [tên] — Danh sách giáo viên (hoặc /lop [tên])",
    "• /catrong — Sĩ số & chỗ trống từng lớp học",
    "• /chatganday [tên] — Xem danh sách Zalo Chat ID vừa nhắn Bot",
    "• /sepay — Xem cấu hình đối soát SePay (hoặc /giaodich)",
    "• /caidat — Xem cấu hình tổng quan & giờ mở cửa cơ sở",
    "",
    "⚡ THAO TÁC TRỰC TIẾP TRÊN CỔNG ADMIN:",
    "• /dongtien <Tên/Mã HS> [YYYY-MM] — Gạch nợ & cấp giờ ví",
    "• /huydong <Tên/Mã HS> [YYYY-MM] — Hủy đã đóng tháng",
    "• /diemdanh <Tên/Mã HS> <comat|vang|vangkp> [ghi chú]",
    "• /baoluu <Tên/Mã HS> [| lý do] — Bảo lưu (hoặc /nghihoc, /hoclai)",
    "• /nhacphi <Tên/Mã HS | tatca> — Nhắc học phí qua Zalo Bot",
    "• /duyetdon <Tên GV> [| GV dạy thay] — Duyệt đơn (hoặc /tuchoidon)",
    "• /setchatid <Tên/Mã HS> | <Chat ID | toi | xoa> — Gắn/gỡ Zalo Chat ID",
    "• /setsepay <Ngân hàng> | <STK> [| Prefix] [| API Key] — Cài đặt SePay",
    "• /themgv Tên GV | SĐT [| Chuyên môn] [| Zalo Chat ID] — Thêm giáo viên",
    "• /themlop Tên lớp [| Môn] [| GV] [| Sĩ số] [| Phòng] — Tạo lớp học",
    "• /themhs Tên | SĐT | Môn | Thứ | Giờ — Tạo HS mới",
    "• /reset — Xóa trí nhớ hội thoại gần đây",
  ];

  if (aiReady) {
    sections.push(
      "",
      "✨ CHẾ ĐỘ AI ĐANG BẬT: Anh/Chị có thể nhắn câu tiếng Việt tự nhiên bất kỳ (VD: 'Doanh thu tháng này bao nhiêu?', 'Ghi nhận HS01 đã đóng học phí tháng này', 'Điểm danh Minh Khang vắng có phép hôm nay')."
    );
  } else {
    sections.push(
      "",
      "💡 Mẹo: Toàn bộ lệnh /menu và câu hỏi nhanh (doanh thu, chưa đóng, lịch hôm nay, tìm HS...) luôn chạy ngay lập tức. Khi bật thêm AI, bot sẽ hiểu thêm mọi câu lệnh tiếng Việt tự do!"
    );
  }

  return sections.join("\n");
}

function splitNameAndOptionalMonth(rawArgs: string): { target: string; month?: string } {
  const m = /^(.*?)\s+(\d{4}-\d{2})$/.exec(rawArgs.trim());
  if (m) {
    return { target: m[1].trim(), month: m[2] };
  }
  return { target: rawArgs.trim() };
}

function parseAttendanceArgs(rawArgs: string): {
  studentQuery: string;
  status: "attended" | "absent_excused" | "absent_unexcused";
  notes: string;
} | null {
  const match =
    /(?:^|\s)(comat|có mặt|vangkp|vắng không phép|vang|vắng|nghiphep|nghỉ phép)(?=\s|$)/i.exec(
      rawArgs
    );
  if (!match) return null;

  const token = match[1].toLowerCase();
  const idx = match.index;
  const studentQuery = rawArgs.slice(0, idx).trim();
  const notes = rawArgs.slice(idx + match[0].length).trim();
  if (!studentQuery) return null;

  let status: "attended" | "absent_excused" | "absent_unexcused" = "attended";
  if (token === "vangkp" || token === "vắng không phép") {
    status = "absent_unexcused";
  } else if (
    token === "vang" ||
    token === "vắng" ||
    token === "nghiphep" ||
    token === "nghỉ phép"
  ) {
    status = "absent_excused";
  }

  return { studentQuery, status, notes };
}

export async function tryHandleZaloAdminSlashCommand(params: {
  text: string;
  schoolId: string;
  schoolName: string;
  aiReady: boolean;
  senderChatId?: string;
  sessionKey?: string;
  authCtx?: { isOwner?: boolean; permissions?: string[] };
  onResetHistory?: () => void;
  onToolExecuted?: (info: {
    toolName: string;
    success: boolean;
    requiresConfirmation: boolean;
  }) => void;
}): Promise<string | null> {
  const parsed = parseZaloAdminSlashCommand(params.text);
  if (!parsed) return null;

  const { command, rawArgs } = parsed;
  const effectiveAuth = params.authCtx || ADMIN_TOOLS_AUTH;
  const runTool = async (name: string, args: DbRow) => {
    const res = await executeAiAdminTool(name, args, params.schoolId, effectiveAuth);
    if (res.requires_confirmation && params.sessionKey) {
      savePendingConfirmation(params.sessionKey, {
        schoolId: params.schoolId,
        toolName: name,
        args: (res.confirm_args as Record<string, unknown>) || args,
        summaryText: res.message,
      });
    }
    params.onToolExecuted?.({
      toolName: name,
      success: res.success,
      requiresConfirmation: Boolean(res.requires_confirmation),
    });
    return formatReplyForZalo(res.message);
  };

  if (command === "menu" || command === "help" || command === "start" || command === "hi") {
    return formatReplyForZalo(buildAdminMenuText(params.schoolName, params.aiReady));
  }

  if (command === "reset" || command === "xoa_nho" || command === "clear") {
    params.onResetHistory?.();
    return "🧹 Đã xóa lịch sử trò chuyện gần đây. Anh/Chị có thể bắt đầu yêu cầu mới!";
  }

  if (command === "doanhthu" || command === "baocao" || command === "thongke") {
    const month = /^\d{4}-\d{2}$/.test(rawArgs) ? rawArgs : undefined;
    return runTool("get_school_overview_query", month ? { month } : {});
  }

  if (command === "chuadong" || command === "no" || command === "congno") {
    const month = /^\d{4}-\d{2}$/.test(rawArgs) ? rawArgs : undefined;
    return runTool("get_unpaid_students_query", month ? { month } : {});
  }

  if (command === "lich" || command === "homnay") {
    if (!rawArgs) return runTool("get_schedule_query", {});
    if (/^\d{4}-\d{2}-\d{2}$/.test(rawArgs)) {
      return runTool("get_schedule_query", { date: rawArgs });
    }
    return runTool("get_schedule_query", { day_of_week: rawArgs });
  }

  if (command === "tim" || command === "hs" || command === "hocsinh") {
    if (!rawArgs) {
      return "Vui lòng nhập Tên, Mã HS hoặc SĐT. Ví dụ: /tim HS01 hoặc /tim Minh Khang";
    }
    return runTool("lookup_student_detail_query", { student_name_or_code: rawArgs });
  }

  if (command === "dshs" || command === "danhsachhs") {
    return runTool("list_students_query", rawArgs ? { search: rawArgs } : {});
  }

  if (command === "catrong" || command === "trongcho" || command === "sisolop") {
    return runTool("get_center_operations_query", { report_type: "class_occupancy" });
  }

  if (command === "giaodich" || command === "gdsepay") {
    const month = /^\d{4}-\d{2}$/.test(rawArgs) ? rawArgs : undefined;
    return runTool("get_center_operations_query", {
      report_type: "sepay_transactions",
      ...(month ? { month } : {}),
    });
  }

  if (command === "caidat" || command === "xemcaidat") {
    return runTool("get_center_operations_query", { report_type: "school_settings" });
  }

  if (command === "donnghi" || command === "choxuly") {
    return runTool("get_pending_requests_query", {});
  }

  if (command === "dongtien" || command === "gachno") {
    if (!rawArgs) {
      return "Cú pháp: /dongtien <Tên hoặc Mã HS> [YYYY-MM]\nVí dụ: /dongtien HS01";
    }
    const { target, month } = splitNameAndOptionalMonth(rawArgs);
    return runTool("record_payment_action", {
      student_name_or_code: target,
      action_type: "mark_paid",
      ...(month ? { month } : {}),
    });
  }

  if (command === "huydong") {
    if (!rawArgs) {
      return "Cú pháp: /huydong <Tên hoặc Mã HS> [YYYY-MM]\nVí dụ: /huydong HS01";
    }
    const { target, month } = splitNameAndOptionalMonth(rawArgs);
    return runTool("record_payment_action", {
      student_name_or_code: target,
      action_type: "mark_unpaid",
      ...(month ? { month } : {}),
    });
  }

  if (command === "diemdanh") {
    const att = parseAttendanceArgs(rawArgs);
    if (!att) {
      return "Cú pháp: /diemdanh <Tên/Mã HS> <comat|vang|vangkp> [ghi chú]\nVí dụ: /diemdanh Minh Khang vang Bận đi thi";
    }
    return runTool("mark_attendance_action", {
      student_name_or_code: att.studentQuery,
      status: att.status,
      notes: att.notes,
    });
  }

  if (command === "baoluu" || command === "nghihoc" || command === "hoclai") {
    if (!rawArgs) {
      return `Cú pháp: /${command} <Tên hoặc Mã HS> [| lý do]`;
    }
    const [targetRaw, ...reasonParts] = rawArgs.split("|");
    const target = targetRaw.trim();
    const reason = reasonParts.join("|").trim();
    const actionType = command === "baoluu" ? "reserve" : command === "nghihoc" ? "drop" : "resume";
    return runTool("change_student_status_action", {
      student_name_or_code: target,
      action_type: actionType,
      ...(reason ? { reason } : {}),
    });
  }

  if (command === "nhacphi") {
    if (!rawArgs) {
      return "Cú pháp:\n• /nhacphi <Tên/Mã HS> — Nhắc 1 học sinh\n• /nhacphi tatca — Nhắc đồng loạt HS chưa đóng có Zalo Bot";
    }
    const lowerArg = rawArgs.toLowerCase();
    if (lowerArg === "tatca" || lowerArg === "tất cả" || lowerArg === "all") {
      return runTool("send_tuition_reminder_action", { remind_all_unpaid: true });
    }
    return runTool("send_tuition_reminder_action", { student_name_or_code: rawArgs });
  }

  if (command === "duyetdon" || command === "tuchoidon") {
    if (!rawArgs) {
      return command === "duyetdon"
        ? "Cú pháp: /duyetdon <Tên giáo viên> [| Tên GV dạy thay]"
        : "Cú pháp: /tuchoidon <Tên giáo viên> [| Lý do từ chối]";
    }
    const [teacherRaw, ...secondParts] = rawArgs.split("|");
    const extra = secondParts.join("|").trim();
    return runTool("review_teacher_leave_action", {
      teacher_name_or_leave_id: teacherRaw.trim(),
      decision: command === "duyetdon" ? "approve" : "reject",
      ...(command === "duyetdon" && extra ? { substitute_teacher_name: extra } : {}),
      ...(command === "tuchoidon" && extra ? { admin_note: extra } : {}),
    });
  }

  if (command === "chatganday" || command === "zaloid" || command === "dschatid") {
    return runTool("get_recent_zalo_chats_query", rawArgs ? { search_name: rawArgs } : {});
  }

  if (command === "setchatid" || command === "chatid" || command === "ganchatid") {
    const parsedChatArgs = parseSetChatIdSlashArgs(rawArgs, params.senderChatId);
    if ("error" in parsedChatArgs) {
      return parsedChatArgs.error;
    }
    return runTool("update_student_action", {
      student_name_or_code: parsedChatArgs.studentQuery,
      zalo_chat_id: parsedChatArgs.zaloChatId,
    });
  }

  if (command === "sepay" || command === "xemsepay") {
    if (!rawArgs) {
      return runTool("get_sepay_settings_query", {});
    }
    const parsedSepay = parseSetSepaySlashArgs(rawArgs);
    if ("error" in parsedSepay) {
      return parsedSepay.error;
    }
    return runTool("update_sepay_settings_action", parsedSepay.args);
  }

  if (command === "setsepay" || command === "caidatsepay") {
    const parsedSepay = parseSetSepaySlashArgs(rawArgs);
    if ("error" in parsedSepay) {
      return parsedSepay.error;
    }
    return runTool("update_sepay_settings_action", parsedSepay.args);
  }

  if (command === "gv" || command === "giaovien" || command === "dsgv") {
    return runTool("list_center_catalog_query", {
      category: "teachers",
      ...(rawArgs ? { search: rawArgs } : {}),
    });
  }

  if (command === "themgv") {
    if (!rawArgs) {
      return "Cú pháp: /themgv Họ tên | SĐT [| Chuyên môn] [| Zalo Chat ID]\nVí dụ: /themgv Cô Minh Anh | 0912345678 | Piano";
    }
    const parts = rawArgs.split("|").map((p) => p.trim());
    if (!parts[0] || !parts[1]) {
      return "Thiếu họ tên hoặc SĐT giáo viên.\nCú pháp: /themgv Họ tên | SĐT [| Chuyên môn] [| Zalo Chat ID]";
    }
    return runTool("manage_teacher_action", {
      action: "create",
      name: parts[0],
      phone: parts[1],
      ...(parts[2] ? { specialty: parts[2] } : {}),
      ...(parts[3] ? { zalo_chat_id: parts[3] } : {}),
    });
  }

  if (command === "lop" || command === "dslop") {
    return runTool("list_center_catalog_query", {
      category: "classes",
      ...(rawArgs ? { search: rawArgs } : {}),
    });
  }

  if (command === "themlop") {
    if (!rawArgs) {
      return "Cú pháp: /themlop Tên lớp [| Môn học] [| Giáo viên] [| Sĩ số tối đa] [| Phòng]\nVí dụ: /themlop Piano Cơ Bản Tối | Piano | Cô Lan | 8 | Phòng 201";
    }
    const parts = rawArgs.split("|").map((p) => p.trim());
    if (!parts[0]) {
      return "Thiếu tên lớp học mới. Ví dụ: /themlop Piano Cơ Bản";
    }
    return runTool("manage_class_action", {
      action: "create",
      name: parts[0],
      ...(parts[1] ? { subject_name: parts[1] } : {}),
      ...(parts[2] ? { teacher_name: parts[2] } : {}),
      ...(parts[3] && Number(parts[3]) > 0 ? { max_students: Number(parts[3]) } : {}),
      ...(parts[4] ? { room: parts[4] } : {}),
    });
  }

  if (command === "themhs") {
    if (!rawArgs) {
      return "Cú pháp: /themhs Họ Tên | SĐT | Môn học | Thứ học | Giờ học\nVí dụ: /themhs Nguyễn An | 0988111222 | Piano | Thứ 2, Thứ 4 | 18:00 - 19:30";
    }
    const parts = rawArgs.split("|").map((p) => p.trim());
    if (!parts[0]) {
      return "Thiếu họ tên học sinh mới. Ví dụ: /themhs Nguyễn An | 0988111222 | Piano";
    }
    return runTool("create_student_action", {
      name: parts[0],
      ...(parts[1] ? { phone: parts[1] } : {}),
      ...(parts[2] ? { subject_name: parts[2] } : {}),
      ...(parts[3] ? { days_of_week: parts[3] } : {}),
      ...(parts[4] ? { time_detail: parts[4] } : {}),
    });
  }

  return null;
}

export async function tryHandleZaloAdminFallbackIntent(params: {
  text: string;
  schoolId: string;
  schoolName: string;
  senderChatId?: string;
}): Promise<string> {
  const clean = params.text.trim();
  const lower = clean.toLowerCase();

  const runTool = async (name: string, args: DbRow) => {
    const res = await executeAiAdminTool(name, args, params.schoolId, ADMIN_TOOLS_AUTH);
    return formatReplyForZalo(res.message);
  };

  if (
    lower.includes("doanh thu") ||
    lower.includes("báo cáo") ||
    lower.includes("bao cao") ||
    lower.includes("thống kê") ||
    lower.includes("thong ke") ||
    lower.includes("tổng quan") ||
    lower.includes("tong quan") ||
    lower.includes("bao nhiêu học sinh") ||
    lower.includes("sĩ số")
  ) {
    return runTool("get_school_overview_query", {});
  }

  if (
    lower.includes("chưa đóng") ||
    lower.includes("chua dong") ||
    lower.includes("công nợ") ||
    lower.includes("cong no") ||
    lower.includes("nợ học phí") ||
    lower.includes("ai chưa nộp") ||
    lower.includes("nợ tiền")
  ) {
    return runTool("get_unpaid_students_query", {});
  }

  if (
    lower.includes("lịch học") ||
    lower.includes("lich hoc") ||
    lower.includes("hôm nay ai học") ||
    lower.includes("ca dạy") ||
    lower.includes("lịch dạy") ||
    lower.includes("lớp hôm nay")
  ) {
    return runTool("get_schedule_query", {});
  }

  if (
    lower.includes("đơn xin nghỉ") ||
    lower.includes("đơn nghỉ") ||
    lower.includes("don nghi") ||
    lower.includes("góp ý") ||
    lower.includes("chờ duyệt")
  ) {
    return runTool("get_pending_requests_query", {});
  }

  if (
    lower.includes("chat id gần đây") ||
    lower.includes("chatid gần đây") ||
    lower.includes("ai vừa nhắn bot") ||
    lower.includes("danh sách chat id") ||
    lower.includes("zalo gần đây")
  ) {
    return runTool("get_recent_zalo_chats_query", {});
  }

  if (
    lower.includes("cấu hình sepay") ||
    lower.includes("cau hinh sepay") ||
    lower.includes("xem sepay") ||
    lower.includes("thông tin chuyển khoản") ||
    lower.includes("stk ngân hàng")
  ) {
    return runTool("get_sepay_settings_query", {});
  }

  if (
    lower.includes("danh sách giáo viên") ||
    lower.includes("ds giáo viên") ||
    lower.includes("danh sach giao vien")
  ) {
    return runTool("list_center_catalog_query", { category: "teachers" });
  }

  if (
    lower.includes("danh sách lớp") ||
    lower.includes("ds lớp") ||
    lower.includes("danh sach lop")
  ) {
    return runTool("list_center_catalog_query", { category: "classes" });
  }

  if (
    lower.includes("danh sách học sinh") ||
    lower.includes("ds học sinh") ||
    lower.includes("danh sach hoc sinh")
  ) {
    return runTool("list_students_query", {});
  }

  if (
    lower.includes("ca trống") ||
    lower.includes("ca trong") ||
    lower.includes("còn chỗ") ||
    lower.includes("chỗ trống")
  ) {
    return runTool("get_center_operations_query", { report_type: "class_occupancy" });
  }

  if (
    lower.includes("giao dịch sepay") ||
    lower.includes("giao dich sepay") ||
    lower.includes("biến động chuyển khoản")
  ) {
    return runTool("get_center_operations_query", { report_type: "sepay_transactions" });
  }

  if (
    lower.includes("cài đặt cơ sở") ||
    lower.includes("xem cài đặt") ||
    lower.includes("giờ mở cửa")
  ) {
    return runTool("get_center_operations_query", { report_type: "school_settings" });
  }

  const naturalBind = extractNaturalSetZaloChatIdIntent(clean, params.senderChatId);
  if (naturalBind) {
    return runTool("update_student_action", {
      student_name_or_code: naturalBind.studentQuery,
      zalo_chat_id: naturalBind.zaloChatId,
    });
  }

  const lookupMatch =
    /^(?:tìm|tim|tra cứu|tra cuu|hồ sơ|ho so|thông tin|thong tin|xem)\s+(?:học sinh|hs|bé|bạn|em)?\s*(.+)$/i.exec(
      clean
    );
  if (lookupMatch?.[1]) {
    return runTool("lookup_student_detail_query", {
      student_name_or_code: lookupMatch[1].trim(),
    });
  }

  if (/^HS[-_]?\d+$/i.test(clean)) {
    return runTool("lookup_student_detail_query", { student_name_or_code: clean });
  }

  return formatReplyForZalo(
    `Em đã nhận tin: "${clean}".\nHiện trợ lý đang chạy ở chế độ Lệnh Nhanh (chưa kích hoạt AI ngôn ngữ tự nhiên).\n\n` +
      buildAdminMenuText(params.schoolName, false)
  );
}
