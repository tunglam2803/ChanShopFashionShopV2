import {flushAudit} from "./middleware/guard.js";
import {checkAdmins} from "./preflight.js";
import { startPayOS } from "./services/payos.js";
import {hash,strong} from "./security.js";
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
  const database = await getPool();
  const existing = await database
    .request()
    .input("username", sql.NVarChar, "admin")
    .query("SELECT Id FROM Users WHERE Username = @username");
  if (existing.recordset.length === 0) {
    if(!strong(config.adminSeedPassword)) throw new Error("ADMIN_SEED_PASSWORD");
    await database
      .request()
      .input("username", sql.NVarChar, "admin")
      .input("email", sql.NVarChar, "admin@chanshop.local")
      .input(
        "passwordHash",
        sql.NVarChar,
        await hash(config.adminSeedPassword),
      )
      .input("roleId", sql.Int, 1)
      .query(
        "INSERT INTO Users (Username, Email, PasswordHash, RoleId, TokenExpires) VALUES (@username, @email, @passwordHash, @roleId, DATEADD(year, 1, SYSUTCDATETIME()))",
      );
  }
};

const start = async () => {
  if (config.nodeEnv === "production") {
    const pool = await getPool();
    await pool.request().query("SELECT TOP 0 Sid FROM dbo.AuthSessions; SELECT TOP 0 EventId FROM SecurityEvents");
  } else {
    await initializeDatabase();
  }
  await seedAdmin();
  if(config.nodeEnv==='production') await checkAdmins();
  await (await getPool()).request().query("INSERT SecurityEvents(Action,Result,CorrelationId,Severity) VALUES('security.startup',200,CONVERT(varchar(36),NEWID()),'info')");
  const httpServer = createServer(createApp());
  httpServer.requestTimeout=30000;
  const realtimeServer = createRealtimeServer(httpServer);
  const host = config.nodeEnv === "production" ? "127.0.0.1" : "localhost";
  httpServer.listen(config.port, host, () => {
    console.log(`ChanShop API đang chạy tại http://localhost:${config.port}`);
  });

  const payosTimer = startPayOS();
  const shutdown = async () => {
    clearInterval(payosTimer);
    realtimeServer.close();
    httpServer.close(async () => {
      await flushAudit();
      await closePool();
      process.exit(0);
    });
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
};

start().catch((error) => {
  console.error("Không thể khởi động API:", error.message?.startsWith("Cần khóa riêng")?error.message:error.name);
  process.exit(1);
});
