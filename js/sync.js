// =========================================================================
// FILMOTECA v1.1 — MÓDULO SYNC (GOOGLE SHEETS, PUENTE TMDB, RECUPERACIÓN, OFFLINE)
// =========================================================================
function normalizeExecUrl(url) {
  if (typeof url !== 'string') return '';
  let t = url.trim();
  if (!t) return '';
  t = t.replace(/\/macros\/u\/\d+\/s\//, '/macros/s/');
  const execIdx = t.indexOf('/exec');
  if (execIdx !== -1) t = t.slice(0, execIdx + 5);
  return t;
}

function isValidExecUrl(url) {
  const t = normalizeExecUrl(url);
  return t.startsWith('https://script.google.com/') && !t.includes('PEGA_AQUI') && t.endsWith('/exec');
}

function getSavedSheetsUrl() {
  try {
    const s = localStorage.getItem(KEYS.SHEETS_URL);
    if (isValidExecUrl(s)) return normalizeExecUrl(s);
  } catch (e) {}
  if (isValidExecUrl(GOOGLE_SHEETS_API_URL)) return normalizeExecUrl(GOOGLE_SHEETS_API_URL);
  return '';
}

function getSavedPin() {
  try { return (localStorage.getItem(KEYS.SHEETS_PIN) || '').trim(); } catch (e) { return ''; }
}

async function fetchSheetsJson(url, options = {}) {
  let res;
  try {
    res = await fetch(url, { redirect: 'follow', ...options });
  } catch (netErr) {
    const raw = String(netErr?.message || '');
    if (/load failed|failed to fetch|networkerror/i.test(raw)) {
      throw new Error('Google bloqueó la conexión. En Apps Script revisa "Ejecutar como: Yo" y "Quién tiene acceso: Cualquier usuario".');
    }
    throw netErr;
  }
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch (e) {
    throw new Error('Google no devolvió JSON. Verifica que tu Apps Script esté implementado para "Cualquier usuario".');
  }
  if (!res.ok || data.ok === false) {
    throw new Error(data.error || `Error HTTP ${res.status}`);
  }
  return data;
}

function mapSheetRowsToMovies(rows) {
  return (rows || []).filter((r) => r && r.id && r.titulo).map((r) => {
    let meta = {};
    if (r.metaJson) { try { meta = JSON.parse(r.metaJson); } catch (e) {} }
    return normalizeMovieRecord({
      id: String(r.id).trim(),
      title: String(r.titulo).trim(),
      status: String(r.estado || '').toLowerCase().includes('vista') ? 'watched' : (String(r.estado || '').toLowerCase().includes('viendo') ? 'watching' : 'watchlist'),
      dateWatched: r.fechaVista,
      ratingSebas: r.notaSebas,
      ratingRaquel: r.notaRaquel,
      ratingAvg: r.notaMedia,
      place: r.lugar,
      proposedBy: r.propuestaPor,
      notes: r.notas,
      tmdbId: r.tmdbId,
      year: r.anio,
      runtime: r.duracionMin,
      genres: r.generos,
      posterUrl: r.posterUrl,
      backdropUrl: r.backdropUrl,
      overview: r.overview,
      createdAtMs: r.createdAtMs,
      updatedAtMs: r.updatedAtMs,
      meta,
      source: 'sheets',
      pendingSync: false,
    });
  });
}

function activateLocalMode(reason = '') {
  syncState.mode = 'local';
  syncState.connected = false;
  syncState.isLoading = false;
  syncState.errorMessage = reason;
  renderSyncBadge();
  renderActiveTab();
}

async function flushOfflineQueue() {
  const url = syncState.apiUrl || getSavedSheetsUrl();
  const pin = syncState.pin || getSavedPin();
  if (!url) return { uploaded: 0, deleted: 0 };

  let deleted = 0;
  let uploaded = 0;

  if (pendingDeletes.length > 0) {
    for (let i = 0; i < pendingDeletes.length; i++) {
      const delId = pendingDeletes[i];
      await fetchSheetsJson(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'delete', pin: pin || '', id: delId }),
      });
      deleted++;
    }
    pendingDeletes = [];
    savePendingDeletesLocal();
  }

  const pendingList = movies.filter((m) => m.pendingSync);
  if (pendingList.length >= 2) {
    const cleanBatch = pendingList.map((m) => ({ ...m, source: 'sheets', pendingSync: false }));
    await fetchSheetsJson(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'batchUpsert', pin: pin || '', movies: cleanBatch }),
    });
    pendingList.forEach((m) => { m.source = 'sheets'; m.pendingSync = false; });
    saveMoviesLocal();
    uploaded = pendingList.length;
  } else if (pendingList.length === 1) {
    const m = pendingList[0];
    await fetchSheetsJson(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'upsert', pin: pin || '', movie: { ...m, source: 'sheets', pendingSync: false } }),
    });
    m.source = 'sheets';
    m.pendingSync = false;
    saveMoviesLocal();
    uploaded = 1;
  }

  return { uploaded, deleted };
}

async function syncFromSheets({ silent = false } = {}) {
  const url = syncState.apiUrl || getSavedSheetsUrl();
  const pin = syncState.pin || getSavedPin();
  if (!url) {
    activateLocalMode('Pega tu URL /exec de Google Apps Script para sincronizar.');
    return false;
  }

  syncState.apiUrl = url;
  syncState.pin = pin;
  syncState.isLoading = true;
  if (!syncState.connected) {
    syncState.mode = 'connecting';
    renderSyncBadge();
  }

  try {
    const flushStats = await flushOfflineQueue();
    const sep = url.includes('?') ? '&' : '?';
    const pinParam = pin ? `&pin=${encodeURIComponent(pin)}` : '';
    const data = await fetchSheetsJson(`${url}${sep}action=list&t=${Date.now()}${pinParam}`);

    syncState.serverTmdbEnabled = Boolean(data.tmdbEnabled);
    const remoteMovies = mapSheetRowsToMovies(data.rows || []).filter((rm) => !pendingDeletes.includes(rm.id));

    let newlyNeedsMyVote = 0;
    let newlyRevealed = 0;
    if (remoteMovies.length > 0) {
      const prevMap = new Map(movies.map((m) => [m.id, m]));
      const remoteMap = new Map(remoteMovies.map((m) => [m.id, m]));
      const merged = [...remoteMovies];
      // Nunca perder películas locales pendientes o de seed que aún no estén en Sheets
      movies.forEach((lm) => {
        if (!remoteMap.has(lm.id) && (lm.pendingSync || lm.source === 'seed')) {
          merged.push(lm);
        }
      });

      // Detectar novedades desde el otro móvil (nuevo voto oculto o peli recién revelada)
      remoteMovies.forEach((rm) => {
        const pm = prevMap.get(rm.id);
        const nowVs = getMovieVoteState(rm);
        const prevVs = pm ? getMovieVoteState(pm) : null;
        if (nowVs.needsMyVote && (!prevVs || !prevVs.needsMyVote)) newlyNeedsMyVote++;
        if (nowVs.bothVoted && prevVs && prevVs.waitingOnOther) newlyRevealed++;
      });

      movies = merged;
      saveMoviesLocal();
    }

    syncState.mode = 'sheets';
    syncState.connected = true;
    syncState.errorMessage = '';
    syncState.isLoading = false;
    syncState.lastSyncedAt = Date.now();
    renderSyncBadge();
    updateHeaderSubtitle();
    renderActiveTab();

    if (newlyRevealed > 0) {
      launchCelebrationSparkles();
      showToast(`★ ¡${newlyRevealed === 1 ? 'Una película acaba de revelarse' : `${newlyRevealed} películas reveladas`}!`, 'gold');
    } else if (newlyNeedsMyVote > 0) {
      showToast(`🔒 ${newlyNeedsMyVote === 1 ? 'Hay 1 película esperando tu nota' : `Hay ${newlyNeedsMyVote} películas esperando tu nota`}`, 'gold');
    } else if (flushStats.uploaded > 0 || flushStats.deleted > 0) {
      showToast(`Sincronizado (${flushStats.uploaded} subidas · ${flushStats.deleted} borradas)`, 'success');
    } else if (!silent) {
      showToast('Sincronizado con Google Sheets', 'success');
    }
    return true;
  } catch (err) {
    console.warn('Error Sheets:', err);
    activateLocalMode(err.message || 'Sin conexión con Sheets.');
    if (!silent) showToast('Sin conexión · cambios protegidos en local', 'danger');
    return false;
  }
}

async function uploadAllLocalToSheets() {
  const url = syncState.apiUrl || getSavedSheetsUrl();
  const pin = syncState.pin || getSavedPin();
  if (!url) {
    showToast('Conecta primero tu URL de Google Apps Script', 'danger');
    return;
  }
  showToast(`Subiendo ${movies.length} películas a Sheets...`, 'neutral');
  try {
    const cleanList = movies.map((m) => ({ ...m, source: 'sheets', pendingSync: false }));
    await fetchSheetsJson(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'batchUpsert', pin: pin || '', movies: cleanList }),
    });
    movies.forEach((m) => { m.source = 'sheets'; m.pendingSync = false; });
    saveMoviesLocal();
    renderSyncBadge();
    showToast(`¡${movies.length} películas guardadas en Google Sheets!`, 'success');
  } catch (err) {
    showToast(`Error subiendo: ${err.message}`, 'danger');
  }
}

// =========================================================================
// AUTO-COMPLETAR PORTADAS Y METADATOS DE TMDB (CONCURRENCIA CONTROLADA)
// =========================================================================
function cleanTitleForTmdbSearch(title) {
  let s = String(title || '').trim();
  s = s.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]/gu, '').trim();
  const overrides = {
    'rapunzel': 'Enredados',
    'toy story 1': 'Toy Story',
    'cars 1': 'Cars',
    'frozen 1': 'Frozen',
    'shrek 1': 'Shrek',
    'the amazing spider-man 1': 'The Amazing Spider-Man',
    'cómo entrenar a tu dragón 1': 'Cómo entrenar a tu dragón',
    'el secreto de la calabaza mágica': 'The Secret of the Magic Gourd',
    'lego movie': 'La LEGO película',
  };
  const key = s.toLowerCase();
  return overrides[key] || s;
}

function needsV14TmdbEnrich(m) {
  if (!m.posterUrl || !m.tmdbId) return true;
  const mt = m.meta || {};
  return !mt.releaseDate && !mt.director && !mt.studio && !mt.trailerUrl && mt.tmdbVote === undefined;
}

async function openTmdbBatchEnrichModal({ includeMetadataUpgrade = false } = {}) {
  if (!isTmdbReady()) {
    showToast('Configura primero TMDB_API_KEY en Apps Script o pégala abajo', 'danger');
    return;
  }
  const missing = includeMetadataUpgrade
    ? movies.filter(needsV14TmdbEnrich)
    : movies.filter((m) => !m.posterUrl || !m.tmdbId);

  if (missing.length === 0) {
    showToast('Todas tus películas y series ya tienen los datos TMDB completos', 'success');
    return;
  }

  let cancelled = false;
  let done = 0;
  let updated = 0;

  const renderProgress = (currentTitle = '') => {
    const pct = Math.round((done / Math.max(1, missing.length)) * 100);
    openModal({
      title: includeMetadataUpgrade ? 'Actualizando metadatos TMDB v1.5' : 'Completando portadas con TMDB',
      subtitle: `${done} de ${missing.length} títulos · ${updated} actualizados`,
      bodyHtml: `
        <div class="space-y-3">
          <div class="score-bar-track" style="height:10px;">
            <div class="score-bar-fill" style="width:${pct}%; background:linear-gradient(90deg,#E11D48,#F59E0B);"></div>
          </div>
          <div class="text-xs font-semibold text-inkMuted text-center truncate">
            ${currentTitle ? `Consultando: <strong class="text-ink">${esc(currentTitle)}</strong>` : 'Preparando...'}
          </div>
          <p class="text-[11px] text-inkMuted text-center leading-relaxed">
            No toca tus notas ni fechas: solo añade fecha de estreno, tráiler, saga, director, estudio y nota global.
          </p>
        </div>
      `,
      actions: [{
        label: 'Detener',
        onClick: () => { cancelled = true; },
      }],
    });
  };

  renderProgress(missing[0].title);

  const CHUNK = 3;
  for (let i = 0; i < missing.length; i += CHUNK) {
    if (cancelled) break;
    const slice = missing.slice(i, i + CHUNK);
    renderProgress(slice.map((x) => x.title).join(' · '));

    await Promise.all(slice.map(async (m) => {
      if (cancelled) return;
      try {
        let mType = isTvItem(m) ? 'tv' : 'movie';
        let targetId = m.tmdbId;
        let baseBest = null;

        if (!targetId) {
          const q = cleanTitleForTmdbSearch(m.title);
          const results = await searchTmdbMovies(q, 'multi');
          if (results && results.length > 0) {
            baseBest = results[0];
            targetId = baseBest.tmdbId;
            mType = baseBest.mediaType === 'tv' ? 'tv' : 'movie';
          }
        }

        if (targetId) {
          let details = baseBest;
          try {
            const full = await fetchTmdbMovieDetails(targetId, mType, { force: true });
            if (full) details = full;
          } catch (e) {}

          if (details) {
            const enriched = mergeTmdbDetailsIntoMovie(m, details, { overwriteVisuals: false });
            Object.assign(m, enriched, { updatedAtMs: Date.now(), pendingSync: true });
            updated++;
          }
        }
      } catch (err) {
        console.warn('TMDB enrich skip:', m.title, err);
      } finally {
        done++;
      }
    }));

    saveMoviesLocal();
    renderProgress(slice[slice.length - 1]?.title || '');
  }

  closeModal();
  renderSyncBadge();
  updateHeaderSubtitle();
  renderActiveTab();
  showToast(`TMDB completado: ${updated} de ${done} títulos actualizados`, 'success');

  if (updated > 0 && syncState.connected && syncState.apiUrl) {
    await uploadAllLocalToSheets();
  }
}

// =========================================================================
// BADGE DE ESTADO, SERVICE WORKER Y MODAL DE AJUSTES
// =========================================================================
function renderSyncBadge() {
  const btn = document.getElementById('btn-sync-settings');
  const dot = document.getElementById('sync-dot');
  const label = document.getElementById('sync-label');
  const diaryDot = document.getElementById('nav-diary-badge');
  if (!btn || !dot || !label) return;

  const pending = getPendingSyncCount();
  if (diaryDot) diaryDot.classList.toggle('hidden', pending === 0);

  if (syncState.connected && pending === 0) {
    btn.className = 'header-dock-sync is-healthy btn-tap';
    btn.title = 'Google Sheets conectado';
    dot.className = 'sync-status-dot is-ok';
    label.className = 'hidden';
  } else if (syncState.mode === 'connecting') {
    btn.className = 'header-dock-sync is-syncing btn-tap';
    dot.className = 'sync-status-dot is-busy animate-pulse';
    label.className = 'header-sync-text';
    label.textContent = 'Sync…';
  } else if (pending > 0) {
    btn.className = 'header-dock-sync is-pending btn-tap';
    dot.className = 'sync-status-dot is-warn animate-pulse';
    label.className = 'header-sync-text tabular-nums';
    label.textContent = `${pending} pend.`;
  } else {
    btn.className = 'header-dock-sync is-local btn-tap';
    dot.className = 'sync-status-dot is-warn';
    label.className = 'header-sync-text';
    label.textContent = 'Local';
  }
}

function registerOfflineServiceWorker() {
  if (!('serviceWorker' in navigator)) { syncState.swStatus = 'unsupported'; return; }
  if (location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') {
    syncState.swStatus = 'local_file';
    return;
  }
  navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' })
    .then(() => { syncState.swStatus = 'active'; })
    .catch(() => { syncState.swStatus = 'error'; });
}

function exportMoviesCsv() {
  const headers = [
    'id','titulo','estado','fechaVista','notaSebas','notaRaquel','notaMedia',
    'lugar','propuestaPor','notas','tmdbId','anio','duracionMin','generos',
    'posterUrl','backdropUrl','overview','createdAtMs','updatedAtMs','metaJson'
  ];
  const escCsv = (v) => {
    const s = String(v ?? '');
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [headers.join(',')];
  movies.forEach((m) => {
    lines.push([
      m.id, m.title, m.status === 'watched' ? 'Vista' : (m.status === 'watching' ? 'Viendo' : 'Por ver'), m.dateWatched || '',
      m.ratingSebas ?? '', m.ratingRaquel ?? '', m.ratingAvg ?? '',
      m.place || '', m.proposedBy || '', m.notes || '',
      m.tmdbId || '', m.year || '', m.runtime || '', (m.genres || []).join(', '),
      m.posterUrl || '', m.backdropUrl || '', m.overview || '',
      m.createdAtMs || '', m.updatedAtMs || '', JSON.stringify(m.meta || (m.soloMode ? { soloMode: true } : {}))
    ].map(escCsv).join(','));
  });
  const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `filmoteca_${todayISO()}.csv`;
  a.click();
  showToast('CSV exportado para Google Sheets', 'success');
}

function openSyncSettingsModal() {
  const currentUrl = syncState.apiUrl || getSavedSheetsUrl();
  const currentPin = syncState.pin || getSavedPin();
  const currentTmdb = syncState.tmdbKey || getSavedTmdbKey();
  const pending = getPendingSyncCount();
  const missingCovers = movies.filter((m) => !m.posterUrl || !m.tmdbId).length;
  const missingV14Meta = movies.filter(needsV14TmdbEnrich).length;
  const missingSeedCount = getMissingSeedMovies().length;
  const lastTxt = syncState.lastSyncedAt
    ? new Date(syncState.lastSyncedAt).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
    : 'Sin sincronizar';

  const bodyHtml = `
    <div class="space-y-4">
      <div class="hero-cinema p-4">
        <div class="hero-top-rail"></div>
        <div class="flex items-center justify-between gap-2 relative z-10">
          <div class="min-w-0">
            <span class="status-pill ${syncState.connected ? 'is-watched on-photo' : 'is-watchlist on-photo'}">
              ${syncState.connected ? '● Sheets activo' : '● Modo local'}
            </span>
            <div class="font-display text-base font-extrabold text-white mt-1.5">
              ${movies.length} películas · ${movies.filter((m) => m.status === 'watched').length} vistas
            </div>
            <div class="font-mono-num text-[10.5px] text-white/70 mt-0.5">
              Últ. sync: ${esc(lastTxt)} · TMDB: ${isTmdbReady() ? (syncState.serverTmdbEnabled ? 'Puente Sheets ✓' : 'Clave local ✓') : 'Pendiente'}
            </div>
          </div>
          <span class="font-mono-num px-2.5 py-1 rounded-xl bg-white/10 border border-white/15 text-xs font-extrabold text-amber-300 shrink-0">${APP_VERSION}</span>
        </div>
        ${syncState.errorMessage && !syncState.connected ? `<div class="mt-2.5 pt-2 border-t border-white/10 text-[11px] text-amber-200">${esc(syncState.errorMessage)}</div>` : ''}
      </div>

      ${missingSeedCount > 0 ? `
        <div class="p-3.5 rounded-xl border space-y-2" style="background:rgba(225,29,72,0.08); border-color:rgba(225,29,72,0.32);">
          <div class="text-xs font-extrabold text-ink">Faltan ${missingSeedCount} películas de vuestra lista inicial de Notion</div>
          <p class="text-[11px] text-inkMuted leading-relaxed">
            Puedes recuperarlas en 1 toque sin perder las portadas ni notas de las ${movies.length} que ya tienes.
          </p>
          <button type="button" id="btn-restore-seed" class="btn-tap btn-primary-pro w-full py-2.5 px-3 rounded-xl text-xs font-extrabold">
            Recuperar las ${missingSeedCount} películas faltantes →
          </button>
        </div>
      ` : ''}

      ${pending > 0 && currentUrl ? `
        <div class="p-3 rounded-xl bg-surfaceAlt border flex items-center justify-between gap-2 text-xs">
          <span>Tienes <strong>${pending}</strong> cambios pendientes en cola.</span>
          <button type="button" id="btn-flush-now" class="btn-tap btn-gold-pro px-3 py-1.5 rounded-lg text-[11px] font-bold shrink-0">Subir ahora</button>
        </div>
      ` : ''}

      <!-- Google Sheets -->
      <div class="space-y-2.5">
        <div>
          <label for="cfg-sheets-url" class="block text-xs font-bold mb-1">URL de Google Apps Script (/exec)</label>
          <input id="cfg-sheets-url" type="url" value="${esc(currentUrl)}" placeholder="https://script.google.com/macros/s/.../exec"
            class="w-full input-pro rounded-xl px-3 py-2.5 text-xs font-mono" />
        </div>
        <div class="grid grid-cols-2 gap-2">
          <div>
            <label for="cfg-sheets-pin" class="block text-xs font-bold mb-1">PIN secreto (opcional)</label>
            <input id="cfg-sheets-pin" type="password" value="${esc(currentPin)}" placeholder="Ej. 4829"
              class="w-full input-pro rounded-xl px-3 py-2 text-xs" />
          </div>
          <div>
            <label for="cfg-tmdb-key" class="block text-xs font-bold mb-1">TMDB API Key (opcional)</label>
            <input id="cfg-tmdb-key" type="password" value="${esc(currentTmdb)}" placeholder="Si no está en Script"
              class="w-full input-pro rounded-xl px-3 py-2 text-xs font-mono" />
          </div>
        </div>
      </div>

      <!-- Acciones de Migración y TMDB -->
      <div class="pt-3 border-t space-y-2">
        <div class="text-xs font-bold">Herramientas de migración y portadas</div>
        <button type="button" id="btn-enrich-tmdb" ${!isTmdbReady() || missingV14Meta === 0 ? 'disabled' : ''}
          class="btn-tap btn-gold-pro w-full py-2.5 px-3 rounded-xl text-xs font-extrabold disabled:opacity-40">
          ${missingCovers > 0
            ? `Descargar portadas y metadatos TMDB (${missingV14Meta} títulos)`
            : (missingV14Meta > 0
              ? `Enriquecer fichas TMDB v1.5 (${missingV14Meta} · tráiler, estrenos, sagas)`
              : 'Todas las fichas TMDB están al día ✓')}
        </button>
        ${currentUrl ? `
          <button type="button" id="btn-upload-all-sheets"
            class="btn-tap btn-secondary-pro w-full py-2.5 px-3 rounded-xl text-xs font-bold">
            Subir las ${movies.length} películas locales a Google Sheets
          </button>
        ` : ''}
      </div>

      <!-- Perfil de este móvil -->
      <div class="pt-3 border-t space-y-2">
        <div class="flex items-center justify-between gap-2">
          <div>
            <div class="text-xs font-bold">Perfil de este dispositivo</div>
            <div class="text-[11px] text-inkMuted">Controla el voto oculto automático entre vuestros móviles</div>
          </div>
          <button type="button" id="btn-change-device-user" class="btn-tap btn-secondary-pro px-3 py-1.5 rounded-xl text-[11px] font-bold shrink-0">
            ${deviceUser === 'sebas' ? esc(profiles.sebas.name) : (deviceUser === 'raquel' ? esc(profiles.raquel.name) : (deviceUser === 'shared' ? 'Compartido' : 'Sin elegir'))}
          </button>
        </div>
      </div>

      <!-- Respaldo -->
      <div class="pt-3 border-t space-y-2">
        <div class="text-xs font-bold">Copia de seguridad</div>
        <div class="grid grid-cols-3 gap-2">
          <button type="button" id="btn-export-csv" class="btn-tap btn-secondary-pro py-2 px-2 rounded-xl text-[11px] font-bold">CSV Sheets</button>
          <button type="button" id="btn-export-json" class="btn-tap btn-secondary-pro py-2 px-2 rounded-xl text-[11px] font-bold">Backup JSON</button>
          <label class="btn-tap btn-secondary-pro py-2 px-2 rounded-xl text-[11px] font-bold text-center cursor-pointer">
            Importar
            <input id="input-import-json" type="file" accept=".json,application/json" class="hidden" />
          </label>
        </div>
      </div>
    </div>
  `;

  openModal({
    title: 'Sincronización y TMDB',
    subtitle: 'Google Sheets privado + autocompletado de cine',
    bodyHtml,
    actions: [
      { label: 'Cerrar' },
      {
        label: 'Guardar y conectar',
        className: 'btn-tap btn-primary-pro px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold',
        keepOpen: true,
        onClick: async () => {
          const u = normalizeExecUrl(document.getElementById('cfg-sheets-url')?.value || '');
          const p = (document.getElementById('cfg-sheets-pin')?.value || '').trim();
          const t = (document.getElementById('cfg-tmdb-key')?.value || '').trim();
          try {
            localStorage.setItem(KEYS.SHEETS_PIN, p);
            localStorage.setItem(KEYS.TMDB_KEY, t);
          } catch (e) {}
          syncState.pin = p;
          syncState.tmdbKey = t;

          if (!u) {
            try { localStorage.removeItem(KEYS.SHEETS_URL); } catch (e) {}
            syncState.apiUrl = '';
            closeModal();
            activateLocalMode('Trabajando en modo local.');
            showToast(t ? 'Clave TMDB guardada en local' : 'Cambiado a modo local', 'success');
            return;
          }
          if (!isValidExecUrl(u)) {
            showToast('La URL debe terminar en /exec', 'danger');
            return;
          }
          try { localStorage.setItem(KEYS.SHEETS_URL, u); } catch (e) {}
          syncState.apiUrl = u;
          closeModal();
          showToast('Conectando con Google Sheets...', 'neutral');
          await syncFromSheets({ silent: false });
        },
      },
    ],
  });

  setTimeout(() => {
    document.getElementById('btn-restore-seed')?.addEventListener('click', () => {
      const added = restoreMissingSeedMovies();
      renderSyncBadge();
      updateHeaderSubtitle();
      renderActiveTab();
      showToast(`¡${added} películas recuperadas! Total: ${movies.length}`, 'success');
      openSyncSettingsModal();
    });
    document.getElementById('btn-change-device-user')?.addEventListener('click', () => { pushCurrentModalToStack(() => openSyncSettingsModal()); openDeviceUserModal(); });
    document.getElementById('btn-flush-now')?.addEventListener('click', () => { closeModal(); syncFromSheets({ silent: false }); });
    document.getElementById('btn-enrich-tmdb')?.addEventListener('click', () => openTmdbBatchEnrichModal({ includeMetadataUpgrade: true }));
    document.getElementById('btn-upload-all-sheets')?.addEventListener('click', () => uploadAllLocalToSheets());
    document.getElementById('btn-export-csv')?.addEventListener('click', () => exportMoviesCsv());
    document.getElementById('btn-export-json')?.addEventListener('click', () => {
      const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), profiles, movies }, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `filmoteca_backup_${todayISO()}.json`;
      a.click();
      showToast('Backup JSON descargado', 'success');
    });
    document.getElementById('input-import-json')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          if (Array.isArray(parsed.movies)) {
            movies = parsed.movies.map(normalizeMovieRecord);
            saveMoviesLocal();
          }
          if (parsed.profiles?.sebas && parsed.profiles?.raquel) {
            profiles = parsed.profiles;
            saveProfilesLocal();
          }
          closeModal();
          renderActiveTab();
          showToast(`Importadas ${movies.length} películas`, 'success');
        } catch (err) {
          showToast('Archivo JSON no válido', 'danger');
        }
      };
      reader.readAsText(file);
    });
  }, 20);
}

function openPatchNotesModal() {
  openModal({
    title: 'Filmoteca v1.5',
    subtitle: 'Sagas, Estudios/Directores, Hot Takes, Rewatch y Wrapped anual',
    bodyHtml: `
      <div class="space-y-3 text-xs leading-relaxed">
        <div class="hero-cinema p-4">
          <div class="hero-top-rail"></div>
          <div class="font-mono-num text-[10px] font-bold uppercase tracking-widest text-amber-300">Edición completa v1.5</div>
          <div class="font-display text-base font-extrabold text-white mt-1">Todo el roadmap cerrado en un despliegue</div>
          <p class="text-[11px] text-white/75 mt-1">Incluye v1.3 (fusión entre móviles, auto-refresco, duelos 1 vs 1) + v1.4 (TMDB a fondo y series ligeras) + v1.5.</p>
        </div>
        <div class="card-pro p-3.5 space-y-2.5">
          <div><strong>Sagas automáticas:</strong> agrupa vuestras franquicias desde TMDB (Toy Story, Shrek, Spider-Man, Vengadores...), muestra vuestra media por saga y las entregas faltantes con botón <code>+ Por ver</code>.</div>
          <div><strong>Estudios, Directores y Reparto:</strong> descubre qué estudio (Pixar, Marvel, DreamWorks...), director y actor tiene mejor media en vuestra Filmoteca.</div>
          <div><strong>Vosotros vs el Mundo (Hot Takes):</strong> compara vuestra nota con la media global de TMDB para sacar vuestras mayores apuestas y dónde fuisteis más exigentes.</div>
          <div><strong>Rewatch (volver a ver):</strong> registra segundos visionados dentro de cada ficha guardando la fecha y nota anterior para ver si subió o bajó con el tiempo.</div>
          <div><strong>Filtro por año + Wrapped PNG:</strong> filtra Stats por año (2026 / Histórico) y descarga vuestra tarjeta <strong>Wrapped Anual</strong> en 1080px HD.</div>
        </div>
      </div>
    `,
    actions: [{ label: 'Entendido', className: 'btn-tap btn-primary-pro px-5 py-2.5 rounded-xl text-xs font-bold' }],
  });
}
