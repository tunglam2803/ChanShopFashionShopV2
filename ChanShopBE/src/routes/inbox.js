import { Router } from "express";
import {saveImage,download} from "../middleware/images.js";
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
  limits: { files:1,parts:2,fields:0,fileSize: 5 * 1024 * 1024 },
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
  saveImage(true),
);
router.get("/files/:name",download);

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
