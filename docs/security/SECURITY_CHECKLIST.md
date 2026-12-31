# Checklist trước bàn giao

|Trạng thái|Trước|Sau|
|---|---:|---:|
|PASS|7|16|
|PARTIAL|11|13|
|MISSING|11|0|
|NOT_APPLICABLE|2|2|
|NOT_VERIFIED|2|2|

- [x] Bảo vệ API riêng — PASS. T01.
- [x] Phân quyền Admin — PASS. T02.
- [x] Chủ sở hữu đơn — PASS. T03.
- [x] Overposting — PASS. T04.
- [x] JWT — PASS. T05–06.
- [x] Refresh, CSRF và logout — PASS. T06,20 HTTP.
- [ ] Mật khẩu — PARTIAL. T08,22.
- [x] Khóa tài khoản — PASS. T22.
- [ ] MFA Admin — PARTIAL. T22, chưa cấp khóa thật.
- [x] Đổi và reset — PASS. T06,09 với mail giả.
- [ ] Xác minh email và giao thư — PARTIAL. T09, chưa gửi thật.
- [x] Truy vấn và sort — PASS. T22.
- [ ] XSS và CSP — PARTIAL. T18, Chrome dev, chưa thử CSP proxy.
- [x] Upload — PASS. T10–11.
- [ ] Ảnh riêng — PARTIAL. T22 ảnh mới.
- [x] CORS và cache — PASS. T18–20.
- [ ] TLS và HSTS thực tế — NOT_VERIFIED. Chưa có staging.
- [ ] Chống lạm dụng — PARTIAL. T07.
- [x] Tính giá và tồn — PASS. T12–14.
- [x] Trùng đơn, trạng thái — PASS. T15,22.
- [x] Webhook — PASS. T16.
- [ ] Voucher — NOT_APPLICABLE. Không có luồng.
- [ ] Dữ liệu thẻ — NOT_APPLICABLE. Không có dữ liệu thẻ.
- [ ] Quyền DB, secret — PARTIAL. production.test, chưa kiểm quyền thật.
- [ ] Audit nghiệp vụ — PARTIAL. T17,21.
- [x] API nhật ký — PASS. T02,21.
- [ ] Giao diện nhật ký — PARTIAL. Chrome T22 đã thử lọc, chưa thử toàn bộ bộ lọc.
- [ ] Lỗi và mã tra cứu — PARTIAL. HTTP 404, 502, 503, chưa thử mọi nhánh.
- [x] Phụ thuộc — PASS. Audit 0 và build.
- [ ] CI và kiểm tra secret — PARTIAL. Quét cây làm việc, chưa chạy Actions.
- [ ] WAF, IDS và backup — NOT_VERIFIED. Cần hạ tầng.
- [ ] Socket.IO — PARTIAL. Chưa E2E.
- [ ] Kiểm thử UI tự động trong CI — PARTIAL. Chrome local đạt, chưa chạy runner.

Các mục không áp dụng được để trống. [Ma trận](SECURITY_AUDIT.md) ghi lý do. Chỉ chuyển lưu lượng sau khi sao lưu, thử phục hồi, cấp TOTP, thử quyền tối thiểu, HTTPS và xác nhận không còn ảnh riêng công khai.

## File đã sửa (39)

- `.gitignore`
- `ChanShop/index.html`
- `ChanShop/package-lock.json`
- `ChanShop/src/App.jsx`
- `ChanShop/src/api/axiosClient.js`
- `ChanShop/src/components/ChatPanel.jsx`
- `ChanShop/src/hooks/useInbox.js`
- `ChanShop/src/pages/AccountPage.jsx`
- `ChanShop/src/pages/LoginPage.jsx`
- `ChanShop/src/pages/RegisterPage.jsx`
- `ChanShop/src/pages/admin/AdminLayout.jsx`
- `ChanShop/src/pages/admin/AdminLoginPage.jsx`
- `ChanShop/src/services/authService.js`
- `ChanShop/src/services/shop.js`
- `ChanShop/src/utils/assetUrl.js`
- `ChanShopBE/.env.example`
- `ChanShopBE/database/schema.sql`
- `ChanShopBE/package-lock.json`
- `ChanShopBE/package.json`
- `ChanShopBE/src/app.js`
- `ChanShopBE/src/config.js`
- `ChanShopBE/src/initDatabase.js`
- `ChanShopBE/src/middleware/auth.js`
- `ChanShopBE/src/middleware/errors.js`
- `ChanShopBE/src/realtime.js`
- `ChanShopBE/src/routes/admin.js`
- `ChanShopBE/src/routes/auth.js`
- `ChanShopBE/src/routes/cart.js`
- `ChanShopBE/src/routes/inbox.js`
- `ChanShopBE/src/routes/products.js`
- `ChanShopBE/src/server.js`
- `ChanShopBE/src/services/inboxService.js`
- `ChanShopBE/src/windows.js`
- `ChanShopBE/test/app.test.js`
- `ChanShopBE/test/shop.test.js`
- `deploy/Caddyfile`
- `deploy/api.env.example`
- `deploy/chanshop.service`
- `deploy/database.sql`

## File mới (26)

- `.githooks/pre-commit`
- `.github/dependabot.yml`
- `.github/workflows/security.yml`
- `ChanShop/public/theme.js`
- `ChanShop/src/pages/SecurityPage.jsx`
- `ChanShop/src/pages/admin/AdminSecurity.jsx`
- `ChanShopBE/src/check-admin.js`
- `ChanShopBE/src/middleware/guard.js`
- `ChanShopBE/src/middleware/images.js`
- `ChanShopBE/src/preflight.js`
- `ChanShopBE/src/routes/account.js`
- `ChanShopBE/src/security.js`
- `ChanShopBE/test/account-check.js`
- `ChanShopBE/test/security.test.js`
- `deploy/security/check-secrets.mjs`
- `deploy/security/nginx.conf`
- `deploy/security/waf.conf`
- `docs/security/COURSE_MAPPING.md`
- `docs/security/DEMO_GUIDE.md`
- `docs/security/DEPLOYMENT_SECURITY.md`
- `docs/security/OWASP_MAPPING.md`
- `docs/security/SECURITY_ARCHITECTURE.md`
- `docs/security/SECURITY_AUDIT.md`
- `docs/security/SECURITY_CHECKLIST.md`
- `docs/security/SECURITY_IMPLEMENTATION.md`
- `docs/security/SECURITY_TESTING.md`
