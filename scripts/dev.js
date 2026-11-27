// `npm run dev`: starts the API server and the Vite dev server together.
import { spawn } from "node:child_process";

const procs = [
  spawn(process.execPath, ["scripts/dev-server.js"], { stdio: "inherit" }),
  spawn(process.platform === "win32" ? "npx.cmd" : "npx", ["vite"], { stdio: "inherit", shell: process.platform === "win32" }),
];

function shutdown() {
  for (const p of procs) p.kill();
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
for (const p of procs) p.on("exit", (code) => { if (code && code !== 0) shutdown(); });
