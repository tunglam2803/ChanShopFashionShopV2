# Liên hệ môn Phát triển phần mềm Web an toàn

Dùng cùng [kịch bản](DEMO_GUIDE.md) và [bằng chứng](SECURITY_TESTING.md). Mỗi hàng nối nguyên lý với quyết định thiết kế và cách chứng minh.

|Chủ đề và rủi ro|Giải pháp và lý do|Vị trí|Chứng minh|
|---|---|---|---|
|Xác thực, đoán mật khẩu và mất tài khoản|Argon2id tăng chi phí xử lý, TOTP bổ sung yếu tố sở hữu, khóa tạm cho phép tự hồi phục|security.js, routes/auth.js|T08,22. Chỉ luồng đăng nhập và nâng hash|
|Phiên, replay và CSRF|JWT giới hạn thời gian kết hợp trạng thái SQL để thu hồi ngay, refresh dùng cookie và token chống CSRF|security.js, axiosClient.js|T05,06,20. Giải thích 401 và 403|
|Phân quyền ngang và dọc|Kiểm role và lọc tài nguyên theo danh tính đáng tin cậy|admin.js, orders.js|T01–04. So sánh hai tài khoản giả|
|SQL injection, XSS|Tham số tách dữ liệu khỏi câu lệnh, JSX escape văn bản, CSP giới hạn script|products.js, guard.js, index.html|T18,22. Xem Map và kết quả tên có dấu nháy, chưa thử XSS trên UI|
|File, lộ thông tin, SSRF|Giải mã lại ảnh, UUID và đường dẫn cố định. Gọi cổng cố định, không tải URL ảnh tùy ý phía server|images.js, momo.js, payos.js|T10,11,22. Xem 404 khác chủ|
|Toàn vẹn giao dịch|Khóa và cập nhật có điều kiện giữ tồn chính xác, khóa yêu cầu và mã giao dịch tránh lặp|orders.js, paymentMethods.js|T12–16. So sánh số lượng và ID trả lại|
|An toàn vận hành|Header, giới hạn, log ẩn IP và mã tra cứu giảm lộ lọt|guard.js, AdminSecurity.jsx|T07,17–21. Lọc sự kiện|
|Phòng thủ nhiều lớp|Firewall giới hạn cổng, WAF xét HTTP, Snort quan sát hoặc chặn, Wireshark hỗ trợ phân tích|deploy/security, DEPLOYMENT_SECURITY.md|Giải thích vị trí cảm biến và TLS. Chưa thực nghiệm mạng|
|SSDLC và chuỗi cung ứng|Lockfile giúp tái lập, CI quyền đọc và kiểm secret trước commit giảm sai sót|.github, .githooks|Xem npm ci, audit, build. Chưa chạy GitHub Actions|
