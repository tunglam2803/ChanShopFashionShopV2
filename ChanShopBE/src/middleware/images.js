import sharp from "sharp";
import { mkdir, writeFile } from "node:fs/promises";
import { extname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { HttpError } from "./errors.js";
import { query } from "../security.js";

const vault =
  process.env.NODE_ENV === "test" && process.env.TEST_VAULT
    ? pathToFileURL(process.env.TEST_VAULT + "/")
    : new URL("../../private/", import.meta.url);
export async function sanitize(file) {
  try {
    const ext = extname(file.originalname)
      .slice(1)
      .toLowerCase()
      .replace(/^jpg$/, "jpeg");
    if (
      !["jpeg", "png", "webp"].includes(ext) ||
      file.mimetype !== "image/" + ext
    )
      throw Error();
    const image = sharp(file.buffer, {
      limitInputPixels: 16000000,
      failOn: "warning",
    });
    const meta = await image.metadata();
    if (
      meta.format !== ext ||
      meta.width > 6000 ||
      meta.height > 6000 ||
      meta.pages > 1
    )
      throw Error();
    return await image.rotate().webp({ quality: 90 }).toBuffer();
  } catch {
    throw new HttpError(
      400,
      "Ảnh JPG, PNG hoặc WebP không hợp lệ hoặc quá lớn.",
    );
  }
}
export const saveImage = (privateFile) => async (req, res) => {
  const bytes = await sanitize(req.file);
  const directory = privateFile
    ? vault
    : new URL("../../wwwroot/images/", import.meta.url);
  const name =
    (privateFile ? req.user.sub + "-" : "") + crypto.randomUUID() + ".webp";
  await mkdir(directory, { recursive: true });
  await writeFile(new URL(name, directory), bytes, { flag: "wx" });
  res.json({
    Success: true,
    ImageUrl: (privateFile ? "/api/inbox/files/" : "/images/") + name,
  });
};
export async function download(req, res) {
  const name = req.params.name;
  if (!/^\d+-[a-f0-9-]{36}\.webp$/.test(name))
    return res.status(404).json({ message: "Không tìm thấy ảnh." });
  const rows = await query(
    {
      uid: +req.user.sub,
      path: "/api/inbox/files/" + name,
      role: req.user.role,
    },
    "SELECT TOP 1 m.Id FROM Messages m JOIN Conversations c ON m.ConversationId=c.Id WHERE m.ImageUrl=@path AND (c.CustomerId=@uid OR @role='Admin')",
  );
  if (!rows.length)
    return res.status(404).json({ message: "Không tìm thấy ảnh." });
  res.sendFile(name, { root: fileURLToPath(vault), cacheControl: false });
}
