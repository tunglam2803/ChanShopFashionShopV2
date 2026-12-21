import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";

const port = 49366;
const probe = createServer();
probe.listen(port, "127.0.0.1");
await once(probe, "listening");
await new Promise(resolve => probe.close(resolve));
const target = "http://127.0.0.1:" + port;
const tunnel = spawn("ngrok.exe", ["http", target, "--inspect=false"], {
  windowsHide: true, stdio: "inherit",
});
let api;
const stop = () => {
  if (api && api.exitCode === null) api.kill();
  if (tunnel.exitCode === null) tunnel.kill();
};
process.once("SIGINT", stop);
process.once("SIGTERM", stop);
tunnel.once("exit", stop);
try {
  for (let i = 0; i < 30 && tunnel.exitCode === null; i++) {
    await delay(500);
    const info = await fetch("http://127.0.0.1:4040/api/tunnels", {
      signal: AbortSignal.timeout(1500),
    }).then(r => r.json()).catch(() => null);
    const url = info?.tunnels?.find(t => t.config.addr === target &&
      t.config.inspect === false && t.public_url.startsWith("https://"))?.public_url;
    if (!url) continue;
    api = spawn(process.execPath, ["src/windows.js", url], {
      cwd: new URL("../ChanShopBE/", import.meta.url), stdio: "inherit",
    });
    api.once("exit", code => {
      process.exitCode = code ?? 1;
      stop();
    });
    console.log("ChanShop", url);
    console.log("payOS webhook", url + "/api/payments/payos/webhook");
    break;
  }
  if (!api) throw new Error("Could not find ngrok HTTPS tunnel on port 4040");
} catch (error) {
  stop();
  throw error;
}
