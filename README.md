# Filmoteca v1.2 — Novedades y actualización

## Qué trae v1.2
- **Estrellas de 0.5 en 0.5:** Toca la mitad izquierda de una estrella para `.5` (0.5, 1.5, 2.5, 3.5, 4.5) y la derecha para `.0` (1.0 a 5.0), manteniendo debajo la barra deslizable y los botones `− / +` para afinar de `0.1` en `0.1`.
- **Voto Oculto automático entre dos móviles:** Elige en cada móvil quién lo usa (**Sebas**, **Raquel** o **Compartido**) desde el banner inicial o el botón circular arriba a la derecha.
  - Al puntuar una peli desde tu móvil, tu nota queda guardada en secreto y en el móvil de la otra persona aparece con candado (`🔒 Falta tu nota`) sin mostrar tu nota ni contar en Stats.
  - Cuando la segunda persona toca la película, puede puntuar directamente dentro de la ficha y pulsar **Guardar y revelar notas** para destapar ambas puntuaciones, la media final y la diferencia Δ.
  - Incluye opción **¿Solo la vi yo?** para películas vistas en solitario que no queráis dejar ocultas.

## Cómo actualizar desde v1.1
1. **No hace falta tocar Google Apps Script** (la v1.1 que ya tienes publicada ya guarda el campo `metaJson` necesario).
2. En tu repositorio de GitHub sustituye:
   - En la raíz: `index.html`, `styles.css`, `sw.js`
   - Dentro de la carpeta `js/`: `core.js`, `sync.js`, `views-log.js`, `views-diary.js`, `views-catalog.js`, `views-stats.js`, `share.js`, `views-main.js`
3. Espera ~45 s al tick verde en **Actions**, cierra y vuelve a abrir la app en ambos móviles hasta ver **1.2** arriba, y elige en cada móvil si es el de **Sebas** o **Raquel**.
