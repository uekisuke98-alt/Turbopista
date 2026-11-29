#!/usr/bin/env node
// ============================================================
//  Sube el último vídeo a YouTube como Short (API oficial de YouTube Data v3).
//  Secretos: YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN
//  Variable opcional YT_PRIVACY: public (por defecto) | unlisted | private
//  Nota: hasta que Google verifique tu proyecto, YouTube deja los vídeos subidos
//  por API en privado; puedes hacerlos públicos con un clic en YouTube Studio.
// ============================================================
const fs = require("fs"), path = require("path");
const { YT_CLIENT_ID: ID, YT_CLIENT_SECRET: SECRET, YT_REFRESH_TOKEN: REFRESH } = process.env;

async function main() {
  if (!ID || !SECRET || !REFRESH) { console.log("⏭️  YouTube sin configurar (faltan secretos). Se omite la subida."); return; }
  const meta = JSON.parse(fs.readFileSync(path.join(__dirname, "out", "latest.json"), "utf8"));
  const video = fs.readFileSync(meta.file);

  const tok = await (await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: ID, client_secret: SECRET, refresh_token: REFRESH, grant_type: "refresh_token" })
  })).json();
  if (!tok.access_token) throw new Error("No se pudo renovar el token de Google: " + (tok.error_description || tok.error));

  const init = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
    method: "POST",
    headers: { Authorization: "Bearer " + tok.access_token, "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": "video/mp4", "X-Upload-Content-Length": String(video.length) },
    body: JSON.stringify({
      snippet: { title: meta.title.slice(0, 100), description: meta.description, tags: ["juegos de coches", "juegos gratis", "carreras", "gaming", "shorts"], categoryId: "20", defaultLanguage: "es" },
      status: { privacyStatus: process.env.YT_PRIVACY || "public", selfDeclaredMadeForKids: false }
    })
  });
  if (!init.ok) throw new Error("YouTube rechazó la subida: " + (await init.text()));
  const up = await fetch(init.headers.get("location"), { method: "PUT", headers: { "Content-Type": "video/mp4", "Content-Length": String(video.length) }, body: video });
  const res = await up.json();
  if (!res.id) throw new Error("Fallo al subir a YouTube: " + JSON.stringify(res));
  console.log(`✅ Subido a YouTube: https://youtube.com/shorts/${res.id} (${res.status && res.status.privacyStatus})`);
}
main().catch((e) => { console.error("❌ " + e.message); process.exit(1); });
