import rateLimit from "express-rate-limit";
import { createHmac, randomUUID } from "node:crypto";
import { config } from "../config.js";
import { query } from "../security.js";

const writes = new Set();
export const flushAudit = () => Promise.allSettled([...writes]);

export function guard(req, res, next) {
  const correlation = randomUUID();
  res.set({
    "X-Correlation-Id": correlation,
    "Content-Security-Policy":
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; connect-src 'self' wss:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'",
  });
  if (!/^\/api\//i.test(req.path)) return next();
  res.set("Cache-Control", "no-store");
  const area =
    /^\/api\/(auth|admin|payments|products|cart|inbox)(?:\/|$)/i
      .exec(req.path)?.[1]
      ?.toLowerCase() || "api";
  res.on("finish", () => {
    if (
      req.method === "OPTIONS" ||
      (req.method === "GET" && area !== "admin" && res.statusCode < 400)
    )
      return;
    const action = res.locals.challenge ? "mfa.challenge" : req.method + " " + area + (req.route?.path || "");
    const data = {
      actor: res.locals.actor || Number(req.user?.sub) || null,
      action,
      resource: Number(res.locals.resource || req.params?.id) || null,
      result: res.statusCode,
      correlation,
      severity:
        res.statusCode >= 500
          ? "error"
          : res.statusCode >= 400
            ? "warning"
            : "info",
      ip: createHmac("sha256", config.jwt.signingKey)
        .update(new Date().toISOString().slice(0, 10) + "|" + req.ip)
        .digest("hex")
        .slice(0, 16),
    };
    if (
      !Number.isInteger(data.resource) ||
      data.resource > 2147483647 ||
      data.resource < 1
    )
      data.resource = null;
    const record = (action) => {
      const job = query(
        { ...data, action },
        "INSERT SecurityEvents(UserId,Action,ResourceId,Result,CorrelationId,Severity,IpTag) VALUES(@actor,@action,@resource,@result,@correlation,@severity,@ip)",
      ).catch(() => console.warn("audit_unavailable", correlation));
      writes.add(job);
      job.finally(() => writes.delete(job));
    };
    if (config.nodeEnv !== "test" || process.env.SHOP_LOCAL_TEST === "1") {
      record(action);
      if (res.locals.replay) record("refresh.replay");
      if (res.locals.locked) record("account.locked");
    }
  });
  if (req.get("origin") && req.get("origin") !== config.frontendUrl)
    return res.sendStatus(403);
  next();
}
export function limits(app) {
  const policies = [
    ["LOGIN", "/api/auth/login", 10],
    ["REGISTER", "/api/auth/register", 5],
    ["FORGOT", "/api/auth/forgot", 4],
    ["SEND", "/api/auth/send-verification", 4],
    [
      "VERIFY",
      ["/api/auth/reset", "/api/auth/verify", "/api/auth/change-password"],
      8,
    ],
    ["REFRESH", "/api/auth/refresh-token", 20],
    ["UPLOAD", ["/api/products/upload-image", "/api/inbox/upload-image"], 12],
    ["SEARCH", "/api/products", 150],
    ["ORDERS", "/api/payments/cod", 20],
    ["CHECKOUT", ["/api/payments/checkout", "/api/payments/payos"], 20],
    ["PAYMENTS", "/api/payments", 120],
    ["ADMIN", "/api/admin", 150],
    ["API", "/api", 400],
  ];
  for (const [name, path, limit] of policies) {
    const n = Number(process.env["LIMIT_" + name] ?? limit);
    if (!Number.isSafeInteger(n) || n < 1) throw Error(name);
    app.use(
      path,
      rateLimit({
        windowMs: 60000,
        limit: n,
        standardHeaders: "draft-7",
        legacyHeaders: false,
        message: { message: "Quá nhiều yêu cầu. Vui lòng thử lại sau." },
      }),
    );
  }
}
export async function events(req, res) {
  const { q = "", severity = "", from = "", to = "", action = "" } = req.query;
  const page = Number(req.query.page || 1);
  if (
    to === "9999-12-31" ||
    !Number.isInteger(page) ||
    page < 1 ||
    page > 100000 ||
    ![q, severity, action, from, to].every(
      (v) => typeof v === "string" && v.length <= 120,
    ) ||
    [from, to].some(
      (v) => v && (!/^\d{4}-\d\d-\d\d$/.test(v) || isNaN(Date.parse(v))),
    )
  )
    return res.sendStatus(400);
  const rows = await query(
    {
      q,
      severity,
      action,
      start: from || "1900-01-01",
      end: to || "9999-12-30",
      offset: (page - 1) * 25,
    },
    `
    SELECT *,COUNT(*) OVER() AS Total FROM SecurityEvents
    WHERE (@severity='' OR Severity=@severity) AND (@action='' OR Action=@action)
      AND AtUtc>=@start AND AtUtc<DATEADD(day,1,CONVERT(date,@end))
      AND (CorrelationId LIKE '%'+@q+'%' OR Action LIKE '%'+@q+'%' OR CAST(UserId AS varchar)=@q)
    ORDER BY EventId DESC OFFSET @offset ROWS FETCH NEXT 25 ROWS ONLY`,
  );
  const [stats] = await query(
    {},
    `SELECT COUNT(*) AS failures FROM SecurityEvents
    WHERE Action='POST auth/login' AND Result=401 AND AtUtc>=DATEADD(minute,-15,SYSUTCDATETIME())`,
  );
  res.json({ rows, ...stats });
}
