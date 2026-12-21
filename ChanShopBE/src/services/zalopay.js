import { createHmac, timingSafeEqual } from "node:crypto";
import { config } from "../config.js";
import { getPool, sql } from "../db.js";
import { HttpError } from "../middleware/errors.js";
import { recordPayment } from "./paymentMethods.js";

export function zaloConfig(env = process.env) {
  const mode = env.ZALOPAY_MODE;
  const appId = Number(env.ZALOPAY_APP_ID);
  const key1 = env.ZALOPAY_KEY1?.trim();
  const key2 = env.ZALOPAY_KEY2?.trim();
  const callback = env.ZALOPAY_CALLBACK_URL?.trim();
  if (
    !["sandbox", "production"].includes(mode) ||
    !Number.isInteger(appId) ||
    appId < 1 ||
    appId > 2147483647 ||
    !key1 ||
    !key2 ||
    !URL.canParse(callback) ||
    new URL(callback).protocol !== "https:" ||
    !URL.canParse(config.frontendUrl) ||
    (mode === "production" && !config.frontendUrl.startsWith("https://")) ||
    (mode === "sandbox" && config.nodeEnv === "production")
  )
    return null;
  return {
    mode,
    appId,
    key1,
    key2,
    callback,
    origin:
      mode === "sandbox"
        ? "https://sb-openapi.zalopay.vn"
        : "https://openapi.zalopay.vn",
  };
}

const mac = (key, raw) => createHmac("sha256", key).update(raw).digest("hex");

function parseResponse(raw) {
  // Preserve a 64-bit provider transaction number without rounding it.
  return JSON.parse(raw, (key, value, context) =>
    key === "zp_trans_id" && typeof value === "number"
      ? (context?.source ??
        (Number.isSafeInteger(value) ? String(value) : null))
      : value,
  );
}

async function post(settings, endpoint, body) {
  try {
    const response = await fetch(settings.origin + "/v2/" + endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(15000),
      body: JSON.stringify(body),
    });
    if (response.ok) return parseResponse(await response.text());
  } catch {
    // Only a callback or a successful status query can confirm this order.
  }
  throw new HttpError(
    502,
    "Chưa kết nối được ZaloPay. Hãy kiểm tra lại trong Đơn hàng.",
  );
}

function validUrl(url) {
  if (!URL.canParse(url)) return false;
  const parsed = new URL(url);
  return (
    parsed.protocol === "https:" &&
    !parsed.username &&
    !parsed.password &&
    !parsed.port &&
    (parsed.hostname === "zalopay.vn" ||
      parsed.hostname.endsWith(".zalopay.vn"))
  );
}

export async function zaloLink(payment, settings) {
  if (
    !settings ||
    payment.method !== "ZaloPay" ||
    payment.appId !== settings.appId ||
    payment.gatewayMode !== settings.mode ||
    payment.status !== "Pending" ||
    payment.paidAt
  )
    throw new HttpError(409, "Không thể mở ZaloPay cho đơn này.");
  const now = Date.now();
  const remaining = Math.floor(
    (new Date(payment.expiresAt).getTime() - now) / 1000,
  );
  if (remaining <= 0)
    throw new HttpError(
      409,
      "Liên kết đã hết hạn. Kiểm tra giao dịch trước khi đặt lại.",
    );
  if (validUrl(payment.paymentUrl)) return payment.paymentUrl;

  const date = new Date(now + 7 * 3600000)
    .toISOString()
    .slice(2, 10)
    .replaceAll("-", "");
  if (remaining < 300 || !payment.reference.startsWith(date + "_"))
    throw new HttpError(
      409,
      "Không thể tạo lại liên kết. Vui lòng kiểm tra trạng thái đơn.",
    );
  const payload = {
    app_id: settings.appId,
    app_user: "ChanShop",
    app_trans_id: payment.reference,
    app_time: now,
    amount: Number(payment.amount),
    description: "ChanShop " + payment.reference,
    bank_code: "",
    item: "[]",
    callback_url: settings.callback,
    expire_duration_seconds: remaining,
    embed_data: JSON.stringify({
      preferred_payment_method: ["zalopay_wallet"],
      redirecturl: new URL("/orders/" + payment.id, config.frontendUrl).href,
    }),
  };
  payload.mac = mac(
    settings.key1,
    [
      payload.app_id,
      payload.app_trans_id,
      payload.app_user,
      payload.amount,
      payload.app_time,
      payload.embed_data,
      payload.item,
    ].join("|"),
  );
  const result = await post(settings, "create", payload);
  if (result?.return_code !== 1 || !validUrl(result.order_url))
    throw new HttpError(
      502,
      "Đơn đã được lưu nhưng chưa mở được ZaloPay. Kiểm tra Đơn hàng trước khi thử lại.",
    );
  const saved = await (
    await getPool()
  )
    .request()
    .input("id", sql.Int, payment.id)
    .input("url", sql.NVarChar(sql.MAX), result.order_url)
    .query(`UPDATE z SET PaymentUrl=COALESCE(z.PaymentUrl,@url) OUTPUT INSERTED.PaymentUrl
            FROM ZaloPayOrders z JOIN Orders o ON o.Id=z.OrderId JOIN OrderPayments p ON p.OrderId=z.OrderId
            WHERE z.OrderId=@id AND o.Status='Pending' AND p.PaidAt IS NULL`);
  if (!saved.recordset.length)
    throw new HttpError(409, "Trạng thái đơn đã thay đổi.");
  return saved.recordset[0].PaymentUrl;
}

async function settle(settings, reference, details) {
  const transaction = String(details.zp_trans_id);
  if (
    !/^[1-9]\d{0,19}$/.test(transaction) ||
    !Number.isSafeInteger(details.amount) ||
    (details.app_trans_id !== undefined &&
      details.app_trans_id !== reference) ||
    (details.app_id !== undefined && details.app_id !== settings.appId)
  )
    throw new HttpError(400, "Giao dịch ZaloPay không hợp lệ.");
  await recordPayment({
    method: "ZaloPay",
    reference,
    amount: details.amount,
    transaction,
    gatewayMode: settings.mode,
    appId: settings.appId,
  });
}

export async function zaloCallback(body, settings) {
  if (
    !settings ||
    body?.type !== 1 ||
    typeof body.data !== "string" ||
    typeof body.mac !== "string" ||
    !/^[a-f0-9]{64}$/i.test(body.mac) ||
    !timingSafeEqual(
      Buffer.from(body.mac, "hex"),
      Buffer.from(mac(settings.key2, body.data), "hex"),
    )
  )
    return { return_code: -1, return_message: "invalid callback" };
  try {
    const data = parseResponse(body.data);
    if (
      data?.app_id !== settings.appId ||
      typeof data.app_trans_id !== "string" ||
      (data.status !== undefined && data.status !== 1)
    )
      return { return_code: 2, return_message: "invalid order" };
    await settle(settings, data.app_trans_id, data);
    return { return_code: 1, return_message: "success" };
  } catch (error) {
    if (error instanceof HttpError || error instanceof SyntaxError)
      return { return_code: 2, return_message: "order mismatch" };
    return { return_code: 0, return_message: "retry" };
  }
}

// Claim pending orders once per minute across processes, including one check after expiry.
export async function reconcileZalo(settings) {
  if (!settings) return;
  const db = await getPool();
  const due = await db
    .request()
    .input("app", sql.Int, settings.appId)
    .input("mode", sql.VarChar, settings.mode)
    .query(`UPDATE TOP (30) z SET NextQueryAt=DATEADD(minute,1,SYSUTCDATETIME())
       OUTPUT p.Reference AS reference
       FROM ZaloPayOrders z JOIN OrderPayments p ON p.OrderId=z.OrderId
       WHERE p.PaidAt IS NULL AND p.GatewayMode=@mode AND z.AppId=@app
       AND z.NextQueryAt<=SYSUTCDATETIME() AND z.NextQueryAt<=DATEADD(minute,2,z.ExpiresAt)`);
  await Promise.all(
    due.recordset.map(async ({ reference }) => {
      try {
        const result = await post(settings, "query", {
          app_id: settings.appId,
          app_trans_id: reference,
          mac: mac(
            settings.key1,
            [settings.appId, reference, settings.key1].join("|"),
          ),
        });
        if (result?.return_code === 1 && !result.is_processing)
          await settle(settings, reference, result);
      } catch {
        console.warn("Chưa đối soát được ZaloPay", reference);
      }
    }),
  );
}

export function startZaloReconciliation() {
  const settings = zaloConfig();
  if (!settings) return;
  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    try {
      await reconcileZalo(settings);
    } catch {
      console.warn("Không tải được các đơn chờ đối soát ZaloPay.");
    } finally {
      running = false;
    }
  };
  void run();
  return setInterval(run, 60000);
}
