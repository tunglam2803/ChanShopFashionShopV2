import { createHmac, timingSafeEqual } from "node:crypto";
import { HttpError } from "../middleware/errors.js";
import { config } from "../config.js";
import { recordPayment } from "./paymentMethods.js";

const createFields = [
  "amount",
  "extraData",
  "ipnUrl",
  "orderId",
  "orderInfo",
  "partnerCode",
  "redirectUrl",
  "requestId",
  "requestType",
];
const notificationFields = [
  "amount",
  "extraData",
  "message",
  "orderId",
  "orderInfo",
  "orderType",
  "partnerCode",
  "payType",
  "requestId",
  "responseTime",
  "resultCode",
  "transId",
];

export function momoConfig(env = process.env) {
  const mode = env.MOMO_MODE;
  const partnerCode = env.MOMO_PARTNER_CODE?.trim();
  const accessKey = env.MOMO_ACCESS_KEY?.trim();
  const secret = env.MOMO_SECRET_KEY?.trim();
  const ipnUrl = env.MOMO_IPN_URL?.trim();
  if (
    !["sandbox", "production"].includes(mode) ||
    !partnerCode ||
    !accessKey ||
    !secret ||
    !URL.canParse(ipnUrl) ||
    new URL(ipnUrl).protocol !== "https:" ||
    !URL.canParse(config.frontendUrl) ||
    (mode === "production" && !config.frontendUrl.startsWith("https://")) ||
    (mode === "sandbox" && config.nodeEnv === "production")
  )
    return null;
  return {
    mode,
    partnerCode,
    accessKey,
    secret,
    ipnUrl,
    origin:
      mode === "production"
        ? "https://payment.momo.vn"
        : "https://test-payment.momo.vn",
  };
}

function sign(settings, data, fields) {
  const raw = [
    "accessKey=" + settings.accessKey,
    ...fields.map((key) => key + "=" + data[key]),
  ].join("&");
  return createHmac("sha256", settings.secret).update(raw).digest("hex");
}

export async function paymentLink(payment, settings, send = fetch) {
  if (
    !settings ||
    payment.gatewayMode !== settings.mode ||
    payment.method !== "MoMo" ||
    payment.status !== "Pending" ||
    payment.paidAt
  )
    throw new HttpError(409, "Không thể mở thanh toán MoMo cho đơn này.");
  const payload = {
    partnerCode: settings.partnerCode,
    requestId: payment.reference,
    orderId: payment.reference,
    amount: Number(payment.amount),
    orderInfo: "ChanShop " + payment.reference,
    redirectUrl: new URL("/orders?order=" + payment.id, config.frontendUrl)
      .href,
    ipnUrl: settings.ipnUrl,
    extraData: "",
    requestType: "captureWallet",
    lang: "vi",
    autoCapture: true,
  };
  payload.signature = sign(settings, payload, createFields);
  try {
    const res = await send(settings.origin + "/v2/gateway/api/create", {
      method: "POST",
      redirect: "error",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(35000),
    });
    if (res.ok) {
      const result = await res.json();
      if (
        result.resultCode === 0 &&
        result.partnerCode === payload.partnerCode &&
        result.orderId === payload.orderId &&
        result.requestId === payload.requestId &&
        Number(result.amount) === payload.amount &&
        new URL(result.payUrl).origin === settings.origin
      )
        return result.payUrl;
    }
  } catch {
    // Network timeouts are ambiguous. A retry uses the same MoMo requestId.
  }
  throw new HttpError(
    502,
    "Chưa mở được MoMo. Kiểm tra trạng thái đơn trước khi thử lại.",
  );
}

export async function processNotification(data, settings) {
  if (!settings) throw new HttpError(503, "MoMo chưa được cấu hình.");
  if (
    !data ||
    typeof data.signature !== "string" ||
    !/^[0-9a-f]{64}$/i.test(data.signature) ||
    data.partnerCode !== settings.partnerCode ||
    data.orderId !== data.requestId ||
    typeof data.orderId !== "string" ||
    !/^CS[0-9A-F]{16}$/.test(data.orderId) ||
    !notificationFields.every((k) =>
      ["string", "number"].includes(typeof data[k]),
    ) ||
    !timingSafeEqual(
      Buffer.from(data.signature, "hex"),
      Buffer.from(sign(settings, data, notificationFields), "hex"),
    )
  )
    throw new HttpError(400, "Thông báo MoMo không hợp lệ.");
  if (String(data.resultCode) !== "0") return;
  if (
    !/^[1-9]\d{0,19}$/.test(String(data.transId)) ||
    (typeof data.transId === "number" && !Number.isSafeInteger(data.transId)) ||
    !/^[1-9]\d*$/.test(String(data.amount))
  )
    throw new HttpError(400, "Dữ liệu giao dịch không hợp lệ.");
  await recordPayment({
    method: "MoMo",
    reference: data.orderId,
    amount: Number(data.amount),
    transaction: String(data.transId),
    gatewayMode: settings.mode,
  });
}
