import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { parse } from "dotenv";

const origin = new URL(process.argv[2]);
if (origin.protocol !== "https:" || origin.origin !== process.argv[2])
  throw new Error("Expected a public HTTPS origin");
readFileSync(new URL("../../ChanShop/dist/index.html", import.meta.url));
const local = parse(readFileSync(new URL("../.env", import.meta.url)));
const key = new URL("../.env.windows.local", import.meta.url);
try {
  writeFileSync(key, randomBytes(64).toString("hex"), { flag: "wx", mode: 0o600 });
} catch (error) {
  if (error.code !== "EEXIST") throw error;
}
Object.assign(process.env, {
  NODE_ENV: "production",
  CHANSHOP_WINDOWS: "1",
  PORT: "49366",
  FRONTEND_URL: origin.origin,
  JWT_SIGNING_KEY: readFileSync(key, "utf8").trim(),
  MOMO_MODE: "off",
});
for (const name of ["ADMIN_SEED_PASSWORD", "PAYOS_CLIENT_ID", "PAYOS_API_KEY", "PAYOS_CHECKSUM_KEY"])
  process.env[name] = local[name] || "";
for (const [name,value] of Object.entries(local)) if(/^(ADMIN_TOTP_\d+|SMTP_(HOST|USER|PASSWORD|FROM))$/.test(name)) process.env[name]=value;
if (process.env.ADMIN_SEED_PASSWORD && process.env.ADMIN_SEED_PASSWORD.length < 15)
  throw new Error("Set a strong ADMIN_SEED_PASSWORD before starting the public server");
await import("./server.js");
