import { Router } from "express";
import { randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdir } from "node:fs/promises";
import { extname } from "node:path";
import { pipeline } from "node:stream/promises";
import multer from "multer";
import { sql } from "../db.js";
import { getPool } from "../db.js";
import { asyncHandler } from "../middleware/errors.js";
import { authenticate, authorizeRoles, getUserId } from "../middleware/auth.js";

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

const mapProduct = (row) => ({
  id: row.Id,
  name: row.Name,
  description: row.Description,
  stockQuantity: row.StockQuantity,
  price: Number(row.Price),
  categoryId: row.CategoryId,
  imageUrl: row.ImageUrl,
  category: row.CategoryName
    ? { id: row.CategoryId, name: row.CategoryName }
    : undefined,
});

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const page = Number(req.query.page ?? 1);
    const pageSize = Number(req.query.pageSize ?? 10);
    const categoryId = req.query.categoryId
      ? Number(req.query.categoryId)
      : undefined;
    const minPrice = req.query.minPrice
      ? Number(req.query.minPrice)
      : undefined;
    const maxPrice = req.query.maxPrice
      ? Number(req.query.maxPrice)
      : undefined;

    if (
      !Number.isInteger(page) ||
      page < 1 ||
      page > 1000000 ||
      minPrice > maxPrice ||
      maxPrice > 1e14 ||
      minPrice > 1e14 ||
      categoryId > 2147483647 ||
      !Number.isInteger(pageSize) ||
      pageSize < 1 ||
      pageSize > 100 ||
      (categoryId !== undefined && !Number.isInteger(categoryId)) ||
      (minPrice !== undefined &&
        (!Number.isFinite(minPrice) || minPrice < 0)) ||
      (maxPrice !== undefined && (!Number.isFinite(maxPrice) || maxPrice < 0))
    ) {
      return res
        .status(400)
        .json({ Success: false, Message: "Tham số lọc không hợp lệ." });
    }

    const request = (await getPool()).request();
    request.input("pageSize", sql.Int, pageSize);
    request.input("offset", sql.Int, (page - 1) * pageSize);
    const filters = ["p.Archived=0"];
    if (req.query.ids) {
      const ids = String(req.query.ids).split(",").map(Number);
      if (
        ids.length > 100 ||
        ids.some((id) => !Number.isInteger(id) || id < 1 || id > 2147483647)
      )
        return res
          .status(400)
          .json({ message: "Danh sách sản phẩm không hợp lệ." });
      filters.push(
        "p.Id IN (" +
          ids
            .map((id, i) => {
              request.input("item" + i, sql.Int, id);
              return "@item" + i;
            })
            .join(",") +
          ")",
      );
    }
    if (req.query.available === "1") filters.push("p.StockQuantity > 0");
    const q = String(req.query.q ?? "").trim();
    if (q) {
      request.input("search", sql.NVarChar, q.slice(0, 120));
      filters.push("CHARINDEX(@search, p.Name COLLATE Vietnamese_CI_AI) > 0");
    }
    const sort =
      new Map([
        ["asc", "p.Price ASC,"],
        ["desc", "p.Price DESC,"],
        ["name", "p.Name ASC,"],
      ]).get(req.query.sort) ?? "";
    if (categoryId !== undefined) {
      request.input("categoryId", sql.Int, categoryId);
      filters.push("p.CategoryId = @categoryId");
    }
    if (minPrice !== undefined) {
      request.input("minPrice", sql.Decimal(18, 2), minPrice);
      filters.push("p.Price >= @minPrice");
    }
    if (maxPrice !== undefined) {
      request.input("maxPrice", sql.Decimal(18, 2), maxPrice);
      filters.push("p.Price <= @maxPrice");
    }
    const where = filters.length ? `WHERE ${filters.join(" AND ")}` : "";
    const result = await request.query(`
      SELECT COUNT(*) AS TotalItems FROM Products p ${where};
      SELECT p.Id, p.Name, p.Description, p.Price, p.CategoryId, p.ImageUrl, p.StockQuantity, c.Name AS CategoryName
      FROM Products p
      JOIN Categories c ON c.Id = p.CategoryId
      ${where}
      ORDER BY ${sort} p.Id DESC
      OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY;
    `);
    const totalItems = Number(result.recordsets[0][0].TotalItems);
    res.json({
      Success: true,
      TotalItems: totalItems,
      TotalPages: Math.ceil(totalItems / pageSize),
      CurrentPage: page,
      PageSize: pageSize,
      Data: result.recordsets[1].map(mapProduct),
    });
  }),
);

router.get(
  "/categories",
  asyncHandler(async (req, res) => {
    const result = await (
      await getPool()
    )
      .request()
      .query("SELECT Id, Name FROM Categories ORDER BY Id");
    res.json({ Success: true, Data: result.recordset });
  }),
);

router.get(
  "/featured",
  asyncHandler(async (req, res) => {
    const result = await (await getPool()).request().query(`
    SELECT TOP 4 p.Id, p.Name, p.Description, p.Price, p.CategoryId, p.ImageUrl, p.StockQuantity, c.Name AS CategoryName
    FROM Products p JOIN Categories c ON c.Id = p.CategoryId
    WHERE p.Archived=0 AND p.StockQuantity>0 ORDER BY NEWID()
  `);
    res.json({ Success: true, Data: result.recordset.map(mapProduct) });
  }),
);

router.post(
  "/upload-image",
  authenticate,
  authorizeRoles("Admin"),
  upload.single("file"),
  asyncHandler(async (req, res) => {
    const file = req.file;
    if (!file) {
      return res.status(400).json({ Message: "File ảnh không hợp lệ" });
    }
    const extension = extname(file.originalname).toLowerCase();
    const allowedExtensions = new Set([".jpg", ".jpeg", ".png", ".webp"]);
    const allowedMimeTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
    if (
      !allowedExtensions.has(extension) ||
      !allowedMimeTypes.has(file.mimetype)
    ) {
      return res
        .status(400)
        .json({ Message: "Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP" });
    }
    if (!isAllowedImageSignature(file.buffer)) {
      return res
        .status(400)
        .json({ Message: "Nội dung file không phải ảnh hợp lệ" });
    }

    const fileName = `${randomUUID()}${extension}`;
    const imageDirectory = new URL("../../wwwroot/images/", import.meta.url);
    await mkdir(imageDirectory, { recursive: true });
    await pipeline(
      (await import("node:stream")).Readable.from(file.buffer),
      createWriteStream(new URL(fileName, imageDirectory)),
    );
    res.json({ Success: true, ImageUrl: `/images/${fileName}` });
  }),
);

router.get("/:id/reviews", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1 || id > 2147483647)
    return res.status(400).json({ message: "Mã sản phẩm không hợp lệ." });
  const result = await (await getPool()).request().input("id", sql.Int, id)
    .query(`
    SELECT COUNT(*) AS total,AVG(CAST(Rating AS FLOAT)) AS average FROM Reviews WHERE ProductId=@id;
    SELECT TOP 20 r.Rating AS rating,r.Comment AS comment,r.UpdatedAt AS updatedAt,
           LEFT(u.Username,1)+N'***' AS author
    FROM Reviews r JOIN Users u ON u.Id=r.UserId
    WHERE r.ProductId=@id ORDER BY r.UpdatedAt DESC`);
  res.json({ ...result.recordsets[0][0], items: result.recordsets[1] });
});

router.put("/:id/review", authenticate, async (req, res) => {
  const id = Number(req.params.id);
  const { rating, comment } = req.body ?? {};
  if (
    !Number.isInteger(id) ||
    id < 1 ||
    id > 2147483647 ||
    !Number.isInteger(rating) ||
    rating < 1 ||
    rating > 5 ||
    typeof comment !== "string" ||
    !comment.trim() ||
    comment.length > 1000
  )
    return res.status(400).json({ message: "Chọn 1–5 sao và nhập nhận xét." });
  const result = await (
    await getPool()
  )
    .request()
    .input("uid", sql.Int, getUserId(req))
    .input("id", sql.Int, id)
    .input("rating", sql.Int, rating)
    .input("comment", sql.NVarChar, comment.trim()).query(`
      IF EXISTS (SELECT 1 FROM Orders o JOIN OrderItems i ON o.Id=i.OrderId
                 WHERE o.UserId=@uid AND o.Status='Delivered' AND i.ProductId=@id)
      BEGIN
        MERGE Reviews WITH (HOLDLOCK) AS r
        USING (SELECT @uid AS UserId,@id AS ProductId) AS src
        ON r.UserId=src.UserId AND r.ProductId=src.ProductId
        WHEN MATCHED THEN UPDATE SET Rating=@rating,Comment=@comment,UpdatedAt=SYSUTCDATETIME()
        WHEN NOT MATCHED THEN INSERT (UserId,ProductId,Rating,Comment)
          VALUES (@uid,@id,@rating,@comment);
        SELECT 1 AS saved;
      END`);
  if (!result.recordset?.length)
    return res
      .status(403)
      .json({ message: "Bạn chỉ có thể đánh giá sản phẩm đã nhận." });
  res.json({ success: true });
});

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
      return res
        .status(400)
        .json({ Success: false, Message: "Id sản phẩm không hợp lệ." });
    }
    const result = await (await getPool()).request().input("id", sql.Int, id)
      .query(`
      SELECT p.Id, p.Name, p.Description, p.Price, p.CategoryId, p.ImageUrl, p.StockQuantity, c.Name AS CategoryName
      FROM Products p JOIN Categories c ON c.Id = p.CategoryId
      WHERE p.Id = @id AND p.Archived=0
    `);
    const product = result.recordset[0];
    if (!product) {
      return res
        .status(404)
        .json({ Success: false, Message: "Không tìm thấy sản phẩm" });
    }
    res.json({ Success: true, Data: mapProduct(product) });
  }),
);

const isAllowedImageSignature = (buffer) =>
  (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) ||
  (buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47) ||
  (buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP");

export default router;
