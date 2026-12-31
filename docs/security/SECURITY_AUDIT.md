# Đánh giá ChanShopFashionShopV2 · 31/12/2026

Phạm vi là 33 nhóm kiểm soát ở commit nền và cây làm việc local. Các trạng thái trước dựa trên mã và test có sẵn, không có lần chạy baseline riêng. PASS chỉ xác nhận phạm vi ghi trên dòng. PARTIAL còn thiếu một phần. MISSING chưa có. NOT_APPLICABLE không có nghiệp vụ. NOT_VERIFIED thiếu môi trường xác minh. P0 cần xử lý trước mở dịch vụ, P1 ưu tiên cao, P2 cải tiến. Không chứng nhận ASVS L2.

|Trạng thái|Trước|Sau|
|---|---:|---:|
|PASS|7|16|
|PARTIAL|11|13|
|MISSING|11|0|
|NOT_APPLICABLE|2|2|
|NOT_VERIFIED|2|2|

|STT|Cơ chế|Tham chiếu|Trước|Bằng chứng ban đầu|Ưu tiên|Giải pháp|File sửa hoặc giữ|Sau|Kiểm thử|
|---:|---|---|---|---|---|---|---|---|---|
|1|Bảo vệ API riêng|A01 V8|PASS|authenticate trên profile, inbox|P0|Đối chiếu phiên SQL|middleware/auth.js|PASS|T01|
|2|Phân quyền Admin|API5 V8|PASS|router.use Admin|P0|Giữ RBAC, kiểm tra quyền hiện hành|routes/admin.js|PASS|T02|
|3|Chủ sở hữu đơn|API1 V8|PASS|listOrders và changeStatus lọc uid|P0|Giữ điều kiện trong SQL|services/orders.js giữ nguyên|PASS|T03|
|4|Overposting|API3 V2|PARTIAL|Profile chọn trường nhưng bỏ qua khóa lạ|P1|Từ chối trường ngoài danh sách|routes/auth.js|PASS|T04|
|5|JWT|A07 V9|PARTIAL|Kiểm issuer và audience, hạn 30 phút|P0|HS256, 15 phút, Sid|security.js|PASS|T05–06|
|6|Refresh, CSRF và logout|V3 V7|MISSING|Refresh đọc req.cookies chưa được cấp, logout phía trình duyệt|P0|Digest, rotation, Origin và CSRF, revoke|security.js, api/axiosClient.js|PASS|T06,20 HTTP|
|7|Mật khẩu|NIST V6|PARTIAL|bcrypt và quy tắc 10 ký tự|P0|Argon2id, NFC, chặn mẫu, cần thêm kho lộ|security.js|PARTIAL|T08,22|
|8|Khóa tài khoản|V6|MISSING|Chỉ hạn chế IP|P1|Khóa 10 phút sau 5 lần sai|routes/auth.js|PASS|T22|
|9|MFA Admin|V6|MISSING|Login một yếu tố|P0|TOTP chống lặp, cấp và phục hồi thủ công|preflight.js, routes/auth.js|PARTIAL|T22, chưa cấp khóa thật|
|10|Đổi và reset|V6 V7|MISSING|Không có route|P0|Mã dùng một lần và phiên bản|routes/account.js|PASS|T06,09 với mail giả|
|11|Xác minh email và giao thư|V6|MISSING|Chỉ kiểm cú pháp|P1|SMTP TLS, xác minh theo yêu cầu|routes/account.js, SecurityPage.jsx|PARTIAL|T09, chưa gửi thật|
|12|Truy vấn và sort|A05 V1|PASS|CHARINDEX và Map, mssql input|P0|Giữ tham số, kiểm tra dấu nháy|test/shop.test.js|PASS|T22|
|13|XSS và CSP|A05 V3|PARTIAL|React escape, script chủ đề nội tuyến|P1|Script ngoài, CSP còn inline style|index.html, guard.js, Caddyfile|PARTIAL|T18, Chrome dev, chưa thử CSP proxy|
|14|Upload|V5|PARTIAL|Multer, chữ ký sơ bộ, UUID|P0|Giải mã, giới hạn pixel, tái mã hóa|middleware/images.js|PASS|T10–11|
|15|Ảnh riêng|API1 V5|MISSING|Chat lưu trong images công khai|P0|Vault và kiểm tra hội thoại, cần di chuyển ảnh cũ|routes/inbox.js, ChatPanel.jsx|PARTIAL|T22 ảnh mới|
|16|CORS và cache|V3|PARTIAL|CORS một origin, cache chưa đồng nhất|P1|Origin, no-store và header|app.js, guard.js|PASS|T18–20|
|17|TLS và HSTS thực tế|V12|NOT_VERIFIED|Có Caddyfile|P0|Mẫu TLS, đợi xác minh HTTPS mới bật HSTS|deploy/Caddyfile|NOT_VERIFIED|Chưa có staging|
|18|Chống lạm dụng|API4 V2|PARTIAL|Limiter login, trang sản phẩm|P1|Chính sách từng nhóm, còn thiếu phân trang đơn và chat|guard.js, realtime.js|PARTIAL|T07|
|19|Tính giá và tồn|API6 V2|PASS|UPDATE có điều kiện và transaction|P0|Giữ checkout, bắt buộc previousStock khi sửa|routes/admin.js, test/shop.test.js|PASS|T12–14|
|20|Trùng đơn, trạng thái|V2|PASS|UX_OrderRequest, UPDLOCK, transitions|P0|Giữ, kiểm thử đồng thời|test/shop.test.js|PASS|T15,22|
|21|Webhook|API10 V4|PASS|Chữ ký, số tiền, TransactionId|P0|Giữ và chạy mock|services/paymentMethods.js giữ nguyên|PASS|T16|
|22|Voucher|V2|NOT_APPLICABLE|Không có nghiệp vụ voucher|–|Không thêm|–|NOT_APPLICABLE|Không có luồng|
|23|Dữ liệu thẻ|V14|NOT_APPLICABLE|Chuyển sang cổng thanh toán, không có form thẻ|–|Không thu thập|–|NOT_APPLICABLE|Không có dữ liệu thẻ|
|24|Quyền DB, secret|V13 V14|PARTIAL|Kiểm TLS và sa nhưng cấp quyền cấp schema|P0|Cấp theo bảng, biến môi trường|deploy/database.sql, .env.example|PARTIAL|production.test, chưa kiểm quyền thật|
|25|Audit nghiệp vụ|A09 V16|MISSING|Không có bảng sự kiện|P1|Ghi UTC, IP giả danh, cần SIEM và log đổi quyền ngoài ứng dụng|guard.js, schema.sql|PARTIAL|T17,21|
|26|API nhật ký|V8 V16|MISSING|Chưa có|P1|Admin, lọc, thống kê, phân trang|routes/admin.js, guard.js|PASS|T02,21|
|27|Giao diện nhật ký|A09|MISSING|Không có trang|P1|Bảng và ngưỡng cảnh báo|AdminSecurity.jsx|PARTIAL|Chrome T22 đã thử lọc, chưa thử toàn bộ bộ lọc|
|28|Lỗi và mã tra cứu|A10 V16|PARTIAL|Console ghi nguyên lỗi|P1|Giới hạn thông báo, mã tra cứu|middleware/errors.js, realtime.js|PARTIAL|HTTP 404, 502, 503, chưa thử mọi nhánh|
|29|Phụ thuộc|A03 V15|PARTIAL|npm audit báo tedious, ws và gói SPA|P1|Lockfile đã vá, npm ci|Hai package-lock.json, BE/package.json|PASS|Audit 0 và build|
|30|CI và kiểm tra secret|A03 A08|MISSING|Không có workflow|P1|Workflow, Dependabot, hook tùy chọn|.github, .githooks, deploy/security|PARTIAL|Quét cây làm việc, chưa chạy Actions|
|31|WAF, IDS và backup|A02 V13|NOT_VERIFIED|Không có bằng chứng vận hành|P1|Mẫu và runbook|deploy/security|NOT_VERIFIED|Cần hạ tầng|
|32|Socket.IO|V17|PARTIAL|Kiểm JWT lúc kết nối|P1|Kiểm theo lệnh và định kỳ, giới hạn dữ liệu|realtime.js, useInbox.js|PARTIAL|Chưa E2E|
|33|Kiểm thử UI tự động trong CI|V15|MISSING|Hàm browserTest tùy chọn, thiếu môi trường|P2|Thêm job Windows Chrome và LocalDB|test/shop.test.js, security.yml|PARTIAL|Chrome local đạt, chưa chạy runner|

Đường dẫn rút gọn theo [thuyết minh](SECURITY_IMPLEMENTATION.md). A là OWASP Top 10:2025, API là API Security, V là chương ASVS. [Kiểm thử](SECURITY_TESTING.md) ghi giới hạn và kết quả. [Checklist](SECURITY_CHECKLIST.md) có danh sách file.
