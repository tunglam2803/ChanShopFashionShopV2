// Run from ChanShopBE after copying wwwroot/images/icondenim to this host.
// Default is a read-only check. Use --apply to insert new products at zero stock.
import { readFile, stat } from "node:fs/promises";
import { closePool, sql, transact } from "../src/db.js";

const readJson = async (file) =>
  JSON.parse(await readFile(new URL(file, import.meta.url), "utf8"));
const catalog = await readJson("./icondenim.json");
const gallery = await readJson("../wwwroot/images/icondenim/gallery.json");
const images = new Set();
for (const { name, description, price, photos } of catalog) {
  if (
    !name ||
    name.length > 255 ||
    !description ||
    !Number.isSafeInteger(price) ||
    price <= 0 ||
    !photos.length ||
    JSON.stringify(gallery[photos[0]]) !== JSON.stringify(photos.slice(1))
  ) {
    throw new Error("Invalid catalog entry: " + name);
  }
  for (const src of photos) {
    if (!/^\/images\/icondenim\/\d+(-\d+)?\.(jpe?g|png|webp)$/.test(src))
      throw new Error(src);
    images.add(src);
  }
}
let missing = 0;
for (const src of images) {
  const info = await stat(new URL("../wwwroot" + src, import.meta.url)).catch(
    () => null,
  );
  if (!info?.isFile() || info.size < 1024) missing++;
}
console.log({ products: catalog.length, images: images.size, missing });
if (missing) throw new Error("Incomplete image directory");

if (process.argv.includes("--apply")) {
  try {
    const added = await transact(async (request) => {
      const categories = (
        await request().query("SELECT Id, Name FROM dbo.Categories")
      ).recordset;
      let count = 0;
      // ChanShop lists the highest IDs first.
      for (const item of [...catalog].reverse()) {
        const category = categories.find((c) => c.Name === item.category);
        if (!category) throw new Error("Missing category: " + item.category);
        const result = await request()
          .input("name", sql.NVarChar(255), item.name)
          .input("description", sql.NVarChar(sql.MAX), item.description)
          .input("price", sql.Decimal(18, 2), item.price)
          .input("category", sql.Int, category.Id)
          .input("cover", sql.NVarChar(255), item.photos[0]).query(`
            INSERT INTO dbo.Products (Name, Description, Price, CategoryId, ImageUrl, StockQuantity)
            SELECT @name, @description, @price, @category, @cover, 0
            WHERE NOT EXISTS (
              SELECT 1 FROM dbo.Products WITH (UPDLOCK, HOLDLOCK)
              WHERE ImageUrl = @cover OR Name = @name
            )
          `);
        count += result.rowsAffected[0];
      }
      return count;
    });
    console.log({ added, skipped: catalog.length - added });
  } finally {
    await closePool();
  }
}
