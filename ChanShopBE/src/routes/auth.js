import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import rateLimit from "express-rate-limit";
import { sql } from "../db.js";
import { config } from "../config.js";
import { getPool } from "../db.js";
import { asyncHandler } from "../middleware/errors.js";
import { authenticate, getUserId } from "../middleware/auth.js";

const router = Router();
const authLimiter = rateLimit({
  windowMs: 60_000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
});

const isStrongPassword = (password) =>
  typeof password === "string" &&
  password.length >= 10 &&
  /[a-z]/.test(password) &&
  /[A-Z]/.test(password) &&
  /\d/.test(password) &&
  /[^a-zA-Z0-9]/.test(password);

const createToken = (user) =>
  jwt.sign(
    {
      sub: String(user.Id),
      name: user.Username,
      role: user.RoleName ?? "User",
    },
    config.jwt.signingKey,
    {
      issuer: config.jwt.issuer,
      audience: config.jwt.audience,
      expiresIn: "30m",
      jwtid: crypto.randomUUID(),
    },
  );

router.post(
  "/register",
  asyncHandler(async (req, res) => {
    const username = String(req.body?.username ?? "").trim();
    const email = String(req.body?.email ?? "").trim();
    const password = req.body?.password;

    const phone = String(req.body?.phoneNumber ?? "").trim();
    if (
      !username ||
      username.length > 100 ||
      email.length > 255 ||
      phone.length > 20
    )
      return res
        .status(400)
        .json({ message: "Thông tin tài khoản không hợp lệ." });
    if (!isStrongPassword(password)) {
      return res.status(400).json({
        message:
          "Mật khẩu tối thiểu 10 ký tự, gồm chữ hoa, chữ thường, số và ký tự đặc biệt.",
      });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: "Email không hợp lệ." });
    }

    const database = await getPool();
    const existing = await database
      .request()
      .input("username", sql.NVarChar, username)
      .input("email", sql.NVarChar, email)
      .query(
        "SELECT TOP 1 Id FROM Users WHERE Username = @username OR Email = @email",
      );

    if (existing.recordset.length > 0) {
      return res
        .status(409)
        .json({ message: "Tên đăng nhập hoặc email đã tồn tại." });
    }

    await database
      .request()
      .input("username", sql.NVarChar, username)
      .input("email", sql.NVarChar, email)
      .input("passwordHash", sql.NVarChar, await bcrypt.hash(password, 12))
      .input("phone", sql.NVarChar, phone)
      .input("roleId", sql.Int, 2)
      .query(
        "INSERT INTO Users (Username, Email, PasswordHash, RoleId, Phone, TokenExpires) VALUES (@username, @email, @passwordHash, @roleId, @phone, DATEADD(year, 1, SYSUTCDATETIME()))",
      );

    res.json({ message: "Đăng ký thành công!" });
  }),
);

router.post(
  "/login",
  authLimiter,
  asyncHandler(async (req, res) => {
    const username = String(req.body?.username ?? "").trim();
    const password = String(req.body?.password ?? "");
    const database = await getPool();
    const result = await database
      .request()
      .input("login", sql.NVarChar, username)
      .query(
        `SELECT TOP 1 u.Id, u.Username, u.PasswordHash, r.Name AS RoleName
         FROM Users u
         JOIN Roles r ON r.Id = u.RoleId
         WHERE u.Username = @login OR u.Email = @login`,
      );
    const user = result.recordset[0];

    if (!user || !(await bcrypt.compare(password, user.PasswordHash))) {
      return res
        .status(401)
        .json({ message: "Tài khoản hoặc mật khẩu không chính xác." });
    }

    res.json({ Token: createToken(user) });
  }),
);

router.get(
  "/profile",
  authenticate,
  asyncHandler(async (req, res) => {
    const database = await getPool();
    const result = await database
      .request()
      .input("id", sql.Int, getUserId(req))
      .query(
        `SELECT u.Username, u.Email, u.Phone, u.Address, u.FullName, r.Name AS Role
         FROM Users u JOIN Roles r ON r.Id = u.RoleId
         WHERE u.Id = @id`,
      );
    const user = result.recordset[0];
    if (!user) {
      return res.status(404).json({ message: "Không thấy người dùng" });
    }
    res.json(user);
  }),
);

router.post(
  "/refresh-token",
  asyncHandler(async (req, res) => {
    const refreshToken = req.cookies?.refreshToken;
    const database = await getPool();
    const result = await database
      .request()
      .input("refreshToken", sql.NVarChar, refreshToken ?? "")
      .query(
        `SELECT TOP 1 u.Id, u.Username, r.Name AS RoleName
         FROM Users u JOIN Roles r ON r.Id = u.RoleId
         WHERE u.RefreshToken = @refreshToken AND u.TokenExpires > SYSUTCDATETIME()`,
      );
    const user = result.recordset[0];
    if (!user) {
      return res
        .status(401)
        .json({ message: "Token hết hạn hoặc không hợp lệ." });
    }
    res.json({ Token: createToken(user) });
  }),
);

router.put(
  "/profile",
  authenticate,
  asyncHandler(async (req, res) => {
    const { fullName, phone, address } = req.body ?? {};
    if (
      ![fullName, phone, address].every(
        (v) => typeof v === "string" && v.trim(),
      ) ||
      fullName.length > 120 ||
      address.length > 500 ||
      !/^(0|\+84)\d{9}$/.test(phone)
    )
      return res
        .status(400)
        .json({ message: "Kiểm tra họ tên, địa chỉ và số điện thoại." });
    await (
      await getPool()
    )
      .request()
      .input("id", sql.Int, getUserId(req))
      .input("name", sql.NVarChar, fullName.trim())
      .input("phone", sql.NVarChar, phone)
      .input("address", sql.NVarChar, address.trim())
      .query(
        "UPDATE Users SET FullName=@name, Phone=@phone, Address=@address WHERE Id=@id",
      );
    res.json({ success: true });
  }),
);
export default router;
