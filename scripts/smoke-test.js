#!/usr/bin/env node
// Prueba rápida antes de publicar: abre cada página, juega un poco con el bot
// y falla si hay errores de JavaScript o si la página se desborda en móvil.
const { chromium } = require("playwright");
const { serve } = require("../video/serve");
const PAGES = ["index.html", "garaje.html", "ranking.html", "privacidad.html", "terminos.html", "auth/tiktok.html",
  "guias/mejores-volantes.html", "guias/gadgets-coche.html",
  "juegos/autopista.html?bot=1", "juegos/derrape.html?bot=1", "juegos/rally3d.html?bot=1"];
(async () => {
  const { srv, url } = await serve();
  const browser = await chromium.launch();
  const problems = [];
  for (const vp of [{ width: 390, height: 844 }, { width: 1280, height: 900 }]) {
    for (const p of PAGES) {
      const page = await browser.newPage({ viewport: vp });
      page.on("pageerror", (e) => problems.push(`${p} @${vp.width}: ${e.message}`));
      page.on("console", (m) => { if (m.type() === "error") problems.push(`${p} @${vp.width}: ${m.text()}`); });
      const r = await page.goto(url + p);
      if (!r.ok()) problems.push(`${p}: HTTP ${r.status()}`);
      await page.waitForTimeout(p.includes("juegos/") ? 3000 : 400);
      const sw = await page.evaluate(() => document.documentElement.scrollWidth);
      if (sw > vp.width + 1) problems.push(`${p} @${vp.width}: desborda en horizontal (${sw}px)`);
      await page.close();
    }
  }
  // Calidad gráfica automática
  const qcheck = async (q, want) => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await page.goto(url + "juegos/rally3d.html" + q);
    const got = await page.evaluate(() => window.TP && window.TP.quality);
    if (got !== want) problems.push(`calidad: rally3d.html${q} → ${got} (esperado ${want})`);
    await page.close();
  };
  await qcheck("?video=1", "low");
  await qcheck("?quality=high", "high");
  await qcheck("?quality=low", "low");

  // Enlaces internos rotos
  const fs = require("fs"), path = require("path"), root = path.join(__dirname, "..", "site");
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
  for (const f of walk(root).filter((f) => f.endsWith(".html"))) {
    const html = fs.readFileSync(f, "utf8");
    for (const m of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      const link = m[1].split(/[?#]/)[0];
      if (!link || /^[a-z]+:/i.test(m[1])) continue; // externos, mailto:, etc.
      const target = path.join(path.dirname(f), link);
      if (!fs.existsSync(target)) problems.push(`${path.relative(root, f)}: enlace roto → ${link}`);
    }
  }
  await browser.close(); srv.close();
  if (problems.length) { console.error("❌ Problemas:\n" + problems.join("\n")); process.exit(1); }
  console.log(`✅ ${PAGES.length} páginas OK en móvil y escritorio, sin enlaces rotos.`);
})();
