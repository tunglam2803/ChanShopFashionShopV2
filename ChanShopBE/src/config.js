import "dotenv/config";

const required = (name, fallback) => {
  const value = process.env[name] ?? fallback;
  if (!value) {
    throw new Error(`Thiếu biến môi trường ${name}.`);
  }
  return value;
};

export const config = {
  port: Number(process.env.PORT ?? 49266),
  nodeEnv: process.env.NODE_ENV ?? "development",
  frontendUrl: process.env.FRONTEND_URL ?? "http://localhost:5173",
  db: {
    driver: process.env.DB_DRIVER ?? "tedious",
    connectionString: process.env.DB_CONNECTION_STRING,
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
