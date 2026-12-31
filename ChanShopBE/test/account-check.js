import assert from "node:assert/strict";
import { TOTP, Secret } from "otpauth";
import bcrypt from "bcryptjs";

export async function checkAccount(base, db, api) {
  const { deliver } = await import("../src/routes/account.js");
  const origin = (await import("../src/config.js")).config.frontendUrl;
  const request = async (path, status, body, headers = {}, method = "POST") => {
    const r = await fetch(base + "/api/Auth/" + path, {
      method,
      headers: { origin, "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
    });
    assert.equal(r.status, status, path + " " + r.status);
    return r;
  };
  const username = "customer",
    password = crypto.randomUUID(),
    email = "customer@example.invalid";
  await request("register", 400, { username, password: "short", email });
  await request("register", 200, { username, password, email, role: "Admin" });
  const login = () => request("login", 200, { username, password });
  const first = await login();
  const { Token, csrf } = await first.json();
  const cookie = first.headers.get("set-cookie");
  assert.match(cookie, /HttpOnly/);
  const headers = { authorization: "Bearer " + Token };
  assert.equal(
    (await (await request("profile", 200, undefined, headers, "GET")).json())
      .Role,
    "User",
  );
  await request("profile", 400, { role: "Admin" }, headers, "PUT");
  const refresh = { cookie: cookie.split(";")[0], "X-CSRF-TOKEN": csrf };
  await request("refresh-token", 403, {}, { cookie: refresh.cookie });
  await request("refresh-token", 200, {}, refresh);
  await request("refresh-token", 401, {}, refresh);
  await request("profile", 401, undefined, headers, "GET");
  const user = (
    await db.request().query("SELECT * FROM Users WHERE Username='customer'")
  ).recordset[0];
  headers.authorization = "Bearer " + (await (await login()).json()).Token;
  let code;
  const mail = {
    sendMail: async (msg) => {
      code = msg.text.split("\n").pop();
    },
  };
  await deliver(user, "verify", mail);
  await request("verify", 204, { code }, headers);
  await deliver(user, "reset", mail);
  const next = { code, password: crypto.randomUUID() };
  await request("reset", 204, next);
  await request("reset", 400, next);
  await request("profile", 401, undefined, headers, "GET");
  const second = await request("login", 200, {
    username,
    password: next.password,
  });
  headers.authorization = "Bearer " + (await second.json()).Token;
  await request("logout", 204, {}, headers);
  await request("profile", 401, undefined, headers, "GET");
  const secret = new Secret();
  process.env.ADMIN_TOTP_3 = secret.base32;
  await db
    .request()
    .input("pw", await bcrypt.hash(password, 10))
    .query("UPDATE Users SET PasswordHash=@pw WHERE Id=3");
  await (await import("../src/preflight.js")).checkAdmins();
  const admin = { username: "staff", password };
  assert.ok((await (await request("login", 401, admin)).json()).mfa);
  admin.otp = new TOTP({ secret }).generate();
  await request("login", 200, admin);
  await request("login", 401, admin);
  assert.match(
    (await db.request().query("SELECT PasswordHash FROM Users WHERE Id=3"))
      .recordset[0].PasswordHash,
    /^\$argon2id/,
  );
  await (await import("../src/middleware/guard.js")).flushAudit();
  const audit = await api("admin/security?q=products", "GET", undefined, 3);
  assert.ok(
    audit.rows.some(
      (row) => row.Action === "POST admin/products" && row.Result === 201,
    ),
  );
  const logs = JSON.stringify(
    (await db.request().query("SELECT * FROM SecurityEvents")).recordset,
  );
  for (const value of [Token, csrf, password, code, refresh.cookie, email])
    assert.ok(!logs.includes(value));
  for (const size of [20, 5242881]) {
    const form = new FormData();
    form.append(
      "file",
      new Blob([new Uint8Array(size)], { type: "image/png" }),
      "sample.png",
    );
    const result = await fetch(base + "/api/inbox/upload-image", {
      method: "POST",
      body: form,
      headers: {
        authorization:
          "Bearer " +
          (
            await (
              await request("login", 200, { username, password: next.password })
            ).json()
          ).Token,
      },
    });
    assert.equal(result.status, size === 20 ? 400 : 413);
  }

  const sharp = (await import("sharp")).default;
  const bytes = await sharp({
    create: { width: 2, height: 2, channels: 3, background: "blue" },
  })
    .png()
    .toBuffer();
  const form = new FormData();
  form.append("file", new Blob([bytes], { type: "image/png" }), "test.png");
  const auth = {
    authorization:
      "Bearer " +
      (
        await (
          await request("login", 200, { username, password: next.password })
        ).json()
      ).Token,
  };
  const upload = await fetch(base + "/api/inbox/upload-image", {
    method: "POST",
    body: form,
    headers: auth,
  });
  assert.equal(upload.status, 200);
  const { ImageUrl } = await upload.json();
  assert.equal((await fetch(base + ImageUrl, { headers: auth })).status, 404);
  const sent = await fetch(base + "/api/inbox/messages", {
    method: "POST",
    headers: { ...auth, "Content-Type": "application/json" },
    body: JSON.stringify({ imageUrl: ImageUrl }),
  });
  assert.equal(sent.status, 201);
  await api(ImageUrl.slice(5), "GET", undefined, 2, 404);
  const downloaded = await fetch(base + ImageUrl, { headers: auth });
  assert.equal(downloaded.status, 200);
  assert.equal(downloaded.headers.get("content-type"), "image/webp");
  await downloaded.arrayBuffer();
  const loginAgain = async () =>
    request("login", 200, { username, password: next.password });
  headers.authorization = "Bearer " + (await (await loginAgain()).json()).Token;
  const final = crypto.randomUUID();
  await request(
    "change-password",
    204,
    { current: next.password, password: final },
    headers,
  );
  await request("profile", 401, undefined, headers, "GET");
  for (let i = 0; i < 5; i++)
    await request("login", 401, { username, password: crypto.randomUUID() });
  await request("login", 401, { username, password: final });
  assert.equal(
    (
      await db
        .request()
        .query(
          "SELECT Id FROM Users WHERE Username='customer' AND LockedUntil>SYSUTCDATETIME()",
        )
    ).recordset.length,
    1,
  );
  await db
    .request()
    .query(
      "UPDATE Users SET LockedUntil=DATEADD(minute,-1,SYSUTCDATETIME()) WHERE Username='customer'",
    );
  await request("login", 200, { username, password: final });
  return {username:"staff",password};
}
