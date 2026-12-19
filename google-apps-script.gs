// =========================================================================
// FILMOTECA — GOOGLE APPS SCRIPT v1.1 (GOOGLE SHEETS + PUENTE TMDB + PIN)
// =========================================================================
// v1.1: Escritura atómica en memoria (sube 72+ películas en < 1 segundo sin
// riesgo de timeout ni pérdida de filas).
//
// 1. Crea o abre tu Hoja de cálculo de Google (Google Sheets).
// 2. Ve a Extensiones -> Apps Script, borra el contenido y pega este archivo.
// 3. Rellena SECRET_PIN (opcional) y TMDB_API_KEY abajo.
// 4. Pulsa Ctrl+S (Guardar).
// 5. Implementar -> Administrar implementaciones -> Editar (lápiz) ->
//    Versión: Nueva versión -> Implementar.
//    (O Nueva implementación -> Aplicación web -> Yo / Cualquier usuario).

const SECRET_PIN   = ""; // Ej. "4829" (déjalo vacío si no quieres PIN)
const TMDB_API_KEY = ""; // Pega aquí tu Clave de API (v3) de themoviedb.org

const SHEET_MOVIES  = "Peliculas";
const SHEET_SUMMARY = "Resumen";

const MOVIE_HEADERS = [
  "id", "titulo", "estado", "fechaVista", "notaSebas", "notaRaquel",
  "notaMedia", "lugar", "propuestaPor", "notas", "tmdbId", "anio",
  "duracionMin", "generos", "posterUrl", "backdropUrl", "overview",
  "createdAtMs", "updatedAtMs", "metaJson"
];

function jsonOut(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function checkPin(pin) {
  if (!SECRET_PIN) return true;
  return String(pin || "").trim() === String(SECRET_PIN).trim();
}

function normalizeIsoDate(raw) {
  var s = String(raw || "").trim();
  if (!s) return "";
  var iso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (iso) return iso[1] + "-" + ("0" + iso[2]).slice(-2) + "-" + ("0" + iso[3]).slice(-2);
  var es = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (es) return es[3] + "-" + ("0" + es[2]).slice(-2) + "-" + ("0" + es[1]).slice(-2);
  return s.slice(0, 10);
}

function ensureSheet(ss, name, headers) {
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight("bold");
    sh.setFrozenRows(1);
  } else if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight("bold");
    sh.setFrozenRows(1);
  }
  return sh;
}

// =========================================================================
// PUENTE TMDB (La clave nunca aparece en GitHub)
// =========================================================================
const TMDB_GENRE_MAP = {
  28:"Acción",12:"Aventura",16:"Animación",35:"Comedia",80:"Crimen",
  99:"Documental",18:"Drama",10751:"Familia",14:"Fantasía",36:"Historia",
  27:"Terror",10402:"Música",9648:"Misterio",10749:"Romance",878:"Ciencia ficción",
  10770:"Película de TV",53:"Suspense",10752:"Bélica",37:"Western"
};

function tmdbFetchJson(path, params) {
  if (!TMDB_API_KEY) throw new Error("Falta configurar TMDB_API_KEY en Apps Script.");
  var base = "https://api.themoviedb.org/3" + path;
  var q = ["api_key=" + encodeURIComponent(TMDB_API_KEY), "language=es-ES"];
  Object.keys(params || {}).forEach(function(k) {
    if (params[k] !== undefined && params[k] !== null && params[k] !== "") {
      q.push(encodeURIComponent(k) + "=" + encodeURIComponent(String(params[k])));
    }
  });
  var res = UrlFetchApp.fetch(base + "?" + q.join("&"), { muteHttpExceptions: true });
  var code = res.getResponseCode();
  var body = JSON.parse(res.getContentText() || "{}");
  if (code < 200 || code >= 300) {
    throw new Error(body.status_message || ("Error TMDB HTTP " + code));
  }
  return body;
}

function handleTmdbSearch(query) {
  var q = String(query || "").trim();
  if (!q) return [];
  var data = tmdbFetchJson("/search/movie", { query: q, include_adult: "false", page: 1 });
  var results = Array.isArray(data.results) ? data.results.slice(0, 8) : [];
  return results.map(function(item) {
    var year = item.release_date ? Number(String(item.release_date).slice(0, 4)) : null;
    var genres = (item.genre_ids || []).map(function(id) { return TMDB_GENRE_MAP[id] || ""; }).filter(Boolean);
    return {
      tmdbId: item.id,
      title: item.title || item.original_title || "",
      originalTitle: item.original_title || "",
      year: year || null,
      genres: genres,
      posterUrl: item.poster_path ? ("https://image.tmdb.org/t/p/w500" + item.poster_path) : "",
      backdropUrl: item.backdrop_path ? ("https://image.tmdb.org/t/p/w780" + item.backdrop_path) : "",
      overview: item.overview || ""
    };
  });
}

function handleTmdbDetails(tmdbId) {
  var id = Number(tmdbId);
  if (!id) throw new Error("tmdbId inválido");
  var item = tmdbFetchJson("/movie/" + id, {});
  var year = item.release_date ? Number(String(item.release_date).slice(0, 4)) : null;
  var genres = (item.genres || []).map(function(g) { return g.name || ""; }).filter(Boolean);
  return {
    tmdbId: item.id,
    title: item.title || item.original_title || "",
    year: year || null,
    runtime: item.runtime ? Number(item.runtime) : null,
    genres: genres,
    posterUrl: item.poster_path ? ("https://image.tmdb.org/t/p/w500" + item.poster_path) : "",
    backdropUrl: item.backdrop_path ? ("https://image.tmdb.org/t/p/w780" + item.backdrop_path) : "",
    overview: item.overview || ""
  };
}

// =========================================================================
// GET: Leer películas o consultar TMDB
// =========================================================================
function doGet(e) {
  try {
    var p = (e && e.parameter) || {};
    if (!checkPin(p.pin)) return jsonOut({ ok: false, error: "PIN incorrecto" });

    var action = String(p.action || "list").trim();
    if (action === "tmdb_search") {
      return jsonOut({ ok: true, results: handleTmdbSearch(p.q || "") });
    }
    if (action === "tmdb_details") {
      return jsonOut({ ok: true, movie: handleTmdbDetails(p.tmdbId) });
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sh = ensureSheet(ss, SHEET_MOVIES, MOVIE_HEADERS);
    var lastRow = sh.getLastRow();
    var rows = [];

    if (lastRow > 1) {
      var colCount = Math.max(1, Math.min(sh.getLastColumn() || MOVIE_HEADERS.length, MOVIE_HEADERS.length));
      var vals = sh.getRange(2, 1, lastRow - 1, colCount).getValues();
      var dateTexts = sh.getRange(2, 4, lastRow - 1, 1).getDisplayValues();
      vals.forEach(function(r, idx) {
        if (!r[0]) return;
        var obj = {};
        MOVIE_HEADERS.forEach(function(h, cIdx) {
          if (h === "fechaVista") obj[h] = normalizeIsoDate(dateTexts[idx][0]);
          else obj[h] = cIdx < r.length ? r[cIdx] : "";
        });
        rows.push(obj);
      });
    }

    return jsonOut({
      ok: true,
      version: 1.1,
      tmdbEnabled: Boolean(TMDB_API_KEY),
      rows: rows
    });
  } catch (err) {
    return jsonOut({ ok: false, error: err && err.message ? err.message : String(err) });
  }
}

// =========================================================================
// POST ATÓMICO EN MEMORIA (Sin bucles deleteRow -> < 1s para 72+ filas)
// =========================================================================
function buildMovieRow(m) {
  var id = String((m && m.id) || ("mov_" + Date.now()));
  var statusLabel = (m && m.status === "watched") ? "Vista" : "Por ver";
  var genresStr = Array.isArray(m && m.genres) ? m.genres.join(", ") : String((m && m.genres) || "");
  var rS = (m && m.ratingSebas !== null && m.ratingSebas !== undefined && m.ratingSebas !== "") ? Number(m.ratingSebas) : "";
  var rR = (m && m.ratingRaquel !== null && m.ratingRaquel !== undefined && m.ratingRaquel !== "") ? Number(m.ratingRaquel) : "";
  var rAvg = (m && m.ratingAvg !== null && m.ratingAvg !== undefined && m.ratingAvg !== "") ? Number(m.ratingAvg) : "";
  var metaStr = JSON.stringify((m && m.meta) || {});

  return {
    id: id,
    row: [
      id,
      String((m && m.title) || "Sin título"),
      statusLabel,
      normalizeIsoDate(m && m.dateWatched),
      rS,
      rR,
      rAvg,
      String((m && m.place) || ""),
      String((m && m.proposedBy) || ""),
      String((m && m.notes) || ""),
      (m && m.tmdbId) ? Number(m.tmdbId) : "",
      (m && m.year) ? Number(m.year) : "",
      (m && m.runtime) ? Number(m.runtime) : "",
      genresStr,
      String((m && m.posterUrl) || ""),
      String((m && m.backdropUrl) || ""),
      String((m && m.overview) || ""),
      Number(m && m.createdAtMs) || Date.now(),
      Number(m && m.updatedAtMs) || Date.now(),
      metaStr
    ]
  };
}

function readExistingRowsMatrix(sh) {
  var lastRow = sh.getLastRow();
  if (lastRow <= 1) return [];
  var colCount = Math.max(1, Math.min(sh.getLastColumn() || MOVIE_HEADERS.length, MOVIE_HEADERS.length));
  var vals = sh.getRange(2, 1, lastRow - 1, colCount).getValues();
  var dateTexts = sh.getRange(2, 4, lastRow - 1, 1).getDisplayValues();
  var out = [];
  for (var i = 0; i < vals.length; i++) {
    var r = vals[i];
    if (!r[0]) continue;
    var fixed = [];
    for (var c = 0; c < MOVIE_HEADERS.length; c++) {
      if (c === 3) fixed.push(normalizeIsoDate(dateTexts[i][0]));
      else fixed.push(c < r.length ? r[c] : "");
    }
    out.push(fixed);
  }
  return out;
}

function writeFullRowsMatrix(sh, rowsMatrix) {
  var prevLastRow = sh.getLastRow();
  var newCount = rowsMatrix.length;
  if (newCount > 0) {
    sh.getRange(2, 4, newCount, 1).setNumberFormat("@");
    sh.getRange(2, 1, newCount, MOVIE_HEADERS.length).setValues(rowsMatrix);
  }
  var extraRows = (prevLastRow - 1) - newCount;
  if (extraRows > 0) {
    sh.getRange(2 + newCount, 1, extraRows, MOVIE_HEADERS.length).clearContent();
  }
}

function doPost(e) {
  var body = {};
  try { body = JSON.parse(e.postData.contents); } catch (err) {
    return jsonOut({ ok: false, error: "JSON inválido" });
  }
  if (!checkPin(body.pin)) return jsonOut({ ok: false, error: "PIN incorrecto" });

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    return jsonOut({ ok: false, error: "Servidor ocupado. Reintenta en unos segundos." });
  }

  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sh = ensureSheet(ss, SHEET_MOVIES, MOVIE_HEADERS);
    var action = String(body.action || "upsert");
    var existing = readExistingRowsMatrix(sh);

    if (action === "delete") {
      var targetId = String(body.id || "").trim();
      var kept = existing.filter(function(r) { return String(r[0]).trim() !== targetId; });
      writeFullRowsMatrix(sh, kept);
      rebuildSummarySheet(ss, kept);
      return jsonOut({ ok: true, version: 1.1, deletedId: targetId, total: kept.length });
    }

    if (action === "batchUpsert") {
      var list = Array.isArray(body.movies) ? body.movies : [];
      var incomingMap = {};
      var incomingOrder = [];
      list.forEach(function(m) {
        if (!m || !m.title) return;
        var built = buildMovieRow(m);
        if (!incomingMap[built.id]) incomingOrder.push(built.id);
        incomingMap[built.id] = built.row;
      });

      var finalRows = [];
      var seen = {};
      // Mantener orden de las existentes actualizando las que vengan en el lote
      existing.forEach(function(r) {
        var id = String(r[0]).trim();
        if (seen[id]) return;
        seen[id] = true;
        finalRows.push(incomingMap[id] ? incomingMap[id] : r);
      });
      // Añadir las nuevas que no existían
      incomingOrder.forEach(function(id) {
        if (!seen[id]) {
          seen[id] = true;
          finalRows.push(incomingMap[id]);
        }
      });

      writeFullRowsMatrix(sh, finalRows);
      rebuildSummarySheet(ss, finalRows);
      return jsonOut({ ok: true, version: 1.1, batchSaved: true, count: list.length, total: finalRows.length });
    }

    // upsert individual
    var m = body.movie || {};
    var built = buildMovieRow(m);
    var replaceId = body.replaceId ? String(body.replaceId).trim() : "";
    var updated = false;
    var nextRows = [];
    existing.forEach(function(r) {
      var id = String(r[0]).trim();
      if (replaceId && id === replaceId && id !== built.id) return;
      if (id === built.id) {
        nextRows.push(built.row);
        updated = true;
      } else {
        nextRows.push(r);
      }
    });
    if (!updated) nextRows.push(built.row);

    writeFullRowsMatrix(sh, nextRows);
    rebuildSummarySheet(ss, nextRows);
    return jsonOut({ ok: true, version: 1.1, id: built.id, total: nextRows.length });
  } catch (err) {
    return jsonOut({ ok: false, error: "Error guardando: " + (err && err.message ? err.message : String(err)) });
  } finally {
    lock.releaseLock();
  }
}

function rebuildSummarySheet(ss, rowsMatrix) {
  var headers = ["Métrica", "Valor"];
  var sumSh = ensureSheet(ss, SHEET_SUMMARY, headers);
  var vals = rowsMatrix || [];
  var watched = 0, watchlist = 0, mins = 0;
  var sumS = 0, cntS = 0, sumR = 0, cntR = 0, sumDiff = 0, cntBoth = 0, perfect5 = 0;

  vals.forEach(function(r) {
    if (!r[0]) return;
    var isW = String(r[2]).toLowerCase().indexOf("vista") !== -1;
    if (isW) watched++; else watchlist++;
    mins += Number(r[12]) || 0;
    var s = r[4] !== "" && r[4] !== null ? Number(r[4]) : null;
    var q = r[5] !== "" && r[5] !== null ? Number(r[5]) : null;
    if (s !== null && !isNaN(s)) { sumS += s; cntS++; }
    if (q !== null && !isNaN(q)) { sumR += q; cntR++; }
    if (s !== null && q !== null && !isNaN(s) && !isNaN(q)) {
      sumDiff += Math.abs(s - q);
      cntBoth++;
      if (s === 5 && q === 5) perfect5++;
    }
  });

  var aff = cntBoth > 0 ? Math.max(0, Math.round((1 - (sumDiff / cntBoth) / 5) * 100)) + "%" : "-";
  var rows = [
    ["Películas vistas", watched],
    ["Películas por ver", watchlist],
    ["Horas de cine", Number((mins / 60).toFixed(1))],
    ["Media Sebas", cntS > 0 ? Number((sumS / cntS).toFixed(2)) : "-"],
    ["Media Raquel", cntR > 0 ? Number((sumR / cntR).toFixed(2)) : "-"],
    ["Afinidad de pareja", aff],
    ["Obras maestras (5.0 ambos)", perfect5]
  ];
  sumSh.getRange(2, 1, rows.length, 2).setValues(rows);
}
