// Service worker: permite jugar sin conexión y carga más rápida.
// Sube el número de versión cuando cambies archivos importantes.
const VERSION = "tp-v7";
const CORE = [
  "./", "./index.html", "./garaje.html", "./ranking.html", "./privacidad.html",
  "./juegos/rally3d.html", "./juegos/autopista.html", "./juegos/derrape.html",
  "./assets/style.css", "./assets/site.js", "./assets/game.js", "./assets/draw2d.js", "./assets/car3d.js", "./config.js",
  "./assets/vendor/three.module.min.js", "./icons/icon-192.png", "./manifest.webmanifest"
];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return; // anuncios, ranking, etc.: siempre red
  if (req.mode === "navigate") {
    // HTML: primero red (para tener siempre lo último), si no hay conexión, caché
    e.respondWith(fetch(req).then((r) => { const cp = r.clone(); caches.open(VERSION).then((c) => c.put(req, cp)); return r; })
      .catch(() => caches.match(req).then((r) => r || caches.match("./index.html"))));
    return;
  }
  // Resto: caché y actualización en segundo plano
  e.respondWith(caches.match(req).then((cached) => {
    const net = fetch(req).then((r) => { if (r.ok) { const cp = r.clone(); caches.open(VERSION).then((c) => c.put(req, cp)); } return r; }).catch(() => cached);
    return cached || net;
  }));
});
