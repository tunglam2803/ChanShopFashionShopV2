import { startZaloReconciliation } from "./services/zalopay.js";
import bcrypt from "bcryptjs";
import { sql } from "./db.js";
import { createServer } from "node:http";
import { createApp } from "./app.js";
import { config } from "./config.js";
import { closePool, getPool, initializeDatabase } from "./db.js";
import { createRealtimeServer } from "./realtime.js";

const seedAdmin = async () => {
  if (!config.adminSeedPassword) {
    return;
  }
  if (config.adminSeedPassword.length < 10) {
    throw new Error("ADMIN_SEED_PASSWORD phải có ít nhất 10 ký tự.");
  }
  const database = await getPool();
  const existing = await database
    .request()
    .input("username", sql.NVarChar, "admin")
    .query("SELECT Id FROM Users WHERE Username = @username");
  if (existing.recordset.length === 0) {
    await database
      .request()
      .input("username", sql.NVarChar, "admin")
      .input("email", sql.NVarChar, "admin@chanshop.local")
      .input(
        "passwordHash",
        sql.NVarChar,
        await bcrypt.hash(config.adminSeedPassword, 12),
      )
      .input("roleId", sql.Int, 1)
      .query(
        "INSERT INTO Users (Username, Email, PasswordHash, RoleId, TokenExpires) VALUES (@username, @email, @passwordHash, @roleId, DATEADD(year, 1, SYSUTCDATETIME()))",
      );
  }
};

const start = async () => {
  await initializeDatabase();
  await seedAdmin();
  const httpServer = createServer(createApp());
  const realtimeServer = createRealtimeServer(httpServer);
  httpServer.listen(config.port, () => {
    console.log(`ChanShop API đang chạy tại http://localhost:${config.port}`);
  });

  const reconciliation = startZaloReconciliation();
  const shutdown = async () => {
    clearInterval(reconciliation);
    realtimeServer.close();
    httpServer.close(async () => {
      await closePool();
      process.exit(0);
    });
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
};

start().catch((error) => {
  console.error("Không thể khởi động API:", error);
  process.exit(1);
});
