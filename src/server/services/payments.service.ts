/**
 * payments.service.ts - Tang nghiep vu & truy cap du lieu cho endpoint tuong ung.
 *
 * Toan bo truy van SQL cua endpoint nam tai day. Cac file route handler
 * chi con lop chuyen tiep mong (nhan Request -> goi handler -> tra Response).
 *
 * Tu dong tach tu route handler trong Giai doan 2.
 */
import { NextResponse } from "next/server";
import { getDb, initDb } from "@/lib/db";
import {
  countCoveredMonths,
  getPackageCycleMonths,
  getPreviousMonthStr,
  getNextMonthStr,
  getTodayDateStr,
  proRatePaymentAmount,
  calculateStudentTuition,
  computeEndMonth,
} from "@/lib/tuition";
import { getVietnamNowParts } from "@/lib/sepayWebhookParser";
import { grantCycleForPayment, revokeCycleForUnpaid } from "@/lib/wallet";
import { assertEntityInAdminScope, requireAdminPermission } from "@/lib/authHelper";
import { resolveEffectiveBaseTuition } from "@/server/settings/schoolSettings";
import { createLogger } from "@/lib/logger";
import type { DbRow } from "@/lib/types";

const log = createLogger("api/payments");

// Helper: cấp giờ vào Ví Giờ Học cho toàn bộ chu kỳ tháng đã đóng (idempotent, lỗi không chặn thanh toán)
async function grantHoursForPeriod(studentId: string, startPeriod: string, endPeriod: string) {
  try {
    if (
      !/^\d{4}-\d{2}$/.test(startPeriod) ||
      !/^\d{4}-\d{2}$/.test(endPeriod) ||
      startPeriod > endPeriod
    ) {
      return [];
    }
    let cursor = startPeriod;
    let safety = 0;
    const results: DbRow[] = [];
    while (safety < 24 && cursor <= endPeriod) {
      const r = await grantCycleForPayment({
        studentId,
        cycleMonth: cursor,
        createdBy: "payment",
      });
      results.push({ cycle: cursor, ...r });
      if (cursor === endPeriod) break;
      cursor = getNextMonthStr(cursor);
      safety++;
    }
    return results;
  } catch (err) {
    log.error("grantHoursForPeriod Error (không chặn thanh toán):", { error: err });
    return [];
  }
}

// Helper: Co ngắn hoặc tách đôi kỳ đóng tiền (chia tỷ lệ pro-rate) và thu hồi giờ trong ví khi hủy đối soát tháng
export async function revokePaidMonth(studentId: string, targetMonth: string, createdBy: string) {
  const db = getDb();
  const activePaymentsRes = await db.execute({
    sql: `SELECT * FROM student_payments 
          WHERE student_id = ? AND ? >= start_period AND ? <= end_period AND status = 'paid'`,
    args: [studentId, targetMonth, targetMonth],
  });

  for (const pay of activePaymentsRes.rows) {
    const sp = String(pay.start_period);
    const ep = String(pay.end_period);
    const totalMonths = countCoveredMonths(sp, ep);
    const totalAmount = Number(pay.amount || 0);

    if (sp === ep) {
      await db.execute({
        sql: "DELETE FROM student_payments WHERE id = ?",
        args: [pay.id],
      });
    } else if (targetMonth === sp) {
      const nextStart = getNextMonthStr(targetMonth);
      if (nextStart <= ep) {
        const remMonths = countCoveredMonths(nextStart, ep);
        const newAmount = proRatePaymentAmount(totalAmount, totalMonths, remMonths);
        await db.execute({
          sql: "UPDATE student_payments SET start_period = ?, amount = ? WHERE id = ?",
          args: [nextStart, newAmount, pay.id],
        });
      } else {
        await db.execute({
          sql: "DELETE FROM student_payments WHERE id = ?",
          args: [pay.id],
        });
      }
    } else if (targetMonth === ep) {
      const prevEnd = getPreviousMonthStr(targetMonth);
      if (prevEnd >= sp) {
        const remMonths = countCoveredMonths(sp, prevEnd);
        const newAmount = proRatePaymentAmount(totalAmount, totalMonths, remMonths);
        await db.execute({
          sql: "UPDATE student_payments SET end_period = ?, amount = ? WHERE id = ?",
          args: [prevEnd, newAmount, pay.id],
        });
      } else {
        await db.execute({
          sql: "DELETE FROM student_payments WHERE id = ?",
          args: [pay.id],
        });
      }
    } else {
      const prevEnd = getPreviousMonthStr(targetMonth);
      const nextStart = getNextMonthStr(targetMonth);
      const leftMonths = countCoveredMonths(sp, prevEnd);
      const rightMonths = countCoveredMonths(nextStart, ep);
      const leftAmount = proRatePaymentAmount(totalAmount, totalMonths, leftMonths);
      const rightAmount = proRatePaymentAmount(totalAmount, totalMonths, rightMonths);

      await db.execute({
        sql: "UPDATE student_payments SET end_period = ?, amount = ? WHERE id = ?",
        args: [prevEnd, leftAmount, pay.id],
      });

      if (nextStart <= ep) {
        const splitId = `pay-split-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
        await db.execute({
          sql: `INSERT INTO student_payments (id, student_id, package_id, package_name, amount, paid_date, start_period, end_period, status, note, receipt_number)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'paid', ?, ?)`,
          args: [
            splitId,
            pay.student_id,
            pay.package_id,
            pay.package_name,
            rightAmount,
            pay.paid_date,
            nextStart,
            ep,
            pay.note || "Bảo lưu các tháng khác sau khi hủy đối soát tháng giữa",
            pay.receipt_number || null,
          ],
        });
      }
    }
  }

  // Mở khóa lại giao dịch SePay nếu kỳ vừa hủy đối soát từng được gạch nợ từ SePay
  try {
    await db.execute({
      sql: `UPDATE sepay_transactions
            SET status = 'unmatched',
                match_note = 'Đã hủy đối soát học phí kỳ ' || ? || ' — có thể gán lại'
            WHERE student_id = ? AND matched_period = ? AND status = 'matched'`,
      args: [targetMonth, studentId, targetMonth],
    });
  } catch (err) {
    log.debug("Không thể đặt lại trạng thái sepay_transactions khi hủy đối soát:", { error: err });
  }

  try {
    await revokeCycleForUnpaid({
      studentId,
      cycleMonth: targetMonth,
      createdBy,
    });
  } catch (err) {
    log.error("revokeCycleForUnpaid Error (không chặn cập nhật thanh toán):", { error: err });
  }
}

// GET /api/payments?student_id=... Lấy danh sách các kỳ thanh toán của học sinh
export async function handlePaymentsGet(req: Request) {
  try {
    await initDb();
    const authCheck = await requireAdminPermission(req, "tuition.view");
    if (!authCheck.authorized) {
      return authCheck.errorResponse!;
    }
    const db = getDb();
    const url = new URL(req.url);
    const studentId = url.searchParams.get("student_id");

    if (!studentId) {
      return NextResponse.json({ success: false, message: "Thiếu mã học sinh!" }, { status: 400 });
    }

    const scopeCheck = await assertEntityInAdminScope("students", studentId, authCheck.admin!);
    if (!scopeCheck.ok) {
      return scopeCheck.errorResponse;
    }

    const res = await db.execute({
      sql: "SELECT * FROM student_payments WHERE student_id = ? ORDER BY start_period DESC, created_at DESC",
      args: [studentId],
    });

    const payments = res.rows.map((row) => ({
      id: String(row.id),
      student_id: String(row.student_id),
      package_id: String(row.package_id || ""),
      package_name: String(row.package_name || ""),
      amount: Number(row.amount),
      paid_date: String(row.paid_date),
      start_period: String(row.start_period),
      end_period: String(row.end_period),
      status: String(row.status) as "paid" | "unpaid",
      note: String(row.note || ""),
      receipt_number: row.receipt_number ? String(row.receipt_number) : "",
      created_at: String(row.created_at || ""),
    }));

    return NextResponse.json({ success: true, data: payments });
  } catch (error: unknown) {
    log.error("Payments GET Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Internal Server Error" },
      { status: 500 }
    );
  }
}

export async function handlePaymentsPost(req: Request) {
  try {
    await initDb();
    const authCheck = await requireAdminPermission(req, "tuition.audit");
    if (!authCheck.authorized) {
      return authCheck.errorResponse!;
    }
    const db = getDb();
    const body = await req.json();
    const { action, student_id, month, package_id, amount, note, receipt_number } = body;

    if (!student_id) {
      return NextResponse.json(
        { success: false, message: "Thiếu thông tin học sinh!" },
        { status: 400 }
      );
    }

    const scopeCheck = await assertEntityInAdminScope(
      "students",
      String(student_id),
      authCheck.admin!
    );
    if (!scopeCheck.ok) {
      return scopeCheck.errorResponse;
    }

    const defaultBaseTuition = await resolveEffectiveBaseTuition(scopeCheck.schoolId);
    const currentMonth = month || getVietnamNowParts().currentMonth;

    // 1. ĐỐI SOÁT: ĐÁNH DẤU ĐÃ ĐÓNG (Paid)
    if (action === "mark_paid") {
      let cycleMonths = 1;
      let packageName = "Gói 1 Tháng (Chuẩn)";
      let paymentAmount = amount !== undefined ? Number(amount) : defaultBaseTuition;
      const isExplicitStandard1m = package_id === "__standard_1m__";
      let targetPackageId = isExplicitStandard1m ? null : package_id || null;

      if (amount !== undefined && (!Number.isFinite(Number(amount)) || Number(amount) < 0)) {
        return NextResponse.json(
          { success: false, message: "Số tiền thực thu không hợp lệ (không được âm)!" },
          { status: 400 }
        );
      }

      // Nếu có chọn gói học phí cụ thể (và không phải cờ ép gói 1 tháng chuẩn)
      if (targetPackageId) {
        const pkgRes = await db.execute({
          sql: "SELECT * FROM tuition_packages WHERE id = ?",
          args: [targetPackageId],
        });
        if (pkgRes.rows.length === 0) {
          return NextResponse.json(
            { success: false, message: "Không tìm thấy gói học phí được chọn!" },
            { status: 404 }
          );
        }
        const pkg = pkgRes.rows[0];
        const pkgSchoolId = String(pkg.school_id || "school-default").trim() || "school-default";
        if (pkgSchoolId !== scopeCheck.schoolId) {
          return NextResponse.json(
            { success: false, message: "Gói học phí không thuộc cơ sở của học sinh!" },
            { status: 403 }
          );
        }
        packageName = String(pkg.name);
        targetPackageId = String(pkg.id);
        paymentAmount = amount !== undefined ? Number(amount) : Number(pkg.amount);

        if (pkg.cycle_unit === "week") {
          cycleMonths = Math.max(1, Math.round(Number(pkg.cycle_value) / 4));
        } else {
          cycleMonths = Math.max(1, Number(pkg.cycle_value));
        }
      } else if (!isExplicitStandard1m) {
        // Không truyền package_id -> fallback sang gói mặc định gắn trên hồ sơ học sinh
        const stRes = await db.execute({
          sql: `SELECT s.tuition_package_id, s.is_discount_enabled, s.discount_percent, 
                       l.surcharge_amount as level_surcharge,
                       l.surcharge_type as level_surcharge_type,
                       p.name as package_name, p.amount as package_amount, p.cycle_unit, p.cycle_value 
                FROM students s 
                LEFT JOIN tuition_packages p ON s.tuition_package_id = p.id 
                LEFT JOIN level_surcharges l ON s.level_id = l.id
                WHERE s.id = ?`,
          args: [student_id],
        });
        if (stRes.rows.length > 0 && stRes.rows[0].tuition_package_id) {
          const stPkg = stRes.rows[0];
          targetPackageId = String(stPkg.tuition_package_id);
          packageName = String(stPkg.package_name || "Gói học phí");
          const breakdown = calculateStudentTuition({
            packageAmount: Number(stPkg.package_amount || 0),
            packageName: String(stPkg.package_name || "Gói học phí"),
            levelSurcharge: Number(stPkg.level_surcharge || 0),
            levelSurchargeType: (stPkg.level_surcharge_type as "fixed" | "percent") || "fixed",
            isDiscountEnabled: Number(stPkg.is_discount_enabled || 0),
            discountPercent: Number(stPkg.discount_percent || 0),
          });
          paymentAmount = amount !== undefined ? Number(amount) : breakdown.finalTuition;
          if (stPkg.cycle_unit === "week") {
            cycleMonths = Math.max(1, Math.round(Number(stPkg.cycle_value) / 4));
          } else {
            cycleMonths = Math.max(1, Number(stPkg.cycle_value));
          }
        }
      }

      if (!Number.isFinite(paymentAmount) || paymentAmount < 0) {
        return NextResponse.json(
          { success: false, message: "Số tiền thanh toán phải lớn hơn hoặc bằng 0!" },
          { status: 400 }
        );
      }

      const startPeriod = currentMonth;
      const endPeriod = computeEndMonth(startPeriod, cycleMonths);
      const todayStr = getTodayDateStr();
      const paymentId = `pay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const roundedPaymentAmount = Math.max(0, Math.round(paymentAmount));

      // Co ngắn/thu hồi các tháng chồng lấn trong [startPeriod..endPeriod] thay vì xóa cứng nguyên gói dài hạn
      let revCursor = startPeriod;
      let revSafety = 0;
      while (revSafety < 24 && revCursor <= endPeriod) {
        await revokePaidMonth(String(student_id), revCursor, "payment_replace");
        if (revCursor === endPeriod) break;
        revCursor = getNextMonthStr(revCursor);
        revSafety++;
      }

      // Ghi nhận bản ghi thanh toán mới
      await db.execute({
        sql: `INSERT INTO student_payments (id, student_id, package_id, package_name, amount, paid_date, start_period, end_period, status, note, receipt_number)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'paid', ?, ?)`,
        args: [
          paymentId,
          student_id,
          targetPackageId,
          packageName,
          roundedPaymentAmount,
          todayStr,
          startPeriod,
          endPeriod,
          note || "",
          receipt_number || null,
        ],
      });

      // ⭐ VÍ GIỜ HỌC: Cấp giờ vào ví cho toàn bộ chu kỳ tháng đã đóng (idempotent)
      await grantHoursForPeriod(student_id, startPeriod, endPeriod);

      const periodDesc =
        cycleMonths > 1 ? `${startPeriod} đến ${endPeriod}` : `Tháng ${startPeriod}`;
      return NextResponse.json({
        success: true,
        message: `Đã xác nhận thanh toán thành công cho ${periodDesc}!`,
        data: {
          payment_id: paymentId,
          start_period: startPeriod,
          end_period: endPeriod,
          package_name: packageName,
        },
      });
    }

    // 2. ĐỐI SOÁT: ĐÁNH DẤU CHƯA ĐÓNG / HỦY ĐỐI SOÁT (Unpaid)
    if (action === "mark_unpaid") {
      await revokePaidMonth(String(student_id), currentMonth, "payment_unpaid");

      return NextResponse.json({
        success: true,
        message: `Đã chuyển trạng thái tháng ${currentMonth} thành "Cần đóng tiền" (các tháng trước vẫn được bảo lưu)!`,
      });
    }

    // 3. ĐỐI SOÁT CHUẨN XÁC: SET TRẠNG THÁI CHO NHIỀU THÁNG CỤ THỂ
    if (action === "set_months_status") {
      const { paid_months, unpaid_months } = body; // Mảng các tháng dạng ["2026-09", "2026-10", "2026-11"]

      // Xử lý các tháng được đánh dấu Cần đóng tiền (unpaid)
      if (Array.isArray(unpaid_months)) {
        for (const unMonth of unpaid_months) {
          await revokePaidMonth(String(student_id), String(unMonth), "payment_unpaid");
        }
      }

      // Xử lý các tháng được đánh dấu Đã đóng (paid) — tính đúng đơn giá thực của từng tháng (ưu tiên override từng tháng -> đơn giá 1 tháng chuẩn của HS)
      if (Array.isArray(paid_months) && paid_months.length > 0) {
        const todayStr = getTodayDateStr();
        const [stInfoRes, monthOverridesRes] = await Promise.all([
          db.execute({
            sql: `SELECT s.is_discount_enabled, s.discount_percent,
                         l.surcharge_amount as level_surcharge, l.surcharge_type as level_surcharge_type,
                         p.amount as package_amount, p.name as package_name, p.cycle_unit, p.cycle_value
                  FROM students s
                  LEFT JOIN level_surcharges l ON s.level_id = l.id
                  LEFT JOIN tuition_packages p ON s.tuition_package_id = p.id
                  WHERE s.id = ? LIMIT 1`,
            args: [student_id],
          }),
          db.execute({
            sql: "SELECT month, amount FROM student_monthly_tuitions WHERE student_id = ?",
            args: [student_id],
          }),
        ]);
        const overrideByMonth = new Map<string, number>();
        for (const r of monthOverridesRes.rows) {
          overrideByMonth.set(String(r.month), Number(r.amount || 0));
        }

        let perMonthStandardAmount = defaultBaseTuition;
        let singleMonthPkgId: string | null = null;
        let singleMonthPkgName = "Gói 1 Tháng (Chuẩn)";
        if (stInfoRes.rows.length > 0) {
          const stInfo = stInfoRes.rows[0];
          const hasExplicitPkg =
            stInfo.package_amount !== null && stInfo.package_amount !== undefined;
          const breakdown = calculateStudentTuition({
            packageAmount: hasExplicitPkg ? Number(stInfo.package_amount) : null,
            packageName: stInfo.package_name ? String(stInfo.package_name) : null,
            baseTuition: defaultBaseTuition,
            levelSurcharge: Number(stInfo.level_surcharge || 0),
            levelSurchargeType: (stInfo.level_surcharge_type as "fixed" | "percent") || "fixed",
            isDiscountEnabled: Number(stInfo.is_discount_enabled || 0),
            discountPercent: Number(stInfo.discount_percent || 0),
          });
          const pkgMonths = hasExplicitPkg
            ? getPackageCycleMonths(
                stInfo.cycle_unit ? String(stInfo.cycle_unit) : "month",
                Number(stInfo.cycle_value || 1)
              )
            : 1;
          perMonthStandardAmount = Math.round(breakdown.finalTuition / pkgMonths);
          if (pkgMonths === 1 && stInfo.package_name) {
            singleMonthPkgName = String(stInfo.package_name);
            if (package_id && package_id !== "__standard_1m__") {
              const pkgScopeRes = await db.execute({
                sql: "SELECT school_id FROM tuition_packages WHERE id = ? LIMIT 1",
                args: [String(package_id)],
              });
              if (pkgScopeRes.rows.length > 0) {
                const pSchool =
                  String(pkgScopeRes.rows[0].school_id || "school-default").trim() ||
                  "school-default";
                if (pSchool !== scopeCheck.schoolId) {
                  return NextResponse.json(
                    { success: false, message: "Gói học phí không thuộc cơ sở của học sinh!" },
                    { status: 403 }
                  );
                }
                singleMonthPkgId = String(package_id);
              }
            }
          }
        }

        for (const pMonth of paid_months) {
          const checkRes = await db.execute({
            sql: `SELECT id FROM student_payments 
                  WHERE student_id = ? AND ? >= start_period AND ? <= end_period AND status = 'paid'`,
            args: [student_id, pMonth, pMonth],
          });

          if (checkRes.rows.length === 0) {
            const hasOv = overrideByMonth.has(String(pMonth));
            const monthAmount = hasOv
              ? overrideByMonth.get(String(pMonth))!
              : perMonthStandardAmount;
            const payId = `pay-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
            await db.execute({
              sql: `INSERT INTO student_payments (id, student_id, package_id, package_name, amount, paid_date, start_period, end_period, status, note, receipt_number)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'paid', ?, ?)`,
              args: [
                payId,
                student_id,
                hasOv ? null : singleMonthPkgId,
                hasOv ? "Học phí điều chỉnh tháng" : singleMonthPkgName,
                Math.max(0, Math.round(monthAmount)),
                todayStr,
                pMonth,
                pMonth,
                note || "",
                body.receipt_number || null,
              ],
            });

            // ⭐ VÍ GIỜ HỌC: Cấp giờ cho tháng vừa đối soát (idempotent)
            await grantHoursForPeriod(student_id, pMonth, pMonth);
          }
        }
      }

      return NextResponse.json({
        success: true,
        message: "Cập nhật đối soát các tháng thành công!",
      });
    }

    return NextResponse.json(
      { success: false, message: "Hành động không hợp lệ!" },
      { status: 400 }
    );
  } catch (error: unknown) {
    log.error("Payments API Error:", { error: error });
    return NextResponse.json(
      { success: false, message: (error as Error).message || "Internal Server Error" },
      { status: 500 }
    );
  }
}
