// Tower Monster server: serves the built game (dist/) and relays players to each other.
//
//   npm run build && npm start          -> http://localhost:8787 (PORT to change it)
//   node server/index.mjs --dev         -> relay only, for `npm run dev:mp` (Vite serves the game)
//
// It also keeps each account's game (data/accounts.json, or DATA_DIR) so a link opens it on any device.
// Everyone sees everyone outside the tower's levels; inside a level, only your team.
// Team messages (monsters, hits, coins) go only to the sender's team. The server keeps no game
// state: one player of each team on a floor runs the monsters, the others mirror them.

import { createReadStream, existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocketServer } from "ws";

const ROOT = fileURLToPath(new URL("../dist", import.meta.url));
const PORT = Number(process.env.PORT ?? 8787);
const DEV = process.argv.includes("--dev");
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json", ".jpg": "image/jpeg", ".png": "image/png", ".txt": "text/plain; charset=utf-8",
};

const versionFile = () => {
  try {
    return JSON.parse(readFileSync(join(ROOT, "version.json"), "utf8"));
  } catch {
    return { id: "dev", version: "" };
  }
};

// ---- Accounts kept on the server, so one link opens the same game on any device -------------
// A random token (in the link) is the key: whoever has the link has the account.
const DATA_DIR = process.env.DATA_DIR ?? fileURLToPath(new URL("../data", import.meta.url));
const ACCOUNTS_FILE = join(DATA_DIR, "accounts.json");
/** token -> { name, save, updated } */
let accounts = {};
try {
  accounts = JSON.parse(readFileSync(ACCOUNTS_FILE, "utf8"));
} catch {
  accounts = {};
}
let writeTimer = null;
function persist() {
  clearTimeout(writeTimer);
  writeTimer = setTimeout(() => {
    mkdirSync(DATA_DIR, { recursive: true });
    writeFileSync(`${ACCOUNTS_FILE}.tmp`, JSON.stringify(accounts));
    renameSync(`${ACCOUNTS_FILE}.tmp`, ACCOUNTS_FILE);
  }, 1000);
}

const TOKEN = /^[a-z0-9]{16,40}$/;

function api(req, res, url) {
  const m = url.pathname.match(/^\/api\/account\/([^/]+)$/);
  const json = (code, body) => res.writeHead(code, { "content-type": "application/json", "cache-control": "no-store" }).end(JSON.stringify(body));
  if (!m || !TOKEN.test(m[1])) return json(404, { error: "not found" });
  const token = m[1];
  if (req.method === "GET") {
    return accounts[token] ? json(200, accounts[token]) : json(404, { error: "not found" });
  }
  if (req.method === "PUT") {
    let body = "";
    req.on("data", (c) => {
      body += c;
      if (body.length > 100_000) req.destroy();
    });
    req.on("end", () => {
      let data;
      try {
        data = JSON.parse(body);
      } catch {
        return json(400, { error: "bad json" });
      }
      const name = String(data?.name ?? "").slice(0, 16);
      const updated = Number(data?.updated) || Date.now();
      if (!name || typeof data.save !== "object") return json(400, { error: "bad account" });
      const old = accounts[token];
      // Keep whichever copy was played most recently.
      if (!old || updated >= old.updated) {
        accounts[token] = { name, save: data.save, updated };
        persist();
      }
      json(200, { updated: accounts[token].updated });
    });
    return;
  }
  json(405, { error: "method" });
}

const http = createServer((req, res) => {
  const reqUrl = new URL(req.url ?? "/", "http://x");
  if (reqUrl.pathname.startsWith("/api/")) return api(req, res, reqUrl);
  if (DEV) {
    res.writeHead(200, { "content-type": "text/plain" }).end("Tower Monster relay (dev). Open the Vite dev server to play.");
    return;
  }
  const url = new URL(req.url ?? "/", "http://x");
  let path = normalize(join(ROOT, decodeURIComponent(url.pathname)));
  if (!path.startsWith(ROOT)) return void res.writeHead(403).end();
  if (!existsSync(path) || statSync(path).isDirectory()) path = join(ROOT, "index.html");
  const type = TYPES[extname(path)] ?? "application/octet-stream";
  // The page and version file must always be fresh so players learn about updates; assets are hashed.
  const fresh = path.endsWith("index.html") || path.endsWith("version.json");
  res.writeHead(200, { "content-type": type, "cache-control": fresh ? "no-store" : "public, max-age=3600" });
  createReadStream(path).pipe(res);
});

const wss = new WebSocketServer({ server: http, path: "/ws", maxPayload: 64 * 1024 });
/** id -> { ws, name, team, joined } */
const players = new Map();
let seq = 0;

const send = (ws, msg) => ws.readyState === 1 && ws.send(JSON.stringify(msg));

/** Members of a team in the order they joined it: the first is the team's leader. */
function teamInfo(team) {
  const members = [...players.entries()]
    .filter(([, p]) => p.team === team)
    .sort((a, b) => a[1].teamJoined - b[1].teamJoined)
    .map(([id, p]) => ({ id, name: p.name }));
  return { t: "team-info", team, members };
}

function announceTeam(team) {
  if (!team) return;
  const info = teamInfo(team);
  for (const [, p] of players) if (p.team === team) send(p.ws, info);
}

const TEAM_ONLY = new Set(["mon", "hit", "kill", "hurt", "shot"]);

wss.on("connection", (ws) => {
  const id = `p${++seq}${Math.random().toString(36).slice(2, 6)}`;
  const me = { ws, name: "?", team: "", teamJoined: 0 };
  players.set(id, me);
  const v = versionFile();
  send(ws, { t: "welcome", id, version: v.id, label: v.version });

  ws.on("message", (raw) => {
    let msg;
    try {
      msg = JSON.parse(String(raw));
    } catch {
      return;
    }
    if (typeof msg !== "object" || !msg || typeof msg.t !== "string") return;
    if (msg.t === "hello" || msg.t === "team") {
      if (typeof msg.name === "string") me.name = msg.name.slice(0, 16);
      const team = typeof msg.team === "string" ? msg.team.replace(/[^A-Z0-9]/g, "").slice(0, 8) : "";
      if (team !== me.team) {
        const old = me.team;
        me.team = team;
        me.teamJoined = Date.now() + Math.random();
        announceTeam(old);
        announceTeam(team);
      }
      return;
    }
    const out = JSON.stringify({ ...msg, from: id, team: me.team });
    for (const [other, p] of players) {
      if (other === id || p.ws.readyState !== 1) continue;
      if (TEAM_ONLY.has(msg.t) && (!me.team || p.team !== me.team)) continue;
      if (msg.to && msg.to !== other) continue;
      p.ws.send(out);
    }
  });

  ws.on("close", () => {
    players.delete(id);
    const bye = JSON.stringify({ t: "bye", from: id });
    for (const [, p] of players) if (p.ws.readyState === 1) p.ws.send(bye);
    announceTeam(me.team);
  });
});

http.listen(PORT, () => {
  console.log(DEV ? `Tower Monster relay on ws://localhost:${PORT}/ws` : `Tower Monster on http://localhost:${PORT}`);
});
