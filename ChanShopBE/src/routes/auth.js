import { Router } from "express";
import account from "./account.js";
import {
  issue,
  logout,
  rotate,
  strong,
  hash,
  matches,
  query,
  otpStep,
  random,
} from "../security.js";
import { sql } from "../db.js";

import { getPool } from "../db.js";
import { asyncHandler } from "../middleware/errors.js";
import { authenticate, getUserId } from "../middleware/auth.js";

const router = Router();
router.use(account);
const dummy = hash(random());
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
    if (!strong(password)) {
      return res.status(400).json({
        message: "Dùng cụm mật khẩu ít nhất 15 ký tự, tránh mẫu phổ biến.",
      });
    }
    if (!/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(email)) {
      return res.status(400).json({ message: "Email không hợp lệ." });
    }

    const database = await getPool();
    await database
      .request()
      .input("username", sql.NVarChar, username)
      .input("email", sql.NVarChar, email)
      .input("passwordHash", sql.NVarChar, await hash(password))
      .input("phone", sql.NVarChar, phone)
      .input("roleId", sql.Int, 2)
      .query(
        "SET XACT_ABORT ON; BEGIN TRANSACTION; IF NOT EXISTS(SELECT 1 FROM Users WITH(UPDLOCK,HOLDLOCK) WHERE Username IN (@username,@email) OR Email IN (@username,@email)) INSERT INTO Users (Username, Email, PasswordHash, RoleId, Phone, TokenExpires) VALUES (@username, @email, @passwordHash, @roleId, @phone, DATEADD(year, 1, SYSUTCDATETIME())); COMMIT TRANSACTION;",
      );

    res.json({
      message: "Đã tiếp nhận đăng ký. Hãy đăng nhập hoặc khôi phục mật khẩu.",
    });
  }),
);

router.post(
  "/login",

  asyncHandler(async (req, res) => {
    const username = String(req.body?.username ?? "").trim();
    if (!username || username.length > 255) return res.sendStatus(400);
    const password = String(req.body?.password ?? "");
    const database = await getPool();
    const result = await database
      .request()
      .input("login", sql.NVarChar, username)
      .query(
        `SELECT TOP 1 u.Id, u.Username, u.PasswordHash,u.SecurityVersion,CASE WHEN LockedUntil>SYSUTCDATETIME() THEN 1 ELSE 0 END AS Locked, r.Name AS RoleName
         FROM Users u
         JOIN Roles r ON r.Id = u.RoleId
         WHERE u.Username = @login OR u.Email = @login`,
      );
    const user = result.recordset[0];

    const valid = await matches(password, user?.PasswordHash ?? (await dummy));
    const denied = () =>
      res
        .status(401)
        .json({
          message:
            "Thông tin đăng nhập không hợp lệ hoặc tài khoản đang tạm khóa.",
        });
    if (user) res.locals.actor = user.Id;
    if (user?.Locked) return denied();
    const admin = user?.RoleName === "Admin";
    if (valid && admin && !req.body.otp) {
      res.locals.challenge=true;
      return res
        .status(401)
        .json({ mfa: true, message: "Cần mã xác thực Admin." });
    }
    const step = admin ? otpStep(user.Id, String(req.body?.otp || "")) : null;
    if (!valid || (admin && step === null)) {
      if (user) {
        const [row] = await query(
          { uid: user.Id },
          `
          UPDATE Users SET LockedUntil=CASE WHEN Failures>=4 THEN DATEADD(minute,10,SYSUTCDATETIME()) END,
          Failures=CASE WHEN Failures>=4 THEN 0 ELSE Failures+1 END
          OUTPUT inserted.LockedUntil WHERE Id=@uid AND (LockedUntil IS NULL OR LockedUntil<=SYSUTCDATETIME())`,
        );
        if (row?.LockedUntil) res.locals.locked = true;
      }
      return denied();
    }
    const pw =
      user.PasswordHash.startsWith("$2") && Buffer.byteLength(password) <= 72
        ? await hash(password)
        : user.PasswordHash;
    const rows = await query(
      { uid: user.Id, pw, v: user.SecurityVersion, step: step ?? 0 },
      `
      UPDATE Users SET Failures=0,LockedUntil=NULL,PasswordHash=@pw,LastOtp=@step
      OUTPUT inserted.Id WHERE Id=@uid AND SecurityVersion=@v
      AND (LockedUntil IS NULL OR LockedUntil<=SYSUTCDATETIME())
      AND (@step=0 OR LastOtp IS NULL OR LastOtp<@step)`,
    );
    if (!rows.length) return denied();
    await issue(res, user);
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
        `SELECT u.Username, u.EmailVerified, u.Email, u.Phone, u.Address, u.FullName, r.Name AS Role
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

router.post("/refresh-token", rotate);
router.post("/logout", authenticate, logout);
router.put(
  "/profile",
  authenticate,
  asyncHandler(async (req, res) => {
    if (
      Object.keys(req.body ?? {}).some(
        (k) => !["fullName", "address", "phone"].includes(k),
      )
    )
      return res.sendStatus(400);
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
