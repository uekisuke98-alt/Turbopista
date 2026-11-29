#!/usr/bin/env node
// ============================================================
//  Sube el último vídeo a TikTok con la API oficial (Content Posting API).
//
//  Modos (variable TIKTOK_MODE):
//   - "draft"  (por defecto): el vídeo llega a tu bandeja de TikTok como borrador.
//                Tú solo abres la app, le pones un sonido de moda y publicas.
//                Funciona aunque tu app de TikTok aún no esté auditada.
//   - "direct": publica directamente. Necesita el permiso video.publish y que
//                TikTok haya auditado tu app (si no, solo deja publicar en privado).
//
//  Secretos necesarios: TIKTOK_CLIENT_KEY, TIKTOK_CLIENT_SECRET, TIKTOK_REFRESH_TOKEN
//  Opcional: GH_PAT (token de GitHub con permiso de "secrets") para guardar
//            automáticamente el refresh token nuevo si TikTok lo cambia.
// ============================================================
const fs = require("fs"), path = require("path"), { spawnSync } = require("child_process");
const API = "https://open.tiktokapis.com";
const { TIKTOK_CLIENT_KEY: KEY, TIKTOK_CLIENT_SECRET: SECRET, TIKTOK_REFRESH_TOKEN: REFRESH } = process.env;
const MODE = (process.env.TIKTOK_MODE || "draft").toLowerCase();

async function main() {
  if (!KEY || !SECRET || !REFRESH) { console.log("⏭️  TikTok sin configurar (faltan secretos). Se omite la subida."); return; }
  const meta = JSON.parse(fs.readFileSync(path.join(__dirname, "out", "latest.json"), "utf8"));
  const size = fs.statSync(meta.file).size;

  // 1) Token de acceso nuevo a partir del refresh token
  const tok = await (await fetch(API + "/v2/oauth/token/", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_key: KEY, client_secret: SECRET, grant_type: "refresh_token", refresh_token: REFRESH })
  })).json();
  if (!tok.access_token) throw new Error("No se pudo renovar el token de TikTok: " + (tok.error_description || tok.error || JSON.stringify(tok)));
  if (tok.refresh_token && tok.refresh_token !== REFRESH) saveNewRefresh(tok.refresh_token);
  const H = { Authorization: "Bearer " + tok.access_token, "Content-Type": "application/json; charset=UTF-8" };

  // 2) Trocear según las reglas de TikTok (trozos de 5–64 MB; el último puede ser mayor)
  const CHUNK = 10 * 1048576;
  const count = size <= CHUNK ? 1 : Math.floor(size / CHUNK);
  const chunkSize = count === 1 ? size : CHUNK;
  const source_info = { source: "FILE_UPLOAD", video_size: size, chunk_size: chunkSize, total_chunk_count: count };

  let endpoint = "/v2/post/publish/inbox/video/init/", body = { source_info };
  if (MODE === "direct") {
    const ci = await (await fetch(API + "/v2/post/publish/creator_info/query/", { method: "POST", headers: H, body: "{}" })).json();
    const opts = (ci.data && ci.data.privacy_level_options) || [];
    const privacy = opts.includes("PUBLIC_TO_EVERYONE") ? "PUBLIC_TO_EVERYONE" : opts[0] || "SELF_ONLY";
    if (privacy !== "PUBLIC_TO_EVERYONE") console.log("ℹ️  Tu app aún no puede publicar en público (" + privacy + "). Solicita la auditoría en developers.tiktok.com.");
    endpoint = "/v2/post/publish/video/init/";
    body = { source_info, post_info: { title: meta.caption.slice(0, 2200), privacy_level: privacy, disable_comment: false, disable_duet: false, disable_stitch: false, video_cover_timestamp_ms: 3000 } };
  }

  const init = await (await fetch(API + endpoint, { method: "POST", headers: H, body: JSON.stringify(body) })).json();
  if (!init.data || !init.data.upload_url) throw new Error("TikTok rechazó la subida: " + JSON.stringify(init.error || init));
  const { publish_id, upload_url } = init.data;

  // 3) Subir los trozos
  const fd = fs.openSync(meta.file, "r");
  for (let i = 0; i < count; i++) {
    const start = i * chunkSize, end = i === count - 1 ? size - 1 : start + chunkSize - 1, len = end - start + 1;
    const buf = Buffer.alloc(len); fs.readSync(fd, buf, 0, len, start);
    const r = await fetch(upload_url, { method: "PUT", headers: { "Content-Type": "video/mp4", "Content-Length": String(len), "Content-Range": `bytes ${start}-${end}/${size}` }, body: buf });
    if (!r.ok && r.status !== 206) throw new Error(`Fallo al subir el trozo ${i + 1}/${count}: HTTP ${r.status} ${await r.text()}`);
  }
  fs.closeSync(fd);

  // 4) Comprobar el estado
  for (let k = 0; k < 12; k++) {
    await new Promise((r) => setTimeout(r, 5000));
    const s = await (await fetch(API + "/v2/post/publish/status/fetch/", { method: "POST", headers: H, body: JSON.stringify({ publish_id }) })).json();
    const status = s.data && s.data.status;
    console.log("   estado:", status || JSON.stringify(s.error));
    if (status === "SEND_TO_USER_INBOX") { console.log("✅ Borrador enviado a TikTok. Abre la app → notificaciones/bandeja → publica (añade un sonido en tendencia)."); console.log("📝 Texto sugerido:\n" + meta.caption); return; }
    if (status === "PUBLISH_COMPLETE") { console.log("✅ Publicado en TikTok."); return; }
    if (status === "FAILED") throw new Error("TikTok marcó la subida como fallida: " + JSON.stringify(s.data));
  }
  console.log("⌛ TikTok sigue procesando el vídeo; revisa la app en unos minutos.");
}

function saveNewRefresh(t) {
  if (process.env.GH_PAT && process.env.GITHUB_REPOSITORY) {
    const r = spawnSync("gh", ["secret", "set", "TIKTOK_REFRESH_TOKEN", "--repo", process.env.GITHUB_REPOSITORY], { input: t, env: { ...process.env, GH_TOKEN: process.env.GH_PAT } });
    console.log(r.status === 0 ? "🔑 Refresh token de TikTok actualizado en los secretos." : "⚠️  No se pudo guardar el refresh token nuevo: " + r.stderr);
  } else {
    console.log("⚠️  TikTok ha emitido un refresh token nuevo. Añade el secreto GH_PAT para que se guarde solo (ver LEEME).");
  }
}

main().catch((e) => { console.error("❌ " + e.message); process.exit(1); });
