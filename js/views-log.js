// =========================================================================
// FILMOTECA v1.0 — TAB 1: REGISTRAR / PUNTUAR (TMDB + VOTO OCULTO + TELEMETRÍA)
// =========================================================================
let _tmdbSearchTimer = null;

function startEditingMovie(movieId, { forceWatched = false } = {}) {
  const m = movies.find((x) => x.id === movieId);
  if (!m) return;
  draft = {
    editingId: m.id,
    editingCreatedAtMs: m.createdAtMs,
    title: m.title,
    status: forceWatched ? 'watched' : m.status,
    dateWatched: (forceWatched && !m.dateWatched) ? todayISO() : (m.dateWatched || todayISO()),
    place: m.place || '',
    proposedBy: m.proposedBy || '',
    notes: m.notes || '',
    ratingSebas: m.ratingSebas,
    ratingRaquel: m.ratingRaquel,
    blindMode: false,
    blindTurn: 'sebas',
    blindSebasLocked: false,
    blindRaquelLocked: false,
    tmdbId: m.tmdbId,
    year: m.year,
    runtime: m.runtime,
    genres: Array.isArray(m.genres) ? [...m.genres] : [],
    posterUrl: m.posterUrl || '',
    backdropUrl: m.backdropUrl || '',
    overview: m.overview || '',
  };
  uiState.logSearchQuery = '';
  uiState.logTmdbResults = [];
  uiState.logOpenDrawer = '';
  saveDraftLocal();
  switchTab('log', { resetScroll: true });
  showToast(forceWatched ? `Listos para puntuar «${m.title}»` : `Editando «${m.title}»`, 'neutral');
}

function cancelEditingMovie() {
  draft = createEmptyDraft();
  uiState.logSearchQuery = '';
  uiState.logTmdbResults = [];
  uiState.logOpenDrawer = '';
  saveDraftLocal();
  renderLogTab();
  showToast('Formulario limpio', 'neutral');
}

async function applyTmdbPickToDraft(item) {
  if (!item) return;
  draft.title = item.title || draft.title;
  draft.tmdbId = item.tmdbId || null;
  draft.year = item.year || null;
  draft.genres = Array.isArray(item.genres) ? item.genres : [];
  draft.posterUrl = item.posterUrl || '';
  draft.backdropUrl = item.backdropUrl || '';
  draft.overview = item.overview || '';
  uiState.logSearchQuery = '';
  uiState.logTmdbResults = [];
  uiState.logTmdbError = '';
  saveDraftLocal();
  renderLogTab();

  // Pide detalles completos (duración exacta y géneros completos) en segundo plano
  if (item.tmdbId) {
    try {
      const full = await fetchTmdbMovieDetails(item.tmdbId);
      if (full && draft.tmdbId === item.tmdbId) {
        draft.runtime = full.runtime || draft.runtime;
        if (full.genres && full.genres.length > 0) draft.genres = full.genres;
        if (full.posterUrl) draft.posterUrl = full.posterUrl;
        if (full.backdropUrl) draft.backdropUrl = full.backdropUrl;
        if (full.overview) draft.overview = full.overview;
        saveDraftLocal();
        if (uiState.activeTab === 'log') renderLogTab();
      }
    } catch (e) {}
  }
}

function renderScoreControlRow(personKey, label, scoreVal, colorHex, { hiddenValue = false, locked = false, showLockBtn = false } = {}) {
  const hasVal = scoreVal !== null && scoreVal !== undefined;
  const numVal = hasVal ? Number(scoreVal) : 3.5;
  const pct = hasVal ? Math.round((numVal / 5) * 100) : 0;

  if (hiddenValue) {
    return `
      <div class="blind-ticket is-locked flex items-center justify-between gap-3">
        <div class="flex items-center gap-2.5 min-w-0">
          ${renderAvatarHtml(personKey, 'w-8 h-8 text-[10px]')}
          <div class="min-w-0">
            <div class="font-display text-sm font-extrabold text-ink truncate">${esc(label)}</div>
            <div class="font-mono-num text-[10.5px] font-bold text-emerald">✓ Voto sellado en secreto</div>
          </div>
        </div>
        <button type="button" data-log-action="unlock-blind" data-who="${personKey}"
          class="btn-tap btn-secondary-pro px-2.5 py-1.5 rounded-lg text-[11px] font-bold shrink-0">
          Cambiar
        </button>
      </div>
    `;
  }

  return `
    <div class="p-3 rounded-2xl bg-surfaceAlt border space-y-2.5">
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2 min-w-0">
          ${renderAvatarHtml(personKey, 'w-7 h-7 text-[10px]')}
          <span class="font-display text-sm font-extrabold text-ink truncate">${esc(label)}</span>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <button type="button" data-log-action="step-score" data-who="${personKey}" data-delta="-0.1"
            class="btn-tap btn-secondary-pro w-7 h-7 rounded-lg font-bold text-sm flex items-center justify-center">−</button>
          <span id="log-score-val-${personKey}" class="font-mono-num text-lg font-extrabold tabular-nums min-w-[40px] text-center" style="color:${hasVal ? colorHex : 'var(--ink-muted)'};">
            ${hasVal ? numVal.toFixed(1) : '—'}
          </span>
          <button type="button" data-log-action="step-score" data-who="${personKey}" data-delta="0.1"
            class="btn-tap btn-secondary-pro w-7 h-7 rounded-lg font-bold text-sm flex items-center justify-center">+</button>
          ${hasVal && !showLockBtn ? `
            <button type="button" data-log-action="clear-score" data-who="${personKey}"
              class="btn-tap w-6 h-7 rounded-lg text-xs text-inkMuted" title="Quitar nota">✕</button>
          ` : ''}
        </div>
      </div>

      <input type="range" min="0" max="5" step="0.1" value="${numVal}"
        data-score-slider="${personKey}" class="cine-range" style="--slider-col:${colorHex};" />

      <div class="flex items-center justify-between gap-2 text-[10px] font-mono-num text-inkMuted">
        <span>0.0</span>
        <div class="flex items-center gap-1">
          ${[2.5, 3.0, 3.5, 4.0, 4.5, 5.0].map((v) => `
            <button type="button" data-log-action="set-score" data-who="${personKey}" data-val="${v}"
              class="btn-tap px-1.5 py-0.5 rounded-md border ${hasVal && Math.abs(numVal - v) < 0.05 ? 'text-white' : 'bg-white text-inkMuted'}"
              style="${hasVal && Math.abs(numVal - v) < 0.05 ? `background:${colorHex}; border-color:${colorHex};` : ''}">${v.toFixed(1)}</button>
          `).join('')}
        </div>
        <span>5.0</span>
      </div>

      ${showLockBtn ? `
        <button type="button" data-log-action="lock-blind" data-who="${personKey}"
          class="btn-tap btn-gold-pro w-full py-2 rounded-xl text-xs font-extrabold">
          Sellar nota de ${esc(label)} en secreto →
        </button>
      ` : ''}
    </div>
  `;
}

function renderLogTab() {
  const container = document.getElementById('view-log');
  if (!container) return;

  const isWatched = draft.status === 'watched';
  const avg = computeAverageRating(draft.ratingSebas, draft.ratingRaquel);
  const diff = (draft.ratingSebas !== null && draft.ratingRaquel !== null)
    ? Math.round(Math.abs(draft.ratingSebas - draft.ratingRaquel) * 10) / 10
    : null;
  const tmdbReady = isTmdbReady();

  // Portada / Preview de película seleccionada
  const mediaPreviewHtml = draft.title ? `
    <div class="flex items-center gap-3 p-3 rounded-2xl bg-surfaceAlt border">
      <div class="w-12 rounded-xl overflow-hidden shrink-0 border" style="aspect-ratio:2/3;">
        ${draft.posterUrl
          ? `<img src="${esc(draft.posterUrl)}" alt="${esc(draft.title)}" class="w-full h-full object-cover" />`
          : renderMoviePosterFallbackHtml({ title: draft.title }, true)}
      </div>
      <div class="min-w-0 flex-1">
        <div class="font-display text-sm font-extrabold text-ink truncate">${esc(draft.title)}</div>
        <div class="font-mono-num text-[10.5px] text-inkMuted mt-0.5 truncate">
          ${[draft.year || '', formatRuntime(draft.runtime), (draft.genres || []).slice(0, 2).join(', ')].filter(Boolean).join(' · ') || 'Entrada manual'}
        </div>
      </div>
      <button type="button" data-log-action="clear-draft" class="btn-tap w-8 h-8 rounded-lg bg-white border flex items-center justify-center text-inkMuted shrink-0" title="Limpiar">
        <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>
      </button>
    </div>
  ` : '';

  // Resultados TMDB
  const tmdbDropdownHtml = (uiState.logTmdbLoading || uiState.logTmdbError || uiState.logTmdbResults.length > 0) ? `
    <div class="tmdb-dropdown anim-in">
      ${uiState.logTmdbLoading ? `<div class="p-3.5 text-center text-xs text-inkMuted">Buscando en TMDB...</div>` : ''}
      ${uiState.logTmdbError ? `<div class="p-3 text-xs text-crimson font-semibold">${esc(uiState.logTmdbError)}</div>` : ''}
      ${uiState.logTmdbResults.map((item, idx) => `
        <button type="button" data-log-action="pick-tmdb" data-idx="${idx}" class="tmdb-result-row btn-tap">
          <div class="w-9 rounded-lg overflow-hidden shrink-0 border" style="aspect-ratio:2/3; background:#141215;">
            ${item.posterUrl
              ? `<img src="${esc(item.posterUrl)}" alt="" class="w-full h-full object-cover" />`
              : renderMoviePosterFallbackHtml({ title: item.title }, true)}
          </div>
          <div class="min-w-0 flex-1">
            <div class="font-display text-xs sm:text-sm font-extrabold text-ink truncate">${esc(item.title)}</div>
            <div class="font-mono-num text-[10px] text-inkMuted truncate mt-0.5">
              ${item.year || '—'}${item.genres && item.genres.length ? ` · ${item.genres.slice(0, 2).join(', ')}` : ''}
            </div>
          </div>
          <span class="font-mono-num text-[10px] font-bold text-crimson shrink-0">Elegir →</span>
        </button>
      `).join('')}
    </div>
  ` : '';

  // Bloque de puntuaciones (Directo vs Voto Oculto)
  let scoringSectionHtml = '';
  if (isWatched) {
    const blindActive = Boolean(draft.blindMode);
    let blindContentHtml = '';

    if (blindActive) {
      const bothLocked = draft.blindSebasLocked && draft.blindRaquelLocked;
      if (draft.blindTurn === 'revealed') {
        blindContentHtml = `
          <div class="hero-cinema p-4 text-center space-y-2 anim-in">
            <div class="hero-top-rail"></div>
            <div class="font-mono-num text-[10px] font-bold uppercase tracking-widest text-amber-300">¡Notas reveladas!</div>
            <div class="flex items-center justify-center gap-6 pt-1">
              <div>
                <div class="text-[11px] font-bold text-white/75">${esc(profiles.sebas.name)}</div>
                <div class="font-display text-2xl font-extrabold text-white tabular-nums">${fmtScore(draft.ratingSebas)}</div>
              </div>
              <div class="px-3.5 py-2 rounded-2xl bg-white/10 border border-white/15">
                <div class="font-mono-num text-[9px] uppercase text-amber-200">Media</div>
                <div class="font-display text-2xl font-extrabold text-amber-300 tabular-nums leading-none mt-0.5"><span class="star-glyph text-base">★</span> ${fmtScore(avg)}</div>
              </div>
              <div>
                <div class="text-[11px] font-bold text-white/75">${esc(profiles.raquel.name)}</div>
                <div class="font-display text-2xl font-extrabold text-white tabular-nums">${fmtScore(draft.ratingRaquel)}</div>
              </div>
            </div>
            ${diff !== null ? `<div class="font-mono-num text-[10.5px] text-white/70">${diff === 0 ? '¡Coincidencia exacta!' : `Diferencia Δ ${diff.toFixed(1)}`}</div>` : ''}
          </div>
        `;
      } else if (bothLocked) {
        blindContentHtml = `
          <div class="blind-ticket is-locked text-center space-y-3 py-4">
            <div class="font-display text-base font-extrabold text-ink">Ambos votos sellados</div>
            <p class="text-xs text-inkMuted">Nadie ha visto la nota del otro. ¿Listos para ver el resultado?</p>
            <button type="button" data-log-action="reveal-blind" class="btn-tap btn-gold-pro px-5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold">
              ★ Revelar notas ahora
            </button>
          </div>
        `;
      } else {
        blindContentHtml = `
          <div class="space-y-2.5">
            ${renderScoreControlRow('sebas', profiles.sebas.name, draft.ratingSebas, profiles.sebas.color, {
              hiddenValue: draft.blindSebasLocked,
              showLockBtn: !draft.blindSebasLocked,
            })}
            ${renderScoreControlRow('raquel', profiles.raquel.name, draft.ratingRaquel, profiles.raquel.color, {
              hiddenValue: draft.blindRaquelLocked,
              showLockBtn: !draft.blindRaquelLocked,
            })}
          </div>
        `;
      }
    } else {
      blindContentHtml = `
        <div class="space-y-2.5">
          ${renderScoreControlRow('sebas', profiles.sebas.name, draft.ratingSebas, profiles.sebas.color)}
          ${renderScoreControlRow('raquel', profiles.raquel.name, draft.ratingRaquel, profiles.raquel.color)}
        </div>
      `;
    }

    scoringSectionHtml = `
      <div class="space-y-3 pt-3 border-t">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <span class="font-mono-num text-[10px] font-bold uppercase tracking-wider text-inkMuted">Calificación (0.0 – 5.0)</span>
            ${(!blindActive || draft.blindTurn === 'revealed') && avg !== null ? `
              <span class="score-badge ${getScoreBadgeClass(avg)}"><span class="star-glyph">★</span> ${fmtScore(avg)}</span>
            ` : ''}
          </div>
          <button type="button" data-log-action="toggle-blind"
            class="btn-tap chip-pill is-gold ${blindActive ? 'is-active' : ''}" title="Puntuad sin ver la nota del otro hasta revelar">
            <span>${blindActive ? '🔒 Voto oculto ON' : '🔒 Voto oculto'}</span>
          </button>
        </div>

        ${blindContentHtml}
      </div>
    `;
  }

  // Barra de telemetría (1 fila)
  const openD = uiState.logOpenDrawer;
  const dateDisplay = draft.dateWatched === todayISO() ? 'Hoy' : formatDisplayDate(draft.dateWatched);

  const telemetryHtml = `
    <div class="pt-3 border-t space-y-2.5">
      <div class="tele-bar no-scrollbar">
        ${isWatched ? `
          <div class="tele-pill ${draft.dateWatched !== todayISO() ? 'is-accent' : ''}">
            <span class="font-mono-num truncate pointer-events-none">${esc(dateDisplay)}</span>
            <input id="draft-date-input" type="date" value="${esc(draft.dateWatched)}" class="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
          </div>
        ` : ''}
        <button type="button" data-log-action="toggle-drawer" data-drawer="place"
          class="btn-tap tele-pill ${openD === 'place' ? 'is-open' : ''} ${draft.place ? 'is-accent' : ''}">
          <span class="truncate">${draft.place ? esc(draft.place) : 'Lugar'}</span>
        </button>
        <button type="button" data-log-action="toggle-drawer" data-drawer="proposer"
          class="btn-tap tele-pill ${openD === 'proposer' ? 'is-open' : ''} ${draft.proposedBy ? 'is-accent' : ''}">
          <span class="truncate">${draft.proposedBy ? `De ${esc(draft.proposedBy)}` : 'Propuesta'}</span>
        </button>
        <button type="button" data-log-action="toggle-drawer" data-drawer="notes"
          class="btn-tap tele-pill ${openD === 'notes' ? 'is-open' : ''} ${draft.notes ? 'is-accent' : ''}">
          <span>${draft.notes ? 'Nota ✓' : 'Nota'}</span>
        </button>
      </div>

      ${openD === 'place' ? `
        <div class="space-y-2 anim-in">
          <div class="flex flex-wrap gap-1.5">
            ${PLACE_PRESETS.map((pl) => `
              <button type="button" data-log-action="set-place" data-val="${esc(pl)}"
                class="btn-tap chip-pill ${draft.place === pl ? 'is-active' : ''}">${esc(pl)}</button>
            `).join('')}
          </div>
          <input id="draft-place-input" type="text" maxlength="32" value="${esc(draft.place)}" placeholder="O escribe otro lugar (ej. Cine Yelmo, Salamanca...)"
            class="w-full input-pro rounded-xl px-3 py-2 text-xs font-semibold" />
        </div>
      ` : ''}

      ${openD === 'proposer' ? `
        <div class="flex flex-wrap gap-1.5 anim-in">
          ${[profiles.sebas.name, profiles.raquel.name, 'Ambos', ''].map((pr) => `
            <button type="button" data-log-action="set-proposer" data-val="${esc(pr)}"
              class="btn-tap chip-pill ${draft.proposedBy === pr ? 'is-active' : ''}">${pr ? esc(pr) : 'Sin indicar'}</button>
          `).join('')}
        </div>
      ` : ''}

      ${openD === 'notes' ? `
        <div class="anim-in">
          <textarea id="draft-notes-input" rows="2" maxlength="240" placeholder="Frase del día, escena favorita o comentario..."
            class="w-full input-pro rounded-xl px-3 py-2 text-xs resize-none">${esc(draft.notes)}</textarea>
        </div>
      ` : ''}
    </div>
  `;

  container.innerHTML = `
    ${draft.editingId ? `
      <div class="card-pro p-3 flex items-center justify-between gap-2" style="border-color:rgba(217,119,6,0.45);">
        <span class="text-xs font-bold truncate">Editando: <strong>${esc(draft.title)}</strong></span>
        <button type="button" data-log-action="cancel-edit" class="btn-tap btn-secondary-pro px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0">Cancelar</button>
      </div>
    ` : ''}

    <div class="card-pro overflow-hidden">
      <div style="height:3px; background:linear-gradient(90deg,#9F1239,#E11D48,#F59E0B);"></div>
      <div class="p-4 space-y-3.5">
        <!-- Estado: Vista vs Por ver -->
        <div class="seg-rail grid-cols-2">
          <button type="button" data-log-action="set-status" data-val="watched"
            class="seg-tab is-crimson btn-tap ${isWatched ? 'is-active' : ''}">
            <span>● Vista y puntuar</span>
          </button>
          <button type="button" data-log-action="set-status" data-val="watchlist"
            class="seg-tab btn-tap ${!isWatched ? 'is-active' : ''}">
            <span>○ Añadir a Por ver</span>
          </button>
        </div>

        <!-- Buscador TMDB / Título -->
        <div class="space-y-2">
          <div class="relative">
            <svg class="w-4 h-4 text-inkMuted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
            <input id="log-title-input" type="text" maxlength="90" value="${esc(uiState.logSearchQuery || draft.title)}"
              placeholder="${tmdbReady ? 'Buscar película en TMDB o escribir título...' : 'Escribe el título de la película...'}"
              autocomplete="off"
              class="w-full h-11 input-pro rounded-xl pl-9 pr-3 text-sm font-bold" />
          </div>
          ${!tmdbReady ? `
            <div class="flex items-center justify-between gap-2 px-1 text-[11px] text-inkMuted">
              <span>Conecta TMDB para traer pósteres, año y duración solos.</span>
              <button type="button" data-action="open-sync" class="btn-tap font-extrabold text-crimson shrink-0">Configurar →</button>
            </div>
          ` : ''}
          ${tmdbDropdownHtml}
          ${mediaPreviewHtml}
        </div>

        ${scoringSectionHtml}
        ${telemetryHtml}

        <!-- CTA Guardar -->
        <div class="pt-2">
          <button type="button" data-log-action="save-movie" ${syncState.isSaving ? 'disabled' : ''}
            class="btn-tap btn-primary-pro w-full py-3 px-5 rounded-xl font-display font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-60">
            <span>${syncState.isSaving ? 'Guardando...' : (draft.editingId ? 'Guardar cambios' : (isWatched ? 'Guardar película vista' : 'Guardar en Por ver'))}</span>
          </button>
        </div>
      </div>
    </div>
  `;

  bindLogViewListeners();
}

function bindLogViewListeners() {
  const titleInp = document.getElementById('log-title-input');
  if (titleInp) {
    titleInp.addEventListener('input', (e) => {
      const val = e.target.value;
      draft.title = val;
      uiState.logSearchQuery = val;
      saveDraftLocal();

      clearTimeout(_tmdbSearchTimer);
      if (isTmdbReady() && val.trim().length >= 2) {
        _tmdbSearchTimer = setTimeout(async () => {
          uiState.logTmdbLoading = true;
          uiState.logTmdbError = '';
          try {
            const res = await searchTmdbMovies(val.trim());
            if (uiState.logSearchQuery === val) {
              uiState.logTmdbResults = res;
              uiState.logTmdbLoading = false;
              renderLogTab();
              const inp2 = document.getElementById('log-title-input');
              if (inp2) { inp2.focus(); inp2.setSelectionRange(val.length, val.length); }
            }
          } catch (err) {
            uiState.logTmdbLoading = false;
            uiState.logTmdbError = err.message || 'Error buscando en TMDB';
            renderLogTab();
          }
        }, 420);
      } else {
        uiState.logTmdbResults = [];
      }
    });
  }

  document.querySelectorAll('[data-score-slider]').forEach((sl) => {
    sl.addEventListener('input', (e) => {
      const who = e.target.dataset.scoreSlider;
      const val = clampRating(e.target.value);
      if (who === 'sebas') draft.ratingSebas = val;
      else draft.ratingRaquel = val;
      saveDraftLocal();
      const lbl = document.getElementById(`log-score-val-${who}`);
      if (lbl) {
        lbl.textContent = fmtScore(val);
        lbl.style.color = profiles[who]?.color || 'var(--accent)';
      }
    });
    sl.addEventListener('change', () => renderLogTab());
  });

  document.getElementById('draft-date-input')?.addEventListener('change', (e) => {
    draft.dateWatched = e.target.value || todayISO();
    saveDraftLocal();
    renderLogTab();
  });
  document.getElementById('draft-place-input')?.addEventListener('input', (e) => {
    draft.place = e.target.value;
    saveDraftLocal();
  });
  document.getElementById('draft-notes-input')?.addEventListener('input', (e) => {
    draft.notes = e.target.value;
    saveDraftLocal();
  });
}

async function saveDraftMovie() {
  if (syncState.isSaving) return;
  const cleanTitle = (draft.title || '').trim();
  if (!cleanTitle) {
    showToast('Escribe o busca el título de una película', 'danger');
    return;
  }

  const isEditing = Boolean(draft.editingId);
  const now = Date.now();
  const isWatched = draft.status === 'watched';
  const rS = isWatched ? clampRating(draft.ratingSebas) : null;
  const rR = isWatched ? clampRating(draft.ratingRaquel) : null;
  const avg = isWatched ? computeAverageRating(rS, rR) : null;

  const record = normalizeMovieRecord({
    id: isEditing ? draft.editingId : makeMovieSlug(cleanTitle),
    title: cleanTitle,
    status: draft.status,
    dateWatched: isWatched ? (draft.dateWatched || todayISO()) : '',
    ratingSebas: rS,
    ratingRaquel: rR,
    ratingAvg: avg,
    place: draft.place,
    proposedBy: draft.proposedBy,
    notes: draft.notes,
    tmdbId: draft.tmdbId,
    year: draft.year,
    runtime: draft.runtime,
    genres: draft.genres,
    posterUrl: draft.posterUrl,
    backdropUrl: draft.backdropUrl,
    overview: draft.overview,
    createdAtMs: isEditing ? (draft.editingCreatedAtMs || now) : now,
    updatedAtMs: now,
    source: syncState.connected ? 'sheets' : 'local',
    pendingSync: !syncState.connected && Boolean(syncState.apiUrl || getSavedSheetsUrl()),
  });

  syncState.isSaving = true;
  renderLogTab();

  try {
    if (syncState.connected && syncState.apiUrl) {
      await fetchSheetsJson(syncState.apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'upsert', pin: syncState.pin || '', movie: { ...record, source: 'sheets', pendingSync: false } }),
      });
      record.source = 'sheets';
      record.pendingSync = false;
    }
  } catch (err) {
    record.pendingSync = true;
    activateLocalMode('Sin conexión. Película guardada en cola offline.');
  }

  const idx = movies.findIndex((m) => m.id === record.id);
  if (idx >= 0) movies[idx] = record;
  else movies.unshift(record);
  saveMoviesLocal();

  syncState.isSaving = false;
  draft = createEmptyDraft();
  uiState.logSearchQuery = '';
  uiState.logTmdbResults = [];
  uiState.logOpenDrawer = '';
  saveDraftLocal();
  renderSyncBadge();

  if (isWatched && isDoubleFive(record)) {
    launchCelebrationSparkles();
    showToast(`★ ¡5.0 unánime en ${record.title}!`, 'gold');
  } else {
    showToast(isEditing ? `«${record.title}» actualizada` : (isWatched ? `«${record.title}» guardada en Diario` : `«${record.title}» añadida a Por ver`), 'success');
  }

  renderLogTab();
  updateHeaderSubtitle();

  if (isWatched && !isEditing) {
    setTimeout(() => openMovieDetailModal(record.id, { justSaved: true }), 120);
  }
}
