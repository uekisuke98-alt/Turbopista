#!/usr/bin/env node
// Genera las miniaturas de la portada a partir de los propios juegos (calidad alta).
// Uso: npm run thumbs   → site/img/thumb-{rally3d,autopista,derrape}.jpg y hero-rally3d.jpg
const fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const { serve } = require("../video/serve");
const OUT = path.join(__dirname, "..", "site", "img");

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const { srv, url } = await serve();
  const browser = await chromium.launch();
  const shot = async (file, game, query, vp, frames) => {
    const page = await browser.newPage({ viewport: vp });
    await page.goto(`${url}juegos/${game}.html?${query}`);
    if (frames) { await page.waitForFunction(() => window.__tpReady); await page.evaluate((n) => { for (let i = 0; i < n; i++) window.__tpFrame(i < n - 1); }, frames); }
    else await page.waitForTimeout(3500);
    await page.addStyleTag({ content: ".gtools{display:none!important}" });
    const el = await page.$("#c");
    await el.screenshot({ path: path.join(OUT, file), type: "jpeg", quality: 82 });
    await page.close();
    console.log("✅ img/" + file);
  };
  await shot("thumb-rally3d.jpg", "rally3d", "quality=high&showcase=3.4", { width: 800, height: 500 });
  await shot("hero-rally3d.jpg", "rally3d", "quality=high&showcase=0.9", { width: 1280, height: 760 });
  // En modo vídeo los juegos 2D se juegan solos; se avanza hasta un momento con acción
  await shot("thumb-autopista.jpg", "autopista", "video=1&bot=1&seed=4&quality=high", { width: 360, height: 640 }, 30 * 9);
  await shot("thumb-derrape.jpg", "derrape", "video=1&bot=1&seed=4&quality=high", { width: 360, height: 640 }, 30 * 5);
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
