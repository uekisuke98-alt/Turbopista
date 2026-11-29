#!/usr/bin/env node
// ============================================================
//  Fábrica de vídeos de TurboPista
//  Graba una partida jugada por el bot, fotograma a fotograma (30 fps exactos),
//  añade textos y música, y genera un vídeo vertical 1080x1920 listo para
//  TikTok / Reels / Shorts, más un archivo con el texto de la publicación.
//
//  Uso:  node video/make-video.js [--game rally3d|autopista|derrape] [--seconds 30]
//  Variables opcionales: SITE_URL (se muestra en el vídeo), FONT (ruta a .ttf)
// ============================================================
const fs = require("fs"), path = require("path"), { spawn } = require("child_process");
const { chromium } = require("playwright");
const { serve } = require("./serve");

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => {
  if (v.startsWith("--")) a.push([v.slice(2), arr[i + 1] && !arr[i + 1].startsWith("--") ? arr[i + 1] : "1"]); return a;
}, []));
const CFG = JSON.parse(fs.readFileSync(path.join(__dirname, "hooks.json"), "utf8"));
const GAMES = Object.keys(CFG.games);
const day = Math.floor(Date.now() / 864e5);
const game = GAMES.includes(args.game) ? args.game : GAMES[day % GAMES.length];
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const hook = args.hook || pick(CFG.games[game].hooks);
const caption = pick(CFG.games[game].captions) + "\n\n" + CFG.hashtags + " #" + game;
const FPS = 30;
const MAX_SECONDS = Number(args.seconds) || (game === "rally3d" ? 55 : 30);
const OUT = path.join(__dirname, "out");
const FONT = process.env.FONT || ["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "/Library/Fonts/Arial Bold.ttf", "C:/Windows/Fonts/arialbd.ttf"].find((f) => fs.existsSync(f));
const siteUrl = (process.env.SITE_URL || "").replace(/^https?:\/\//, "").replace(/\/$/, "");

function wrap(text, max) {
  const words = text.split(/\s+/), lines = []; let cur = "";
  for (const w of words) { if ((cur + " " + w).trim().length > max && cur) { lines.push(cur); cur = w; } else cur = (cur + " " + w).trim(); }
  if (cur) lines.push(cur); return lines;
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const stamp = new Date().toISOString().slice(0, 10);
  const base = path.join(OUT, `${stamp}-${game}`);
  const tmp = fs.mkdtempSync(path.join(OUT, ".tmp-"));
  console.log(`🎬 Juego: ${game} · Gancho: "${hook}"`);

  // ---- Textos (un archivo por línea, para centrarlas) ----
  // Diseño: fondo desenfocado + juego en el centro + franja de texto arriba y abajo
  const top = wrap(hook.toUpperCase(), 21), bottom = ["JUEGA GRATIS", siteUrl ? siteUrl : "LINK EN EL PERFIL"];
  const big = top.length <= 2, fs1 = big ? 74 : 60, lh = big ? 92 : 74, y0 = big ? 120 : 96;
  const GAME_Y = 345, GAME_H = 1290;
  const draw = [];
  top.slice(0, 3).forEach((l, i) => {
    const f = path.join(tmp, `top${i}.txt`); fs.writeFileSync(f, l);
    draw.push(`drawtext=fontfile='${FONT}':textfile='${f}':fontsize=${fs1}:fontcolor=white:borderw=8:bordercolor=black@0.9:x=(w-text_w)/2:y=${y0 + i * lh}`);
  });
  bottom.forEach((l, i) => {
    const f = path.join(tmp, `bot${i}.txt`); fs.writeFileSync(f, l);
    draw.push(`drawtext=fontfile='${FONT}':textfile='${f}':fontsize=${i ? 50 : 64}:fontcolor=${i ? "0xFFD23F" : "white"}:borderw=7:bordercolor=black@0.9:x=(w-text_w)/2:y=${GAME_Y + GAME_H + 22 + i * 80}:enable='gte(t,1.5)'`);
  });
  const fc = `[0:v]scale=1080:1920,split[a][b];[a]scale=270:480,boxblur=8:2,scale=1080:1920,eq=brightness=-0.28:saturation=1.3[bg];` +
    `[b]scale=-2:${GAME_H}[fg];[bg][fg]overlay=(W-w)/2:${GAME_Y},${draw.join(",")},format=yuv420p[v]`;

  // ---- Música: un .mp3 de video/music/ si hay; si no, se genera un ritmo sintético ----
  const musicDir = path.join(__dirname, "music");
  const tracks = fs.existsSync(musicDir) ? fs.readdirSync(musicDir).filter((f) => /\.(mp3|m4a|wav|ogg)$/i.test(f)) : [];
  const audioIn = tracks.length
    ? ["-stream_loop", "-1", "-i", path.join(musicDir, pick(tracks))]
    : ["-f", "lavfi", "-i",
       "aevalsrc='0.55*sin(2*PI*(45+90*exp(-25*mod(t,0.5)))*mod(t,0.5))*exp(-7*mod(t,0.5))" +
       "+0.07*(random(0)*2-1)*exp(-45*mod(t+0.25,0.5))" +
       "+0.16*sin(2*PI*if(lt(mod(t,8),4),55,41.2)*t)*(0.6+0.4*exp(-6*mod(t,0.25)))" +
       "+0.06*sin(2*PI*220*pow(2,floor(mod(t*4,4))*3/12)*t)*exp(-5*mod(t,0.25))':s=44100"];

  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error",
    "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-",
    ...audioIn,
    "-filter_complex", fc, "-af", "afade=t=in:d=0.5,volume=0.9",
    "-map", "[v]", "-map", "1:a", "-shortest",
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-r", String(FPS),
    "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", base + ".mp4"], { stdio: ["pipe", "inherit", "inherit"] });
  const ffDone = new Promise((res, rej) => ff.on("close", (c) => (c === 0 ? res() : rej(new Error("ffmpeg salió con código " + c)))));

  // ---- Grabación ----
  const { srv, url } = await serve();
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const page = await browser.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // Rally 3D: probar semillas en simulación rápida y quedarnos con una victoria
  let seed = Math.floor(Math.random() * 1e9);
  if (game === "rally3d") {
    const sim = await browser.newPage({ viewport: { width: 180, height: 320 } });
    for (let k = 0; k < 10; k++) {
      const s = Math.floor(Math.random() * 1e9);
      await sim.goto(`${url}juegos/${game}.html?video=1&bot=1&seed=${s}`);
      await sim.waitForFunction(() => window.__tpReady, null, { timeout: 30000 });
      const r = await sim.evaluate(() => { for (let i = 0; i < 30 * 70; i++) { window.__tpFrame(true); const d = window.__tpDebug(); if (d.fin) return d.fin; } return null; });
      console.log(`  simulación ${k + 1}: ${r ? r.pl + "º en " + r.t + " s" : "sin terminar"}`);
      if (r && r.pl === 1 && r.t < 48) { seed = s; break; }
    }
    await sim.close();
  }
  await page.goto(`${url}juegos/${game}.html?video=1&bot=1&seed=${seed}`);
  await page.waitForFunction(() => window.__tpReady, null, { timeout: 30000 });
  // Calentamiento: unos fotogramas sin grabar para que todo esté cargado
  await page.evaluate(() => { for (let i = 0; i < 3; i++) window.__tpFrame(); });

  const total = MAX_SECONDS * FPS; let after = -1, t0 = Date.now();
  for (let i = 0; i < total; i++) {
    const st = await page.evaluate(() => { window.__tpFrame(); return window.__tpDebug ? window.__tpDebug() : {}; });
    const img = await page.screenshot({ type: "jpeg", quality: 88 });
    if (!ff.stdin.write(img)) await new Promise((r) => ff.stdin.once("drain", r));
    // En Rally 3D, el vídeo termina 3 s después de cruzar la meta
    if (game === "rally3d" && st.state === "done" && after < 0) after = 3 * FPS;
    if (after > 0 && --after === 0) break;
    if (i % (FPS * 5) === 0) process.stdout.write(`  ${Math.round(i / FPS)} s grabados (${((Date.now() - t0) / 1000).toFixed(0)} s reales)\n`);
  }
  ff.stdin.end();
  await browser.close(); srv.close();
  await ffDone;
  fs.rmSync(tmp, { recursive: true, force: true });
  if (errors.length) { console.error("Errores en la página:\n" + errors.join("\n")); process.exit(1); }

  const meta = { file: base + ".mp4", game, hook, caption, title: `${hook} | ${CFG.games[game].title} #Shorts`,
    description: caption + (siteUrl ? `\n\n🎮 Juega gratis: https://${siteUrl}/juegos/${game}.html` : "") };
  fs.writeFileSync(base + ".json", JSON.stringify(meta, null, 2));
  fs.writeFileSync(base + ".txt", caption + "\n");
  fs.writeFileSync(path.join(OUT, "latest.json"), JSON.stringify(meta, null, 2));
  const mb = (fs.statSync(base + ".mp4").size / 1048576).toFixed(1);
  console.log(`✅ Vídeo: ${base}.mp4 (${mb} MB)\n📝 Texto del post: ${base}.txt`);
})().catch((e) => { console.error(e); process.exit(1); });
