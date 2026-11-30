// Modelos 3D de los coches (compartido por Rally 3D y el garaje).
// Uso: const { makeCar, makeCockpit, CAR_TYPES } = createCars(THREE, { HQ, canvasTex });
export function createCars(THREE, { HQ, canvasTex }) {
  const blobTex = canvasTex(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 4, 32, 32, 31); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
  const neonTex = canvasTex(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.5, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
  const profileShape = (pts) => { const sh = new THREE.Shape(); pts.forEach(([x, y], i) => i ? sh.lineTo(x, y) : sh.moveTo(x, y)); sh.closePath(); return sh; };
  // Perfiles laterales (z, y). Índices: 0 bajo trasero · 1 bajo delantero · 2-3 morro · 4 base del parabrisas ·
  // 5-6 techo · 7 base de la luneta · 8-9 zaga
  const CAR3D = {
    rally: { pts: [[-2.0, .32], [2.0, .32], [2.15, .55], [2.1, .85], [1.2, 1.0], [.5, 1.55], [-1.6, 1.6], [-1.95, 1.2], [-2.08, .9], [-2.1, .55]],
      glass: [[1.15, 1.03], [.48, 1.5], [-1.55, 1.55], [-1.9, 1.2]], wz: [1.35, -1.32], wing: { w: 2.3, y: 1.86, z: -1.72, d: .6, post: .3 } },
    muscle: { pts: [[-2.35, .32], [2.35, .32], [2.42, .6], [2.38, .95], [.55, 1.05], [-.15, 1.5], [-1.35, 1.5], [-1.85, 1.1], [-2.4, 1.0], [-2.45, .6]],
      glass: [[.5, 1.08], [-.12, 1.45], [-1.3, 1.45], [-1.78, 1.12]], wz: [1.62, -1.55], wing: { w: 2.05, y: 1.17, z: -2.42, d: .3, post: 0 } },
    deportivo: { pts: [[-2.2, .28], [2.2, .28], [2.4, .45], [2.3, .62], [.9, .85], [.0, 1.25], [-.9, 1.27], [-2.0, .95], [-2.3, .9], [-2.32, .5]],
      glass: [[.85, .88], [0, 1.2], [-.85, 1.22], [-1.85, .97]], wz: [1.48, -1.45], wing: { w: 2.3, y: 1.36, z: -2.08, d: .55, post: .28 } },
    gt: { pts: [[-2.2, .3], [2.15, .3], [2.3, .55], [2.25, .78], [1.05, .98], [.25, 1.42], [-1.15, 1.45], [-1.8, 1.02], [-2.28, .98], [-2.3, .55]],
      glass: [[.98, 1.0], [.24, 1.37], [-1.1, 1.4], [-1.68, 1.03]], wz: [1.42, -1.45], wing: { w: 2.0, y: 1.13, z: -2.32, d: .25, post: 0 } }
  };
  const CAR_TYPES = Object.keys(CAR3D);
  const GEO = {}; const geo = (k, f) => GEO[k] || (GEO[k] = f());
  const bodyGeoFor = (type) => geo('body-' + type, () => { const g = new THREE.ExtrudeGeometry(profileShape(CAR3D[type].pts), { depth: 1.96, bevelEnabled: true, bevelThickness: .14, bevelSize: .12, bevelSegments: HQ ? 4 : 2, curveSegments: 4 }); g.translate(0, 0, -.98); g.rotateY(-Math.PI / 2); g.computeVertexNormals(); return g; });
  const glassGeoFor = (type) => geo('glass-' + type, () => { const g = new THREE.ExtrudeGeometry(profileShape(CAR3D[type].glass), { depth: 2.3, bevelEnabled: false }); g.translate(0, 0, -1.15); g.rotateY(-Math.PI / 2); return g; });
  const box = (w, h, d) => geo('box' + w + '|' + h + '|' + d, () => new THREE.BoxGeometry(w, h, d));
  const wheelGeo = { tyre: new THREE.CylinderGeometry(.48, .48, .42, HQ ? 24 : 14), rim: new THREE.CylinderGeometry(.3, .3, .44, HQ ? 16 : 10), spoke: new THREE.BoxGeometry(.47, .09, .56) };
  const MAT = {
    glass: new THREE.MeshStandardMaterial({ color: '#0d1620', metalness: .9, roughness: .08, envMapIntensity: 1.4 }),
    black: new THREE.MeshStandardMaterial({ color: '#121212', roughness: .85 }),
    carbon: new THREE.MeshStandardMaterial({ color: '#1c1c1f', metalness: .5, roughness: .35 }),
    head: new THREE.MeshStandardMaterial({ color: '#fffbe0', emissive: '#fff3b0', emissiveIntensity: 2 }),
    tail: new THREE.MeshStandardMaterial({ color: '#ff2a2a', emissive: '#ff1010', emissiveIntensity: 1.5 })
  };
  const RIMS = [['#7d8590', .9, .3], ['#1a1a1a', .4, .6], ['#d4af37', 1, .25], ['#d62828', .5, .35], ['#eef3f8', 1, .05]];
  const numberTex = (n, stripe) => canvasTex(128, 128, (c) => { c.fillStyle = '#fff'; c.beginPath(); c.arc(64, 64, 58, 0, 7); c.fill(); c.lineWidth = 8; c.strokeStyle = stripe; c.stroke(); c.fillStyle = '#111'; c.font = '900 76px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n, 64, 68); });
  const vinylTex = (kind, color) => canvasTex(512, 64, (c, w, h) => {
    c.clearRect(0, 0, w, h); c.fillStyle = color;
    if (kind === 1) { c.fillRect(0, 10, w, 10); c.fillRect(0, 30, w, 5); }
    else if (kind === 2) { for (let i = 0; i < 7; i++) { const x = 150 + i * 46; c.beginPath(); c.moveTo(0, 18 + i % 2 * 4); c.quadraticCurveTo(x * .6, 4 + i * 3, x, 30); c.quadraticCurveTo(x * .6, 50 - i * 2, 0, 46); c.fill(); } }
    else if (kind === 3) { for (let x = 0; x < w * .7; x += 16) for (let y = 8; y < 56; y += 16) if (((x + y) / 16) % 2 < 1) c.fillRect(x, y, 16, 16); }
  });

  function paintMaterial(color, finish) {
    const col = new THREE.Color(color);
    if (finish === 4) { col.lerp(new THREE.Color('#ffffff'), .35); return new THREE.MeshStandardMaterial({ color: col, metalness: 1, roughness: .06, envMapIntensity: 1.6 }); }
    if (finish === 2) return new THREE.MeshStandardMaterial({ color: col, metalness: 0, roughness: .82 });
    if (!HQ) return new THREE.MeshStandardMaterial({ color: col, metalness: finish === 1 ? .6 : .1, roughness: finish === 1 ? .28 : .4 });
    const p = { color: col, metalness: .08, roughness: .38, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: .9 };
    if (finish === 1) Object.assign(p, { metalness: .65, roughness: .25 });
    if (finish === 3) Object.assign(p, { metalness: .3, roughness: .2, iridescence: 1, iridescenceIOR: 1.6, iridescenceThicknessRange: [200, 600] });
    return new THREE.MeshPhysicalMaterial(p);
  }

  // look: { acabado, llantas, aleron, kit, neon, vinilo } (índices de las opciones del taller); neonColors: tabla de colores
  function makeCar(color, stripe, num, type, look = {}, neonColors = []) {
    type = CAR3D[type] ? type : 'gt'; const T3 = CAR3D[type], p = T3.pts;
    const g = new THREE.Group(), own = [];
    const paint = paintMaterial(color, look.acabado || 0); own.push(paint);
    const stripeM = new THREE.MeshStandardMaterial({ color: stripe, metalness: .3, roughness: .4 }); own.push(stripeM);
    const add = (gg, mat, x = 0, y = 0, z = 0, parent = g) => { const m = new THREE.Mesh(gg, mat); m.position.set(x, y, z); m.castShadow = HQ; parent.add(m); return m; };
    const body = add(bodyGeoFor(type), paint), glass = add(glassGeoFor(type), MAT.glass);
    const noseZ = Math.max(...p.map((q) => q[0])) + .12, tailZ = Math.min(...p.map((q) => q[0])) - .12;
    // franjas sobre capó y techo
    const strip = (a, b, wd, dx = 0) => { const len = Math.hypot(a[0] - b[0], a[1] - b[1]), m = add(box(wd, .03, len), stripeM, dx, (a[1] + b[1]) / 2 + .15, (a[0] + b[0]) / 2); m.rotation.x = Math.atan2(b[1] - a[1], a[0] - b[0]); return m; };
    if (type === 'muscle') { strip(p[3], p[4], .22, -.2); strip(p[3], p[4], .22, .2); strip(p[5], p[6], .22, -.2); strip(p[5], p[6], .22, .2); }
    else { strip(p[3], p[4], .42); strip(p[5], p[6], .42); }
    // vinilo en los laterales
    if (look.vinilo) { const vm = new THREE.MeshBasicMaterial({ map: vinylTex(look.vinilo, stripe), transparent: true, depthWrite: false }); own.push(vm, vm.map);
      [-1, 1].forEach((sd) => { const q = add(geo('vinyl', () => new THREE.PlaneGeometry(3.8, .48)), vm, sd * 1.128, .55, 0); q.rotation.y = sd * Math.PI / 2; q.castShadow = false; }); }
    // dorsal con número
    const nm = new THREE.MeshBasicMaterial({ map: numberTex(num, stripe), transparent: true }); own.push(nm, nm.map);
    const doorZ = (p[4][0] + p[7][0]) / 2;
    [-1, 1].forEach((sd) => { const q = add(geo('num', () => new THREE.PlaneGeometry(.72, .72)), nm, sd * 1.135, .66, doorZ); q.rotation.y = sd * Math.PI / 2; q.castShadow = false; });
    // alerón: el de serie del tipo, o el comprado en el taller
    const tailTop = p[8][1] + .14;
    const wings = [T3.wing, { w: 2.0, y: tailTop + .05, z: tailZ + .15, d: .3, post: 0 }, { w: 2.25, y: tailTop + .38, z: tailZ + .3, d: .5, post: .32 }, { w: 2.45, y: tailTop + .72, z: tailZ + .35, d: .62, post: .66, plates: true }];
    const W = wings[look.aleron || 0] || T3.wing;
    add(box(W.w, .08, W.d), (look.aleron || 0) >= 2 ? MAT.carbon : paint, 0, W.y, W.z);
    if (W.post) [-.75, .75].forEach((x) => add(box(.08, W.post, .22), MAT.black, x, W.y - W.post / 2, W.z));
    if (W.plates) [-1, 1].forEach((sd) => add(box(.05, .36, .7), paint, sd * W.w / 2, W.y + .1, W.z));
    // faros, pilotos, retrovisores, escape, parrilla
    const hy = (p[2][1] + p[3][1]) / 2, ty = (p[8][1] + p[9][1]) / 2;
    [-.68, .68].forEach((x) => { add(box(.5, type === 'deportivo' ? .1 : .16, .08), MAT.head, x, hy, noseZ - .02); add(box(.5, .12, .08), MAT.tail, x, ty, tailZ + .02); });
    add(box(1.0, .18, .06), MAT.black, 0, .5, noseZ);
    [-1.17, 1.17].forEach((x) => add(box(.14, .13, .26), paint, x, p[4][1] + .1, p[4][0] - .18));
    const exM = new THREE.MeshStandardMaterial({ color: '#c9ced6', metalness: 1, roughness: .2 }); own.push(exM);
    add(geo('exhaust', () => new THREE.CylinderGeometry(.08, .08, .3, 8)), exM, .6, .42, tailZ + .05).rotation.x = Math.PI / 2;
    // detalles de cada tipo
    if (type === 'muscle') { const hz = 1.3, hy2 = p[4][1] + (p[3][1] - p[4][1]) * ((hz - p[4][0]) / (p[3][0] - p[4][0])); add(box(.7, .2, .9), paint, 0, hy2 + .2, hz); add(box(.5, .12, .06), MAT.black, 0, hy2 + .24, hz + .46); }
    if (type === 'deportivo') [-1, 1].forEach((sd) => add(box(.06, .3, .7), MAT.black, sd * 1.13, .62, -.95));
    if (type === 'rally') { [-.6, -.2, .2, .6].forEach((x) => { const l = add(geo('pod', () => new THREE.CylinderGeometry(.13, .13, .08, 12)), MAT.head, x, .82, noseZ + .06); l.rotation.x = Math.PI / 2; });
      [-1.0, 1.0].forEach((x) => add(box(.45, .35, .05), MAT.black, x, .32, T3.wz[1] - .6)); add(box(.6, .08, .5), MAT.black, 0, p[5][1] + .16, (p[5][0] + p[6][0]) / 2 + .3); }
    // kit de carrocería
    if (look.kit >= 1) { [-1, 1].forEach((sd) => add(box(.12, .16, (T3.wz[0] - T3.wz[1]) - 1.1), MAT.carbon, sd * 1.15, .3, (T3.wz[0] + T3.wz[1]) / 2));
      add(box(2.1, .05, .35), MAT.carbon, 0, .26, noseZ + .1); add(box(1.6, .14, .3), MAT.carbon, 0, .3, tailZ - .05); }
    if (look.kit >= 2) [T3.wz[0], T3.wz[1]].forEach((z) => [-1, 1].forEach((sd) => { const f = add(box(.2, .22, 1.25), paint, sd * 1.2, .92, z); f.rotation.z = sd * .25; }));
    // ruedas: dirección (y) → giro (x)
    const rimM = new THREE.MeshStandardMaterial((([c, m, r]) => ({ color: c, metalness: m, roughness: r }))(RIMS[look.llantas || 0] || RIMS[0])); own.push(rimM);
    const wide = look.kit >= 2 ? .08 : 0, wheels = [], front = [];
    [[-1.02 - wide, T3.wz[0]], [1.02 + wide, T3.wz[0]], [-1.02 - wide, T3.wz[1]], [1.02 + wide, T3.wz[1]]].forEach(([x, z], i) => {
      const steer = new THREE.Group(); steer.position.set(x, .48, z); g.add(steer);
      const spin = new THREE.Group(); steer.add(spin);
      add(wheelGeo.tyre, MAT.black, 0, 0, 0, spin).rotation.z = Math.PI / 2;
      add(wheelGeo.rim, rimM, 0, 0, 0, spin).rotation.z = Math.PI / 2;
      add(wheelGeo.spoke, MAT.black, 0, 0, 0, spin);
      wheels.push(spin); if (i < 2) front.push(steer);
    });
    // sombra suave
    const blobM = new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }); own.push(blobM);
    const blob = new THREE.Mesh(geo('blob', () => new THREE.PlaneGeometry(3.4, 5.6)), blobM); blob.rotation.x = -Math.PI / 2; blob.position.y = .07; g.add(blob);
    // neón bajo el coche
    let neon = null;
    if (look.neon && neonColors[look.neon]) { const nmat = new THREE.MeshBasicMaterial({ map: neonTex, color: neonColors[look.neon], transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .9 }); own.push(nmat);
      neon = new THREE.Mesh(geo('neon', () => new THREE.PlaneGeometry(4.6, 7)), nmat); neon.rotation.x = -Math.PI / 2; neon.position.y = .08; g.add(neon); }
    return { group: g, wheels, frontWheels: front, type, body: [body, glass], neon, dispose: () => own.forEach((m) => m.dispose && m.dispose()) };
  }

  // Interior: salpicadero con volante y cuadro de instrumentos (para la cámara de cabina)
  function makeCockpit(color) {
    const g = new THREE.Group(), own = [];
    const dashM = new THREE.MeshStandardMaterial({ color: '#16181d', roughness: .7 }); own.push(dashM);
    const trimM = new THREE.MeshStandardMaterial({ color: '#2a2e36', roughness: .5, metalness: .3 }); own.push(trimM);
    const hoodM = new THREE.MeshStandardMaterial({ color, metalness: .2, roughness: .35 }); own.push(hoodM);
    const add = (gg, mat, x, y, z) => { const m = new THREE.Mesh(gg, mat); m.position.set(x, y, z); g.add(m); return m; };
    add(new THREE.BoxGeometry(2.0, .28, .6), dashM, 0, .9, .8);
    add(new THREE.BoxGeometry(.78, .05, .16), dashM, -.38, 1.25, .7); // visera del cuadro
    const hood = add(new THREE.BoxGeometry(1.9, .06, 1.7), hoodM, 0, .96, 1.85); hood.rotation.x = .1;
    [-1, 1].forEach((sd) => { const pil = add(new THREE.BoxGeometry(.07, .9, .07), trimM, sd * .92, 1.42, .55); pil.rotation.x = -.62; pil.rotation.z = sd * .12; });
    add(new THREE.BoxGeometry(1.95, .05, .08), trimM, 0, 1.86, .3); // marco superior del parabrisas
    // cuadro de instrumentos dibujado en un lienzo
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 200; const cx = cv.getContext('2d');
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; own.push(tex);
    const panelM = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }); own.push(panelM);
    const panel = add(new THREE.PlaneGeometry(.7, .27), panelM, -.38, 1.1, .56); panel.rotation.y = Math.PI; panel.rotation.x = .3;
    // volante
    const wheel = new THREE.Group(); wheel.position.set(-.38, .93, .3); wheel.rotation.x = -.5; g.add(wheel);
    const wm = new THREE.MeshStandardMaterial({ color: '#111', roughness: .6 }); own.push(wm);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(.18, .024, 8, 28), wm); wheel.add(rim);
    [0, 2.1, -2.1].forEach((a) => { const sp = new THREE.Mesh(new THREE.BoxGeometry(.18, .03, .02), wm); sp.position.set(Math.cos(a + Math.PI / 2) * .09, Math.sin(a + Math.PI / 2) * .09 - .02, 0); sp.rotation.z = a + Math.PI / 2; wheel.add(sp); });
    const mark = new THREE.Mesh(new THREE.BoxGeometry(.04, .03, .03), new THREE.MeshBasicMaterial({ color: '#ff5a36' })); mark.position.y = .18; wheel.add(mark);
    const GEARS = [0, 45, 80, 118, 160, 205, 9999];
    let rpmS = 0;
    function dialArc(x, y, r, k, col, max, label, red) {
      cx.lineCap = 'round'; cx.lineWidth = 10; cx.strokeStyle = 'rgba(255,255,255,.12)'; cx.beginPath(); cx.arc(x, y, r, Math.PI * .75, Math.PI * 2.25); cx.stroke();
      if (red) { cx.strokeStyle = 'rgba(255,40,40,.7)'; cx.beginPath(); cx.arc(x, y, r, Math.PI * (.75 + 1.5 * red), Math.PI * 2.25); cx.stroke(); }
      cx.strokeStyle = col; cx.beginPath(); cx.arc(x, y, r, Math.PI * .75, Math.PI * (.75 + 1.5 * Math.min(1, k))); cx.stroke();
      const a = Math.PI * (.75 + 1.5 * Math.min(1, k)); cx.strokeStyle = '#fff'; cx.lineWidth = 4; cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x + Math.cos(a) * r * .85, y + Math.sin(a) * r * .85); cx.stroke();
      cx.fillStyle = '#9aa3b2'; cx.font = '700 15px system-ui,sans-serif'; cx.textAlign = 'center'; cx.fillText(label, x, y + r * .62);
      cx.font = '600 12px system-ui,sans-serif'; for (let i = 0; i <= 4; i++) { const aa = Math.PI * (.75 + 1.5 * i / 4); cx.fillText(Math.round(max * i / 4), x + Math.cos(aa) * (r - 22), y + Math.sin(aa) * (r - 22) + 4); }
    }
    function update(kmh, steerIn, nitroOn, nitro) {
      let gear = 1; while (kmh > GEARS[gear] && gear < 6) gear++;
      const lo = GEARS[gear - 1], hi = Math.min(GEARS[gear], 260);
      const target = kmh < 2 ? .9 : 1.6 + (kmh - lo) / Math.max(1, hi - lo) * 5.6 + (nitroOn ? .4 : 0);
      rpmS += (target - rpmS) * .25;
      const rpm = rpmS + (Math.random() - .5) * .08;
      cx.fillStyle = '#05070a'; cx.fillRect(0, 0, 512, 200);
      dialArc(100, 108, 78, kmh / 300, '#ffd23f', 300, 'km/h');
      dialArc(412, 108, 78, rpm / 8, rpm > 6.8 ? '#ff3b1a' : '#3ad0ff', 8, 'rpm x1000', 6.8 / 8);
      cx.fillStyle = '#fff'; cx.textAlign = 'center'; cx.font = '900 64px system-ui,sans-serif'; cx.fillText(gear, 256, 96);
      cx.font = '800 30px system-ui,sans-serif'; cx.fillText(Math.round(kmh), 256, 140);
      cx.fillStyle = nitroOn ? '#3ad0ff' : 'rgba(58,208,255,.25)'; cx.fillRect(196, 160, 120 * Math.max(.05, nitro), 14);
      cx.strokeStyle = '#3ad0ff'; cx.lineWidth = 2; cx.strokeRect(196, 160, 120, 14);
      if (rpm > 7) { cx.fillStyle = '#ff3b1a'; cx.beginPath(); cx.arc(256, 26, 10, 0, 7); cx.fill(); }
      tex.needsUpdate = true;
      wheel.rotation.z = -steerIn * 2.2;
      return gear;
    }
    return { group: g, update, dispose: () => own.forEach((m) => m.dispose && m.dispose()) };
  }

  return { makeCar, makeCockpit, CAR_TYPES, CAR3D };
}
