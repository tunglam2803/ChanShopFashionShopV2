import { Server } from "socket.io";
import { verify } from "./security.js";
import { config } from "./config.js";
import {
  createMessage,
  getOrCreateConversation,
  markConversationRead,
} from "./services/inboxService.js";

export const createRealtimeServer = (httpServer) => {
  const io = new Server(httpServer, {
    maxHttpBufferSize: 65536,
    allowRequest: (req, cb) =>
      cb(
        null,
        !req.headers.origin || req.headers.origin === config.frontendUrl,
      ),
    cors: {
      origin: config.frontendUrl,
      methods: ["GET", "POST"],
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      socket.user = await verify(socket.handshake.auth?.token);
      next();
    } catch {
      next(new Error("Token xác thực không hợp lệ."));
    }
  });

  io.on("connection", (socket) => {
    const user = socket.user;
    const check = () => verify(socket.handshake.auth.token);
    const timer = setInterval(
      () => check().catch(() => socket.disconnect(true)),
      15000,
    );
    socket.once("disconnect", () => clearInterval(timer));
    let minute = 0,
      count = 0;
    socket.use(async (_, next) => {
      const now = Math.floor(Date.now() / 60000);
      if (now !== minute) {
        minute = now;
        count = 0;
      }
      if (++count > 90) return socket.disconnect(true);
      try {
        await check();
        next();
      } catch {
        socket.disconnect(true);
      }
    });
    socket.join(`user:${user.sub}`);
    if (user.role === "Admin") socket.join("admins");

    socket.on("inbox:send", async (payload, acknowledge) => {
      try {
        let conversationId = Number(payload?.conversationId);
        if (user.role !== "Admin") {
          const conversation = await getOrCreateConversation(Number(user.sub));
          conversationId = conversation.id;
        }

        const message = await createMessage({
          conversationId,
          sender: user,
          content: payload?.content,
          imageUrl: payload?.imageUrl,
        });
        if (user.role === "Admin") {
          io.to(`user:${message.customerId}`).emit("inbox:message", message);
        } else {
          io.to("admins").emit("inbox:message", message);
        }
        acknowledge?.({ ok: true, message });
      } catch (error) {
        acknowledge?.({ ok: false, message: "Không thể xử lý tin nhắn." });
      }
    });

    socket.on("inbox:read", async (payload, acknowledge) => {
      try {
        await markConversationRead(Number(payload?.conversationId), user);
        acknowledge?.({ ok: true });
      } catch (error) {
        acknowledge?.({ ok: false, message: "Không thể xử lý tin nhắn." });
      }
    });
  });

  return io;
};
