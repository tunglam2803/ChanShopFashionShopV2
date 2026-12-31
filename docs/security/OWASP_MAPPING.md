# Đối chiếu OWASP

Mục tiêu đánh giá là [ASVS 5.0.0](https://asvs.owasp.org/) Level 2. Ma trận theo chương, không có bằng chứng từng yêu cầu Level 2. Phân loại theo [OWASP Top 10:2025](https://owasp.org/Top10/2025/) và [API Security Top 10](https://owasp.org/API-Security/). API ở đây chỉ nhóm rủi ro của bản 2023. Mã T tra trong SECURITY_TESTING.

|OWASP 2025|ASVS 5|API|Cách giảm rủi ro và bằng chứng|Cần tiếp tục|
|---|---|---|---|---|
|A01 Broken Access Control|V8|1,3,5|auth middleware, admin.js, orders.js, inboxService.js. T01–04,22|Đánh giá ảnh cũ, quyền DB thật|
|A02 Security Misconfiguration|V3,12,13|8|config.js, guard.js và Caddyfile. T18–20|TLS, HSTS, CSP trình duyệt|
|A03 Software Supply Chain Failures|V15|9|Lockfile, audit, Dependabot, CI|Kiểm SHA, SBOM, chạy pipeline|
|A04 Cryptographic Failures|V6,11,12|2|Argon2id và digest của mã ngẫu nhiên trong security.js. T08–09|Quản lý khóa và backup|
|A05 Injection|V1,2|3|Tham số mssql, allowlist sắp xếp và JSX. T22|Kiểm CSP trên staging|
|A06 Insecure Design|V2,15|4,6|Transaction, SKU, idempotency, giới hạn. T07,12–15|Nhiều instance, kiểm tải|
|A07 Authentication Failures|V6,7,9|2|TOTP, khóa, hạn phiên và rotation. T05–09,20,22|Khôi phục MFA có giám sát, danh sách mật khẩu lộ|
|A08 Software or Data Integrity Failures|V4,5,15|7,10|URL cổng cố định, chữ ký và WebP. T10,11,16|Đối soát gateway thật trên staging|
|A09 Security Logging and Alerting Failures|V16|8|SecurityEvents và giao diện. T17,21|Log bền vững, cảnh báo ngoài ứng dụng|
|A10 Mishandling of Exceptional Conditions|V16|10|errors.js, rollback db.js, lỗi gateway. T12–16|Kiểm tra mất kết nối và gián đoạn dịch vụ|

## Căn cứ lựa chọn

- [NIST SP 800-63B-4](https://pages.nist.gov/800-63-4/sp800-63b.html) về độ dài, blocklist và giới hạn thử. [OWASP Password Storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html), [File Upload](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html) và [CSRF](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html) giải thích băm thích ứng, kiểm nội dung ảnh và kiểm yêu cầu tự động gửi cookie.
- [Node releases](https://nodejs.org/en/about/previous-releases), [React versions](https://react.dev/versions), [Vite releases](https://vite.dev/releases), [Express advisories](https://github.com/expressjs/express/security/advisories) và [node-mssql](https://github.com/tediousjs/node-mssql). Giữ nhánh Node 24 LTS đã cài để dùng driver native, 26 LTS cần kiểm riêng. Bản lock sau cập nhật React và React DOM 19.3.1, Axios 1.23.0, Router DOM 7.18.8, Vite 8.4.6, Express 5.3.0. Không tuyên bố mọi dependency là bản mới nhất. Không dùng hướng dẫn riêng cho [ASP.NET Core](https://learn.microsoft.com/aspnet/core/security/) vì ứng dụng không chạy .NET.
- npm audit báo [tedious](https://github.com/advisories/GHSA-2mw9-3rwf-qwcg) trong mssql 11. Nâng có chủ đích lên 12.8.9 sau khi đối chiếu ConnectionPool, Request, Transaction và đường dẫn msnodesqlv8. Đã chạy LocalDB, chưa chạy driver TCP production. Cập nhật phụ thuộc [ws](https://github.com/advisories/GHSA-8862-65x6-997w) và cây SPA không dùng --force. Thư viện mới argon2 0.45.3, sharp 0.35.6, otpauth 9.6.0 và nodemailer 11.4.1. Thêm playwright-core 1.66.1 cho Chrome test. Giữ bcryptjs cho dữ liệu cũ.
