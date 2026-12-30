// =========================================================================
// FILMOTECA — GOOGLE APPS SCRIPT v2.0 (FUSIÓN + TMDB DESCUBRIR + SAGAS + SERIES)
// =========================================================================
// v1.4:
// - Puente TMDB ampliado con /search/multi (películas + series/anime),
//   append_to_response (dónde ver en España, tráilers YouTube, sagas,
//   director/estudio, nota global y recomendaciones) y selector de portadas.
// - Soporte ligero de estado "Viendo" para series sin cambiar columnas.
// - Mantiene la fusión atómica anti-sobrescritura de v1.3.
//
// 1. Abre tu Hoja de cálculo de Google (Google Sheets).
// 2. Ve a Extensiones -> Apps Script, borra el contenido y pega este archivo.
// 3. Rellena SECRET_PIN (opcional) y TMDB_API_KEY abajo.
// 4. Pulsa Ctrl+S (Guardar).
// 5. Implementar -> Administrar implementaciones -> Editar (lápiz) ->
//    Versión: Nueva versión -> Implementar.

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

function normalizeTitleKey(raw) {
  var s = String(raw || "").toLowerCase().trim();
  if (s.normalize) {
    s = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }
  return s.replace(/[^a-z0-9]+/g, " ").trim();
}

function parseRatingCell(val) {
  if (val === "" || val === null || val === undefined) return "";
  var n = Number(String(val).replace(",", "."));
  if (isNaN(n)) return "";
  return Math.round(Math.max(0, Math.min(5, n)) * 10) / 10;
}

function computeAvgHalfUp(rS, rR) {
  var vals = [];
  if (rS !== "" && rS !== null && !isNaN(Number(rS))) vals.push(Number(rS));
  if (rR !== "" && rR !== null && !isNaN(Number(rR))) vals.push(Number(rR));
  if (vals.length === 0) return "";
  var raw = vals.reduce(function(a, b) { return a + b; }, 0) / vals.length;
  return Math.floor(raw * 10 + 0.5) / 10;
}

function parseMetaObj(raw) {
  if (!raw) return {};
  if (typeof raw === "object") return raw;
  try {
    var parsed = JSON.parse(String(raw));
    return (parsed && typeof parsed === "object") ? parsed : {};
  } catch (e) {
    return {};
  }
}

function rowToObject(r) {
  var obj = {};
  MOVIE_HEADERS.forEach(function(h, cIdx) {
    obj[h] = cIdx < r.length ? r[cIdx] : "";
  });
  return obj;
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

function statusRankFromLabel(lbl) {
  var s = String(lbl || "").toLowerCase();
  if (s.indexOf("vista") !== -1) return 2;
  if (s.indexOf("viendo") !== -1) return 1;
  return 0;
}

// =========================================================================
// PUENTE TMDB v1.4 (MULTI, PROVIDERS ES, TRÁILERS, IMÁGENES, RECOMENDACIONES)
// =========================================================================
const TMDB_GENRE_MAP = {
  28:"Acción",12:"Aventura",16:"Animación",35:"Comedia",80:"Crimen",
  99:"Documental",18:"Drama",10751:"Familia",14:"Fantasía",36:"Historia",
  27:"Terror",10402:"Música",9648:"Misterio",10749:"Romance",878:"Ciencia ficción",
  10770:"Película de TV",53:"Suspense",10752:"Bélica",37:"Western",
  10759:"Acción y Aventura",10762:"Infantil",10763:"Noticias",10764:"Reality",
  10765:"Sci-Fi y Fantasía",10766:"Telenovela",10767:"Talk Show",10768:"Guerra y Política"
};

function tmdbFetchJson(path, params, skipDefaultLang) {
  if (!TMDB_API_KEY) throw new Error("Falta configurar TMDB_API_KEY en Apps Script.");
  var base = "https://api.themoviedb.org/3" + path;
  var q = ["api_key=" + encodeURIComponent(TMDB_API_KEY)];
  if (!skipDefaultLang) q.push("language=es-ES");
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

function mapTmdbSearchItem(item, forcedType) {
  var mType = forcedType || (item.media_type === "tv" ? "tv" : "movie");
  var relDate = mType === "tv" ? (item.first_air_date || "") : (item.release_date || "");
  var year = relDate ? Number(String(relDate).slice(0, 4)) : null;
  var genres = (item.genre_ids || []).map(function(id) { return TMDB_GENRE_MAP[id] || ""; }).filter(Boolean);
  return {
    tmdbId: item.id,
    mediaType: mType,
    title: (mType === "tv" ? (item.name || item.original_name) : (item.title || item.original_title)) || "",
    originalTitle: (mType === "tv" ? item.original_name : item.original_title) || "",
    year: year || null,
    releaseDate: relDate ? String(relDate).slice(0, 10) : "",
    genres: genres,
    posterUrl: item.poster_path ? ("https://image.tmdb.org/t/p/w500" + item.poster_path) : "",
    backdropUrl: item.backdrop_path ? ("https://image.tmdb.org/t/p/w780" + item.backdrop_path) : "",
    overview: item.overview || "",
    tmdbVote: item.vote_average ? Math.round(Number(item.vote_average) * 10) / 10 : null
  };
}

function handleTmdbSearch(query, mediaFilter) {
  var q = String(query || "").trim();
  if (!q) return [];
  var f = String(mediaFilter || "multi").toLowerCase();
  var endpoint = f === "movie" ? "/search/movie" : (f === "tv" ? "/search/tv" : "/search/multi");
  var data = tmdbFetchJson(endpoint, { query: q, include_adult: "false", page: 1 });
  var rawList = Array.isArray(data.results) ? data.results : [];
  if (endpoint === "/search/multi") {
    rawList = rawList.filter(function(it) { return it && (it.media_type === "movie" || it.media_type === "tv"); });
  }
  return rawList.slice(0, 10).map(function(it) {
    return mapTmdbSearchItem(it, endpoint === "/search/multi" ? null : f);
  });
}

function pickBestTrailerUrl(videosObj) {
  var list = (videosObj && Array.isArray(videosObj.results)) ? videosObj.results : [];
  var yt = list.filter(function(v) { return v && v.site === "YouTube" && v.key; });
  if (yt.length === 0) return "";
  var scoreVideo = function(v) {
    var sc = 0;
    if (v.type === "Trailer") sc += 40;
    else if (v.type === "Teaser") sc += 20;
    if (v.official) sc += 15;
    if (v.iso_639_1 === "es") sc += 25;
    else if (v.iso_639_1 === "en") sc += 10;
    return sc;
  };
  yt.sort(function(a, b) { return scoreVideo(b) - scoreVideo(a); });
  return "https://www.youtube.com/watch?v=" + yt[0].key;
}

function parseProvidersES(wpObj) {
  var es = (wpObj && wpObj.results && wpObj.results.ES) ? wpObj.results.ES : null;
  if (!es) return { link: "", flatrate: [], rent: [], buy: [] };
  var mapList = function(arr) {
    if (!Array.isArray(arr)) return [];
    var seen = {};
    var out = [];
    arr.forEach(function(p) {
      if (!p || !p.provider_name || seen[p.provider_name]) return;
      seen[p.provider_name] = true;
      out.push({
        id: p.provider_id,
        name: p.provider_name,
        logoUrl: p.logo_path ? ("https://image.tmdb.org/t/p/w92" + p.logo_path) : ""
      });
    });
    return out.slice(0, 6);
  };
  return {
    link: es.link || "",
    flatrate: mapList(es.flatrate),
    rent: mapList(es.rent),
    buy: mapList(es.buy)
  };
}

function handleTmdbDetails(tmdbId, mediaType) {
  var id = Number(tmdbId);
  if (!id) throw new Error("tmdbId inválido");
  var mType = String(mediaType || "movie").toLowerCase() === "tv" ? "tv" : "movie";
  var item = tmdbFetchJson("/" + mType + "/" + id, {
    append_to_response: "videos,watch/providers,recommendations,credits",
    include_video_language: "es,en,null"
  });

  var relDate = mType === "tv" ? (item.first_air_date || "") : (item.release_date || "");
  var year = relDate ? Number(String(relDate).slice(0, 4)) : null;
  var genres = (item.genres || []).map(function(g) { return g.name || ""; }).filter(Boolean);
  var runtime = null;
  if (mType === "movie" && item.runtime) {
    runtime = Number(item.runtime);
  } else if (mType === "tv" && Array.isArray(item.episode_run_time) && item.episode_run_time.length > 0) {
    runtime = Number(item.episode_run_time[0]) || null;
  }

  var director = "";
  if (mType === "movie" && item.credits && Array.isArray(item.credits.crew)) {
    var dirObj = item.credits.crew.filter(function(c) { return c && c.job === "Director"; })[0];
    if (dirObj) director = dirObj.name || "";
  } else if (mType === "tv" && Array.isArray(item.created_by) && item.created_by.length > 0) {
    director = item.created_by[0].name || "";
  }

  var cast = (item.credits && Array.isArray(item.credits.cast))
    ? item.credits.cast.slice(0, 4).map(function(c) { return c.name || ""; }).filter(Boolean)
    : [];

  var studio = "";
  if (Array.isArray(item.production_companies) && item.production_companies.length > 0) {
    studio = item.production_companies[0].name || "";
  } else if (mType === "tv" && Array.isArray(item.networks) && item.networks.length > 0) {
    studio = item.networks[0].name || "";
  }

  var collection = (mType === "movie" && item.belongs_to_collection)
    ? { id: item.belongs_to_collection.id, name: item.belongs_to_collection.name || "" }
    : null;

  var recsRaw = (item.recommendations && Array.isArray(item.recommendations.results))
    ? item.recommendations.results.slice(0, 6)
    : [];
  var recommendations = recsRaw.map(function(r) { return mapTmdbSearchItem(r, mType); });

  return {
    tmdbId: item.id,
    mediaType: mType,
    title: (mType === "tv" ? (item.name || item.original_name) : (item.title || item.original_title)) || "",
    year: year || null,
    releaseDate: relDate ? String(relDate).slice(0, 10) : "",
    runtime: runtime,
    genres: genres,
    posterUrl: item.poster_path ? ("https://image.tmdb.org/t/p/w500" + item.poster_path) : "",
    backdropUrl: item.backdrop_path ? ("https://image.tmdb.org/t/p/w780" + item.backdrop_path) : "",
    overview: item.overview || "",
    tmdbVote: item.vote_average ? Math.round(Number(item.vote_average) * 10) / 10 : null,
    tmdbStatus: item.status || "",
    seasonsCount: mType === "tv" ? (Number(item.number_of_seasons) || null) : null,
    episodesCount: mType === "tv" ? (Number(item.number_of_episodes) || null) : null,
    collection: collection,
    director: director,
    studio: studio,
    cast: cast,
    trailerUrl: pickBestTrailerUrl(item.videos),
    providersES: parseProvidersES(item["watch/providers"]),
    recommendations: recommendations
  };
}

function handleTmdbImages(tmdbId, mediaType) {
  var id = Number(tmdbId);
  if (!id) throw new Error("tmdbId inválido");
  var mType = String(mediaType || "movie").toLowerCase() === "tv" ? "tv" : "movie";
  var data = tmdbFetchJson("/" + mType + "/" + id + "/images", {
    include_image_language: "es,en,null"
  }, true);

  var sortBackdrops = function(a, b) {
    var aClean = !a.iso_639_1 ? 2 : (a.iso_639_1 === "es" ? 1 : 0);
    var bClean = !b.iso_639_1 ? 2 : (b.iso_639_1 === "es" ? 1 : 0);
    if (bClean !== aClean) return bClean - aClean;
    return (Number(b.vote_average) || 0) - (Number(a.vote_average) || 0);
  };
  var sortPosters = function(a, b) {
    var aLang = a.iso_639_1 === "es" ? 2 : (a.iso_639_1 === "en" ? 1 : 0);
    var bLang = b.iso_639_1 === "es" ? 2 : (b.iso_639_1 === "en" ? 1 : 0);
    if (bLang !== aLang) return bLang - aLang;
    return (Number(b.vote_average) || 0) - (Number(a.vote_average) || 0);
  };

  var backdrops = (Array.isArray(data.backdrops) ? data.backdrops.slice().sort(sortBackdrops) : [])
    .slice(0, 12)
    .map(function(im) { return "https://image.tmdb.org/t/p/w780" + im.file_path; });
  var posters = (Array.isArray(data.posters) ? data.posters.slice().sort(sortPosters) : [])
    .slice(0, 12)
    .map(function(im) { return "https://image.tmdb.org/t/p/w500" + im.file_path; });

  return { backdrops: backdrops, posters: posters };
}

function handleTmdbCollection(collectionId) {
  var id = Number(collectionId);
  if (!id) throw new Error("collectionId inválido");
  var data = tmdbFetchJson("/collection/" + id, {});
  var parts = Array.isArray(data.parts) ? data.parts.slice() : [];
  parts.sort(function(a, b) {
    var da = String(a.release_date || "9999-99-99");
    var db = String(b.release_date || "9999-99-99");
    return da.localeCompare(db);
  });
  return {
    id: data.id,
    name: data.name || "",
    overview: data.overview || "",
    posterUrl: data.poster_path ? ("https://image.tmdb.org/t/p/w500" + data.poster_path) : "",
    backdropUrl: data.backdrop_path ? ("https://image.tmdb.org/t/p/w780" + data.backdrop_path) : "",
    parts: parts.map(function(p) { return mapTmdbSearchItem(p, "movie"); })
  };
}

function handleTmdbDiscover(mode, genresCsv, seedId, pageNum) {
  var m = String(mode || "trending").toLowerCase();
  var page = Math.max(1, Math.min(10, Number(pageNum) || 1));
  var seen = {};
  var out = [];

  var pushItems = function(arr) {
    if (!Array.isArray(arr)) return;
    arr.forEach(function(it) {
      if (!it || !it.id || seen[it.id]) return;
      seen[it.id] = true;
      out.push(mapTmdbSearchItem(it, "movie"));
    });
  };

  if (m === "now_playing") {
    var np = tmdbFetchJson("/movie/now_playing", { region: "ES", page: page });
    pushItems(np.results);
    return out.slice(0, 18);
  }

  if (m === "for_you") {
    var sid = Number(seedId) || 0;
    if (sid > 0) {
      try {
        var recs = tmdbFetchJson("/movie/" + sid + "/recommendations", { page: 1 });
        pushItems((recs.results || []).slice(0, 10));
      } catch (e) {}
    }
    var discParams = {
      include_adult: "false",
      include_video: "false",
      sort_by: "popularity.desc",
      "vote_average.gte": "7.0",
      "vote_count.gte": "200",
      page: page
    };
    if (genresCsv) discParams.with_genres = String(genresCsv);
    try {
      var disc = tmdbFetchJson("/discover/movie", discParams);
      pushItems(disc.results);
    } catch (e2) {}
    if (out.length === 0) {
      var fb = tmdbFetchJson("/trending/movie/week", { page: 1 });
      pushItems(fb.results);
    }
    return out.slice(0, 20);
  }

  // Default: trending
  var tr = tmdbFetchJson("/trending/movie/week", { page: page });
  pushItems(tr.results);
  return out.slice(0, 18);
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
      return jsonOut({ ok: true, results: handleTmdbSearch(p.q || "", p.type || "multi") });
    }
    if (action === "tmdb_details") {
      return jsonOut({ ok: true, movie: handleTmdbDetails(p.tmdbId, p.type || "movie") });
    }
    if (action === "tmdb_images") {
      return jsonOut({ ok: true, images: handleTmdbImages(p.tmdbId, p.type || "movie") });
    }
    if (action === "tmdb_collection") {
      return jsonOut({ ok: true, collection: handleTmdbCollection(p.collectionId) });
    }
    if (action === "tmdb_discover") {
      return jsonOut({ ok: true, version: 2.0, results: handleTmdbDiscover(p.mode || "trending", p.genres || "", p.seedId || "", p.page || 1) });
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sh = ensureSheet(ss, SHEET_MOVIES, MOVIE_HEADERS);
    var existing = readExistingRowsMatrix(sh);
    var rows = existing.map(rowToObject);

    return jsonOut({
      ok: true,
      version: 2.0,
      tmdbEnabled: Boolean(TMDB_API_KEY),
      rows: rows
    });
  } catch (err) {
    return jsonOut({ ok: false, error: err && err.message ? err.message : String(err) });
  }
}

// =========================================================================
// CONSTRUCCIÓN Y FUSIÓN INTELIGENTE ANTI-SOBRESCRITURA
// =========================================================================
function buildMovieRow(m) {
  var id = String((m && m.id) || ("mov_" + Date.now()));
  var statusLabel = (m && m.status === "watched")
    ? "Vista"
    : ((m && m.status === "watching") ? "Viendo" : "Por ver");
  var genresStr = Array.isArray(m && m.genres) ? m.genres.join(", ") : String((m && m.genres) || "");
  var rS = parseRatingCell(m && m.ratingSebas);
  var rR = parseRatingCell(m && m.ratingRaquel);
  var rAvg = computeAvgHalfUp(rS, rR);
  if (rAvg === "" && m && m.ratingAvg !== null && m.ratingAvg !== undefined && m.ratingAvg !== "") {
    rAvg = parseRatingCell(m.ratingAvg);
  }
  var metaObj = parseMetaObj(m && m.meta);
  if (m && m.mediaType === "tv") metaObj.mediaType = "tv";
  if (m && m.soloMode && (rS === "" || rR === "")) metaObj.soloMode = true;
  if (rS !== "" && rR !== "") delete metaObj.soloMode;

  return {
    id: id,
    row: [
      id,
      String((m && m.title) || "Sin título").trim(),
      statusLabel,
      normalizeIsoDate(m && m.dateWatched),
      rS,
      rR,
      rAvg,
      String((m && m.place) || "").trim(),
      String((m && m.proposedBy) || "").trim(),
      String((m && m.notes) || "").trim(),
      (m && m.tmdbId) ? Number(m.tmdbId) : "",
      (m && m.year) ? Number(m.year) : "",
      (m && m.runtime) ? Number(m.runtime) : "",
      genresStr,
      String((m && m.posterUrl) || "").trim(),
      String((m && m.backdropUrl) || "").trim(),
      String((m && m.overview) || "").trim(),
      Number(m && m.createdAtMs) || Date.now(),
      Number(m && m.updatedAtMs) || Date.now(),
      JSON.stringify(metaObj)
    ]
  };
}

function findMatchingRowIndex(existing, incomingRow, replaceId) {
  var inId = String(incomingRow[0] || "").trim();
  var repId = String(replaceId || "").trim();
  var inTmdb = Number(incomingRow[10]) || 0;
  var inMeta = parseMetaObj(incomingRow[19]);
  var inType = inMeta.mediaType === "tv" ? "tv" : "movie";
  var inTitleKey = normalizeTitleKey(incomingRow[1]);

  for (var i = 0; i < existing.length; i++) {
    var exId = String(existing[i][0] || "").trim();
    if (exId === inId || (repId && exId === repId)) return i;
  }
  if (inTmdb > 0) {
    for (var j = 0; j < existing.length; j++) {
      var exMeta = parseMetaObj(existing[j][19]);
      var exType = exMeta.mediaType === "tv" ? "tv" : "movie";
      if (Number(existing[j][10]) === inTmdb && exType === inType) return j;
    }
  }
  if (inTitleKey) {
    for (var k = 0; k < existing.length; k++) {
      if (normalizeTitleKey(existing[k][1]) === inTitleKey) return k;
    }
  }
  return -1;
}

function mergeRowsSmart(existingRow, incomingRow, opts) {
  opts = opts || {};
  var clearFields = Array.isArray(opts.clearFields) ? opts.clearFields : [];
  var clearMap = {};
  clearFields.forEach(function(f) { clearMap[String(f)] = true; });

  var exS = parseRatingCell(existingRow[4]);
  var exR = parseRatingCell(existingRow[5]);
  var inS = parseRatingCell(incomingRow[4]);
  var inR = parseRatingCell(incomingRow[5]);

  var finalS = (inS !== "") ? inS : (clearMap.ratingSebas ? "" : exS);
  var finalR = (inR !== "") ? inR : (clearMap.ratingRaquel ? "" : exR);

  var mergedOtherVote = Boolean(
    (finalS !== "" && finalR !== "") &&
    ((exS !== "" && inS === "" && inR !== "") || (exR !== "" && inR === "" && inS !== ""))
  );

  var exRank = statusRankFromLabel(existingRow[2]);
  var inRank = statusRankFromLabel(incomingRow[2]);
  var finalStatus = (inRank >= exRank || opts.allowStatusDowngrade)
    ? String(incomingRow[2] || "Por ver")
    : String(existingRow[2] || "Por ver");

  if (finalStatus === "Por ver") {
    finalS = "";
    finalR = "";
  }
  var finalAvg = (finalStatus !== "Por ver") ? computeAvgHalfUp(finalS, finalR) : "";

  var pickStr = function(exVal, inVal, fieldKey) {
    var sIn = String(inVal || "").trim();
    if (sIn !== "") return sIn;
    if (clearMap[fieldKey]) return "";
    return String(exVal || "").trim();
  };
  var pickNum = function(exVal, inVal) {
    var nIn = Number(inVal);
    if (inVal !== "" && inVal !== null && inVal !== undefined && !isNaN(nIn) && nIn > 0) return nIn;
    var nEx = Number(exVal);
    if (exVal !== "" && exVal !== null && exVal !== undefined && !isNaN(nEx) && nEx > 0) return nEx;
    return "";
  };

  var exNotes = String(existingRow[9] || "").trim();
  var inNotes = String(incomingRow[9] || "").trim();
  var finalNotes = inNotes;
  if (!inNotes && !clearMap.notes) {
    finalNotes = exNotes;
  } else if (mergedOtherVote && exNotes && inNotes && exNotes !== inNotes && inNotes.indexOf(exNotes) === -1) {
    finalNotes = exNotes + " · " + inNotes;
  }

  var exMeta = parseMetaObj(existingRow[19]);
  var inMeta = parseMetaObj(incomingRow[19]);
  var mergedMeta = {};
  Object.keys(exMeta).forEach(function(k) { mergedMeta[k] = exMeta[k]; });
  Object.keys(inMeta).forEach(function(k) {
    if (inMeta[k] === null || inMeta[k] === undefined || inMeta[k] === false) {
      if (k === "priority" || k === "soloMode") delete mergedMeta[k];
      else if (inMeta[k] === null || inMeta[k] === undefined) delete mergedMeta[k];
      else mergedMeta[k] = inMeta[k];
    } else {
      mergedMeta[k] = inMeta[k];
    }
  });
  if (finalS !== "" && finalR !== "") delete mergedMeta.soloMode;
  if (clearMap.soloMode) delete mergedMeta.soloMode;
  if (clearMap.priority) delete mergedMeta.priority;
  if (Array.isArray(exMeta.rewatches) || Array.isArray(inMeta.rewatches)) {
    var rwMap = {};
    var rwList = [];
    var addRw = function(arr) {
      if (!Array.isArray(arr)) return;
      arr.forEach(function(item) {
        if (!item || typeof item !== "object") return;
        var k = String(item.dateWatched || "") + "|" + String(item.ratingSebas || "") + "|" + String(item.ratingRaquel || "");
        if (!rwMap[k]) { rwMap[k] = true; rwList.push(item); }
      });
    };
    addRw(exMeta.rewatches);
    addRw(inMeta.rewatches);
    if (rwList.length > 0) mergedMeta.rewatches = rwList;
  }

  var finalDate = (finalStatus === "Vista")
    ? pickStr(existingRow[3], incomingRow[3], "dateWatched")
    : "";

  var mergedRow = [
    String(existingRow[0] || incomingRow[0]).trim(),
    pickStr(existingRow[1], incomingRow[1], "title"),
    finalStatus,
    finalDate,
    finalS,
    finalR,
    finalAvg,
    pickStr(existingRow[7], incomingRow[7], "place"),
    pickStr(existingRow[8], incomingRow[8], "proposedBy"),
    finalNotes,
    pickNum(existingRow[10], incomingRow[10]),
    pickNum(existingRow[11], incomingRow[11]),
    pickNum(existingRow[12], incomingRow[12]),
    pickStr(existingRow[13], incomingRow[13], "genres"),
    pickStr(existingRow[14], incomingRow[14], "posterUrl"),
    pickStr(existingRow[15], incomingRow[15], "backdropUrl"),
    pickStr(existingRow[16], incomingRow[16], "overview"),
    Math.min(Number(existingRow[17]) || Date.now(), Number(incomingRow[17]) || Date.now()),
    Date.now(),
    JSON.stringify(mergedMeta)
  ];

  return { row: mergedRow, mergedOtherVote: mergedOtherVote };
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
      return jsonOut({ ok: true, version: 2.0, deletedId: targetId, total: kept.length });
    }

    if (action === "batchUpsert") {
      var list = Array.isArray(body.movies) ? body.movies : [];
      var working = existing.slice();
      list.forEach(function(m) {
        if (!m || !m.title) return;
        var built = buildMovieRow(m);
        var idx = findMatchingRowIndex(working, built.row, "");
        if (idx >= 0) {
          working[idx] = mergeRowsSmart(working[idx], built.row, { allowStatusDowngrade: true }).row;
        } else {
          working.push(built.row);
        }
      });

      writeFullRowsMatrix(sh, working);
      rebuildSummarySheet(ss, working);
      return jsonOut({ ok: true, version: 2.0, batchSaved: true, count: list.length, total: working.length });
    }

    var m = body.movie || {};
    var built = buildMovieRow(m);
    var replaceId = body.replaceId ? String(body.replaceId).trim() : "";
    var matchIdx = findMatchingRowIndex(existing, built.row, replaceId);
    var finalRow = built.row;
    var mergedOtherVote = false;

    if (matchIdx >= 0) {
      var mergedRes = mergeRowsSmart(existing[matchIdx], built.row, {
        clearFields: body.clearFields,
        allowStatusDowngrade: Boolean(body.allowStatusDowngrade)
      });
      finalRow = mergedRes.row;
      mergedOtherVote = mergedRes.mergedOtherVote;
      existing[matchIdx] = finalRow;
    } else {
      existing.push(finalRow);
    }

    writeFullRowsMatrix(sh, existing);
    rebuildSummarySheet(ss, existing);
    return jsonOut({
      ok: true,
      version: 2.0,
      id: String(finalRow[0]),
      total: existing.length,
      mergedWithRemote: mergedOtherVote,
      movie: rowToObject(finalRow)
    });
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
  var watchedMovies = 0, watchlistMovies = 0, seriesCount = 0, mins = 0;
  var sumS = 0, cntS = 0, sumR = 0, cntR = 0, sumDiff = 0, cntBoth = 0, perfect5 = 0;

  vals.forEach(function(r) {
    if (!r[0]) return;
    var meta = parseMetaObj(r[19]);
    var isTv = meta.mediaType === "tv";
    if (isTv) { seriesCount++; return; }

    var isW = String(r[2]).toLowerCase().indexOf("vista") !== -1;
    if (isW) {
      watchedMovies++;
      mins += Number(r[12]) || 0;
    } else {
      watchlistMovies++;
    }
    var s = parseRatingCell(r[4]);
    var q = parseRatingCell(r[5]);
    if (s !== "") { sumS += s; cntS++; }
    if (q !== "") { sumR += q; cntR++; }
    if (s !== "" && q !== "") {
      sumDiff += Math.abs(s - q);
      cntBoth++;
      if (s === 5 && q === 5) perfect5++;
    }
  });

  var aff = cntBoth > 0 ? Math.max(0, Math.round((1 - (sumDiff / cntBoth) / 5) * 100)) + "%" : "-";
  var rows = [
    ["Películas vistas", watchedMovies],
    ["Películas por ver", watchlistMovies],
    ["Series / Anime", seriesCount],
    ["Horas de cine", Number((mins / 60).toFixed(1))],
    ["Media Sebas (pelis)", cntS > 0 ? Number((sumS / cntS).toFixed(2)) : "-"],
    ["Media Raquel (pelis)", cntR > 0 ? Number((sumR / cntR).toFixed(2)) : "-"],
    ["Afinidad de pareja", aff],
    ["Obras maestras (5.0 ambos)", perfect5]
  ];
  sumSh.getRange(2, 1, rows.length, 2).setValues(rows);
}
