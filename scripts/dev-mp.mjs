// Vite (the game, with hot reload) and the multiplayer relay together: `npm run dev:mp`.
import { spawn } from "node:child_process";

const run = (cmd, args) => spawn(cmd, args, { stdio: "inherit", shell: process.platform === "win32" });
const relay = run("node", ["server/index.mjs", "--dev"]);
const vite = run("npx", ["vite", ...process.argv.slice(2)]);
const stop = () => {
  relay.kill();
  vite.kill();
  process.exit();
};
process.on("SIGINT", stop);
relay.on("exit", stop);
vite.on("exit", stop);
