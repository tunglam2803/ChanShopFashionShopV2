import dotenv from "dotenv";

if (process.env.NODE_ENV !== "production") dotenv.config();

const required = (name, fallback) => {
  const value = process.env[name] ?? fallback;
  if (!value) {
    throw new Error(`Thiếu biến môi trường ${name}.`);
  }
  return value;
};

const desktop = process.env.CHANSHOP_WINDOWS === "1";
export const config = {
  desktop,
  port: Number(process.env.PORT ?? 49266),
  nodeEnv: process.env.NODE_ENV ?? "development",
  frontendUrl: process.env.FRONTEND_URL ?? "http://localhost:5173",
  db: {
    driver: desktop ? "msnodesqlv8" : process.env.DB_DRIVER ?? "tedious",
    connectionString: desktop
      ? "Driver={ODBC Driver 17 for SQL Server};Server=(localdb)\\MSSQLLocalDB;Database=ChanShopProd;Trusted_Connection=yes;Encrypt=no"
      : process.env.DB_CONNECTION_STRING,
    server: required("DB_SERVER", "localhost"),
    port: process.env.DB_PORT ? Number(process.env.DB_PORT) : undefined,
    database: required("DB_DATABASE", "CuaHangQuanAoDb"),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    options: {
      instanceName: process.env.DB_INSTANCE,
      encrypt: process.env.DB_ENCRYPT === "true",
      trustServerCertificate: process.env.DB_TRUST_SERVER_CERTIFICATE !== "false",
    },
  },
  jwt: {
    signingKey: required("JWT_SIGNING_KEY"),
    issuer: process.env.JWT_ISSUER ?? "ChanShop",
    audience: process.env.JWT_AUDIENCE ?? "ChanShop.Web",
  },
  adminSeedPassword: process.env.ADMIN_SEED_PASSWORD,
};

if (Buffer.byteLength(config.jwt.signingKey, "utf8") < 64) {
  throw new Error("JWT_SIGNING_KEY phải có ít nhất 64 byte.");
}

if (config.nodeEnv === "production") {
  const origin = new URL(required("FRONTEND_URL"));
  if (origin.protocol !== "https:" || origin.origin !== config.frontendUrl)
    throw new Error("FRONTEND_URL must be an HTTPS origin without a trailing slash");
  if (!desktop) {
    for (const name of ["DB_SERVER", "DB_DATABASE", "DB_USER", "DB_PASSWORD"])
      required(name);
    const { db } = config;
    if (db.driver !== "tedious" || db.connectionString || db.options.instanceName)
      throw new Error("Production requires SQL Server over TCP using DB_SERVER and DB_PORT");
    if (!db.options.encrypt || (db.options.trustServerCertificate && db.server !== "127.0.0.1"))
      throw new Error("Require encrypted SQL with certificate verification for remote hosts");
    if (/^sa$/i.test(db.user) || /^(master|model|msdb|tempdb)$/i.test(db.database))
      throw new Error("Use a dedicated application database and login");
  }
  const keys = ["PAYOS_CLIENT_ID", "PAYOS_API_KEY", "PAYOS_CHECKSUM_KEY"];
  if (keys.some(k => process.env[k]?.trim()))
    for (const key of keys) required(key);
}
