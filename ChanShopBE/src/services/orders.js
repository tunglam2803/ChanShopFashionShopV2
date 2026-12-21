import { randomBytes } from "node:crypto";
import { getPool, sql, transact } from "../db.js";
import { HttpError } from "../middleware/errors.js";

export function parseOrder(body = {}) {
  const { items, requestKey } = body;
  if (
    !Array.isArray(items) ||
    !items.length ||
    items.length > 100 ||
    typeof requestKey !== "string" ||
    !/^[a-f0-9-]{32,64}$/i.test(requestKey)
  )
    throw new HttpError(400, "Giỏ hàng không hợp lệ hoặc quá 100 dòng.");
  const values = {};
  for (const [key, max] of Object.entries({
    customerName: 120,
    customerEmail: 255,
    phone: 20,
    deliveryAddress: 500,
    note: 500,
  })) {
    const value = typeof body[key] === "string" ? body[key].trim() : "";
    if ((!value && key !== "note") || value.length > max)
      throw new HttpError(400, "Vui lòng kiểm tra thông tin nhận hàng.");
    values[key] = value;
  }
  if (
    !/^(0|\+84)\d{9}$/.test(values.phone) ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.customerEmail)
  )
    throw new HttpError(400, "Email hoặc số điện thoại không hợp lệ.");
  const counts = new Map();
  for (const item of items) {
    const { id, size, quantity, price } = item ?? {};
    const total = (counts.get(id) ?? 0) + quantity;
    if (
      !Number.isInteger(id) ||
      id < 1 ||
      id > 2147483647 ||
      !["S", "M", "L", "XL", "One Size"].includes(size) ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      total > 99 ||
      !Number.isFinite(price)
    )
      throw new HttpError(
        400,
        "Kiểm tra sản phẩm, kích cỡ và số lượng (tối đa 99).",
      );
    counts.set(id, total);
  }
  return { values, items, requestKey };
}

export function checkout(
  userId,
  body,
  method = "COD",
  receiver = null,
  gatewayMode = null,
  zaloAppId = null,
  createPayOSLink = null,
) {
  const { values, items, requestKey } = parseOrder(body);
  return transact(async (request) => {
    const order = request()
      .input("uid", sql.Int, userId)
      .input("key", sql.VarChar, requestKey);
    const existing = await order.query(`
      SELECT Id,PaymentMethod FROM Orders WITH (UPDLOCK,HOLDLOCK)
      WHERE UserId=@uid AND RequestKey=@key`);
    if (existing.recordset.length) {
      const prior = existing.recordset[0];
      if (prior.PaymentMethod !== method)
        throw new HttpError(
          409,
          "Đơn đã được tạo bằng phương thức khác. Hãy kiểm tra Đơn hàng.",
        );
      return prior.Id;
    }
    const categories = await request().query(
      "SELECT Id FROM Categories WHERE Name=N'Phụ kiện'",
    );
    const accessories = new Set(categories.recordset.map((c) => c.Id));
    let cents = 0;
    const lines = [];
    for (const item of [...items].sort((a, b) => a.id - b.id)) {
      const result = await request()
        .input("pid", sql.Int, item.id)
        .input("qty", sql.Int, item.quantity)
        .query(`UPDATE Products SET StockQuantity=StockQuantity-@qty
                OUTPUT INSERTED.Price, INSERTED.Name, INSERTED.CategoryId
                WHERE Id=@pid AND Archived=0 AND StockQuantity>=@qty`);
      const row = result.recordset[0];
      if (!row || Number(row.Price) !== item.price)
        throw new HttpError(
          409,
          "Giá hoặc tồn kho đã thay đổi. Vui lòng kiểm tra lại giỏ hàng.",
        );
      if (accessories.has(row.CategoryId) !== (item.size === "One Size"))
        throw new HttpError(
          409,
          "Kích cỡ không còn phù hợp. Hãy xóa và thêm lại sản phẩm.",
        );
      cents += Math.round(Number(row.Price) * 100) * item.quantity;
      lines.push({ ...item, name: row.Name, price: Number(row.Price) });
    }
    if (!Number.isSafeInteger(cents))
      throw new HttpError(400, "Giá trị đơn quá lớn.");
    for (const [key, value] of Object.entries(values))
      order.input(key, sql.NVarChar, value);
    if (
      method !== "COD" &&
      (cents < 100 || cents % 100 || cents > 999999999999900)
    )
      throw new HttpError(
        400,
        "Số tiền không phù hợp để thanh toán trực tuyến.",
      );
    if (method === "MoMo" && (cents < 100000 || cents > 5000000000))
      throw new HttpError(400, "MoMo hỗ trợ đơn từ 1.000 đến 50.000.000 đồng.");
    order.input("method", sql.NVarChar, method);
    const inserted = await order.input("total", sql.Decimal(18, 2), cents / 100)
      .query(`
      INSERT INTO Orders(UserId,OrderDate,Status,PaymentMethod,TotalAmount,RequestKey,
        CustomerName,CustomerEmail,DeliveryAddress,Phone,Note)
      OUTPUT INSERTED.Id
      VALUES(@uid,SYSUTCDATETIME(),'Pending',@method,@total,@key,
        @customerName,@customerEmail,@deliveryAddress,@phone,@note)`);
    const id = inserted.recordset[0].Id;
    if (method !== "COD") {
      const code = "CS" + randomBytes(8).toString("hex").toUpperCase();
      // ZaloPay requires the Vietnamese transaction date as a prefix.
      const reference =
        method === "ZaloPay"
          ? new Date(Date.now() + 7 * 3600000)
              .toISOString()
              .slice(2, 10)
              .replaceAll("-", "") +
            "_" +
            code
          : code;
      await request()
        .input("id", sql.Int, id)
        .input("ref", sql.VarChar, reference)
        .input("mode", sql.VarChar, gatewayMode)
        .input(
          "receiver",
          sql.NVarChar,
          receiver ? JSON.stringify(receiver) : null,
        )
        .query(
          "INSERT INTO OrderPayments(OrderId,Reference,Receiver,GatewayMode) VALUES(@id,@ref,@receiver,@mode)",
        );
      if (method === "ZaloPay") {
        await request()
          .input("id", sql.Int, id)
          .input("app", sql.Int, zaloAppId)
          .query(`INSERT INTO ZaloPayOrders(OrderId,AppId,ExpiresAt,NextQueryAt)
            VALUES(@id,@app,DATEADD(minute,15,SYSUTCDATETIME()),DATEADD(minute,1,SYSUTCDATETIME()))`);
      }
    }
    for (const line of lines) {
      await request()
        .input("oid", sql.Int, id)
        .input("pid", sql.Int, line.id)
        .input("qty", sql.Int, line.quantity)
        .input("size", sql.NVarChar, line.size)
        .input("price", sql.Decimal(18, 2), line.price)
        .input("name", sql.NVarChar, line.name)
        .query(`INSERT INTO OrderItems(OrderId,ProductId,Quantity,Size,PriceAtPurchase,ProductName)
                VALUES(@oid,@pid,@qty,@size,@price,@name)`);
    }
    if (method === "payOS") {
      // Only expose the QR after the order, stock and link have all committed.
      const link = await createPayOSLink(id, cents / 100);
      await request()
        .input("id", sql.Int, id)
        .input("code", sql.BigInt, link.orderCode)
        .input("link", sql.VarChar, link.paymentLinkId)
        .input("url", sql.NVarChar, link.checkoutUrl)
        .input("qr", sql.NVarChar, link.qrCode)
        .input("expires", sql.DateTime2, link.expiresAt)
        .query(`INSERT INTO PayOSOrders(OrderId,OrderCode,LinkId,CheckoutUrl,QrCode,ExpiresAt,NextQueryAt)
          VALUES(@id,@code,@link,@url,@qr,@expires,DATEADD(second,10,SYSUTCDATETIME()))`);
    }
    return id;
  });
}

export async function listOrders(userId = null) {
  const result = await (await getPool()).request().input("uid", sql.Int, userId)
    .query(`
    SELECT o.Id AS id,o.UserId AS userId,o.OrderDate AS orderDate,o.Status AS status,
      o.TotalAmount AS totalAmount,o.CustomerName AS customerName,o.CustomerEmail AS customerEmail,
      o.DeliveryAddress AS deliveryAddress,o.Phone AS phone,o.Note AS note,o.PaymentMethod AS paymentMethod,
      COALESCE(z.ExpiresAt,po.ExpiresAt) AS paymentExpiresAt,
      CASE WHEN @uid IS NOT NULL AND pay.PaidAt IS NULL AND o.Status='Pending' AND po.ExpiresAt>SYSUTCDATETIME() THEN po.QrCode END AS payosQr,
      CASE WHEN @uid IS NOT NULL AND pay.PaidAt IS NULL AND o.Status='Pending' AND po.ExpiresAt>SYSUTCDATETIME() THEN po.CheckoutUrl END AS payosUrl,
      pay.GatewayMode AS gatewayMode,pay.Reference AS paymentReference,pay.PaidAt AS paidAt,pay.Receiver AS receiver,
      CASE WHEN @uid IS NULL THEN pay.TransactionId END AS transactionId,
      i.ProductId AS productId,COALESCE(i.ProductName,p.Name) AS name,p.ImageUrl AS imageUrl,
      i.Size AS size,i.Quantity AS quantity,i.PriceAtPurchase AS priceAtPurchase
    FROM Orders o JOIN OrderItems i ON i.OrderId=o.Id JOIN Products p ON p.Id=i.ProductId
    LEFT JOIN OrderPayments pay ON pay.OrderId=o.Id
    LEFT JOIN ZaloPayOrders z ON z.OrderId=o.Id
    LEFT JOIN PayOSOrders po ON po.OrderId=o.Id
    WHERE @uid IS NULL OR o.UserId=@uid ORDER BY o.Id DESC,i.Id`);
  const orders = new Map();
  for (const {
    productId,
    name,
    imageUrl,
    size,
    quantity,
    priceAtPurchase,
    ...order
  } of result.recordset) {
    if (!orders.has(order.id))
      orders.set(order.id, {
        ...order,
        receiver:
          order.receiver && order.status === "Pending" && !order.paidAt
            ? JSON.parse(order.receiver)
            : null,
        items: [],
      });
    orders.get(order.id).items.push({
      productId,
      name,
      imageUrl,
      size,
      quantity,
      priceAtPurchase,
    });
  }
  return [...orders.values()];
}

export function changeStatus(id, status, userId = null) {
  if (!Number.isInteger(id) || id < 1 || id > 2147483647)
    throw new HttpError(400, "Mã đơn không hợp lệ.");
  return transact(async (request) => {
    const query = request()
      .input("id", sql.Int, id)
      .input("uid", sql.Int, userId);
    const {
      recordset: [row],
    } = await query.query(`
      SELECT Status,RequestKey FROM Orders WITH (UPDLOCK)
      WHERE Id=@id AND (@uid IS NULL OR UserId=@uid)`);
    if (!row) throw new HttpError(404, "Không tìm thấy đơn.");
    const payment = (
      await query.query("SELECT PaidAt FROM OrderPayments WHERE OrderId=@id")
    ).recordset[0];
    if (
      payment &&
      row.Status === "Pending" &&
      !payment.PaidAt &&
      status !== "Cancelled"
    )
      throw new HttpError(409, "Đơn này chưa được thanh toán.");
    if (payment?.PaidAt && status === "Cancelled")
      throw new HttpError(
        409,
        "Đơn đã thanh toán. Vui lòng liên hệ cửa hàng để xử lý hoàn tiền.",
      );
    const transitions = {
      Pending: ["Confirmed", "Cancelled"],
      Confirmed: ["Shipping", "Cancelled"],
      Shipping: ["Delivered"],
      Paid: ["Shipping"],
    };
    if (
      !(transitions[row.Status] ?? []).includes(status) ||
      (userId !== null && (row.Status !== "Pending" || status !== "Cancelled"))
    )
      throw new HttpError(
        409,
        "Trạng thái đơn đã thay đổi hoặc không thể cập nhật.",
      );
    await query
      .input("status", sql.NVarChar, status)
      .query("UPDATE Orders SET Status=@status WHERE Id=@id");
    // Legacy orders never reserved inventory.
    if (status === "Cancelled" && row.RequestKey)
      await query.query(`
      UPDATE p SET StockQuantity=p.StockQuantity+i.qty FROM Products p
      JOIN (SELECT ProductId,SUM(Quantity) qty FROM OrderItems WHERE OrderId=@id GROUP BY ProductId) i
      ON i.ProductId=p.Id`);
  });
}
