// `npm run icons`: draws art/icons.txt (see art/render.ts) into public/icons/ and lists the names in src/game/iconNames.ts.
// Needs Playwright with Chromium installed on the machine (it isn't a dependency of the game).
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { createServer } from "vite";

const { chromium } = createRequire(import.meta.url)("playwright");
const server = await createServer({ server: { port: 5199, strictPort: true }, logLevel: "error" });
await server.listen();
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.error(e.message));
  await page.goto("http://localhost:5199/art/render.html");
  await page.waitForFunction(() => window.result, null, { timeout: 90000 });
  const { names, icons, coins } = await page.evaluate(() => window.result);
  const save = (file, url) => writeFileSync(file, Buffer.from(url.split(",")[1], "base64"));
  mkdirSync("public/icons", { recursive: true });
  for (const [n, url] of Object.entries(icons)) save(`public/icons/${n}.webp`, url);
  for (const [n, url] of Object.entries(coins)) save(`public/${n}.png`, url);
  writeFileSync("src/game/iconNames.ts", `// Written by \`npm run icons\`: the icons in public/icons.\nexport const ICON_NAMES = ${JSON.stringify(names)} as const;\n`);
  console.log(names.length, "icons");
} finally {
  await browser.close();
  await server.close();
}
