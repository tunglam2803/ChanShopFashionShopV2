# Chạy lamlaoleu.id.vn trên máy Windows

Sau khi thiết lập LocalDB, bản build và đường hầm Cloudflare có tên `chanshop-lamlaoleu`, dùng `npm run start:domain` ở thư mục gốc. Chạy bằng tài khoản Windows đã tạo đường hầm. Lệnh mở ChanShop tại 127.0.0.1:49366 rồi kết nối Cloudflare khi API sẵn sàng. Giữ máy bật và cửa sổ lệnh mở. Ctrl+C dừng hai tiến trình. Không chạy đồng thời với `npm run start:windows` do dùng chung cổng.

Kiểm tra https://lamlaoleu.id.vn/health và https://lamlaoleu.id.vn/api/products. Máy chủ chuyển hướng www và HTTP về HTTPS của tên miền chính. Khóa trong thư mục .cloudflared của người dùng phải được giữ riêng. Lệnh không thay đổi webhook payOS.

# Chạy trên máy Windows với ngrok

Máy cần Node 24, SQL Server LocalDB MSSQLLocalDB, ODBC Driver 17, sqlcmd và ngrok đã cấu hình. Dùng cùng tài khoản Windows đã tạo ChanShopDev.

1. Từ thư mục gốc chạy `npm run setup` và `npm run build`. Chuẩn bị ChanShopBE/.env với ADMIN_SEED_PASSWORD riêng từ 14 ký tự và các khóa payOS nếu sử dụng. Tệp .env.windows.local chứa khóa ký phiên riêng, không đưa vào Git.
2. Khi cài đặt hoặc nâng cấp, sao lưu rồi chạy `sqlcmd -S "(localdb)\MSSQLLocalDB" -E -I -b -f 65001 -i deploy/windows.sql`. Script tạo ChanShopProd và chép danh mục từ ChanShopDev khi bảng sản phẩm trống. Hai bản dùng chung thư mục ảnh ChanShopBE/wwwroot/images. Không chạy lại lệnh nếu chỉ khởi động lại máy.
3. Chạy `npm run start:windows` khi cổng 49366 và 4040 còn trống. Giữ cửa sổ mở và máy hoạt động. Kiểm tra /health và /api/products tại địa chỉ HTTPS được in ra. Ctrl+C dừng cả hai tiến trình của lệnh này. Nếu URL thay đổi, cập nhật webhook payOS sau khi kiểm tra URL mới. Khi ngrok ngoại tuyến, trang web và webhook đều ngừng hoạt động.

# Phương án máy chủ Ubuntu cho lamlaoleu.id.vn

Cấu hình cho Ubuntu, Node 24 tại /usr/bin/node, SQL Server, systemd và Caddy. Caddy quản lý HTTPS và chuyển tiếp WebSocket. Dùng thư mục /srv/chanshop và tài khoản dịch vụ hệ thống chanshop không có quyền quản trị.

1. Từ thư mục gốc chạy `npm ci --prefix ChanShop && npm run build` và `npm ci --prefix ChanShopBE --omit=dev --omit=optional`. Cấp quyền đọc bản dist cho Caddy. Không chép .env phát triển lên máy chủ.
2. Sao lưu trước khi nâng cấp. Trên SQL Server tạo login riêng chanshop_app với mật khẩu ngẫu nhiên. Từ thư mục gốc chạy `sqlcmd -S localhost -U <migration_login> -b -i deploy/database.sql` với tài khoản quản trị triển khai. Script khởi tạo ChanShopProd, bảng, vai trò và danh mục cơ bản. API chỉ cần quyền đọc và ghi dữ liệu. Với SQL từ xa, đặt DB_SERVER thành tên máy phù hợp chứng chỉ và DB_TRUST_SERVER_CERTIFICATE=false.
3. Tạo /etc/chanshop/api.env từ api.env.example với quyền 600, chủ sở hữu root. Điền DB_PASSWORD và JWT_SIGNING_KEY ngẫu nhiên riêng (ít nhất 64 byte). Dùng ADMIN_SEED_PASSWORD mạnh ở lần chạy đầu để tạo admin rồi bỏ khỏi tệp và khởi động lại. Để trống cả ba biến payOS cho đến khi sẵn sàng.
4. Gắn thư mục ảnh bền vững tại ChanShopBE/wwwroot/images, cho phép chanshop ghi. Nhập riêng dữ liệu sản phẩm và ảnh được phép sử dụng. Git không chứa dữ liệu cửa hàng. Sao lưu cả SQL và ảnh.
5. Cài chanshop.service vào /etc/systemd/system, chạy `systemctl daemon-reload && systemctl enable --now chanshop`. Kiểm tra `curl -f http://127.0.0.1:49266/health`. API không tự sửa schema khi chạy production.
6. Trỏ bản ghi A về IP máy chủ, kiểm tra cả AAAA. Cho phép truy cập công khai 80 và 443, giữ SQL và API nội bộ. Ghép khối Caddyfile vào cấu hình Caddy, kiểm tra bằng `caddy validate --config /etc/caddy/Caddyfile` rồi reload Caddy. Kiểm tra HTTPS tại /health, /api/products và tải lại trang /orders. Kiểm tra đăng nhập và chat.
7. Điền ba khóa payOS vào api.env và khởi động lại API. Đăng ký https://lamlaoleu.id.vn/api/payments/payos/webhook trong kênh payOS. Xác nhận thông báo thử được chấp nhận. Với một đơn đã thanh toán, đối chiếu số tiền và trạng thái PAID trên payOS với trạng thái trong ChanShop. Không dựa vào trang chuyển hướng để kết luận đã thu tiền.
