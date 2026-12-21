import { cancelOrder } from "../services/payos.js";
import { Router } from "express";
import { sql } from "../db.js";
import { getPool } from "../db.js";
import { asyncHandler } from "../middleware/errors.js";
import { recordPayment } from "../services/paymentMethods.js";
import { authenticate, authorizeRoles, getUserId } from "../middleware/auth.js";

const router = Router();
router.use(authenticate, authorizeRoles("Admin"));

const validateProduct = (body) => {
  const name = String(body?.name ?? "").trim();
  const description = String(body?.description ?? "").trim();
  const price = Number(body?.price);
  const categoryId = Number(body?.categoryId);
  const imageUrl = body?.imageUrl ? String(body.imageUrl).trim() : null;
  const stockQuantity = Number(body?.stockQuantity);
  if (
    !Number.isInteger(stockQuantity) ||
    stockQuantity < 0 ||
    stockQuantity > 10000000 ||
    name.length > 255 ||
    !Number.isSafeInteger(price) ||
    price > 1e11 ||
    !name ||
    !description ||
    !Number.isFinite(price) ||
    price <= 0 ||
    !Number.isInteger(categoryId) ||
    categoryId < 1
  ) {
    return null;
  }
  return { stockQuantity, name, description, price, categoryId, imageUrl };
};

router.post(
  "/products",
  asyncHandler(async (req, res) => {
    const product = validateProduct(req.body);
    if (!product) {
      return res
        .status(400)
        .json({ message: "Thông tin sản phẩm không hợp lệ." });
    }
    const database = await getPool();
    const category = await database
      .request()
      .input("categoryId", sql.Int, product.categoryId)
      .query("SELECT Id FROM Categories WHERE Id = @categoryId");
    if (category.recordset.length === 0) {
      return res
        .status(400)
        .json({ message: "Danh mục sản phẩm không tồn tại." });
    }
    const result = await database
      .request()
      .input("stock", sql.Int, product.stockQuantity)
      .input("name", sql.NVarChar, product.name)
      .input("description", sql.NVarChar, product.description)
      .input("price", sql.Decimal(18, 2), product.price)
      .input("categoryId", sql.Int, product.categoryId)
      .input("imageUrl", sql.NVarChar, product.imageUrl).query(`
        INSERT INTO Products (Name, Description, Price, CategoryId, ImageUrl, StockQuantity)
        OUTPUT INSERTED.Id
        VALUES (@name, @description, @price, @categoryId, @imageUrl, @stock)
      `);
    const data = { id: result.recordset[0].Id, ...product };
    res.status(201).json({ message: "Thêm sản phẩm thành công!", data });
  }),
);

router.put(
  "/products/:id",
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const product = validateProduct(req.body);
    if (!Number.isInteger(id) || id < 1 || !product) {
      return res
        .status(400)
        .json({ message: "Thông tin sản phẩm không hợp lệ." });
    }
    const database = await getPool();
    const category = await database
      .request()
      .input("categoryId", sql.Int, product.categoryId)
      .query("SELECT Id FROM Categories WHERE Id = @categoryId");
    if (category.recordset.length === 0) {
      return res
        .status(400)
        .json({ message: "Danh mục sản phẩm không tồn tại." });
    }
    const result = await database
      .request()
      .input("id", sql.Int, id)
      .input("previousStock", sql.Int, req.body.previousStock ?? null)
      .input("stock", sql.Int, product.stockQuantity)
      .input("name", sql.NVarChar, product.name)
      .input("description", sql.NVarChar, product.description)
      .input("price", sql.Decimal(18, 2), product.price)
      .input("categoryId", sql.Int, product.categoryId)
      .input("imageUrl", sql.NVarChar, product.imageUrl).query(`
        UPDATE Products
        SET StockQuantity = @stock, Name = @name, Description = @description, Price = @price,
            CategoryId = @categoryId, ImageUrl = @imageUrl
        OUTPUT INSERTED.Id, INSERTED.Name, INSERTED.Description, INSERTED.Price,
               INSERTED.CategoryId, INSERTED.ImageUrl
        WHERE Id = @id AND Archived=0 AND (@previousStock IS NULL OR StockQuantity=@previousStock)
      `);
    if (result.recordset.length === 0) {
      return res.status(409).json({
        message: "Sản phẩm hoặc tồn kho đã thay đổi. Vui lòng tải lại trang!",
      });
    }
    res.json({
      message: "Cập nhật sản phẩm thành công!",
      data: result.recordset[0],
    });
  }),
);

router.delete(
  "/products/:id",
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const result = await (
      await getPool()
    )
      .request()
      .input("id", sql.Int, id)
      .query(
        "UPDATE Products SET Archived=1 OUTPUT INSERTED.Id WHERE Id = @id AND Archived=0",
      );
    if (result.recordset.length === 0) {
      return res
        .status(404)
        .json({ message: "Không tìm thấy sản phẩm cần xóa!" });
    }
    res.json({ message: "Đã xóa sản phẩm thành công!" });
  }),
);

router.get(
  "/products/:id",
  asyncHandler(async (req, res) => {
    const result = await (
      await getPool()
    )
      .request()
      .input("id", sql.Int, Number(req.params.id))
      .query("SELECT * FROM Products WHERE Id = @id");
    if (result.recordset.length === 0) {
      return res.status(404).json({ message: "Không tìm thấy sản phẩm." });
    }
    res.json(result.recordset[0]);
  }),
);

router.put("/orders/:id/bank-payment", async (req, res) => {
  const { reference, amount, transaction } = req.body ?? {};
  await recordPayment({
    method: "Bank",
    reference,
    amount,
    transaction,
    adminId: getUserId(req),
    orderId: Number(req.params.id),
  });
  res.json({ success: true });
});

router.get(
  "/orders",
  asyncHandler(async (req, res) => {
    res.json({ success: true, data: await listOrders() });
  }),
);
router.put(
  "/orders/:id/status",
  asyncHandler(async (req, res) => {
    if (req.body?.status === "Cancelled") await cancelOrder(Number(req.params.id));
    else await changeStatus(Number(req.params.id), req.body?.status);
    res.json({ success: true });
  }),
);

import { listOrders, changeStatus } from "../services/orders.js";
router.get(
  "/dashboard",
  asyncHandler(async (req, res) => {
    const result = await (await getPool()).request().query(`
      SELECT
        (SELECT COUNT(*) FROM Orders) AS TotalOrders,
        (SELECT COUNT(*) FROM Orders WHERE Status='Pending') AS PendingCount,
        (SELECT COUNT(*) FROM Products WHERE Archived=0 AND StockQuantity<=5) AS LowStock,
        (SELECT COUNT(*) FROM Products WHERE Archived=0) AS TotalProducts,
        (SELECT COUNT(*) FROM Users) AS TotalUsers,
        (SELECT COALESCE(SUM(TotalAmount), 0) FROM Orders o WHERE Status IN ('Paid','Delivered') AND NOT EXISTS(SELECT 1 FROM OrderPayments p WHERE p.OrderId=o.Id AND p.GatewayMode='sandbox')) AS TotalRevenue
    `);
    const row = result.recordset[0];
    res.json({
      success: true,
      totalOrders: row.TotalOrders,
      pending: row.PendingCount,
      lowStock: row.LowStock,
      totalProducts: row.TotalProducts,
      totalUsers: row.TotalUsers,
      totalRevenue: Number(row.TotalRevenue),
    });
  }),
);

export default router;
