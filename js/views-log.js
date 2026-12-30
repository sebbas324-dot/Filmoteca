// =========================================================================
// FILMOTECA v1.9 — TAB 1: REGISTRAR ESTUDIO (ESCENARIO CINE + CONSOLA DE NOTA + ACCESO RÁPIDO)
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

// =========================================================================
// CONSOLA ESCULTÓRICA DE PUNTUACIÓN (ESTRELLAS REDONDEADAS 0.5 + RAIL 0.1 + VEREDICTO)
// =========================================================================
function renderModernVoterCard(personKey, label, scoreVal, colorHex, { turnHint = '', isLockHint = false, sealLabel = '' } = {}) {
  const hasVal = scoreVal !== null && scoreVal !== undefined;
  const numVal = hasVal ? Number(scoreVal) : 0;
  const pct = hasVal ? Math.round((numVal / 5) * 100) : 0;
  const verdict = getScoreVerdict(scoreVal);

  return `
    <div class="rating-console ${hasVal ? 'is-scored' : ''}" style="--voter-col:${colorHex};">
      <div class="rating-console-bar" style="width:${hasVal ? pct : 0}%; background:${colorHex};"></div>

      <!-- Cabecera: Perfil a la izquierda, Nota Escultórica + Veredicto a la derecha -->
      <div class="flex items-start justify-between gap-2.5">
        <div class="flex items-center gap-2.5 min-w-0">
          ${renderAvatarHtml(personKey, 'w-8 h-8 text-[10.5px]')}
          <div class="min-w-0">
            <div class="font-display text-sm font-extrabold text-ink leading-tight truncate">${esc(label)}</div>
            ${turnHint ? `
              <div class="inline-flex items-center gap-1 text-[10.5px] font-semibold text-gold leading-tight mt-0.5">
                ${isLockHint ? UI_ICONS.lock : ''}
                <span class="truncate">${esc(turnHint)}</span>
              </div>
            ` : `
              <div id="log-verdict-${personKey}" class="rating-verdict-text is-${verdict.tone} mt-0.5">${esc(verdict.label)}</div>
            `}
          </div>
        </div>

        <div class="flex flex-col items-end shrink-0">
          <div class="flex items-baseline gap-0.5">
            <span id="log-score-val-${personKey}" class="font-display text-[30px] font-extrabold tabular-nums leading-none"
              style="color:${hasVal ? colorHex : 'var(--ink-muted)'};">
              ${hasVal ? numVal.toFixed(1) : '—'}
            </span>
            <span class="font-mono-num text-[11px] font-bold text-inkMuted">/5</span>
            ${!sealLabel ? `
              <button type="button" id="log-clear-btn-${personKey}" data-log-action="clear-score" data-who="${personKey}"
                class="btn-tap ml-1.5 w-6 h-6 rounded-full bg-surfaceAlt border inline-flex items-center justify-center text-inkMuted ${hasVal ? '' : 'hidden'}"
                title="Quitar nota" aria-label="Quitar nota">
                ${UI_ICONS.x}
              </button>
            ` : ''}
          </div>
          ${turnHint ? `<div id="log-verdict-${personKey}" class="rating-verdict-text is-${verdict.tone} mt-0.5">${esc(verdict.label)}</div>` : ''}
        </div>
      </div>

      <!-- Escenario central de 5 medias estrellas redondeadas -->
      <div class="rating-stars-stage">
        <div class="flex items-center justify-center gap-1.5" id="log-stars-${personKey}">
          ${renderHalfStarPickerHtml(personKey, scoreVal, colorHex, 'set-score', 'w-8 h-8')}
        </div>
      </div>

      <!-- Rail unificado de precisión decimal: −0.1 · Slider graduado 0..5 · +0.1 -->
      <div class="space-y-1">
        <div class="precision-rail">
          <button type="button" data-log-action="step-score" data-who="${personKey}" data-delta="-0.1"
            class="btn-tap precision-step-btn" aria-label="Bajar 0.1">−0.1</button>
          <div class="flex-1 min-w-0 flex flex-col justify-center">
            <input type="range" min="0" max="5" step="0.1" value="${numVal}"
              data-score-slider="${personKey}"
              class="cine-range-filled ${hasVal ? 'has-val' : ''}"
              style="--slider-col:${colorHex}; --slider-pct:${pct}%;" />
          </div>
          <button type="button" data-log-action="step-score" data-who="${personKey}" data-delta="0.1"
            class="btn-tap precision-step-btn" aria-label="Subir 0.1">+0.1</button>
        </div>
        <div class="precision-scale-ticks" aria-hidden="true">
          <span>0</span><span>1</span><span>2</span><span>3</span><span>4</span><span>5</span>
        </div>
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
          <div class="inline-flex items-center gap-1 font-mono-num text-[10px] font-bold text-emerald mt-0.5">
            ${lockedByOther ? UI_ICONS.lock : ''}
            <span>${lockedByOther ? 'Nota secreta · se revela al guardar la tuya' : '✓ Voto sellado en secreto'}</span>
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
  pill.innerHTML = `${starSvg('star-ico')} ${fmtScore(avg)}`;
}

function syncVoterCardDom(who) {
  const val = who === 'sebas' ? draft.ratingSebas : draft.ratingRaquel;
  const hasVal = val !== null && val !== undefined;
  const numVal = hasVal ? Number(val) : 0;
  const col = profiles[who]?.color || 'var(--accent)';
  const pct = hasVal ? Math.round((numVal / 5) * 100) : 0;
  const verdict = getScoreVerdict(val);

  const lbl = document.getElementById(`log-score-val-${who}`);
  if (lbl) {
    lbl.textContent = hasVal ? numVal.toFixed(1) : '—';
    lbl.style.color = hasVal ? col : 'var(--ink-muted)';
    const box = lbl.closest('.rating-console');
    if (box) {
      box.classList.toggle('is-scored', hasVal);
      const bar = box.querySelector('.rating-console-bar');
      if (bar) bar.style.width = `${hasVal ? pct : 0}%`;
    }
  }
  const vEl = document.getElementById(`log-verdict-${who}`);
  if (vEl) {
    vEl.textContent = verdict.label;
    vEl.className = `rating-verdict-text is-${verdict.tone} mt-0.5`;
  }
  const starsWrap = document.getElementById(`log-stars-${who}`);
  if (starsWrap) {
    starsWrap.innerHTML = renderHalfStarPickerHtml(who, val, col, 'set-score', 'w-8 h-8');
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

function buildDiscoverBodyHtml() {
  const mode = uiState.discoverTab || 'for_you';
  const tmdbReady = isTmdbReady();

  if (!tmdbReady) {
    return `
      <div class="p-4 rounded-2xl bg-surfaceAlt border text-center space-y-2">
        <div class="font-display text-xs font-extrabold text-ink">Activa TMDB para recibir recomendaciones</div>
        <p class="text-[11px] text-inkMuted">Conecta tu clave en la nube para descubrir películas según vuestros gustos, tendencias y cartelera en España.</p>
        <button type="button" data-action="open-sync" class="btn-tap btn-gold-pro px-3.5 py-2 rounded-xl text-xs font-extrabold">Configurar TMDB →</button>
      </div>
    `;
  }

  if (uiState.discoverLoading) {
    return `
      <div class="snap-x-strip flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
        ${[0, 1, 2, 3].map(() => `
          <div class="discover-poster-card shrink-0">
            <div class="discover-poster-box discover-skeleton"></div>
            <div class="discover-skel-line mt-2" style="width:82%;"></div>
            <div class="discover-skel-line mt-1" style="width:52%;"></div>
          </div>
        `).join('')}
      </div>
    `;
  }

  if (uiState.discoverError) {
    return `
      <div class="p-4 rounded-2xl bg-surfaceAlt border text-center space-y-2">
        <div class="text-xs font-bold text-crimson">${esc(uiState.discoverError)}</div>
        <button type="button" data-action="discover-refresh" class="btn-tap btn-secondary-pro px-3 py-1.5 rounded-xl text-xs font-bold">Reintentar</button>
      </div>
    `;
  }

  if (uiState.discoverNeedsUpgrade && mode !== 'for_you') {
    return `
      <div class="p-4 rounded-2xl bg-surfaceAlt border text-center space-y-1.5">
        <div class="font-display text-xs font-extrabold text-ink">Actualiza Google Apps Script a v2.0</div>
        <p class="text-[11px] text-inkMuted leading-relaxed">
          Pega el <code>google-apps-script.gs</code> v2.0 y crea una <strong>Nueva versión</strong> en Implementar para desbloquear <strong>Tendencias</strong> y <strong>En cines (España)</strong>.
        </p>
      </div>
    `;
  }

  const items = Array.isArray(uiState.discoverItems) ? uiState.discoverItems : [];
  if (items.length === 0) {
    return `
      <div class="p-4 rounded-2xl bg-surfaceAlt border text-center space-y-2">
        <div class="font-display text-xs font-extrabold text-ink">Sin sugerencias nuevas en esta página</div>
        <button type="button" data-action="discover-refresh" class="btn-tap btn-secondary-pro px-3 py-1.5 rounded-xl text-xs font-bold">Buscar otras →</button>
      </div>
    `;
  }

  return `
    <div class="space-y-2">
      ${uiState.discoverContext ? `
        <div class="font-mono-num text-[10px] text-inkMuted truncate px-0.5">${esc(uiState.discoverContext)}</div>
      ` : ''}
      <div class="snap-x-strip flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
        ${items.map((item, idx) => {
          const already = isMovieAlreadyInFilmoteca(item);
          const score5 = item.tmdbVote ? (Number(item.tmdbVote) / 2).toFixed(1) : '';
          const firstGenre = (item.genres && item.genres[0]) || '';
          const gc = firstGenre ? getGenreColor(firstGenre) : null;
          return `
            <div class="discover-poster-card snap-start shrink-0">
              <div class="discover-poster-box">
                <button type="button" data-action="discover-open-preview" data-idx="${idx}"
                  class="btn-tap w-full h-full block text-left" aria-label="Ver ficha de ${esc(item.title)}">
                  ${item.posterUrl
                    ? `<img src="${esc(item.posterUrl)}" alt="${esc(item.title)}" loading="lazy" class="w-full h-full object-cover" />`
                    : renderMoviePosterFallbackHtml({ title: item.title }, true)}
                  <div class="discover-poster-grad"></div>
                </button>
                ${score5 ? `
                  <span class="discover-score-pill pointer-events-none">
                    ${starSvg('w-2.5 h-2.5 text-amber-300')}
                    <span>${score5}</span>
                  </span>
                ` : ''}
                <button type="button" data-action="discover-quick-add" data-idx="${idx}" ${already ? 'disabled' : ''}
                  class="discover-add-btn ${already ? 'is-added' : ''} btn-tap"
                  title="${already ? 'Ya en tu Filmoteca' : 'Añadir a Por ver'}"
                  aria-label="${already ? 'Ya en tu Filmoteca' : 'Añadir a Por ver'}">
                  ${already ? UI_ICONS.check : UI_ICONS.plus}
                </button>
              </div>
              <button type="button" data-action="discover-open-preview" data-idx="${idx}" class="btn-tap w-full text-left mt-1.5 px-0.5 space-y-0.5">
                <div class="font-display text-[11px] font-extrabold text-ink line-clamp-2 leading-tight">${esc(item.title)}</div>
                <div class="flex items-center gap-1 font-mono-num text-[9.5px] text-inkMuted truncate">
                  ${gc ? `<span class="w-1.5 h-1.5 rounded-full shrink-0" style="background:${gc.hex};"></span>` : ''}
                  <span>${item.year || '—'}</span>
                  ${firstGenre ? `<span class="truncate">· ${esc(firstGenre)}</span>` : ''}
                </div>
              </button>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

function updateDiscoverSlotOnly() {
  const slot = document.getElementById('log-discover-body');
  if (!slot) return;
  slot.innerHTML = buildDiscoverBodyHtml();

  const activeTab = uiState.discoverTab || 'for_you';
  document.querySelectorAll('#log-discover-section [data-discover-tab]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.discoverTab === activeTab);
  });
  const refBtn = document.getElementById('discover-refresh-btn');
  if (refBtn) {
    refBtn.querySelector('svg')?.classList.toggle('spin-fast', Boolean(uiState.discoverLoading));
  }
}

async function loadDiscoverShelf({ mode = uiState.discoverTab || 'for_you', force = false, advance = false } = {}) {
  if (!isTmdbReady()) {
    uiState.discoverLoading = false;
    updateDiscoverSlotOnly();
    return;
  }

  uiState.discoverTab = mode;
  if (advance) {
    if (mode === 'for_you') {
      uiState.discoverSeedOffset = (uiState.discoverSeedOffset || 0) + 1;
      uiState.discoverPage.for_you = ((uiState.discoverPage.for_you || 1) % 4) + 1;
    } else {
      uiState.discoverPage[mode] = ((uiState.discoverPage[mode] || 1) % 4) + 1;
    }
  }

  const page = (uiState.discoverPage && uiState.discoverPage[mode]) || 1;
  const seedOffset = uiState.discoverSeedOffset || 0;

  uiState.discoverLoading = true;
  uiState.discoverError = '';
  updateDiscoverSlotOnly();

  try {
    const res = await fetchTmdbDiscover(mode, { page, seedOffset, force });
    if (uiState.discoverTab !== mode) return;
    uiState.discoverItems = res.items || [];
    uiState.discoverContext = res.context || '';
    uiState.discoverNeedsUpgrade = Boolean(res.needsUpgrade);
    uiState.discoverLoading = false;
    updateDiscoverSlotOnly();
  } catch (err) {
    if (uiState.discoverTab !== mode) return;
    uiState.discoverLoading = false;
    uiState.discoverError = err.message || 'No se pudieron cargar recomendaciones';
    updateDiscoverSlotOnly();
  }
}

function ensureDiscoverLoaded() {
  if (!isTmdbReady()) return;
  if (uiState.discoverLoading) return;
  if (uiState.discoverItems && uiState.discoverItems.length > 0 && !uiState.discoverError) return;
  loadDiscoverShelf({ mode: uiState.discoverTab || 'for_you', force: false });
}

function openDiscoverMovieModal(idx) {
  const item = (uiState.discoverItems || [])[Number(idx)];
  if (!item) return;

  let liveDetails = null;
  let already = isMovieAlreadyInFilmoteca(item);

  const renderModal = () => {
    already = isMovieAlreadyInFilmoteca(item);
    const heroImg = liveDetails?.backdropUrl || item.backdropUrl || liveDetails?.posterUrl || item.posterUrl;
    const score5 = (liveDetails?.tmdbVote ?? item.tmdbVote)
      ? (Number(liveDetails?.tmdbVote ?? item.tmdbVote) / 2).toFixed(1)
      : '';
    const genres = (liveDetails?.genres?.length ? liveDetails.genres : item.genres) || [];
    const runtime = liveDetails?.runtime || null;
    const overview = liveDetails?.overview || item.overview || '';
    const trailerUrl = liveDetails?.trailerUrl || '';
    const providers = liveDetails?.providersES || null;
    const hasFlat = providers && Array.isArray(providers.flatrate) && providers.flatrate.length > 0;
    const hasRentBuy = providers && ((providers.rent?.length || 0) > 0 || (providers.buy?.length || 0) > 0);
    const rentBuyMerged = [];
    const seenRb = new Set();
    if (providers) {
      [...(providers.rent || []), ...(providers.buy || [])].forEach((p) => {
        if (!p || seenRb.has(p.name)) return;
        seenRb.add(p.name);
        rentBuyMerged.push(p);
      });
    }
    const renderPills = (arr) => arr.slice(0, 6).map((p) => `
      <span class="provider-pill" title="${esc(p.name)}">
        ${p.logoUrl ? `<img src="${esc(p.logoUrl)}" alt="${esc(p.name)}" class="w-5 h-5 rounded-md object-cover shrink-0" />` : ''}
        <span class="truncate" style="max-width:96px;">${esc(p.name)}</span>
      </span>
    `).join('');

    openModal({
      title: item.title,
      subtitle: 'Descubrir · TMDB',
      bodyHtml: `
        <div class="space-y-3.5">
          <div class="rounded-2xl overflow-hidden border relative" style="aspect-ratio:16/9; background:#141215;">
            ${heroImg ? `<img src="${esc(heroImg)}" alt="${esc(item.title)}" class="w-full h-full object-cover" />` : renderMoviePosterFallbackHtml({ title: item.title }, false)}
            <div class="movie-backdrop-grad"></div>
            <div class="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
              <span class="status-pill is-watchlist on-photo">${already ? '✓ En Filmoteca' : 'Descubrir'}</span>
              ${score5 ? `<span class="score-badge on-photo">${starSvg('star-ico')} ${score5}</span>` : ''}
            </div>
            <div class="absolute bottom-2.5 left-3 right-3">
              <h4 class="font-display text-lg font-extrabold text-white leading-tight truncate">${esc(item.title)}</h4>
              <div class="font-mono-num text-[10.5px] text-white/80 mt-0.5">
                ${[item.year || '', formatRuntime(runtime), liveDetails?.director ? `Dir. ${liveDetails.director}` : ''].filter(Boolean).join(' · ') || 'Película'}
              </div>
            </div>
          </div>

          ${genres.length > 0 ? `
            <div class="flex flex-wrap gap-1.5">
              ${genres.map((g) => {
                const gc = getGenreColor(g);
                return `<span class="chip-pill" style="height:25px; font-size:10.5px; background:rgba(${gc.rgb}, 0.10); border-color:rgba(${gc.rgb}, 0.26); color:var(--ink);"><span class="w-1.5 h-1.5 rounded-full shrink-0" style="background:${gc.hex};"></span><span>${esc(g)}</span></span>`;
              }).join('')}
            </div>
          ` : ''}

          ${overview ? `<p class="text-xs text-inkMuted leading-relaxed">${esc(overview)}</p>` : ''}

          ${liveDetails ? `
            <div class="space-y-2.5">
              ${trailerUrl ? `
                <a href="${esc(trailerUrl)}" target="_blank" rel="noopener noreferrer"
                  class="btn-tap btn-secondary-pro w-full py-2.5 px-3.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5">
                  ${UI_ICONS.play}
                  <span>Ver tráiler oficial (YouTube)</span>
                </a>
              ` : ''}
              <div class="card-pro p-3 space-y-2">
                <div class="flex items-center justify-between gap-2">
                  <span class="font-mono-num text-[10px] font-bold uppercase tracking-wider text-inkMuted">Dónde ver en España</span>
                  ${providers?.link ? `<a href="${esc(providers.link)}" target="_blank" rel="noopener noreferrer" class="font-mono-num text-[10px] font-bold text-crimson">JustWatch →</a>` : ''}
                </div>
                ${hasFlat ? `<div class="flex flex-wrap gap-1.5">${renderPills(providers.flatrate)}</div>` : ''}
                ${(!hasFlat && hasRentBuy) ? `<div class="flex flex-wrap gap-1.5">${renderPills(rentBuyMerged.slice(0, 5))}</div>` : ''}
                ${(!hasFlat && !hasRentBuy) ? `<div class="text-[11px] text-inkMuted">No disponible en streaming en España ahora mismo.</div>` : ''}
              </div>
            </div>
          ` : `<div class="p-3 rounded-xl bg-surfaceAlt border text-center font-mono-num text-[10.5px] text-inkMuted">Cargando plataformas en España y tráiler...</div>`}
        </div>
      `,
      actions: [
        {
          label: already ? '✓ En Por ver' : '+ Añadir a Por ver',
          className: `btn-tap ${already ? 'btn-secondary-pro opacity-60' : 'btn-gold-pro'} px-4 py-2.5 rounded-xl text-xs font-extrabold`,
          keepOpen: true,
          onClick: async () => {
            if (already) return;
            await quickAddRecommendationToWatchlist(liveDetails || item);
            updateDiscoverSlotOnly();
            renderModal();
          },
        },
        {
          label: 'Ya la vimos → Puntuar',
          className: 'btn-tap btn-primary-pro px-4 py-2.5 rounded-xl text-xs font-extrabold',
          onClick: () => {
            draft.status = 'watched';
            applyTmdbPickToDraft(liveDetails || item);
            const sc = document.getElementById('main-scroll');
            if (sc) sc.scrollTo({ top: 0, behavior: 'smooth' });
          },
        },
      ],
    });
  };

  renderModal();
  if (item.tmdbId && isTmdbReady()) {
    fetchTmdbMovieDetails(item.tmdbId, 'movie')
      .then((det) => {
        if (!det) return;
        liveDetails = det;
        const bd = document.getElementById('modal-backdrop');
        if (bd && !bd.classList.contains('hidden')) renderModal();
      })
      .catch(() => {});
  }
}

function renderLogQuickShelvesHtml() {
  if (draft.editingId || (draft.title || '').trim()) return '';

  const pendingMyVotes = movies.filter((m) => getMovieVoteState(m).needsMyVote);
  const dTab = uiState.discoverTab || 'for_you';

  return `
    <div class="space-y-4 pt-1">
      ${pendingMyVotes.length > 0 ? `
        <section class="space-y-2">
          <div class="flex items-center justify-between gap-2 px-1">
            <div class="inline-flex items-center gap-1.5 font-display text-xs font-extrabold uppercase tracking-wider text-gold">
              ${UI_ICONS.lock}
              <span>Esperando tu nota (${pendingMyVotes.length})</span>
            </div>
            <span class="font-mono-num text-[10px] text-inkMuted">Toca para votar</span>
          </div>
          <div class="snap-x-strip flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
            ${pendingMyVotes.map((m) => `
              <button type="button" data-action="open-movie-detail" data-id="${esc(m.id)}"
                class="quick-log-poster is-pending btn-tap snap-start shrink-0 text-left">
                <div class="quick-log-box">
                  ${m.posterUrl ? `<img src="${esc(m.posterUrl)}" alt="${esc(m.title)}" loading="lazy" class="w-full h-full object-cover" />` : renderMoviePosterFallbackHtml(m, true)}
                  <span class="quick-log-badge is-gold">${UI_ICONS.lock}</span>
                </div>
                <div class="font-display text-[10.5px] font-extrabold text-ink line-clamp-2 leading-tight mt-1.5 px-0.5">${esc(m.title)}</div>
              </button>
            `).join('')}
          </div>
        </section>
      ` : ''}

      <!-- Descubrir: Para vosotros · Tendencias · En cines -->
      <section id="log-discover-section" class="card-pro p-3.5 sm:p-4 space-y-3">
        <div class="flex items-center justify-between gap-2">
          <div class="min-w-0">
            <h3 class="font-display text-sm font-extrabold text-ink leading-tight">Descubrir cine</h3>
            <p class="text-[11px] text-inkMuted truncate">Recomendaciones a medida, tendencias y cartelera</p>
          </div>
          <button id="discover-refresh-btn" type="button" data-action="discover-refresh"
            class="btn-tap btn-secondary-pro w-8 h-8 rounded-xl inline-flex items-center justify-center text-ink shrink-0"
            title="Traer otras sugerencias" aria-label="Traer otras sugerencias">
            ${UI_ICONS.refresh}
          </button>
        </div>

        <div class="seg-rail grid-cols-3">
          <button type="button" data-discover-tab="for_you" class="seg-tab is-crimson btn-tap ${dTab === 'for_you' ? 'is-active' : ''}" style="height:30px; font-size:11px;">
            ${UI_ICONS.sparkles}
            <span>Para vosotros</span>
          </button>
          <button type="button" data-discover-tab="trending" class="seg-tab is-crimson btn-tap ${dTab === 'trending' ? 'is-active' : ''}" style="height:30px; font-size:11px;">
            ${UI_ICONS.flame}
            <span>Tendencias</span>
          </button>
          <button type="button" data-discover-tab="now_playing" class="seg-tab is-crimson btn-tap ${dTab === 'now_playing' ? 'is-active' : ''}" style="height:30px; font-size:11px;">
            ${UI_ICONS.ticket}
            <span>En cines</span>
          </button>
        </div>

        <div id="log-discover-body">${buildDiscoverBodyHtml()}</div>
      </section>
    </div>
  `;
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

  const showRichPreview = Boolean(draft.tmdbId || draft.editingId || draft.posterUrl);
  const stageBgImg = showRichPreview ? (draft.backdropUrl || draft.posterUrl) : '';

  const mediaPreviewHtml = showRichPreview ? `
    <div class="flex items-center gap-3 pt-1">
      <div class="w-12 rounded-xl overflow-hidden shrink-0 border border-white/20 shadow-elevated" style="aspect-ratio:2/3; background:#141215;">
        ${draft.posterUrl
          ? `<img src="${esc(draft.posterUrl)}" alt="${esc(draft.title)}" class="w-full h-full object-cover" />`
          : renderMoviePosterFallbackHtml({ title: draft.title }, true)}
      </div>
      <div class="min-w-0 flex-1">
        <div class="flex items-center gap-1.5 min-w-0">
          <span class="media-type-pill ${isTv ? 'is-tv' : 'is-movie'} on-dark shrink-0">${isTv ? 'SERIE' : 'PELI'}</span>
          <div class="font-display text-sm sm:text-base font-extrabold text-white truncate">${esc(draft.title)}</div>
        </div>
        <div class="font-mono-num text-[10.5px] text-white/75 mt-0.5 truncate">
          ${[draft.year || '', isTv && draft.seasonsCount ? `${draft.seasonsCount} temp.` : formatRuntime(draft.runtime)].filter(Boolean).join(' · ') || 'Entrada manual'}
        </div>
        ${(draft.genres && draft.genres.length > 0) ? `
          <div class="flex items-center gap-1.5 flex-wrap mt-1">
            ${draft.genres.slice(0, 3).map((g) => {
              const gc = getGenreColor(g);
              return `<span class="inline-flex items-center gap-1 text-[9.5px] font-bold text-white/85 px-1.5 py-0.5 rounded-md" style="background:rgba(255,255,255,0.10); border:1px solid rgba(255,255,255,0.14);"><span class="w-1.5 h-1.5 rounded-full shrink-0" style="background:${gc.hex};"></span>${esc(g)}</span>`;
            }).join('')}
          </div>
        ` : ''}
      </div>
      <div class="flex flex-col gap-1.5 shrink-0">
        <button type="button" data-log-action="clear-draft" class="btn-tap w-8 h-8 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center text-white" title="Limpiar">
          ${UI_ICONS.x}
        </button>
        <button type="button" data-log-action="toggle-media-type" class="btn-tap px-1.5 py-1 rounded-lg text-[9.5px] font-bold text-white/90 bg-white/10 border border-white/15 text-center" title="Cambiar entre Película y Serie">
          ${isTv ? 'Peli' : 'Serie'}
        </button>
      </div>
    </div>
  ` : '';

  const tmdbDropdownHtml = (uiState.logTmdbLoading || uiState.logTmdbError || uiState.logTmdbResults.length > 0) ? `
    <div class="tmdb-dropdown">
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

  const tvProgressSectionHtml = (isTv && isWatching) ? `
    <div class="space-y-2.5">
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

  const prioritySectionHtml = isWatchlist ? `
    <div class="p-3 rounded-2xl bg-surfaceAlt border flex items-center justify-between gap-2">
      <div class="min-w-0">
        <div class="text-xs font-extrabold text-ink">Prioridad en Por ver</div>
        <div class="text-[10.5px] text-inkMuted">Destácala arriba y fíltrala en la Ruleta</div>
      </div>
      <button type="button" data-log-action="toggle-priority"
        class="btn-tap chip-pill is-gold ${draft.priority ? 'is-active' : ''} shrink-0">
        ${draft.priority ? starSvg('star-ico') : starOutlineSvg('star-ico')}
        <span>${draft.priority ? 'Próxima' : 'Priorizar'}</span>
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
            turnHint: 'Pon tu nota y guarda para revelar',
          })}
        </div>
      `;
    } else if (blindActive) {
      const bothLocked = draft.blindSebasLocked && draft.blindRaquelLocked;
      if (draft.blindTurn === 'revealed') {
        showAvgNow = avg !== null;
        scoreBodyHtml = `
          <div class="hero-cinema p-4 text-center space-y-2.5">
            <div class="hero-top-rail"></div>
            <div class="font-mono-num text-[10px] font-bold uppercase tracking-widest text-amber-300">¡Notas reveladas!</div>
            <div class="flex items-center justify-center gap-6 pt-0.5">
              <div>
                <div class="text-[11px] font-bold text-white/75">${esc(profiles.sebas.name)}</div>
                <div class="font-display text-2xl font-extrabold text-white tabular-nums">${fmtScore(draft.ratingSebas)}</div>
              </div>
              <div class="px-3.5 py-2 rounded-2xl bg-white/10 border border-white/15">
                <div class="font-mono-num text-[9px] uppercase text-amber-200">Media</div>
                <div class="font-display text-2xl font-extrabold text-amber-300 tabular-nums leading-none mt-0.5 inline-flex items-center gap-1">${starSvg('w-4 h-4')} ${fmtScore(avg)}</div>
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
              class="btn-tap btn-gold-pro w-full py-3 rounded-xl font-display text-sm font-extrabold inline-flex items-center justify-center gap-1.5">
              ${starSvg('star-ico')}
              <span>Revelar ambas notas</span>
            </button>
          </div>
        `;
      } else if (!draft.blindSebasLocked) {
        scoreBodyHtml = `
          <div class="space-y-2">
            ${renderModernVoterCard('sebas', profiles.sebas.name, draft.ratingSebas, profiles.sebas.color, {
              turnHint: `Turno 1 de 2 · ${profiles.raquel.name} no mires`,
              isLockHint: true,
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
              isLockHint: true,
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
          ${renderModernVoterCard(deviceUser, profiles[deviceUser].name, myScore, profiles[deviceUser].color, {
            turnHint: draft.soloMode ? 'Solo la vi yo (visible)' : `Oculta para ${profiles[otherKey].name}`,
            isLockHint: !draft.soloMode,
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
                ← Solo mi nota (${esc(profiles[deviceUser].name)})
              </button>
            </div>
          ` : ''}
        </div>
      `;
    }

    scoringSectionHtml = `
      <div class="space-y-2.5">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <span class="font-mono-num text-[10px] font-bold uppercase tracking-wider text-inkMuted">Puntuación</span>
            <span id="log-live-avg-pill" class="${showAvgNow ? `score-badge ${getScoreBadgeClass(avg)}` : 'hidden'}">
              ${showAvgNow ? `${starSvg('star-ico')} ${fmtScore(avg)}` : ''}
            </span>
          </div>
          ${!isEditingHiddenOther ? `
            <button type="button" data-log-action="toggle-blind"
              class="btn-tap chip-pill is-gold ${blindActive ? 'is-active' : ''}" title="Puntuar los dos en este mismo móvil por turnos">
              ${UI_ICONS.lock}
              <span>${blindActive ? 'Por turnos ON' : 'Por turnos'}</span>
            </button>
          ` : `<span class="status-pill is-watchlist">${UI_ICONS.lock}<span>Voto secreto</span></span>`}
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
            ${UI_ICONS.calendarSm}
            <span class="font-mono-num truncate pointer-events-none">${esc(dateDisplay)}</span>
            <input id="draft-date-input" type="date" value="${esc(draft.dateWatched)}" class="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
          </div>
        ` : ''}
        ${!isWatchlist ? `
          <button type="button" data-log-action="toggle-drawer" data-drawer="place"
            class="btn-tap tele-pill ${openD === 'place' ? 'is-open' : ''} ${draft.place ? 'is-accent' : ''}">
            ${UI_ICONS.pin}
            <span class="truncate">${draft.place ? esc(draft.place) : 'Lugar'}</span>
          </button>
        ` : ''}
        <button type="button" data-log-action="toggle-drawer" data-drawer="proposer"
          class="btn-tap tele-pill ${openD === 'proposer' ? 'is-open' : ''} ${draft.proposedBy ? 'is-accent' : ''}">
          ${UI_ICONS.user}
          <span class="truncate">${draft.proposedBy ? esc(draft.proposedBy) : 'Propuesta'}</span>
        </button>
        <button type="button" data-log-action="toggle-drawer" data-drawer="notes"
          class="btn-tap tele-pill ${openD === 'notes' ? 'is-open' : ''} ${draft.notes ? 'is-accent' : ''}">
          ${UI_ICONS.note}
          <span>${draft.notes ? 'Nota ✓' : 'Nota'}</span>
        </button>
      </div>

      ${openD === 'place' ? `
        <div class="space-y-2">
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
        <div class="flex flex-wrap gap-1.5">
          ${[profiles.sebas.name, profiles.raquel.name, 'Ambos', ''].map((pr) => `
            <button type="button" data-log-action="set-proposer" data-val="${esc(pr)}"
              class="btn-tap chip-pill ${draft.proposedBy === pr ? 'is-active' : ''}">${pr ? esc(pr) : 'Sin indicar'}</button>
          `).join('')}
        </div>
      ` : ''}

      ${openD === 'notes' ? `
        <div>
          <textarea id="draft-notes-input" rows="2" maxlength="240" placeholder="Frase del día, escena favorita o comentario..."
            class="w-full input-pro rounded-xl px-3 py-2 text-xs resize-none">${esc(draft.notes)}</textarea>
        </div>
      ` : ''}
    </div>
  `;

  const ctaIcon = isEditingHiddenOther
    ? starSvg('star-ico')
    : ((isWatched && (deviceUser === 'sebas' || deviceUser === 'raquel') && !draft.rateBothHere && !draft.blindMode && !draft.soloMode && !draft.editingId)
      ? UI_ICONS.lock
      : '');
  const ctaText = syncState.isSaving
    ? 'Guardando...'
    : (isEditingHiddenOther
      ? 'Guardar y revelar notas'
      : (draft.editingId
        ? 'Guardar cambios'
        : (isWatched
          ? ((deviceUser === 'sebas' || deviceUser === 'raquel') && !draft.rateBothHere && !draft.blindMode && !draft.soloMode
            ? 'Guardar mi nota en secreto'
            : (isTv ? 'Guardar serie terminada' : 'Guardar película vista'))
          : (isWatching ? 'Guardar en Viendo' : 'Guardar en Por ver'))));

  const statusTabsHtml = isTv ? `
    <div class="dark-seg-rail grid-cols-3">
      <button type="button" data-log-action="set-status" data-val="watched" class="dark-seg-tab btn-tap ${isWatched ? 'is-active' : ''}">${UI_ICONS.eye}<span>Terminada</span></button>
      <button type="button" data-log-action="set-status" data-val="watching" class="dark-seg-tab btn-tap ${isWatching ? 'is-active' : ''}">${UI_ICONS.play}<span>Viendo</span></button>
      <button type="button" data-log-action="set-status" data-val="watchlist" class="dark-seg-tab btn-tap ${isWatchlist ? 'is-active' : ''}">${UI_ICONS.bookmark}<span>Por ver</span></button>
    </div>
  ` : `
    <div class="dark-seg-rail grid-cols-2">
      <button type="button" data-log-action="set-status" data-val="watched" class="dark-seg-tab btn-tap ${isWatched ? 'is-active' : ''}">${UI_ICONS.eye}<span>Vista y puntuar</span></button>
      <button type="button" data-log-action="set-status" data-val="watchlist" class="dark-seg-tab btn-tap ${isWatchlist ? 'is-active' : ''}">${UI_ICONS.bookmark}<span>Añadir a Por ver</span></button>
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
      <!-- Escenario Cinematográfico Superior (Obsidiana-Burdeos + Fondo de Película al elegir) -->
      <div class="log-stage-header">
        <div class="hero-top-rail"></div>
        ${stageBgImg ? `<img src="${esc(stageBgImg)}" alt="" class="log-stage-bg" />` : ''}
        <div class="log-stage-scrim"></div>

        <div class="relative z-10 p-3.5 sm:p-4 space-y-3">
          ${statusTabsHtml}

          <div class="relative">
            <svg class="w-4 h-4 text-white/60 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
            <input id="log-title-input" type="text" maxlength="90" value="${esc(uiState.logSearchQuery || draft.title)}"
              placeholder="${tmdbReady ? 'Buscar película o serie en TMDB...' : 'Escribe el título de la película o serie...'}"
              autocomplete="off"
              class="w-full h-11 log-dark-input rounded-xl pl-10 pr-3 text-sm font-bold" />
          </div>

          ${!tmdbReady ? `
            <div class="flex items-center justify-between gap-2 px-1 text-[11px] text-white/75">
              <span>Conecta TMDB para traer pósteres, plataformas y tráilers.</span>
              <button type="button" data-action="open-sync" class="btn-tap font-extrabold text-amber-300 shrink-0">Configurar →</button>
            </div>
          ` : ''}

          ${mediaPreviewHtml}
        </div>
      </div>

      <!-- Cuerpo del Formulario -->
      <div class="p-3.5 sm:p-4 space-y-3.5">
        ${tmdbDropdownHtml}
        ${tvProgressSectionHtml}
        ${prioritySectionHtml}
        ${scoringSectionHtml}
        ${telemetryHtml}

        <div class="pt-1">
          <button type="button" data-log-action="save-movie" ${syncState.isSaving ? 'disabled' : ''}
            class="btn-tap ${isEditingHiddenOther ? 'btn-gold-pro' : 'btn-primary-pro'} w-full py-3.5 px-5 rounded-xl font-display font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-60">
            ${ctaIcon}
            <span>${esc(ctaText)}</span>
          </button>
        </div>
      </div>
    </div>

    ${renderLogQuickShelvesHtml()}
  `;

  bindLogViewListeners();
  if (!draft.editingId && !(draft.title || '').trim()) ensureDiscoverLoaded();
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
    showToast(`¡5.0 unánime en ${saved.title}!`, 'gold');
  } else if (finalRevealed) {
    launchCelebrationSparkles();
    showToast(`¡Notas fusionadas y reveladas en ${saved.title}!`, 'gold');
  } else if (isWatched && getMovieVoteState(saved).waitingOnOther) {
    const otherName = profiles[getMovieVoteState(saved).missingVoter].name;
    showToast(`Nota guardada · oculta para ${otherName}`, 'success');
  } else if (isWatching) {
    showToast(`«${saved.title}» en Viendo (${formatTvProgress(saved)})`, 'success');
  } else {
    showToast(isEditing ? `«${saved.title}» actualizada` : (isWatched ? `«${saved.title}» guardada` : `«${saved.title}» añadida a Por ver`), 'success');
  }

  renderLogTab();
  updateHeaderSubtitle();

  if (isWatched && (!isEditing || finalRevealed)) {
    setTimeout(() => openMovieDetailModal(saved.id, { justSaved: !finalRevealed, justRevealed: finalRevealed }), 120);
  }
}
