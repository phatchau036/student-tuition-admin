/**
 * admin-branches.service.ts - Tang nghiep vu & truy cap du lieu cho endpoint tuong ung.
 *
 * Toan bo truy van SQL cua endpoint nam tai day. Cac file route handler
 * chi con lop chuyen tiep mong (nhan Request -> goi handler -> tra Response).
 *
 * Tu dong tach tu route handler trong Giai doan 2.
 */
import { NextResponse } from "next/server";
import { getDb, initDb } from "@/lib/db";
import { clearDomainCache, getAdminFromRequest } from "@/lib/authHelper";
import { seedNewBranchCatalogs } from "@/server/settings/schoolCatalogSync";
import { cleanMapEmbedUrl } from "./admin-site-helpers";
import { createLogger } from "@/lib/logger";

const log = createLogger("api/admin/branches");

// GET /api/admin/branches - Danh sách các chi nhánh cơ sở
export async function handleAdminBranchesGet(req: Request) {
  try {
    await initDb();
    const db = getDb();
    const admin = await getAdminFromRequest(req);

    if (!admin) {
      return NextResponse.json(
        { success: false, message: "Phiên đăng nhập không hợp lệ!" },
        { status: 401 }
      );
    }

    // Lấy thông tin cơ sở của admin hiện tại để xác định nhóm chi nhánh thuộc cùng tổ chức
    const adminSchoolRes = await db.execute({
      sql: "SELECT id, parent_school_id FROM schools WHERE id = ?",
      args: [admin.school_id],
    });
    const currentSchool = adminSchoolRes.rows[0];
    const parentId = currentSchool?.parent_school_id
      ? String(currentSchool.parent_school_id)
      : null;
    const rootSchoolId = parentId || String(admin.school_id);

    // Chỉ lấy cơ sở gốc và các chi nhánh trực thuộc cùng tổ chức
    const schoolsRes = await db.execute({
      sql: `
        SELECT s.id, s.name, s.code, s.address, s.phone, COALESCE(s.map_embed_url, '') as map_embed_url, s.created_at,
               (SELECT COUNT(*) FROM students st 
                WHERE (st.school_id = s.id OR (s.id = 'school-default' AND (st.school_id IS NULL OR st.school_id = '' OR st.school_id = 'school-default'))) 
                  AND (st.status = 'studying' OR st.status IS NULL OR st.status = '')) as active_student_count,
               (SELECT COUNT(*) FROM teachers tc 
                WHERE tc.school_id = s.id OR (s.id = 'school-default' AND (tc.school_id IS NULL OR tc.school_id = '' OR tc.school_id = 'school-default'))) as teacher_count
        FROM schools s
        WHERE s.id = ? OR s.parent_school_id = ? OR (s.id = ? AND s.parent_school_id IS NULL)
        ORDER BY s.created_at ASC
      `,
      args: [rootSchoolId, rootSchoolId, admin.school_id],
    });

    const branches = schoolsRes.rows.map((row) => ({
      id: String(row.id),
      name: String(row.name),
      code: String(row.code),
      address: String(row.address || ""),
      phone: String(row.phone || ""),
      map_embed_url: String(row.map_embed_url || ""),
      active_student_count: Number(row.active_student_count || 0),
      teacher_count: Number(row.teacher_count || 0),
      created_at: String(row.created_at || ""),
    }));

    return NextResponse.json({ success: true, data: branches });
  } catch (error: unknown) {
    log.error("Branches GET Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Internal Server Error" },
      { status: 500 }
    );
  }
}

// POST /api/admin/branches - Tạo chi nhánh mới
export async function handleAdminBranchesPost(req: Request) {
  try {
    await initDb();
    const db = getDb();
    const admin = await getAdminFromRequest(req);

    if (!admin) {
      return NextResponse.json(
        { success: false, message: "Phiên đăng nhập không hợp lệ!" },
        { status: 401 }
      );
    }

    // Chỉ Chủ cơ sở hoặc tài khoản có quyền cấu hình cài đặt mới được tạo chi nhánh
    if (
      admin.is_owner !== 1 &&
      !admin.permissions.includes("*") &&
      !admin.permissions.includes("settings.manage")
    ) {
      return NextResponse.json(
        { success: false, message: "Chỉ Chủ Cơ Sở mới có quyền tạo thêm chi nhánh mới!" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { name, code, address, phone, map_embed_url } = body;
    const rawMapEmbedUrl = String(map_embed_url ?? "").trim();
    const cleanMapUrl = rawMapEmbedUrl ? cleanMapEmbedUrl(rawMapEmbedUrl) : "";
    if (rawMapEmbedUrl && !cleanMapUrl) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Link nhúng Google Maps không hợp lệ! Vui lòng dán link https://www.google.com/maps/... hoặc nguyên thẻ <iframe> từ Google Maps.",
        },
        { status: 400 }
      );
    }

    if (!name || !name.trim()) {
      return NextResponse.json(
        { success: false, message: "Vui lòng nhập tên chi nhánh mới!" },
        { status: 400 }
      );
    }

    // Xác định cơ sở gốc (parent_school_id) để gắn kết chi nhánh mới vào đúng cơ sở cha
    const currentSchoolRes = await db.execute({
      sql: "SELECT id, parent_school_id FROM schools WHERE id = ?",
      args: [admin.school_id],
    });
    const rootSchoolId = currentSchoolRes.rows[0]?.parent_school_id
      ? String(currentSchoolRes.rows[0].parent_school_id)
      : String(admin.school_id);

    const cleanName = name.trim();
    let cleanCode = (code ? code.trim() : "").toUpperCase();

    // Tự động sinh mã chi nhánh chưa trùng nếu người dùng để trống
    if (!cleanCode) {
      const existingCodesRes = await db.execute("SELECT UPPER(code) as code FROM schools");
      const usedCodes = new Set(existingCodesRes.rows.map((r) => String(r.code || "").trim()));
      let nextNum = Math.max(1, existingCodesRes.rows.length + 1);
      do {
        cleanCode = `CN-${nextNum < 10 ? "0" + nextNum : nextNum}`;
        nextNum += 1;
      } while (usedCodes.has(cleanCode));
    }

    // Kiểm tra trùng mã code
    const checkCode = await db.execute({
      sql: "SELECT id FROM schools WHERE UPPER(code) = ?",
      args: [cleanCode],
    });
    if (checkCode.rows.length > 0) {
      return NextResponse.json(
        {
          success: false,
          message: `Mã chi nhánh "${cleanCode}" đã tồn tại! Vui lòng chọn mã khác.`,
        },
        { status: 400 }
      );
    }

    // Kiểm tra trùng tên trong cùng tổ chức (so sánh bằng JS vì LOWER() của SQLite không hạ chữ hoa tiếng Việt có dấu)
    const orgSchoolsForPost = await db.execute({
      sql: "SELECT id, name FROM schools WHERE id = ? OR parent_school_id = ?",
      args: [rootSchoolId, rootSchoolId],
    });
    const cleanNameLower = cleanName.toLocaleLowerCase("vi");
    if (
      orgSchoolsForPost.rows.some(
        (r) =>
          String(r.name || "")
            .trim()
            .toLocaleLowerCase("vi") === cleanNameLower
      )
    ) {
      return NextResponse.json(
        {
          success: false,
          message: `Tên chi nhánh "${cleanName}" đã tồn tại trong tổ chức! Vui lòng chọn tên khác.`,
        },
        { status: 400 }
      );
    }

    const newSchoolId = `school-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    await db.execute({
      sql: `INSERT INTO schools (id, name, code, address, phone, map_embed_url, parent_school_id)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
      args: [
        newSchoolId,
        cleanName,
        cleanCode,
        address?.trim() || "",
        phone?.trim() || "",
        cleanMapUrl,
        rootSchoolId,
      ],
    });

    // Khởi tạo các vai trò mẫu cho chi nhánh mới
    const defaultRoles = [
      {
        id: `role-office-${newSchoolId}`,
        name: "Nhân Viên Văn Phòng / Lễ Tân",
        description:
          "Tiếp đón phụ huynh, thêm/sửa học sinh, xem ma trận lịch, tư vấn ca trống, điểm danh và xếp ca học bù.",
        permissions_json: JSON.stringify([
          "students.view",
          "students.create",
          "students.edit",
          "schedule.matrix",
          "attendance.manage",
          "makeups.manage",
          "schedule.consult",
        ]),
      },
      {
        id: `role-accountant-${newSchoolId}`,
        name: "Kế Toán / Thu Ngân",
        description:
          "Xem học phí, công nợ, đối soát thu tiền, xuất biên lai điện tử, gửi nhắc nợ Zalo và xem tổng kết doanh thu tháng.",
        permissions_json: JSON.stringify([
          "students.view",
          "tuition.view",
          "tuition.audit",
          "tuition.receipt",
          "tuition.remind",
          "revenue.reports",
        ]),
      },
      {
        id: `role-academic-${newSchoolId}`,
        name: "Quản Lý Đào Tạo / Giáo Vụ",
        description:
          "Quản lý danh sách học sinh, quản lý lớp học, phân công giáo viên đứng lớp, quản lý bảo lưu/nghỉ học và lịch học bù.",
        permissions_json: JSON.stringify([
          "students.view",
          "students.create",
          "students.edit",
          "students.status",
          "schedule.matrix",
          "attendance.manage",
          "makeups.manage",
          "schedule.consult",
          "classes.manage",
          "teachers.manage",
        ]),
      },
    ];

    for (const r of defaultRoles) {
      try {
        await db.execute({
          sql: "INSERT OR IGNORE INTO admin_roles (id, school_id, name, description, permissions_json) VALUES (?, ?, ?, ?, ?)",
          args: [r.id, newSchoolId, r.name, r.description, r.permissions_json],
        });
      } catch (err) {
        log.debug("Bỏ qua lỗi không ảnh hưởng luồng chính (route)", { error: err });
      }
    }

    // Khởi tạo danh mục mẫu (trình độ, khung giờ, mức chiết khấu) cho chi nhánh mới
    try {
      await seedNewBranchCatalogs(db, newSchoolId, rootSchoolId);
    } catch (seedErr) {
      log.warn("Không thể khởi tạo danh mục mẫu cho chi nhánh mới:", { error: seedErr });
    }

    const newBranch = {
      id: newSchoolId,
      name: cleanName,
      code: cleanCode,
      address: address?.trim() || "",
      phone: phone?.trim() || "",
      map_embed_url: cleanMapUrl,
      active_student_count: 0,
      teacher_count: 0,
    };

    return NextResponse.json({
      success: true,
      message: `Đã tạo chi nhánh mới "${cleanName}" (${cleanCode}) thành công!`,
      branch: newBranch,
    });
  } catch (error: unknown) {
    log.error("Branches POST Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Internal Server Error" },
      { status: 500 }
    );
  }
}

// PATCH /api/admin/branches - Đổi tên, mã, địa chỉ & hotline cơ sở/chi nhánh trong cùng tổ chức
export async function handleAdminBranchesPatch(req: Request) {
  try {
    await initDb();
    const db = getDb();
    const admin = await getAdminFromRequest(req);

    if (!admin) {
      return NextResponse.json(
        { success: false, message: "Phiên đăng nhập không hợp lệ!" },
        { status: 401 }
      );
    }

    if (
      admin.is_owner !== 1 &&
      !admin.permissions.includes("*") &&
      !admin.permissions.includes("settings.manage")
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Chỉ Chủ Cơ Sở hoặc tài khoản có quyền cài đặt mới được sửa thông tin cơ sở!",
        },
        { status: 403 }
      );
    }

    const body = await req.json();
    const targetId = String(body?.id || "").trim();
    const rawName = String(body?.name ?? "").trim();
    const rawCode = String(body?.code ?? "")
      .trim()
      .toUpperCase();
    const cleanAddress = String(body?.address ?? "")
      .trim()
      .slice(0, 300);
    const cleanPhone = String(body?.phone ?? "")
      .trim()
      .slice(0, 30);
    const hasMapField = Object.prototype.hasOwnProperty.call(body ?? {}, "map_embed_url");
    const rawMapEmbedUrl = hasMapField ? String(body?.map_embed_url ?? "").trim() : "";
    const cleanedMapUrl = rawMapEmbedUrl ? cleanMapEmbedUrl(rawMapEmbedUrl) : "";
    if (hasMapField && rawMapEmbedUrl && !cleanedMapUrl) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Link nhúng Google Maps không hợp lệ! Vui lòng dán link https://www.google.com/maps/... hoặc nguyên thẻ <iframe> từ Google Maps.",
        },
        { status: 400 }
      );
    }

    if (!targetId) {
      return NextResponse.json(
        { success: false, message: "Thiếu mã định danh cơ sở cần cập nhật!" },
        { status: 400 }
      );
    }

    if (!rawName) {
      return NextResponse.json(
        { success: false, message: "Vui lòng nhập tên cơ sở / chi nhánh!" },
        { status: 400 }
      );
    }

    if (rawName.length > 120) {
      return NextResponse.json(
        { success: false, message: "Tên cơ sở quá dài (tối đa 120 ký tự)!" },
        { status: 400 }
      );
    }

    if (cleanPhone && !/^[0-9+\-().\s]{6,30}$/.test(cleanPhone)) {
      return NextResponse.json(
        { success: false, message: "Số điện thoại / hotline không hợp lệ!" },
        { status: 400 }
      );
    }

    // Xác định phạm vi tổ chức của admin hiện tại (chống sửa chéo trung tâm khác)
    const adminSchoolRes = await db.execute({
      sql: "SELECT id, parent_school_id FROM schools WHERE id = ?",
      args: [admin.school_id],
    });
    const rootSchoolId = adminSchoolRes.rows[0]?.parent_school_id
      ? String(adminSchoolRes.rows[0].parent_school_id)
      : String(admin.school_id);

    const targetRes = await db.execute({
      sql: `SELECT id, name, code, address, phone, COALESCE(map_embed_url, '') as map_embed_url,
                   (SELECT COUNT(*) FROM students st
                    WHERE (st.school_id = s.id OR (s.id = 'school-default' AND (st.school_id IS NULL OR st.school_id = '' OR st.school_id = 'school-default')))
                      AND (st.status = 'studying' OR st.status IS NULL OR st.status = '')) as active_student_count,
                   (SELECT COUNT(*) FROM teachers tc
                    WHERE tc.school_id = s.id OR (s.id = 'school-default' AND (tc.school_id IS NULL OR tc.school_id = '' OR tc.school_id = 'school-default'))) as teacher_count
            FROM schools s
            WHERE s.id = ? AND (s.id = ? OR s.parent_school_id = ? OR (s.id = ? AND s.parent_school_id IS NULL))
            LIMIT 1`,
      args: [targetId, rootSchoolId, rootSchoolId, admin.school_id],
    });

    if (targetRes.rows.length === 0) {
      return NextResponse.json(
        { success: false, message: "Không tìm thấy cơ sở này trong phạm vi tổ chức của bạn!" },
        { status: 403 }
      );
    }

    const existing = targetRes.rows[0];
    const cleanCode = rawCode || String(existing.code || "").toUpperCase();

    if (!/^[A-Z0-9_-]{2,32}$/.test(cleanCode)) {
      return NextResponse.json(
        {
          success: false,
          message: "Mã cơ sở chỉ gồm chữ không dấu, số, dấu gạch ngang/gạch dưới (2–32 ký tự)!",
        },
        { status: 400 }
      );
    }

    // Kiểm tra trùng mã code trên toàn hệ thống
    const dupCode = await db.execute({
      sql: "SELECT id FROM schools WHERE UPPER(code) = ? AND id != ? LIMIT 1",
      args: [cleanCode, targetId],
    });
    if (dupCode.rows.length > 0) {
      return NextResponse.json(
        {
          success: false,
          message: `Mã chi nhánh "${cleanCode}" đã tồn tại! Vui lòng chọn mã khác.`,
        },
        { status: 400 }
      );
    }

    // Kiểm tra trùng tên trong cùng tổ chức (so sánh bằng JS vì LOWER() của SQLite không hạ chữ hoa tiếng Việt có dấu)
    const orgSchoolsForPatch = await db.execute({
      sql: "SELECT id, name FROM schools WHERE id != ? AND (id = ? OR parent_school_id = ?)",
      args: [targetId, rootSchoolId, rootSchoolId],
    });
    const rawNameLower = rawName.toLocaleLowerCase("vi");
    if (
      orgSchoolsForPatch.rows.some(
        (r) =>
          String(r.name || "")
            .trim()
            .toLocaleLowerCase("vi") === rawNameLower
      )
    ) {
      return NextResponse.json(
        {
          success: false,
          message: `Tên chi nhánh "${rawName}" đã tồn tại trong tổ chức! Vui lòng chọn tên khác.`,
        },
        { status: 400 }
      );
    }

    const finalMapEmbedUrl = hasMapField ? cleanedMapUrl : String(existing.map_embed_url || "");

    await db.execute({
      sql: "UPDATE schools SET name = ?, code = ?, address = ?, phone = ?, map_embed_url = ? WHERE id = ?",
      args: [rawName, cleanCode, cleanAddress, cleanPhone, finalMapEmbedUrl, targetId],
    });

    clearDomainCache();

    return NextResponse.json({
      success: true,
      message: `Đã cập nhật thông tin cơ sở "${rawName}" (${cleanCode}) thành công!`,
      branch: {
        id: targetId,
        name: rawName,
        code: cleanCode,
        address: cleanAddress,
        phone: cleanPhone,
        map_embed_url: finalMapEmbedUrl,
        active_student_count: Number(existing.active_student_count || 0),
        teacher_count: Number(existing.teacher_count || 0),
      },
    });
  } catch (error: unknown) {
    log.error("Branches PATCH Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Internal Server Error" },
      { status: 500 }
    );
  }
}
