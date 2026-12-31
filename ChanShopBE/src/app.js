import {guard,limits} from "./middleware/guard.js";
import express from "express";
import cors from "cors";
import { fileURLToPath } from "node:url";
import { config } from "./config.js";
import authRoutes from "./routes/auth.js";
import productRoutes from "./routes/products.js";
import cartRoutes from "./routes/cart.js";
import paymentRoutes from "./routes/payments.js";
import adminRoutes from "./routes/admin.js";
import inboxRoutes from "./routes/inbox.js";
import { errorHandler, notFound } from "./middleware/errors.js";

export const createApp = () => {
  const app = express();
  if (config.nodeEnv === "production") app.set("trust proxy", "loopback");
  if (config.desktop && config.frontendUrl === "https://lamlaoleu.id.vn") {
    app.use((req, res, next) => {
      const host = req.hostname?.toLowerCase();
      if (host === "www.lamlaoleu.id.vn" || (host === "lamlaoleu.id.vn" && !req.secure))
        return res.redirect(308, config.frontendUrl + req.originalUrl);
      next();
    });
  }
  app.disable("x-powered-by");
  app.use(guard);
  app.use(
    cors({
      origin: [config.frontendUrl],
      methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
      allowedHeaders: ["Authorization", "Content-Type", "X-CSRF-TOKEN"],
      credentials: true,
    }),
  );
  app.use((req, res, next) => {
    res.set({
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
      "Cross-Origin-Opener-Policy": "same-origin",
    });
    next();
  });

  app.use(
    "/images",
    express.static(fileURLToPath(new URL("../wwwroot/images/", import.meta.url))),
  );
  limits(app);
  app.use(express.json({limit:"256kb"}));
  app.use(express.urlencoded({extended:false,limit:"64kb"}));
  app.use("/api/Auth", authRoutes);
  app.use("/api/products", productRoutes);
  app.use("/api/cart", cartRoutes);
  app.use("/api/payments", paymentRoutes);
  app.use("/api/admin", adminRoutes);
  app.use("/api/inbox", inboxRoutes);
  app.get("/health", (req, res) => res.json({ status: "ok" }));
  if (config.desktop) {
    const dist = fileURLToPath(new URL("../../ChanShop/dist/", import.meta.url));
    app.use(["/api", "/images", "/socket.io"], notFound);
    app.use(express.static(dist, { index: false }));
    app.get("/{*path}", (req, res) => res.sendFile("index.html", { root: dist }));
  }
  app.use(notFound);
  app.use(errorHandler);
  return app;
};
