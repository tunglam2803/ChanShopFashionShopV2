# Kiểm thử cô lập · Windows

Chrome headless qua playwright-core 1.66.1, Node 24.14.0, SQL Server LocalDB và ODBC 17. Chạy từ ChanShopBE bằng PowerShell sau khi cài dependencies.

```powershell
$env:NODE_ENV="test"
$env:SHOP_LOCAL_TEST="1"
$env:SHOP_BROWSER_TEST="1"
node --test --test-reporter=spec "test/*.test.js"
```

Dùng cửa sổ PowerShell riêng. shop.test.js dùng DB ShopTest + UUID trên LocalDB và chỉ dọn chính DB mới tạo. Khởi tạo schema hai lần. API bind 127.0.0.1 cổng ngẫu nhiên. Ảnh test lưu thư mục ShopFiles riêng trong TEMP. Không nạp .env. Mail giả truyền trực tiếp vào deliver. SDK cổng thanh toán dùng phản hồi mô phỏng. Không đưa thông tin production vào shell. Khi bỏ SHOP_LOCAL_TEST, test SQL bị skip. CI Linux chỉ chạy phần không cần LocalDB. Job Windows bổ sung cần Chrome, ODBC 17 và LocalDB. Có thể đặt SHOP_BROWSER_TEST=0 để bỏ phần UI.

**Lần chạy cuối** có 10 test đạt, 0 lỗi, 0 bỏ qua trong 23273 ms. DB ShopTest84634cdfe2d64d83ad1f5828384cf15a. Hai dòng request_failed thuộc nhánh lỗi được mô phỏng trong kiểm thử thanh toán. Không còn audit_unavailable khi đóng pool. Các dòng dưới là 22 tình huống trong 10 test, không phải 22 lần chạy độc lập. A = app.test.js, S = security.test.js, B = shop.test.js, C = account-check.js được B gọi.

|Mã|Điều cần chứng minh|Mong đợi|Quan sát|Nguồn|
|---|---|---|---|---|
|T01|Thiếu token|401|401 profile, inbox|A,S|
|T02|User đọc audit|403|403|B|
|T03|Khác chủ đơn|Không đọc, không hủy|Danh sách rỗng, 404|B|
|T04|Gửi role|Không tự cấp quyền|Đăng ký vẫn User, PUT 400|C|
|T05|JWT hết hạn|401|401|S|
|T06|Thu hồi|401 sau logout, reset, đổi hoặc replay|401 cho cả bốn|C|
|T07|Giới hạn|429, Retry-After|Có số giây dương sau ngưỡng test 2|S|
|T08|Mật khẩu|Loại ngắn và phổ biến, nhận Unicode|400, xác minh NFC và Argon2id đạt|S,C|
|T09|Reset một lần|Chấp nhận rồi từ chối|204 rồi 400, mail giả|C|
|T10|Ảnh lỗi|400|400, sai MIME và pixel bị từ chối|S,C|
|T11|Ảnh lớn|413|413 ở 5 MiB + 1 byte|C|
|T12|Giá|Giá lệch bị từ chối, tổng theo DB|409, đơn hợp lệ 750000|B|
|T13|Số âm|400|400|B|
|T14|Vượt tồn|409|21 khi còn 20 trả 409|B|
|T15|Gửi đồng thời|Một đơn|Cùng ID, tồn từ 20 xuống 17|B|
|T16|Webhook lặp|Ghi nhận một lần|MoMo và payOS lặp được xử lý ổn định, sai tiền 409|B|
|T17|Bí mật|Không xuất hiện trong SecurityEvents|Không thấy giá trị mẫu JWT, CSRF, password, email, cookie và mã|C|
|T18|Headers|CSP, no-store, nosniff|Đủ trên API|S|
|T19|CORS|Cho origin cấu hình|Origin hợp lệ có ACAO, origin khác 403|S|
|T20|CSRF|Thiếu mã bị chặn, có mã được rotate|403, 200, replay 401|S,C|
|T21|Audit Admin|Lưu sự kiện thật|POST admin/products 201 xuất hiện trong truy vấn|C|
|T22|Luồng hợp lệ|Login, đơn, review, inbox|Đạt, gồm bcrypt lên Argon2id, TOTP và chống dùng lại, khóa và hết khóa, tải ảnh riêng 200 và sai chủ 404, tìm tên có dấu nháy|B,C|

production.test.js kiểm cấu hình khởi động bằng tiến trình riêng với biến giả, từ chối driver dev, thiếu mật khẩu, HTTP, TLS từ xa không xác minh và thiếu cấu hình payOS. Không kết nối production.

## Bằng chứng build

- npm ci trong hai thư mục tạm từ lockfile. Backend 187 gói cài, frontend 202. npm audit sau vá báo 0 ở cả hai tại thời điểm chạy. Đây là kết quả của cơ sở dữ liệu advisory, không loại trừ rủi ro chưa được ghi nhận.
- Backend chạy JavaScript trực tiếp, không có bước biên dịch. node --check trên mọi src/**/*.js thành công. Bộ test import createApp và chạy HTTP thật.
- ChanShop chạy npm run lint và npm run build đạt. Vite 8.4.6 cảnh báo JS chính 502,94 kB sau minify, gzip 160,83 kB. Không có script test frontend. Chrome headless đã chạy luồng giỏ hàng, đăng nhập, COD trên màn hình 375 px và kiểm tra trang chủ 1440 px, mở trang bảo mật, đăng nhập bằng TOTP rồi tìm sự kiện thật trên trang Admin. Trang được giới hạn request tới Vite local. Chưa kiểm thử CSP qua proxy, Socket.IO đầu cuối, SMTP thật, proxy, TLS, WAF, ACL production, khôi phục backup hay cổng tiền thật.
