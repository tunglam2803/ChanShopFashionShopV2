import { sql, getPool, transact } from "../db.js";
import { HttpError } from "../middleware/errors.js";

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
      pay.GatewayMode AS gatewayMode,pay.PaidAt AS paidAt,pay.Reference AS reference FROM Orders o
      JOIN OrderPayments pay ON pay.OrderId=o.Id WHERE o.Id=@id AND o.UserId=@uid`);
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
  orderId = null,
  gatewayMode = null,
}) {
  if (
    typeof reference !== "string" ||
    !["MoMo", "payOS"].includes(method) ||
    !/^CS[A-F0-9]{16}$/.test(reference) ||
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
        "SELECT TransactionId,GatewayMode FROM OrderPayments WHERE OrderId=@id",
      )
    ).recordset[0];
    if (prior.GatewayMode !== gatewayMode)
      throw new HttpError(409, "Môi trường thanh toán không khớp.");
    if (prior.TransactionId === tx) return;
    if (
      prior.TransactionId ||
      !["Pending", "Cancelled"].includes(row.Status)
    )
      throw new HttpError(409, "Đơn này đã xử lý hoặc đã hủy.");
    query.input("tx", sql.VarChar, tx);
    try {
      await query.query(
        "UPDATE OrderPayments SET PaidAt=SYSUTCDATETIME(),TransactionId=@tx WHERE OrderId=@id",
      );
    } catch (error) {
      if ([2601, 2627].includes(error.number))
        throw new HttpError(409, "Giao dịch này đã được ghi nhận.");
      throw error;
    }
  });
}
