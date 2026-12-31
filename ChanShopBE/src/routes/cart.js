import { Router } from "express";
import { sql } from "../db.js";
import { getPool } from "../db.js";
import { asyncHandler } from "../middleware/errors.js";
import { authenticate, getUserId } from "../middleware/auth.js";

const router = Router();
router.use(authenticate);

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const result = await (await getPool())
      .request()
      .input("userId", sql.Int, getUserId(req))
      .query(`
        SELECT ci.ProductId, p.Name, p.Price, ci.Quantity,
               ci.Quantity * p.Price AS SubTotal
        FROM Carts c
        JOIN CartItems ci ON ci.CartId = c.Id
        JOIN Products p ON p.Id = ci.ProductId
        WHERE c.UserId = @userId
      `);
    if (result.recordset.length === 0) {
      return res.json({ message: "Giỏ hàng trống", items: [] });
    }
    res.json(result.recordset.map((item) => ({ ...item, Price: Number(item.Price), SubTotal: Number(item.SubTotal) })));
  }),
);

router.post(
  "/items",
  asyncHandler(async (req, res) => {
    const productId = Number(req.query.productId);
    const quantity = Number(req.query.quantity ?? 1);
    if (!Number.isInteger(productId) || productId < 1 || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
      return res.status(400).json({ message: "Sản phẩm hoặc số lượng không hợp lệ." });
    }

    const database = await getPool();
    const product = await database.request().input("productId", sql.Int, productId).query("SELECT Id FROM Products WHERE Archived=0 AND Id = @productId");
    if (product.recordset.length === 0) {
      return res.status(404).json({ message: "Sản phẩm không tồn tại." });
    }

    const transaction = new sql.Transaction(database);
    await transaction.begin();
    try {
      const request = new sql.Request(transaction);
      request.input("userId", sql.Int, getUserId(req));
      let cart = await request.query("SELECT TOP 1 Id FROM Carts WITH(UPDLOCK,HOLDLOCK) WHERE UserId = @userId");
      let cartId;
      if (cart.recordset.length === 0) {
        const created = await request.query("INSERT INTO Carts (UserId) OUTPUT INSERTED.Id VALUES (@userId)");
        cartId = created.recordset[0].Id;
      } else {
        cartId = cart.recordset[0].Id;
      }

      request.input("cartId", sql.Int, cartId);
      request.input("productId", sql.Int, productId);
      request.input("quantity", sql.Int, quantity);
      const item = await request.query("SELECT TOP 1 Id, Quantity FROM CartItems WITH(UPDLOCK,HOLDLOCK) WHERE CartId = @cartId AND ProductId = @productId");
      if (item.recordset.length > 0) {
        if (item.recordset[0].Quantity > 99 - quantity) {
          await transaction.rollback();
          return res.status(400).json({ message: "Số lượng tối đa cho một sản phẩm là 99." });
        }
        request.input("itemId", sql.Int, item.recordset[0].Id);
        await request.query("UPDATE CartItems SET Quantity = Quantity + @quantity WHERE Id = @itemId");
      } else {
        await request.query("INSERT INTO CartItems (CartId, ProductId, Quantity) VALUES (@cartId, @productId, @quantity)");
      }
      await transaction.commit();
      res.json({ message: "Đã thêm vào giỏ hàng!" });
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  }),
);

router.delete(
  "/items/:productId",
  asyncHandler(async (req, res) => {
    const productId = Number(req.params.productId);
    const result = await (await getPool())
      .request()
      .input("userId", sql.Int, getUserId(req))
      .input("productId", sql.Int, productId)
      .query(`
        DELETE ci
        FROM CartItems ci
        JOIN Carts c ON c.Id = ci.CartId
        WHERE c.UserId = @userId AND ci.ProductId = @productId
      `);
    if (result.rowsAffected[0] === 0) {
      return res.status(404).json({ message: "Giỏ hàng trống" });
    }
    res.json({ message: "Đã xóa sản phẩm khỏi giỏ!" });
  }),
);

export default router;
