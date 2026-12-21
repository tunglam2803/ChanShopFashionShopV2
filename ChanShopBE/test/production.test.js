import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { parse } from "dotenv";

const env = parse(readFileSync(new URL("../../deploy/api.env.example", import.meta.url)));
const check = (overrides) => spawnSync(process.execPath, [
  "--input-type=module", "-e",
  "import {createApp} from './src/app.js'; if(createApp().get('trust proxy') !== 'loopback') process.exit(2)",
], {
  cwd: new URL("../", import.meta.url),
  env: { ...env, JWT_SIGNING_KEY: randomBytes(48).toString("hex"),
    DB_PASSWORD: randomBytes(24).toString("hex"), ...overrides },
  encoding: "utf8",
});

test("production template starts with injected credentials", () => {
  const result = check({});
  assert.equal(result.status, 0, result.stderr);
});
test("reject local development settings in production", () => {
  for (const override of [
    { DB_DRIVER: "msnodesqlv8" }, { DB_PASSWORD: "" },
    { FRONTEND_URL: "http://localhost:5173" }, { DB_SERVER: "remote.example" },
    { PAYOS_CLIENT_ID: "incomplete" },
  ]) assert.equal(check(override).status, 1);
});
