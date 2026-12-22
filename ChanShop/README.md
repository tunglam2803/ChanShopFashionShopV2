# ChanShop

Giao diện cửa hàng thời trang dùng React, Vite và Tailwind. API Express và SQL Server nằm trong thư mục ChanShopBE.

## Chạy trên máy cá nhân

1. Dùng Node.js 24 để đồng nhất với môi trường đã kiểm thử. Cấu hình SQL Server, JWT và tài khoản quản trị theo README của ChanShopBE. Chạy API trước.
2. Trong ChanShop, chạy `npm ci` rồi `npm run dev`. Mở http://localhost:5173. Nếu thay đổi cổng, đặt FRONTEND_URL tương ứng trên API.
3. VITE_API_BASE_URL mặc định là http://localhost:49266/api. Khi dùng chung miền, đặt giá trị /api và chuyển tiếp cả /images lẫn /socket.io tới API.
4. Kiểm tra bằng `npm run lint` và `npm run build`. Khi triển khai thư mục dist, cấu hình máy chủ trả index.html cho các đường dẫn React.

## Sử dụng

- /products hỗ trợ tìm kiếm, lọc theo giá, danh mục, tồn kho, sắp xếp và phân trang. Có thể chia sẻ URL kèm bộ lọc.
- /favorites lưu sản phẩm yêu thích theo tài khoản hoặc khách trên trình duyệt. /cart giữ giỏ trên trình duyệt qua lần đăng nhập. Dùng chung trình duyệt cũng sẽ dùng chung giỏ.
- /account lưu địa chỉ mặc định. /checkout yêu cầu đăng nhập. Phí vận chuyển hiện bằng 0. Khách có thể chọn COD, payOS hoặc MoMo tùy cấu hình API.
- /orders hiển thị chi tiết đơn, cho phép hủy đơn chờ xác nhận và đánh giá sản phẩm đã nhận. /inbox dùng cho hỗ trợ.
- /admin/login mở trang quản trị. Kiểm tra số lượng tại /admin/products trước khi bán, đặc biệt khi nâng cấp dữ liệu cũ. /admin/orders quản lý trạng thái giao hàng.

Trước khi mở cửa hàng, kiểm tra thông tin liên hệ ở Footer, hình ảnh, điều kiện đổi trả và cam kết hỗ trợ trên trang sản phẩm. Đọc phần Thanh toán trong ChanShopBE/README.md để cấu hình cổng MoMo và payOS. Kiểm tra các đơn MoMo cũ bằng chứng từ của cửa hàng trước khi dùng số liệu doanh thu.

Logo SVG từ [payOS](https://payos.vn/branding/logo.svg) và [MoMo](https://homepage.momocdn.net/fileuploads/svg/momo-file-240411162904.svg). Biểu tượng COD dùng HandCoins của Lucide.
