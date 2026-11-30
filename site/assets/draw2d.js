// Dibujo 2D compartido por Autopista y Derrape: coches con volumen, asfalto,
// árboles, farolas, viñeta. Todo procedural (sin imágenes).
(function () {
  var D = (window.TPDraw = {});
  var STATS = { spriteHits: 0, spriteMisses: 0, vignettes: 0 };
  D.stats = function () { return { spriteHits: STATS.spriteHits, spriteMisses: STATS.spriteMisses, vignettes: STATS.vignettes }; };
  var LOW = window.TP && window.TP.quality === "low";
  // Caché de dibujos: se pintan una vez en un lienzo aparte y luego solo se copian (mucho más rápido)
  var sprites = {}, SS = Math.min(2, window.devicePixelRatio || 1) || 1;
  if (window.TP && window.TP.video) SS = 2;
  function sprite(key, w, h, paint) {
    var c = sprites[key];
    if (c) { STATS.spriteHits++; return c; }
    STATS.spriteMisses++;
    c = document.createElement("canvas"); c.width = Math.ceil(w * SS); c.height = Math.ceil(h * SS);
    var x = c.getContext("2d"); x.scale(SS, SS); paint(x); sprites[key] = c; return c;
  }

  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath(); ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  D.rr = rr;

  // Aclara (+) u oscurece (-) un color #rrggbb
  function shade(hex, k) {
    var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    var t = k < 0 ? 0 : 255, p = Math.abs(k);
    return "rgb(" + Math.round(r + (t - r) * p) + "," + Math.round(g + (t - g) * p) + "," + Math.round(b + (t - b) * p) + ")";
  }
  D.shade = shade;

  // Hash determinista (no usa Math.random → no rompe la semilla de los vídeos)
  D.hash = function (i) { var x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  // Coche visto desde arriba. (x, y) = centro superior; mira hacia arriba.
  // opts: { mine: bool (faros encendidos), angle: radianes (0 = arriba), lights: bool }
  D.car = function (ctx, x, y, w, h, color, stripe, opts) {
    opts = opts || {};
    ctx.save();
    if (opts.angle) { ctx.translate(x, y + h / 2); ctx.rotate(opts.angle); ctx.translate(-x, -(y + h / 2)); }
    // Haz de luz de los faros (en vivo, es transparente y barato)
    if (opts.mine && !LOW) {
      var lg = ctx.createLinearGradient(0, y, 0, y - h * 2);
      lg.addColorStop(0, "rgba(255,248,200,.28)"); lg.addColorStop(1, "rgba(255,248,200,0)");
      ctx.fillStyle = lg; ctx.beginPath(); ctx.moveTo(x - w * .4, y + 2); ctx.lineTo(x + w * .4, y + 2);
      ctx.lineTo(x + w * 1.1, y - h * 2); ctx.lineTo(x - w * 1.1, y - h * 2); ctx.fill();
    }
    var top = w * .45, SWd = h * 1.4, SHt = h * 1.2 + top, type = opts.type || "gt";
    var spr = sprite(["car", w, h, color, stripe, !!opts.mine, !!opts.brake, type].join("|"), SWd, SHt, function (c) {
      paintCar(c, SWd / 2, top, w, h, color, stripe, opts, type);
    });
    ctx.drawImage(spr, x - SWd / 2, y - top, SWd, SHt);
    ctx.restore();
  };

  // Proporciones de cada tipo de coche (vistos desde arriba)
  //  t: estrechamiento del morro · t2: de la zaga · cr: redondeo · cab: [inicio, largo] de la cabina
  var TYPES = {
    deportivo: { t: .17, t2: .05, cr: .2, cab: [.36, .34], wide: 1.04 },
    muscle:    { t: .03, t2: .03, cr: .09, cab: [.43, .33], wide: 1.06 },
    rally:     { t: .06, t2: .03, cr: .15, cab: [.25, .52], wide: .96 },
    gt:        { t: .11, t2: .09, cr: .22, cab: [.33, .42], wide: 1 }
  };
  D.TYPES = Object.keys(TYPES);

  function bodyPath(ctx, L, y, w, h, P) {
    var t = w * P.t, t2 = w * P.t2, cr = w * P.cr;
    ctx.beginPath();
    ctx.moveTo(L + t + cr, y); ctx.lineTo(L + w - t - cr, y);
    ctx.quadraticCurveTo(L + w - t, y, L + w - t * .4, y + cr);
    ctx.lineTo(L + w, y + h * .32); ctx.lineTo(L + w, y + h - cr);
    ctx.quadraticCurveTo(L + w, y + h, L + w - t2 - cr, y + h);
    ctx.lineTo(L + t2 + cr, y + h);
    ctx.quadraticCurveTo(L, y + h, L, y + h - cr);
    ctx.lineTo(L, y + h * .32); ctx.lineTo(L + t * .4, y + cr);
    ctx.quadraticCurveTo(L + t, y, L + t + cr, y); ctx.closePath();
  }

  function paintCar(ctx, x, y, w0, h, color, stripe, opts, type) {
    var P = TYPES[type] || TYPES.gt, w = w0 * P.wide, L = x - w / 2, cx = x;
    // Sombra suave
    var sg = ctx.createRadialGradient(cx + 3, y + h / 2 + 5, 2, cx + 3, y + h / 2 + 5, h * .62);
    sg.addColorStop(0, "rgba(0,0,0,.45)"); sg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = sg; ctx.fillRect(cx - h * .7, y - h * .1, h * 1.4, h * 1.3);
    // Ruedas (las traseras del deportivo y el muscle, más anchas)
    ctx.fillStyle = "#0d0d0d";
    var ww = w * .17, wh = h * .22, wr = (type === "deportivo" || type === "muscle") ? 1.25 : 1;
    [[L - ww * .45, y + h * .13, 1], [L + w - ww * .55, y + h * .13, 1], [L - ww * .45 * wr, y + h * .66, wr], [L + w - ww * .55, y + h * .66, wr]]
      .forEach(function (p) { rr(ctx, p[0], p[1], ww * p[2], wh, 2); ctx.fill(); });
    // Carrocería con volumen
    var bg = ctx.createLinearGradient(L, 0, L + w, 0);
    bg.addColorStop(0, shade(color, -.35)); bg.addColorStop(.22, shade(color, .12)); bg.addColorStop(.5, shade(color, .28));
    bg.addColorStop(.78, shade(color, .05)); bg.addColorStop(1, shade(color, -.4));
    ctx.fillStyle = bg; bodyPath(ctx, L, y, w, h, P); ctx.fill();
    var lgv = ctx.createLinearGradient(0, y, 0, y + h);
    lgv.addColorStop(0, "rgba(0,0,0,.18)"); lgv.addColorStop(.15, "rgba(0,0,0,0)"); lgv.addColorStop(.85, "rgba(0,0,0,0)"); lgv.addColorStop(1, "rgba(0,0,0,.22)");
    ctx.fillStyle = lgv; bodyPath(ctx, L, y, w, h, P); ctx.fill();
    // Franjas: doble en el muscle, sencilla en el resto
    if (stripe) {
      ctx.fillStyle = stripe; ctx.globalAlpha = .9;
      if (type === "muscle") { ctx.fillRect(cx - w * .19, y + 2, w * .12, h - 4); ctx.fillRect(cx + w * .07, y + 2, w * .12, h - 4); }
      else ctx.fillRect(cx - w * .11, y + 2, w * .22, h - 4);
      ctx.globalAlpha = 1;
    }
    // Detalles por tipo
    if (type === "muscle") { ctx.fillStyle = "#151515"; rr(ctx, cx - w * .14, y + h * .14, w * .28, h * .12, 3); ctx.fill(); ctx.fillStyle = "rgba(255,255,255,.18)"; ctx.fillRect(cx - w * .1, y + h * .16, w * .2, h * .02); }
    if (type === "deportivo") { ctx.fillStyle = "#151515"; rr(ctx, L + 1, y + h * .62, w * .1, h * .14, 2); ctx.fill(); rr(ctx, L + w - w * .1 - 1, y + h * .62, w * .1, h * .14, 2); ctx.fill();
      ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.fillRect(cx - w * .3, y + h * .76, w * .6, h * .03); ctx.fillRect(cx - w * .3, y + h * .81, w * .6, h * .03); }
    if (type === "rally") { ctx.fillStyle = "#fffbe0"; [-.27, -.09, .09, .27].forEach(function (k) { ctx.beginPath(); ctx.arc(cx + w * k, y + h * .08, w * .065, 0, 7); ctx.fill(); });
      ctx.fillStyle = "#111"; ctx.fillRect(L - 2, y + h * .9, w * .14, h * .04); ctx.fillRect(L + w - w * .14 + 2, y + h * .9, w * .14, h * .04); }
    // Cabina: parabrisas, techo, luneta
    var gy = y + h * P.cab[0], gh = h * P.cab[1];
    var glass = ctx.createLinearGradient(0, gy, 0, gy + gh);
    glass.addColorStop(0, "#9fd3ff"); glass.addColorStop(.25, "#203a55"); glass.addColorStop(.75, "#203a55"); glass.addColorStop(1, "#6fa8d8");
    var gw = type === "deportivo" ? .62 : .72;
    ctx.fillStyle = glass; rr(ctx, cx - w * gw / 2, gy, w * gw, gh, w * .16); ctx.fill();
    var roof = ctx.createLinearGradient(L, 0, L + w, 0);
    roof.addColorStop(0, shade(color, -.2)); roof.addColorStop(.5, shade(color, .25)); roof.addColorStop(1, shade(color, -.25));
    ctx.fillStyle = roof; rr(ctx, cx - w * (gw - .08) / 2, gy + gh * .24, w * (gw - .08), gh * .52, w * .1); ctx.fill();
    if (stripe && type !== "muscle") { ctx.fillStyle = stripe; ctx.fillRect(cx - w * .11, gy + gh * .24, w * .22, gh * .52); }
    if (type === "rally") { ctx.fillStyle = "#151515"; rr(ctx, cx - w * .1, gy + gh * .3, w * .2, gh * .12, 2); ctx.fill(); }
    ctx.fillStyle = "rgba(255,255,255,.35)"; rr(ctx, cx - w * gw / 2 + w * .1, gy + gh * .28, w * .1, gh * .4, 3); ctx.fill();
    // Alerones
    if (type === "rally" || type === "deportivo") {
      var wy = y + h * (type === "rally" ? .84 : .9), wext = type === "rally" ? 1.08 : .98;
      ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.fillRect(cx - w * wext / 2 + 2, wy + 3, w * wext, h * .07);
      ctx.fillStyle = shade(color, -.15); rr(ctx, cx - w * wext / 2, wy, w * wext, h * .07, 2); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.25)"; ctx.fillRect(cx - w * wext / 2 + 2, wy + 1, w * wext - 4, h * .015);
    }
    if (type === "gt") { ctx.fillStyle = shade(color, -.3); ctx.fillRect(cx - w * .36, y + h * .955, w * .72, h * .025); }
    // Faros y pilotos (el deportivo los lleva más finos)
    var fh = type === "deportivo" ? h * .035 : h * .05, fx = P.t * .7;
    ctx.fillStyle = "#fffbe0"; rr(ctx, L + w * (.06 + fx), y + 1 + w * P.t * .3, w * .22, fh, 2); ctx.fill(); rr(ctx, L + w * (.72 - fx), y + 1 + w * P.t * .3, w * .22, fh, 2); ctx.fill();
    ctx.fillStyle = opts.brake ? "#ff2020" : "#c81e1e"; rr(ctx, L + w * .08, y + h - h * .05 - 1, w * .22, h * .05, 2); ctx.fill(); rr(ctx, L + w * .7, y + h - h * .05 - 1, w * .22, h * .05, 2); ctx.fill();
    if (opts.mine) {
      [L + w * .19, L + w * .81].forEach(function (hx) {
        var hg = ctx.createRadialGradient(hx, y, 0, hx, y, w * .45);
        hg.addColorStop(0, "rgba(255,250,210,.9)"); hg.addColorStop(1, "rgba(255,250,210,0)");
        ctx.fillStyle = hg; ctx.fillRect(hx - w * .45, y - w * .45, w * .9, w * .9);
      });
    }
    // Retrovisores
    ctx.fillStyle = shade(color, -.3); ctx.fillRect(L - 3, gy + 2, 4, 5); ctx.fillRect(L + w - 1, gy + 2, 4, 5);
  }

  // Patrón de asfalto (se genera una vez)
  var asphalt = null;
  D.asphaltPattern = function (ctx) {
    if (!asphalt) {
      asphalt = document.createElement("canvas"); asphalt.width = asphalt.height = 128;
      var a = asphalt.getContext("2d"); a.fillStyle = "#3b3f46"; a.fillRect(0, 0, 128, 128);
      for (var i = 0; i < 1400; i++) {
        var v = D.hash(i) , s = D.hash(i + 5000) < .5 ? 0 : 255;
        a.fillStyle = "rgba(" + s + "," + s + "," + s + "," + (0.03 + v * .05) + ")";
        a.fillRect(D.hash(i + 1) * 128, D.hash(i + 2) * 128, 1 + v * 2, 1 + v * 2);
      }
      // grietas suaves
      a.strokeStyle = "rgba(0,0,0,.18)"; a.lineWidth = 1;
      for (var k = 0; k < 4; k++) { a.beginPath(); var x0 = D.hash(k + 90) * 128, y0 = D.hash(k + 91) * 128; a.moveTo(x0, y0); for (var j = 0; j < 4; j++) { x0 += (D.hash(k * 9 + j) - .5) * 30; y0 += D.hash(k * 7 + j) * 20; a.lineTo(x0, y0); } a.stroke(); }
    }
    return ctx.createPattern(asphalt, "repeat");
  };

  // Árbol visto desde arriba
  D.tree = function (ctx, x, y, r, hue) {
    r = Math.round(r); var hq = hue == null ? 120 : Math.round(hue / 5) * 5, size = r * 3.2;
    var spr = sprite("tree|" + r + "|" + hq, size, size, function (c) { paintTree(c, size * .42, size * .42, r, hq); });
    ctx.drawImage(spr, x - size * .42, y - size * .42, size, size);
  };
  function paintTree(ctx, x, y, r, hue) {
    var sg = ctx.createRadialGradient(x + r * .35, y + r * .35, r * .2, x + r * .35, y + r * .35, r * 1.1);
    sg.addColorStop(0, "rgba(0,0,0,.4)"); sg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(x + r * .35, y + r * .35, r * 1.1, 0, 7); ctx.fill();
    var h = hue == null ? 120 : hue;
    var g = ctx.createRadialGradient(x - r * .35, y - r * .35, r * .1, x, y, r);
    g.addColorStop(0, "hsl(" + h + ",45%,48%)"); g.addColorStop(.6, "hsl(" + h + ",50%,30%)"); g.addColorStop(1, "hsl(" + h + ",55%,20%)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.fillStyle = "hsla(" + h + ",50%,55%,.35)";
    ctx.beginPath(); ctx.arc(x - r * .3, y - r * .25, r * .35, 0, 7); ctx.fill();
  }

  // Farola vista desde arriba. dir: 1 = brazo hacia la derecha, -1 = hacia la izquierda
  D.lamp = function (ctx, x, y, dir) {
    dir = dir || 1;
    var spr = sprite("lamp|" + dir + "|" + LOW, 100, 72, function (c) { paintLamp(c, 50, 36, dir); });
    ctx.drawImage(spr, x - 50, y - 36, 100, 72);
  };
  function paintLamp(ctx, x, y, dir) {
    var lx = x + dir * 22;
    if (!LOW) {
      var glow = ctx.createRadialGradient(lx, y, 0, lx, y, 34);
      glow.addColorStop(0, "rgba(255,230,160,.35)"); glow.addColorStop(1, "rgba(255,230,160,0)");
      ctx.fillStyle = glow; ctx.fillRect(lx - 34, y - 34, 68, 68);
    }
    ctx.strokeStyle = "#555b63"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(lx, y); ctx.stroke();
    ctx.fillStyle = "#2a2e33"; ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fill();
    ctx.fillStyle = "#fff3c4"; ctx.fillRect(lx - 4, y - 2, 8, 4);
  }

  // Viñeta (bordes oscurecidos) precalculada
  var vig = {};
  D.vignette = function (ctx, w, h, strength) {
    if (LOW) return;
    STATS.vignettes++;
    var key = w + "x" + h;
    if (!vig[key]) {
      var c = document.createElement("canvas"); c.width = w; c.height = h; var v = c.getContext("2d");
      var g = v.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .35, w / 2, h / 2, Math.max(w, h) * .75);
      g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,1)");
      v.fillStyle = g; v.fillRect(0, 0, w, h); vig[key] = c;
    }
    ctx.globalAlpha = strength == null ? .45 : strength; ctx.drawImage(vig[key], 0, 0, w, h); ctx.globalAlpha = 1;
  };
})();
