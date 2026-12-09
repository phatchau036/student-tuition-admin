import { initDb } from "@/lib/db";
import { DbRow } from "@/lib/types";
import { createLogger } from "@/lib/logger";
import { getErrorMessage } from "@/lib/errors";
import { executeAiQueryTool } from "@/lib/aiToolsQuery";
import { executeAiExtendedActionTool } from "@/lib/aiToolsActions";
import { executeAiCoreActionTool } from "@/lib/aiToolsCoreActions";
import type { AiToolExecutionResult } from "@/lib/aiCenterManageTool";

const log = createLogger("lib/aiTools");

const QUERY_TOOLS = new Set([
  "get_school_overview_query",
  "get_unpaid_students_query",
  "lookup_student_detail_query",
  "list_students_query",
  "get_schedule_query",
  "get_pending_requests_query",
  "get_recent_zalo_chats_query",
  "get_sepay_settings_query",
  "list_center_catalog_query",
  "get_center_operations_query",
]);

const EXTENDED_ACTION_TOOLS = new Set([
  "create_student_action",
  "record_payment_action",
  "update_student_action",
  "review_teacher_leave_action",
  "update_sepay_settings_action",
  "manage_teacher_action",
  "manage_class_action",
  "delete_student_action",
  "manage_tuition_override_action",
  "schedule_makeup_action",
  "manage_catalog_action",
  "manage_staff_action",
]);

export const AI_TOOL_PERMISSION_MAP: Record<string, string> = {
  get_school_overview_query: "students.view",
  get_unpaid_students_query: "tuition.view",
  lookup_student_detail_query: "students.view",
  list_students_query: "students.view",
  get_schedule_query: "schedule.matrix",
  get_pending_requests_query: "schedule.matrix",
  get_recent_zalo_chats_query: "students.edit",
  get_sepay_settings_query: "settings.manage",
  list_center_catalog_query: "students.view",
  get_center_operations_query: "students.view",
  create_student_action: "students.create",
  update_student_action: "students.edit",
  delete_student_action: "students.delete",
  mark_attendance_action: "attendance.manage",
  change_student_status_action: "students.status",
  record_payment_action: "tuition.audit",
  manage_tuition_override_action: "tuition.override",
  schedule_makeup_action: "makeups.manage",
  review_teacher_leave_action: "schedule.matrix",
  send_tuition_reminder_action: "tuition.remind",
  update_sepay_settings_action: "settings.manage",
  manage_teacher_action: "teachers.manage",
  manage_class_action: "classes.manage",
  manage_catalog_action: "settings.manage",
  manage_staff_action: "staff.manage",
};

const s = (description: string) => ({ type: "string", description });
const n = (description: string) => ({ type: "number", description });
const b = (description: string) => ({ type: "boolean", description });
const e = (values: string[], description: string) => ({
  type: "string",
  enum: values,
  description,
});

/**
 * Danh sách 25 OpenAI-compatible Tools cung cấp cho AI Agent Quản trị cơ sở
 */
export const AI_ADMIN_TOOLS = [
  {
    type: "function",
    function: {
      name: "get_school_overview_query",
      description:
        "Xem báo cáo tổng quan cơ sở theo tháng: sĩ số đang học/bảo lưu/nghỉ, giáo viên, lớp học, doanh thu đã thu, số học sinh chưa đóng tiền và số đơn chờ duyệt",
      parameters: {
        type: "object",
        properties: {
          month: {
            type: "string",
            description: "Tháng báo cáo dạng YYYY-MM (mặc định là tháng hiện tại)",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_unpaid_students_query",
      description:
        "Liệt kê chi tiết danh sách học sinh đang học còn nợ / chưa đóng học phí trong tháng",
      parameters: {
        type: "object",
        properties: {
          month: {
            type: "string",
            description: "Tháng cần kiểm tra dạng YYYY-MM (mặc định tháng hiện tại)",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "lookup_student_detail_query",
      description:
        "Tra cứu hồ sơ chi tiết của một học sinh theo Tên, Mã HS (HSxx) hoặc SĐT: lớp học, giáo viên, lịch học, trạng thái đóng tiền, số dư Ví Giờ Học bù và 3 buổi điểm danh gần nhất",
      parameters: {
        type: "object",
        properties: {
          student_name_or_code: {
            type: "string",
            description: "Tên, Mã học sinh (VD: HS01) hoặc SĐT của học sinh",
          },
          month: {
            type: "string",
            description: "Tháng kiểm tra học phí dạng YYYY-MM (mặc định tháng hiện tại)",
          },
        },
        required: ["student_name_or_code"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_schedule_query",
      description:
        "Xem lịch học các ca chính thức và lịch học bù trong một ngày cụ thể hoặc theo thứ",
      parameters: {
        type: "object",
        properties: {
          date: {
            type: "string",
            description: "Ngày cần xem dạng YYYY-MM-DD (mặc định hôm nay)",
          },
          day_of_week: {
            type: "string",
            description: "Thứ trong tuần (VD: 'Thứ 2', 'Thứ 7', 'Chủ Nhật')",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_pending_requests_query",
      description:
        "Xem danh sách chờ xử lý: đơn xin nghỉ của giáo viên, học sinh báo nghỉ chờ xếp bù và góp ý mới của phụ huynh",
      parameters: {
        type: "object",
        properties: {},
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_recent_zalo_chats_query",
      description:
        "Tra cứu danh sách người dùng và Zalo Chat ID gần đây đã nhắn tin cho Bot của trung tâm (kèm trạng thái đã gắn cho học sinh nào chưa), giúp tìm Chat ID để gắn cho học sinh",
      parameters: {
        type: "object",
        properties: {
          search_name: {
            type: "string",
            description: "Tên người gửi Zalo, tên học sinh hoặc Chat ID cần lọc (tùy chọn)",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_student_action",
      description:
        "Thêm học sinh mới trực tiếp ngay lập tức với lịch học tự chọn (KHÔNG cần khung giờ/ca học cố định hoặc lớp học có sẵn; SĐT cũng không bắt buộc). Tự sinh mã HSxx, khớp bộ môn/trình độ hiện có hoặc tự động tạo mới môn học/trình độ đúng tên yêu cầu (phụ thu 0đ) nếu chưa có trong Cài đặt.",
      parameters: {
        type: "object",
        properties: {
          name: {
            type: "string",
            description: "Họ và tên của học sinh mới (VD: Nguyễn Minh Khang)",
          },
          phone: {
            type: "string",
            description:
              "Số điện thoại liên hệ của phụ huynh/học sinh (8–13 chữ số, VD: '0912345678', tùy chọn). TUYỆT ĐỐI KHÔNG điền mã Zalo Chat ID vào trường này.",
          },
          zalo_chat_id: {
            type: "string",
            description:
              "Mã Zalo Chat ID liên kết Bot để gửi nhắc học phí tự động (VD mã hex: '0277a920c77f2e21776e' hoặc dãy số: '246845883529197922', tùy chọn; không đưa vào phone)",
          },
          subject_name: {
            type: "string",
            description: "Tên môn học (VD: Piano, Guitar, Thanh Nhạc, Vẽ...)",
          },
          level_name: {
            type: "string",
            description: "Trình độ học viên (VD: Vỡ lòng, Cơ bản, Grade 1...)",
          },
          days_of_week: {
            type: "string",
            description:
              "Các ngày học trong tuần (VD: 'Thứ 7, Chủ Nhật' hoặc 'Thứ 2, Thứ 4, Thứ 6')",
          },
          time_detail: {
            type: "string",
            description: "Khung giờ học cụ thể (VD: '09:30 - 11:00' hoặc '18:00 - 19:30')",
          },
          class_name: {
            type: "string",
            description: "Tên lớp học muốn gán vào (tùy chọn)",
          },
          teacher_name: {
            type: "string",
            description: "Tên giáo viên phụ trách (tùy chọn)",
          },
          package_name: { type: "string", description: "Tên gói học phí áp dụng (tùy chọn)" },
          discount_percent: { type: "number", description: "% giảm học phí (0-100, tùy chọn)" },
          discount_reason: { type: "string", description: "Lý do giảm học phí (tùy chọn)" },
          start_date: {
            type: "string",
            description: "Ngày bắt đầu học YYYY-MM-DD (mặc định hôm nay)",
          },
        },
        required: ["name"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "update_student_action",
      description:
        "Cập nhật thông tin học sinh hiện có: họ tên, trình độ/level (tự tạo mới nếu chưa có), bộ môn, giáo viên, SĐT, Zalo Chat ID (gắn mới, đổi hoặc gỡ liên kết), chuyển lớp học, đổi lịch học (thứ/giờ) hoặc % giảm giá",
      parameters: {
        type: "object",
        properties: {
          student_name_or_code: {
            type: "string",
            description: "Tên hoặc Mã học sinh cần cập nhật (VD: 'HS01' hoặc 'Minh Khang')",
          },
          name: {
            type: "string",
            description: "Họ và tên mới (nếu đổi)",
          },
          level_name: {
            type: "string",
            description: "Trình độ / Level mới (VD: 'Vỡ lòng', 'Cơ bản', 'Grade 1'...)",
          },
          subject_name: {
            type: "string",
            description: "Tên môn học mới (VD: 'Piano', 'Guitar'...)",
          },
          teacher_name: { type: "string", description: "Tên GV mới (hoặc 'clear' để gỡ GV)" },
          phone: {
            type: "string",
            description:
              "Số điện thoại mới gồm 8–13 chữ số (VD: '0912345678', chỉ truyền khi đổi SĐT). TUYỆT ĐỐI KHÔNG truyền mã Zalo Chat ID vào đây.",
          },
          zalo_chat_id: {
            type: "string",
            description:
              "Mã Zalo Chat ID muốn gắn/đổi cho học sinh (VD mã hex: '0277a920c77f2e21776e' hoặc dãy số: '246845883529197922'), hoặc truyền '' / 'clear' để gỡ liên kết Zalo Bot",
          },
          class_name: { type: "string", description: "Tên lớp chuyển sang (hoặc 'clear' để gỡ)" },
          package_name: {
            type: "string",
            description: "Tên gói học phí (hoặc 'clear' để về mặc định)",
          },
          start_date: { type: "string", description: "Ngày vào học YYYY-MM-DD" },
          days_of_week: {
            type: "string",
            description: "Lịch học các thứ mới (VD: 'Thứ 3, Thứ 5')",
          },
          time_detail: {
            type: "string",
            description: "Khung giờ học mới (VD: '17:30 - 19:00')",
          },
          discount_percent: {
            type: "number",
            description: "Phần trăm giảm học phí (0-100)",
          },
          discount_reason: {
            type: "string",
            description: "Lý do giảm học phí",
          },
        },
        required: ["student_name_or_code"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "mark_attendance_action",
      description:
        "Điểm danh buổi học hoặc ghi nhận học sinh vắng có phép/không phép (nếu vắng có phép, tự động cộng phút vào ví giờ học bù)",
      parameters: {
        type: "object",
        properties: {
          student_name_or_code: {
            type: "string",
            description: "Tên hoặc Mã HS (bỏ trống nếu điểm danh cả lớp theo class_name)",
          },
          class_name: {
            type: "string",
            description: "Tên lớp cần điểm danh hàng loạt (nếu không chỉ định 1 học sinh)",
          },
          status: {
            type: "string",
            enum: ["attended", "absent_excused", "absent_unexcused"],
            description:
              "'attended' (có mặt), 'absent_excused' (vắng có phép - tự cộng giờ học bù), 'absent_unexcused' (vắng không phép)",
          },
          date: {
            type: "string",
            description: "Ngày điểm danh dạng YYYY-MM-DD (mặc định là hôm nay)",
          },
          start_time: {
            type: "string",
            description: "Giờ bắt đầu ca học dạng HH:mm (VD: '18:00')",
          },
          notes: {
            type: "string",
            description: "Lời nhận xét buổi học hoặc lý do xin nghỉ",
          },
          homework: { type: "string", description: "Dặn dò bài tập về nhà" },
          rating: {
            type: "number",
            description: "Đánh giá số sao buổi học từ 1 đến 5 (mặc định 5)",
          },
        },
        required: ["status"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "change_student_status_action",
      description:
        "Thay đổi trạng thái học viên: Bảo lưu (reserve), Nghỉ học (drop), hoặc Đi học lại (resume)",
      parameters: {
        type: "object",
        properties: {
          student_name_or_code: {
            type: "string",
            description: "Tên học sinh hoặc Mã học viên (VD: 'Hoàng Nam' hoặc 'HS05')",
          },
          action_type: {
            type: "string",
            enum: ["reserve", "drop", "resume"],
            description: "'reserve' (bảo lưu), 'drop' (nghỉ học), 'resume' (đi học lại)",
          },
          reason: {
            type: "string",
            description: "Lý do thay đổi trạng thái",
          },
          return_date: {
            type: "string",
            description: "Ngày dự kiến đi học lại dạng YYYY-MM-DD (nếu bảo lưu)",
          },
        },
        required: ["student_name_or_code", "action_type"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "record_payment_action",
      description:
        "Ghi nhận học sinh đã đóng học phí (và tự động cấp giờ vào Ví Giờ Học) hoặc hủy trạng thái đã đóng của một tháng",
      parameters: {
        type: "object",
        properties: {
          student_name_or_code: {
            type: "string",
            description: "Tên hoặc Mã học sinh cần đối soát học phí",
          },
          action_type: {
            type: "string",
            enum: ["mark_paid", "mark_unpaid"],
            description: "'mark_paid' (đánh dấu đã đóng) hoặc 'mark_unpaid' (hủy đã đóng)",
          },
          month: {
            type: "string",
            description: "Tháng đối soát dạng YYYY-MM (mặc định tháng hiện tại)",
          },
          amount: {
            type: "number",
            description: "Số tiền thực thu VNĐ (bỏ trống để tự tính theo gói học phí của học sinh)",
          },
          note: {
            type: "string",
            description: "Ghi chú thanh toán (VD: Chuyển khoản, Tiền mặt)",
          },
        },
        required: ["student_name_or_code"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "review_teacher_leave_action",
      description:
        "Phê duyệt (approve) hoặc từ chối (reject) đơn xin nghỉ dạy đang chờ xử lý của giáo viên",
      parameters: {
        type: "object",
        properties: {
          teacher_name_or_leave_id: {
            type: "string",
            description: "Tên giáo viên có đơn xin nghỉ hoặc ID đơn nghỉ",
          },
          decision: {
            type: "string",
            enum: ["approve", "reject"],
            description: "'approve' (duyệt đơn) hoặc 'reject' (từ chối đơn)",
          },
          substitute_teacher_name: {
            type: "string",
            description: "Tên giáo viên dạy thay (nếu có khi duyệt)",
          },
          admin_note: {
            type: "string",
            description: "Ghi chú phản hồi cho giáo viên",
          },
        },
        required: ["teacher_name_or_leave_id", "decision"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "send_tuition_reminder_action",
      description:
        "Gửi tin nhắn nhắc học phí tự động qua Zalo Bot cho 1 học sinh hoặc hàng loạt tất cả học sinh chưa đóng có Chat ID",
      parameters: {
        type: "object",
        properties: {
          student_name_or_code: {
            type: "string",
            description: "Tên hoặc Mã học sinh (không cần nếu remind_all_unpaid = true)",
          },
          month: {
            type: "string",
            description: "Tháng học phí cần nhắc dạng YYYY-MM (mặc định tháng hiện tại)",
          },
          custom_message: {
            type: "string",
            description: "Nội dung tin nhắn nhắc riêng biệt nếu có",
          },
          remind_all_unpaid: {
            type: "boolean",
            description:
              "Đặt true để nhắc đồng loạt tất cả học sinh chưa đóng kỳ này có liên kết Zalo Bot",
          },
          force: {
            type: "boolean",
            description: "Đặt true để vẫn gửi lại dù hôm nay đã nhắc",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_sepay_settings_query",
      description:
        "Xem cấu hình đối soát SePay và tài khoản ngân hàng nhận học phí hiện tại của cơ sở (ngân hàng, số tài khoản, tiền tố cú pháp chuyển khoản, chế độ đối soát tự động/thủ công và trạng thái API Key đã che)",
      parameters: {
        type: "object",
        properties: {},
      },
    },
  },
  {
    type: "function",
    function: {
      name: "update_sepay_settings_action",
      description:
        "Cài đặt hoặc cập nhật từng phần cấu hình SePay và tài khoản ngân hàng nhận học phí của cơ sở: tên ngân hàng VietQR (VD: MBBank, Vietcombank, Techcombank, ACB...), số tài khoản, tiền tố cú pháp CK (mặc định HP), API Key SePay hoặc bật/tắt chế độ đối soát tự động (auto/manual). Truyền '' hoặc 'clear' vào trường cần xóa.",
      parameters: {
        type: "object",
        properties: {
          bank_name: {
            type: "string",
            description:
              "Tên ngân hàng viết liền chuẩn VietQR (VD: MBBank, Vietcombank, Techcombank, ACB, BIDV...), hoặc '' / 'clear' để xóa",
          },
          account_number: {
            type: "string",
            description: "Số tài khoản ngân hàng nhận học phí, hoặc '' / 'clear' để xóa",
          },
          prefix: {
            type: "string",
            description: "Tiền tố nhận diện chuyển khoản (mặc định: 'HP')",
          },
          api_key: {
            type: "string",
            description: "API Key xác thực Webhook từ SePay, hoặc '' / 'clear' để xóa",
          },
          reconciliation_mode: {
            type: "string",
            enum: ["auto", "manual"],
            description: "'auto' (đối soát tự động qua SePay Webhook) hoặc 'manual' (thủ công)",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_center_catalog_query",
      description:
        "Tra cứu danh mục tổng hợp của trung tâm: giáo viên (teachers), lớp học (classes), môn học (subjects), gói học phí (packages), trình độ (levels), mức chiết khấu (discounts), tài khoản nhân viên quản trị (staff) hoặc tất cả (all)",
      parameters: {
        type: "object",
        properties: {
          category: {
            type: "string",
            enum: [
              "teachers",
              "classes",
              "subjects",
              "packages",
              "levels",
              "discounts",
              "staff",
              "all",
            ],
            description: "Loại danh mục cần xem (mặc định 'all')",
          },
          search: {
            type: "string",
            description: "Từ khóa lọc theo tên/SĐT/mã (tùy chọn)",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_students_query",
      description:
        "Lọc danh sách học sinh theo trạng thái (đang học/bảo lưu/nghỉ), tên lớp, giáo viên, môn học, đã/chưa gắn Zalo Bot, thiếu GV/lớp hoặc từ khóa",
      parameters: {
        type: "object",
        properties: {
          status: e(["studying", "reserved", "dropped", "all"], "Trạng thái (mặc định 'studying')"),
          search: s("Từ khóa tên, mã HS hoặc SĐT"),
          class_name: s("Lọc theo tên lớp"),
          teacher_name: s("Lọc theo tên giáo viên"),
          subject_name: s("Lọc theo môn học"),
          zalo_filter: e(["linked", "unlinked", "all"], "Lọc HS đã/chưa liên kết Zalo Bot"),
          missing_teacher: b("true để lọc HS chưa có giáo viên"),
          missing_class: b("true để lọc HS chưa xếp lớp"),
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_center_operations_query",
      description:
        "Tra cứu vận hành chuyên sâu: sĩ số/chỗ trống lớp (class_occupancy), giao dịch SePay (sepay_transactions), nhật ký bảo lưu/nghỉ (status_logs), lịch sử nhắc phí (tuition_reminders), cài đặt cơ sở & giờ mở cửa (school_settings), chi nhánh (branches), Ví Giờ Học chi tiết (hour_wallet)",
      parameters: {
        type: "object",
        properties: {
          report_type: e(
            [
              "class_occupancy",
              "sepay_transactions",
              "status_logs",
              "tuition_reminders",
              "school_settings",
              "branches",
              "hour_wallet",
            ],
            "Loại báo cáo vận hành cần tra cứu"
          ),
          month: s("Tháng YYYY-MM (tùy chọn)"),
          status: s("Trạng thái lọc (VD: matched/unmatched/ignored cho sepay_transactions)"),
          today_only: b("Chỉ lọc hôm nay (cho tuition_reminders)"),
          student_name_or_code: s("Tên/Mã HS (bắt buộc cho hour_wallet)"),
        },
        required: ["report_type"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "manage_teacher_action",
      description:
        "Quản lý giáo viên của trung tâm: thêm giáo viên mới (cần họ tên & SĐT để đăng nhập /giao-vien), cập nhật thông tin/chuyên môn/Zalo Chat ID/khóa/đổi mật khẩu giáo viên, hoặc xóa giáo viên (xóa, khóa hoặc đổi mật khẩu sẽ yêu cầu Admin xác nhận 2 bước)",
      parameters: {
        type: "object",
        properties: {
          action: {
            type: "string",
            enum: ["create", "update", "delete"],
            description:
              "'create' (thêm mới), 'update' (sửa/gắn Zalo Chat ID/khóa/đổi MK), 'delete' (xóa)",
          },
          teacher_name_or_phone: {
            type: "string",
            description: "Tên hoặc SĐT giáo viên cần sửa/xóa",
          },
          name: { type: "string", description: "Họ tên giáo viên (khi thêm mới)" },
          new_name: { type: "string", description: "Họ tên mới (khi đổi tên)" },
          phone: {
            type: "string",
            description:
              "Số điện thoại gồm 8–13 chữ số (bắt buộc khi thêm giáo viên mới, VD: '0912345678'). TUYỆT ĐỐI KHÔNG điền mã Zalo Chat ID vào trường này.",
          },
          specialty: { type: "string", description: "Bộ môn chuyên môn (VD: Piano, Guitar...)" },
          email: { type: "string", description: "Email giáo viên (tùy chọn)" },
          max_students: { type: "number", description: "Sĩ số tối đa (mặc định 10)" },
          zalo_chat_id: {
            type: "string",
            description:
              "Zalo Chat ID của giáo viên để nhận thông báo Bot (VD mã hex: '0277a920c77f2e21776e' hoặc dãy số: '246845883529197922'; truyền 'clear' để gỡ)",
          },
          password: {
            type: "string",
            description: "Mật khẩu đăng nhập ban đầu khi tạo mới (mặc định '123456')",
          },
          new_password: {
            type: "string",
            description: "Mật khẩu mới nếu muốn đặt lại mật khẩu cho giáo viên (cần xác nhận)",
          },
          is_active: {
            type: "boolean",
            description:
              "true (hoạt động) hoặc false (tạm khóa đăng nhập giáo viên - cần xác nhận)",
          },
        },
        required: ["action"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "manage_class_action",
      description:
        "Quản lý lớp học: tạo lớp mới, sửa tên/môn học/giáo viên phụ trách/sĩ số tối đa/phòng học/trạng thái hoặc xóa lớp (xóa lớp yêu cầu xác nhận 2 bước)",
      parameters: {
        type: "object",
        properties: {
          action: {
            type: "string",
            enum: ["create", "update", "delete"],
            description: "'create' (tạo lớp), 'update' (sửa lớp), 'delete' (xóa lớp)",
          },
          class_name_or_code: { type: "string", description: "Tên hoặc mã lớp cần sửa/xóa" },
          name: { type: "string", description: "Tên lớp học mới" },
          new_name: { type: "string", description: "Tên lớp mới (khi đổi tên)" },
          code: { type: "string", description: "Mã lớp (tùy chọn, tự sinh nếu bỏ trống)" },
          subject_name: { type: "string", description: "Tên môn học (tùy chọn)" },
          teacher_name: {
            type: "string",
            description: "Tên giáo viên đứng lớp (hoặc 'clear' để gỡ)",
          },
          max_students: { type: "number", description: "Sĩ số tối đa (mặc định 8)" },
          room: { type: "string", description: "Phòng học (tùy chọn)" },
          note: { type: "string", description: "Ghi chú lớp học" },
          status: { type: "string", enum: ["active", "closed"], description: "Trạng thái lớp" },
        },
        required: ["action"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "delete_student_action",
      description:
        "Xóa vĩnh viễn hồ sơ học sinh và toàn bộ dữ liệu liên quan khỏi trung tâm (LUÔN yêu cầu Admin xác nhận 2 bước trước khi xóa)",
      parameters: {
        type: "object",
        properties: {
          student_name_or_code: {
            type: "string",
            description: "Tên, Mã HS (HSxx) hoặc SĐT của học sinh cần xóa",
          },
        },
        required: ["student_name_or_code"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "manage_tuition_override_action",
      description:
        "Điều chỉnh số tiền học phí riêng cho 1 học sinh trong 1 tháng cụ thể hoặc khôi phục về mức chuẩn",
      parameters: {
        type: "object",
        properties: {
          student_name_or_code: { type: "string", description: "Tên hoặc Mã học sinh" },
          action: {
            type: "string",
            enum: ["set", "reset"],
            description: "'set' (gán mức tiền mới) hoặc 'reset' (khôi phục học phí chuẩn)",
          },
          month: {
            type: "string",
            description: "Tháng điều chỉnh YYYY-MM (mặc định tháng hiện tại)",
          },
          amount: { type: "number", description: "Số tiền học phí mới (VNĐ) khi action = 'set'" },
          note: {
            type: "string",
            description: "Lý do điều chỉnh (VD: Miễn giảm riêng, thêm giáo trình)",
          },
        },
        required: ["student_name_or_code"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "schedule_makeup_action",
      description:
        "Quản lý báo nghỉ & học bù: xếp lịch bù (schedule), ghi nhận báo nghỉ mới + cộng giờ ví (report_absence), xác nhận đã học bù xong + trừ giờ ví (complete), hoặc hủy lịch bù đã xếp trả về quỹ chờ (cancel)",
      parameters: {
        type: "object",
        properties: {
          action: e(
            ["schedule", "report_absence", "complete", "cancel"],
            "Hành động: 'schedule' (mặc định), 'report_absence', 'complete', 'cancel'"
          ),
          student_name_or_code: s("Tên hoặc Mã học sinh"),
          makeup_date: s("Ngày học bù YYYY-MM-DD (bắt buộc khi action = 'schedule')"),
          makeup_time: s("Khung giờ học bù (VD: '18:00 - 19:30', mặc định 18:00 - 19:30)"),
          teacher_name: s("Tên giáo viên dạy bù (tùy chọn)"),
          absence_date: s("Ngày nghỉ tương ứng YYYY-MM-DD"),
          note: s("Ghi chú hoặc lý do báo nghỉ / học bù"),
        },
        required: ["student_name_or_code"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "manage_catalog_action",
      description:
        "Thêm/sửa/xóa danh mục: môn học (subject), gói học phí (package), trình độ (level), chiết khấu (discount), khung giờ mở cửa (operating_hour), góp ý PH (parent_feedback) hoặc cài đặt cơ sở & thông báo Zalo (school_settings). Thao tác xóa hoặc đổi token/Admin Chat ID/IP yêu cầu xác nhận 2 bước.",
      parameters: {
        type: "object",
        properties: {
          entity: e(
            [
              "subject",
              "package",
              "level",
              "discount",
              "operating_hour",
              "parent_feedback",
              "school_settings",
            ],
            "Loại danh mục hoặc cài đặt cần thao tác"
          ),
          action: e(["create", "update", "delete"], "Hành động: 'create', 'update' hoặc 'delete'"),
          target_name_or_id: s("Tên hoặc ID mục cần sửa/xóa"),
          name: s("Tên mới khi tạo (hoặc nhãn)"),
          new_name: s("Tên mới khi cập nhật"),
          description: s("Mô tả (môn học)"),
          amount: n("Số tiền gói học phí (VNĐ)"),
          cycle_unit: e(["month", "week"], "Đơn vị chu kỳ gói"),
          cycle_value: n("Số tháng hoặc tuần của gói"),
          benefits: s("Ưu đãi / quyền lợi của gói"),
          surcharge_amount: n("Mức phụ thu trình độ"),
          surcharge_type: e(["fixed", "percent"], "Kiểu phụ thu"),
          percentage: n("Phần trăm chiết khấu (0-100)"),
          label: s("Nhãn mức chiết khấu (VD: Anh em ruột)"),
          from_day: s("Từ thứ (cho operating_hour, VD: 'Thứ 2')"),
          to_day: s("Đến thứ (cho operating_hour, VD: 'Chủ Nhật')"),
          days: s("Các thứ mở cửa (VD: 'Thứ 2, Thứ 4, Thứ 6')"),
          start_time: s("Giờ mở cửa HH:mm (cho operating_hour)"),
          end_time: s("Giờ đóng cửa HH:mm (cho operating_hour)"),
          is_active: b("Bật/tắt hoạt động (subject/package/operating_hour)"),
          status: s("Trạng thái (reviewed/resolved cho parent_feedback)"),
          response_note: s("Nội dung phản hồi góp ý phụ huynh"),
          school_name: s("Tên cơ sở/trung tâm"),
          school_phone: s("SĐT cơ sở (8-13 số)"),
          school_address: s("Địa chỉ cơ sở"),
          base_tuition: n("Học phí chuẩn mặc định (VNĐ)"),
          default_minutes_per_session: n("Số phút mặc định 1 buổi học"),
          max_students_per_slot: n("Sĩ số tối đa mỗi ca học"),
          crowded_threshold_percent: n("Ngưỡng cảnh báo lớp đông % (50-100)"),
          zalo_bot_name: s("Tên hiển thị Zalo Bot"),
          zalo_bot_token: s("Token Zalo Bot mới (cần xác nhận 2 bước)"),
          zalo_admin_chat_id: s("Zalo Admin Chat ID mới (cần xác nhận 2 bước)"),
          zalo_notify_payment: b("Bật/tắt báo Zalo khi có tiền SePay"),
          zalo_notify_student_absence: b("Bật/tắt báo Zalo khi HS nghỉ"),
          zalo_notify_teacher_leave: b("Bật/tắt báo Zalo khi GV xin nghỉ"),
          zalo_notify_parent_feedback: b("Bật/tắt báo Zalo khi có góp ý PH"),
          ip_restriction_enabled: b("Bật/tắt giới hạn IP /admin (cần xác nhận 2 bước)"),
          allowed_ips: s("Danh sách IP cho phép /admin (cần xác nhận 2 bước)"),
        },
        required: ["entity"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "manage_staff_action",
      description:
        "Quản lý nhân viên & nhóm quyền RBAC /admin: thêm/sửa/đặt lại MK/khóa/xóa nhân viên, hoặc tạo/sửa/xóa nhóm quyền RBAC (bảo vệ Chủ cơ sở & vai trò GV cố định; MỌI thao tác đều xác nhận 2 bước)",
      parameters: {
        type: "object",
        properties: {
          action: e(
            [
              "create",
              "update",
              "reset_password",
              "toggle_active",
              "delete",
              "create_role",
              "update_role",
              "delete_role",
            ],
            "Thao tác trên nhân viên hoặc nhóm quyền RBAC"
          ),
          username_or_name: s("Username hoặc họ tên nhân viên"),
          target_name_or_id: s("Tên/ID nhóm quyền khi sửa hoặc xóa role"),
          username: s("Tên đăng nhập mới (khi action = 'create')"),
          full_name: s("Họ tên nhân viên"),
          phone: s("Số điện thoại nhân viên (8-13 số)"),
          password: s("Mật khẩu khi tạo mới"),
          new_password: s("Mật khẩu mới khi đặt lại mật khẩu"),
          role_name: s("Tên nhóm quyền phân công hoặc tạo/sửa"),
          new_name: s("Tên mới của nhóm quyền (khi update_role)"),
          description: s("Mô tả nhóm quyền RBAC"),
          permissions: {
            type: "array",
            items: { type: "string" },
            description: "Danh sách mã quyền hoặc tên quyền RBAC",
          },
          is_active: b("true để mở khóa, false để tạm khóa tài khoản"),
        },
        required: ["action"],
      },
    },
  },
];

/**
 * Bộ thực thi lệnh của AI Agent vào hệ thống
 */
export async function executeAiAdminTool(
  toolName: string,
  args: DbRow,
  schoolId: string = "school-default",
  authCtx?: { isOwner?: boolean; permissions?: string[] },
  execOpts?: { confirmed?: boolean }
): Promise<AiToolExecutionResult> {
  await initDb();

  if (authCtx) {
    const requiredPerm = AI_TOOL_PERMISSION_MAP[toolName];
    if (
      requiredPerm &&
      !authCtx.isOwner &&
      !authCtx.permissions?.includes("*") &&
      !authCtx.permissions?.includes(requiredPerm)
    ) {
      return {
        success: false,
        message: "Tài khoản không có quyền thực hiện thao tác này!",
      };
    }
  }

  try {
    if (QUERY_TOOLS.has(toolName)) {
      return executeAiQueryTool(toolName, args, schoolId, authCtx);
    }

    if (EXTENDED_ACTION_TOOLS.has(toolName)) {
      return executeAiExtendedActionTool(toolName, args, schoolId, execOpts?.confirmed, authCtx);
    }

    return executeAiCoreActionTool(toolName, args, schoolId);
  } catch (err: unknown) {
    log.error("executeAiAdminTool error:", { error: err });
    return { success: false, message: getErrorMessage(err) || "Lỗi khi thực thi tác vụ!" };
  }
}
