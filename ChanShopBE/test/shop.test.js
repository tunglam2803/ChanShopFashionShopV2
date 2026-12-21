import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID, createHmac } from "node:crypto";
process.env.JWT_SIGNING_KEY = randomUUID() + randomUUID();
Object.assign(process.env, {
  PAYOS_CLIENT_ID: "",
  BANK_NAME: "Test",
  BANK_BIN: "970407",
  BANK_ACCOUNT: "00000000000000",
  BANK_HOLDER: "TEST",
  MOMO_MODE: "off",
  ZALOPAY_MODE: "off",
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
        "INSERT INTO Users (Username,Email,PasswordHash,RoleId) VALUES ('tester','test@example.com','x',2)",
      );
    server = createApp().listen(0, "127.0.0.1");
    await new Promise((r) => server.once("listening", r));
    async function api(url, method = "GET", body, sub = 1, expected = 200) {
      const token = jwt.sign(
        { sub: String(sub), role: sub === 3 ? "Admin" : "User" },
        config.jwt.signingKey,
        { issuer: config.jwt.issuer, audience: config.jwt.audience },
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
    await db
      .request()
      .query(
        "INSERT INTO Users (Username,Email,PasswordHash,RoleId) VALUES ('tester2','tester2@example.com','x',2),('staff','staff@example.com','x',1)",
      );
    await paymentTests(api, stock);
    await testZaloPay(api, stock, db);
    await testPayOS(api, stock, db);
    if (process.env.SHOP_BROWSER_TEST === "1")
      await browserTest(server.address().port);
  } catch (error) {
    console.error(error);
    throw error;
  } finally {
    server?.close();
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

async function browserTest(port) {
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
    const details = {
      username: "shopper",
      password: "MyTest!Pass123",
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
    assert.ok(await page.locator("[value=zalopay]").isDisabled());
    await page.locator("[value=bank]").check();
    await page.locator("aside .action").click();
    const qr = page.locator("details[open] canvas").first();
    await qr.waitFor();
    const download = page.waitForEvent("download");
    await page.getByText("Tải mã QR", { exact: true }).click();
    assert.ok((await download).suggestedFilename().endsWith(".png"));
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      375,
    );
    if (process.env.SHOP_QR_TEST === "1") {
      const require = createRequire(import.meta.url);
      const { data, width, height } = require("pngjs").PNG.sync.read(
        await qr.screenshot(),
      );
      const decoded = require("jsqr")(data, width, height);
      const reference = await page
        .locator("details[open] dd")
        .last()
        .innerText();
      assert.ok(
        decoded.data.includes(
          "9704070114000000000000000208QRIBFTTA530370454062500005802VN62220818" +
            reference +
            "6304",
        ),
      );
    }
    await browserWalletTest(page, origin);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(origin);
    await page.locator("article").first().waitFor();
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      1440,
    );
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
    bank: true,
    momo: null,
    zalopay: null,
    payos: false,
  });
  await api("payments/checkout", "POST", newOrder(), 1, 503);
  const bank = newOrder();
  const { orderId: id } = await api("payments/bank", "POST", bank);
  await api("payments/cod", "POST", bank, 1, 409);
  const [created] = await orders();
  assert.equal(created.receiver.account, "00000000000000");
  assert.equal(created.paidAt, null);
  const pay = "admin/orders/" + id + "/bank-payment";
  const path = "admin/orders/" + id + "/status";
  const details = {
    transaction: "FT1234",
    reference: created.paymentReference,
    amount: 250000,
  };
  await api(path, "PUT", { status: "Confirmed" }, 3, 409);
  await api(pay, "PUT", details, 1, 403);
  await api(pay, "PUT", { ...details, amount: 1 }, 3, 409);
  await api(pay, "PUT", details, 3);
  await api(pay, "PUT", details, 3);
  assert.ok((await orders())[0].paidAt);
  assert.ok((await api("payments/orders/" + id + "/status")).paidAt);
  await api("payments/orders/" + id + "/status", "GET", undefined, 2, 404);
  await api("payments/orders/" + id + "/cancel", "PUT", {}, 1, 409);
  await api(path, "PUT", { status: "Confirmed" }, 3);
  const second = await api("payments/bank", "POST", newOrder());
  const [unpaid] = await orders();
  await api(
    "admin/orders/" + second.orderId + "/bank-payment",
    "PUT",
    { ...details, reference: unpaid.paymentReference },
    3,
    409,
  );
  await api("payments/orders/" + second.orderId + "/cancel", "PUT", {});
  assert.equal(await stock(), before - 1);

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
    assert.equal(await stock(), before - 2);
  } finally {
    globalThis.fetch = originalFetch;
    process.env.MOMO_MODE = "off";
  }
}

async function testZaloPay(api, stock, db) {
  const { zaloConfig, reconcileZalo } =
    await import("../src/services/zalopay.js");
  const before = await stock();
  const newOrder = () => ({
    ...order,
    requestKey: randomUUID(),
    items: [{ ...order.items[0], quantity: 1 }],
  });
  const endpoint = "payments/zalopay";
  await api(endpoint, "POST", newOrder(), 1, 503);
  assert.equal(await stock(), before);
  const originalFetch = globalThis.fetch;
  const key1 = randomUUID(),
    key2 = randomUUID();
  Object.assign(process.env, {
    ZALOPAY_MODE: "sandbox",
    ZALOPAY_APP_ID: "1234",
    ZALOPAY_KEY1: key1,
    ZALOPAY_KEY2: key2,
    ZALOPAY_CALLBACK_URL: "https://example.org/api/payments/zalopay/callback",
  });
  const sign = (key, raw) =>
    createHmac("sha256", key).update(raw).digest("hex");
  const gateway = "https://qcgateway.zalopay.vn/openinapp?order=test";
  const calls = [];
  const getOrders = async () => (await api("payments/orders")).data;
  const notify = async (data, mac = sign(key2, data)) =>
    (await api(endpoint + "/callback", "POST", { type: 1, data, mac }))
      .return_code;
  try {
    globalThis.fetch = async (url, opts) => {
      if (url.startsWith("http://127.0.0.1:")) return originalFetch(url, opts);
      const body = JSON.parse(opts.body);
      calls.push({ url, body });
      if (url.endsWith("/query"))
        return Response.json({
          return_code: 1,
          is_processing: false,
          zp_trans_id: 567890,
          amount: 250000,
        });
      return Response.json({ return_code: 1, order_url: gateway });
    };
    assert.deepEqual(await api("payments/methods"), {
      bank: true,
      momo: null,
      zalopay: "sandbox",
      payos: false,
    });
    const cart = newOrder();
    const first = await api(endpoint, "POST", cart);
    assert.equal(first.payUrl, gateway);
    const { url, body } = calls[0];
    assert.equal(url, "https://sb-openapi.zalopay.vn/v2/create");
    assert.equal(body.callback_url, process.env.ZALOPAY_CALLBACK_URL);
    assert.match(body.app_trans_id, /^\d{6}_CS[A-F0-9]{16}$/);
    assert.equal(
      body.mac,
      sign(
        key1,
        `1234|${body.app_trans_id}|ChanShop|250000|${body.app_time}|${body.embed_data}|[]`,
      ),
    );
    assert.deepEqual(JSON.parse(body.embed_data).preferred_payment_method, [
      "zalopay_wallet",
    ]);
    assert.deepEqual(await api(endpoint, "POST", cart), first);
    const retry = "payments/orders/" + first.orderId + "/zalopay";
    await api(retry, "POST", {}, 2, 404);
    assert.equal((await api(retry, "POST", {})).payUrl, gateway);
    assert.equal(calls.length, 1);
    assert.equal(await stock(), before - 1);
    const details = {
      app_id: 1234,
      app_trans_id: body.app_trans_id,
      zp_trans_id: 123456,
      amount: 250000,
    };
    const raw = JSON.stringify(details);
    assert.equal(await notify(raw, "0".repeat(64)), -1);
    for (const fields of [
      { amount: 1 },
      { app_id: 2 },
      { status: 2 },
      { app_trans_id: "bad" },
    ])
      assert.equal(await notify(JSON.stringify({ ...details, ...fields })), 2);
    assert.equal((await getOrders())[0].paidAt, null);
    assert.equal(await notify(raw), 1);
    assert.equal(await notify(raw), 1);
    assert.ok((await getOrders())[0].paidAt);
    await api(retry, "POST", {}, 1, 409);

    const second = await api(endpoint, "POST", newOrder());
    const secondRef = calls.at(-1).body.app_trans_id;
    assert.equal(
      await notify(JSON.stringify({ ...details, app_trans_id: secondRef })),
      2,
    );
    await db
      .request()
      .query("UPDATE ZaloPayOrders SET NextQueryAt=SYSUTCDATETIME()");
    await reconcileZalo(zaloConfig());
    const query = calls.at(-1);
    assert.equal(query.url, "https://sb-openapi.zalopay.vn/v2/query");
    assert.equal(query.body.mac, sign(key1, "1234|" + secondRef + "|" + key1));
    assert.ok(
      (await api("payments/orders/" + second.orderId + "/status")).paidAt,
    );
    const third = await api(endpoint, "POST", newOrder());
    const thirdRef = calls.at(-1).body.app_trans_id;
    await api("payments/orders/" + third.orderId + "/cancel", "PUT", {});
    assert.equal(
      await notify(
        JSON.stringify({
          ...details,
          app_trans_id: thirdRef,
          zp_trans_id: 987654,
        }),
      ),
      1,
    );
    const [late] = await getOrders();
    assert.equal(late.status, "Cancelled");
    assert.ok(late.paidAt);
    assert.equal(await stock(), before - 2);
  } finally {
    globalThis.fetch = originalFetch;
    process.env.ZALOPAY_MODE = "off";
  }
}

async function browserWalletTest(page, origin) {
  const saved = globalThis.fetch;
  const gateway = "https://qcgateway.zalopay.vn/openinapp?order=browser-test";
  let sent;
  process.env.ZALOPAY_MODE = "sandbox";
  try {
    await page.route("https://qcgateway.zalopay.vn/**", (route) =>
      route.fulfill({ status: 200, body: "Test gateway" }),
    );
    globalThis.fetch = async (url, opts) => {
      if (url !== "https://sb-openapi.zalopay.vn/v2/create")
        return saved(url, opts);
      sent = JSON.parse(opts.body);
      return Response.json({ return_code: 1, order_url: gateway });
    };
    await page.goto(origin + "products?q=basic");
    await page.locator("article select").selectOption("S");
    await page.locator("article .action").click();
    await page.locator("header a[href='/cart']").click();
    await page.locator("aside .action").click();
    await page.fill("[name=customerName]", "Nguyễn An");
    await page.fill("[name=deliveryAddress]", "Hà Nội");
    await page.locator("[value=zalopay]").check();
    await page.locator("aside .action").click();
    await page.waitForURL(gateway);
    const returnPath = new URL(JSON.parse(sent.embed_data).redirecturl)
      .pathname;
    await page.goto(new URL(returnPath + "?status=1", origin).href);
    const panel = page.locator("details[open]");
    await panel.getByText(/Chờ ZaloPay xác nhận/).waitFor();
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      375,
    );
    const data = JSON.stringify({
      app_id: 1234,
      app_trans_id: sent.app_trans_id,
      zp_trans_id: 567891,
      amount: sent.amount,
    });
    const mac = createHmac("sha256", process.env.ZALOPAY_KEY2)
      .update(data)
      .digest("hex");
    const res = await page.request.post(
      origin + "api/payments/zalopay/callback",
      { data: { data, mac, type: 1 } },
    );
    assert.equal((await res.json()).return_code, 1);
    await panel.getByRole("button", { name: "Kiểm tra trạng thái" }).click();
    await panel.getByText(/Đã thanh toán ·/).waitFor();
  } finally {
    process.env.ZALOPAY_MODE = "off";
    globalThis.fetch = saved;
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
