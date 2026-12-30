// =========================================================================
// FILMOTECA v1.4 — TAB 1: REGISTRAR / PUNTUAR (MULTI TMDB + SERIES + PRIORIDAD)
// =========================================================================
let _tmdbSearchTimer = null;

function startEditingMovie(movieId, { forceWatched = false } = {}) {
  const m = movies.find((x) => x.id === movieId);
  if (!m) return;
  const vs = getMovieVoteState(m);
  const bothPresent = m.ratingSebas !== null && m.ratingRaquel !== null;
  const mt = m.meta || {};

  draft = {
    editingId: m.id,
    editingCreatedAtMs: m.createdAtMs,
    title: m.title,
    mediaType: isTvItem(m) ? 'tv' : 'movie',
    status: forceWatched ? 'watched' : m.status,
    dateWatched: (forceWatched && !m.dateWatched) ? todayISO() : (m.dateWatched || todayISO()),
    place: m.place || '',
    proposedBy: m.proposedBy || '',
    notes: m.notes || '',
    ratingSebas: m.ratingSebas,
    ratingRaquel: m.ratingRaquel,
    soloMode: Boolean(m.soloMode),
    rateBothHere: Boolean(bothPresent && !vs.isHiddenForMe),
    clearSebas: false,
    clearRaquel: false,
    blindMode: false,
    blindTurn: 'sebas',
    blindSebasLocked: false,
    blindRaquelLocked: false,
    priority: Boolean(m.priority || mt.priority),
    season: Math.max(1, Number(mt.season || 1)),
    episode: Math.max(1, Number(mt.episode || 1)),
    seasonsCount: mt.seasonsCount || null,
    episodesCount: mt.episodesCount || null,
    tmdbId: m.tmdbId,
    year: m.year,
    releaseDate: m.releaseDate || mt.releaseDate || '',
    runtime: m.runtime,
    genres: Array.isArray(m.genres) ? [...m.genres] : [],
    posterUrl: m.posterUrl || '',
    backdropUrl: m.backdropUrl || '',
    overview: m.overview || '',
    tmdbVote: mt.tmdbVote ?? null,
    trailerUrl: mt.trailerUrl || '',
    collection: mt.collection || null,
    director: mt.director || '',
    studio: mt.studio || '',
    cast: Array.isArray(mt.cast) ? [...mt.cast] : [],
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
  const mType = item.mediaType === 'tv' ? 'tv' : 'movie';
  draft.title = item.title || draft.title;
  draft.mediaType = mType;
  draft.tmdbId = item.tmdbId || null;
  draft.year = item.year || null;
  draft.releaseDate = item.releaseDate || '';
  draft.genres = Array.isArray(item.genres) ? item.genres : [];
  draft.posterUrl = item.posterUrl || '';
  draft.backdropUrl = item.backdropUrl || '';
  draft.overview = item.overview || '';
  draft.tmdbVote = item.tmdbVote ?? null;
  if (mType === 'tv' && draft.status === 'watched' && !draft.editingId) {
    // Si añade una serie nueva sin especificar, suele estar empezándola o por ver; dejamos la pestaña elegida pero habilitamos Viendo
  }
  uiState.logSearchQuery = '';
  uiState.logTmdbResults = [];
  uiState.logTmdbError = '';
  saveDraftLocal();
  renderLogTab();

  if (item.tmdbId) {
    try {
      const full = await fetchTmdbMovieDetails(item.tmdbId, mType);
      if (full && draft.tmdbId === item.tmdbId) {
        draft.runtime = full.runtime || draft.runtime;
        draft.releaseDate = full.releaseDate || draft.releaseDate;
        draft.tmdbVote = full.tmdbVote ?? draft.tmdbVote;
        draft.trailerUrl = full.trailerUrl || draft.trailerUrl;
        draft.collection = full.collection || draft.collection;
        draft.director = full.director || draft.director;
        draft.studio = full.studio || draft.studio;
        draft.cast = Array.isArray(full.cast) ? full.cast : draft.cast;
        draft.seasonsCount = full.seasonsCount || draft.seasonsCount;
        draft.episodesCount = full.episodesCount || draft.episodesCount;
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

function renderModernVoterCard(personKey, label, scoreVal, colorHex, { turnHint = '', sealLabel = '' } = {}) {
  const hasVal = scoreVal !== null && scoreVal !== undefined;
  const numVal = hasVal ? Number(scoreVal) : 0;
  const pct = hasVal ? Math.round((numVal / 5) * 100) : 0;

  return `
    <div class="voter-box is-elevated space-y-2.5" style="--voter-col:${colorHex};">
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2 min-w-0">
          ${renderAvatarHtml(personKey, 'w-7 h-7 text-[10px]')}
          <div class="min-w-0">
            <div class="font-display text-sm font-extrabold text-ink leading-tight truncate">${esc(label)}</div>
            ${turnHint ? `<div class="text-[10.5px] font-semibold text-gold leading-tight mt-0.5">${esc(turnHint)}</div>` : ''}
          </div>
        </div>

        <div class="score-stepper shrink-0">
          <button type="button" data-log-action="step-score" data-who="${personKey}" data-delta="-0.1"
            class="btn-tap score-step-btn" aria-label="Bajar 0.1">−</button>
          <span id="log-score-val-${personKey}" class="font-mono-num text-base font-extrabold tabular-nums text-center min-w-[40px]"
            style="color:${hasVal ? colorHex : 'var(--ink-muted)'};">
            ${hasVal ? numVal.toFixed(1) : '—'}
          </span>
          <button type="button" data-log-action="step-score" data-who="${personKey}" data-delta="0.1"
            class="btn-tap score-step-btn" aria-label="Subir 0.1">+</button>
        </div>
      </div>

      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-1" id="log-stars-${personKey}">
          ${renderHalfStarPickerHtml(personKey, scoreVal, colorHex, 'set-score')}
        </div>
        ${!sealLabel ? `
          <button type="button" id="log-clear-btn-${personKey}" data-log-action="clear-score" data-who="${personKey}"
            class="btn-tap text-[10.5px] font-bold text-inkMuted px-2 py-0.5 rounded-lg bg-surface border ${hasVal ? '' : 'hidden'}">Quitar</button>
        ` : ''}
      </div>

      <div class="pt-0.5">
        <input type="range" min="0" max="5" step="0.1" value="${numVal}"
          data-score-slider="${personKey}"
          class="cine-range-filled ${hasVal ? 'has-val' : ''}"
          style="--slider-col:${colorHex}; --slider-pct:${pct}%;" />
      </div>

      ${sealLabel ? `
        <button type="button" data-log-action="lock-blind" data-who="${personKey}"
          class="btn-tap btn-gold-pro w-full py-2.5 px-4 rounded-xl font-display text-xs font-extrabold">
          ${esc(sealLabel)}
        </button>
      ` : ''}
    </div>
  `;
}

function renderSealedTicketRow(personKey, label, { lockedByOther = false } = {}) {
  return `
    <div class="blind-ticket is-locked flex items-center justify-between gap-2.5" style="padding:0.65rem 0.85rem;">
      <div class="flex items-center gap-2 min-w-0">
        ${renderAvatarHtml(personKey, 'w-7 h-7 text-[9.5px]')}
        <div class="min-w-0">
          <div class="font-display text-xs sm:text-sm font-extrabold text-ink leading-tight">${esc(label)}</div>
          <div class="font-mono-num text-[10px] font-bold text-emerald">
            ${lockedByOther ? '🔒 Nota secreta · se revela al guardar la tuya' : '✓ Voto sellado en secreto'}
          </div>
        </div>
      </div>
      ${lockedByOther ? `<span class="font-mono-num text-xs font-extrabold text-gold shrink-0">?.?</span>` : `
        <button type="button" data-log-action="unlock-blind" data-who="${personKey}"
          class="btn-tap btn-secondary-pro px-2.5 py-1 rounded-lg text-[10.5px] font-bold shrink-0">
          Cambiar
        </button>
      `}
    </div>
  `;
}

function updateLiveAvgPill() {
  const pill = document.getElementById('log-live-avg-pill');
  if (!pill) return;
  const avg = computeAverageRating(draft.ratingSebas, draft.ratingRaquel);
  if (avg === null) {
    pill.className = 'hidden';
    return;
  }
  pill.className = `score-badge ${getScoreBadgeClass(avg)}`;
  pill.innerHTML = `<span class="star-glyph">★</span> ${fmtScore(avg)}`;
}

function syncVoterCardDom(who) {
  const val = who === 'sebas' ? draft.ratingSebas : draft.ratingRaquel;
  const hasVal = val !== null && val !== undefined;
  const numVal = hasVal ? Number(val) : 0;
  const col = profiles[who]?.color || 'var(--accent)';
  const pct = hasVal ? Math.round((numVal / 5) * 100) : 0;

  const lbl = document.getElementById(`log-score-val-${who}`);
  if (lbl) {
    lbl.textContent = hasVal ? numVal.toFixed(1) : '—';
    lbl.style.color = hasVal ? col : 'var(--ink-muted)';
  }
  const starsWrap = document.getElementById(`log-stars-${who}`);
  if (starsWrap) {
    starsWrap.innerHTML = renderHalfStarPickerHtml(who, val, col, 'set-score');
  }
  const sl = document.querySelector(`[data-score-slider="${who}"]`);
  if (sl) {
    sl.value = numVal;
    sl.style.setProperty('--slider-pct', `${pct}%`);
    sl.classList.toggle('has-val', hasVal);
  }
  const clrBtn = document.getElementById(`log-clear-btn-${who}`);
  if (clrBtn) clrBtn.classList.toggle('hidden', !hasVal);

  const hasPersonal = deviceUser === 'sebas' || deviceUser === 'raquel';
  const showAvg = (!draft.blindMode || draft.blindTurn === 'revealed')
    && (!hasPersonal || draft.rateBothHere || draft.soloMode);
  const editingMovie = draft.editingId ? movies.find((m) => m.id === draft.editingId) : null;
  if (showAvg && (!editingMovie || !getMovieVoteState(editingMovie).isHiddenForMe)) {
    updateLiveAvgPill();
  }
}


function renderLogTab() {
  const container = document.getElementById('view-log');
  if (!container) return;

  const isTv = draft.mediaType === 'tv';
  const isWatched = draft.status === 'watched';
  const isWatching = draft.status === 'watching';
  const isWatchlist = draft.status === 'watchlist';
  const avg = computeAverageRating(draft.ratingSebas, draft.ratingRaquel);
  const diff = (draft.ratingSebas !== null && draft.ratingRaquel !== null)
    ? Math.round(Math.abs(draft.ratingSebas - draft.ratingRaquel) * 10) / 10
    : null;
  const tmdbReady = isTmdbReady();

  const editingMovie = draft.editingId ? movies.find((m) => m.id === draft.editingId) : null;
  const editingVs = editingMovie ? getMovieVoteState(editingMovie) : null;
  const isEditingHiddenOther = Boolean(editingVs && editingVs.isHiddenForMe);

  const mediaPreviewHtml = draft.title ? `
    <div class="log-cinema-preview relative overflow-hidden rounded-2xl border">
      ${(draft.backdropUrl || draft.posterUrl)
        ? `<img src="${esc(draft.backdropUrl || draft.posterUrl)}" alt="" class="log-preview-bg" />`
        : ''}
      <div class="log-preview-scrim"></div>
      <div class="relative z-10 flex items-center gap-3 p-2.5">
        <div class="w-11 rounded-xl overflow-hidden shrink-0 border border-white/20 shadow-elevated" style="aspect-ratio:2/3; background:#141215;">
          ${draft.posterUrl
            ? `<img src="${esc(draft.posterUrl)}" alt="${esc(draft.title)}" class="w-full h-full object-cover" />`
            : renderMoviePosterFallbackHtml({ title: draft.title }, true)}
        </div>
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-1.5 min-w-0">
            <span class="media-type-pill ${isTv ? 'is-tv' : 'is-movie'} on-dark shrink-0">${isTv ? 'SERIE' : 'PELI'}</span>
            <div class="font-display text-sm font-extrabold text-white truncate">${esc(draft.title)}</div>
          </div>
          <div class="font-mono-num text-[10.5px] text-white/75 mt-0.5 truncate">
            ${[draft.year || '', isTv && draft.seasonsCount ? `${draft.seasonsCount} temp.` : formatRuntime(draft.runtime), (draft.genres || []).slice(0, 2).join(', ')].filter(Boolean).join(' · ') || 'Entrada manual'}
          </div>
        </div>
        <button type="button" data-log-action="toggle-media-type" class="btn-tap px-2 py-1 rounded-lg text-[10px] font-bold text-white bg-white/15 border border-white/20 shrink-0" title="Cambiar entre Película y Serie">
          ${isTv ? '→ Peli' : '→ Serie'}
        </button>
        <button type="button" data-log-action="clear-draft" class="btn-tap w-8 h-8 rounded-lg bg-white/15 border border-white/20 flex items-center justify-center text-white shrink-0" title="Limpiar">
          <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>
        </button>
      </div>
    </div>
  ` : '';

  const tmdbDropdownHtml = (uiState.logTmdbLoading || uiState.logTmdbError || uiState.logTmdbResults.length > 0) ? `
    <div class="tmdb-dropdown anim-in">
      ${uiState.logTmdbLoading ? `<div class="p-3 text-center text-xs text-inkMuted">Buscando en TMDB...</div>` : ''}
      ${uiState.logTmdbError ? `<div class="p-3 text-xs text-crimson font-semibold">${esc(uiState.logTmdbError)}</div>` : ''}
      ${uiState.logTmdbResults.map((item, idx) => {
        const itemIsTv = item.mediaType === 'tv';
        return `
          <button type="button" data-log-action="pick-tmdb" data-idx="${idx}" class="tmdb-result-row btn-tap">
            <div class="w-9 rounded-lg overflow-hidden shrink-0 border" style="aspect-ratio:2/3; background:#141215;">
              ${item.posterUrl
                ? `<img src="${esc(item.posterUrl)}" alt="" class="w-full h-full object-cover" />`
                : renderMoviePosterFallbackHtml({ title: item.title }, true)}
            </div>
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-1.5 min-w-0">
                <span class="media-type-pill ${itemIsTv ? 'is-tv' : 'is-movie'} shrink-0">${itemIsTv ? 'SERIE' : 'PELI'}</span>
                <div class="font-display text-xs sm:text-sm font-extrabold text-ink truncate">${esc(item.title)}</div>
              </div>
              <div class="font-mono-num text-[10px] text-inkMuted truncate mt-0.5">
                ${item.year || '—'}${item.genres && item.genres.length ? ` · ${item.genres.slice(0, 2).join(', ')}` : ''}
              </div>
            </div>
            <span class="font-mono-num text-[10px] font-bold text-crimson shrink-0">Elegir →</span>
          </button>
        `;
      }).join('')}
    </div>
  ` : '';

  // Bloque de progreso ligero cuando es serie en estado "Viendo"
  const tvProgressSectionHtml = (isTv && isWatching) ? `
    <div class="pt-3 border-t space-y-2.5">
      <div class="flex items-center justify-between">
        <span class="font-mono-num text-[10px] font-bold uppercase tracking-wider text-inkMuted">Progreso actual</span>
        <span class="font-mono-num text-xs font-extrabold text-crimson">T${draft.season || 1} · E${String(draft.episode || 1).padStart(2, '0')}</span>
      </div>
      <div class="grid grid-cols-2 gap-2.5">
        <div class="p-2.5 rounded-xl bg-surfaceAlt border flex items-center justify-between gap-2">
          <span class="text-xs font-bold text-inkMuted">Temp.</span>
          <div class="score-stepper">
            <button type="button" data-log-action="step-season" data-delta="-1" class="btn-tap score-step-btn">−</button>
            <span class="font-mono-num text-sm font-extrabold text-ink text-center" style="min-width:26px;">${draft.season || 1}</span>
            <button type="button" data-log-action="step-season" data-delta="1" class="btn-tap score-step-btn">+</button>
          </div>
        </div>
        <div class="p-2.5 rounded-xl bg-surfaceAlt border flex items-center justify-between gap-2">
          <span class="text-xs font-bold text-inkMuted">Episodio</span>
          <div class="score-stepper">
            <button type="button" data-log-action="step-episode" data-delta="-1" class="btn-tap score-step-btn">−</button>
            <span class="font-mono-num text-sm font-extrabold text-ink text-center" style="min-width:26px;">${draft.episode || 1}</span>
            <button type="button" data-log-action="step-episode" data-delta="1" class="btn-tap score-step-btn">+</button>
          </div>
        </div>
      </div>
    </div>
  ` : '';

  // Toggle de prioridad (★ Próxima) cuando es Por ver
  const prioritySectionHtml = isWatchlist ? `
    <div class="pt-3 border-t flex items-center justify-between gap-2">
      <div class="min-w-0">
        <div class="text-xs font-extrabold text-ink">Prioridad en Por ver</div>
        <div class="text-[10.5px] text-inkMuted">Destácala arriba y fíltrala en la Ruleta</div>
      </div>
      <button type="button" data-log-action="toggle-priority"
        class="btn-tap chip-pill is-gold ${draft.priority ? 'is-active' : ''} shrink-0">
        ${draft.priority ? '★ Próxima ON' : '☆ Marcar Próxima'}
      </button>
    </div>
  ` : '';

  let scoringSectionHtml = '';
  if (isWatched) {
    const hasPersonalProfile = deviceUser === 'sebas' || deviceUser === 'raquel';
    const otherKey = getOtherUserKey(deviceUser);
    const blindActive = Boolean(draft.blindMode) && !isEditingHiddenOther;
    let scoreBodyHtml = '';
    let showAvgNow = false;

    if (isEditingHiddenOther) {
      const myKey = hasPersonalProfile ? deviceUser : editingVs.missingVoter;
      const hiddenKey = editingVs.singleVoter;
      scoreBodyHtml = `
        <div class="space-y-2.5">
          ${renderSealedTicketRow(hiddenKey, profiles[hiddenKey].name, { lockedByOther: true })}
          ${renderModernVoterCard(myKey, profiles[myKey].name, myKey === 'sebas' ? draft.ratingSebas : draft.ratingRaquel, profiles[myKey].color, {
            turnHint: 'Pon tu nota y guarda para revelar ambas',
          })}
        </div>
      `;
    } else if (blindActive) {
      const bothLocked = draft.blindSebasLocked && draft.blindRaquelLocked;
      if (draft.blindTurn === 'revealed') {
        showAvgNow = avg !== null;
        scoreBodyHtml = `
          <div class="hero-cinema p-4 text-center space-y-2.5 anim-in">
            <div class="hero-top-rail"></div>
            <div class="font-mono-num text-[10px] font-bold uppercase tracking-widest text-amber-300">¡Notas reveladas!</div>
            <div class="flex items-center justify-center gap-6 pt-0.5">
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
            ${diff !== null ? `<div class="font-mono-num text-[10.5px] text-white/75">${diff === 0 ? '¡Coincidencia exacta!' : `Diferencia Δ ${diff.toFixed(1)}`}</div>` : ''}
          </div>
        `;
      } else if (bothLocked) {
        scoreBodyHtml = `
          <div class="space-y-2">
            ${renderSealedTicketRow('sebas', profiles.sebas.name)}
            ${renderSealedTicketRow('raquel', profiles.raquel.name)}
            <button type="button" data-log-action="reveal-blind"
              class="btn-tap btn-gold-pro w-full py-3 rounded-xl font-display text-sm font-extrabold">
              ★ Revelar ambas notas
            </button>
          </div>
        `;
      } else if (!draft.blindSebasLocked) {
        scoreBodyHtml = `
          <div class="space-y-2">
            ${renderModernVoterCard('sebas', profiles.sebas.name, draft.ratingSebas, profiles.sebas.color, {
              turnHint: `Turno 1 de 2 · ${profiles.raquel.name} no mires`,
              sealLabel: `Sellar nota de ${profiles.sebas.name} y pasar móvil →`,
            })}
            ${draft.blindRaquelLocked
              ? renderSealedTicketRow('raquel', profiles.raquel.name)
              : `<div class="p-2.5 rounded-xl bg-surfaceAlt border text-center text-[11px] text-inkMuted">Después le tocará a <strong>${esc(profiles.raquel.name)}</strong></div>`}
          </div>
        `;
      } else {
        scoreBodyHtml = `
          <div class="space-y-2">
            ${renderSealedTicketRow('sebas', profiles.sebas.name)}
            ${renderModernVoterCard('raquel', profiles.raquel.name, draft.ratingRaquel, profiles.raquel.color, {
              turnHint: `Turno 2 de 2 · ${profiles.sebas.name} no mires`,
              sealLabel: `Sellar nota de ${profiles.raquel.name} →`,
            })}
          </div>
        `;
      }
    } else if (hasPersonalProfile && !draft.rateBothHere) {
      const myScore = deviceUser === 'sebas' ? draft.ratingSebas : draft.ratingRaquel;
      showAvgNow = myScore !== null && Boolean(draft.soloMode);
      scoreBodyHtml = `
        <div class="space-y-2.5">
          ${renderModernVoterCard(deviceUser, `Tu nota (${profiles[deviceUser].name})`, myScore, profiles[deviceUser].color, {
            turnHint: draft.soloMode
              ? 'Visible directamente (solo tú)'
              : `🔒 Oculta para ${profiles[otherKey].name}`,
          })}
          <div class="flex items-center justify-between gap-2 px-0.5">
            <button type="button" data-log-action="toggle-solo"
              class="btn-tap chip-pill ${draft.soloMode ? 'is-active' : ''}" style="height:28px; font-size:11px;">
              ${draft.soloMode ? '✓ Solo la vi yo' : '¿Solo la vi yo?'}
            </button>
            <button type="button" data-log-action="toggle-rate-both"
              class="btn-tap text-[11px] font-bold text-crimson">
              Puntuar los dos aquí →
            </button>
          </div>
        </div>
      `;
    } else {
      showAvgNow = avg !== null;
      scoreBodyHtml = `
        <div class="space-y-2.5">
          ${renderModernVoterCard('sebas', profiles.sebas.name, draft.ratingSebas, profiles.sebas.color)}
          ${renderModernVoterCard('raquel', profiles.raquel.name, draft.ratingRaquel, profiles.raquel.color)}
          ${hasPersonalProfile ? `
            <div class="flex items-center justify-end px-0.5">
              <button type="button" data-log-action="toggle-rate-both"
                class="btn-tap text-[11px] font-bold text-inkMuted">
                ← Volver a solo mi nota (${esc(profiles[deviceUser].name)})
              </button>
            </div>
          ` : ''}
        </div>
      `;
    }

    scoringSectionHtml = `
      <div class="space-y-2.5 pt-3 border-t">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <span class="font-mono-num text-[10px] font-bold uppercase tracking-wider text-inkMuted">Puntuación</span>
            <span id="log-live-avg-pill" class="${showAvgNow ? `score-badge ${getScoreBadgeClass(avg)}` : 'hidden'}">
              ${showAvgNow ? `<span class="star-glyph">★</span> ${fmtScore(avg)}` : ''}
            </span>
          </div>
          ${!isEditingHiddenOther ? `
            <button type="button" data-log-action="toggle-blind"
              class="btn-tap chip-pill is-gold ${blindActive ? 'is-active' : ''}" title="Puntuar los dos en este mismo móvil por turnos">
              <span>${blindActive ? '🔒 Por turnos ON' : '🔒 Por turnos'}</span>
            </button>
          ` : `<span class="status-pill is-watchlist">🔒 Voto secreto</span>`}
        </div>

        ${scoreBodyHtml}
      </div>
    `;
  }

  const openD = uiState.logOpenDrawer;
  const dateDisplay = draft.dateWatched === todayISO() ? 'Hoy' : formatShortDate(draft.dateWatched);

  const telemetryHtml = `
    <div class="pt-3 border-t space-y-2.5">
      <div class="tele-bar no-scrollbar">
        ${isWatched ? `
          <div class="tele-pill ${draft.dateWatched !== todayISO() ? 'is-accent' : ''}">
            <span class="font-mono-num truncate pointer-events-none">${esc(dateDisplay)}</span>
            <input id="draft-date-input" type="date" value="${esc(draft.dateWatched)}" class="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
          </div>
        ` : ''}
        ${!isWatchlist ? `
          <button type="button" data-log-action="toggle-drawer" data-drawer="place"
            class="btn-tap tele-pill ${openD === 'place' ? 'is-open' : ''} ${draft.place ? 'is-accent' : ''}">
            <span class="truncate">${draft.place ? esc(draft.place) : 'Lugar'}</span>
          </button>
        ` : ''}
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
          <input id="draft-place-input" type="text" maxlength="32" value="${esc(draft.place)}" placeholder="O escribe otro lugar (ej. Cine Van Dyck, Casa...)"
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

  const ctaText = syncState.isSaving
    ? 'Guardando...'
    : (isEditingHiddenOther
      ? '★ Guardar y revelar notas'
      : (draft.editingId
        ? 'Guardar cambios'
        : (isWatched
          ? ((deviceUser === 'sebas' || deviceUser === 'raquel') && !draft.rateBothHere && !draft.blindMode && !draft.soloMode
            ? 'Guardar mi nota en secreto'
            : (isTv ? 'Guardar serie terminada' : 'Guardar película vista'))
          : (isWatching ? 'Guardar en Viendo' : 'Guardar en Por ver'))));

  const statusTabsHtml = isTv ? `
    <div class="seg-rail grid-cols-3">
      <button type="button" data-log-action="set-status" data-val="watched" class="seg-tab is-crimson btn-tap ${isWatched ? 'is-active' : ''}">● Terminada</button>
      <button type="button" data-log-action="set-status" data-val="watching" class="seg-tab is-crimson btn-tap ${isWatching ? 'is-active' : ''}">▶ Viendo</button>
      <button type="button" data-log-action="set-status" data-val="watchlist" class="seg-tab btn-tap ${isWatchlist ? 'is-active' : ''}">○ Por ver</button>
    </div>
  ` : `
    <div class="seg-rail grid-cols-2">
      <button type="button" data-log-action="set-status" data-val="watched" class="seg-tab is-crimson btn-tap ${isWatched ? 'is-active' : ''}">● Vista y puntuar</button>
      <button type="button" data-log-action="set-status" data-val="watchlist" class="seg-tab btn-tap ${isWatchlist ? 'is-active' : ''}">○ Añadir a Por ver</button>
    </div>
  `;

  container.innerHTML = `
    ${renderDevicePickerBannerHtml()}

    ${draft.editingId ? `
      <div class="card-pro p-3 flex items-center justify-between gap-2" style="border-color:rgba(217,119,6,0.45);">
        <span class="text-xs font-bold truncate">Editando: <strong>${esc(draft.title)}</strong></span>
        <button type="button" data-log-action="cancel-edit" class="btn-tap btn-secondary-pro px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0">Cancelar</button>
      </div>
    ` : ''}

    <div class="card-pro overflow-hidden">
      <div style="height:3px; background:linear-gradient(90deg,#9F1239,#E11D48,#F59E0B);"></div>
      <div class="p-3.5 sm:p-4 space-y-3">
        ${statusTabsHtml}

        <div class="space-y-2">
          <div class="relative">
            <svg class="w-4 h-4 text-inkMuted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
            <input id="log-title-input" type="text" maxlength="90" value="${esc(uiState.logSearchQuery || draft.title)}"
              placeholder="${tmdbReady ? 'Buscar película o serie en TMDB...' : 'Escribe el título de la película o serie...'}"
              autocomplete="off"
              class="w-full h-11 input-pro rounded-xl pl-9 pr-3 text-sm font-bold" />
          </div>
          ${!tmdbReady ? `
            <div class="flex items-center justify-between gap-2 px-1 text-[11px] text-inkMuted">
              <span>Conecta TMDB para traer pósteres, plataformas y tráilers.</span>
              <button type="button" data-action="open-sync" class="btn-tap font-extrabold text-crimson shrink-0">Configurar →</button>
            </div>
          ` : ''}
          ${tmdbDropdownHtml}
          ${mediaPreviewHtml}
        </div>

        ${tvProgressSectionHtml}
        ${prioritySectionHtml}
        ${scoringSectionHtml}
        ${telemetryHtml}

        <div class="pt-1.5">
          <button type="button" data-log-action="save-movie" ${syncState.isSaving ? 'disabled' : ''}
            class="btn-tap ${isEditingHiddenOther ? 'btn-gold-pro' : 'btn-primary-pro'} w-full py-3 px-5 rounded-xl font-display font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-60">
            <span>${esc(ctaText)}</span>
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
            const res = await searchTmdbMovies(val.trim(), uiState.logSearchMedia || 'multi');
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
      const col = profiles[who]?.color || 'var(--accent)';
      if (who === 'sebas') { draft.ratingSebas = val; draft.clearSebas = false; }
      else { draft.ratingRaquel = val; draft.clearRaquel = false; }
      saveDraftLocal();

      syncVoterCardDom(who);
    });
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
    showToast('Escribe o busca un título primero', 'danger');
    return;
  }

  const isEditing = Boolean(draft.editingId);
  const prevMovie = isEditing ? movies.find((m) => m.id === draft.editingId) : null;
  const wasHiddenBefore = Boolean(prevMovie && getMovieVoteState(prevMovie).isHiddenForMe);

  const now = Date.now();
  const isWatched = draft.status === 'watched';
  const isWatching = draft.status === 'watching';
  const isTv = draft.mediaType === 'tv';
  const rS = isWatched ? clampRating(draft.ratingSebas) : null;
  const rR = isWatched ? clampRating(draft.ratingRaquel) : null;
  const avg = isWatched ? computeAverageRating(rS, rR) : null;
  const bothNow = rS !== null && rR !== null;
  const revealedNow = Boolean(wasHiddenBefore && bothNow);

  syncState.isSaving = true;
  renderLogTab();

  const clearFields = [];
  if (draft.clearSebas) clearFields.push('ratingSebas');
  if (draft.clearRaquel) clearFields.push('ratingRaquel');
  if (!draft.priority && prevMovie && prevMovie.priority) clearFields.push('priority');

  const nextMeta = { ...(prevMovie ? (prevMovie.meta || {}) : {}) };
  if (isTv) {
    nextMeta.mediaType = 'tv';
    nextMeta.season = Math.max(1, Number(draft.season || 1));
    nextMeta.episode = Math.max(1, Number(draft.episode || 1));
    if (draft.seasonsCount) nextMeta.seasonsCount = draft.seasonsCount;
    if (draft.episodesCount) nextMeta.episodesCount = draft.episodesCount;
  } else {
    delete nextMeta.mediaType;
  }
  if (draft.priority && draft.status === 'watchlist') nextMeta.priority = true;
  else delete nextMeta.priority;
  if (draft.releaseDate) nextMeta.releaseDate = draft.releaseDate;
  if (draft.trailerUrl) nextMeta.trailerUrl = draft.trailerUrl;
  if (draft.tmdbVote !== null && draft.tmdbVote !== undefined) nextMeta.tmdbVote = draft.tmdbVote;
  if (draft.collection && draft.collection.name) nextMeta.collection = draft.collection;
  if (draft.director) nextMeta.director = draft.director;
  if (draft.studio) nextMeta.studio = draft.studio;
  if (Array.isArray(draft.cast) && draft.cast.length > 0) nextMeta.cast = draft.cast;

  const saved = await persistSingleMovieRecord({
    id: isEditing ? draft.editingId : makeMovieSlug(cleanTitle),
    title: cleanTitle,
    mediaType: draft.mediaType,
    status: draft.status,
    dateWatched: isWatched ? (draft.dateWatched || todayISO()) : '',
    ratingSebas: rS,
    ratingRaquel: rR,
    ratingAvg: avg,
    place: draft.place,
    proposedBy: draft.proposedBy,
    notes: draft.notes,
    soloMode: Boolean(draft.soloMode && !bothNow),
    priority: Boolean(draft.priority && draft.status === 'watchlist'),
    tmdbId: draft.tmdbId,
    year: draft.year,
    releaseDate: draft.releaseDate,
    runtime: draft.runtime,
    genres: draft.genres,
    posterUrl: draft.posterUrl,
    backdropUrl: draft.backdropUrl,
    overview: draft.overview,
    meta: nextMeta,
    createdAtMs: isEditing ? (draft.editingCreatedAtMs || now) : now,
  }, {
    clearFields,
    allowStatusDowngrade: Boolean(isEditing && !isWatched),
  });

  const mergedReveal = Boolean(saved && saved._mergedWithRemote);
  const finalRevealed = Boolean(revealedNow || mergedReveal);

  syncState.isSaving = false;
  draft = createEmptyDraft();
  uiState.logSearchQuery = '';
  uiState.logTmdbResults = [];
  uiState.logOpenDrawer = '';
  saveDraftLocal();

  if (isWatched && isDoubleFive(saved)) {
    launchCelebrationSparkles();
    showToast(`★ ¡5.0 unánime en ${saved.title}!`, 'gold');
  } else if (finalRevealed) {
    launchCelebrationSparkles();
    showToast(`★ ¡Notas fusionadas y reveladas en ${saved.title}!`, 'gold');
  } else if (isWatched && getMovieVoteState(saved).waitingOnOther) {
    const otherName = profiles[getMovieVoteState(saved).missingVoter].name;
    showToast(`🔒 Nota guardada · oculta para ${otherName}`, 'success');
  } else if (isWatching) {
    showToast(`▶ «${saved.title}» en Viendo (${formatTvProgress(saved)})`, 'success');
  } else {
    showToast(isEditing ? `«${saved.title}» actualizada` : (isWatched ? `«${saved.title}» guardada` : `«${saved.title}» añadida a Por ver`), 'success');
  }

  renderLogTab();
  updateHeaderSubtitle();

  if (isWatched && (!isEditing || finalRevealed)) {
    setTimeout(() => openMovieDetailModal(saved.id, { justSaved: !finalRevealed, justRevealed: finalRevealed }), 120);
  }
}
