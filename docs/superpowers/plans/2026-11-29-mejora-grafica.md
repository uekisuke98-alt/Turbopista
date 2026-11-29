# Mejora gráfica de TurboPista — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que Rally 3D, Autopista, Derrape y la portada se vean claramente mejor, sin ralentizar la fábrica de vídeos ni los móviles flojos.

**Architecture:** Todo procedural. Un detector de calidad común (`TP.quality`) decide el nivel de efectos. Rally 3D gana geometría de coche, entorno reflectante y decorado; los juegos 2D comparten un módulo de dibujo (`assets/draw2d.js`) con coches con volumen y escenario; un script genera miniaturas reales para la portada.

**Tech Stack:** Three.js 0.170 (ya en `site/assets/vendor`), Canvas 2D, Playwright, Node 22.

**Spec:** `docs/superpowers/specs/2026-11-29-mejora-grafica-design.md`

## Global Constraints
- Sin dependencias ni assets de terceros nuevos; todo procedural.
- Modo vídeo y móviles flojos → `TP.quality === "low"`; equipos buenos → `"high"`.
- Grabación de un vídeo de Rally en el contenedor ≤ ~10 min (hoy ~4 min).
- `npm test` debe pasar; jugabilidad, física y controles sin cambios.

## Review Focus
1. Modo vídeo (`?video=1`): debe usar calidad baja y seguir siendo determinista con `?seed=` → test: misma semilla, mismo resultado en dos simulaciones.
2. Móvil vertical 390 px: sin desbordamiento horizontal → cubierto por `npm test`.
3. Sin WebGL o WebGL lento: el 3D no debe romper la página → `TP.quality` "low" si `deviceMemory<=4` o `hardwareConcurrency<=4`.
4. Miniaturas ausentes (script no ejecutado): las tarjetas siguen viéndose (fondo degradado de respaldo).
5. Rendimiento de grabación: medir tiempo real por segundo de vídeo antes/después.

---

### Task 1: Detector de calidad común
**Files:** Modify `site/assets/game.js`; Test `scripts/smoke-test.js`
**Interfaces:** Produces `TP.quality: "high" | "low"` y `?quality=high|low` para forzarlo.
- [ ] Test: en smoke-test, abrir `juegos/rally3d.html?video=1` y comprobar `TP.quality === "low"`; abrir con `?quality=high` y comprobar `"high"`.
- [ ] Implementar: low si video, `?quality=low`, `navigator.deviceMemory<=4`, `hardwareConcurrency<=4` o pantalla táctil < 420 px; si no, high.
- [ ] `npm test` pasa · commit.

### Task 2: Rally 3D — coches, materiales, cielo y luz
**Files:** Modify `site/juegos/rally3d.html`
**Interfaces:** Consumes `TP.quality`. `makeCar(color, stripe)` devuelve `{group, wheels:[Mesh×4], frontWheels:[Mesh×2]}`.
- [ ] Carrocería con `ExtrudeGeometry` (perfil lateral biselado), cabina con cristal oscuro reflectante, faros/pilotos emisivos, alerón, dorsal con número.
- [ ] Ruedas: llanta + neumático; giran según velocidad; delanteras viran según dirección.
- [ ] `renderer.toneMapping = ACESFilmic`, `scene.environment` con `PMREMGenerator(RoomEnvironment)` (import de `three/addons` vendorizado si hace falta) o cielo procedural; `MeshPhysicalMaterial` con clearcoat en high, `MeshStandardMaterial` en low.
- [ ] Cielo: esfera con degradado + disco solar; niebla a juego.
- [ ] Verificar con captura (Playwright) y test de semilla determinista (Review Focus 1) · commit.

### Task 3: Rally 3D — decorado y efectos
**Files:** Modify `site/juegos/rally3d.html`
- [ ] Gradas con público (instanciadas) junto a la recta, vallas/guardarraíles, carteles con la marca TURBOPISTA, conos en curvas.
- [ ] Marcas de neumático (malla de cintas, buffer circular) al derrapar; polvo al salir de pista; líneas de velocidad (sprites) a alta velocidad.
- [ ] Hierba con variación de color; árboles de 2 tipos.
- [ ] Medir grabación (`--seconds 10`): ≤ 2× tiempo actual · captura · commit.

### Task 4: Juegos 2D — módulo de dibujo y Autopista
**Files:** Create `site/assets/draw2d.js`; Modify `site/juegos/autopista.html`
**Interfaces:** Produces `TPDraw.car(ctx,x,y,w,h,color,stripe,{mine,angle})`, `TPDraw.asphaltPattern(ctx)`, `TPDraw.tree(ctx,x,y,r)`, `TPDraw.lamp(ctx,x,y)`.
- [ ] Coche con degradados (volumen), reflejo en techo, sombra suave, faros con halo.
- [ ] Autopista: asfalto con textura, arcenes con árboles/farolas desplazándose, líneas de velocidad, explosión con fuego+humo+chispas, viñeta.
- [ ] `npm test` + captura · commit.

### Task 5: Derrape con el nuevo dibujo
**Files:** Modify `site/juegos/derrape.html`
**Interfaces:** Consumes `TPDraw.*`.
- [ ] Coche vía `TPDraw.car` rotado, asfalto texturizado, gradas y árboles alrededor, bordillos mejores.
- [ ] `npm test` + captura · commit.

### Task 6: Portada con capturas reales
**Files:** Create `scripts/thumbs.js`, `site/img/thumb-*.jpg`; Modify `site/index.html`, `site/assets/style.css`, `package.json`
**Interfaces:** `npm run thumbs` genera `site/img/thumb-{rally3d,autopista,derrape}.jpg` (800×450, calidad high, bot, semilla fija).
- [ ] Tarjetas usan la imagen con fondo degradado de respaldo (Review Focus 4); hero con imagen de Rally de fondo.
- [ ] `npm test` (enlaces rotos) · commit.

### Task 7: Verificación final
- [ ] `npm test`; generar los 3 vídeos; comparar tiempos; push a `main`; comprobar Actions.
