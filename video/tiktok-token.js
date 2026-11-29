#!/usr/bin/env node
// Convierte el "code" que te da la página /auth/tiktok.html en un refresh token.
// Uso (en tu ordenador, NO lo compartas):
//   TIKTOK_CLIENT_KEY=xxx TIKTOK_CLIENT_SECRET=yyy TIKTOK_REDIRECT_URI=https://tu-dominio.com/auth/tiktok.html \
//   node video/tiktok-token.js CODIGO
const { TIKTOK_CLIENT_KEY: KEY, TIKTOK_CLIENT_SECRET: SECRET, TIKTOK_REDIRECT_URI: REDIRECT } = process.env;
const code = process.argv[2];
if (!KEY || !SECRET || !REDIRECT || !code) {
  console.log("Faltan datos. Uso:\n  TIKTOK_CLIENT_KEY=... TIKTOK_CLIENT_SECRET=... TIKTOK_REDIRECT_URI=... node video/tiktok-token.js CODIGO");
  process.exit(1);
}
fetch("https://open.tiktokapis.com/v2/oauth/token/", {
  method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({ client_key: KEY, client_secret: SECRET, code: decodeURIComponent(code), grant_type: "authorization_code", redirect_uri: REDIRECT })
}).then((r) => r.json()).then((t) => {
  if (!t.refresh_token) { console.error("❌ Error:", t.error_description || t.error || JSON.stringify(t)); process.exit(1); }
  console.log("✅ Listo. Guarda esto como secreto TIKTOK_REFRESH_TOKEN en GitHub:\n\n" + t.refresh_token +
    "\n\nPermisos concedidos: " + t.scope + "\nCaduca en " + Math.round(t.refresh_expires_in / 86400) + " días.");
});
