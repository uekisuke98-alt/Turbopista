// Común a todas las páginas: anuncios, afiliados, PWA, monedas en cabecera
(function () {
  var C = window.SITE_CONFIG || {};
  var me = document.currentScript && document.currentScript.src;
  var BASE = me ? me.replace(/assets\/site\.js.*$/, "") : "./";
  window.TP_BASE = BASE;
  var params = new URLSearchParams(location.search);
  var VIDEO = params.has("video");

  if (C.adsenseClient && !VIDEO) {
    var s = document.createElement("script");
    s.async = true;
    s.crossOrigin = "anonymous";
    s.src = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" + C.adsenseClient;
    document.head.appendChild(s);
  }

  var dom = C.amazonDomain || "es";
  document.querySelectorAll("a[data-amazon]").forEach(function (a) {
    a.href = "https://www.amazon." + dom + "/s?k=" + encodeURIComponent(a.getAttribute("data-amazon")) +
      (C.amazonTag ? "&tag=" + encodeURIComponent(C.amazonTag) : "");
    a.rel = "nofollow sponsored noopener";
    a.target = "_blank";
  });

  var y = document.getElementById("year");
  if (y) y.textContent = new Date().getFullYear();

  // Monedas en la cabecera
  function coins() { try { return JSON.parse(localStorage.getItem("tp_coins")) || 0; } catch (e) { return 0; } }
  window.TP_updateCoins = function () {
    document.querySelectorAll("[data-coins]").forEach(function (el) { el.textContent = coins(); });
  };
  window.TP_updateCoins();

  // PWA: service worker + botón de instalar
  if ("serviceWorker" in navigator && location.protocol === "https:" && !VIDEO) {
    navigator.serviceWorker.register(BASE + "sw.js", { scope: BASE }).catch(function () {});
  }
  var deferred = null;
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault(); deferred = e;
    document.querySelectorAll("[data-install]").forEach(function (b) { b.classList.remove("hidden"); });
  });
  document.querySelectorAll("[data-install]").forEach(function (b) {
    b.addEventListener("click", function () {
      if (!deferred) return;
      deferred.prompt(); deferred.userChoice.finally(function () { deferred = null; b.classList.add("hidden"); });
    });
  });
})();
