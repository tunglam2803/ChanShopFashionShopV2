import { createHash, randomBytes } from "node:crypto";
import argon2 from "argon2";
import bcrypt from "bcryptjs";
import { TOTP } from "otpauth";
import jwt from "jsonwebtoken";
import { config } from "./config.js";
import { getPool } from "./db.js";
import { HttpError } from "./middleware/errors.js";

export const digest = (value) =>
  createHash("sha256").update(value).digest("hex");
export const random = () => randomBytes(32).toString("hex");
export const query = async (params, statement) => {
  const request = (await getPool()).request();
  for (const [key, value] of Object.entries(params)) request.input(key, value);
  return (await request.query(statement)).recordset;
};

export function strong(password) {
  if (typeof password !== "string" || password.length > 512) return false;
  const value = password.normalize("NFC").trim().toLowerCase();
  return (
    [...value].length >= 15 &&
    !/^(.{1,8})\1+$|^(password|matkhau|chanshop|admin|qwerty|iloveyou|1234567890|letmein|welcome)[\d!@#$%._-]*$|^correct horse battery staple$/u.test(
      value,
    )
  );
}
export const hash = (value) =>
  argon2.hash(value.normalize("NFC"), { type: argon2.argon2id });
export async function matches(value, encoded) {
  if (typeof value !== "string" || value.length > 512) return false;
  if (encoded.startsWith("$2")) return bcrypt.compare(value, encoded);
  return (
    encoded.startsWith("$argon2id$") &&
    argon2.verify(encoded, value.normalize("NFC"))
  );
}

export function otpStep(id, token) {
  const secret = process.env["ADMIN_TOTP_" + id];
  if (!secret || secret.length < 32 || !/^\d{6}$/.test(token)) return null;
  const timestamp = Date.now();
  const delta = new TOTP({ secret }).validate({ token, timestamp, window: 1 });
  return delta === null ? null : Math.floor(timestamp / 30000) + delta;
}

export function access(user, sid) {
  return jwt.sign(
    { sub: String(user.Id), name: user.Username, role: user.RoleName, sid },
    config.jwt.signingKey,
    {
      algorithm: "HS256",
      issuer: config.jwt.issuer,
      audience: config.jwt.audience,
      expiresIn: "15m",
      jwtid: crypto.randomUUID(),
    },
  );
}
export async function verify(token) {
  const p = jwt.verify(token, config.jwt.signingKey, {
    issuer: config.jwt.issuer,
    audience: config.jwt.audience,
    algorithms: ["HS256"],
  });
  if (!p.exp || !p.sid || !Number.isSafeInteger(+p.sub) || +p.sub < 1)
    throw new Error();
  const rows = await query(
    { sid: p.sid, uid: +p.sub, role: p.role },
    `
    SELECT s.UserId FROM AuthSessions s JOIN Users u ON u.Id=s.UserId JOIN Roles r ON u.RoleId=r.Id
    WHERE Sid=@sid AND s.UserId=@uid AND s.RoleName=@role AND r.Name=@role
    AND s.Version=u.SecurityVersion AND Revoked=0 AND UntilUtc>SYSUTCDATETIME()`,
  );
  if (!rows.length) throw new Error();
  return p;
}

const cookie = {
  httpOnly: true,
  secure: config.nodeEnv === "production",
  sameSite: "strict",
  path: "/api/Auth/refresh-token",
};
function respond(res, user, sid, refresh, csrf) {
  res.cookie("refresh", sid + "." + refresh, {
    ...cookie,
    maxAge: 8 * 3600000,
  });
  res.json({ Token: access(user, sid), csrf });
}
export async function issue(res, user) {
  const sid = crypto.randomUUID(),
    refresh = random(),
    csrf = random();
  await query(
    {
      sid,
      uid: user.Id,
      v: user.SecurityVersion,
      role: user.RoleName,
      h: digest(refresh),
      c: digest(csrf),
    },
    "INSERT AuthSessions(Sid,UserId,Version,RoleName,RefreshHash,CsrfHash,UntilUtc) VALUES(@sid,@uid,@v,@role,@h,@c,DATEADD(hour,8,SYSUTCDATETIME()))",
  );
  respond(res, user, sid, refresh, csrf);
}
export async function rotate(req, res) {
  const match = /(?:^|; *)refresh=([a-f0-9-]{36})\.([a-f0-9]{64})(?:;|$)/.exec(
    req.get("cookie") || "",
  );
  const csrf = req.get("X-CSRF-TOKEN");
  if (!csrf || req.get("origin") !== config.frontendUrl)
    throw new HttpError(403, "Yêu cầu không hợp lệ.");
  if (!match) return res.sendStatus(401);
  const [, sid, old] = match,
    refresh = random();
  const [user] = await query(
    { sid, h: digest(old), c: digest(csrf), fresh: digest(refresh) },
    `
    UPDATE s SET Revoked=CASE WHEN RefreshHash=@h THEN 0 ELSE 1 END, RefreshHash=@fresh
    OUTPUT inserted.Revoked,u.Id,u.Username,r.Name AS RoleName
    FROM AuthSessions s JOIN Users u ON s.UserId=u.Id JOIN Roles r ON r.Id=u.RoleId
    WHERE Sid=@sid AND CsrfHash=@c AND s.RoleName=r.Name AND s.Version=u.SecurityVersion
      AND Revoked=0 AND UntilUtc>SYSUTCDATETIME()`,
  );
  if (user) {
    res.locals.actor = user.Id;
    res.locals.replay = Boolean(user.Revoked);
  }
  if (!user || user.Revoked) return res.sendStatus(401);
  respond(res, user, sid, refresh, csrf);
}
export async function logout(req, res) {
  await query(
    { sid: req.user.sid },
    "UPDATE AuthSessions SET Revoked=1 WHERE Sid=@sid",
  );
  res.clearCookie("refresh", cookie).sendStatus(204);
}
