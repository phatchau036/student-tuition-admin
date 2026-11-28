import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { isLocalhostRequestAllowed } from "@/lib/localhostGuard";

/**
 * proxy.ts — Localhost Guard (Next.js 16 Proxy, trước đây là middleware).
 *
 * Bảo vệ phân hệ Super Admin (`/he-thong` và `/api/system/*`):
 * nếu request không xuất phát từ máy chủ nội bộ, trả về 404 ngụy trang
 * như thể đường dẫn không tồn tại.
 *
 * Cách bật/tắt:
 *   - Mặc định: BẬT. Chỉ cho phép loopback.
 *   - Đặt biến môi trường HETHONG_GUARD=off để tắt (dùng khi cần truy cập
 *     /he-thong qua SSH tunnel hoặc reverse proxy tin cậy).
 *   - Đặt HETHONG_ALLOWED_IPS="1.2.3.4,5.6.7.8" để mở thêm IP cụ thể.
 *
 * Lưu ý vận hành: khi ứng dụng chạy sau NGINX, cần cấu hình
 *   proxy_set_header X-Forwarded-For $remote_addr;
 *   proxy_set_header Host $host;
 * nếu không proxy sẽ chỉ thấy IP của chính NGINX.
 */

export function proxy(request: NextRequest) {
  if (isLocalhostRequestAllowed(request.headers)) return NextResponse.next();

  // Ngụy trang: phản hồi 404 giống trang không tồn tại.
  return new NextResponse("Not Found", {
    status: 404,
    headers: {
      "content-type": "text/plain; charset=utf-8",
    },
  });
}

export const config = {
  // Không match `/api/system/upgrade/status` vì MaintenanceGuard của mọi phân hệ
  // cần đọc trạng thái bảo trì. Route đó yêu cầu token Super Admin cho `check_git=1`
  // và chỉ trả `upgrade_logs` khi đã xác thực Super Admin.
  matcher: [
    "/he-thong/:path*",
    "/api/system",
    "/api/system/auth",
    "/api/system/team",
    "/api/system/upgrade",
  ],
};
