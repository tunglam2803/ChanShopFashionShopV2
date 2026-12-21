import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { config } from "./config.js";

export const sql =
  config.db.driver === "msnodesqlv8"
    ? (await import("mssql/msnodesqlv8.js")).default
    : (await import("mssql")).default;

const connectionConfig = config.db.connectionString
  ? {
      connectionString: config.db.connectionString,
      pool: {
        max: 10,
        min: 0,
        idleTimeoutMillis: 30_000,
      },
    }
  : {
      server: config.db.server,
      port: config.db.port,
      database: config.db.database,
      user: config.db.user,
      password: config.db.password,
      options: config.db.options,
      pool: {
        max: 10,
        min: 0,
        idleTimeoutMillis: 30_000,
      },
    };

const pool = new sql.ConnectionPool(connectionConfig);

let connectPromise;

export const getPool = () => {
  connectPromise ??= pool.connect();
  return connectPromise;
};

export const closePool = async () => {
  if (pool.connected) {
    await pool.close();
  }
};

export const initializeDatabase = async () => {
  const database = await getPool();
  const schemaPath = fileURLToPath(
    new URL("../database/schema.sql", import.meta.url),
  );
  const seedPath = fileURLToPath(
    new URL("../database/seed.sql", import.meta.url),
  );
  const schema = await readFile(schemaPath, "utf8");
  const seed = await readFile(seedPath, "utf8");
  await database.request().batch(schema);
  await database.request().batch(seed);
};

export async function transact(run) {
  const tx = new sql.Transaction(await getPool());
  await tx.begin();
  try {
    const result = await run(() => new sql.Request(tx));
    await tx.commit();
    return result;
  } catch (error) {
    await tx.rollback().catch(() => {});
    throw error;
  }
}
