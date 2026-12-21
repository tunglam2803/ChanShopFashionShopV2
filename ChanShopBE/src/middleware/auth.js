import jwt from "jsonwebtoken";
import { config } from "../config.js";

export const authenticate = (req, res, next) => {
  const authorization = req.get("authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Yêu cầu token xác thực." });
  }

  try {
    const payload = jwt.verify(authorization.slice(7), config.jwt.signingKey, {
      issuer: config.jwt.issuer,
      audience: config.jwt.audience,
    });
    req.user = payload;
    next();
  } catch {
    res.status(401).json({ message: "Token hết hạn hoặc không hợp lệ." });
  }
};

export const authorizeRoles = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return res.status(403).json({ message: "Bạn không có quyền truy cập." });
  }
  next();
};

export const getUserId = (req) => {
  const userId = Number(req.user?.sub);
  if (!Number.isInteger(userId) || userId < 1) {
    throw new Error("Token không chứa thông tin người dùng hợp lệ.");
  }
  return userId;
};
