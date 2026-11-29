# Mejora gráfica de TurboPista — diseño corto (aprobado)

## Intención
Que los juegos se vean mucho mejor, sobre todo porque los vídeos de TikTok/Shorts son el escaparate: mejor aspecto → más gente se para → más visitas → más ingresos.

## Objetivos
- Rally 3D: coches con forma de coche (carrocería redondeada, ruedas que giran y viran), pintura con reflejos (mapa de entorno), cielo degradado con sol, tone mapping ACES, sombras suaves; gradas, vallas y carteles junto a la pista; marcas de neumático, polvo y líneas de velocidad.
- Autopista y Derrape: coches con volumen y brillo, asfalto con textura, paisaje lateral (árboles, farolas, edificios), mejores explosiones y líneas de velocidad.
- Web: capturas reales de los juegos en las tarjetas (generadas por script), portada con más impacto.

## No objetivos
- Cambiar la jugabilidad, la física o los controles.
- Modelos 3D externos o assets con licencia de terceros.

## Anti-objetivos
- Que la grabación de vídeos en GitHub (sin GPU, SwiftShader) se vuelva demasiado lenta (> ~10 min por vídeo).
- Que vaya a tirones en móviles flojos.

## Restricciones
- Todo procedural (canvas/Three.js), sin archivos nuevos de terceros.
- Calidad automática: alta en equipos buenos; baja en móviles flojos y en modo vídeo (sin sombras suaves caras, menos partículas).
- Las pruebas (`npm test`) y la fábrica de vídeos deben seguir pasando.

## Enfoques considerados
1. **Mejorar el render procedural actual** (elegido): geometría de coche hecha con formas extruidas, texturas en canvas, mapa de entorno RoomEnvironment, detalles de escenario instanciados. Sin dependencias nuevas, controla el coste.
2. Post-procesado completo (bloom, SSAO con EffectComposer): más vistoso pero muy caro en SwiftShader y móviles; descartado salvo efectos baratos.
3. Modelos glTF de coches: mejor aspecto pero requiere assets externos y licencias; descartado.

## Decidido por Claude (el usuario delegó el cómo)
- Enfoque 1, con calidad automática por dispositivo.
- Miniaturas de la portada generadas con Playwright desde los propios juegos (`scripts/thumbs.js`).
