// =========================================================================
// FILMOTECA v1.4 — TAB 4: CARTELERA, SERIES LIGERAS, TMDB EN VIVO Y PORTADAS
// =========================================================================
function getAllUsedGenres(mediaFilter = 'movie') {
  const wantTv = mediaFilter === 'tv';
  const counts = {};
  movies.forEach((m) => {
    if (isTvItem(m) !== wantTv) return;
    (m.genres || []).forEach((g) => { counts[g] = (counts[g] || 0) + 1; });
  });
  return Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([g]) => g);
}

function renderWatchingNowStripHtml() {
  const active = movies
    .filter((m) => m.status === 'watching')
    .sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0));
  if (active.length === 0) return '';

  return `
    <section class="space-y-2">
      <div class="flex items-center justify-between gap-2 px-0.5">
        <div class="flex items-center gap-1.5">
          <span class="w-2 h-2 rounded-full animate-pulse" style="background:var(--accent);"></span>
          <span class="font-display text-[11px] font-extrabold uppercase tracking-wider text-ink">Viendo ahora</span>
        </div>
        <span class="font-mono-num text-[10px] font-bold text-inkMuted">${active.length} en curso</span>
      </div>

      <div class="snap-x-strip flex gap-2.5 overflow-x-auto no-scrollbar pb-0.5">
        ${active.map((m) => {
          const prog = formatTvProgress(m) || 'En curso';
          const bgImg = m.backdropUrl || m.posterUrl;
          return `
            <div class="watching-cine-card snap-start shrink-0">
              ${bgImg ? `<img src="${esc(bgImg)}" alt="" loading="lazy" class="watching-cine-bg" />` : ''}
              <div class="watching-cine-scrim"></div>
              <div class="relative z-10 flex items-center gap-2.5 p-2.5 h-full">
                <button type="button" data-action="open-movie-detail" data-id="${esc(m.id)}"
                  class="btn-tap flex items-center gap-2.5 min-w-0 flex-1 text-left">
                  <div class="w-10 rounded-lg overflow-hidden shrink-0 border border-white/20" style="aspect-ratio:2/3; background:#141215;">
                    ${m.posterUrl
                      ? `<img src="${esc(m.posterUrl)}" alt="" loading="lazy" class="w-full h-full object-cover" />`
                      : renderMoviePosterFallbackHtml(m, true)}
                  </div>
                  <div class="min-w-0 flex-1">
                    <div class="font-display text-xs sm:text-sm font-extrabold text-white truncate leading-tight">${esc(m.title)}</div>
                    <div class="flex items-center gap-1.5 mt-1">
                      <span data-tv-prog="${esc(m.id)}" class="font-mono-num text-[10px] font-extrabold px-1.5 py-0.5 rounded-md text-amber-200" style="background:rgba(225,29,72,0.45); border:1px solid rgba(251,113,133,0.35);">${esc(prog)}</span>
                      ${m.meta?.seasonsCount ? `<span class="font-mono-num text-[9.5px] text-white/65">${m.meta.seasonsCount}T</span>` : ''}
                    </div>
                  </div>
                </button>
                <button type="button" data-action="tv-next-ep" data-id="${esc(m.id)}"
                  class="btn-tap btn-primary-pro px-2.5 py-2 rounded-xl font-mono-num text-[11px] font-extrabold shrink-0" title="Sumar 1 episodio">
                  +1 ep
                </button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </section>
  `;
}

function getFilteredCatalogMovies() {
  const tvCount = movies.filter(isTvItem).length;
  if (uiState.catalogMedia === 'tv' && tvCount === 0) uiState.catalogMedia = 'movie';
  const mediaMode = uiState.catalogMedia || 'movie';
  const wantTv = mediaMode === 'tv';
  const mediaPool = movies.filter((m) => isTvItem(m) === wantTv);

  const tab = uiState.catalogTab || 'watched';
  const q = normStr(uiState.catalogSearch);
  const genre = uiState.catalogGenre || 'all';
  const sort = uiState.catalogSort || 'recent';
  const onlyPrio = Boolean(uiState.catalogOnlyPriority && tab === 'watchlist');

  let list = mediaPool.filter((m) => {
    if (tab === 'watched' && m.status !== 'watched') return false;
    if (tab === 'watchlist' && m.status !== 'watchlist') return false;
    if (onlyPrio && !m.priority) return false;
    if (genre !== 'all' && !(m.genres || []).includes(genre)) return false;
    if (q) {
      const blob = normStr(`${m.title} ${m.notes} ${m.place} ${(m.genres || []).join(' ')} ${m.year || ''} ${m.meta?.director || ''} ${m.meta?.collection?.name || ''}`);
      if (!blob.includes(q)) return false;
    }
    return true;
  });

  const safeAvg = (m) => { const vs = getMovieVoteState(m); return (vs.isHiddenForMe || vs.waitingOnOther) ? -1 : (m.ratingAvg ?? -1); };
  const safeSebas = (m) => getMovieVoteState(m).hideSebas ? -1 : (m.ratingSebas ?? -1);
  const safeRaquel = (m) => getMovieVoteState(m).hideRaquel ? -1 : (m.ratingRaquel ?? -1);
  const safeDiff = (m) => getMovieVoteState(m).isHiddenForMe ? -1 : (getRatingDiff(m) ?? -1);

  if (sort === 'avg_desc') {
    list.sort((a, b) => (safeAvg(b) - safeAvg(a)) || a.title.localeCompare(b.title, 'es'));
  } else if (sort === 'sebas_desc') {
    list.sort((a, b) => (safeSebas(b) - safeSebas(a)) || a.title.localeCompare(b.title, 'es'));
  } else if (sort === 'raquel_desc') {
    list.sort((a, b) => (safeRaquel(b) - safeRaquel(a)) || a.title.localeCompare(b.title, 'es'));
  } else if (sort === 'diff_desc') {
    list.sort((a, b) => (safeDiff(b) - safeDiff(a)) || a.title.localeCompare(b.title, 'es'));
  } else if (sort === 'az') {
    list.sort((a, b) => a.title.localeCompare(b.title, 'es'));
  } else if (sort === 'runtime_asc') {
    list.sort((a, b) => ((a.runtime || 999) - (b.runtime || 999)) || a.title.localeCompare(b.title, 'es'));
  } else if (tab === 'watchlist') {
    list.sort((a, b) => (Number(Boolean(b.priority)) - Number(Boolean(a.priority))) || movieSortDateKey(b).localeCompare(movieSortDateKey(a)));
  } else {
    list.sort((a, b) => movieSortDateKey(b).localeCompare(movieSortDateKey(a)));
  }

  return { list, mediaPool, mediaMode, wantTv, tab };
}

function buildCatalogCardsHtml(list) {
  const viewMode = uiState.catalogView || 'gallery';
  if (list.length === 0) {
    return `
      <div class="card-pro border-dashed p-8 text-center space-y-2">
        <div class="font-display text-sm font-extrabold text-ink">Sin resultados en Cartelera</div>
        <p class="text-xs text-inkMuted">Prueba cambiando los filtros o añade un título nuevo en Registrar.</p>
      </div>
    `;
  }
  return viewMode === 'posters'
    ? `<div class="grid grid-cols-2 sm:grid-cols-3 gap-2.5">${list.map(renderCatalogPosterCard).join('')}</div>`
    : `<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">${list.map(renderCatalogGalleryCard).join('')}</div>`;
}

function updateCatalogGridOnly() {
  const slot = document.getElementById('catalog-grid-slot');
  if (!slot) { renderCatalogTab(); return; }
  const { list } = getFilteredCatalogMovies();
  slot.innerHTML = buildCatalogCardsHtml(list);

  // Actualiza estados activos de chips de género y prioridad sin reconstruir nada más
  const activeGenre = uiState.catalogGenre || 'all';
  document.querySelectorAll('#view-catalog [data-cat-genre]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.catGenre === activeGenre);
  });
  const prioBtn = document.querySelector('#view-catalog [data-action="toggle-cat-priority"]');
  if (prioBtn) prioBtn.classList.toggle('is-active', Boolean(uiState.catalogOnlyPriority));
}

function renderCatalogTab() {
  const container = document.getElementById('view-catalog');
  if (!container) return;

  const movieCount = movies.filter((m) => !isTvItem(m)).length;
  const tvCount = movies.filter(isTvItem).length;
  const { list, mediaPool, mediaMode, wantTv, tab } = getFilteredCatalogMovies();

  const watchedCnt = mediaPool.filter((m) => m.status === 'watched').length;
  const watchlistCnt = mediaPool.filter((m) => m.status === 'watchlist').length;
  const priorityCnt = mediaPool.filter((m) => m.status === 'watchlist' && m.priority).length;

  const viewMode = uiState.catalogView || 'gallery';
  const genre = uiState.catalogGenre || 'all';
  const sort = uiState.catalogSort || 'recent';
  const onlyPrio = Boolean(uiState.catalogOnlyPriority && tab === 'watchlist');
  const usedGenres = getAllUsedGenres(mediaMode);
  const sortLabels = {
    recent: tab === 'watchlist' ? 'Prioridad' : 'Recientes',
    avg_desc: 'Mejor nota',
    sebas_desc: `Top ${profiles.sebas.name}`,
    raquel_desc: `Top ${profiles.raquel.name}`,
    diff_desc: 'Polémicas Δ',
    runtime_asc: 'Más cortas',
    az: 'A–Z',
  };
  const pendingMyVotes = movies.filter((m) => getMovieVoteState(m).needsMyVote);

  container.innerHTML = `
    ${renderDevicePickerBannerHtml()}

    ${pendingMyVotes.length > 0 && tab !== 'watchlist' ? `
      <button type="button" data-action="open-movie-detail" data-id="${esc(pendingMyVotes[0].id)}"
        class="btn-tap w-full p-3 rounded-2xl text-left flex items-center justify-between gap-2.5"
        style="background:linear-gradient(135deg, rgba(217,119,6,0.14), rgba(159,18,57,0.10)); border:1px solid rgba(217,119,6,0.38);">
        <div class="min-w-0">
          <div class="font-display text-xs sm:text-sm font-extrabold text-ink truncate">
            🔒 ${pendingMyVotes.length === 1 ? `Falta tu nota en «${pendingMyVotes[0].title}»` : `Tienes ${pendingMyVotes.length} títulos esperando tu nota`}
          </div>
          <div class="text-[11px] text-inkMuted truncate">Toca para votar y revelar ambas puntuaciones</div>
        </div>
        <span class="btn-gold-pro px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold shrink-0">Votar →</span>
      </button>
    ` : ''}

    ${tvCount > 0 ? `
      <div class="flex items-center gap-1.5">
        <button type="button" data-cat-media="movie" class="btn-tap chip-pill ${!wantTv ? 'is-active' : ''}">
          ${UI_ICONS.film}
          <span>Pelis</span>
          <span class="font-mono-num text-[10px] opacity-75">${movieCount}</span>
        </button>
        <button type="button" data-cat-media="tv" class="btn-tap chip-pill ${wantTv ? 'is-active' : ''}">
          ${UI_ICONS.tv}
          <span>Series / Anime</span>
          <span class="font-mono-num text-[10px] opacity-75">${tvCount}</span>
        </button>
      </div>
    ` : ''}

    <div class="seg-rail grid-cols-3">
      <button type="button" data-cat-tab="watched" class="seg-tab is-crimson btn-tap ${tab === 'watched' ? 'is-active' : ''}">
        ${wantTv ? 'Terminadas' : 'Vistas'} <span class="font-mono-num text-[10px] opacity-75">${watchedCnt}</span>
      </button>
      <button type="button" data-cat-tab="watchlist" class="seg-tab is-crimson btn-tap ${tab === 'watchlist' ? 'is-active' : ''}">
        Por ver <span class="font-mono-num text-[10px] opacity-75">${watchlistCnt}</span>
      </button>
      <button type="button" data-cat-tab="all" class="seg-tab is-crimson btn-tap ${tab === 'all' ? 'is-active' : ''}">
        Todas <span class="font-mono-num text-[10px] opacity-75">${mediaPool.length}</span>
      </button>
    </div>

    ${renderWatchingNowStripHtml()}

    <div class="flex items-center gap-1.5">
      <div class="relative flex-1 min-w-0">
        <svg class="w-4 h-4 text-inkMuted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
        <input id="catalog-search-input" type="search" value="${esc(uiState.catalogSearch)}" placeholder="${wantTv ? 'Buscar serie o anime...' : 'Buscar película o saga...'}"
          class="w-full h-9 input-pro rounded-xl pl-9 pr-3 text-xs font-semibold" />
      </div>
      <button type="button" data-action="open-catalog-sort" class="btn-tap btn-secondary-pro h-9 px-2.5 rounded-xl text-[11px] font-bold inline-flex items-center gap-1 shrink-0">
        <span>${esc(sortLabels[sort] || 'Orden')}</span>
        <svg class="w-3 h-3 opacity-65" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="m6 9 6 6 6-6"/></svg>
      </button>
      <button type="button" data-action="toggle-catalog-view" class="btn-tap btn-secondary-pro w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0" title="Cambiar Galería / Pósteres">
        ${viewMode === 'gallery'
          ? `<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>`
          : `<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><rect x="3" y="4" width="18" height="7" rx="1.5"/><rect x="3" y="13" width="18" height="7" rx="1.5"/></svg>`}
      </button>
    </div>

    ${tab === 'watchlist' && !wantTv && watchlistCnt > 1 ? `
      <div class="hero-cinema p-3.5 flex items-center justify-between gap-3">
        <div class="hero-top-rail"></div>
        <div class="min-w-0 relative z-10">
          <div class="font-display text-sm font-extrabold text-white">¿No os decidís qué ver hoy?</div>
          <div class="text-[11px] text-white/75">${watchlistCnt} películas en cartera${priorityCnt > 0 ? ` · ${priorityCnt} prioritarias` : ''}</div>
        </div>
        <button type="button" data-action="open-roulette" class="btn-tap btn-gold-pro px-3.5 py-2 rounded-xl text-xs font-extrabold shrink-0 relative z-10">
          Girar ruleta →
        </button>
      </div>
    ` : ''}

    ${(usedGenres.length > 0 || (tab === 'watchlist' && priorityCnt > 0)) ? `
      <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        ${tab === 'watchlist' && priorityCnt > 0 ? `
          <button type="button" data-action="toggle-cat-priority" class="btn-tap chip-pill is-gold ${onlyPrio ? 'is-active' : ''}">
            ${starSvg('star-ico')}<span>Próximas (${priorityCnt})</span>
          </button>
        ` : ''}
        <button type="button" data-cat-genre="all" class="btn-tap chip-pill ${genre === 'all' ? 'is-active' : ''}">Todos los géneros</button>
        ${usedGenres.slice(0, 12).map((g) => {
          const gc = getGenreColor(g);
          return `
            <button type="button" data-cat-genre="${esc(g)}" class="btn-tap chip-pill ${genre === g ? 'is-active' : ''}">
              <span class="chip-genre-dot" style="background:${gc.hex};"></span>
              <span>${esc(g)}</span>
            </button>
          `;
        }).join('')}
      </div>
    ` : ''}

    <div id="catalog-grid-slot">${buildCatalogCardsHtml(list)}</div>
  `;

  const inp = document.getElementById('catalog-search-input');
  if (inp) {
    inp.addEventListener('input', (e) => {
      uiState.catalogSearch = e.target.value;
      updateCatalogGridOnly();
    });
  }
}

function renderCardTopRightBadgeHtml(m, vs) {
  if (m.status === 'watching') {
    return `<span class="score-badge on-photo is-locked-badge">▶ ${esc(formatTvProgress(m) || 'Viendo')}</span>`;
  }
  if (m.status === 'watchlist') {
    const upLbl = getUpcomingCountdownLabel(m);
    if (upLbl) return `<span class="score-badge on-photo is-upcoming-badge">${UI_ICONS.calendarSm}<span>${esc(upLbl)}</span></span>`;
    if (m.priority) return `<span class="score-badge on-photo is-50">${starSvg('star-ico')}<span>Próxima</span></span>`;
    return '';
  }
  if (vs.isHiddenForMe) {
    return `<span class="score-badge on-photo is-locked-badge">🔒 ${vs.needsMyVote ? 'Falta tu nota' : 'Oculta'}</span>`;
  }
  if (vs.waitingOnOther) {
    const otherName = profiles[vs.missingVoter]?.name || '';
    return `<span class="score-badge on-photo is-waiting-badge">⏳ Falta ${esc(otherName)}</span>`;
  }
  if (m.ratingAvg !== null) {
    return `<span class="score-badge on-photo ${getScoreBadgeClass(m.ratingAvg)}">${starSvg('star-ico')} ${fmtScore(m.ratingAvg)}</span>`;
  }
  return '';
}

function renderDualScoreBarsHtml(m, vs, compact = false) {
  const sHidden = vs.hideSebas;
  const rHidden = vs.hideRaquel;
  const sPct = (!sHidden && m.ratingSebas !== null) ? Math.round((m.ratingSebas / 5) * 100) : 0;
  const rPct = (!rHidden && m.ratingRaquel !== null) ? Math.round((m.ratingRaquel / 5) * 100) : 0;
  const txtCls = compact ? 'text-[10px]' : 'text-[11px]';

  const sebasRight = sHidden
    ? `<span class="font-mono-num text-gold">🔒 Votado</span>`
    : (m.ratingSebas !== null
      ? `<span class="font-mono-num font-extrabold" style="color:${profiles.sebas.color};">${fmtScore(m.ratingSebas)}</span>`
      : `<span class="font-mono-num text-inkMuted">${vs.isBlindPending ? 'Pend.' : '—'}</span>`);

  const raquelRight = rHidden
    ? `<span class="font-mono-num text-gold">🔒 Votado</span>`
    : (m.ratingRaquel !== null
      ? `<span class="font-mono-num font-extrabold" style="color:${profiles.raquel.color};">${fmtScore(m.ratingRaquel)}</span>`
      : `<span class="font-mono-num text-inkMuted">${vs.isBlindPending ? 'Pend.' : '—'}</span>`);

  return `
    <div class="grid grid-cols-2 ${compact ? 'gap-2.5 pt-0.5' : 'gap-3'}">
      <div class="space-y-1">
        <div class="flex items-center justify-between ${txtCls} font-bold">
          <span class="inline-flex items-center gap-1.5 text-inkMuted truncate">
            <span class="w-1.5 h-1.5 rounded-full shrink-0" style="background:${profiles.sebas.color};"></span>
            <span class="truncate">${esc(profiles.sebas.name)}</span>
          </span>
          ${sebasRight}
        </div>
        <div class="score-bar-track ${compact ? '' : 'is-slim'}">
          ${sHidden
            ? `<div class="score-bar-locked"></div>`
            : `<div class="score-bar-fill" style="width:${sPct}%; background:${profiles.sebas.color};"></div>`}
        </div>
      </div>
      <div class="space-y-1">
        <div class="flex items-center justify-between ${txtCls} font-bold">
          <span class="inline-flex items-center gap-1.5 text-inkMuted truncate">
            <span class="w-1.5 h-1.5 rounded-full shrink-0" style="background:${profiles.raquel.color};"></span>
            <span class="truncate">${esc(profiles.raquel.name)}</span>
          </span>
          ${raquelRight}
        </div>
        <div class="score-bar-track ${compact ? '' : 'is-slim'}">
          ${rHidden
            ? `<div class="score-bar-locked"></div>`
            : `<div class="score-bar-fill" style="width:${rPct}%; background:${profiles.raquel.color};"></div>`}
        </div>
      </div>
    </div>
  `;
}

function renderCatalogGalleryCard(m) {
  const isW = m.status === 'watched';
  const isWatching = m.status === 'watching';
  const isTv = isTvItem(m);
  const vs = getMovieVoteState(m);
  const imgUrl = m.backdropUrl || m.posterUrl;
  const double5 = isW && !vs.isHiddenForMe && isDoubleFive(m);

  const statusPillCls = isW ? 'is-watched on-photo' : (isWatching ? 'is-watching on-photo' : 'is-watchlist on-photo');
  const statusPillTxt = isW ? (isTv ? '● Terminada' : '● Vista') : (isWatching ? '▶ Viendo' : '○ Por ver');

  const metaLine = [
    m.year || '',
    isTv && m.meta?.seasonsCount ? `${m.meta.seasonsCount} temp.` : formatRuntime(m.runtime),
    isW && m.dateWatched ? formatShortDate(m.dateWatched) : (m.proposedBy ? `De ${m.proposedBy}` : ''),
  ].filter(Boolean).join(' · ') || 'Filmoteca';

  return `
    <article class="movie-gallery-card btn-tap ${double5 ? 'is-perfect' : ''}" data-action="open-movie-detail" data-id="${esc(m.id)}" role="button" tabindex="0">
      <div class="movie-backdrop-box">
        ${imgUrl ? `<img src="${esc(imgUrl)}" alt="${esc(m.title)}" loading="lazy" />` : renderMoviePosterFallbackHtml(m, false)}
        <div class="movie-backdrop-grad"></div>
        <div class="absolute top-2 left-2 right-2 flex items-center justify-between gap-2">
          <div class="flex items-center gap-1.5">
            <span class="status-pill ${statusPillCls}">${statusPillTxt}</span>
            ${getMovieViewCount(m) > 1 ? `<span class="status-pill is-rewatch on-photo">↻ ×${getMovieViewCount(m)}</span>` : ''}
          </div>
          ${renderCardTopRightBadgeHtml(m, vs)}
        </div>
        <div class="absolute bottom-2 left-2 right-2">
          <h3 class="font-display text-base font-extrabold text-white leading-tight truncate">${esc(m.title)}</h3>
          <div class="font-mono-num text-[10px] text-white/75 truncate mt-0.5">${esc(metaLine)}</div>
        </div>
      </div>

      <div class="p-3">
        ${isW ? renderDualScoreBarsHtml(m, vs, false) : (isWatching ? `
          <div class="flex items-center justify-between gap-2">
            <span data-tv-prog="${esc(m.id)}" class="font-mono-num text-xs font-extrabold text-crimson">${esc(formatTvProgress(m) || 'En curso')}</span>
            <div class="flex items-center gap-1.5 shrink-0">
              <button type="button" data-action="tv-next-ep" data-id="${esc(m.id)}"
                class="btn-tap btn-primary-pro px-2.5 py-1 rounded-lg font-mono-num text-[11px] font-extrabold">+1 ep</button>
              <button type="button" data-action="mark-watched" data-id="${esc(m.id)}"
                class="btn-tap btn-secondary-pro px-2.5 py-1 rounded-lg text-[11px] font-bold">Terminar</button>
            </div>
          </div>
        ` : `
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-1.5 min-w-0">
              <button type="button" data-action="toggle-movie-priority" data-id="${esc(m.id)}"
                class="btn-tap w-7 h-7 rounded-lg border inline-flex items-center justify-center shrink-0 ${m.priority ? 'btn-gold-pro' : 'bg-surfaceAlt text-inkMuted'}"
                title="${m.priority ? 'Quitar de Próximas' : 'Marcar como Próxima'}">
                ${m.priority ? starSvg('w-3.5 h-3.5') : starOutlineSvg('w-3.5 h-3.5')}
              </button>
              <span class="text-[11px] text-inkMuted truncate">${(m.genres && m.genres.length) ? esc(m.genres.slice(0, 2).join(' · ')) : 'Pendiente'}</span>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              ${isTv ? `
                <button type="button" data-action="tv-start-watching" data-id="${esc(m.id)}"
                  class="btn-tap px-2.5 py-1 rounded-lg text-[11px] font-extrabold text-white" style="background:var(--accent);">
                  ▶ Empezar
                </button>
              ` : `
                <button type="button" data-action="mark-watched" data-id="${esc(m.id)}"
                  class="btn-tap px-2.5 py-1 rounded-lg text-[11px] font-extrabold ${isUpcomingRelease(m) ? 'btn-secondary-pro text-inkMuted' : 'text-white'}"
                  style="${isUpcomingRelease(m) ? '' : 'background:var(--accent);'}">
                  ${isUpcomingRelease(m) ? 'Marcar vista' : 'Ya la vimos →'}
                </button>
              `}
            </div>
          </div>
        `)}
      </div>
    </article>
  `;
}

function renderCatalogPosterCard(m) {
  const isW = m.status === 'watched';
  const isWatching = m.status === 'watching';
  const vs = getMovieVoteState(m);
  const double5 = isW && !vs.isHiddenForMe && isDoubleFive(m);

  let topBadge = `<span class="absolute top-2 left-2 status-pill is-watchlist on-photo">${m.priority ? `${starSvg('w-2.5 h-2.5')} Próxima` : (isUpcomingRelease(m) ? esc(getUpcomingCountdownLabel(m) || 'Estreno') : 'Por ver')}</span>`;
  let subLine = '';
  if (isWatching) {
    topBadge = `<span class="absolute top-2 right-2 score-badge on-photo is-locked-badge">${esc(formatTvProgress(m))}</span>`;
    subLine = `<div class="font-mono-num text-[9.5px] text-amber-200 mt-0.5">▶ Viendo ahora</div>`;
  } else if (isW) {
    if (vs.isHiddenForMe) {
      topBadge = `<span class="absolute top-2 right-2 score-badge on-photo is-locked-badge">🔒 Votar</span>`;
      subLine = `<div class="font-mono-num text-[9.5px] text-amber-200 mt-0.5">🔒 Falta tu nota</div>`;
    } else if (vs.waitingOnOther) {
      const myVal = deviceUser === 'sebas' ? m.ratingSebas : m.ratingRaquel;
      topBadge = `<span class="absolute top-2 right-2 score-badge on-photo is-waiting-badge">⏳ ${profiles[vs.missingVoter].initials}</span>`;
      subLine = `<div class="font-mono-num text-[9.5px] text-white/80 mt-0.5">Tú ${fmtScore(myVal)} · Esperando</div>`;
    } else {
      topBadge = m.ratingAvg !== null
        ? `<span class="absolute top-2 right-2 score-badge on-photo ${getScoreBadgeClass(m.ratingAvg)}">${starSvg('star-ico')} ${fmtScore(m.ratingAvg)}</span>`
        : '';
      subLine = `<div class="font-mono-num text-[9.5px] text-white/80 mt-0.5">${profiles.sebas.initials} ${fmtScore(m.ratingSebas)} · ${profiles.raquel.initials} ${fmtScore(m.ratingRaquel)}</div>`;
    }
  }

  return `
    <article class="movie-gallery-card btn-tap ${double5 ? 'is-perfect' : ''}" data-action="open-movie-detail" data-id="${esc(m.id)}" role="button" tabindex="0">
      <div class="movie-poster-box">
        ${m.posterUrl ? `<img src="${esc(m.posterUrl)}" alt="${esc(m.title)}" loading="lazy" />` : renderMoviePosterFallbackHtml(m, false)}
        <div class="movie-backdrop-grad"></div>
        ${topBadge}
        <div class="absolute bottom-2 left-2 right-2">
          <div class="font-display text-xs font-extrabold text-white line-clamp-2 leading-tight">${esc(m.title)}</div>
          ${subLine}
        </div>
      </div>
    </article>
  `;
}

function openCatalogSortModal() {
  const opts = [
    { id: 'recent',      l: 'Recientes / Prioridad',   d: 'Por fecha de visionado (y Próximas arriba en Por ver)' },
    { id: 'avg_desc',    l: 'Mejor nota media',        d: 'Del 5.0 hacia abajo' },
    { id: 'sebas_desc',  l: `Favoritas de ${profiles.sebas.name}`,  d: `Ordenadas por la nota de ${profiles.sebas.name}` },
    { id: 'raquel_desc', l: `Favoritas de ${profiles.raquel.name}`, d: `Ordenadas por la nota de ${profiles.raquel.name}` },
    { id: 'diff_desc',   l: 'Mayor polémica (Δ)',      d: 'Donde más discrepáis en la nota' },
    { id: 'runtime_asc', l: 'Más cortas primero',      d: 'Útil para elegir una peli rápida en Por ver' },
    { id: 'az',          l: 'Alfabético (A–Z)',        d: 'Por título' },
  ];
  openModal({
    title: 'Ordenar Cartelera',
    bodyHtml: `
      <div class="space-y-1.5">
        ${opts.map((o) => `
          <button type="button" data-pick-sort="${o.id}"
            class="btn-tap w-full p-3 rounded-xl border text-left flex items-center justify-between gap-2 ${uiState.catalogSort === o.id ? 'bg-surfaceAlt' : 'bg-white'}"
            style="${uiState.catalogSort === o.id ? 'border-color:var(--accent);' : ''}">
            <div>
              <div class="font-display text-xs sm:text-sm font-bold text-ink">${esc(o.l)}</div>
              <div class="text-[10.5px] text-inkMuted">${esc(o.d)}</div>
            </div>
            ${uiState.catalogSort === o.id ? `<span class="text-crimson font-extrabold">✓</span>` : ''}
          </button>
        `).join('')}
      </div>
    `,
    actions: [{ label: 'Cerrar' }],
  });

  document.getElementById('modal-body').onclick = (e) => {
    const btn = e.target.closest('[data-pick-sort]');
    if (!btn) return;
    uiState.catalogSort = btn.dataset.pickSort;
    closeModal();
    renderCatalogTab();
  };
}

// =========================================================================
// BLOQUE TMDB EN VIVO DENTRO DE LA FICHA (PROVIDERS ES + TRÁILER + RECS)
// =========================================================================
function buildLiveTmdbSectionHtml(movie, details) {
  if (!details) return '';
  const providers = details.providersES || { link: '', flatrate: [], rent: [], buy: [] };
  const hasFlat = Array.isArray(providers.flatrate) && providers.flatrate.length > 0;
  const hasRentBuy = (Array.isArray(providers.rent) && providers.rent.length > 0) || (Array.isArray(providers.buy) && providers.buy.length > 0);
  const rentBuyMerged = [];
  const seenRb = new Set();
  [...(providers.rent || []), ...(providers.buy || [])].forEach((p) => {
    if (!p || seenRb.has(p.name)) return;
    seenRb.add(p.name);
    rentBuyMerged.push(p);
  });

  const trailerUrl = details.trailerUrl || movie.meta?.trailerUrl || '';
  const vs = getMovieVoteState(movie);
  const showRecs = movie.status === 'watched' && !vs.isHiddenForMe && (movie.ratingAvg || 0) >= 4.5 && Array.isArray(details.recommendations) && details.recommendations.length > 0;

  const techBits = [
    details.director ? `${isTvItem(movie) ? 'Creada por' : 'Dir.'} ${details.director}` : '',
    details.studio || '',
    details.tmdbVote ? `TMDB ${(details.tmdbVote / 2).toFixed(1)}/5` : '',
  ].filter(Boolean);
  const colObj = details.collection || movie.meta?.collection || null;

  const renderProviderPills = (list) => list.slice(0, 6).map((p) => `
    <span class="provider-pill" title="${esc(p.name)}">
      ${p.logoUrl ? `<img src="${esc(p.logoUrl)}" alt="${esc(p.name)}" class="w-5 h-5 rounded-md object-cover shrink-0" />` : ''}
      <span class="truncate" style="max-width:96px;">${esc(p.name)}</span>
    </span>
  `).join('');

  return `
    <div class="space-y-3 anim-in">
      <!-- Tráiler + Ficha técnica -->
      ${(trailerUrl || techBits.length > 0) ? `
        <div class="card-pro p-3 space-y-2">
          ${trailerUrl ? `
            <a href="${esc(trailerUrl)}" target="_blank" rel="noopener noreferrer"
              class="btn-tap btn-primary-pro w-full py-2.5 px-3.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5">
              <span>▶ Ver tráiler oficial (YouTube)</span>
            </a>
          ` : ''}
          ${techBits.length > 0 ? `
            <div class="font-mono-num text-[10.5px] text-inkMuted leading-relaxed">${esc(techBits.join(' · '))}</div>
          ` : ''}
          ${colObj && colObj.id ? `
            <button type="button" data-qv-saga-id="${colObj.id}" data-qv-saga-name="${esc(cleanSagaName(colObj.name || 'Saga'))}"
              class="btn-tap w-full p-2 rounded-xl bg-surfaceAlt border flex items-center justify-between gap-2 text-left">
              <div class="min-w-0">
                <div class="font-mono-num text-[9.5px] font-bold uppercase tracking-wider text-gold">Saga / Colección</div>
                <div class="font-display text-xs font-extrabold text-ink truncate">${esc(cleanSagaName(colObj.name))}</div>
              </div>
              <span class="font-mono-num text-[10.5px] font-extrabold text-crimson shrink-0">Ver saga →</span>
            </button>
          ` : ''}
        </div>
      ` : ''}

      <!-- Dónde ver en España -->
      <div class="card-pro p-3 space-y-2">
        <div class="flex items-center justify-between gap-2">
          <span class="font-mono-num text-[10px] font-bold uppercase tracking-wider text-inkMuted">Dónde ver en España</span>
          ${providers.link ? `<a href="${esc(providers.link)}" target="_blank" rel="noopener noreferrer" class="font-mono-num text-[10px] font-bold text-crimson">JustWatch →</a>` : ''}
        </div>
        ${hasFlat ? `
          <div class="space-y-1">
            <div class="text-[10.5px] font-bold text-inkMuted">En suscripción</div>
            <div class="flex flex-wrap gap-1.5">${renderProviderPills(providers.flatrate)}</div>
          </div>
        ` : ''}
        ${hasRentBuy ? `
          <div class="space-y-1 ${hasFlat ? 'pt-1 border-t' : ''}">
            <div class="text-[10.5px] font-bold text-inkMuted">Alquiler o compra</div>
            <div class="flex flex-wrap gap-1.5">${renderProviderPills(rentBuyMerged.slice(0, 5))}</div>
          </div>
        ` : ''}
        ${(!hasFlat && !hasRentBuy) ? `
          <div class="text-[11px] text-inkMuted">${isUpcomingRelease(movie) ? 'Todavía no estrenada en plataformas.' : 'No disponible en streaming en España ahora mismo.'}</div>
        ` : ''}
      </div>

      <!-- Recomendaciones 1-toque para 4.5+ -->
      ${showRecs ? `
        <div class="card-pro p-3 space-y-2">
          <div class="flex items-center justify-between gap-2">
            <span class="font-display text-xs font-extrabold text-ink">Porque os encantó (${fmtScore(movie.ratingAvg)})</span>
            <span class="font-mono-num text-[9.5px] text-inkMuted">TMDB</span>
          </div>
          <div class="flex gap-2 overflow-x-auto no-scrollbar pb-1">
            ${details.recommendations.map((rec, rIdx) => {
              const already = movies.some((x) => (rec.tmdbId && x.tmdbId === rec.tmdbId && isTvItem(x) === (rec.mediaType === 'tv')) || normStr(x.title) === normStr(rec.title));
              return `
                <div class="rec-mini-card shrink-0">
                  <div class="w-full overflow-hidden rounded-lg border" style="aspect-ratio:2/3; background:#141215;">
                    ${rec.posterUrl
                      ? `<img src="${esc(rec.posterUrl)}" alt="${esc(rec.title)}" loading="lazy" class="w-full h-full object-cover" />`
                      : renderMoviePosterFallbackHtml({ title: rec.title }, true)}
                  </div>
                  <div class="font-display text-[10.5px] font-extrabold text-ink line-clamp-2 leading-tight mt-1" style="min-height:26px;">${esc(rec.title)}</div>
                  <button type="button" data-qv-rec="${rIdx}" ${already ? 'disabled' : ''}
                    class="btn-tap w-full mt-1 py-1 rounded-lg font-mono-num text-[10px] font-extrabold ${already ? 'btn-secondary-pro opacity-65' : 'btn-gold-pro'}">
                    ${already ? '✓ Ya está' : '+ Por ver'}
                  </button>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      ` : ''}
    </div>
  `;
}

// =========================================================================
// MODAL CAMBIAR PORTADA / CAMBIAR FICHA TMDB (CONSERVA NOTAS Y FECHAS)
// =========================================================================
function openTmdbMediaManagerModal(movieId) {
  const m = movies.find((x) => x.id === movieId);
  if (!m) return;

  let tab = m.tmdbId ? 'images' : 'match'; // 'images' | 'match'
  let imgKind = 'backdrops'; // 'backdrops' | 'posters'
  let imagesData = null;
  let imagesLoading = Boolean(m.tmdbId);
  let searchQ = m.title;
  let searchType = 'multi';
  let searchResults = [];
  let searchLoading = false;
  let updateTitleToo = false;

  const loadImages = async () => {
    if (!m.tmdbId || !isTmdbReady()) { imagesLoading = false; renderModal(); return; }
    imagesLoading = true;
    renderModal();
    try {
      imagesData = await fetchTmdbImages(m.tmdbId, isTvItem(m) ? 'tv' : 'movie');
    } catch (e) {
      imagesData = { backdrops: [], posters: [] };
    }
    imagesLoading = false;
    renderModal();
  };

  const runSearch = async () => {
    const q = (searchQ || '').trim();
    if (!q || !isTmdbReady()) return;
    searchLoading = true;
    renderModal();
    try {
      searchResults = await searchTmdbMovies(q, searchType);
    } catch (e) {
      searchResults = [];
      showToast(e.message || 'Error buscando en TMDB', 'danger');
    }
    searchLoading = false;
    renderModal();
  };

  const renderModal = () => {
    const curM = movies.find((x) => x.id === movieId) || m;
    let bodyInner = '';

    if (tab === 'images') {
      const urls = imagesData ? (imgKind === 'posters' ? imagesData.posters : imagesData.backdrops) : [];
      const curSelected = imgKind === 'posters' ? curM.posterUrl : curM.backdropUrl;
      bodyInner = `
        <div class="space-y-3">
          <div class="flex items-center justify-between gap-2">
            <div class="seg-rail grid-cols-2 flex-1">
              <button type="button" data-tm="img-kind" data-val="backdrops" class="seg-tab btn-tap ${imgKind === 'backdrops' ? 'is-active' : ''}" style="height:28px; font-size:11px;">Portada 16:9</button>
              <button type="button" data-tm="img-kind" data-val="posters" class="seg-tab btn-tap ${imgKind === 'posters' ? 'is-active' : ''}" style="height:28px; font-size:11px;">Póster 2:3</button>
            </div>
          </div>

          ${!curM.tmdbId ? `
            <div class="card-pro p-4 text-center space-y-2">
              <p class="text-xs text-inkMuted">Esta entrada aún no está vinculada a TMDB.</p>
              <button type="button" data-tm="tab" data-val="match" class="btn-tap btn-primary-pro px-4 py-2 rounded-xl text-xs font-bold">Buscar en TMDB →</button>
            </div>
          ` : (imagesLoading ? `
            <div class="p-6 text-center text-xs text-inkMuted">Cargando galería de fotogramas de TMDB...</div>
          ` : (urls.length > 0 ? `
            <div class="grid ${imgKind === 'posters' ? 'grid-cols-3' : 'grid-cols-2'} gap-2">
              ${urls.map((u, i) => `
                <button type="button" data-tm="pick-img" data-idx="${i}"
                  class="btn-tap rounded-xl overflow-hidden border relative"
                  style="aspect-ratio:${imgKind === 'posters' ? '2/3' : '16/9'}; ${u === curSelected ? 'border-color:var(--gold); box-shadow:0 0 0 2px var(--gold);' : ''}">
                  <img src="${esc(u)}" alt="" loading="lazy" class="w-full h-full object-cover" />
                  ${u === curSelected ? `<span class="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-md font-mono-num text-[9px] font-extrabold text-white" style="background:var(--gold);">Actual</span>` : ''}
                </button>
              `).join('')}
            </div>
          ` : `<div class="p-4 text-center text-xs text-inkMuted">No se encontraron imágenes alternativas en TMDB.</div>`))}
        </div>
      `;
    } else {
      bodyInner = `
        <div class="space-y-3">
          <div class="flex items-center gap-1.5">
            <input id="tm-search-input" type="text" value="${esc(searchQ)}" placeholder="Buscar película o serie..."
              class="flex-1 h-10 input-pro rounded-xl px-3 text-xs font-bold" />
            <button type="button" data-tm="do-search" class="btn-tap btn-primary-pro h-10 px-3.5 rounded-xl text-xs font-extrabold shrink-0">Buscar</button>
          </div>
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-1.5">
              ${[{ id: 'multi', l: 'Todo' }, { id: 'movie', l: 'Pelis' }, { id: 'tv', l: 'Series' }].map((o) => `
                <button type="button" data-tm="search-type" data-val="${o.id}" class="btn-tap chip-pill ${searchType === o.id ? 'is-active' : ''}" style="height:26px; font-size:10.5px;">${o.l}</button>
              `).join('')}
            </div>
            <label class="inline-flex items-center gap-1.5 text-[11px] font-semibold text-inkMuted cursor-pointer">
              <input id="tm-update-title" type="checkbox" ${updateTitleToo ? 'checked' : ''} />
              <span>Cambiar también título</span>
            </label>
          </div>

          <p class="text-[11px] text-inkMuted">Conserva intactas vuestras notas, fecha, lugar y comentarios.</p>

          ${searchLoading ? `<div class="p-4 text-center text-xs text-inkMuted">Buscando en TMDB...</div>` : ''}
          ${searchResults.length > 0 ? `
            <div class="tmdb-dropdown">
              ${searchResults.map((it, idx) => `
                <button type="button" data-tm="pick-match" data-idx="${idx}" class="tmdb-result-row btn-tap">
                  <div class="w-9 rounded-lg overflow-hidden shrink-0 border" style="aspect-ratio:2/3; background:#141215;">
                    ${it.posterUrl ? `<img src="${esc(it.posterUrl)}" alt="" class="w-full h-full object-cover" />` : renderMoviePosterFallbackHtml({ title: it.title }, true)}
                  </div>
                  <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-1.5 min-w-0">
                      <span class="media-type-pill ${it.mediaType === 'tv' ? 'is-tv' : 'is-movie'} shrink-0">${it.mediaType === 'tv' ? 'SERIE' : 'PELI'}</span>
                      <div class="font-display text-xs font-extrabold text-ink truncate">${esc(it.title)}</div>
                    </div>
                    <div class="font-mono-num text-[10px] text-inkMuted truncate mt-0.5">${it.year || '—'}${it.genres?.length ? ` · ${it.genres.slice(0, 2).join(', ')}` : ''}</div>
                  </div>
                  <span class="font-mono-num text-[10px] font-bold text-crimson shrink-0">Vincular →</span>
                </button>
              `).join('')}
            </div>
          ` : ''}
        </div>
      `;
    }

    openModal({
      title: 'Portada y ficha TMDB',
      subtitle: curM.title,
      bodyHtml: `
        <div class="space-y-3">
          <div class="seg-rail grid-cols-2">
            <button type="button" data-tm="tab" data-val="images" class="seg-tab is-crimson btn-tap ${tab === 'images' ? 'is-active' : ''}">🖼 Cambiar portada</button>
            <button type="button" data-tm="tab" data-val="match" class="seg-tab is-crimson btn-tap ${tab === 'match' ? 'is-active' : ''}">🔎 Cambiar ficha</button>
          </div>
          ${bodyInner}
        </div>
      `,
      actions: [{ label: 'Cerrar' }],
    });

    const inp = document.getElementById('tm-search-input');
    if (inp) {
      inp.addEventListener('input', (e) => { searchQ = e.target.value; });
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') runSearch(); });
    }
    const chk = document.getElementById('tm-update-title');
    if (chk) chk.addEventListener('change', (e) => { updateTitleToo = e.target.checked; });

    document.getElementById('modal-body').onclick = async (e) => {
      const btn = e.target.closest('[data-tm]');
      if (!btn) return;
      const act = btn.dataset.tm;
      if (act === 'tab') {
        tab = btn.dataset.val;
        if (tab === 'images' && !imagesData && curM.tmdbId) loadImages();
        else if (tab === 'match' && searchResults.length === 0) runSearch();
        else renderModal();
      } else if (act === 'img-kind') {
        imgKind = btn.dataset.val;
        renderModal();
      } else if (act === 'search-type') {
        searchType = btn.dataset.val;
        runSearch();
      } else if (act === 'do-search') {
        runSearch();
      } else if (act === 'pick-img') {
        const list = imgKind === 'posters' ? (imagesData?.posters || []) : (imagesData?.backdrops || []);
        const pickedUrl = list[Number(btn.dataset.idx)];
        if (!pickedUrl) return;
        const nextRec = {
          ...curM,
          backdropUrl: imgKind === 'backdrops' ? pickedUrl : curM.backdropUrl,
          posterUrl: imgKind === 'posters' ? pickedUrl : curM.posterUrl,
        };
        await persistSingleMovieRecord(nextRec);
        renderActiveTab();
        showToast(imgKind === 'posters' ? 'Póster actualizado' : 'Portada 16:9 actualizada', 'success');
        renderModal();
      } else if (act === 'pick-match') {
        const picked = searchResults[Number(btn.dataset.idx)];
        if (!picked) return;
        showToast('Actualizando ficha TMDB...', 'neutral');
        let full = picked;
        try {
          const det = await fetchTmdbMovieDetails(picked.tmdbId, picked.mediaType, { force: true });
          if (det) full = det;
        } catch (err) {}
        const updated = mergeTmdbDetailsIntoMovie(curM, full, { overwriteVisuals: true, overwriteTitle: updateTitleToo });
        await persistSingleMovieRecord(updated);
        renderActiveTab();
        showToast(`Ficha vinculada a «${full.title || picked.title}»`, 'success');
        openMovieDetailModal(updated.id);
      }
    };
  };

  if (tab === 'images') loadImages();
  else runSearch();
}

// =========================================================================
// FICHA DE PELÍCULA / SERIE (VOTO RÁPIDO + PROGRESO TV + TMDB EN VIVO)
// =========================================================================
function openMovieDetailModal(movieId, { justSaved = false, justRevealed = false } = {}) {
  const m = movies.find((x) => x.id === movieId);
  if (!m) return;

  let qvScore = null;
  let liveTmdbDetails = null;
  let liveTmdbRequested = false;

  const renderDetailContent = () => {
    const curM = movies.find((x) => x.id === movieId) || m;
    const isW = curM.status === 'watched';
    const isWatching = curM.status === 'watching';
    const isWatchlist = curM.status === 'watchlist';
    const isTv = isTvItem(curM);
    const curVs = getMovieVoteState(curM);
    const diff = getRatingDiff(curM);
    const heroImg = curM.backdropUrl || curM.posterUrl;

    const qvVoterKey = curVs.isHiddenForMe
      ? ((deviceUser === 'sebas' || deviceUser === 'raquel') ? deviceUser : curVs.missingVoter)
      : '';
    const qvProf = qvVoterKey ? profiles[qvVoterKey] : null;
    const otherVoterProf = curVs.singleVoter ? profiles[curVs.singleVoter] : null;

    const sPct = (!curVs.hideSebas && curM.ratingSebas !== null) ? Math.round((curM.ratingSebas / 5) * 100) : 0;
    const rPct = (!curVs.hideRaquel && curM.ratingRaquel !== null) ? Math.round((curM.ratingRaquel / 5) * 100) : 0;

    let scoresCardHtml = '';
    if (isW && curVs.isHiddenForMe && qvProf) {
      const hasQv = qvScore !== null;
      const qvPct = hasQv ? Math.round((qvScore / 5) * 100) : 0;
      scoresCardHtml = `
        <div class="space-y-2.5">
          <div class="blind-ticket is-locked flex items-center justify-between gap-2.5" style="padding:0.7rem 0.85rem;">
            <div class="flex items-center gap-2 min-w-0">
              ${renderAvatarHtml(curVs.singleVoter, 'w-7 h-7 text-[9.5px]')}
              <div class="min-w-0">
                <div class="font-display text-xs sm:text-sm font-extrabold text-ink">${esc(otherVoterProf.name)} ya puntuó</div>
                <div class="font-mono-num text-[10px] font-bold text-emerald">🔒 Oculta hasta que guardes tu nota</div>
              </div>
            </div>
            <span class="font-mono-num text-sm font-extrabold text-gold shrink-0">?.?</span>
          </div>

          <div class="rating-console ${hasQv ? 'is-scored' : ''}" style="--voter-col:${qvProf.color}; border-color:rgba(217,119,6,0.42);">
            <div id="qv-console-bar" class="rating-console-bar" style="width:${hasQv ? qvPct : 0}%; background:${qvProf.color};"></div>
            <div class="flex items-start justify-between gap-2.5">
              <div class="flex items-center gap-2.5 min-w-0">
                ${renderAvatarHtml(qvVoterKey, 'w-8 h-8 text-[10px]')}
                <div class="min-w-0">
                  <div class="font-display text-sm font-extrabold text-ink leading-tight">${esc(qvProf.name)}</div>
                  <div class="text-[10.5px] font-semibold text-gold mt-0.5">Puntúa para revelar ambas</div>
                </div>
              </div>
              <div class="flex flex-col items-end shrink-0">
                <div class="flex items-baseline gap-0.5">
                  <span id="qv-score-val" class="font-display text-[28px] font-extrabold tabular-nums leading-none"
                    style="color:${hasQv ? qvProf.color : 'var(--ink-muted)'};">
                    ${hasQv ? qvScore.toFixed(1) : '—'}
                  </span>
                  <span class="font-mono-num text-[11px] font-bold text-inkMuted">/5</span>
                </div>
                <div id="qv-verdict" class="rating-verdict-text is-${getScoreVerdict(qvScore).tone} mt-0.5">${esc(getScoreVerdict(qvScore).label)}</div>
              </div>
            </div>

            <div class="rating-stars-stage">
              <div class="flex items-center justify-center gap-1.5" id="qv-stars-wrap">
                ${renderHalfStarPickerHtml(qvVoterKey, qvScore, qvProf.color, 'qv-set-star', 'w-8 h-8')}
              </div>
            </div>

            <div class="space-y-1">
              <div class="precision-rail">
                <button type="button" data-qv-action="step" data-delta="-0.1" class="btn-tap precision-step-btn" aria-label="Bajar 0.1">−0.1</button>
                <div class="flex-1 min-w-0 flex flex-col justify-center">
                  <input id="qv-range-input" type="range" min="0" max="5" step="0.1" value="${hasQv ? qvScore : 0}"
                    class="cine-range-filled ${hasQv ? 'has-val' : ''}"
                    style="--slider-col:${qvProf.color}; --slider-pct:${qvPct}%;" />
                </div>
                <button type="button" data-qv-action="step" data-delta="0.1" class="btn-tap precision-step-btn" aria-label="Subir 0.1">+0.1</button>
              </div>
              <div class="precision-scale-ticks" aria-hidden="true">
                <span>0</span><span>1</span><span>2</span><span>3</span><span>4</span><span>5</span>
              </div>
            </div>

            <button type="button" data-qv-action="submit-reveal" ${!hasQv ? 'disabled' : ''}
              class="btn-tap btn-gold-pro w-full py-2.5 px-4 rounded-xl font-display text-sm font-extrabold inline-flex items-center justify-center gap-1.5 disabled:opacity-40">
              ${starSvg('star-ico')}
              <span>Guardar y revelar notas</span>
            </button>
          </div>

          <button type="button" data-qv-action="mark-solo"
            class="btn-tap w-full text-center text-[11px] font-semibold text-inkMuted py-1">
            ¿Solo la vio ${esc(otherVoterProf.name)}? Mostrar nota sin votar
          </button>
        </div>
      `;
    } else if (isW) {
      scoresCardHtml = `
        ${justRevealed ? `
          <div class="hero-cinema p-4 text-center space-y-2 anim-in">
            <div class="hero-top-rail"></div>
            <div class="font-mono-num text-[10px] font-bold uppercase tracking-widest text-amber-300">¡Notas reveladas!</div>
            <div class="flex items-center justify-center gap-6 pt-0.5">
              <div>
                <div class="text-[11px] font-bold text-white/75">${esc(profiles.sebas.name)}</div>
                <div class="font-display text-2xl font-extrabold text-white tabular-nums">${fmtScore(curM.ratingSebas)}</div>
              </div>
              <div class="px-3.5 py-2 rounded-2xl bg-white/10 border border-white/15">
                <div class="font-mono-num text-[9px] uppercase text-amber-200">Media</div>
                <div class="font-display text-2xl font-extrabold text-amber-300 tabular-nums leading-none mt-0.5">${starSvg('w-4 h-4')} ${fmtScore(curM.ratingAvg)}</div>
              </div>
              <div>
                <div class="text-[11px] font-bold text-white/75">${esc(profiles.raquel.name)}</div>
                <div class="font-display text-2xl font-extrabold text-white tabular-nums">${fmtScore(curM.ratingRaquel)}</div>
              </div>
            </div>
            ${diff !== null ? `<div class="font-mono-num text-[10.5px] text-white/75">${diff === 0 ? '¡Coincidencia exacta!' : `Diferencia Δ ${diff.toFixed(1)}`}</div>` : ''}
          </div>
        ` : ''}

        <div class="card-pro p-3.5 space-y-2.5">
          <div class="flex items-center justify-between">
            <span class="font-mono-num text-[10px] font-bold uppercase tracking-wider text-inkMuted">Vuestras notas</span>
            ${curVs.waitingOnOther
              ? `<span class="font-mono-num text-[10.5px] font-bold text-gold">⏳ Esperando a ${esc(profiles[curVs.missingVoter].name)}</span>`
              : (diff !== null ? `<span class="font-mono-num text-[10.5px] font-bold ${diff === 0 ? 'text-emerald' : diff >= 0.7 ? 'text-crimson' : 'text-inkMuted'}">${diff === 0 ? 'Acuerdo exacto' : `Diferencia Δ ${diff.toFixed(1)}`}</span>` : '')}
          </div>
          <div class="space-y-2">
            <div>
              <div class="flex items-center justify-between text-xs font-bold mb-1">
                <span class="inline-flex items-center gap-1.5">${renderAvatarHtml('sebas', 'w-5 h-5 text-[8.5px]')} ${esc(profiles.sebas.name)}</span>
                <span class="font-mono-num text-sm" style="color:${curM.ratingSebas !== null ? profiles.sebas.color : 'var(--ink-muted)'};">${fmtScore(curM.ratingSebas)}</span>
              </div>
              <div class="score-bar-track"><div class="score-bar-fill" style="width:${sPct}%; background:${profiles.sebas.color};"></div></div>
            </div>
            <div>
              <div class="flex items-center justify-between text-xs font-bold mb-1">
                <span class="inline-flex items-center gap-1.5">${renderAvatarHtml('raquel', 'w-5 h-5 text-[8.5px]')} ${esc(profiles.raquel.name)}</span>
                <span class="font-mono-num text-sm" style="color:${curM.ratingRaquel !== null ? profiles.raquel.color : 'var(--ink-muted)'};">${fmtScore(curM.ratingRaquel)}</span>
              </div>
              <div class="score-bar-track"><div class="score-bar-fill" style="width:${rPct}%; background:${profiles.raquel.color};"></div></div>
            </div>
          </div>
          ${curVs.waitingOnOther ? `
            <div class="pt-2 border-t flex items-center justify-between gap-2 text-[11px] text-inkMuted">
              <span>Tu nota está oculta en el móvil de ${esc(profiles[curVs.missingVoter].name)}.</span>
              <button type="button" data-qv-action="mark-solo" class="btn-tap font-bold text-crimson shrink-0">Vista en solitario</button>
            </div>
          ` : `
            <div class="pt-2 border-t flex items-center justify-between gap-2">
              <span class="font-mono-num text-[10.5px] text-inkMuted">
                ${getMovieViewCount(curM) > 1 ? `Vista ${getMovieViewCount(curM)} veces` : '¿La habéis vuelto a ver?'}
              </span>
              <button type="button" data-qv-action="open-rewatch"
                class="btn-tap btn-secondary-pro px-2.5 py-1 rounded-lg text-[11px] font-extrabold text-crimson">
                ↻ Registrar rewatch
              </button>
            </div>
          `}
        </div>
        ${(() => {
          const rws = getMovieRewatches(curM);
          if (rws.length === 0) return '';
          const prevAvg = rws[rws.length - 1]?.ratingAvg;
          const deltaAvg = (prevAvg !== null && prevAvg !== undefined && curM.ratingAvg !== null)
            ? Math.round((curM.ratingAvg - prevAvg) * 10) / 10
            : null;
          return `
            <div class="card-pro p-3 space-y-2">
              <div class="flex items-center justify-between gap-2">
                <span class="font-mono-num text-[10px] font-bold uppercase tracking-wider text-inkMuted">Historial de visionados (${rws.length + 1})</span>
                ${deltaAvg !== null && deltaAvg !== 0 ? `
                  <span class="font-mono-num text-[10.5px] font-extrabold ${deltaAvg > 0 ? 'text-emerald' : 'text-crimson'}">
                    ${deltaAvg > 0 ? `+${deltaAvg.toFixed(1)}` : deltaAvg.toFixed(1)} vs anterior
                  </span>
                ` : ''}
              </div>
              <div class="space-y-1.5">
                ${rws.map((rw, idx) => `
                  <div class="p-2 rounded-xl bg-surfaceAlt border flex items-center justify-between gap-2 text-[11px]">
                    <div class="min-w-0">
                      <span class="font-mono-num font-bold text-inkMuted">${idx + 1}ª vez · ${esc(formatDisplayDate(rw.dateWatched))}</span>
                      ${rw.place ? `<span class="text-inkMuted"> · ${esc(rw.place)}</span>` : ''}
                      ${rw.notes ? `<div class="italic text-inkMuted truncate mt-0.5">"${esc(rw.notes)}"</div>` : ''}
                    </div>
                    <span class="font-mono-num text-[11px] font-extrabold text-ink inline-flex items-center gap-1 shrink-0">${starSvg('w-3 h-3 text-gold')} ${fmtScore(rw.ratingAvg)}</span>
                  </div>
                `).join('')}
                <div class="p-2 rounded-xl bg-surfaceAlt border flex items-center justify-between gap-2 text-[11px]" style="border-color:rgba(217,119,6,0.38);">
                  <span class="font-mono-num font-bold text-ink">${rws.length + 1}ª vez (actual) · ${esc(formatDisplayDate(curM.dateWatched))}</span>
                  <span class="font-mono-num text-[11px] font-extrabold text-gold inline-flex items-center gap-1 shrink-0">${starSvg('w-3 h-3')} ${fmtScore(curM.ratingAvg)}</span>
                </div>
              </div>
            </div>
          `;
        })()}
      `;
    }

    // Bloque de progreso ligero para series en Viendo
    const tvControlHtml = (isTv && isWatching) ? `
      <div class="card-pro p-3.5 space-y-2.5" style="border-color:rgba(225,29,72,0.34);">
        <div class="flex items-center justify-between gap-2">
          <div>
            <div class="font-mono-num text-[10px] font-bold uppercase tracking-wider text-inkMuted">Progreso de serie</div>
            <div class="font-display text-lg font-extrabold text-crimson mt-0.5">${esc(formatTvProgress(curM))}</div>
          </div>
          <div class="flex items-center gap-1.5">
            <button type="button" data-qv-action="tv-prev-ep" class="btn-tap btn-secondary-pro w-8 h-8 rounded-lg font-bold">−</button>
            <button type="button" data-qv-action="tv-next-ep" class="btn-tap btn-primary-pro px-3 h-8 rounded-lg font-mono-num text-xs font-extrabold">+1 ep</button>
            <button type="button" data-qv-action="tv-next-season" class="btn-tap btn-secondary-pro px-2.5 h-8 rounded-lg font-mono-num text-[11px] font-bold">+Temp</button>
          </div>
        </div>
      </div>
    ` : '';

    // Toggle prioridad en Por ver
    const watchlistBarHtml = isWatchlist ? `
      <div class="card-pro p-3 flex items-center justify-between gap-2">
        <div class="min-w-0">
          <div class="text-xs font-extrabold text-ink">${curM.priority ? 'Marcada como Próxima' : 'Lista de Por ver'}</div>
          <div class="text-[10.5px] text-inkMuted truncate">${isUpcomingRelease(curM) ? `Estreno previsto: ${formatDisplayDate(curM.releaseDate)}` : 'Pincha la estrella para subirla arriba'}</div>
        </div>
        <button type="button" data-qv-action="toggle-priority"
          class="btn-tap chip-pill is-gold ${curM.priority ? 'is-active' : ''} shrink-0">
          ${curM.priority ? `${starSvg('star-ico')}<span>Próxima</span>` : `${starOutlineSvg('star-ico')}<span>Priorizar</span>`}
        </button>
      </div>
    ` : '';

    const statusPillCls = isW ? 'is-watched on-photo' : (isWatching ? 'is-watching on-photo' : 'is-watchlist on-photo');
    const statusPillTxt = isW ? (isTv ? '● Terminada' : '● Vista') : (isWatching ? '▶ Viendo' : '○ Por ver');

    const bodyHtml = `
      <div class="space-y-3.5">
        <div class="rounded-2xl overflow-hidden border relative" style="aspect-ratio:16/9; background:#141215;">
          ${heroImg ? `<img src="${esc(heroImg)}" alt="${esc(curM.title)}" class="w-full h-full object-cover" />` : renderMoviePosterFallbackHtml(curM, false)}
          <div class="movie-backdrop-grad"></div>
          <div class="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
            <span class="status-pill ${statusPillCls}">${statusPillTxt}</span>
            ${renderCardTopRightBadgeHtml(curM, curVs)}
          </div>
          <div class="absolute bottom-2.5 left-3 right-3">
            <div class="flex items-center gap-1.5">
              ${isTv ? `<span class="media-type-pill is-tv shrink-0">SERIE</span>` : ''}
              <h4 class="font-display text-lg font-extrabold text-white leading-tight truncate">${esc(curM.title)}</h4>
            </div>
            <div class="font-mono-num text-[10.5px] text-white/80 mt-0.5">
              ${[curM.year || '', isTv && curM.meta?.seasonsCount ? `${curM.meta.seasonsCount} temp.` : formatRuntime(curM.runtime), isW && curM.dateWatched ? formatDisplayDate(curM.dateWatched) : ''].filter(Boolean).join(' · ')}
            </div>
          </div>
        </div>

        ${(curM.genres && curM.genres.length > 0) ? `
          <div class="flex flex-wrap gap-1.5">
            ${curM.genres.map((g) => {
              const gc = getGenreColor(g);
              return `<span class="chip-pill" style="height:25px; font-size:10.5px; background:rgba(${gc.rgb}, 0.10); border-color:rgba(${gc.rgb}, 0.26); color:var(--ink);"><span class="w-1.5 h-1.5 rounded-full shrink-0" style="background:${gc.hex};"></span><span>${esc(g)}</span></span>`;
            }).join('')}
          </div>
        ` : ''}

        ${tvControlHtml}
        ${watchlistBarHtml}
        ${scoresCardHtml}

        ${(curM.place || curM.proposedBy || curM.notes) ? `
          <div class="card-pro p-3.5 space-y-1.5 text-xs">
            ${curM.place ? `<div><span class="text-inkMuted">Lugar:</span> <strong>${esc(curM.place)}</strong></div>` : ''}
            ${curM.proposedBy ? `<div><span class="text-inkMuted">Propuesta por:</span> <strong>${esc(curM.proposedBy)}</strong></div>` : ''}
            ${curM.notes ? `<p class="italic text-inkMuted pt-1">"${esc(curM.notes)}"</p>` : ''}
          </div>
        ` : ''}

        ${curM.overview ? `<div class="text-xs text-inkMuted leading-relaxed">${esc(curM.overview)}</div>` : ''}

        <!-- Sección TMDB en vivo (Dónde ver en España, Tráiler y Recomendaciones) -->
        <div id="detail-tmdb-live">
          ${liveTmdbDetails
            ? buildLiveTmdbSectionHtml(curM, liveTmdbDetails)
            : (curM.tmdbId && isTmdbReady()
              ? `<div class="p-3 rounded-xl bg-surfaceAlt border text-center font-mono-num text-[10.5px] text-inkMuted">Consultando plataformas en España y tráiler...</div>`
              : '')}
        </div>
      </div>
    `;

    const actions = isW
      ? (curVs.isHiddenForMe
        ? [{ label: 'Cerrar' }]
        : [
            {
              label: 'Portada / TMDB',
              className: 'btn-tap btn-secondary-pro px-3 py-2.5 rounded-xl text-xs font-bold',
              keepOpen: true,
              onClick: () => {
                pushCurrentModalToStack(() => openMovieDetailModal(curM.id));
                openTmdbMediaManagerModal(curM.id);
              },
            },
            {
              label: 'PNG',
              className: 'btn-tap btn-secondary-pro px-3 py-2.5 rounded-xl text-xs font-bold',
              keepOpen: true,
              onClick: () => {
                pushCurrentModalToStack(() => openMovieDetailModal(curM.id));
                ensureShareAndRun('openShareMoviePngModal', curM.id);
              },
            },
            {
              label: 'Editar',
              className: 'btn-tap btn-secondary-pro px-3 py-2.5 rounded-xl text-xs font-bold',
              onClick: () => startEditingMovie(curM.id),
            },
            {
              label: 'Listo',
              className: 'btn-tap btn-primary-pro px-4 py-2.5 rounded-xl text-xs font-bold',
            },
          ])
      : [
          {
            label: 'Portada / TMDB',
            className: 'btn-tap btn-secondary-pro px-3 py-2.5 rounded-xl text-xs font-bold',
            keepOpen: true,
            onClick: () => {
              pushCurrentModalToStack(() => openMovieDetailModal(curM.id));
              openTmdbMediaManagerModal(curM.id);
            },
          },
          {
            label: 'Editar',
            className: 'btn-tap btn-secondary-pro px-3 py-2.5 rounded-xl text-xs font-bold',
            onClick: () => startEditingMovie(curM.id),
          },
          isTv && isWatchlist
            ? {
                label: '▶ Empezar',
                className: 'btn-tap btn-primary-pro px-4 py-2.5 rounded-xl text-xs font-bold',
                keepOpen: true,
                onClick: async () => {
                  await persistSingleMovieRecord({ ...curM, status: 'watching', meta: { ...(curM.meta || {}), mediaType: 'tv', season: 1, episode: 1 } });
                  renderActiveTab();
                  showToast(`▶ «${curM.title}» en Viendo ahora`, 'success');
                  renderDetailContent();
                },
              }
            : {
                label: isWatching ? 'Terminar y puntuar →' : 'Ya la vimos → Puntuar',
                className: 'btn-tap btn-primary-pro px-4 py-2.5 rounded-xl text-xs font-bold',
                onClick: () => startEditingMovie(curM.id, { forceWatched: true }),
              },
        ];

    openModal({
      title: justRevealed ? '¡Notas reveladas!' : (justSaved ? '¡Guardado!' : curM.title),
      subtitle: isW ? (curVs.isHiddenForMe ? 'Voto oculto activo' : (isTv ? 'Serie terminada' : 'Ficha de visionado')) : (isWatching ? 'Viendo ahora' : 'En lista de Por ver'),
      bodyHtml,
      actions,
    });

    // Disparar consulta en vivo a TMDB una sola vez por apertura
    if (!liveTmdbRequested && curM.tmdbId && isTmdbReady()) {
      liveTmdbRequested = true;
      fetchTmdbMovieDetails(curM.tmdbId, isTv ? 'tv' : 'movie')
        .then((det) => {
          if (!det) return;
          liveTmdbDetails = det;
          const slot = document.getElementById('detail-tmdb-live');
          if (slot) slot.innerHTML = buildLiveTmdbSectionHtml(curM, det);
        })
        .catch(() => {
          const slot = document.getElementById('detail-tmdb-live');
          if (slot) slot.innerHTML = '';
        });
    }

    const modalBody = document.getElementById('modal-body');
    const syncQuickVoteDom = () => {
      if (!qvProf) return;
      const valEl = document.getElementById('qv-score-val');
      const starsEl = document.getElementById('qv-stars-wrap');
      const rangeEl = document.getElementById('qv-range-input');
      const subBtn = modalBody.querySelector('[data-qv-action="submit-reveal"]');
      const hasV = qvScore !== null;
      if (valEl) {
        valEl.textContent = hasV ? qvScore.toFixed(1) : '—';
        valEl.style.color = hasV ? qvProf.color : 'var(--ink-muted)';
      }
      if (starsEl) starsEl.innerHTML = renderHalfStarPickerHtml(qvVoterKey, qvScore, qvProf.color, 'qv-set-star', 'w-8 h-8');
      const vEl = document.getElementById('qv-verdict');
      const vd = getScoreVerdict(qvScore);
      if (vEl) { vEl.textContent = vd.label; vEl.className = `rating-verdict-text is-${vd.tone} mt-0.5`; }
      const barEl = document.getElementById('qv-console-bar');
      if (barEl) barEl.style.width = `${hasV ? Math.round((qvScore / 5) * 100) : 0}%`;
      if (rangeEl) {
        rangeEl.value = hasV ? qvScore : 0;
        rangeEl.style.setProperty('--slider-pct', `${hasV ? Math.round((qvScore / 5) * 100) : 0}%`);
        rangeEl.classList.toggle('has-val', hasV);
      }
      if (subBtn) subBtn.disabled = !hasV;
    };

    const rangeEl = document.getElementById('qv-range-input');
    if (rangeEl) {
      rangeEl.addEventListener('input', (e) => {
        qvScore = clampRating(e.target.value);
        syncQuickVoteDom();
      });
    }

    modalBody.onclick = async (e) => {
      const starBtn = e.target.closest('[data-log-action="qv-set-star"]');
      if (starBtn) {
        qvScore = clampRating(starBtn.dataset.val);
        syncQuickVoteDom();
        return;
      }

      const sagaBtn = e.target.closest('[data-qv-saga-id]');
      if (sagaBtn) {
        const sId = Number(sagaBtn.dataset.qvSagaId);
        const sName = sagaBtn.dataset.qvSagaName || 'Saga';
        pushCurrentModalToStack(() => openMovieDetailModal(curM.id));
        openSagaDetailModal(sId, sName);
        return;
      }

      const recBtn = e.target.closest('[data-qv-rec]');
      if (recBtn && liveTmdbDetails?.recommendations) {
        const rec = liveTmdbDetails.recommendations[Number(recBtn.dataset.qvRec)];
        if (!rec) return;
        recBtn.disabled = true;
        recBtn.textContent = '...';
        await quickAddRecommendationToWatchlist(rec);
        recBtn.textContent = '✓ Ya está';
        recBtn.className = 'btn-tap w-full mt-1 py-1 rounded-lg font-mono-num text-[10px] font-extrabold btn-secondary-pro opacity-65';
        return;
      }

      const actBtn = e.target.closest('[data-qv-action]');
      if (!actBtn) return;
      const act = actBtn.dataset.qvAction;

      if (act === 'step') {
        const delta = Number(actBtn.dataset.delta) || 0;
        qvScore = clampRating((qvScore ?? 3.5) + delta);
        syncQuickVoteDom();
      } else if (act === 'submit-reveal') {
        if (qvScore === null || !qvVoterKey) return;
        actBtn.disabled = true;
        actBtn.textContent = 'Guardando y revelando...';
        const updatedRecord = {
          ...curM,
          ratingSebas: qvVoterKey === 'sebas' ? qvScore : curM.ratingSebas,
          ratingRaquel: qvVoterKey === 'raquel' ? qvScore : curM.ratingRaquel,
          soloMode: false,
        };
        updatedRecord.ratingAvg = computeAverageRating(updatedRecord.ratingSebas, updatedRecord.ratingRaquel);
        const saved = await persistSingleMovieRecord(updatedRecord);
        renderActiveTab();
        launchCelebrationSparkles();
        showToast(
          isDoubleFive(saved)
            ? `¡5.0 unánime en ${saved.title}!`
            : `¡Reveladas! Media ${fmtScore(saved.ratingAvg)}`,
          'gold'
        );
        openMovieDetailModal(saved.id, { justRevealed: true });
      } else if (act === 'open-rewatch') {
        pushCurrentModalToStack(() => openMovieDetailModal(curM.id));
        openRewatchModal(curM.id);
      } else if (act === 'mark-solo') {
        const saved = await persistSingleMovieRecord({ ...curM, soloMode: true });
        renderActiveTab();
        showToast('Marcada como vista en solitario', 'neutral');
        openMovieDetailModal(saved.id);
      } else if (act === 'toggle-priority') {
        const nextP = !curM.priority;
        const nextMeta = { ...(curM.meta || {}) };
        if (nextP) nextMeta.priority = true;
        else delete nextMeta.priority;
        await persistSingleMovieRecord({ ...curM, priority: nextP, meta: nextMeta }, { clearFields: nextP ? [] : ['priority'] });
        renderActiveTab();
        showToast(nextP ? 'Marcada como Próxima' : 'Quitada de Próximas', 'neutral');
        renderDetailContent();
      } else if (act === 'tv-next-ep' || act === 'tv-prev-ep' || act === 'tv-next-season') {
        const curS = Math.max(1, Number(curM.meta?.season || 1));
        const curE = Math.max(1, Number(curM.meta?.episode || 1));
        let nextS = curS;
        let nextE = curE;
        if (act === 'tv-next-ep') nextE = curE + 1;
        else if (act === 'tv-prev-ep') nextE = Math.max(1, curE - 1);
        else if (act === 'tv-next-season') { nextS = curS + 1; nextE = 1; }
        await persistSingleMovieRecord({ ...curM, meta: { ...(curM.meta || {}), mediaType: 'tv', season: nextS, episode: nextE } });
        renderActiveTab();
        renderDetailContent();
      }
    };
  };

  renderDetailContent();
}


// =========================================================================
// MODAL REWATCH (VOLVER A VER CONSERVANDO HISTORIAL ANTERIOR)
// =========================================================================
function openRewatchModal(movieId) {
  const m = movies.find((x) => x.id === movieId);
  if (!m) return;

  let rwDate = todayISO();
  let rwPlace = m.place || '';
  let rwNotes = '';
  let newSebas = m.ratingSebas;
  let newRaquel = m.ratingRaquel;
  const prevAvg = m.ratingAvg;

  const renderRw = () => {
    const curAvg = computeAverageRating(newSebas, newRaquel);
    const delta = (prevAvg !== null && curAvg !== null) ? Math.round((curAvg - prevAvg) * 10) / 10 : null;
    const renderMiniScore = (who) => {
      const p = profiles[who];
      const val = who === 'sebas' ? newSebas : newRaquel;
      const hasV = val !== null && val !== undefined;
      const numV = hasV ? Number(val) : 0;
      const pct = hasV ? Math.round((numV / 5) * 100) : 0;
      const oldV = who === 'sebas' ? m.ratingSebas : m.ratingRaquel;
      return `
        <div class="voter-box space-y-2" style="--voter-col:${p.color};">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2 min-w-0">
              ${renderAvatarHtml(who, 'w-6 h-6 text-[9.5px]')}
              <div class="min-w-0">
                <div class="font-display text-xs sm:text-sm font-extrabold text-ink truncate">${esc(p.name)}</div>
                ${oldV !== null ? `<div class="font-mono-num text-[9.5px] text-inkMuted">Antes: ${fmtScore(oldV)}</div>` : ''}
              </div>
            </div>
            <div class="score-stepper shrink-0">
              <button type="button" data-rw="step" data-who="${who}" data-delta="-0.1" class="btn-tap score-step-btn">−</button>
              <span id="rw-val-${who}" class="font-mono-num text-sm font-extrabold tabular-nums text-center min-w-[40px]" style="color:${hasV ? p.color : 'var(--ink-muted)'};">${hasV ? numV.toFixed(1) : '—'}</span>
              <button type="button" data-rw="step" data-who="${who}" data-delta="0.1" class="btn-tap score-step-btn">+</button>
            </div>
          </div>
          <div class="flex items-center gap-0.5" id="rw-stars-${who}">
            ${renderHalfStarPickerHtml(who, val, p.color, 'rw-star')}
          </div>
          <input type="range" min="0" max="5" step="0.1" value="${numV}" data-rw-slider="${who}"
            class="cine-range-filled ${hasV ? 'has-val' : ''}" style="--slider-col:${p.color}; --slider-pct:${pct}%;" />
        </div>
      `;
    };

    openModal({
      title: `Rewatch · ${m.title}`,
      subtitle: `Se guarda el visionado anterior (${formatDisplayDate(m.dateWatched)} · ${fmtScore(prevAvg)})`,
      bodyHtml: `
        <div class="space-y-3">
          <div class="p-3 rounded-xl bg-surfaceAlt border flex items-center justify-between gap-2 text-xs">
            <div>
              <div class="font-bold text-ink">Nueva media</div>
              <div class="font-mono-num text-[10.5px] text-inkMuted">Antes: ${fmtScore(prevAvg)}</div>
            </div>
            <div class="flex items-center gap-2">
              ${delta !== null && delta !== 0 ? `<span class="font-mono-num text-xs font-extrabold ${delta > 0 ? 'text-emerald' : 'text-crimson'}">${delta > 0 ? `+${delta.toFixed(1)}` : delta.toFixed(1)}</span>` : ''}
              <span id="rw-avg-badge" class="score-badge ${getScoreBadgeClass(curAvg)}">${starSvg('star-ico')} ${fmtScore(curAvg)}</span>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-2">
            <div>
              <label for="rw-date" class="block text-[11px] font-bold text-inkMuted mb-1">Fecha del rewatch</label>
              <input id="rw-date" type="date" value="${esc(rwDate)}" class="w-full input-pro rounded-xl px-3 py-2 text-xs font-mono font-bold" />
            </div>
            <div>
              <label for="rw-place" class="block text-[11px] font-bold text-inkMuted mb-1">Lugar</label>
              <input id="rw-place" type="text" maxlength="32" value="${esc(rwPlace)}" placeholder="Casa, Cine..." class="w-full input-pro rounded-xl px-3 py-2 text-xs font-semibold" />
            </div>
          </div>

          <div class="space-y-2">
            ${renderMiniScore('sebas')}
            ${renderMiniScore('raquel')}
          </div>

          <div>
            <label for="rw-notes" class="block text-[11px] font-bold text-inkMuted mb-1">Comentario nuevo (opcional)</label>
            <textarea id="rw-notes" rows="2" maxlength="200" placeholder="¿Envejeció bien? ¿Subió o bajó la nota?"
              class="w-full input-pro rounded-xl px-3 py-2 text-xs resize-none">${esc(rwNotes)}</textarea>
          </div>
        </div>
      `,
      actions: [
        { label: 'Cancelar' },
        {
          label: 'Guardar rewatch',
          className: 'btn-tap btn-primary-pro px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold',
          keepOpen: true,
          onClick: async () => {
            const prevEntry = {
              dateWatched: m.dateWatched || '',
              ratingSebas: m.ratingSebas,
              ratingRaquel: m.ratingRaquel,
              ratingAvg: m.ratingAvg,
              place: m.place || '',
              notes: m.notes || '',
            };
            const nextHistory = [...getMovieRewatches(m), prevEntry];
            const nextAvg = computeAverageRating(newSebas, newRaquel);
            const saved = await persistSingleMovieRecord({
              ...m,
              status: 'watched',
              dateWatched: rwDate || todayISO(),
              ratingSebas: newSebas,
              ratingRaquel: newRaquel,
              ratingAvg: nextAvg,
              place: rwPlace,
              notes: rwNotes || m.notes,
              meta: { ...(m.meta || {}), rewatches: nextHistory },
            });
            renderActiveTab();
            const dNow = (prevAvg !== null && saved.ratingAvg !== null) ? Math.round((saved.ratingAvg - prevAvg) * 10) / 10 : 0;
            showToast(`↻ Rewatch #${nextHistory.length + 1} guardado${dNow ? ` (${dNow > 0 ? `+${dNow.toFixed(1)}` : dNow.toFixed(1)})` : ''}`, 'gold');
            openMovieDetailModal(saved.id);
          },
        },
      ],
    });

    const mb = document.getElementById('modal-body');
    document.getElementById('rw-date')?.addEventListener('change', (e) => { rwDate = e.target.value || todayISO(); });
    document.getElementById('rw-place')?.addEventListener('input', (e) => { rwPlace = e.target.value; });
    document.getElementById('rw-notes')?.addEventListener('input', (e) => { rwNotes = e.target.value; });

    mb.querySelectorAll('[data-rw-slider]').forEach((sl) => {
      sl.addEventListener('input', (e) => {
        const who = e.target.dataset.rwSlider;
        const val = clampRating(e.target.value);
        if (who === 'sebas') newSebas = val;
        else newRaquel = val;
        const p = profiles[who];
        e.target.style.setProperty('--slider-pct', `${Math.round(((val || 0) / 5) * 100)}%`);
        e.target.classList.add('has-val');
        const vEl = document.getElementById(`rw-val-${who}`);
        if (vEl) { vEl.textContent = fmtScore(val); vEl.style.color = p.color; }
        const sEl = document.getElementById(`rw-stars-${who}`);
        if (sEl) sEl.innerHTML = renderHalfStarPickerHtml(who, val, p.color, 'rw-star');
        const bEl = document.getElementById('rw-avg-badge');
        const aNow = computeAverageRating(newSebas, newRaquel);
        if (bEl) {
          bEl.className = `score-badge ${getScoreBadgeClass(aNow)}`;
          bEl.innerHTML = `${starSvg('star-ico')} ${fmtScore(aNow)}`;
        }
      });
    });

    mb.onclick = (e) => {
      const starBtn = e.target.closest('[data-log-action="rw-star"]');
      if (starBtn) {
        const who = starBtn.dataset.who;
        const val = clampRating(starBtn.dataset.val);
        if (who === 'sebas') newSebas = val;
        else newRaquel = val;
        renderRw();
        return;
      }
      const btn = e.target.closest('[data-rw="step"]');
      if (!btn) return;
      const who = btn.dataset.who;
      const d = Number(btn.dataset.delta) || 0;
      if (who === 'sebas') newSebas = clampRating((newSebas ?? 3.5) + d);
      else newRaquel = clampRating((newRaquel ?? 3.5) + d);
      renderRw();
    };
  };

  renderRw();
}

// =========================================================================
// MODAL DE SAGA / COLECCIÓN (ENTREGAS VISTAS + FALTANTES CON + POR VER)
// =========================================================================
function openSagaDetailModal(collectionId, collectionName = 'Saga') {
  let colData = null;
  let loading = Boolean(collectionId && isTmdbReady());

  const findLocalMatch = (part) => {
    return movies.find((m) =>
      !isTvItem(m) && (
        (part.tmdbId && m.tmdbId === part.tmdbId)
        || normStr(m.title) === normStr(part.title)
      )
    );
  };

  const renderModal = () => {
    const localInSaga = movies.filter((m) => !isTvItem(m) && m.meta?.collection && Number(m.meta.collection.id) === Number(collectionId));
    const watchedInSaga = localInSaga.filter((m) => m.status === 'watched');
    const ratedInSaga = watchedInSaga.filter((m) => {
      const vs = getMovieVoteState(m);
      return m.ratingAvg !== null && !vs.isHiddenForMe && !vs.waitingOnOther;
    });
    const avgSaga = ratedInSaga.length > 0
      ? ratedInSaga.reduce((s, m) => s + m.ratingAvg, 0) / ratedInSaga.length
      : null;

    const parts = (colData && Array.isArray(colData.parts) && colData.parts.length > 0)
      ? colData.parts
      : localInSaga.map((m) => ({
          tmdbId: m.tmdbId,
          mediaType: 'movie',
          title: m.title,
          year: m.year,
          releaseDate: m.releaseDate,
          posterUrl: m.posterUrl,
          backdropUrl: m.backdropUrl,
          overview: m.overview,
        }));

    const seenCount = parts.filter((p) => {
      const lm = findLocalMatch(p);
      return lm && lm.status === 'watched';
    }).length;
    const totalParts = Math.max(parts.length, localInSaga.length);
    const pct = totalParts > 0 ? Math.round((seenCount / totalParts) * 100) : 0;

    openModal({
      title: cleanSagaName(colData?.name || collectionName),
      subtitle: `${seenCount} de ${totalParts} vistas${avgSaga !== null ? ` · Media ${avgSaga.toFixed(2)}` : ''}`,
      bodyHtml: `
        <div class="space-y-3">
          <div class="hero-cinema p-4 space-y-2.5">
            <div class="hero-top-rail"></div>
            <div class="flex items-center justify-between gap-2 relative z-10">
              <div>
                <div class="font-mono-num text-[9.5px] font-bold uppercase tracking-widest text-amber-300">Progreso de saga</div>
                <div class="font-display text-lg font-extrabold text-white mt-0.5">${seenCount} / ${totalParts} entregas</div>
              </div>
              ${avgSaga !== null ? `<span class="score-badge is-50">${starSvg('star-ico')} ${avgSaga.toFixed(2)}</span>` : ''}
            </div>
            <div class="score-bar-track relative z-10" style="height:8px; background:rgba(255,255,255,0.16);">
              <div class="score-bar-fill" style="width:${pct}%; background:linear-gradient(90deg,#F59E0B,#34D399);"></div>
            </div>
          </div>

          ${loading ? `<div class="p-3 text-center text-xs text-inkMuted">Cargando todas las entregas desde TMDB...</div>` : ''}

          <div class="space-y-2">
            ${parts.map((part, idx) => {
              const lm = findLocalMatch(part);
              const isW = lm && lm.status === 'watched';
              const isWL = lm && lm.status === 'watchlist';
              const vs = lm ? getMovieVoteState(lm) : null;
              const upLbl = !isW ? getUpcomingCountdownLabel(part) : '';
              return `
                <div class="p-2.5 rounded-xl bg-surfaceAlt border flex items-center gap-2.5">
                  <div class="w-10 rounded-lg overflow-hidden shrink-0 border" style="aspect-ratio:2/3; background:#141215;">
                    ${(lm?.posterUrl || part.posterUrl)
                      ? `<img src="${esc(lm?.posterUrl || part.posterUrl)}" alt="" loading="lazy" class="w-full h-full object-cover" />`
                      : renderMoviePosterFallbackHtml({ title: part.title }, true)}
                  </div>
                  <div class="min-w-0 flex-1">
                    <div class="font-display text-xs sm:text-sm font-extrabold text-ink truncate">${esc(lm?.title || part.title)}</div>
                    <div class="font-mono-num text-[10px] text-inkMuted mt-0.5">
                      ${part.year || lm?.year || 'Por anunciar'}${upLbl ? ` · Estreno ${esc(upLbl)}` : ''}
                    </div>
                  </div>
                  ${isW ? `
                    <button type="button" data-saga-open="${esc(lm.id)}" class="btn-tap score-badge ${vs.isHiddenForMe ? 'is-high' : getScoreBadgeClass(lm.ratingAvg)} shrink-0">
                      ${vs.isHiddenForMe ? `${UI_ICONS.lock} Votar` : `${starSvg('star-ico')} ${fmtScore(lm.ratingAvg)}`}
                    </button>
                  ` : (isWL ? `
                    <button type="button" data-saga-open="${esc(lm.id)}" class="btn-tap status-pill is-watchlist shrink-0">En Por ver</button>
                  ` : `
                    <button type="button" data-saga-add="${idx}" class="btn-tap btn-gold-pro px-2.5 py-1.5 rounded-lg font-mono-num text-[10.5px] font-extrabold shrink-0">
                      + Por ver
                    </button>
                  `)}
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `,
      actions: [{ label: 'Cerrar' }],
    });

    document.getElementById('modal-body').onclick = async (e) => {
      const openBtn = e.target.closest('[data-saga-open]');
      if (openBtn) {
        const id = openBtn.dataset.sagaOpen;
        pushCurrentModalToStack(() => openSagaDetailModal(collectionId, collectionName));
        openMovieDetailModal(id);
        return;
      }
      const addBtn = e.target.closest('[data-saga-add]');
      if (addBtn) {
        const part = parts[Number(addBtn.dataset.sagaAdd)];
        if (!part) return;
        addBtn.disabled = true;
        addBtn.textContent = '...';
        await quickAddRecommendationToWatchlist(part);
        renderModal();
      }
    };
  };

  renderModal();
  if (loading) {
    fetchTmdbCollection(collectionId)
      .then((res) => {
        colData = res;
        loading = false;
        renderModal();
      })
      .catch(() => {
        loading = false;
        renderModal();
      });
  }
}

window.openSagaDetailModal = openSagaDetailModal;
window.openRewatchModal = openRewatchModal;
