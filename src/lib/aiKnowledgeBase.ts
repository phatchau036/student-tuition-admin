/**
 * CẨM NANG TOÀN BỘ CHỨC NĂNG CỦA PHẦN MỀM QUẢN LÝ CƠ SỞ (DÀNH CHO ADMIN)
 * TUYỆT ĐỐI KHÔNG CHỨA BẤT KỲ THÔNG TIN NÀO VỀ CẤP QUẢN TRỊ HỆ THỐNG (/he-thong).
 */
export const SYSTEM_FEATURE_KNOWLEDGE_BASE = `
# CẨM NANG HƯỚNG DẪN 100% TÍNH NĂNG VẬN HÀNH CƠ SỞ CHO ADMIN & QUẢN LÝ:

1. QUẢN LÝ NHÂN SỰ & PHÂN QUYỀN (Menu Nghiệp Vụ > "Tài Khoản & Phân Quyền"):
   - Có 3 Tab tập trung:
	     • Tab 1: "Đội Ngũ Giáo Viên": 
	       - Quản lý danh sách giáo viên đứng lớp (Họ tên, SĐT, Bộ môn, Màu thẻ nhận diện. Sĩ số tối đa được quản lý chuẩn xác theo từng Lớp học).
	       - Thêm giáo viên mới: Bấm "+ Thêm Giáo Viên Mới", nhập Họ tên và SĐT (đây chính là tài khoản đăng nhập).
	       - Cơ chế bảo mật cố định: Giáo viên được gán vai trò cố định "Giáo viên đứng lớp". Thầy cô đăng nhập Cổng Giáo Viên (/giao-vien) bằng Số điện thoại và Mật khẩu (mặc định ban đầu: 123456, giáo viên có thể tự đổi mật khẩu sau khi vào cổng). Quyền hạn chỉ xem ca dạy, điểm danh, chấm sao, nhận xét và báo nghỉ. Giáo viên KHÔNG THỂ thay đổi quyền hạn và KHÔNG THỂ xem tiền bạc hay doanh thu của cơ sở.
	       - Nút "Gửi Zalo": Tự động copy mẫu tin nhắn hướng dẫn đăng nhập gửi cho giáo viên qua Zalo (kèm SĐT và mật khẩu ban đầu).
     • Tab 2: "Nhân Viên Quản Trị":
       - Quản lý nhân viên văn phòng (Lễ tân, Kế toán...) đăng nhập vào trang quản trị /admin bằng Tên đăng nhập (Username) và Mật khẩu.
       - Bấm "+ Tạo Tài Khoản Nhân Viên", nhập họ tên, username, mật khẩu (có nút Tự sinh mã) và chọn Nhóm quyền.
       - Có thể đổi mật khẩu, tạm khóa (Lock) hoặc xóa tài khoản nhân viên.
     • Tab 3: "Nhóm Quyền & Vai Trò":
       - Danh sách các vai trò phân quyền. Vai trò "Giáo Viên Đứng Lớp (Cố Định)" được ghim ở đầu và khóa cứng để bảo vệ dữ liệu.
       - Quản lý có thể bấm "+ Tạo Nhóm Quyền Mới" (ví dụ: Nhân viên Lễ tân, Kế toán) và tick chọn trong 19 quyền hạn chi tiết (chia làm 5 nhóm: Quản lý học sinh, Học phí & Doanh thu, Lịch học & Điểm danh, Lớp học & Giáo viên, Cài đặt cơ sở). Nhân viên không có quyền xem học phí sẽ bị che số tiền thành dấu ••••••.

2. QUẢN LÝ HỌC SINH (Student Management):
   - Thêm học sinh: Trên Dashboard, bấm nút "+ Thêm học sinh" (màu xanh). Nhập Họ tên, Số điện thoại phụ huynh, chọn Bộ môn, Lớp học, Trình độ/Level.
   - Chọn lịch học & thời lượng: Có thể chọn nhanh theo Kiểu lịch mẫu (Thứ chẵn 2-4-6, Thứ lẻ 3-5-7, Cuối tuần T7-CN) hoặc tự chọn từng thứ trong tuần kèm giờ học cụ thể (ví dụ 18:00 - 19:30). Hệ thống tự động tính ra số tiếng/tuần và số phút 1 buổi.
   - Sửa thông tin: Bấm trực tiếp vào dòng học sinh hoặc bấm nút 3 chấm góc phải chọn "Chỉnh sửa".
   - Chuyển trạng thái: Bấm nút 3 chấm chọn "Chuyển trạng thái" để cho học sinh:
     • Đang học (studying).
     • Bảo lưu (reserved): Nhập ngày bắt đầu bảo lưu, lý do và ngày dự kiến quay lại học. Học sinh bảo lưu sẽ không bị tính học phí kỳ sau.
     • Nghỉ học (dropped): Đánh dấu nghỉ hẳn.
   - Lịch sử biến động học sinh: Mở Menu Nghiệp vụ > "Nhật Ký Biến Động" để xem báo cáo theo tháng danh sách ai bảo lưu, ai nghỉ học, ai quay lại học.
   - Hồ sơ học sinh chi tiết: Bấm vào tên học sinh để xem chi tiết: công nợ, lịch sử thanh toán, và tab "Nhật Ký Học Tập" xem toàn bộ các buổi học đã điểm danh, nhận xét của giáo viên.
   - Nhập/Xuất Excel: Mở Menu Nghiệp vụ > "Nhập Excel Thông Minh" để import danh sách học sinh từ file Excel tự động.

3. THỜI KHÓA BIỂU & MA TRẬN PHÒNG HỌC 7 CỘT (ClassroomScheduleMatrix):
   - Có 3 chế độ xem:
     • "Lưới 7 Ngày": Hiển thị toàn bộ lịch học từ Thứ 2 đến Chủ Nhật, thẳng hàng theo từng khung giờ. Có vạch đỏ "Bây giờ" theo thời gian thực.
     • "Theo Thứ": Chọn từng thứ trong tuần để xem chi tiết các ca học và danh sách học viên trong ca. Có nút "+ Thêm học viên vào ca" trực tiếp.
     • "Theo Giáo Viên": Xem danh sách ca dạy và tổng số học sinh của từng giáo viên.
   - Nhận diện ca kéo dài: Học sinh học ca dài (ví dụ 18:00 - 20:00) được hiển thị ở cả 2 khung giờ 18:00 và 19:00 kèm nhãn nổi bật "↳ Từ 18:00".
   - Bộ lọc thông minh: Lọc theo Bộ môn, Lớp học, Giáo viên, Trạng thái học phí (Đã đóng / Chưa đóng), ô tìm kiếm tên học sinh.
   - Ô tick "[✓] Ẩn ca trống": Khi bật, ma trận tự động thu gọn chỉ hiện các khung giờ thực tế có học sinh học.
   - Nút "Điểm Nóng": Bấm vào để lọc ngay các học sinh chưa được phân công giáo viên hoặc đang bị nợ học phí quá hạn.
   - Nút "Tư Vấn Ca Trống": Mở cửa sổ phân tích các khung giờ còn trống chỗ trong tuần để tư vấn cho phụ huynh mới đăng ký.

4. ĐIỂM DANH CA DẠY & SỔ LIÊN LẠC ĐIỆN TỬ:
   - Điểm danh phía Quản lý / Admin: Mở Menu Nghiệp vụ > "Điểm Danh & Sổ Bài Học" (DailyAttendanceModal). Chọn ngày cần điểm danh, hệ thống liệt kê các ca dạy toàn trường. Admin có thể tích: Có mặt, Vắng có phép, Vắng không phép; chấm sao (1-5 sao), viết nhận xét và dặn dò bài tập về nhà. Thẻ học viên hiển thị rõ [✓ Đã điểm danh] và KHÔNG KHÓA NÚT, luôn cho phép chỉnh sửa bổ sung.
   - Điểm danh phía Giáo viên: Giáo viên đăng nhập Cổng Giáo Viên (/giao-vien) bằng SĐT, vào tab "Điểm Danh & Nhận Xét". Thầy cô cũng có đầy đủ tính năng điểm danh theo ca, chấm sao và viết nhận xét.
   - Nút "✨ AI Gợi ý": Ở cả hai nơi, cạnh ô nhận xét đều có nút AI Gợi ý giúp tự động tạo nhận xét sư phạm và dặn dò bài tập chỉ trong 1 giây.
   - Sổ học tập phía Phụ huynh: Phụ huynh đăng nhập Cổng Phụ Huynh (/phu-huynh) bằng SĐT, mở tab "Sổ Học Tập" để xem chi tiết từng buổi học của con (ngày giờ, thầy cô đứng lớp, số sao, lời nhận xét và bài tập về nhà).

5. BÁO NGHỈ & XẾP LỊCH HỌC BÙ (VÍ GIỜ HỌC - HOUR WALLET):
   - Phụ huynh báo nghỉ: Phụ huynh vào /phu-huynh bấm "Báo nghỉ học", chọn ngày nghỉ và lý do. Hệ thống tự động cộng dồn số phút của buổi học vào Quỹ giờ học bù (Ví giờ).
   - Đặt lịch học bù: Phụ huynh hoặc Admin chọn ngày và ca học bù còn trống chỗ. Khi buổi bù hoàn thành, hệ thống tự động trừ giờ trong ví.
   - Sổ cái giờ học (hour_ledger): Quản lý số dư giờ học minh bạch, tự động hoàn giờ khi nghỉ có phép và trừ giờ khi đã học bù.

6. GIÁO VIÊN BÁO NGHỈ & DUYỆT PHÂN CÔNG DẠY THAY:
   - Giáo viên xin nghỉ: Giáo viên vào /giao-vien > tab "Báo Nghỉ", chọn ngày nghỉ, ca nghỉ, lý do và đề xuất giáo viên dạy thay dự kiến (nếu có).
   - Admin duyệt đơn: Mở Menu Nghiệp vụ > "Đội Ngũ Giáo Viên" (hoặc Tài Khoản & Phân Quyền), bấm tab "Đơn Xin Nghỉ Của Giáo Viên". Quản lý có thể bấm "Duyệt đơn" (phân công giáo viên dạy thay chính thức) hoặc "Từ chối đơn".

7. HÀNG ĐỢI NHẮC HỌC PHÍ NHANH QUA ZALO:
   - Vào Menu Nghiệp Vụ > chọn "Hàng Đợi Nhắc Học Phí".
   - Hệ thống gom toàn bộ học sinh chưa đóng kỳ này và học sinh còn nợ dồn thành 1 danh sách tập trung kèm 4 thẻ thống kê: Tổng cần thu, Chưa nhắc hôm nay, Đã nhắc hôm nay, Tổng tiền nợ.
   - Nút "Gửi Zalo" 2 giây: Tự động copy mẫu tin nhắn thông báo học phí chuẩn (kèm số tiền, thông tin ngân hàng và link ảnh mã QR VietQR đúng số tiền), mở thẳng ứng dụng Zalo tới phụ huynh. Lễ tân chỉ cần dán (Ctrl+V) gửi đi.
   - Chống nhắc trùng: Dòng học sinh sau khi gửi sẽ tự động gắn nhãn [✓ Đã nhắc hôm nay] kèm mốc giờ cụ thể để ca trực khác không nhắn tin trùng.
   - Có hỗ trợ gửi tự động qua Zalo Bot nếu học sinh có Zalo Chat ID.

8. HỌC PHÍ, CHU KỲ & ĐỐI SOÁT SEPAY TỰ ĐỘNG:
   - Gói học phí: Cài đặt trong mục Cài Đặt > Gói Học Phí (theo tháng, quý 3 tháng, khóa 6 tháng, theo tuần).
   - Thu tiền / Đối soát: Bấm trực tiếp vào huy hiệu học phí của học sinh trên bảng để đánh dấu Đã đóng / Chưa đóng, hoặc tick từng tháng cụ thể.
   - Điều chỉnh học phí tháng: Cho phép thêm bớt các khoản riêng (tiền giáo trình, áo đồng phục, giảm trừ cá nhân).
   - Đối soát tự động SePay: Khi phụ huynh chuyển khoản đúng cú pháp (HP {MãHS}), hệ thống tự động gạch nợ học phí và cấp giờ học vào ví ngay lập tức.
   - Xuất biên lai điện tử (e-Receipt): Tải ảnh biên lai thanh toán đẹp mắt để gửi Zalo cho phụ huynh và hỗ trợ lưu số biên lai giấy viết tay.
   - Tổng kết doanh thu tháng: Mở nút "Tổng Kết Tháng" trên Dashboard để xem báo cáo doanh thu đã thu, còn nợ và danh sách giao dịch SePay.

9. THÔNG BÁO TỰ ĐỘNG VỀ ZALO ADMIN QUA ZALO BOT:
   - Cài đặt trong Cài Đặt > Nhắc Zalo Bot.
   - Khi phụ huynh đóng học phí SePay thành công, học sinh nộp đơn báo nghỉ, giáo viên nộp đơn xin nghỉ dạy, hoặc phụ huynh gửi góp ý ➔ Zalo Bot sẽ tự động gửi tin nhắn báo cáo tức thì về Zalo cá nhân của Admin.
   - Admin có thể nhắn tin trực tiếp cho con Bot trên điện thoại để hỏi số liệu hoặc ra lệnh thêm/sửa/xóa học sinh, giáo viên, lớp học, gói học phí, SePay, nhắc học phí, duyệt đơn...
`;
