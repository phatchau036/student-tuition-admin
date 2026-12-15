/**
 * admin-tuition-reminders.service.ts - Tang nghiep vu & truy cap du lieu cho endpoint tuong ung.
 *
 * Toan bo truy van SQL cua endpoint nam tai day. Cac file route handler
 * chi con lop chuyen tiep mong (nhan Request -> goi handler -> tra Response).
 *
 * Tu dong tach tu route handler trong Giai doan 2.
 */
import { NextResponse } from "next/server";
import { getDb, initDb } from "@/lib/db";
import {
  assertEntityInAdminScope,
  getAdminFromRequest,
  isSchoolInAdminScope,
  resolveSchoolScopeForAdmin,
} from "@/lib/authHelper";
import { createLogger } from "@/lib/logger";
import { getVietnamNowParts } from "@/lib/sepayWebhookParser";
import { getSchoolSettings } from "@/server/settings/schoolSettings";

/** Chuẩn hóa timestamp SQLite (`YYYY-MM-DD HH:MM:SS` UTC không có `Z`) sang ISO UTC và ngày VN (`YYYY-MM-DD`). */
function normalizeReminderTimestamp(raw: string): { isoUtc: string; vnDate: string } {
  const s = String(raw || "").trim();
  if (!s) return { isoUtc: "", vnDate: "" };
  const isoUtc = /^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}/.test(s) ? `${s.replace(" ", "T")}Z` : s;
  const parsed = new Date(isoUtc);
  if (Number.isNaN(parsed.getTime())) {
    return { isoUtc: s, vnDate: s.slice(0, 10) };
  }
  const vnDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(parsed);
  return { isoUtc: parsed.toISOString(), vnDate };
}
import { getErrorMessage } from "@/lib/errors";
import { sendZaloBotTextMessage } from "@/lib/zaloBot";

const log = createLogger("api/admin/tuition-reminders");

// GET /api/admin/tuition-reminders?month=YYYY-MM - Lấy danh sách và trạng thái nhắc học phí
export async function handleAdminTuitionRemindersGet(req: Request) {
  try {
    await initDb();
    const admin = await getAdminFromRequest(req);
    if (!admin) {
      return NextResponse.json(
        { success: false, message: "Vui lòng đăng nhập tài khoản quản trị!" },
        { status: 401 }
      );
    }
    const isOwnerOrWildcard = admin.is_owner === 1 || admin.permissions.includes("*");
    const canAccess =
      isOwnerOrWildcard ||
      admin.permissions.includes("tuition.view") ||
      admin.permissions.includes("tuition.remind");
    if (!canAccess) {
      return NextResponse.json(
        { success: false, message: "Tài khoản không có quyền xem hàng đợi nhắc học phí!" },
        { status: 403 }
      );
    }
    const db = getDb();
    const { searchParams } = new URL(req.url);
    const month = searchParams.get("month") || getVietnamNowParts().currentMonth;
    const schoolId = await resolveSchoolScopeForAdmin(req, admin, searchParams.get("school_id"));
    const todayStr = getVietnamNowParts().todayIso;

    const remindersRes = await db.execute({
      sql: `
        SELECT r.*, st.name as student_name, st.phone as student_phone, st.student_code, st.zalo_chat_id
        FROM tuition_reminders r
        LEFT JOIN students st ON r.student_id = st.id
        WHERE r.month = ? AND (r.school_id = ? OR (? = 'school-default' AND (r.school_id IS NULL OR r.school_id = '' OR r.school_id = 'school-default')))
        ORDER BY r.reminded_at DESC
      `,
      args: [month, schoolId, schoolId],
    });

    const remindersMap: Record<
      string,
      {
        student_id: string;
        last_reminded_at: string;
        remind_count: number;
        is_reminded_today: boolean;
        last_channel: "zalo_bot" | "zalo_manual";
        last_reminded_by?: string;
        history: Array<{
          id: string;
          amount: number;
          channel: string;
          reminded_at: string;
          reminded_by?: string;
          note?: string;
        }>;
      }
    > = {};

    let remindedTodayCount = 0;
    const remindedStudentIds = new Set<string>();

    for (const row of remindersRes.rows) {
      const studentId = String(row.student_id);
      const { isoUtc: remindedAt, vnDate: remindedDate } = normalizeReminderTimestamp(
        String(row.reminded_at || "")
      );
      const isToday = remindedDate === todayStr;

      if (!remindersMap[studentId]) {
        if (isToday) {
          remindedTodayCount++;
        }
        remindedStudentIds.add(studentId);

        remindersMap[studentId] = {
          student_id: studentId,
          last_reminded_at: remindedAt,
          remind_count: 1,
          is_reminded_today: isToday,
          last_channel: (row.channel as "zalo_bot" | "zalo_manual") || "zalo_manual",
          last_reminded_by: row.reminded_by ? String(row.reminded_by) : undefined,
          history: [
            {
              id: String(row.id),
              amount: Number(row.amount || 0),
              channel: String(row.channel || "zalo_manual"),
              reminded_at: remindedAt,
              reminded_by: row.reminded_by ? String(row.reminded_by) : undefined,
              note: row.note ? String(row.note) : undefined,
            },
          ],
        };
      } else {
        remindersMap[studentId].remind_count += 1;
        if (isToday) {
          remindersMap[studentId].is_reminded_today = true;
        }
        remindersMap[studentId].history.push({
          id: String(row.id),
          amount: Number(row.amount || 0),
          channel: String(row.channel || "zalo_manual"),
          reminded_at: remindedAt,
          reminded_by: row.reminded_by ? String(row.reminded_by) : undefined,
          note: row.note ? String(row.note) : undefined,
        });
      }
    }

    return NextResponse.json({
      success: true,
      month,
      today: todayStr,
      reminders_map: remindersMap,
      stats: {
        total_reminded_students: remindedStudentIds.size,
        reminded_today_count: remindedTodayCount,
        total_actions: remindersRes.rows.length,
      },
    });
  } catch (error: unknown) {
    log.error("GET /api/admin/tuition-reminders error:", { error: error });
    return NextResponse.json(
      { success: false, message: getErrorMessage(error) || "Lỗi truy vấn lịch sử nhắc học phí" },
      { status: 500 }
    );
  }
}

// POST /api/admin/tuition-reminders - Ghi log hoặc Gửi tin nhắn Bot nhắc học phí
export async function handleAdminTuitionRemindersPost(req: Request) {
  try {
    await initDb();
    const admin = await getAdminFromRequest(req);
    if (!admin) {
      return NextResponse.json(
        { success: false, message: "Vui lòng đăng nhập tài khoản quản trị!" },
        { status: 401 }
      );
    }
    const canRemind =
      admin.is_owner === 1 ||
      admin.permissions.includes("*") ||
      admin.permissions.includes("tuition.remind");
    if (!canRemind) {
      return NextResponse.json(
        { success: false, message: "Tài khoản không có quyền gửi nhắc học phí!" },
        { status: 403 }
      );
    }
    const db = getDb();
    const body = await req.json();
    const {
      action = "log",
      school_id,
      student_id,
      month,
      amount,
      channel = "zalo_manual",
      reminded_by,
      note,
      text,
      custom_message,
      items,
    } = body;

    const targetSchoolId = await resolveSchoolScopeForAdmin(
      req,
      admin,
      typeof school_id === "string" ? school_id : undefined
    );
    const currentMonth = month || getVietnamNowParts().currentMonth;

    // 1. Ghi log nhắc học phí (thường dùng khi bấm nút "Gửi Zalo" mở chat)
    if (action === "log") {
      if (!student_id) {
        return NextResponse.json({ success: false, message: "Thiếu student_id!" }, { status: 400 });
      }
      const scopeCheck = await assertEntityInAdminScope("students", String(student_id), admin);
      if (!scopeCheck.ok) return scopeCheck.errorResponse;

      const id = "remind-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7);
      await db.execute({
        sql: `
          INSERT INTO tuition_reminders (id, school_id, student_id, month, amount, channel, reminded_by, note)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `,
        args: [
          id,
          scopeCheck.schoolId,
          String(student_id),
          currentMonth,
          Number(amount || 0),
          channel,
          reminded_by || "Lễ tân",
          note || "",
        ],
      });

      return NextResponse.json({
        success: true,
        message: "Đã lưu lịch sử nhắc học phí thành công!",
        data: {
          id,
          student_id,
          reminded_at: new Date().toISOString(),
          channel,
        },
      });
    }

    // 2. Gửi tin nhắn tự động qua Zalo Bot cho 1 học sinh
    if (action === "send_bot") {
      if (!student_id) {
        return NextResponse.json({ success: false, message: "Thiếu student_id!" }, { status: 400 });
      }
      const scopeCheck = await assertEntityInAdminScope("students", String(student_id), admin);
      if (!scopeCheck.ok) return scopeCheck.errorResponse;

      // Lấy Zalo Chat ID của học sinh
      const studentRes = await db.execute({
        sql: "SELECT id, name, phone, zalo_chat_id FROM students WHERE id = ?",
        args: [student_id],
      });

      if (studentRes.rows.length === 0) {
        return NextResponse.json(
          { success: false, message: "Không tìm thấy học sinh!" },
          { status: 404 }
        );
      }

      const st = studentRes.rows[0];
      const chatId = st.zalo_chat_id ? String(st.zalo_chat_id).trim() : "";
      if (!chatId) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Học sinh này chưa có Zalo Chat ID! Vui lòng chọn gửi thủ công qua số điện thoại Zalo.",
          },
          { status: 400 }
        );
      }

      // Lấy Bot Token
      // Token phải lấy theo đúng cơ sở của học sinh, không dùng chung toàn hệ thống.
      const schoolCfg = await getSchoolSettings(scopeCheck.schoolId);
      const botToken = schoolCfg.zalo_bot_token.trim();

      if (!botToken) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Trung tâm chưa cấu hình Zalo Bot Token! Vui lòng vào Cài Đặt > Nhắc Zalo Bot để thiết lập.",
          },
          { status: 400 }
        );
      }

      const rawText =
        typeof text === "string" && text.trim()
          ? text
          : typeof custom_message === "string" && custom_message.trim()
            ? custom_message
            : "";
      const messageText =
        rawText ||
        `Trung tâm thông báo học phí tháng ${currentMonth}: Số tiền cần đóng ${amount} đ.`;

      // Gửi request tới Zalo Bot API
      const data = await sendZaloBotTextMessage(botToken, chatId, messageText);
      if (data.ok) {
        // Ghi log vào tuition_reminders
        const id = "remind-bot-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7);
        await db.execute({
          sql: `
            INSERT INTO tuition_reminders (id, school_id, student_id, month, amount, channel, reminded_by, note)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          `,
          args: [
            id,
            scopeCheck.schoolId,
            String(student_id),
            currentMonth,
            Number(amount || 0),
            "zalo_bot",
            reminded_by || "Zalo Bot",
            note || "Gửi tự động qua Zalo Bot Platform",
          ],
        });

        return NextResponse.json({
          success: true,
          message: "Đã gửi tin nhắn nhắc nợ qua Zalo Bot thành công!",
          data: {
            id,
            student_id,
            reminded_at: new Date().toISOString(),
            channel: "zalo_bot",
          },
        });
      } else {
        return NextResponse.json(
          {
            success: false,
            message: `Zalo Bot báo lỗi: ${data.description || "Không thể gửi tin nhắn"} (Mã: ${data.error_code})`,
            data,
          },
          { status: 400 }
        );
      }
    }

    // 3. Gửi tin nhắn Zalo Bot hàng loạt cho các em có Chat ID
    if (action === "send_bot_batch") {
      if (!Array.isArray(items) || items.length === 0) {
        return NextResponse.json(
          { success: false, message: "Danh sách học sinh gửi bot rỗng!" },
          { status: 400 }
        );
      }

      // Token phải lấy theo đúng cơ sở đang quản lý, không dùng chung toàn hệ thống.
      const schoolCfg = await getSchoolSettings(targetSchoolId);
      const botToken = schoolCfg.zalo_bot_token.trim();

      if (!botToken) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Trung tâm chưa cấu hình Zalo Bot Token! Vui lòng vào Cài Đặt > Nhắc Zalo Bot để thiết lập.",
          },
          { status: 400 }
        );
      }

      const submittedIds = Array.from(
        new Set(
          items
            .map((it: { student_id?: unknown }) => (it?.student_id ? String(it.student_id) : ""))
            .filter(Boolean)
        )
      );
      const studentMap = new Map<string, { schoolId: string; zaloChatId: string }>();
      if (submittedIds.length > 0) {
        const placeholders = submittedIds.map(() => "?").join(", ");
        const stRows = await db.execute({
          sql: `SELECT id, school_id, zalo_chat_id FROM students WHERE id IN (${placeholders})`,
          args: submittedIds,
        });
        for (const r of stRows.rows) {
          studentMap.set(String(r.id), {
            schoolId: r.school_id ? String(r.school_id) : "school-default",
            zaloChatId: r.zalo_chat_id ? String(r.zalo_chat_id).trim() : "",
          });
        }
      }

      let successCount = 0;
      let failCount = 0;
      const errors: Array<{ student_id: string; reason: string }> = [];

      for (const item of items) {
        const { student_id: sId, chat_id: cId, amount: itemAmount, text: itemText } = item;
        const sidStr = sId ? String(sId) : "";
        const stInfo = sidStr ? studentMap.get(sidStr) : undefined;
        if (!stInfo) {
          failCount++;
          errors.push({ student_id: sidStr, reason: "Không tìm thấy học sinh" });
          continue;
        }
        if (!(await isSchoolInAdminScope(admin, stInfo.schoolId))) {
          failCount++;
          errors.push({
            student_id: sidStr,
            reason: "Học sinh không thuộc quyền quản lý cơ sở",
          });
          continue;
        }

        const resolvedChatId = stInfo.zaloChatId || (cId ? String(cId).trim() : "");
        if (!resolvedChatId) {
          failCount++;
          errors.push({ student_id: sidStr, reason: "Không có Zalo Chat ID" });
          continue;
        }

        try {
          const itemSchoolCfg =
            stInfo.schoolId === targetSchoolId
              ? schoolCfg
              : await getSchoolSettings(stInfo.schoolId);
          const itemToken = itemSchoolCfg.zalo_bot_token.trim();
          if (!itemToken) {
            failCount++;
            errors.push({ student_id: sidStr, reason: "Chi nhánh chưa cấu hình Zalo Bot Token" });
            continue;
          }
          const data = await sendZaloBotTextMessage(
            itemToken,
            resolvedChatId,
            String(itemText || "")
          );
          if (data.ok) {
            successCount++;
            const id = "remind-bot-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7);
            await db.execute({
              sql: `
                INSERT INTO tuition_reminders (id, school_id, student_id, month, amount, channel, reminded_by, note)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
              `,
              args: [
                id,
                stInfo.schoolId,
                sidStr,
                currentMonth,
                Number(itemAmount || 0),
                "zalo_bot",
                reminded_by || "Zalo Bot (Batch)",
                "Gửi tự động hàng loạt qua Zalo Bot",
              ],
            });
          } else {
            failCount++;
            errors.push({ student_id: sidStr, reason: data.description || "Lỗi gửi tin nhắn" });
          }
        } catch (err: unknown) {
          failCount++;
          errors.push({ student_id: sidStr, reason: getErrorMessage(err) || "Lỗi kết nối" });
        }
      }

      return NextResponse.json({
        success: true,
        message: `Đã hoàn tất gửi Bot: Thành công ${successCount} em, Thất bại ${failCount} em.`,
        sent_count: successCount,
        failed_count: failCount,
        errors,
      });
    }

    return NextResponse.json(
      { success: false, message: "Hành động không hợp lệ!" },
      { status: 400 }
    );
  } catch (error: unknown) {
    log.error("POST /api/admin/tuition-reminders error:", { error: error });
    return NextResponse.json(
      { success: false, message: getErrorMessage(error) || "Lỗi xử lý nhắc học phí" },
      { status: 500 }
    );
  }
}
