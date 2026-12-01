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

  // ---- Rally 3D: conducción, nitro, muros, dificultad, circuitos y botones ----
  const rally = async (q, fn, arg) => {
    const page = await browser.newPage({ viewport: { width: 180, height: 320 } });
    page.on("pageerror", (e) => problems.push("rally " + q + ": " + e.message));
    await page.goto(url + "juegos/rally3d.html?video=1&seed=5" + q);
    await page.waitForFunction(() => window.__tpReady);
    // avanzar hasta que empiece la carrera
    await page.evaluate(() => { for (let i = 0; i < 400 && window.__tpDebug().state !== "race"; i++) window.__tpFrame(true); });
    const r = await page.evaluate(fn, arg);
    await page.close(); return r;
  };
  const step = "const F=(n)=>{for(let i=0;i<n;i++)window.__tpFrame(true)};const D=()=>window.__tpDebug();const K=(k)=>window.__tpTest.setKeys(k);";
  // 1) volante progresivo
  const st1 = await rally("", new Function(step + "K({up:true,right:true});F(1);const a=D().steerIn;F(30);const b=D().steerIn;K({up:true});F(30);const c=D().steerIn;return {a,b,c};"));
  if (!(st1.a > 0 && st1.a < 0.5 && st1.b > 0.9 && Math.abs(st1.c) < 0.1)) problems.push("rally: el volante no es progresivo " + JSON.stringify(st1));
  // 2) nitro: supera la velocidad punta normal
  const st2 = await rally("", new Function(step + "const i=window.__tpTest.findStraight();const run=(nit)=>{window.__tpTest.place(i,0,30,0);window.__tpTest.parkAI();window.__tpTest.setNitro(1);K({up:true,nitro:nit});let on=false,v=0;for(let k=0;k<36;k++){F(1);on=on||D().nitroOn;v=Math.max(v,D().speed)}return {v,on}};const a=run(false),b=run(true);return {vNormal:a.v,vMax:b.v,on:b.on,offOn:a.on};"));
  if (!(st2.on && !st2.offOn && st2.vMax > st2.vNormal + 4)) problems.push("rally: el nitro no acelera " + JSON.stringify(st2));
  // 3) muros: no se atraviesan y frenan
  const st3 = await rally("", new Function(step + "const w=window.__tpTest.findWall();if(!w)return {err:'sin muros'};window.__tpTest.place(w.idx,w.side*(" + "8+2.5" + "),40,w.side*0.9);let maxLat=0;const v0=D().speed;for(let i=0;i<45;i++){F(1);maxLat=Math.max(maxLat,Math.abs(D().lateral))}return {maxLat,hits:D().wallHits,v0,v1:D().speed};"));
  if (st3.err || !(st3.hits > 0 && st3.maxLat < 8 + 4.2 && st3.v1 < st3.v0)) problems.push("rally: los muros no funcionan " + JSON.stringify(st3));
  // 4) dificultad
  const ai = async (d) => rally("&diff=" + d, new Function("return window.__tpDebug().aiBase"));
  const [aN, aL] = [await ai("normal"), await ai("leyenda")];
  const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  if (!(aN && aL && avg(aL) > avg(aN) + 3)) problems.push(`rally: la dificultad Leyenda no es más rápida (${aN} vs ${aL})`);
  // 5) circuito grande nuevo, terminable por el bot
  const st5 = await (async () => {
    const page = await browser.newPage({ viewport: { width: 180, height: 320 } });
    page.on("pageerror", (e) => problems.push("rally bahia: " + e.message));
    await page.goto(url + "juegos/rally3d.html?video=1&bot=1&seed=5&pista=bahia");
    await page.waitForFunction(() => window.__tpReady);
    const r = await page.evaluate(() => { for (let i = 0; i < 30 * 120; i++) { window.__tpFrame(true); const d = window.__tpDebug(); if (d.fin) return { fin: d.fin, len: d.trackLen, track: d.track }; } return { fin: null, len: window.__tpDebug().trackLen, track: window.__tpDebug().track }; });
    await page.goto(url + "juegos/rally3d.html?video=1&seed=5"); await page.waitForFunction(() => window.__tpReady);
    r.lenValle = await page.evaluate(() => window.__tpDebug().trackLen);
    await page.close(); return r;
  })();
  if (st5.track !== "bahia" || !st5.fin || !(st5.len > st5.lenValle * 1.2)) problems.push("rally: circuito Bahía " + JSON.stringify(st5));
  // 6) botones táctiles grandes y botón de nitro
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await page.goto(url + "juegos/rally3d.html");
    const r = await page.evaluate(() => { const b = document.querySelector(".pad button"), n = document.querySelector('.pad button[data-k="nitro"]'); return { w: b && b.getBoundingClientRect().width, nitro: !!n, sw: document.documentElement.scrollWidth }; });
    if (!(r.w >= 84 && r.nitro && r.sw <= 390)) problems.push("rally: botones pequeños, sin nitro o se salen de la pantalla " + JSON.stringify(r));
    await page.goto(url + "juegos/derrape.html");
    const r2 = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: document.querySelector(".pad button").getBoundingClientRect().width }));
    if (!(r2.sw <= 390 && r2.w >= 84)) problems.push("derrape: botones se salen de la pantalla en móvil " + JSON.stringify(r2));
    await page.close();
  }

  // ---- Taller de mejoras ----
  {
    const page = await browser.newPage({ viewport: { width: 1100, height: 900 } });
    page.on("pageerror", (e) => problems.push("garaje: " + e.message));
    await page.goto(url + "garaje.html");
    const r = await page.evaluate(() => {
      const U = TP.UPGRADES; if (!U || !U.perf || !U.look) return { err: "faltan TP.UPGRADES" };
      const stats = Object.keys(U.perf); if (stats.length < 5) return { err: "menos de 5 mejoras de rendimiento" };
      for (const s of stats) { let prev = 0; for (let l = 1; l <= U.perf[s].max; l++) { const c = TP.upgradeCost("perf", s, l); if (!(c > prev * 1.5)) return { err: "coste no crece lo bastante en " + s + " nivel " + l }; prev = c; } }
      let total = 0; stats.forEach((s) => { for (let l = 1; l <= U.perf[s].max; l++) total += TP.upgradeCost("perf", s, l); });
      return { total, stats };
    });
    if (r.err) problems.push("mejoras: " + r.err);
    else if (r.total < 50000) problems.push("mejoras: mejorar un coche entero es demasiado barato (" + r.total + ")");
    // comprar con monedas
    await page.evaluate(() => { localStorage.setItem("tp_coins", "100000"); localStorage.setItem("tp_upg", "{}"); });
    await page.reload();
    const b = await page.evaluate(() => {
      const btn = document.querySelector('[data-upg^="perf:motor"]'); if (!btn) return { err: "no hay botón de mejora de motor" };
      const before = TP.coins(); btn.click();
      const lvl = TP.upgrades(TP.car().id).motor || 0, after = TP.coins();
      const poor = (() => { localStorage.setItem("tp_coins", "0"); return TP.buyUpgrade(TP.car().id, "perf", "motor"); })();
      return { lvl, spent: before - after, poor, preview: !!document.querySelector("#preview") };
    });
    if (b.err || b.lvl !== 1 || !(b.spent > 0) || b.poor !== false || !b.preview) problems.push("taller: compra de mejoras " + JSON.stringify(b));
    await page.waitForTimeout(1500);
    await page.close();
  }
  // Las mejoras de motor suben la velocidad punta en Rally 3D
  const st7 = await rally("", new Function(step + "const i=window.__tpTest.findStraight();const run=(lvl)=>{window.__tpTest.setUpgrades({motor:lvl,turbo:lvl});window.__tpTest.place(i,0,35,0);window.__tpTest.parkAI();window.__tpTest.setNitro(0);K({up:true});let v=0;for(let k=0;k<40;k++){F(1);v=Math.max(v,D().speed)}return v};return {base:run(0),max:run(5)};"));
  if (!(st7.max > st7.base + 2)) problems.push("rally: las mejoras no dan más velocidad " + JSON.stringify(st7));
  // Cámara desde el puesto del conductor
  const st8 = await rally("", new Function(step + "window.__tpTest.setCamera('cabina');K({up:true});F(20);window.__tpFrame();window.__tpFrame();const d=D();const el=document.getElementById('cabSpd');return {mode:d.camMode,dist:d.camDist,dash:d.dashVisible,side:d.driverSide,parts:d.cockpitParts,tilt:d.wheelTilt,mirrors:d.mirrorRenders,spdTxt:el&&getComputedStyle(el).display!=='none'?el.textContent:'',speed:Math.round(d.speed*3.6)};"));
  if (!(st8.mode === "cabina" && st8.dist < 1.6 && st8.dash)) problems.push("rally: cámara de cabina " + JSON.stringify(st8));
  if (!(st8.side < -0.2)) problems.push("rally: el volante no está a la izquierda " + JSON.stringify(st8));
  if (!(st8.parts >= 40)) problems.push("rally: el interior es demasiado básico (" + st8.parts + " piezas)");
  if (!(Math.abs(st8.tilt) < 0.3)) problems.push("rally: el volante está demasiado inclinado (" + st8.tilt + ")");
  if (!(st8.mirrors > 0)) problems.push("rally: los retrovisores no reflejan (" + st8.mirrors + " renders)");
  if (!(st8.spdTxt && st8.spdTxt.includes(String(st8.speed)))) problems.push("rally: la velocidad no se ve en cabina (" + JSON.stringify(st8.spdTxt) + " vs " + st8.speed + ")");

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
