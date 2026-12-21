# ChanShopFashionShopV2

Cửa hàng thời trang dùng React, Vite, Tailwind CSS, Express và SQL Server.

## Chạy trên máy cá nhân

Dùng Node.js 20 trở lên và SQL Server. Mở hai terminal tại thư mục gốc.

1. Trong terminal thứ nhất, chạy `cd ChanShopBE`, `npm ci` và `Copy-Item .env.example .env` trên PowerShell.
2. Tạo cơ sở dữ liệu trống và cấu hình kết nối trong `ChanShopBE/.env`. Đặt JWT_SIGNING_KEY bằng giá trị ngẫu nhiên riêng, tối thiểu 64 byte. Chỉ đặt ADMIN_SEED_PASSWORD khi khởi tạo quản trị viên, rồi xóa biến đó sau lần chạy đầu.
3. Chạy `npm run dev` để khởi động API tại http://localhost:49266.
4. Trong terminal thứ hai, chạy `cd ChanShop`, `npm ci` và `npm run dev`. Mở http://localhost:5173.

## Dữ liệu và bảo mật

Bản công khai chỉ gồm mã nguồn và tài nguyên giao diện. Kho dữ liệu sản phẩm, ảnh thương mại, ảnh do người dùng tải lên và cấu hình thực tế được quản lý riêng. Thêm sản phẩm trong trang quản trị. Banner Urban Stitch chỉ hiện khi có sản phẩm tương ứng. Lệnh nhập danh mục tùy chọn yêu cầu dữ liệu và ảnh cục bộ.

Không đưa mật khẩu, thông tin ngân hàng, khóa API hoặc tệp .env vào Git. Các cổng thanh toán trực tuyến mặc định tắt.

Xem [hướng dẫn frontend](ChanShop/README.md) và [hướng dẫn backend](ChanShopBE/README.md).
