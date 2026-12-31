import {checkAccount} from "./account-check.js";
process.env.LIMIT_LOGIN="30";process.env.NODE_ENV="test";process.env.CHANSHOP_WINDOWS="0";
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID, createHmac } from "node:crypto";
process.env.JWT_SIGNING_KEY = randomUUID() + randomUUID();
Object.assign(process.env, {
  PAYOS_CLIENT_ID: "",
  MOMO_MODE: "off",
});
const integration = process.env.SHOP_LOCAL_TEST === "1";
if (integration) {
  process.env.DB_DRIVER = "msnodesqlv8";
  process.env.DB_CONNECTION_STRING =
    "Driver={ODBC Driver 17 for SQL Server};Server=(localdb)\\MSSQLLocalDB;Database=tempdb;Trusted_Connection=yes;Encrypt=no";
}
const dbName = "ShopTest" + randomUUID().replaceAll("-", "");
if (integration)
  process.env.DB_CONNECTION_STRING = process.env.DB_CONNECTION_STRING.replace(
    "tempdb",
    dbName,
  );
if(integration) {
  const {mkdtemp}=await import("node:fs/promises");
  const {tmpdir}=await import("node:os");
  process.env.TEST_VAULT=await mkdtemp((await import("node:path")).join(tmpdir(),"ShopFiles-"));
}
const { parseOrder } = await import("../src/services/orders.js");
const order = {
  requestKey: randomUUID(),
  customerName: "Nguyễn An",
  phone: "0901234567",
  customerEmail: "an@example.org",
  deliveryAddress: "Hà Nội",
  items: [
    { id: 1, size: "M", quantity: 2, price: 250000 },
    { id: 1, size: "L", quantity: 1, price: 250000 },
  ],
};
test("order validation", () => {
  assert.equal(parseOrder(order).items.length, 2);
  for (const invalid of [
    { phone: "x" },
    { items: [] },
    { requestKey: null },
    ...[
      { size: "" },
      { quantity: 1.5 },
      { quantity: 0 },
      { quantity: 99 },
      { price: null },
    ].map((change) => ({
      items: [{ ...order.items[0], ...change }, order.items[1]],
    })),
  ])
    assert.throws(() => parseOrder({ ...order, ...invalid }), { status: 400 });
});

test("LocalDB checkout", { skip: !integration }, async () => {
  const { sql, initializeDatabase, getPool, closePool } =
    await import("../src/db.js");
  const { createApp } = await import("../src/app.js");
  const jwt = (await import("jsonwebtoken")).default;
  const { config } = await import("../src/config.js");

  const master = await new sql.ConnectionPool({
    connectionString: process.env.DB_CONNECTION_STRING.replace(
      dbName,
      "master",
    ),
  }).connect();
  console.log(dbName);
  await master.request().query("CREATE DATABASE " + dbName);
  let server;
  try {
    const db = await getPool();

    assert.equal(
      (await db.request().query("SELECT DB_NAME() db")).recordset[0].db,
      dbName,
    );

    await initializeDatabase();
    await initializeDatabase();
    await db.request()
      .query(`INSERT INTO Products(Name,Description,Price,CategoryId,StockQuantity)
      SELECT N'Áo thun basic',N'Test',250000,Id,20 FROM Categories WHERE Name=N'Áo Nam';
      INSERT INTO Products(Name,Description,Price,CategoryId,StockQuantity)
      SELECT N'Quần jeans slim fit',N'Test',590000,Id,20 FROM Categories WHERE Name=N'Quần Nam';
      INSERT INTO Products(Name,Description,Price,CategoryId,StockQuantity)
      SELECT N'Túi tote minimal',N'Test',320000,Id,20 FROM Categories WHERE Name=N'Phụ kiện';`);
    await db
      .request()
      .query(
        "INSERT INTO Users (Username,Email,PasswordHash,RoleId) VALUES ('tester','test@example.com','x',2),('tester2','tester2@example.com','x',2),('staff','staff@example.com','x',1)",
      );
    for(let i=1;i<=3;i++) await db.request().query(`INSERT AuthSessions(Sid,UserId,Version,RoleName,RefreshHash,CsrfHash,UntilUtc)
      VALUES('test${i}',${i},0,'${i===3?"Admin":"User"}','x','x',DATEADD(hour,1,SYSUTCDATETIME()))`);

    server = createApp().listen(0, "127.0.0.1");
    await new Promise((r) => server.once("listening", r));
    async function api(url, method = "GET", body, sub = 1, expected = 200) {
      const token = jwt.sign(
        { sid:"test"+sub,sub: String(sub), role: sub === 3 ? "Admin" : "User" },
        config.jwt.signingKey,
        { expiresIn:"15m",issuer: config.jwt.issuer, audience: config.jwt.audience },
      );
      const response = await fetch(
        "http://127.0.0.1:" + server.address().port + "/api/" + url,
        {
          method,
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + token,
          },
          body: JSON.stringify(body),
        },
      );
      const data = response.status === 204 ? null : await response.json();
      assert.equal(response.status, expected, JSON.stringify(data));
      return data;
    }
    await api("admin/security","GET",undefined,1,403);
    assert.equal((await api("products?q="+encodeURIComponent("O'Brien"))).TotalItems,0);
    for(const quantity of [-1,21]) await api("payments/cod","POST",{...order,items:[{...order.items[0],quantity}]},1,quantity<0?400:409);
    const review = { rating: 5, comment: "Áo đẹp" };
    await api("products/1/review", "PUT", review, 1, 403);
    const stock = async () => (await api("products/1")).Data.stockQuantity;
    assert.equal((await api("products?q=basic&sort=asc")).TotalItems, 1);
    await api(
      "payments/cod",
      "POST",
      { ...order, items: [order.items[0], { ...order.items[1], price: 10 }] },
      1,
      409,
    );
    assert.equal(await stock(), 20);
    const [a, b] = await Promise.all([
      api("payments/cod", "POST", order),
      api("payments/cod", "POST", order),
    ]);
    assert.equal(a.orderId, b.orderId);
    assert.equal(await stock(), 17);
    assert.equal((await api("payments/orders")).data[0].totalAmount, 750000);
    assert.equal(
      (await api("payments/orders", "GET", undefined, 2)).data.length,
      0,
    );
    const cancel = "payments/orders/" + a.orderId + "/cancel";
    await api(cancel, "PUT", {}, 2, 404);
    await api(cancel, "PUT", {});
    await api(cancel, "PUT", {}, 1, 409);
    assert.equal(await stock(), 20);
    const next = await api("payments/cod", "POST", {
      ...order,
      requestKey: randomUUID(),
    });
    for (const status of ["Confirmed", "Shipping", "Delivered"])
      await api(
        "admin/orders/" + next.orderId + "/status",
        "PUT",
        { status },
        3,
      );
    assert.equal(
      (await api("admin/dashboard", "GET", undefined, 3)).totalRevenue,
      750000,
    );
    await api("products/1/review", "PUT", review);
    await api("products/1/review", "PUT", { ...review, rating: 4 });
    const reviews = await api("products/1/reviews");
    assert.equal(reviews.average, 4);
    assert.equal(reviews.total, 1);
    const product = {
      name: "Áo khoác",
      description: "Mẫu thử",
      categoryId: 1,
      price: 300000,
      stockQuantity: 4,
    };
    const created = await api("admin/products", "POST", product, 3, 201);
    const pid = created.data.id;
    await api(
      "admin/products/" + pid,
      "PUT",
      { ...product, previousStock: 4, stockQuantity: 2 },
      3,
    );
    await api(
      "admin/products/" + pid,
      "PUT",
      { ...product, previousStock: 4 },
      3,
      409,
    );
    await api("admin/products/" + pid, "DELETE", undefined, 3);
    await api("products/" + pid, "GET", undefined, 1, 404);

    await paymentTests(api, stock);
    await testPayOS(api, stock, db);
    const staff=await checkAccount("http://127.0.0.1:"+server.address().port,db,api);
    if (process.env.SHOP_BROWSER_TEST === "1")
      await browserTest(server.address().port,staff,db);
  } catch (error) {
    console.error(error);
    throw error;
  } finally {
    server?.close();
    await (await import("../src/middleware/guard.js")).flushAudit();
    await closePool();
    try {
      await master
        .request()
        .query(
          "ALTER DATABASE " +
            dbName +
            " SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE " +
            dbName,
        );
    } finally {
      await master.close();
    }
  }
});

async function browserTest(port,staff,db) {
  const { createRequire } = await import("node:module");
  const { chromium } = createRequire(import.meta.url)("playwright-core");
  const { createServer } =
    await import("../../ChanShop/node_modules/vite/dist/node/index.js");
  const { fileURLToPath } = await import("node:url");
  const vite = await createServer({
    root: fileURLToPath(new URL("../../ChanShop/", import.meta.url)),
    define: { "import.meta.env.VITE_API_BASE_URL": JSON.stringify("/api") },
    server: {
      host: "127.0.0.1",
      port: 0,
      proxy: { "/api": "http://127.0.0.1:" + port },
    },
  });
  let browser;
  try {
    await vite.listen();
    browser = await chromium.launch({ channel: "chrome", headless: true });
    const page = await browser.newPage({
      viewport: { width: 375, height: 812 },
    });
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));
    const origin = vite.resolvedUrls.local[0];
    const {config}=await import("../src/config.js");
    config.frontendUrl=new URL(origin).origin;
    await page.route("**/*",route=>route.request().url().startsWith(origin)?route.continue():route.abort());
    const details = {
      username: "shopper",
      password: randomUUID(),
      phoneNumber: "0901234567",
      email: "shopper@example.org",
    };
    const reg = await page.request.post(origin + "api/Auth/register", {
      data: details,
    });
    assert.ok(reg.ok(), await reg.text());
    await page.goto(origin + "products?q=basic");
    await page.locator("article select").selectOption("M");
    await page.locator("article .action").click();
    await page.locator("header a[href='/cart']").click();
    await page.locator("aside .action").click();
    await page.fill("[name=username]", details.username);
    await page.fill("[name=password]", details.password);
    await page.locator("button[type=submit]").click();
    await page.fill("[name=customerName]", "Nguyễn An");
    await page.fill("[name=deliveryAddress]", "Hà Nội");
    assert.equal(await page.inputValue("[name=phone]"), details.phoneNumber);
    await page.locator("aside .action").click();
    await page.locator("details[open]").waitFor();
    assert.match(await page.locator("details[open]").innerText(), /250.000/);
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      375,
    );
    await page.goto(origin + "products?q=basic");
    await page.locator("article select").selectOption("L");
    await page.locator("article .action").click();
    await page.locator("header a[href='/cart']").click();
    await page.locator("aside .action").click();
    await page.fill("[name=customerName]", "Nguyễn An");
    await page.fill("[name=deliveryAddress]", "Hà Nội");
    assert.deepEqual(
      await page.locator('input[name="payment"]').evaluateAll(nodes => nodes.map(n => n.value)),
      ["cod", "payos", "checkout"],
    );
    assert.equal(await page.locator("aside [data-payment-logo]").count(), 3);
    for (const [selector, family] of [
      ["header.shop-header", "Roboto Variable"],
      ["main h1", "Montserrat Variable"],
      ["aside .font-mono", "Roboto Mono Variable"],
    ]) {
      const typography = await page.locator(selector).first().evaluate(async element => {
        const style = getComputedStyle(element);
        const fonts = await document.fonts.load(
          style.fontWeight + " 16px " + style.fontFamily,
          "ĐẶT HÀNG · Nguyễn Thị Hương · 250.000 ₫",
        );
        await document.fonts.ready;
        return { family: style.fontFamily, loaded: fonts.map(font => font.status) };
      });
      assert.ok(typography.family.includes(family), typography.family);
      assert.ok(typography.loaded.length >= 2 && typography.loaded.every(s => s === "loaded"), family);
    }
    await page.locator("aside [data-payment-logo] img").evaluateAll(images =>
      Promise.all(images.map(image => image.decode())),
    );
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 375);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(origin);
    await page.locator("article").first().waitFor();
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      1440,
    );
    await page.goto(origin+"account");
    await page.locator('a[href="/security"]').first().click();
    await page.locator('input[name="current"]').waitFor();
    await page.goto(origin+"admin/login");
    await db.request().query("UPDATE Users SET LastOtp=NULL WHERE Id=3");
    const {TOTP}=await import("otpauth");
    page.once("dialog",dialog=>dialog.accept(new TOTP({secret:process.env.ADMIN_TOTP_3}).generate()));
    await page.fill('form input[type=text]',staff.username);
    await page.fill('form input[type=password]',staff.password);
    await page.locator("button[type=submit]").click();
    await page.locator('a[href="/admin/security"]').click();
    await page.locator('input[name=q]').fill("products");
    await page.locator("form button").click();
    await page.getByText("POST admin/products",{exact:true}).first().waitFor();
    assert.deepEqual(errors, []);
  } finally {
    await browser?.close();
    await vite.close();
  }
}

async function paymentTests(api, stock) {
  const before = await stock();
  const newOrder = () => ({
    ...order,
    requestKey: randomUUID(),
    items: [{ ...order.items[0], quantity: 1 }],
  });
  const orders = async () => (await api("payments/orders")).data;
  assert.deepEqual(await api("payments/methods"), {
    momo: null,
    payos: false,
  });
  await api("payments/checkout", "POST", newOrder(), 1, 503);
  for (const endpoint of ["bank", "zalopay", "orders/1/zalopay", "zalopay/callback"])
    await api("payments/" + endpoint, "POST", newOrder(), 1, 404);
  await api("admin/orders/1/bank-payment", "PUT", {}, 3, 404);
  assert.equal(await stock(), before);

  Object.assign(process.env, {
    MOMO_MODE: "sandbox",
    MOMO_PARTNER_CODE: "TEST",
    MOMO_ACCESS_KEY: "access",
    MOMO_SECRET_KEY: randomUUID(),
    MOMO_IPN_URL: "https://example.org/api/payments/momo/ipn",
  });
  const originalFetch = globalThis.fetch;
  let payload;
  const sign = (raw) =>
    createHmac("sha256", process.env.MOMO_SECRET_KEY).update(raw).digest("hex");
  try {
    globalThis.fetch = (url, opts) => {
      if (url.startsWith("http://127.0.0.1:")) return originalFetch(url, opts);
      assert.equal(url, "https://test-payment.momo.vn/v2/gateway/api/create");
      payload = JSON.parse(opts.body);
      const {
        orderId,
        requestId,
        amount,
        ipnUrl,
        redirectUrl,
        orderInfo,
        partnerCode,
      } = payload;
      assert.equal(
        payload.signature,
        sign(
          `accessKey=access&amount=250000&extraData=&ipnUrl=${ipnUrl}&orderId=${orderId}&orderInfo=${orderInfo}&partnerCode=TEST&redirectUrl=${redirectUrl}&requestId=${requestId}&requestType=captureWallet`,
        ),
      );
      return Response.json({
        orderId,
        requestId,
        amount,
        partnerCode,
        resultCode: 0,
        payUrl: "https://test-payment.momo.vn/v2/gateway/pay?test",
      });
    };
    const momo = await api("payments/checkout", "POST", newOrder());
    assert.ok(momo.payUrl);
    const [pending] = await orders();
    assert.equal(pending.paidAt, null);
    await api("payments/orders/" + momo.orderId + "/momo", "POST", {}, 2, 404);
    const ref = payload.orderId;
    const notify = (amount, resultCode) => ({
      amount,
      extraData: "",
      message: "Test",
      orderId: ref,
      orderInfo: "ChanShop " + ref,
      orderType: "momo_wallet",
      partnerCode: "TEST",
      payType: "qr",
      requestId: ref,
      responseTime: 123,
      resultCode,
      transId: 456,
      signature: sign(
        `accessKey=access&amount=${amount}&extraData=&message=Test&orderId=${ref}&orderInfo=ChanShop ${ref}&orderType=momo_wallet&partnerCode=TEST&payType=qr&requestId=${ref}&responseTime=123&resultCode=${resultCode}&transId=456`,
      ),
    });
    const ipn = "payments/momo/ipn";
    const ok = notify(250000, 0);
    await api(ipn, "POST", { ...ok, signature: "0".repeat(64) }, 1, 400);
    await api(ipn, "POST", notify(1, 0), 1, 409);
    await api(ipn, "POST", notify(250000, 1006), 1, 204);
    assert.equal((await orders())[0].paidAt, null);
    await api(ipn, "POST", ok, 1, 204);
    await api(ipn, "POST", ok, 1, 204);
    assert.ok((await orders())[0].paidAt);
    assert.equal(await stock(), before - 1);
  } finally {
    globalThis.fetch = originalFetch;
    process.env.MOMO_MODE = "off";
  }
}

async function testPayOS(api, stock, db) {
  const { payosClient, reconcileDue } =
    await import("../src/services/payos.js");
  const original = globalThis.fetch;
  const keys = ["PAYOS_CLIENT_ID", "PAYOS_API_KEY", "PAYOS_CHECKSUM_KEY"];
  const saved = keys.map((k) => process.env[k]);
  for (const k of keys) process.env[k] = randomUUID();
  const client = payosClient();
  const sign = (data) =>
    client.crypto.createSignatureFromObj(data, process.env.PAYOS_CHECKSUM_KEY);
  const before = await stock();
  const checkout = () => ({
    ...order,
    requestKey: randomUUID(),
    items: [{ ...order.items[0], quantity: 1 }],
  });
  let link,
    created = 0,
    fail = false;
  const due = async () => {
    await db
      .request()
      .query("UPDATE PayOSOrders SET NextQueryAt=SYSUTCDATETIME()");
    await reconcileDue(payosClient());
  };
  try {
    globalThis.fetch = async (url, opts) => {
      url = String(url);
      if (url.startsWith("http://127.0.0.1:")) return original(url, opts);
      assert.ok(
        url.startsWith("https://api-merchant.payos.vn/v2/payment-requests"),
      );
      let data;
      if (opts.method === "POST" && !url.endsWith("/cancel")) {
        const p = JSON.parse(opts.body);
        assert.equal(p.amount, 250000);
        assert.ok(Math.abs(p.expiredAt - Date.now() / 1000 - 900) < 5);
        assert.ok(p.signature);
        created++;
        const id = randomUUID().replaceAll("-", "");
        link = {
          id,
          orderCode: p.orderCode,
          amount: p.amount,
          amountPaid: 0,
          amountRemaining: p.amount,
          status: "PENDING",
          transactions: [],
        };
        data = {
          paymentLinkId: id,
          amount: p.amount,
          orderCode: p.orderCode,
          currency: "VND",
          status: "PENDING",
          qrCode: "000201TEST",
          checkoutUrl: "https://pay.payos.vn/web/" + id,
        };
      } else {
        assert.ok(url.includes(link.id));
        if (url.endsWith("/cancel")) link.status = "CANCELLED";
        data = link;
      }
      return Response.json({
        code: "00",
        desc: "success",
        data,
        signature: fail ? "invalid" : await sign(data),
      });
    };
    assert.equal((await api("payments/methods")).payos, true);
    const body = checkout();
    fail = true;
    await api("payments/payos", "POST", body, 1, 502);
    assert.equal(await stock(), before);
    fail = false;
    const first = await api("payments/payos", "POST", body);
    assert.deepEqual(await api("payments/payos", "POST", body), first);
    assert.equal(created, 2);
    const read = async () => (await api("payments/orders")).data[0];
    assert.equal((await read()).payosQr, "000201TEST");
    const hook = "payments/payos/webhook";
    const data = {
      amount: 250000,
      orderCode: link.orderCode,
      paymentLinkId: link.id,
      code: "00",
      currency: "VND",
      reference: "test",
      transactionDateTime: "2026-01-01",
      description: "CS",
      accountNumber: "0000",
      desc: "success",
    };
    const notify = async (payload, expected = 200) =>
      api(
        hook,
        "POST",
        {
          code: "00",
          success: true,
          data: payload,
          signature: await sign(payload),
        },
        1,
        expected,
      );
    await api(
      hook,
      "POST",
      { success: true, data, signature: "invalid" },
      1,
      400,
    );
    await notify({ ...data, amount: 5 }, 409);
    await notify({ ...data, paymentLinkId: "other" }, 409);
    await notify(data, 503);
    assert.equal((await read()).paidAt, null);
    const paid = () =>
      Object.assign(link, {
        status: "PAID",
        amountPaid: 250000,
        amountRemaining: 0,
      });
    paid();
    await notify(data);
    await notify(data);
    assert.ok((await read()).paidAt);
    assert.equal((await read()).payosQr, null);
    await api(
      "payments/orders/" + first.orderId + "/cancel",
      "PUT",
      {},
      1,
      409,
    );
    const second = await api("payments/payos", "POST", checkout());
    await api(
      "payments/orders/" + second.orderId + "/cancel",
      "PUT",
      {},
      2,
      404,
    );
    assert.equal(link.status, "PENDING");
    await api("payments/orders/" + second.orderId + "/cancel", "PUT", {});
    assert.equal(link.status, "CANCELLED");
    await api("payments/payos", "POST", checkout());
    link.status = "EXPIRED";
    await due();
    assert.equal((await read()).status, "Cancelled");
    assert.equal(await stock(), before - 1);
    await api("payments/payos", "POST", checkout());
    paid();
    await due();
    assert.ok((await read()).paidAt);
  } finally {
    globalThis.fetch = original;
    keys.forEach((k, i) => {
      if (saved[i] === undefined) delete process.env[k];
      else process.env[k] = saved[i];
    });
  }
}
