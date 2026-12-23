// `npm run title`: the logo (art/logo.ts), the home picture (art/title-scene.js), the share picture
// (art/share-scene.js) and the app icons.
// Needs Playwright with Chromium, and the network (the Meebits are downloaded). Look at the pictures before committing them.
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import { createServer } from "vite";

const { chromium } = createRequire(import.meta.url)("playwright");
const server = await createServer({ server: { port: 5198, strictPort: true }, logLevel: "error" });
await server.listen();
const browser = await chromium.launch(), at = "http://localhost:5198";
const save = (file, url) => writeFileSync(file, Buffer.from(url.split(",")[1], "base64"));
try {
  const drawn = await browser.newPage();
  drawn.on("console", (m) => m.text().startsWith("monster at") && console.log(m.text(), "(#logo .poke in style.css)"));
  await drawn.goto(`${at}/art/logo.html`);
  await drawn.waitForFunction(() => window.logo, null, { timeout: 60000 });
  save("public/logo.webp", await drawn.evaluate(() => window.logo));
  save("public/logo-monster.webp", await drawn.evaluate(() => window.small));

  /** A picture of the game's village, staged by one of the scenes in art/. */
  const shoot = async (file, viewport, deviceScaleFactor) => {
    const page = await (await browser.newContext({ viewport, deviceScaleFactor })).newPage();
    await page.addInitScript(() => {
      localStorage["tower-monster-lang"] = "en";
      localStorage["tower-monster-accounts"] = JSON.stringify([{ id: "a", name: "Picture", created: 1, token: "testonly" + Math.random().toString(36).slice(2).padEnd(20, "q") }]);
      localStorage["tower-monster-save-v1:a"] = JSON.stringify({ floor: 1, bestFloor: 1, coins: 5, skin: 2000, skins: [2000], seenWelcome: true, guard: { age: 30, at: Date.now() } });
    });
    await page.goto(`${at}/?season=none`);
    await page.click("button[data-id]", { timeout: 60000 });
    await page.waitForFunction(() => window.game?.mode === "play" && !game.player.falling, null, { timeout: 60000 });
    await page.addStyleTag({ content: "body > *:not(#game) { display: none !important; }" });
    await page.evaluate(async (file) => (await import(file)).default(game), file);
    await page.waitForTimeout(500);
    return (await page.screenshot()).toString("base64");
  };
  const [scene, shared] = await Promise.all([
    shoot("/art/title-scene.js", { width: 1600, height: 900 }, 1.5),
    shoot("/art/share-scene.js", { width: 1200, height: 630 }, 2),
  ]);

  const out = await drawn.evaluate(async ([scene, shared]) => {
    const load = async (src) => { const i = new Image(); i.src = src; await i.decode(); return i; };
    const [bg, share, words, monster] = await Promise.all([load(`data:image/png;base64,${scene}`), load(`data:image/png;base64,${shared}`), load(window.words), load("/icons/monster.webp")]);
    const paint = (w, h, type, draw, q = 0.86) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; draw(g, w, h); return c.toDataURL(type, q); };
    const cover = (g, w, h, y = 0.5) => { const k = Math.max(w / bg.width, h / bg.height); g.drawImage(bg, (w - bg.width * k) / 2, (h - bg.height * k) * y, bg.width * k, bg.height * k); };
    // The app's icon: the monster of the logo, in front of the sky.
    const big = window.monster;
    const icon = (n) => paint(n, n, "image/png", (g) => {
      const s = g.createLinearGradient(0, 0, 0, n); s.addColorStop(0, "#8cc6f2"); s.addColorStop(1, "#d6ecfc"); g.fillStyle = s; g.fillRect(0, 0, n, n);
      const u = n / 32; g.fillStyle = "#ffffff"; for (const [x, y, w, h] of [[-1, 7, 8, 3], [1, 5, 5, 2], [25, 17, 9, 3], [27, 15, 5, 2]]) g.fillRect(x * u, y * u, w * u, h * u);
      g.drawImage(big, n * 0.15, n * 0.14, n * 0.7, n * 0.7);
    });
    return {
      "public/title-bg.jpg": paint(2240, 1260, "image/jpeg", (g, w, h) => cover(g, w, h), 0.84),
      "public/title-bg-small.jpg": paint(1280, 720, "image/jpeg", (g, w, h) => cover(g, w, h), 0.8),
      "public/og.jpg": paint(1200, 630, "image/jpeg", (g, w, h) => { g.drawImage(share, 0, 0, w, h); const lw = 716; g.drawImage(words, 24, 40, lw, lw * words.height / words.width); }),
      "public/icon-180.png": icon(180), "public/icon-192.png": icon(192), "public/icon-512.png": icon(512),
      "public/favicon.png": paint(64, 64, "image/png", (g) => g.drawImage(monster, 0, 0, 64, 64)),
    };
  }, [scene, shared]);
  for (const [file, url] of Object.entries(out)) save(file, url);
  console.log("logo.webp", ...Object.keys(out).map((f) => f.slice(7)));
} finally {
  await browser.close();
  await server.close();
}
