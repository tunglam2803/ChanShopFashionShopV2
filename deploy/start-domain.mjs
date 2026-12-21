import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { once } from "node:events";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const local = "http://127.0.0.1:49366";
const origin = "https://lamlaoleu.id.vn";
const binary = [process.env["ProgramFiles(x86)"], process.env.ProgramFiles]
  .filter(Boolean).map(dir => join(dir, "cloudflared", "cloudflared.exe"))
  .find(file => existsSync(file)) ?? "cloudflared.exe";
const probe = createServer();
probe.listen(49366, "127.0.0.1");
await once(probe, "listening");
await new Promise(resolve => probe.close(resolve));
const api = spawn(process.execPath, ["src/windows.js", origin], {
  cwd: new URL("../ChanShopBE/", import.meta.url), stdio: "inherit",
});
let tunnel;
const stop = () => {
  if (api.exitCode === null && !api.killed) api.kill();
  if (tunnel && tunnel.exitCode === null && !tunnel.killed) tunnel.kill();
};
process.once("SIGINT", stop);
process.once("SIGTERM", stop);
api.once("exit", code => { process.exitCode = code ?? 1; stop(); });
for (let i = 0; i < 60 && api.exitCode === null; i++) {
  await delay(500);
  const health = await fetch(local + "/health", { signal: AbortSignal.timeout(1500) })
    .then(r => r.json()).catch(() => null);
  if (health?.status !== "ok" || api.exitCode !== null) continue;
  tunnel = spawn(binary, ["tunnel", "run", "--url", local, "chanshop-lamlaoleu"],
    { stdio: "inherit", windowsHide: true });
  tunnel.once("error", error => { console.error(error.message); stop(); });
  tunnel.once("exit", stop);
  break;
}
if (!tunnel) {
  stop();
  throw new Error("ChanShop API did not start");
}
