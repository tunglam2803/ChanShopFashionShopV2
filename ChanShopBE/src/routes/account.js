import { Router } from "express";
import nodemailer from "nodemailer";
import { authenticate } from "../middleware/auth.js";
import { query, random, digest, hash, matches, strong } from "../security.js";

const router = Router();
const mail =
  process.env.SMTP_HOST &&
  nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: 465,
    secure: true,
    connectionTimeout: 8000,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },
  });
export async function deliver(user, purpose, send = mail) {
  if (!send || !user || /[,;<>\r\n"]/.test(user.Email)) return;
  const code = random();
  await query(
    { uid: user.Id, purpose, h: digest(code), v: user.SecurityVersion },
    `
    MERGE AccountCodes WITH(HOLDLOCK) AS t USING (SELECT @uid AS uid) AS s
    ON t.UserId=s.uid AND Purpose=@purpose
    WHEN MATCHED THEN UPDATE SET Digest=@h,Version=@v,UntilUtc=DATEADD(minute,15,SYSUTCDATETIME())
    WHEN NOT MATCHED THEN INSERT VALUES(@uid,@purpose,@h,@v,DATEADD(minute,15,SYSUTCDATETIME()));`,
  );
  await send.sendMail({
    from: process.env.SMTP_FROM,
    to: { address: user.Email },
    subject:
      purpose === "reset"
        ? "ChanShop · Đặt lại mật khẩu"
        : "ChanShop · Xác minh email",
    text: "Mã có hiệu lực 15 phút. Không chia sẻ mã này.\n" + code,
  });
}
router.post("/forgot", async (req, res) => {
  if (!mail)
    return res
      .status(503)
      .json({ message: "Dịch vụ email chưa được cấu hình." });
  const email = String(req.body?.email || "").trim();
  const users = await query(
    { email },
    "SELECT TOP 2 Id,Email,SecurityVersion,EmailVerified FROM Users WHERE Email=@email",
  );
  res.sendStatus(202);
  if (users.length === 1 && users[0].EmailVerified)
    deliver(users[0], "reset").catch(() => console.warn("mail_failed"));
});
router.post("/send-verification", authenticate, async (req, res) => {
  if (!mail)
    return res
      .status(503)
      .json({ message: "Dịch vụ email chưa được cấu hình." });
  const [user] = await query(
    { uid: +req.user.sub },
    "SELECT Id,Email,SecurityVersion FROM Users WHERE Id=@uid AND EmailVerified=0",
  );
  await deliver(user, "verify");
  res.sendStatus(202);
});
for (const purpose of ["reset", "verify"])
  router.post(
    "/" + purpose,
    ...(purpose === "verify" ? [authenticate] : []),
    async (req, res) => {
      const { code, password } = req.body || {};
      if (
        !/^[a-f0-9]{64}$/.test(String(code)) ||
        (purpose === "reset" && !strong(password))
      )
        return res.sendStatus(400);
      const set =
        purpose === "reset"
          ? "PasswordHash=@pw,SecurityVersion=SecurityVersion+1,Failures=0,LockedUntil=NULL"
          : "EmailVerified=1";
      const rows = await query(
        {
          purpose,
          h: digest(String(code)),
          uid: Number(req.user?.sub || 0),
          pw: purpose === "reset" ? await hash(password) : "",
        },
        `
    UPDATE u SET ${set} OUTPUT inserted.Id FROM Users u JOIN AccountCodes c ON c.UserId=u.Id
    WHERE c.Purpose=@purpose AND c.Digest=@h AND c.UntilUtc>SYSUTCDATETIME()
    AND c.Version=u.SecurityVersion AND ((@purpose='reset' AND EmailVerified=1)
      OR (@purpose='verify' AND u.Id=@uid AND EmailVerified=0))`,
      );
      if (rows.length) res.locals.actor = rows[0].Id;
      res.sendStatus(rows.length ? 204 : 400);
    },
  );
router.post("/change-password", authenticate, async (req, res) => {
  const { current, password } = req.body || {};
  const uid = +req.user.sub;
  const [user] = await query({ uid }, "SELECT * FROM Users WHERE Id=@uid");
  if (!strong(password) || !(await matches(current, user.PasswordHash)))
    return res.sendStatus(400);
  const rows = await query(
    { uid, v: user.SecurityVersion, pw: await hash(password) },
    "UPDATE Users SET PasswordHash=@pw,SecurityVersion=SecurityVersion+1 OUTPUT inserted.Id WHERE Id=@uid AND SecurityVersion=@v",
  );
  res.sendStatus(rows.length ? 204 : 409);
});
export default router;
