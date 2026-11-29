# TurboPista 🏎️

Web de juegos de coches gratis que gana dinero con **anuncios (AdSense)** y **afiliados de Amazon**,
más una **fábrica automática de vídeos** que cada día graba una partida y la sube a TikTok y YouTube Shorts para atraer visitas.

```
site/                 → la web (se publica sola en GitHub Pages)
  juegos/rally3d.html   Rally 3D (Three.js): 4 coches, IA, cuenta atrás, minimapa
  juegos/autopista.html Arcade: esquivar tráfico, monedas, rozar coches da puntos extra
  juegos/derrape.html   Contrarreloj con derrapes (circuito vertical en móvil)
  garaje.html           8 coches desbloqueables con las monedas ganadas
  ranking.html          ranking mundial (Supabase) o local
  config.js             ← AQUÍ pones tus IDs de AdSense, Amazon y Supabase
video/                → fábrica de vídeos (grabar, montar, subir)
supabase/schema.sql   → base de datos del ranking
.github/workflows/    → automatizaciones (publicar web + vídeo diario)
```

---

## Paso 1 · Publicar la web (gratis)

1. En GitHub, ve a tu repositorio → **Settings → Pages** → en *Source* elige **GitHub Actions**.
2. Ya está. Cada vez que cambie algo en `main`, la acción **Publicar web** prueba la web y la publica.
   Dirección: `https://TU-USUARIO.github.io/turbopista/`

**Dominio propio (necesario para AdSense, unos 10 €/año):**
1. Cómpralo, por ejemplo en Cloudflare, Porkbun o Namecheap.
2. Crea el archivo `site/CNAME` con tu dominio dentro (por ejemplo `turbopista.com`).
3. En tu proveedor de dominio, añade los registros DNS que indica GitHub: *Settings → Pages → Custom domain*.
4. Sustituye `TU-DOMINIO.com` en `site/sitemap.xml` y `site/robots.txt`.

## Paso 2 · Ingresos

Edita **`site/config.js`**:

| Qué | Dónde se consigue | Campo |
|---|---|---|
| Amazon Afiliados | https://afiliados.amazon.es | `amazonTag` |
| Google AdSense | https://adsense.google.com (con tu dominio) | `adsenseClient` + cambiar `pub-000…` en `site/ads.txt` |

En AdSense, activa los **Anuncios automáticos**. Amazon exige 3 ventas en 180 días.

Rellena también `[TU NOMBRE]` y `[TU EMAIL]` en `site/privacidad.html` y `site/terminos.html`.

## Paso 3 · Ranking mundial (gratis, unos 5 minutos)

1. Crea una cuenta y un proyecto en https://supabase.com.
2. Ve a **SQL Editor → New query**, pega el contenido de `supabase/schema.sql` y pulsa **Run**.
3. En **Project Settings → API**, copia *Project URL* y la clave *anon public*.
4. Pégalas en `site/config.js` (`supabaseUrl` y `supabaseAnonKey`). La clave anon es pública: no pasa nada por ponerla ahí.

Sin Supabase, el ranking funciona igual, pero solo en el dispositivo de cada jugador.

## Paso 4 · Fábrica de vídeos 🎬

La acción **Vídeos diarios** se ejecuta sola cada día. También puedes lanzarla cuando quieras desde *Actions → Vídeos diarios → Run workflow*.

Qué hace en cada ejecución:
1. Un bot juega una partida.
2. La graba en vertical (1080×1920, 30 fps) con un texto gancho arriba, "JUEGA GRATIS" y tu web abajo, y música.
3. Prepara el texto del post con hashtags.
4. Lo sube a TikTok y YouTube, si están configurados.
5. Además, el vídeo siempre queda **descargable** en la ejecución (sección *Artifacts*) durante 14 días, por si prefieres subirlo a mano o a Instagram Reels.

**Configuración básica:** en *Settings → Secrets and variables → Actions → Variables*, crea `SITE_URL` con tu dominio (por ejemplo `turbopista.com`). Aparecerá escrito en los vídeos.

Música: si pones archivos `.mp3` libres de derechos en `video/music/`, se usan esos. Si no, se genera un ritmo sintético. Si subes a TikTok como borrador, lo mejor es añadir un sonido en tendencia desde la app.

### TikTok

1. Entra en https://developers.tiktok.com → *Manage apps* → **Connect an app**.
   - Pide la URL de la web, de los términos y de la privacidad: usa `https://tu-dominio.com/`, `/terminos.html` y `/privacidad.html`.
   - Añade los productos **Login Kit** y **Content Posting API**.
   - En Login Kit, en *Redirect URI*, pon `https://tu-dominio.com/auth/tiktok.html`.
   - Activa los permisos `user.info.basic` y `video.upload` (y `video.publish` si quieres publicación directa).
   - Si TikTok no te deja usar la app hasta revisarla, usa el modo **Sandbox** y añade tu cuenta como usuario de prueba.
2. Abre `https://tu-dominio.com/auth/tiktok.html`, pega tu *Client key* y autoriza. Te mostrará un código.
3. En tu ordenador, dentro de la carpeta del proyecto:
   ```
   TIKTOK_CLIENT_KEY=xxx TIKTOK_CLIENT_SECRET=yyy TIKTOK_REDIRECT_URI=https://tu-dominio.com/auth/tiktok.html node video/tiktok-token.js CODIGO
   ```
4. En GitHub, en *Secrets*, crea `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET` y `TIKTOK_REFRESH_TOKEN`.
5. *(Recomendado)* TikTok puede cambiar el refresh token. Para que se guarde solo, crea un token de GitHub *fine-grained* con permiso **Secrets: read & write** sobre este repositorio y guárdalo como secreto `GH_PAT`.

**Modo de subida** (variable `TIKTOK_MODE`):
- `draft` (por defecto): el vídeo te llega a la bandeja de TikTok como borrador. Abres la app, le pones sonido y pulsas *Publicar* (unos 10 segundos).
- `direct`: se publica solo. Requiere que TikTok audite tu app; mientras no lo haga, TikTok solo permite publicar en privado.

### YouTube Shorts

1. En https://console.cloud.google.com, crea un proyecto y activa **YouTube Data API v3**.
2. Configura la **pantalla de consentimiento OAuth**:
   - Tipo *Externo*, añade tu email como usuario de prueba.
   - Luego pulsa **Publicar app** (*In production*). Si la dejas en *Testing*, el token caduca a los 7 días.
3. En *Credenciales*, crea un **ID de cliente OAuth** de tipo *Aplicación web*. Como URI de redirección, añade `https://developers.google.com/oauthplayground`.
4. Ve a https://developers.google.com/oauthplayground:
   - Pulsa ⚙️ y activa *Use your own OAuth credentials*. Pega tu ID y tu secreto.
   - Elige el permiso `https://www.googleapis.com/auth/youtube.upload` y autoriza con tu cuenta de YouTube.
   - Pulsa *Exchange authorization code for tokens* y copia el **Refresh token**.
5. En GitHub, en *Secrets*, crea `YT_CLIENT_ID`, `YT_CLIENT_SECRET` y `YT_REFRESH_TOKEN`.

Hasta que Google verifique tu proyecto, los vídeos subidos por API quedan en privado. Puedes hacerlos públicos con un clic en YouTube Studio, o solicitar la verificación (*audit*) de la API.

## Comandos útiles (en tu ordenador, con Node.js instalado)

```
npm install && npx playwright install chromium
npm start                                   # ver la web en http://127.0.0.1:8080
npm test                                    # probar que todo funciona
SITE_URL=tu-dominio.com npm run video -- --game rally3d   # generar un vídeo (necesita ffmpeg)
```

## Costes

| Cosa | Coste |
|---|---|
| GitHub Pages + Actions | Gratis (repositorio público). Si es privado, 2.000 min/mes gratis; cada vídeo usa unos 8 min. |
| Supabase | Gratis (plan Free) |
| Dominio | Unos 10 €/año |
