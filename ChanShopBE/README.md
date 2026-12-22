# ChanShop API (Node.js)

API Node.js/Express thay thế backend ASP.NET Core, phục vụ giao diện React của ChanShop.

## Chạy local

1. Cài Node.js 20 trở lên và SQL Server.
2. Chép `.env.example` thành `.env`, cấu hình database và JWT.
3. Cài dependencies:
   ```bash
   npm install
   ```
4. Tạo database `CuaHangQuanAoDb` trong SQL Server (nếu chưa có):
   ```sql
   CREATE DATABASE CuaHangQuanAoDb;
   ```
5. Khởi tạo bảng và dữ liệu mẫu bằng script chính thức:
   ```bash
   npm run db:init
   ```
6. Chạy API:
   ```bash
   npm run dev
   ```

API mặc định chạy tại `http://localhost:49266`.

## Biến môi trường

- `DB_SERVER`, `DB_PORT`, `DB_DATABASE`, `DB_USER`, `DB_PASSWORD`
- `DB_ENCRYPT`, `DB_TRUST_SERVER_CERTIFICATE`
- `JWT_SIGNING_KEY` (tối thiểu 64 byte)
- `JWT_ISSUER`, `JWT_AUDIENCE`
- `ADMIN_SEED_PASSWORD`
- `FRONTEND_URL`
- `DB_DRIVER`, `DB_CONNECTION_STRING`

## Thêm sản phẩm

Cách khuyên dùng là đăng nhập tài khoản Admin, vào `/admin/products`, rồi bấm **Thêm sản phẩm**.
Mỗi sản phẩm cần:

- Tên sản phẩm
- Mô tả
- Giá bằng VNĐ và số lượng tồn kho nguyên không âm
- `Category ID` tồn tại trong bảng `Categories`
- Tải ảnh JPG, PNG hoặc WebP (tối đa 5 MB) trực tiếp từ form Admin

Có thể thêm trực tiếp bằng SQL:

```sql
INSERT INTO dbo.Products (Name, Description, Price, CategoryId, ImageUrl, StockQuantity)
VALUES (N'Tên sản phẩm', N'Mô tả', 450000, 1, NULL, 10);
```

`npm run db:init` có thể chạy lại nhiều lần; schema và dữ liệu mẫu được tạo theo kiểu idempotent,
nên không ghi đè hoặc nhân đôi sản phẩm đã tồn tại.

Không chạy file SQL ở thư mục gốc; file khởi tạo chính thức nằm trong `database/schema.sql`
và `database/seed.sql`.

## Inbox realtime

- Khách hàng mở `/inbox` sau khi đăng nhập.
- Admin mở `/admin/inbox`.
- Tin nhắn và trạng thái đã đọc được lưu trong SQL Server.
- Socket.IO dùng JWT từ `localStorage.access_token`.
- Ảnh chat dùng endpoint `/api/inbox/upload-image`, giới hạn 5 MB và chỉ chấp nhận JPG/PNG/WebP.
- Khi deploy, cấu hình `FRONTEND_URL` và `VITE_API_BASE_URL` theo domain production.

## Upload ảnh khi deploy

Frontend dùng `VITE_API_BASE_URL` để gọi API. Khi frontend và backend cùng domain qua reverse proxy,
đặt `VITE_API_BASE_URL=/api` để không phụ thuộc hostname.

Backend lưu ảnh tại `wwwroot/images`; thư mục này phải được mount vào persistent storage
hoặc volume khi deploy container. Với môi trường production nhiều instance, nên thay storage
local bằng object storage (S3-compatible) và lưu URL công khai vào `Products.ImageUrl`.

## Nâng cấp cửa hàng

Sao lưu dữ liệu trước khi nâng cấp. Cấu hình .env riêng và thay các giá trị mẫu. Tạo JWT_SIGNING_KEY bằng `node -e "console.log(require('node:crypto').randomBytes(64).toString('hex'))"`. Với DB_DRIVER=msnodesqlv8, DB_CONNECTION_STRING chỉ định máy chủ và database thực tế. Khi dùng tedious, bỏ DB_CONNECTION_STRING dùng cho ODBC. ADMIN_SEED_PASSWORD chỉ tạo tài khoản admin nếu chưa có.

Chạy `npm run db:init` sau đó `npm start`. Khởi động API cũng chạy schema và seed. Bảng sản phẩm cũ thiếu cột tồn kho được khởi tạo với 0. Chỉ ba sản phẩm mẫu khi tạo mới có tồn kho 20. Nhập kho thực tế trước khi mở bán. Kho được tính chung cho các kích cỡ của một sản phẩm. Thao tác xóa trong quản trị chuyển sang ngừng bán, giữ nguyên chi tiết đơn cũ.

## Đơn hàng

- POST /api/payments/cod cần đăng nhập và nhận customerName, customerEmail, phone, deliveryAddress, note tùy chọn, requestKey dạng UUID và items gồm id, quantity, size, price. Gửi lại cùng mã khi mất phản hồi. Đây là thay đổi hợp đồng API so với phiên bản đọc giỏ từ SQL. Giao diện dùng giỏ cục bộ, không đồng bộ với endpoint /api/cart cũ.
- Máy chủ đối chiếu giá, trừ kho và tạo đơn trong một giao dịch. Giá ở giỏ chỉ để phát hiện thay đổi. Đơn mới miễn phí giao hàng. GET /api/payments/methods cho biết các phương thức khả dụng ngoài COD.
- GET /api/payments/orders trả đơn của khách. PUT /api/payments/orders/:id/cancel cho hủy khi Pending. Admin dùng PUT /api/admin/orders/:id/status với trường status theo thứ tự Pending → Confirmed → Shipping → Delivered. Admin có thể chuyển Pending hoặc Confirmed thành Cancelled. Chỉ đơn có giữ kho theo cơ chế mới được hoàn kho.
- Doanh thu gồm Delivered và Paid cũ. Đối chiếu giao dịch Paid cũ trước khi dùng báo cáo vì phiên bản trước ghi nhận MoMo mô phỏng.
- PUT /api/products/:id/review chỉ cho người đã nhận sản phẩm đánh giá. GET /api/products/:id/reviews hiển thị điểm trung bình và 20 đánh giá mới nhất.

## Thanh toán

Cấu hình trong `ChanShopBE/.env` rồi khởi động lại API. Không đưa khóa MoMo vào frontend, Git hoặc tin nhắn. Đơn trả trước giữ kho từ lúc tạo. Khi chưa có tiền, admin chưa thể xác nhận giao hàng. Đơn chưa thanh toán không tự hết hạn. Kiểm tra giao dịch trước khi hủy và hoàn kho. Đơn đã nhận tiền cần đối soát hoàn tiền riêng, hệ thống không tự hoàn.

### Ví MoMo

1. Đăng ký [MoMo Business](https://business.momo.vn/) và lấy thông tin thử nghiệm theo [hướng dẫn đối tác](https://developers.momo.vn/v3/vi/docs/payment/onboarding/merchant-profile/).
2. Đặt MOMO_MODE=sandbox, điền MOMO_PARTNER_CODE, MOMO_ACCESS_KEY, MOMO_SECRET_KEY và MOMO_IPN_URL=https://ten-mien-api-cua-ban/api/payments/momo/ipn. URL này phải nhận được POST từ Internet. FRONTEND_URL là địa chỉ cửa hàng để MoMo đưa khách về trang đơn hàng. Dùng cơ sở dữ liệu thử riêng, tránh giữ kho thật.
3. POST /api/payments/checkout tạo đơn và yêu cầu [captureWallet](https://developers.momo.vn/v3/vi/docs/payment/api/wallet/onetime/). IPN được kiểm tra chữ ký, đối tác, mã đơn, số tiền và trạng thái thành công. Chuyển hướng trình duyệt không quyết định trạng thái thanh toán. Nếu IPN chưa tới, kiểm tra cổng đối tác trước khi yêu cầu khách thanh toán lại. Nếu tiền đến sau khi hủy, đơn được đánh dấu cần hoàn tiền.
4. Sau khi được MoMo duyệt, dùng thông tin production, FRONTEND_URL qua HTTPS và MOMO_MODE=production. MOMO_MODE=off tắt tích hợp. Không đổi môi trường khi đang chờ IPN.

## Kiểm thử

`npm test` chạy các kiểm thử không cần SQL. Trên Windows có SQL Server LocalDB, ODBC Driver 17 và quyền tạo database, dùng PowerShell để chạy thêm kiểm thử tích hợp. Lệnh tạo database ShopTest ngẫu nhiên và dọn sau khi chạy.

```powershell
$env:SHOP_LOCAL_TEST="1"
node --test test/shop.test.js
```

Để thử thêm luồng Chrome, cài playwright-core trong thư mục công cụ riêng, đặt NODE_PATH trỏ tới node_modules ở đó và đặt SHOP_BROWSER_TEST=1 cùng SHOP_LOCAL_TEST=1. Cần Chrome và các dependencies của ChanShop. Bài kiểm thử MoMo và payOS dùng giao dịch mô phỏng.

## Thanh toán payOS

- Dùng Node.js 20 trở lên. Cài phụ thuộc bằng `npm ci`, đặt `PAYOS_CLIENT_ID`, `PAYOS_API_KEY` và `PAYOS_CHECKSUM_KEY` trong `ChanShopBE/.env`. Để trống các biến này nếu muốn tắt payOS. Không đặt trong VITE_* hoặc đưa lên Git. Nếu khóa bị lộ, thay khóa trên kênh và cập nhật cấu hình.
- Khởi động lại API để tạo bảng PayOSOrders. Cấu hình FRONTEND_URL trỏ tới cửa hàng. Đây là kênh thật. Khi khách chọn payOS và đặt đơn, backend tạo yêu cầu có hạn 15 phút. QR được lấy từ phản hồi có chữ ký. Khi tạo thất bại, giao dịch SQL được hoàn tác.
- Đặt webhook trong kênh payOS sau khi API có HTTPS công khai. Đường dẫn nhận POST là `/api/payments/payos/webhook`. Không công khai toàn bộ máy phát triển để thử webhook. Xem [API](https://payos.vn/docs/api/) và [SDK Node.js](https://payos.vn/docs/sdks/back-end/node/).
- Backend xác minh chữ ký thông báo, tra cứu lại liên kết, đối chiếu mã đơn, ID liên kết và số tiền. Quay lại trang đơn hàng không tự xác nhận thanh toán. Không cần webhook cho đối soát định kỳ khi chạy local. API phải đang chạy và có mạng. Mỗi đơn chờ được tra cứu khoảng 15 giây/lần, sau hạn khoảng 2 phút/lần trong tối đa một ngày.
- Khi payOS xác nhận hủy hoặc hết hạn và chưa nhận tiền, hệ thống hủy đơn và hoàn kho. Số tiền lệch hoặc giao dịch chưa rõ cần kiểm tra trong dashboard payOS. Không tự hoàn tiền. PaidAt là trạng thái đã thu tiền, bước xác nhận giao hàng vẫn do admin thực hiện.
- Kiểm thử mô phỏng trên PowerShell với SQL Server LocalDB bằng `$env:SHOP_LOCAL_TEST='1'; node --test test/shop.test.js`. Bài kiểm thử dùng cơ sở dữ liệu tạm và mô phỏng máy chủ payOS.
