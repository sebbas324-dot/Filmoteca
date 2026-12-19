# Filmoteca v1.5 — Edición Completa (v1.3 + v1.4 + v1.5)

## Qué incluye este paquete (todo el roadmap en 1 solo despliegue)
- **Blindaje entre dos móviles (Apps Script v1.5):** Fusión inteligente anti-sobrescritura si ambos votáis a la vez, auto-refresco al volver a abrir la app y gesto de deslizar hacia abajo (*pull-to-refresh*).
- **Top 10 histórico real y propuestas:** Duelos 1 vs 1 para desempatar los 5.0, ajuste manual `↑ / ↓`, selector **Pareja · Sebas · Raquel** y tarjeta **¿Quién elige mejores pelis?**.
- **TMDB a fondo en vivo:** Dónde ver en España (`ES`), tráiler oficial en ficha y Ruleta, selector de portadas 16:9 / pósteres 2:3 o re-emparejar ficha TMDB sin perder notas, y recomendaciones 1-toque en vuestras `4.5+`.
- **Por ver inteligente y Series ligeras:** Prioridad (`★ Próxima`), cuenta atrás en estrenos futuros (excluidos de la Ruleta), buscador mixto `PELI` / `SERIE` y estado `▶ Viendo` (`T1 · E04` con `+1 ep`) separado de las métricas de cine.
- **Sagas y Franquicias (nuevo en v1.5):** Agrupación automática desde TMDB con nota media por saga, progreso (`3 / 4 entregas`) y entregas faltantes listas para añadir en 1 toque (`+ Por ver`).
- **Estudios, Directores y Reparto (nuevo en v1.5):** Ranking interactivo (Pixar, Marvel, DreamWorks, directores y reparto más vistos) con nota media y listado de títulos al tocar.
- **Vosotros vs el Mundo — Hot Takes (nuevo en v1.5):** Compara vuestra media con la de TMDB (`/5`) para descubrir qué pelis os gustaron mucho más que al mundo y dónde fuisteis más exigentes.
- **Rewatch (nuevo en v1.5):** Registra segundos visionados dentro de cada ficha conservando el historial anterior de fechas y notas (con delta `+0.4` / `-0.2` y filtro `↻ Rewatches` en Diario).
- **Filtro por año y Wrapped Anual PNG (nuevo en v1.5):** Filtra Stats por año (`2026` / `Histórico`) y genera vuestra tarjeta **Wrapped Anual** en 1080px HD.

## Cómo actualizar desde v1.2 en un único despliegue
1. **Google Apps Script (obligatorio):**
   - Abre tu Google Sheets → **Extensiones → Apps Script**, sustituye todo por `google-apps-script.gs` (manteniendo tu `TMDB_API_KEY` y tu `SECRET_PIN`), pulsa **Ctrl + S** y publica en **Implementar → Administrar implementaciones → Editar (lápiz) → Versión: Nueva versión → Implementar**.
2. **GitHub:**
   - En la **raíz** del repositorio sustituye: `index.html`, `styles.css`, `sw.js`.
   - Dentro de la carpeta **`js/`** sustituye: `core.js`, `sync.js`, `views-log.js`, `views-diary.js`, `views-catalog.js`, `views-stats.js`, `roulette.js`, `share.js`, `views-main.js`.
3. **En el móvil:** Espera ~45 s al tick verde en **Actions**, cierra y vuelve a abrir Filmoteca hasta ver **1.5** arriba. Después entra en la nube y pulsa **Enriquecer fichas TMDB v1.5** para rellenar en 1 toque sagas, estudios, directores, reparto, tráilers, estrenos y nota global de TMDB en vuestras películas actuales (sin tocar ninguna nota ni fecha).
