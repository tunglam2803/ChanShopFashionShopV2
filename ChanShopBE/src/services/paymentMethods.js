import { sql, getPool, transact } from "../db.js";
import { HttpError } from "../middleware/errors.js";

export function bankReceiver(env = process.env) {
  const bin = env.BANK_BIN?.trim();
  const name = env.BANK_NAME?.trim();
  const account = env.BANK_ACCOUNT?.trim();
  const holder = env.BANK_HOLDER?.trim();
  if (
    !/^\d{6}$/.test(bin || "") ||
    !/^[0-9a-zA-Z]{1,19}$/.test(account || "") ||
    !name ||
    name.length > 80 ||
    !holder ||
    holder.length > 120
  )
    return null;
  return { bin, name, account, holder };
}

export async function paymentFor(id, userId) {
  if (!Number.isInteger(id) || id < 1 || id > 2147483647)
    throw new HttpError(400, "Mã đơn không hợp lệ.");
  const result = await (
    await getPool()
  )
    .request()
    .input("id", sql.Int, id)
    .input("uid", sql.Int, userId)
    .query(`SELECT o.Id AS id,o.Status AS status,o.PaymentMethod AS method,o.TotalAmount AS amount,
      z.AppId AS appId,z.PaymentUrl AS paymentUrl,z.ExpiresAt AS expiresAt,pay.GatewayMode AS gatewayMode,pay.PaidAt AS paidAt,pay.Reference AS reference FROM Orders o
      JOIN OrderPayments pay ON pay.OrderId=o.Id LEFT JOIN ZaloPayOrders z ON z.OrderId=o.Id WHERE o.Id=@id AND o.UserId=@uid`);
  if (!result.recordset.length)
    throw new HttpError(404, "Không tìm thấy thanh toán.");
  return result.recordset[0];
}

// Lock the order before the payment record, matching changeStatus.
export function recordPayment({
  method,
  reference,
  amount,
  transaction,
  adminId = null,
  orderId = null,
  gatewayMode = null,
  appId = null,
}) {
  if (
    typeof reference !== "string" ||
    !(
      method === "ZaloPay" ? /^\d{6}_CS[A-F0-9]{16}$/ : /^CS[A-F0-9]{16}$/
    ).test(reference) ||
    !Number.isSafeInteger(amount) ||
    amount <= 0 ||
    typeof transaction !== "string" ||
    !/^[A-Za-z0-9._-]{1,60}$/.test(transaction)
  )
    throw new HttpError(400, "Thông tin đối soát không hợp lệ.");
  return transact(async (request) => {
    const query = request().input("ref", sql.VarChar, reference);
    const match = (
      await query.query(
        "SELECT OrderId FROM OrderPayments WHERE Reference=@ref",
      )
    ).recordset[0];
    if (!match || (orderId !== null && orderId !== match.OrderId))
      throw new HttpError(404, "Không tìm thấy mã thanh toán.");
    query.input("id", sql.Int, match.OrderId);
    const row = (
      await query.query(
        `SELECT PaymentMethod,TotalAmount,Status FROM Orders WITH (UPDLOCK) WHERE Id=@id`,
      )
    ).recordset[0];
    if (row.PaymentMethod !== method || Number(row.TotalAmount) !== amount)
      throw new HttpError(409, "Số tiền hoặc phương thức không khớp đơn hàng.");
    const tx = method + ":" + transaction.toUpperCase();
    const prior = (
      await query.query(
        "SELECT p.TransactionId,p.GatewayMode,z.AppId FROM OrderPayments p LEFT JOIN ZaloPayOrders z ON z.OrderId=p.OrderId WHERE p.OrderId=@id",
      )
    ).recordset[0];
    if (prior.GatewayMode !== gatewayMode || prior.AppId !== appId)
      throw new HttpError(409, "Môi trường thanh toán không khớp.");
    if (prior.TransactionId === tx) return;
    if (
      prior.TransactionId ||
      (row.Status !== "Pending" &&
        !(["MoMo", "ZaloPay", "payOS"].includes(method) && row.Status === "Cancelled"))
    )
      throw new HttpError(409, "Đơn này đã xử lý hoặc đã hủy.");
    query.input("tx", sql.VarChar, tx).input("admin", sql.Int, adminId);
    try {
      await query.query(
        "UPDATE OrderPayments SET PaidAt=SYSUTCDATETIME(),TransactionId=@tx,ConfirmedBy=@admin WHERE OrderId=@id",
      );
    } catch (error) {
      if ([2601, 2627].includes(error.number))
        throw new HttpError(409, "Giao dịch này đã được ghi nhận.");
      throw error;
    }
  });
}
