// Librería común de los juegos: guardado, monedas, garaje, sonido, partículas,
// reto diario, ranking online y modo vídeo (para la fábrica de vídeos).
(function () {
  var TP = (window.TP = window.TP || {});
  var C = window.SITE_CONFIG || {};
  var params = new URLSearchParams(location.search);

  TP.bot = params.has("bot");
  TP.video = params.has("video");
  if (TP.video) document.documentElement.classList.add("video");
  // Semilla: con ?seed=N la partida es siempre idéntica (la fábrica de vídeos lo usa
  // para elegir de antemano una partida con buen final)
  if (params.has("seed")) {
    var a = (parseInt(params.get("seed"), 10) || 1) >>> 0;
    Math.random = function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  // ---------- Calidad gráfica ----------
  // "low" en modo vídeo (grabación sin GPU) y en equipos flojos; "high" en el resto.
  // Se puede forzar con ?quality=high|low
  TP.quality = (function () {
    var q = params.get("quality");
    if (q === "high" || q === "low") return q;
    if (TP.video) return "low";
    var mem = navigator.deviceMemory, cores = navigator.hardwareConcurrency;
    var smallTouch = ("ontouchstart" in window) && Math.min(screen.width, screen.height) < 420;
    if ((mem && mem <= 4) || (cores && cores <= 4) || smallTouch) return "low";
    return "high";
  })();
  document.documentElement.classList.add("q-" + TP.quality);

  // ---------- Guardado ----------
  TP.load = function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } };
  TP.save = function (k, v) { if (TP.video) return; try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

  // ---------- Bucle de juego ----------
  // fn(dt) recibe segundos. En modo vídeo el grabador avanza fotograma a fotograma (30 fps exactos).
  TP.loop = function (fn) {
    if (TP.video) {
      // __tpFrame(true) avanza la lógica sin dibujar (simulaciones rápidas de la fábrica de vídeos)
      window.__tpFrame = function (fast) { TP.skipRender = !!fast; try { fn(1 / 30); } finally { TP.skipRender = false; } };
      window.__tpReady = true; return;
    }
    var last = performance.now();
    (function tick(now) {
      var dt = Math.min(0.05, (now - last) / 1000); last = now;
      fn(dt);
      requestAnimationFrame(tick);
    })(last);
  };

  // ---------- Monedas ----------
  TP.coins = function () { return TP.load("tp_coins", 0); };
  TP.addCoins = function (n) {
    if (TP.video || !n) return TP.coins();
    var c = TP.coins() + n; TP.save("tp_coins", c);
    if (window.TP_updateCoins) window.TP_updateCoins();
    return c;
  };

  // ---------- Garaje ----------
  TP.CARS = [
    { id: "sol", name: "Sol", color: "#ffd23f", stripe: "#222", price: 0, type: "rally" },
    { id: "fuego", name: "Fuego", color: "#e63946", stripe: "#fff", price: 150, type: "deportivo" },
    { id: "menta", name: "Menta", color: "#06d6a0", stripe: "#073b4c", price: 300, type: "muscle" },
    { id: "cielo", name: "Cielo", color: "#3a86ff", stripe: "#fff", price: 500, type: "gt" },
    { id: "uva", name: "Uva", color: "#8338ec", stripe: "#ffbe0b", price: 800, type: "rally" },
    { id: "noche", name: "Noche", color: "#222831", stripe: "#ff5a36", price: 1200, type: "muscle" },
    { id: "oro", name: "Oro", color: "#d4af37", stripe: "#111", price: 2500, type: "gt" },
    { id: "neon", name: "Neón", color: "#ff2bd6", stripe: "#00f5ff", price: 4000, type: "deportivo" }
  ];
  TP.CAR_TYPES = { deportivo: "Deportivo", muscle: "Muscle car", rally: "Rally", gt: "Gran Turismo" };
  // ---------- Taller: mejoras por coche ----------
  // Rendimiento: 5 niveles; cada nivel cuesta ~2,2 veces el anterior (mejorar un coche entero ≈ 70.000 🪙)
  TP.UPGRADES = {
    perf: {
      motor: { name: "Motor", icon: "⚙️", desc: "Más velocidad punta", base: 600, max: 5 },
      turbo: { name: "Turbo", icon: "🌀", desc: "Más aceleración", base: 500, max: 5 },
      agarre: { name: "Neumáticos", icon: "🛞", desc: "Más agarre y mejor giro", base: 450, max: 5 },
      nitro: { name: "Nitro", icon: "🔥", desc: "Dura más y se recarga antes", base: 550, max: 5 },
      frenos: { name: "Frenos", icon: "🛑", desc: "Frenas en menos metros", base: 350, max: 5 }
    },
    // Estética: cada opción es más cara que la anterior
    look: {
      acabado: { name: "Pintura", icon: "🎨", options: ["Brillo", "Metalizada", "Mate", "Perlada", "Cromada"], prices: [0, 900, 1800, 3600, 9000] },
      llantas: { name: "Llantas", icon: "⭕", options: ["Serie", "Negras", "Doradas", "Rojas", "Cromo"], prices: [0, 700, 1500, 3000, 7000] },
      aleron: { name: "Alerón", icon: "🪽", options: ["De serie", "Labio", "GT", "Carreras"], prices: [0, 800, 2200, 5500] },
      kit: { name: "Carrocería", icon: "🧩", options: ["Serie", "Faldones", "Kit ancho"], prices: [0, 1600, 4800] },
      neon: { name: "Neón", icon: "💡", options: ["Ninguno", "Azul", "Rosa", "Verde", "Dorado"], prices: [0, 1200, 2400, 4000, 8000] },
      vinilo: { name: "Vinilo", icon: "🏁", options: ["Ninguno", "Rayas", "Llamas", "Cuadros"], prices: [0, 1000, 2500, 5000] }
    }
  };
  TP.NEON_COLORS = [null, "#2ec5ff", "#ff2bd6", "#39ff88", "#ffd23f"];
  TP.upgradeCost = function (kind, key, level) {
    var U = TP.UPGRADES[kind][key]; if (!U) return Infinity;
    if (kind === "perf") return Math.round(U.base * Math.pow(2.2, level - 1) / 50) * 50;
    return U.prices[level] || Infinity;
  };
  TP.upgrades = function (carId) { var all = TP.load("tp_upg", {}); return all[carId] || {}; };
  // Compra el siguiente nivel de rendimiento, o una opción estética concreta (level)
  TP.buyUpgrade = function (carId, kind, key, level) {
    var all = TP.load("tp_upg", {}), u = all[carId] || {}, U = TP.UPGRADES[kind][key];
    if (!U || TP.video) return false;
    var owned = u["_own_" + key] || [0];
    if (kind === "perf") { level = (u[key] || 0) + 1; if (level > U.max) return false; }
    else if (owned.indexOf(level) >= 0) { u[key] = level; all[carId] = u; TP.save("tp_upg", all); return true; } // ya comprada: equipar
    var cost = TP.upgradeCost(kind, key, level);
    if (!(cost <= TP.coins())) return false;
    TP.save("tp_coins", TP.coins() - cost);
    u[key] = level; if (kind === "look") { owned.push(level); u["_own_" + key] = owned; }
    all[carId] = u; TP.save("tp_upg", all);
    if (window.TP_updateCoins) window.TP_updateCoins();
    return true;
  };
  // Multiplicadores de rendimiento que usan los juegos
  TP.perfStats = function (u) {
    u = u || {};
    var L = function (k) { return Math.min(5, u[k] || 0); };
    return {
      top: 1 + .045 * L("motor"), accel: 1 + .08 * L("turbo"), grip: 1 + .07 * L("agarre"),
      steer: 1 + .035 * L("agarre"), nitroDrain: 1 - .1 * L("nitro"), nitroGain: 1 + .12 * L("nitro"),
      nitroPush: 1 + .06 * L("nitro"), brake: 1 + .12 * L("frenos")
    };
  };

  TP.owned = function () { return TP.load("tp_owned", ["sol"]); };
  TP.car = function () {
    if (TP.video) return TP.CARS[Math.floor(Math.random() * TP.CARS.length)];
    var id = TP.load("tp_car", "sol");
    return TP.CARS.filter(function (c) { return c.id === id; })[0] || TP.CARS[0];
  };
  TP.buy = function (id) {
    var car = TP.CARS.filter(function (c) { return c.id === id; })[0];
    var own = TP.owned();
    if (!car || own.indexOf(id) >= 0 || TP.coins() < car.price) return false;
    TP.save("tp_coins", TP.coins() - car.price);
    own.push(id); TP.save("tp_owned", own); TP.save("tp_car", id);
    if (window.TP_updateCoins) window.TP_updateCoins();
    return true;
  };
  TP.select = function (id) { if (TP.owned().indexOf(id) >= 0) TP.save("tp_car", id); };

  // ---------- Sonido (sintetizado, sin archivos) ----------
  var A = (TP.audio = { ctx: null, muted: TP.load("tp_muted", false) });
  A.init = function () {
    if (A.ctx || TP.video) return;
    try { A.ctx = new (window.AudioContext || window.webkitAudioContext)(); A.master = A.ctx.createGain(); A.master.gain.value = A.muted ? 0 : 0.5; A.master.connect(A.ctx.destination); } catch (e) {}
  };
  A.setMuted = function (m) { A.muted = m; TP.save("tp_muted", m); if (A.master) A.master.gain.value = m ? 0 : 0.5; };
  A.beep = function (freq, dur, type, vol, slideTo) {
    if (!A.ctx) return;
    var t = A.ctx.currentTime, o = A.ctx.createOscillator(), g = A.ctx.createGain();
    o.type = type || "square"; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol || 0.2, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(A.master); o.start(t); o.stop(t + dur);
  };
  A.noise = function (dur, vol) {
    if (!A.ctx) return;
    var n = Math.floor(A.ctx.sampleRate * dur), b = A.ctx.createBuffer(1, n, A.ctx.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    var s = A.ctx.createBufferSource(), g = A.ctx.createGain(); g.gain.value = vol || 0.4;
    s.buffer = b; s.connect(g); g.connect(A.master); s.start();
  };
  A.coin = function () { A.beep(880, 0.08, "square", 0.15); setTimeout(function () { A.beep(1320, 0.12, "square", 0.15); }, 70); };
  A.crash = function () { A.noise(0.6, 0.6); A.beep(160, 0.5, "sawtooth", 0.3, 40); };
  A.engine = {
    o: null, g: null,
    start: function () {
      if (!A.ctx || this.o) return;
      this.o = A.ctx.createOscillator(); this.g = A.ctx.createGain(); var f = A.ctx.createBiquadFilter();
      this.o.type = "sawtooth"; f.type = "lowpass"; f.frequency.value = 700; this.g.gain.value = 0.06;
      this.o.connect(f); f.connect(this.g); this.g.connect(A.master); this.o.start();
    },
    set: function (x) { if (this.o) this.o.frequency.setTargetAtTime(55 + x * 160, A.ctx.currentTime, 0.05); },
    stop: function () { if (this.o) { try { this.o.stop(); } catch (e) {} this.o = null; } }
  };
  A.skid = { g: null, s: null,
    set: function (on) {
      if (!A.ctx) return;
      if (!this.s) {
        var n = A.ctx.sampleRate, b = A.ctx.createBuffer(1, n, n), d = b.getChannelData(0);
        for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
        this.s = A.ctx.createBufferSource(); this.s.buffer = b; this.s.loop = true;
        var f = A.ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 1800; f.Q.value = 2;
        this.g = A.ctx.createGain(); this.g.gain.value = 0;
        this.s.connect(f); f.connect(this.g); this.g.connect(A.master); this.s.start();
      }
      this.g.gain.setTargetAtTime(on ? 0.12 : 0, A.ctx.currentTime, 0.05);
    }
  };
  TP.muteButton = function (btn) {
    var paint = function () { btn.textContent = A.muted ? "🔇" : "🔊"; };
    paint();
    btn.addEventListener("click", function () { A.setMuted(!A.muted); paint(); });
  };

  // ---------- Partículas y textos flotantes (canvas 2D) ----------
  TP.Particles = function () { this.p = []; };
  TP.Particles.prototype.emit = function (x, y, n, color, speed, life, size) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, s = (0.3 + Math.random()) * (speed || 120);
      this.p.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: life || 0.6, max: life || 0.6, color: color, size: size || 4 });
    }
  };
  TP.Particles.prototype.text = function (x, y, txt, color) {
    this.p.push({ x: x, y: y, vx: 0, vy: -60, life: 1, max: 1, txt: txt, color: color || "#ffd23f" });
  };
  TP.Particles.prototype.update = function (dt) {
    this.p = this.p.filter(function (q) { q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.96; q.vy *= 0.96; q.life -= dt; return q.life > 0; });
  };
  TP.Particles.prototype.draw = function (ctx) {
    this.p.forEach(function (q) {
      ctx.globalAlpha = Math.max(0, q.life / q.max);
      if (q.txt) {
        ctx.font = "bold 22px system-ui,sans-serif"; ctx.textAlign = "center";
        ctx.lineWidth = 4; ctx.strokeStyle = "rgba(0,0,0,.6)"; ctx.strokeText(q.txt, q.x, q.y);
        ctx.fillStyle = q.color; ctx.fillText(q.txt, q.x, q.y);
      } else { ctx.fillStyle = q.color; ctx.fillRect(q.x - q.size / 2, q.y - q.size / 2, q.size, q.size); }
    });
    ctx.globalAlpha = 1;
  };

  // ---------- Avisos ----------
  TP.toast = function (msg) {
    if (TP.video) return;
    var t = document.createElement("div"); t.className = "toast"; t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function () { t.classList.add("out"); }, 2600);
    setTimeout(function () { t.remove(); }, 3200);
  };

  // ---------- Reto diario ----------
  var GAMES = { rally3d: "Rally 3D · Valle", rally3d_bahia: "Rally 3D · Bahía", autopista: "Autopista Infinita", derrape: "Derrape Oval" };
  TP.GAMES = GAMES;
  var CHALLENGES = [
    { game: "autopista", type: "min", target: 1500, text: "Consigue 1.500 puntos en Autopista Infinita" },
    { game: "derrape", type: "max", target: 24, text: "Termina Derrape Oval en menos de 24 s" },
    { game: "rally3d", type: "pos", target: 1, text: "Gana una carrera de Rally 3D" },
    { game: "autopista", type: "min", target: 3000, text: "Consigue 3.000 puntos en Autopista Infinita" },
    { game: "derrape", type: "max", target: 19, text: "Termina Derrape Oval en menos de 19 s" },
    { game: "rally3d", type: "pos", target: 2, text: "Acaba en el podio (top 2) en Rally 3D" },
    { game: "autopista", type: "min", target: 5000, text: "Consigue 5.000 puntos en Autopista Infinita" }
  ];
  function dayKey() { var d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
  TP.daily = {
    reward: 250,
    today: function () {
      var d = new Date(), n = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
      return CHALLENGES[n % CHALLENGES.length];
    },
    done: function () { return TP.load("tp_daily_done", "") === dayKey(); },
    report: function (game, value) {
      if (TP.video || TP.daily.done()) return false;
      var c = TP.daily.today(); if (c.game !== game) return false;
      var ok = c.type === "min" ? value >= c.target : value <= c.target;
      if (ok) { TP.save("tp_daily_done", dayKey()); TP.addCoins(TP.daily.reward); TP.toast("🎯 ¡Reto diario completado! +" + TP.daily.reward + " monedas"); }
      return ok;
    }
  };

  // ---------- Ranking (Supabase o local) ----------
  var LOWER = { derrape: true, rally3d: true, rally3d_bahia: true };
  TP.board = {
    online: !!(C.supabaseUrl && C.supabaseAnonKey),
    lowerBetter: function (g) { return !!LOWER[g]; },
    top: function (game, limit) {
      limit = limit || 10;
      if (TP.board.online) {
        var u = C.supabaseUrl.replace(/\/$/, "") + "/rest/v1/scores?select=name,score,created_at&game=eq." + encodeURIComponent(game) +
          "&order=score." + (LOWER[game] ? "asc" : "desc") + "&limit=" + limit;
        return fetch(u, { headers: { apikey: C.supabaseAnonKey, Authorization: "Bearer " + C.supabaseAnonKey } })
          .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
          .catch(function () { return TP.board.local(game).slice(0, limit); });
      }
      return Promise.resolve(TP.board.local(game).slice(0, limit));
    },
    local: function (game) { return TP.load("tp_board_" + game, []); },
    submit: function (game, name, score) {
      name = String(name || "").trim().slice(0, 16);
      if (name.length < 2 || TP.video) return Promise.resolve(false);
      TP.save("tp_name", name);
      var l = TP.board.local(game); l.push({ name: name, score: score, created_at: new Date().toISOString() });
      l.sort(function (a, b) { return LOWER[game] ? a.score - b.score : b.score - a.score; });
      TP.save("tp_board_" + game, l.slice(0, 20));
      if (!TP.board.online) return Promise.resolve(true);
      return fetch(C.supabaseUrl.replace(/\/$/, "") + "/rest/v1/scores", {
        method: "POST",
        headers: { apikey: C.supabaseAnonKey, Authorization: "Bearer " + C.supabaseAnonKey, "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify({ game: game, name: name, score: score })
      }).then(function (r) { return r.ok; }).catch(function () { return false; });
    },
    fmt: function (game, s) { return LOWER[game] ? Number(s).toFixed(2) + " s" : String(Math.round(s)); }
  };

  // Lista de ranking en un elemento <ol>
  TP.renderBoard = function (ol, game, limit, highlight) {
    ol.innerHTML = "<li class='muted'>Cargando…</li>";
    TP.board.top(game, limit).then(function (rows) {
      ol.innerHTML = "";
      if (!rows.length) { ol.innerHTML = "<li class='muted'>Aún no hay marcas. ¡Sé el primero!</li>"; return; }
      rows.forEach(function (r) {
        var li = document.createElement("li"), n = document.createElement("span"), s = document.createElement("b");
        n.textContent = r.name; s.textContent = TP.board.fmt(game, r.score);
        if (highlight && r.name === highlight.name && Number(r.score) === Number(highlight.score)) li.className = "me";
        li.appendChild(n); li.appendChild(s); ol.appendChild(li);
      });
    });
  };

  // Formulario "guardar en el ranking" para la pantalla de fin de partida
  TP.rankForm = function (box, game, score) {
    if (TP.video) { box.innerHTML = ""; return; }
    box.innerHTML = "<form class='rankform'><input maxlength='16' placeholder='Tu nombre' required><button class='btn small'>Guardar</button></form><ol class='board'></ol>";
    var form = box.querySelector("form"), input = form.querySelector("input"), ol = box.querySelector("ol");
    input.value = TP.load("tp_name", "");
    TP.renderBoard(ol, game, 5);
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var name = input.value;
      form.querySelector("button").disabled = true;
      TP.board.submit(game, name, score).then(function () {
        form.innerHTML = "<p class='muted'>✅ Guardado" + (TP.board.online ? " en el ranking mundial" : "") + "</p>";
        TP.renderBoard(ol, game, 5, { name: name.trim(), score: score });
      });
    });
  };

  // ---------- Recompensa de monedas al terminar ----------
  TP.reward = function (n, el) {
    if (TP.video || n <= 0) { if (el) el.textContent = ""; return; }
    TP.addCoins(n);
    if (el) el.textContent = "+" + n + " 🪙 (total: " + TP.coins() + ")";
  };

  // Desbloquear el audio con la primera interacción
  ["pointerdown", "keydown"].forEach(function (ev) { addEventListener(ev, function () { A.init(); if (A.ctx && A.ctx.state === "suspended") A.ctx.resume(); }, { once: false, passive: true }); });

  TP.share = function (text) {
    var url = location.origin + location.pathname;
    if (navigator.share) navigator.share({ title: document.title, text: text, url: url }).catch(function () {});
    else if (navigator.clipboard) { navigator.clipboard.writeText(text + " " + url); TP.toast("¡Enlace copiado! Pégalo donde quieras."); }
  };
})();
