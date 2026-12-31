import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import jwt from "jsonwebtoken";
Object.assign(process.env, {
  NODE_ENV: "test",
  SHOP_LOCAL_TEST: "0",
  JWT_SIGNING_KEY: crypto.randomUUID() + crypto.randomUUID(),
  LIMIT_LOGIN: "2",
  FRONTEND_URL: "http://localhost:5173",
});
const { createApp } = await import("../src/app.js");
const { strong, hash, matches } = await import("../src/security.js");
const { sanitize } = await import("../src/middleware/images.js");
test("Unicode, length, common passwords and Argon2id", async () => {
  const p = "đường về quê nhà ".repeat(6);
  assert.ok(strong(p));
  assert.ok(!strong("password123456789") && !strong("ngắn"));
  const h = await hash(p);
  assert.ok(
    h.startsWith("$argon2id$") && (await matches(p.normalize("NFD"), h)),
  );
  assert.ok(!(await matches(p + "x", h)));
});
test("image decoder checks pixels, type and strips metadata", async () => {
  const file = {
    originalname: "a.png",
    mimetype: "image/png",
    buffer: await sharp({
      create: { width: 2, height: 2, channels: 3, background: "red" },
    })
      .withMetadata()
      .png()
      .toBuffer(),
  };
  assert.equal((await sharp(await sanitize(file)).metadata()).exif, undefined);
  await assert.rejects(sanitize({ ...file, mimetype: "image/webp" }));
  await assert.rejects(
    sanitize({ ...file, buffer: file.buffer.subarray(0, 10) }),
  );
  await assert.rejects(
    sanitize({
      ...file,
      buffer: await sharp({
        create: { width: 6001, height: 1, channels: 3, background: "red" },
      })
        .png()
        .toBuffer(),
    }),
  );
});
test("headers, expiry, origin, CSRF and Retry-After", async (t) => {
  const server = createApp().listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  t.after(() => server.close());
  const get = (path, headers = {}, method = "GET") =>
    fetch("http://127.0.0.1:" + server.address().port + "/api/" + path, {
      method,
      headers,
    });
  const origin = process.env.FRONTEND_URL;
  const r = await get("Auth/profile", { origin });
  assert.equal(r.status, 401);
  assert.equal(r.headers.get("access-control-allow-origin"), origin);
  assert.equal(r.headers.get("cache-control"), "no-store");
  assert.match(
    r.headers.get("content-security-policy"),
    /frame-ancestors 'none'/,
  );
  assert.equal(r.headers.get("x-content-type-options"), "nosniff");
  assert.equal(
    (await get("Auth/profile", { origin: "https://example.invalid" })).status,
    403,
  );
  const token = jwt.sign(
    { sid: crypto.randomUUID(), sub: "1" },
    process.env.JWT_SIGNING_KEY,
    { issuer: "ChanShop", audience: "ChanShop.Web", expiresIn: -5 },
  );
  assert.equal(
    (await get("Auth/profile", { authorization: "Bearer " + token })).status,
    401,
  );
  assert.equal(
    (await get("Auth/refresh-token", { origin }, "POST")).status,
    403,
  );
  for (let i = 0; i < 2; i++) await get("Auth/login", {}, "POST");
  const limited = await get("Auth/login", {}, "POST");
  assert.equal(limited.status, 429);
  assert.ok(+limited.headers.get("retry-after") > 0);
});
