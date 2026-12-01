import { getDb, initDb } from "@/lib/db";
import {
  getSchoolSettings,
  SchoolSettings,
  syncLegacyDefaultSchoolSettings,
  updateSchoolSettings,
} from "@/server/settings/schoolSettings";
import {
  maskSepayApiKey,
  normalizeReconciliationMode,
  normalizeSepayAccountNumber,
  normalizeSepayApiKey,
  normalizeSepayBankName,
  normalizeSepayPrefix,
} from "@/lib/aiSepaySettings";
import { formatConfirmationPrompt } from "@/lib/aiConfirmGuard";
import type { AiToolExecutionResult } from "@/lib/aiCenterManageTool";
import type { DbRow } from "@/lib/types";

async function readEffectiveSepayState(schoolId: string): Promise<{
  bankName: string;
  accountNumber: string;
  prefix: string;
  apiKey: string;
  reconciliationMode: "auto" | "manual";
}> {
  const db = getDb();
  const [schoolCfg, settingsRes] = await Promise.all([
    getSchoolSettings(schoolId),
    db.execute(
      `SELECT key, value FROM settings
       WHERE key IN ('reconciliation_mode', 'sepay_bank_name', 'sepay_account_number', 'sepay_prefix', 'sepay_api_key')`
    ),
  ]);

  const legacyMap: Record<string, string> = {};
  for (const row of settingsRes.rows) {
    legacyMap[String(row.key)] = String(row.value || "");
  }

  const isDefaultSchool = !schoolId || schoolId === "school-default";
  const bankName = (
    schoolCfg.sepay_bank_name || (isDefaultSchool ? legacyMap.sepay_bank_name || "" : "")
  ).trim();
  const accountNumber = (
    schoolCfg.sepay_account_number || (isDefaultSchool ? legacyMap.sepay_account_number || "" : "")
  ).trim();
  const prefix = (
    schoolCfg.sepay_prefix || (isDefaultSchool ? legacyMap.sepay_prefix || "HP" : "HP")
  )
    .trim()
    .toUpperCase();
  const apiKey = (
    schoolCfg.sepay_api_key || (isDefaultSchool ? legacyMap.sepay_api_key || "" : "")
  ).trim();
  const reconciliationMode =
    schoolCfg.reconciliation_mode === "auto" ||
    (isDefaultSchool &&
      schoolCfg.reconciliation_mode !== "manual" &&
      legacyMap.reconciliation_mode === "auto")
      ? "auto"
      : "manual";

  return { bankName, accountNumber, prefix: prefix || "HP", apiKey, reconciliationMode };
}

export async function querySepaySettings(
  schoolId: string
): Promise<{ success: boolean; message: string; data?: DbRow }> {
  await initDb();
  const state = await readEffectiveSepayState(schoolId);
  const maskedKey = maskSepayApiKey(state.apiKey);
  const vietqrReady = Boolean(state.bankName && state.accountNumber);

  const lines = [
    "💳 CẤU HÌNH ĐỐI SOÁT SEPAY & CHUYỂN KHOẢN:",
    `• Chế độ đối soát: ${state.reconciliationMode === "auto" ? "Tự động SePay (auto)" : "Thủ công (manual)"}`,
    `• Ngân hàng (VietQR): ${state.bankName || "Chưa cài đặt"}`,
    `• Số tài khoản: ${state.accountNumber || "Chưa cài đặt"}`,
    `• Tiền tố cú pháp CK: ${state.prefix} (VD: ${state.prefix} HS01)`,
    `• API Key SePay: ${maskedKey}`,
    `• Webhook endpoint: /api/sepay/webhook`,
    `• Tạo mã VietQR tự động: ${vietqrReady ? "Sẵn sàng" : "Chưa đủ thông tin (cần Ngân hàng + Số tài khoản)"}`,
  ];

  return {
    success: true,
    message: lines.join("\n"),
    data: {
      reconciliation_mode: state.reconciliationMode,
      sepay_bank_name: state.bankName,
      sepay_account_number: state.accountNumber,
      sepay_prefix: state.prefix,
      api_key_masked: maskedKey,
      has_api_key: Boolean(state.apiKey),
      vietqr_ready: vietqrReady,
    },
  };
}

export async function updateSepaySettings(
  schoolId: string,
  args: DbRow,
  confirmed?: boolean
): Promise<AiToolExecutionResult> {
  await initDb();
  const db = getDb();

  const bankRes = normalizeSepayBankName(args.bank_name);
  if (bankRes.mode === "invalid") return { success: false, message: bankRes.reason };

  const accRes = normalizeSepayAccountNumber(args.account_number);
  if (accRes.mode === "invalid") return { success: false, message: accRes.reason };

  const prefixRes = normalizeSepayPrefix(args.prefix);
  if (prefixRes.mode === "invalid") return { success: false, message: prefixRes.reason };

  const apiKeyRes = normalizeSepayApiKey(args.api_key);
  if (apiKeyRes.mode === "invalid") return { success: false, message: apiKeyRes.reason };

  const modeRes = normalizeReconciliationMode(args.reconciliation_mode);
  if (modeRes.mode === "invalid") return { success: false, message: modeRes.reason };

  const schoolPatch: Partial<SchoolSettings> = {};
  const changedParts: string[] = [];

  if (bankRes.mode !== "omit") {
    schoolPatch.sepay_bank_name = bankRes.value;
    changedParts.push(`Ngân hàng: ${bankRes.value || "Đã xóa"}`);
  }
  if (accRes.mode !== "omit") {
    schoolPatch.sepay_account_number = accRes.value;
    changedParts.push(`STK: ${accRes.value || "Đã xóa"}`);
  }
  if (prefixRes.mode === "set") {
    schoolPatch.sepay_prefix = prefixRes.value;
    changedParts.push(`Tiền tố: ${prefixRes.value}`);
  }
  if (apiKeyRes.mode !== "omit") {
    schoolPatch.sepay_api_key = apiKeyRes.value;
    changedParts.push(`API Key: ${apiKeyRes.value ? maskSepayApiKey(apiKeyRes.value) : "Đã xóa"}`);
  }

  let nextReconciliationMode: "auto" | "manual" | undefined;
  if (modeRes.mode === "set") {
    nextReconciliationMode = modeRes.value;
    schoolPatch.reconciliation_mode = modeRes.value;
    changedParts.push(
      `Chế độ: ${modeRes.value === "auto" ? "Tự động SePay (auto)" : "Thủ công (manual)"}`
    );
  } else if (schoolPatch.sepay_api_key) {
    nextReconciliationMode = "auto";
    schoolPatch.reconciliation_mode = "auto";
    changedParts.push("Chế độ: Tự động SePay (auto)");
  }

  if (Object.keys(schoolPatch).length === 0 && !nextReconciliationMode) {
    return {
      success: false,
      message:
        "Chưa có thông tin cấu hình SePay nào mới để cập nhật (cần ít nhất 1 trường: ngân hàng, số tài khoản, tiền tố, API key hoặc chế độ đối soát).",
    };
  }

  if (apiKeyRes.mode !== "omit" && !confirmed) {
    return {
      success: true,
      requires_confirmation: true,
      confirm_args: args,
      message: formatConfirmationPrompt({
        actionTitle: "Cập nhật khóa bảo mật API Key SePay",
        targetLabel: `Cổng đối soát SePay cơ sở ${schoolId}`,
        details: changedParts,
        warning:
          "API Key SePay dùng để xác thực Webhook thanh toán tự động; thay đổi sai sẽ làm Webhook SePay bị từ chối.",
      }),
    };
  }

  if (Object.keys(schoolPatch).length > 0) {
    const saved = await updateSchoolSettings(schoolId, schoolPatch);
    if (!saved) {
      return {
        success: false,
        message: "Không thể lưu cấu hình SePay vào cơ sở dữ liệu.",
      };
    }
    await syncLegacyDefaultSchoolSettings(schoolId);
  }

  if (nextReconciliationMode && (!schoolId || schoolId === "school-default")) {
    await db.execute({
      sql: "INSERT INTO settings (key, value) VALUES ('reconciliation_mode', ?) ON CONFLICT(key) DO UPDATE SET value = ?",
      args: [nextReconciliationMode, nextReconciliationMode],
    });
  }

  const finalState = await readEffectiveSepayState(schoolId);
  const maskedFinalKey = maskSepayApiKey(finalState.apiKey);
  const vietqrReady = Boolean(finalState.bankName && finalState.accountNumber);

  const summary = [
    `✅ Đã cập nhật cấu hình SePay: ${changedParts.join(" | ")}.`,
    `• Cú pháp chuyển khoản hiện tại: ${finalState.prefix} HS01 | VietQR: ${vietqrReady ? `Sẵn sàng (${finalState.bankName} - ${finalState.accountNumber})` : "Chưa đủ Ngân hàng/STK"} | API Key: ${maskedFinalKey}.`,
  ].join("\n");

  return {
    success: true,
    message: summary,
    data: {
      reconciliation_mode: finalState.reconciliationMode,
      sepay_bank_name: finalState.bankName,
      sepay_account_number: finalState.accountNumber,
      sepay_prefix: finalState.prefix,
      api_key_masked: maskedFinalKey,
      has_api_key: Boolean(finalState.apiKey),
      vietqr_ready: vietqrReady,
    },
  };
}
