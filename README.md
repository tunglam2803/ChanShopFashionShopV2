# ChanShopFashionShopV2

Cửa hàng thời trang dùng React, Vite, Tailwind CSS, Express và SQL Server.

## Chạy trên máy cá nhân

Dùng Node.js 20 trở lên và SQL Server. Chạy từ thư mục gốc `ChanShopFashionShopV2`.

1. Chạy `npm run setup` để cài thư viện cho cả hai ứng dụng. Chỉ khi chưa có tệp cấu hình mới chạy `Copy-Item ChanShopBE/.env.example ChanShopBE/.env` trên PowerShell.
2. Tạo cơ sở dữ liệu trống và cấu hình kết nối trong `ChanShopBE/.env`. Đặt JWT_SIGNING_KEY bằng giá trị ngẫu nhiên riêng, tối thiểu 64 byte. Chỉ đặt ADMIN_SEED_PASSWORD khi khởi tạo quản trị viên, rồi xóa biến đó sau lần chạy đầu.
3. Để bật payOS, cấu hình PAYOS_CLIENT_ID, PAYOS_API_KEY và PAYOS_CHECKSUM_KEY trong `ChanShopBE/.env`. Không lưu khóa trong frontend. Xem hướng dẫn payOS trong README của backend.
4. Chạy `npm run dev` để mở cả API tại http://localhost:49266 và frontend tại http://localhost:5173. Dùng Ctrl+C để dừng cả hai. Khi thay đổi cấu hình backend, khởi động lại lệnh này.
5. Kiểm tra bằng `npm test` và tạo bản dựng frontend bằng `npm run build`.

## Dữ liệu và bảo mật

Xem [triển khai production tại lamlaoleu.id.vn](deploy/README.md).

Bản công khai chỉ gồm mã nguồn và tài nguyên giao diện. Kho dữ liệu sản phẩm, ảnh thương mại, ảnh do người dùng tải lên và cấu hình thực tế được quản lý riêng. Thêm sản phẩm trong trang quản trị. Banner Urban Stitch chỉ hiện khi có sản phẩm tương ứng. Lệnh nhập danh mục tùy chọn yêu cầu dữ liệu và ảnh cục bộ.

Không đưa mật khẩu, thông tin ngân hàng, khóa API hoặc tệp .env vào Git. Các cổng thanh toán trực tuyến mặc định tắt.

Xem [hướng dẫn frontend](ChanShop/README.md) và [hướng dẫn backend](ChanShopBE/README.md).
