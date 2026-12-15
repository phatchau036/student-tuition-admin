import type { DbRow, MonthFormat, Student } from "@/lib/types";
import { formatMonthDisplay, formatVND } from "@/lib/tuition";
import { buildSepayTransferContent, buildVietQrImageUrl } from "@/lib/sepayWebhookParser";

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
  if (student.payment_status === "paid") {
    return student.previous_debt_amount && student.previous_debt_amount > 0
      ? student.previous_debt_amount
      : 0;
  }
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
  month?: string;
  includeMonth?: boolean;
}): string {
  const {
    amount,
    studentCodeOrPhone,
    schoolName,
    sepayBankName,
    sepayAccountNumber,
    sepayPrefix,
    month,
    includeMonth,
  } = params;
  const addInfo = buildSepayTransferContent({
    prefix: sepayPrefix,
    studentCodeOrPhone,
    month,
    includeMonth,
  });
  return buildVietQrImageUrl({
    bankName: sepayBankName,
    accountNumber: sepayAccountNumber,
    amount,
    addInfo,
    accountName: schoolName,
  });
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
  const includeMonth = !student.is_overdue;
  const transferContent = buildSepayTransferContent({
    prefix: sepayPrefix,
    studentCodeOrPhone: codeOrPhone,
    month,
    includeMonth,
  });
  const vietQrUrl = buildVietQrUrl({
    amount,
    studentCodeOrPhone: codeOrPhone,
    schoolName: centerLabel,
    sepayBankName,
    sepayAccountNumber,
    sepayPrefix,
    month,
    includeMonth,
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
  let addedOverrideItem = false;
  try {
    const items = JSON.parse(student.monthly_override?.items_json || "[]");
    if (Array.isArray(items) && items.length > 0) {
      items.forEach((it: DbRow) => {
        addedOverrideItem = true;
        breakdownParts.push(
          `  • ${it.name}: ${it.type === "add" ? "+" : "-"}${formatVND(Number(it.amount) || 0)}`
        );
      });
    }
  } catch {
    /* Bỏ qua JSON lỗi để không gián đoạn mẫu tin nhắn */
  }
  if (student.monthly_override && !addedOverrideItem) {
    const monthlyBase = student.monthly_standard_tuition ?? student.standard_tuition ?? 0;
    const diff = student.monthly_override.amount - monthlyBase;
    const noteLabel = student.monthly_override.note?.trim();
    if (diff !== 0 || noteLabel) {
      const diffStr = `${diff >= 0 ? "+" : "-"}${formatVND(Math.abs(diff))}`;
      breakdownParts.push(
        noteLabel
          ? `  • Điều chỉnh tháng (${noteLabel}): ${diffStr}`
          : `  • Điều chỉnh riêng tháng này: ${diffStr}`
      );
    }
  }
  const breakdownBlock =
    breakdownParts.length > 0 ? `\n- Chi tiết cấu thành:\n${breakdownParts.join("\n")}` : "";

  const overdueLine =
    student.is_overdue && student.previous_debt_amount && student.previous_debt_amount > 0
      ? student.payment_status === "paid"
        ? `\n  (Khoản nợ cũ ${student.unpaid_months_count || 1} tháng trước: ${formatVND(student.previous_debt_amount)})`
        : `\n  (Đã bao gồm nợ cũ ${Math.max(1, (student.unpaid_months_count || 1) - 1)} tháng trước: ${formatVND(student.previous_debt_amount)})`
      : "";

  let bankBlock = "";
  if (sepayBankName && sepayAccountNumber) {
    bankBlock = `\n- Thông tin chuyển khoản:
  • Ngân hàng: ${sepayBankName.toUpperCase()}
  • Số tài khoản: ${sepayAccountNumber}
  • Chủ tài khoản: ${centerLabel}
  • Cú pháp CK: ${transferContent}`;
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
