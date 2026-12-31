# Kiến trúc bảo mật ChanShop

Ứng dụng là SPA React 19, Vite 8, Axios và Socket.IO. Express 5 chạy trên Node.js, truy cập SQL Server qua mssql với tedious hoặc ODBC LocalDB. Route gọi service hoặc truy vấn trực tiếp. Không có lớp EF, Identity, Razor, Docker hay Swagger trong dự án. Có Caddy và systemd trên Linux, chế độ Windows phục vụ dist qua Express.

```mermaid
flowchart LR
 U[Khách hoặc Admin] -->|HTTPS| P[Caddy hoặc Nginx]
 P --> SPA[React dist]
 P -->|loopback| A[Express và Socket.IO]
 A --> G[Origin, giới hạn, xác thực]
 G --> R[Role và quyền sở hữu]
 R --> O[Đặt hàng và giao dịch]
 O --> D[(SQL Server)]
 G --> D
 R --> F[Ảnh riêng ngoài webroot]
 G --> L[(SecurityEvents)]
 R -->|SMTP TLS| E[Hộp thư]
 O --> M[payOS hoặc MoMo]
 M -->|Webhook đã kiểm chữ ký tại service| A
 L -. xuất có kiểm soát .-> S[SIEM dự kiến]
```

## Ranh giới tin cậy

- Trình duyệt gửi lựa chọn hàng, số lượng, khóa yêu cầu, giá đang hiển thị. SQL quyết định giá và tồn. Giao dịch giữ khóa trên đơn và trừ tồn có điều kiện. Chỉ API quản trị hoặc webhook hợp lệ thay đổi trạng thái trong phạm vi cho phép.
- User là vai trò khách đã đăng nhập. Admin mới được sửa sản phẩm, xử lý đơn và đọc log. Guest chỉ dùng chức năng công khai. Không thêm Staff khi chưa có quy tắc nghiệp vụ.
- API tài khoản và dữ liệu riêng dùng Bearer. Mỗi lần nhận JWT, server đối chiếu Sid, UserId, vai trò, phiên bản và hạn trong SQL. Socket kiểm tra khi kết nối, khi nhận lệnh và định kỳ 15 giây. Một kết nối nhàn rỗi có thể còn nhận tin trong khoảng đó.
- Refresh dùng cookie HttpOnly và mã CSRF riêng. Cùng site là điều kiện của SameSite Strict. Mỗi tab có sessionStorage riêng, cookie dùng chung giữa các tab. Đăng nhập vào tab khác có thể yêu cầu đăng nhập lại khi gia hạn. Mã JavaScript chạy trong trang vẫn có thể đọc access token.
- Hạ tầng phía ngoài đường nét đứt, WAF, IDS, chính sách lưu trữ và khôi phục chưa được triển khai. Xem [triển khai](DEPLOYMENT_SECURITY.md), [kiểm thử](SECURITY_TESTING.md) và [ma trận](SECURITY_AUDIT.md).
