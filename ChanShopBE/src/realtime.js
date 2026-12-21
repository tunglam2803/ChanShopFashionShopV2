import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import { config } from "./config.js";
import { createMessage, getOrCreateConversation, markConversationRead } from "./services/inboxService.js";

const verifySocketUser = (token) => {
  if (!token) throw new Error("Yêu cầu token xác thực.");
  return jwt.verify(token, config.jwt.signingKey, {
    issuer: config.jwt.issuer,
    audience: config.jwt.audience,
  });
};

export const createRealtimeServer = (httpServer) => {
  const io = new Server(httpServer, {
    cors: {
      origin: config.frontendUrl,
      methods: ["GET", "POST"],
      credentials: true,
    },
  });

  io.use((socket, next) => {
    try {
      socket.user = verifySocketUser(socket.handshake.auth?.token);
      next();
    } catch {
      next(new Error("Token xác thực không hợp lệ."));
    }
  });

  io.on("connection", (socket) => {
    const user = socket.user;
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
        acknowledge?.({ ok: false, message: error.message });
      }
    });

    socket.on("inbox:read", async (payload, acknowledge) => {
      try {
        await markConversationRead(Number(payload?.conversationId), user);
        acknowledge?.({ ok: true });
      } catch (error) {
        acknowledge?.({ ok: false, message: error.message });
      }
    });
  });

  return io;
};
