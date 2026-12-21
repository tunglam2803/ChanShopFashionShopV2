import { Router } from "express";
import { authenticate, getUserId } from "../middleware/auth.js";
import { checkout, listOrders } from "../services/orders.js";

import { bankReceiver, paymentFor } from "../services/paymentMethods.js";
import {
  momoConfig,
  paymentLink,
  processNotification,
} from "../services/momo.js";

import { zaloConfig, zaloLink, zaloCallback } from "../services/zalopay.js";

import {
  payosClient,
  createLink,
  receiveWebhook,
  cancelOrder,
} from "../services/payos.js";

const router = Router();
router.post("/payos/webhook", async (req, res) => {
  await receiveWebhook(req.body, payosClient());
  res.json({ success: true });
});
router.post("/zalopay/callback", async (req, res) => {
  res.json(await zaloCallback(req.body, zaloConfig()));
});
router.post("/momo/ipn", async (req, res) => {
  await processNotification(req.body, momoConfig());
  res.status(204).end();
});
router.use(authenticate);
router.get("/methods", (req, res) => {
  res.json({
    bank: Boolean(bankReceiver()),
    payos: Boolean(payosClient()),
    momo: momoConfig()?.mode ?? null,
    zalopay: zaloConfig()?.mode ?? null,
  });
});

router.post("/payos", async (req, res) => {
  const client = payosClient();
  if (!client)
    return res.status(503).json({ message: "payOS chưa được cấu hình." });
  const orderId = await checkout(
    getUserId(req),
    req.body ?? {},
    "payOS",
    null,
    "production",
    null,
    (id, amount) => createLink(client, id, amount),
  );
  res.json({ orderId });
});

router.post("/bank", async (req, res) => {
  const bank = bankReceiver();
  if (!bank)
    return res
      .status(503)
      .json({ message: "Chuyển khoản chưa được cấu hình." });
  const orderId = await checkout(getUserId(req), req.body ?? {}, "Bank", bank);
  res.json({ orderId });
});

router.post("/zalopay", async (req, res) => {
  const settings = zaloConfig();
  if (!settings)
    return res.status(503).json({ message: "ZaloPay chưa được cấu hình." });
  const userId = getUserId(req);
  const orderId = await checkout(
    userId,
    req.body ?? {},
    "ZaloPay",
    null,
    settings.mode,
    settings.appId,
  );
  const payment = await paymentFor(orderId, userId);
  if (payment.paidAt || payment.status !== "Pending")
    return res.json({ orderId });
  try {
    res.json({ orderId, payUrl: await zaloLink(payment, settings) });
  } catch (error) {
    if (![409, 502].includes(error.status)) throw error;
    res.json({ orderId, message: error.message });
  }
});

router.post("/orders/:id/zalopay", async (req, res) => {
  const payment = await paymentFor(Number(req.params.id), getUserId(req));
  res.json({ payUrl: await zaloLink(payment, zaloConfig()) });
});

router.post("/checkout", async (req, res) => {
  const settings = momoConfig();
  if (!settings)
    return res.status(503).json({ message: "MoMo chưa được cấu hình." });
  const userId = getUserId(req);
  const orderId = await checkout(
    userId,
    req.body ?? {},
    "MoMo",
    null,
    settings.mode,
  );
  const payment = await paymentFor(orderId, userId);
  if (payment.paidAt || payment.status !== "Pending")
    return res.json({ orderId });
  try {
    res.json({ orderId, payUrl: await paymentLink(payment, settings) });
  } catch (error) {
    if (error.status !== 502) throw error;
    res.json({ orderId, message: error.message });
  }
});
router.get("/orders/:id/status", async (req, res) => {
  const { status, paidAt } = await paymentFor(
    Number(req.params.id),
    getUserId(req),
  );
  res.set("Cache-Control", "no-store").json({ status, paidAt });
});
router.post("/orders/:id/momo", async (req, res) => {
  const payment = await paymentFor(Number(req.params.id), getUserId(req));
  res.json({ payUrl: await paymentLink(payment, momoConfig()) });
});
router.post("/cod", async (req, res) => {
  const orderId = await checkout(getUserId(req), req.body ?? {});
  res.json({ message: "Đặt hàng thành công!", orderId });
});
router.get("/orders", async (req, res) =>
  res.json({ data: await listOrders(getUserId(req)) }),
);
router.put("/orders/:id/cancel", async (req, res) => {
  await cancelOrder(Number(req.params.id), getUserId(req));
  res.json({ success: true });
});
export default router;
