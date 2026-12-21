import { Router } from "express";
import { randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdir } from "node:fs/promises";
import { extname } from "node:path";
import { pipeline } from "node:stream/promises";
import multer from "multer";
import { authenticate, getUserId } from "../middleware/auth.js";
import { asyncHandler, HttpError } from "../middleware/errors.js";
import {
  createMessage,
  getConversation,
  getConversations,
  getMessages,
  getOrCreateConversation,
  markConversationRead,
} from "../services/inboxService.js";

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

router.use(authenticate);

router.get(
  "/conversations",
  asyncHandler(async (req, res) => {
    const conversations = await getConversations(req.user);
    res.json({ Success: true, Data: conversations });
  }),
);

router.get(
  "/conversations/:id/messages",
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) throw new HttpError(400, "Id hội thoại không hợp lệ.");
    const messages = await getMessages(id, req.user);
    res.json({ Success: true, Data: messages });
  }),
);

router.post(
  "/messages",
  asyncHandler(async (req, res) => {
    let conversationId = Number(req.body?.conversationId);
    if (req.user.role !== "Admin") {
      const conversation = await getOrCreateConversation(getUserId(req));
      conversationId = conversation.id;
    }
    if (!Number.isInteger(conversationId) || conversationId < 1) {
      throw new HttpError(400, "Id hội thoại không hợp lệ.");
    }

    const message = await createMessage({
      conversationId,
      sender: req.user,
      content: req.body?.content,
      imageUrl: req.body?.imageUrl,
    });
    res.status(201).json({ Success: true, Data: message });
  }),
);

router.post(
  "/conversations/:id/read",
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) throw new HttpError(400, "Id hội thoại không hợp lệ.");
    await markConversationRead(id, req.user);
    res.json({ Success: true });
  }),
);

router.post(
  "/upload-image",
  upload.single("file"),
  asyncHandler(async (req, res) => {
    const file = req.file;
    if (!file) throw new HttpError(400, "File ảnh không hợp lệ.");

    const extension = extname(file.originalname).toLowerCase();
    const allowedExtensions = new Set([".jpg", ".jpeg", ".png", ".webp"]);
    const allowedMimeTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
    if (!allowedExtensions.has(extension) || !allowedMimeTypes.has(file.mimetype)) {
      throw new HttpError(400, "Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP.");
    }
    if (!isAllowedImageSignature(file.buffer)) {
      throw new HttpError(400, "Nội dung file không phải ảnh hợp lệ.");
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

router.get(
  "/conversation",
  asyncHandler(async (req, res) => {
    if (req.user.role === "Admin") throw new HttpError(400, "Admin cần chọn hội thoại.");
    const conversation = await getOrCreateConversation(getUserId(req));
    res.json({ Success: true, Data: conversation });
  }),
);

router.get(
  "/conversations/:id",
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) throw new HttpError(400, "Id hội thoại không hợp lệ.");
    const conversation = await getConversation(id, req.user);
    res.json({ Success: true, Data: conversation });
  }),
);

export default router;

const isAllowedImageSignature = (buffer) =>
  (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) ||
  (buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47) ||
  (buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP");
