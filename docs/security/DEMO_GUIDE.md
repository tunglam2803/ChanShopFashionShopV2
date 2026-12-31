# Windows và kịch bản demo 13 phút

## Chuẩn bị riêng

Dùng PowerShell mới, Node 24 LTS, SQL Server Express LocalDB, sqlcmd và ODBC Driver 17. Mở tại ChanShopFashionShopV2. Để tránh đọc .env hiện có, dùng bản sao chỉ gồm mã nguồn và cấu hình mẫu, không chép .env, private, ảnh cũ hay backup. Không chạy start:domain, start:windows hay deploy/windows.sql cho demo.

```powershell
npm.cmd ci --prefix ChanShopBE
npm.cmd ci --prefix ChanShop
$db = "ShopDemo" + [guid]::NewGuid().ToString("N")
sqlcmd -S "(localdb)\MSSQLLocalDB" -E -b -Q "CREATE DATABASE [$db]"
if ($LASTEXITCODE -ne 0) { throw "Không tạo được DB demo" }
$env:DB_DRIVER="msnodesqlv8"
$env:DB_CONNECTION_STRING="Driver={ODBC Driver 17 for SQL Server};Server=(localdb)\MSSQLLocalDB;Database=$db;Trusted_Connection=yes;Encrypt=no"
$env:NODE_ENV="development"
$env:CHANSHOP_WINDOWS="0"
$env:FRONTEND_URL="http://localhost:5173"
$env:PORT="49266"
$env:MOMO_MODE="off"
$env:PAYOS_CLIENT_ID=""
$env:JWT_SIGNING_KEY=node -p "require('crypto').randomBytes(64).toString('hex')"
$env:ADMIN_SEED_PASSWORD=node -p "require('crypto').randomBytes(20).toString('hex')"
Push-Location ChanShopBE
$env:ADMIN_TOTP_1=node -p "new (require('otpauth').Secret)().base32"
Pop-Location
npm.cmd run dev
```

DB hoàn toàn mới tạo Admin đầu tiên Id 1, tên admin theo server.js. Trước khi bật chia sẻ màn hình, đưa giá trị ADMIN_SEED_PASSWORD và ADMIN_TOTP_1 vào trình quản lý mật khẩu và ứng dụng xác thực trên thiết bị test riêng. Không chụp hoặc lưu vào repo. Có thể dùng biến môi trường do công cụ quản lý secret cấp thay cho các giá trị ngẫu nhiên trên. Mở http://localhost:5173, đăng nhập /admin/login, tạo một sản phẩm test có tồn 20 và ảnh PNG tự tạo. Đăng ký hai tài khoản giả dùng miền example.invalid. Muốn thử email phải có SMTP TLS lab cục bộ và hộp thư giả trong lab, nếu không hãy dùng bằng chứng test C. Đóng PowerShell sau demo. Không xóa DB có sẵn.

## Trình bày

|Phút|Thao tác|Bằng chứng cần chỉ|
|---|---|---|
|0–1|Mở sơ đồ và schema|Ranh giới trình duyệt, API, DB và cổng tiền|
|1–3|Đăng ký mật khẩu ngắn rồi dùng passphrase, đăng nhập khách|T08. Trong DevTools chỉ chỉ ra tên cookie và thuộc tính, che giá trị. Giải thích CSRF, JWT và phiên.|
|3–5|Đăng nhập Admin bằng TOTP, thêm sản phẩm, xem nhật ký và lọc POST admin/products|T02, T21. Trình bày mã sự kiện và quyền Admin.|
|5–7|Khách A đặt COD, khách B mở danh sách đơn của mình ở hồ sơ trình duyệt khác|T03, T12–15. Chỉ ra giá, tồn, phân quyền và khóa chống trùng trong orders.js.|
|7–9|Gửi ảnh hội thoại mới, mở trang bảo mật để đổi mật khẩu, đăng nhập lại|T06, T10, T11, T22. Giải thích quyền tải và thu hồi.|
|9–11|Chạy lệnh trong SECURITY_TESTING ở shell riêng, chỉ các assertion reset, giới hạn, CSRF, webhook lặp|T05–09, T16–20. Không gửi yêu cầu tới cổng thật.|
|11–13|Mở cấu hình Caddy, WAF, workflow và checklist|Phân biệt test local với TLS, SIEM, backup, IDS/IPS cần môi trường ngoài.|

Kịch bản trên để thực hành. Chrome đã kiểm thử một phần kịch bản theo SECURITY_TESTING, chưa kiểm toàn bộ thao tác trình chiếu. Không trình chiếu token, khóa, mã email, QR bí mật hay dữ liệu khách hàng.
