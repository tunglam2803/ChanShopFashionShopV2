import { randomInt } from "node:crypto";
import { PayOS } from "@payos/node";
import { config } from "../config.js";
import { getPool, sql } from "../db.js";
import { HttpError } from "../middleware/errors.js";
import { recordPayment } from "./paymentMethods.js";
import { changeStatus } from "./orders.js";

export function payosClient(env = process.env) {
  const clientId = env.PAYOS_CLIENT_ID?.trim();
  const apiKey = env.PAYOS_API_KEY?.trim();
  const checksumKey = env.PAYOS_CHECKSUM_KEY?.trim();
  if (!clientId || !apiKey || !checksumKey) return null;
  return new PayOS({
    clientId,
    apiKey,
    checksumKey,
    baseURL: "https://api-merchant.payos.vn",
    timeout: 8000,
    maxRetries: 0,
  });
}

export async function createLink(client, id, amount) {
  const orderCode = randomInt(100000000000, 1000000000000);
  const expiredAt = Math.floor(Date.now() / 1000) + 900;
  const url = new URL("/orders/" + id, config.frontendUrl).href;
  try {
    const link = await client.paymentRequests.create({
      orderCode,
      amount,
      description: "CS" + id.toString(36).toUpperCase(),
      expiredAt,
      returnUrl: url,
      cancelUrl: url,
    });
    if (
      link.orderCode !== orderCode ||
      link.amount !== amount ||
      link.currency !== "VND" ||
      link.status !== "PENDING" ||
      !/^[a-zA-Z0-9_-]{1,60}$/.test(link.paymentLinkId || "") ||
      !link.qrCode ||
      !/^https:\/\/pay\.payos\.vn\//.test(link.checkoutUrl)
    ) {
      throw new Error("Invalid payment link");
    }
    return { ...link, expiresAt: new Date(expiredAt * 1000) };
  } catch {
    throw new HttpError(
      502,
      "Chưa tạo được mã payOS. Vui lòng thử lại hoặc chọn phương thức khác.",
    );
  }
}

const selectLink = `SELECT po.OrderId,po.OrderCode,po.LinkId,p.Reference,p.PaidAt,o.TotalAmount,o.Status
  FROM PayOSOrders po JOIN OrderPayments p ON p.OrderId=po.OrderId
  JOIN Orders o ON o.Id=po.OrderId`;

export async function reconcileLink(client, row, cancel = false) {
  const code = Number(row.OrderCode);
  const amount = Number(row.TotalAmount);
  let link = await client.paymentRequests.get(row.LinkId);
  const matches = () =>
    link.id === row.LinkId && link.orderCode === code && link.amount === amount;
  if (!matches()) throw new HttpError(409, "Giao dịch payOS không khớp đơn.");
  if (cancel && link.status === "PENDING" && link.amountPaid === 0) {
    link = await client.paymentRequests.cancel(row.LinkId, "Huy don ChanShop");
    if (!matches()) throw new HttpError(409, "Sai liên kết payOS.");
  }
  if (
    link.status === "PAID" &&
    link.amountPaid === amount &&
    link.amountRemaining === 0
  ) {
    await recordPayment({
      method: "payOS",
      reference: row.Reference,
      amount,
      orderId: row.OrderId,
      transaction: row.LinkId,
      gatewayMode: "production",
    });
    return "paid";
  }
  if (["EXPIRED", "CANCELLED"].includes(link.status) && link.amountPaid === 0) {
    if (!cancel && row.Status === "Pending")
      await changeStatus(row.OrderId, "Cancelled");
    return "closed";
  }
  return "pending";
}

export async function receiveWebhook(body, client) {
  if (!client) throw new HttpError(503, "payOS chưa được cấu hình.");
  let data;
  try {
    data = await client.webhooks.verify(body);
  } catch {
    throw new HttpError(400, "Chữ ký payOS không hợp lệ.");
  }
  if (!body.success || body.code !== "00" || data.code !== "00") return;
  const row = (
    await (
      await getPool()
    )
      .request()
      .input("code", sql.BigInt, data.orderCode)
      .query(selectLink + " WHERE po.OrderCode=@code")
  ).recordset[0];
  // payOS also posts a signed sample when registering the webhook.
  if (!row) return;
  if (
    data.paymentLinkId !== row.LinkId ||
    data.currency !== "VND" ||
    data.amount !== Number(row.TotalAmount)
  )
    throw new HttpError(409, "Dữ liệu payOS không khớp.");
  if (row.PaidAt) return;
  try {
    if ((await reconcileLink(client, row)) === "paid") return;
  } catch {
    // Ask for redelivery without leaking SDK configuration or banking details.
  }
  throw new HttpError(503, "Chưa xác minh được giao dịch payOS.");
}

export async function cancelOrder(id, userId = null) {
  if (!Number.isInteger(id) || id < 1 || id > 2147483647)
    throw new HttpError(400, "Mã đơn không hợp lệ.");
  const row = (
    await (
      await getPool()
    )
      .request()
      .input("id", sql.Int, id)
      .input("uid", sql.Int, userId)
      .query(
        selectLink +
          " WHERE po.OrderId=@id AND (@uid IS NULL OR o.UserId=@uid)",
      )
  ).recordset[0];
  if (row && !row.PaidAt && row.Status === "Pending") {
    let state;
    try {
      state = await reconcileLink(payosClient(), row, true);
    } catch {
      throw new HttpError(502, "Không thể kiểm tra payOS. Đơn chưa bị hủy.");
    }
    if (state !== "closed")
      throw new HttpError(
        409,
        "Giao dịch đã thanh toán hoặc đang chờ đối soát.",
      );
  }
  return changeStatus(id, "Cancelled", userId);
}

export async function reconcileDue(client) {
  const rows = (
    await (await getPool()).request().query(`
    DECLARE @due TABLE (Id INT);
    UPDATE TOP (15) po SET NextQueryAt=DATEADD(second,CASE WHEN po.ExpiresAt>SYSUTCDATETIME() THEN 15 ELSE 120 END,SYSUTCDATETIME())
      OUTPUT inserted.OrderId INTO @due
      FROM PayOSOrders po JOIN OrderPayments p ON p.OrderId=po.OrderId
      JOIN Orders o ON o.Id=po.OrderId
      WHERE p.PaidAt IS NULL AND o.Status='Pending' AND po.NextQueryAt<=SYSUTCDATETIME()
      AND DATEADD(day,1,po.ExpiresAt)>SYSUTCDATETIME();
    ${selectLink} JOIN @due d ON d.Id=po.OrderId;`)
  ).recordset;
  for (const row of rows) {
    try {
      await reconcileLink(client, row);
    } catch {
      console.warn("Chưa đối soát được payOS cho đơn", row.OrderId);
    }
  }
}

export function startPayOS() {
  const client = payosClient();
  if (!client) return;
  let running = false;
  const timer = setInterval(async () => {
    if (running) return;
    running = true;
    try {
      await reconcileDue(client);
    } catch {
      console.warn("Không tải được đơn chờ payOS.");
    } finally {
      running = false;
    }
  }, 5000);
  return timer;
}
