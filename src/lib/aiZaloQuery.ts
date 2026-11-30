import { getDb, initDb } from "@/lib/db";
import { dedupeRecentZaloChats } from "@/lib/zaloBotPayload";
import { getSchoolSettings } from "@/server/settings/schoolSettings";
import { normalizeVietnameseText, stripVietnameseDiacritics } from "@/lib/aiCatalogMatch";
import { STRICT_SCHOOL_SCOPE } from "@/lib/aiToolsQuery";
import type { DbRow } from "@/lib/types";

function formatZaloTimeLabel(timestampMs: number): string {
  if (!timestampMs || !Number.isFinite(timestampMs)) return "";
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      hour: "2-digit",
      minute: "2-digit",
      day: "2-digit",
      month: "2-digit",
    }).format(new Date(timestampMs));
  } catch {
    return "";
  }
}

export async function queryRecentZaloChats(
  schoolId: string,
  searchName?: unknown
): Promise<{ success: boolean; message: string; data?: DbRow }> {
  await initDb();
  const db = getDb();

  const [schoolCfg, inboundRes, linkedStudentsRes] = await Promise.all([
    getSchoolSettings(schoolId),
    db.execute({
      sql: `SELECT chat_id, from_name, message_text, unixepoch(received_at) as date
            FROM zalo_inbound_messages
            WHERE ${STRICT_SCHOOL_SCOPE}
            ORDER BY received_at DESC, id DESC
            LIMIT 100`,
      args: [schoolId, schoolId],
    }),
    db.execute({
      sql: `SELECT name, student_code, zalo_chat_id
            FROM students
            WHERE ${STRICT_SCHOOL_SCOPE}
              AND zalo_chat_id IS NOT NULL
              AND TRIM(zalo_chat_id) != ''`,
      args: [schoolId, schoolId],
    }),
  ]);

  const adminChatId = schoolCfg.zalo_admin_chat_id.trim();
  const deduped = dedupeRecentZaloChats(
    inboundRes.rows.map((r) => ({
      chat_id: String(r.chat_id || "").trim(),
      from_name: String(r.from_name || "Người dùng Zalo"),
      text: String(r.message_text || ""),
      date: Number(r.date || 0) * 1000,
    }))
  );

  const linkedStudentsByChatId = new Map<string, string[]>();
  for (const r of linkedStudentsRes.rows) {
    const chatId = String(r.zalo_chat_id || "").trim();
    if (!chatId) continue;
    const label = r.student_code ? `${r.name} (${r.student_code})` : String(r.name || "");
    const existing = linkedStudentsByChatId.get(chatId) || [];
    if (label) existing.push(label);
    linkedStudentsByChatId.set(chatId, existing);
  }

  const rawSearch = String(searchName || "").trim();
  const qNorm = normalizeVietnameseText(rawSearch);
  const qAscii = stripVietnameseDiacritics(rawSearch);

  const filtered = rawSearch
    ? deduped.filter((c) => {
        const linkedText = (linkedStudentsByChatId.get(c.chat_id) || []).join(" ");
        return (
          normalizeVietnameseText(c.from_name).includes(qNorm) ||
          stripVietnameseDiacritics(c.from_name).includes(qAscii) ||
          c.chat_id.toLowerCase().includes(rawSearch.toLowerCase()) ||
          normalizeVietnameseText(linkedText).includes(qNorm) ||
          stripVietnameseDiacritics(linkedText).includes(qAscii)
        );
      })
    : deduped;

  if (filtered.length === 0) {
    const adminHint =
      !rawSearch && adminChatId ? `\n• Chat ID Admin đang cấu hình: ${adminChatId}` : "";
    return {
      success: true,
      message: rawSearch
        ? `Không tìm thấy người dùng Zalo nào gần đây khớp với "${rawSearch}". Phụ huynh/học sinh cần nhắn chữ "Hi" cho Zalo Bot trước để hệ thống ghi nhận Chat ID.`
        : `Chưa có người dùng nào nhắn tin cho Zalo Bot gần đây. Hãy nhờ phụ huynh hoặc học sinh nhắn chữ "Hi" cho Bot trước để hệ thống ghi nhận Zalo Chat ID.${adminHint}`,
      data: {
        total: 0,
        admin_chat_id: adminChatId || null,
        chats: [],
      },
    };
  }

  const topChats = filtered.slice(0, 15);
  const lines = [
    `💬 DANH SÁCH ZALO CHAT ID GẦN ĐÂY (${filtered.length}${rawSearch ? ` khớp "${rawSearch}"` : ""}):`,
  ];

  for (const c of topChats) {
    const linked = linkedStudentsByChatId.get(c.chat_id) || [];
    const tags: string[] = [];
    if (adminChatId && c.chat_id === adminChatId) tags.push("Admin");
    if (linked.length > 0) tags.push(`Đã gắn: ${linked.join(", ")}`);
    const tagStr = tags.length > 0 ? ` [${tags.join(" | ")}]` : "";
    const timeStr = formatZaloTimeLabel(c.date);
    const snippet = c.text ? ` — "${c.text.slice(0, 50)}"` : "";
    const meta = [timeStr ? `lúc ${timeStr}` : "", snippet].filter(Boolean).join("");
    lines.push(`• ${c.from_name} — Chat ID: \`${c.chat_id}\`${tagStr}${meta}`);
  }

  if (filtered.length > 15) {
    lines.push(`... và ${filtered.length - 15} cuộc trò chuyện khác.`);
  }

  return {
    success: true,
    message: lines.join("\n"),
    data: {
      total: filtered.length,
      admin_chat_id: adminChatId || null,
      chats: topChats.map((c) => ({
        chat_id: c.chat_id,
        from_name: c.from_name,
        text: c.text,
        date: c.date,
        is_admin: Boolean(adminChatId && c.chat_id === adminChatId),
        linked_students: linkedStudentsByChatId.get(c.chat_id) || [],
      })),
    },
  };
}
