import type { DbRow, MonthFormat, Student } from "@/lib/types";
import { formatMonthDisplay, formatVND } from "@/lib/tuition";

export interface TuitionReminderContext {
  student: Student;
  month: string;
  monthFormat?: MonthFormat;
  schoolName?: string;
  sepayBankName?: string;
  sepayAccountNumber?: string;
  sepayPrefix?: string;
}

export function getEffectiveReminderAmount(student: Student): number {
  if (student.is_overdue && student.total_tuition_due && student.total_tuition_due > 0) {
    return student.total_tuition_due;
  }
  return student.current_tuition || 0;
}

export function buildVietQrUrl(params: {
  amount: number;
  studentCodeOrPhone: string;
  schoolName?: string;
  sepayBankName?: string;
  sepayAccountNumber?: string;
  sepayPrefix?: string;
}): string {
  const { amount, studentCodeOrPhone, schoolName, sepayBankName, sepayAccountNumber, sepayPrefix } =
    params;
  if (!sepayBankName || !sepayAccountNumber || amount <= 0) return "";
  const cleanBank = sepayBankName.trim().toLowerCase();
  const cleanAccount = sepayAccountNumber.trim();
  const addInfo = `${sepayPrefix || "HP"}+${studentCodeOrPhone}`.replace(/\s+/g, "+");
  const accountName = encodeURIComponent((schoolName || "TRUNG TAM").trim());
  return `https://img.vietqr.io/image/${cleanBank}-${cleanAccount}-compact2.png?amount=${amount}&addInfo=${addInfo}&accountName=${accountName}`;
}

export function buildTuitionReminderMessage(ctx: TuitionReminderContext): {
  amount: number;
  vietQrUrl: string;
  message: string;
} {
  const {
    student,
    month,
    monthFormat = "vietnamese",
    schoolName = "Trung tâm",
    sepayBankName = "",
    sepayAccountNumber = "",
    sepayPrefix = "HP",
  } = ctx;
  const centerLabel = schoolName.trim() || "Trung tâm";
  const monthDisplay = formatMonthDisplay(month, monthFormat);
  const amount = getEffectiveReminderAmount(student);
  const codeOrPhone = student.student_code || student.phone || "";
  const vietQrUrl = buildVietQrUrl({
    amount,
    studentCodeOrPhone: codeOrPhone,
    schoolName: centerLabel,
    sepayBankName,
    sepayAccountNumber,
    sepayPrefix,
  });

  const breakdownParts: string[] = [];
  if (student.level_surcharge && student.level_surcharge > 0) {
    breakdownParts.push(
      `  • Phụ thu trình độ (${student.level_name || "Trình độ"}): +${formatVND(student.level_surcharge)}`
    );
  }
  if (student.is_discount_enabled && student.discount_percent > 0) {
    breakdownParts.push(`  • Chiết khấu ưu đãi: -${student.discount_percent}%`);
  }
  try {
    const items = JSON.parse(student.monthly_override?.items_json || "[]");
    if (Array.isArray(items)) {
      items.forEach((it: DbRow) => {
        breakdownParts.push(
          `  • ${it.name}: ${it.type === "add" ? "+" : "-"}${formatVND(Number(it.amount) || 0)}`
        );
      });
    }
  } catch {
    /* Bỏ qua JSON lỗi để không gián đoạn mẫu tin nhắn */
  }
  const breakdownBlock =
    breakdownParts.length > 0 ? `\n- Chi tiết cấu thành:\n${breakdownParts.join("\n")}` : "";

  const overdueLine =
    student.is_overdue && student.unpaid_months_count && student.unpaid_months_count > 1
      ? `\n  (Đã bao gồm nợ cũ ${student.unpaid_months_count - 1} tháng: ${formatVND(student.previous_debt_amount || 0)})`
      : "";

  let bankBlock = "";
  if (sepayBankName && sepayAccountNumber) {
    bankBlock = `\n- Thông tin chuyển khoản:
  • Ngân hàng: ${sepayBankName.toUpperCase()}
  • Số tài khoản: ${sepayAccountNumber}
  • Chủ tài khoản: ${centerLabel}
  • Cú pháp CK: ${sepayPrefix || "HP"} ${codeOrPhone}`;
    if (vietQrUrl) {
      bankBlock += `\n  • Link QR thanh toán nhanh: ${vietQrUrl}`;
    }
  }

  const message = `Kính gửi Quý phụ huynh học sinh ${student.name},
${centerLabel} xin thông báo học phí kỳ ${monthDisplay}:
- Học sinh: ${student.name} (${student.class_name || student.level_name || "Lớp học"})
- Gói áp dụng: ${student.tuition_package_name || "Gói học phí chuẩn"}${breakdownBlock}
- Tổng học phí cần thanh toán: ${formatVND(amount)}${overdueLine}${bankBlock}

Quý phụ huynh vui lòng hoàn tất học phí để trung tâm duy trì lịch học ổn định cho bé. Nếu đã thanh toán, xin vui lòng bỏ qua thông báo này.
${centerLabel} xin trân trọng cảm ơn!`;

  return { amount, vietQrUrl, message };
}
