import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const children = [];
let stopping = false;
function shutdown(code) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  for (const child of children) {
    if (child.exitCode === null && !child.killed) child.kill();
  }
}

function start(directory, entry, args = []) {
  const cwd = fileURLToPath(new URL(directory + "/", import.meta.url));
  const script = fileURLToPath(new URL(directory + "/" + entry, import.meta.url));
  const child = spawn(process.execPath, [script, ...args], {
    cwd, stdio: "inherit", windowsHide: true,
  });
  children.push(child);
  child.once("error", (error) => {
    console.error(directory, error.message);
    shutdown(1);
  });
  child.once("exit", (code) => shutdown(code ?? 1));
}

process.once("SIGINT", () => shutdown(0));
process.once("SIGTERM", () => shutdown(0));
start("ChanShopBE", "src/server.js");
start("ChanShop", "node_modules/vite/bin/vite.js", ["--port", "5173", "--strictPort"]);
