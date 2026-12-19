# Filmoteca v1.0 — Guía rápida de puesta en marcha

## 1. Subir a GitHub Pages
1. Descomprime este archivo y sube todos los archivos (manteniendo la carpeta `js/`) a un repositorio nuevo en GitHub (ej. `Filmoteca`).
2. En tu repositorio ve a **Settings → Pages → Branch: main → Save**.
3. En un minuto tendrás tu web activa y lista para añadir a la pantalla de inicio del iPhone/iPad/Android.
*(Las imágenes PNG de icono `icon-192.png`, `icon-512.png` y `apple-touch-icon.png` las añadiremos en el siguiente paso; mientras tanto la app usa `icon.svg` sin errores).*

## 2. Conectar Google Sheets + TMDB (2 minutos)
1. Crea una Hoja de cálculo nueva en Google Sheets.
2. Entra en **Extensiones → Apps Script**, borra el código inicial y pega el contenido de `google-apps-script.gs`.
3. Arriba del script rellena:
   - `SECRET_PIN`: tu PIN secreto (opcional, recomendado).
   - `TMDB_API_KEY`: tu Clave de API (v3) gratuita de `themoviedb.org`.
4. Pulsa **Implementar → Nueva implementación → Aplicación web**:
   - **Ejecutar como:** Yo
   - **Quién tiene acceso:** Cualquier usuario
5. Copia la URL terminada en `/exec`.

## 3. Activar en la app y cargar portadas
1. Abre tu Filmoteca, pulsa el botón de la nube arriba a la derecha, pega tu URL `/exec` y tu PIN, y pulsa **Guardar y conectar**.
2. Tus **72 películas de Notion** (45 Vistas + 27 Por ver) ya vienen precargadas en la app:
   - Pulsa **Descargar portadas y duración con TMDB** para traer pósteres, portadas panorámicas, año, duración y géneros automáticamente.
   - Pulsa **Subir las 72 películas locales a Google Sheets** para guardarlas en tu hoja de cálculo (también incluye `filmoteca_import_sheets.csv` por si prefieres importar el CSV directamente en Google Sheets).
