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
import { getAdminFromRequest } from "@/lib/authHelper";
import { seedNewBranchCatalogs } from "@/server/settings/schoolCatalogSync";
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
        SELECT s.id, s.name, s.code, s.address, s.phone, s.created_at,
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
    const { name, code, address, phone } = body;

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

    // Kiểm tra trùng tên trong cùng tổ chức
    const checkName = await db.execute({
      sql: "SELECT id FROM schools WHERE LOWER(name) = ? AND (id = ? OR parent_school_id = ?)",
      args: [cleanName.toLowerCase(), rootSchoolId, rootSchoolId],
    });
    if (checkName.rows.length > 0) {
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
      sql: `INSERT INTO schools (id, name, code, address, phone, parent_school_id)
            VALUES (?, ?, ?, ?, ?, ?)`,
      args: [
        newSchoolId,
        cleanName,
        cleanCode,
        address?.trim() || "",
        phone?.trim() || "",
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
