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

  // Módulo de dibujo 2D (coches con volumen, asfalto, árboles, farolas)
  const draw2d = async (game) => {
    const page = await browser.newPage();
    await page.goto(url + "juegos/" + game + ".html");
    const r = await page.evaluate(() => {
      const D = window.TPDraw; if (!D) return "falta TPDraw";
      for (const f of ["car", "asphaltPattern", "tree", "lamp"]) if (typeof D[f] !== "function") return "falta TPDraw." + f;
      const c = document.createElement("canvas"); c.width = 100; c.height = 120; const x = c.getContext("2d");
      D.car(x, 50, 20, 40, 72, "#ff0000", "#ffffff", { mine: true });
      const px = x.getImageData(50, 70, 1, 1).data; if (px[3] === 0) return "TPDraw.car no pinta nada";
      if (!D.asphaltPattern(x)) return "asphaltPattern no devuelve patrón";
      return "ok";
    });
    if (r !== "ok") problems.push(`${game}: ${r}`);
    await page.close();
  };
  await draw2d("autopista");
  // Rendimiento 2D: los coches/árboles/farolas se dibujan una vez y se reutilizan; en calidad baja no hay viñeta
  {
    const page = await browser.newPage({ viewport: { width: 360, height: 640 } });
    await page.goto(url + "juegos/autopista.html?video=1&bot=1&seed=3");
    await page.waitForFunction(() => window.__tpReady);
    const st = await page.evaluate(() => { for (let i = 0; i < 120; i++) window.__tpFrame(); return window.TPDraw.stats(); });
    if (!(st.spriteHits > st.spriteMisses * 10)) problems.push(`draw2d: los sprites no se reutilizan (${JSON.stringify(st)})`);
    if (st.vignettes !== 0) problems.push(`draw2d: en calidad baja no debería dibujarse la viñeta (${st.vignettes})`);
    await page.close();
  }
  await draw2d("derrape");

  // Coches por tipo (deportivo, muscle, rally, gt): cada uno con su forma, en 2D, 3D y garaje
  {
    const page = await browser.newPage();
    await page.goto(url + "garaje.html");
    const r = await page.evaluate(() => {
      const T = ["deportivo", "muscle", "rally", "gt"];
      const bad = TP.CARS.filter((c) => !T.includes(c.type)).map((c) => c.id);
      if (bad.length) return "coches sin tipo válido: " + bad.join(",");
      if (new Set(TP.CARS.map((c) => c.type)).size < 4) return "no están los 4 tipos en el garaje";
      if (!window.TPDraw) return "el garaje no usa TPDraw";
      const img = (type) => { const c = document.createElement("canvas"); c.width = 80; c.height = 120; TPDraw.car(c.getContext("2d"), 40, 15, 40, 80, "#3a86ff", "#ffffff", { type }); return c.toDataURL(); };
      const imgs = T.map(img); if (new Set(imgs).size !== 4) return "en 2D los 4 tipos se dibujan igual";
      if (!document.querySelector("[data-type]")) return "el garaje no muestra el tipo de coche";
      return "ok";
    });
    if (r !== "ok") problems.push("tipos de coche: " + r);
    await page.close();
  }

  // Rally 3D: misma semilla → misma carrera (la fábrica de vídeos depende de ello)
  const simRally = async (seed) => {
    const page = await browser.newPage({ viewport: { width: 180, height: 320 } });
    page.on("pageerror", (e) => problems.push("rally sim: " + e.message));
    await page.goto(url + "juegos/rally3d.html?video=1&bot=1&seed=" + seed);
    await page.waitForFunction(() => window.__tpReady);
    const r = await page.evaluate(() => {
      let spun = null;
      for (let i = 0; i < 30 * 70; i++) {
        window.__tpFrame(true); const d = window.__tpDebug();
        if (i === 200) spun = { wheelRot: d.wheelRot, steer: d.steer };
        if (d.fin) return { fin: d.fin, spun, decor: d.decor, skids: d.skids, types: d.carTypes };
      }
      return { fin: null, spun };
    });
    await page.close(); return r;
  };
  const a = await simRally(12345), b = await simRally(12345);
  if (!a.fin || JSON.stringify(a.fin) !== JSON.stringify(b.fin)) problems.push(`rally: semilla no determinista ${JSON.stringify(a.fin)} vs ${JSON.stringify(b.fin)}`);
  if (!a.spun || typeof a.spun.wheelRot !== "number" || Math.abs(a.spun.wheelRot) < 1) problems.push(`rally: las ruedas no giran (${JSON.stringify(a.spun)})`);
  const dec = a.decor || {};
  for (const k of ["stands", "barriers", "billboards", "cones"]) if (!(dec[k] > 0)) problems.push(`rally: falta decorado "${k}" (${JSON.stringify(a.decor)})`);
  if (!a.types || new Set(a.types).size < 2 || !a.types.every((t) => ["deportivo", "muscle", "rally", "gt"].includes(t))) problems.push(`rally: los coches no tienen tipos distintos (${JSON.stringify(a.types)})`);
  if (!(a.skids > 0)) problems.push(`rally: no quedan marcas de neumático al derrapar (${a.skids})`);
  if (!a.spun || typeof a.spun.steer !== "number") problems.push(`rally: falta el ángulo de dirección de las ruedas`);

  // Portada con capturas reales de los juegos (el comprobador de enlaces verifica que existan)
  const indexHtml = require("fs").readFileSync(require("path").join(__dirname, "..", "site", "index.html"), "utf8");
  for (const g of ["rally3d", "autopista", "derrape"]) if (!indexHtml.includes(`src="img/thumb-${g}.jpg"`)) problems.push(`portada: falta la miniatura img/thumb-${g}.jpg`);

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
