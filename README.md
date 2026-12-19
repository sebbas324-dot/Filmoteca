# Filmoteca v1.1 — Guía de actualización y puesta en marcha

## Qué se ha corregido en v1.1
- **Google Apps Script v1.1 (escritura atómica):** Sube 72+ películas en menos de 1 segundo sin borrar filas una por una (evita el corte de 30 s que dejaba solo 18 filas).
- **Recuperar las 72 películas en 1 toque:** En el menú de la nube aparece el botón **Recuperar las películas faltantes** para devolver las que se perdieron sin borrar las portadas de las que ya tienes.
- **Logo superior nítido:** Usa el icono PNG dorado directamente (visible en iOS, Android y PC).
- **Textos 100 % legibles:** Se añadieron todas las clases de contraste sobre fotos (año, duración, fecha) y un degradado inferior más limpio.
- **Puntuación rediseñada:** Estrellas interactivas + barra rellena con color en tiempo real + Voto Oculto real por turnos (una persona cada vez).

## Cómo actualizar si ya subiste la v1.0
1. **En Apps Script (MUY IMPORTANTE):** Abre tu Google Sheets → **Extensiones → Apps Script**, sustituye el código por el nuevo `google-apps-script.gs` (manteniendo tu `TMDB_API_KEY` y tu `SECRET_PIN`), pulsa **Ctrl + S** y ve a **Implementar → Administrar implementaciones → Editar (lápiz) → Versión: Nueva versión → Implementar**.
2. **En GitHub:** Sustituye los archivos del repositorio por los de esta carpeta `Filmoteca/` (manteniendo la carpeta `js/`).
3. **En Filmoteca (móvil/PC):** Recarga la app hasta ver **1.1** arriba. Entra en la nube, pulsa **Recuperar las películas faltantes**, luego **Descargar portadas y duración con TMDB** y por último **Subir a Google Sheets**.
