import crypto from "crypto";

export function computeZaloWebhookSecret(token: string): string {
  return crypto.createHash("md5").update(token.trim()).digest("hex");
}
