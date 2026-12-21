import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vite";

// Every build gets an id; the game compares it with dist/version.json to spot a newer version online.
const BUILD_ID = process.env.BUILD_ID ?? Date.now().toString(36);
/** The version players see; raise it in package.json for every update. */
const VERSION: string = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")).version;

export default defineConfig(({ command }) => ({
  define: {
    __BUILD_ID__: JSON.stringify(command === "build" ? BUILD_ID : "dev"),
    __APP_VERSION__: JSON.stringify(VERSION),
  },
  server: {
    // In dev, multiplayer goes to the relay started by `npm run dev:mp`.
    proxy: { "/ws": { target: "ws://localhost:8787", ws: true }, "/api": "http://localhost:8787" },
  },
  plugins: [
    {
      // Social previews need absolute URLs: SITE_URL=https://example.com npm run build
      name: "site-url",
      transformIndexHtml: (html) => html.replaceAll("__SITE_URL__", (process.env.SITE_URL ?? "").replace(/\/$/, "")),
    },
    {
      name: "version-file",
      apply: "build",
      writeBundle(options) {
        writeFileSync(resolve(options.dir ?? "dist", "version.json"), JSON.stringify({ id: BUILD_ID, version: VERSION }));
      },
    },
  ],
}));
