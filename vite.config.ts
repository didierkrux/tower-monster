import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vite";
import { RELEASES } from "./src/game/changelog";

// Every build gets an id; the game compares it with dist/version.json to spot a newer version online.
const BUILD_ID = process.env.BUILD_ID ?? Date.now().toString(36);
const SITE_URL = (process.env.SITE_URL ?? "https://tower.meebits.studio").replace(/\/$/, "");
/** The version players see; raise it in package.json for every update. */
const VERSION: string = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")).version;

export default defineConfig(({ command }) => ({
  // Old enough for iPhones on iOS 15 (the oldest with WebGL 2, which the 3D needs).
  build: { target: ["es2020", "safari15"] },
  define: {
    __BUILD_ID__: JSON.stringify(command === "build" ? BUILD_ID : "dev"),
    __APP_VERSION__: JSON.stringify(VERSION),
  },
  plugins: [
    {
      // Social previews need absolute URLs: the Vercel address, or SITE_URL to use another.
      name: "site-url",
      transformIndexHtml: (html) => html.replaceAll("__SITE_URL__", SITE_URL),
    },
    {
      name: "version-file",
      apply: "build",
      writeBundle(options) {
        writeFileSync(resolve(options.dir ?? "dist", "version.json"), JSON.stringify({ id: BUILD_ID, version: VERSION, title: RELEASES[0].title }));
      },
    },
  ],
}));
