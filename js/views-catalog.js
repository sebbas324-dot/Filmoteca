// =========================================================================
// FILMOTECA v1.2 — TAB 4: CARTELERA (CANDADO VOTO OCULTO + VOTO RÁPIDO EN FICHA)
// =========================================================================
function getAllUsedGenres() {
  const counts = {};
  movies.forEach((m) => (m.genres || []).forEach((g) => { counts[g] = (counts[g] || 0) + 1; }));
  return Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([g]) => g);
}

function renderCatalogTab() {
  const container = document.getElementById('view-catalog');
  if (!container) return;

  const watchedCnt = movies.filter((m) => m.status === 'watched').length;
  const watchlistCnt = movies.filter((m) => m.status === 'watchlist').length;
  const tab = uiState.catalogTab || 'watched';
  const viewMode = uiState.catalogView || 'gallery';
  const q = normStr(uiState.catalogSearch);
  const genre = uiState.catalogGenre || 'all';
  const sort = uiState.catalogSort || 'recent';

  let list = movies.filter((m) => {
    if (tab === 'watched' && m.status !== 'watched') return false;
    if (tab === 'watchlist' && m.status !== 'watchlist') return false;
    if (genre !== 'all' && !(m.genres || []).includes(genre)) return false;
    if (q) {
      const blob = normStr(`${m.title} ${m.notes} ${m.place} ${(m.genres || []).join(' ')} ${m.year || ''}`);
      if (!blob.includes(q)) return false;
    }
    return true;
  });

  // Ordenación a prueba de spoilers (las pelis ocultas no filtran su nota por posición)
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
  } else {
    list.sort((a, b) => movieSortDateKey(b).localeCompare(movieSortDateKey(a)));
  }

  const usedGenres = getAllUsedGenres();
  const sortLabels = {
    recent: 'Recientes',
    avg_desc: 'Mejor nota',
    sebas_desc: `Top ${profiles.sebas.name}`,
    raquel_desc: `Top ${profiles.raquel.name}`,
    diff_desc: 'Polémicas Δ',
    runtime_asc: 'Más cortas',
    az: 'A–Z',
  };

  const pendingMyVotes = movies.filter((m) => getMovieVoteState(m).needsMyVote);

  const cardsHtml = list.length > 0
    ? (viewMode === 'posters'
        ? `<div class="grid grid-cols-2 sm:grid-cols-3 gap-2.5">${list.map(renderCatalogPosterCard).join('')}</div>`
        : `<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">${list.map(renderCatalogGalleryCard).join('')}</div>`)
    : `
      <div class="card-pro border-dashed p-8 text-center space-y-2">
        <div class="font-display text-sm font-extrabold text-ink">Sin resultados en Cartelera</div>
        <p class="text-xs text-inkMuted">Prueba cambiando los filtros o añade una película nueva.</p>
      </div>
    `;

  container.innerHTML = `
    ${renderDevicePickerBannerHtml()}

    ${pendingMyVotes.length > 0 && tab !== 'watchlist' ? `
      <button type="button" data-action="open-movie-detail" data-id="${esc(pendingMyVotes[0].id)}"
        class="btn-tap w-full p-3 rounded-2xl text-left flex items-center justify-between gap-2.5 anim-in"
        style="background:linear-gradient(135deg, rgba(217,119,6,0.14), rgba(159,18,57,0.10)); border:1px solid rgba(217,119,6,0.38);">
        <div class="min-w-0">
          <div class="font-display text-xs sm:text-sm font-extrabold text-ink truncate">
            🔒 ${pendingMyVotes.length === 1 ? `Falta tu nota en «${pendingMyVotes[0].title}»` : `Tienes ${pendingMyVotes.length} películas esperando tu nota`}
          </div>
          <div class="text-[11px] text-inkMuted truncate">Toca para votar y revelar ambas puntuaciones</div>
        </div>
        <span class="btn-gold-pro px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold shrink-0">Votar →</span>
      </button>
    ` : ''}

    <div class="seg-rail grid-cols-3">
      <button type="button" data-cat-tab="watched" class="seg-tab is-crimson btn-tap ${tab === 'watched' ? 'is-active' : ''}">
        Vistas <span class="font-mono-num text-[10px] opacity-75">${watchedCnt}</span>
      </button>
      <button type="button" data-cat-tab="watchlist" class="seg-tab is-crimson btn-tap ${tab === 'watchlist' ? 'is-active' : ''}">
        Por ver <span class="font-mono-num text-[10px] opacity-75">${watchlistCnt}</span>
      </button>
      <button type="button" data-cat-tab="all" class="seg-tab is-crimson btn-tap ${tab === 'all' ? 'is-active' : ''}">
        Todas <span class="font-mono-num text-[10px] opacity-75">${movies.length}</span>
      </button>
    </div>

    <div class="flex items-center gap-1.5">
      <div class="relative flex-1 min-w-0">
        <svg class="w-4 h-4 text-inkMuted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
        <input id="catalog-search-input" type="search" value="${esc(uiState.catalogSearch)}" placeholder="Buscar película..."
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

    ${tab === 'watchlist' && watchlistCnt > 1 ? `
      <div class="hero-cinema p-3.5 flex items-center justify-between gap-3">
        <div class="hero-top-rail"></div>
        <div class="min-w-0 relative z-10">
          <div class="font-display text-sm font-extrabold text-white">¿No os decidís qué ver hoy?</div>
          <div class="text-[11px] text-white/75">${watchlistCnt} películas esperando en vuestra lista</div>
        </div>
        <button type="button" data-action="open-roulette" class="btn-tap btn-gold-pro px-3.5 py-2 rounded-xl text-xs font-extrabold shrink-0 relative z-10">
          Girar ruleta →
        </button>
      </div>
    ` : ''}

    ${usedGenres.length > 0 ? `
      <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        <button type="button" data-cat-genre="all" class="btn-tap chip-pill ${genre === 'all' ? 'is-active' : ''}">Todos los géneros</button>
        ${usedGenres.slice(0, 12).map((g) => `
          <button type="button" data-cat-genre="${esc(g)}" class="btn-tap chip-pill ${genre === g ? 'is-active' : ''}">${esc(g)}</button>
        `).join('')}
      </div>
    ` : ''}

    ${cardsHtml}
  `;

  const inp = document.getElementById('catalog-search-input');
  if (inp) {
    inp.addEventListener('input', (e) => {
      uiState.catalogSearch = e.target.value;
      renderCatalogTab();
      const inp2 = document.getElementById('catalog-search-input');
      if (inp2) { inp2.focus(); inp2.setSelectionRange(inp2.value.length, inp2.value.length); }
    });
  }
}

function renderCardTopRightBadgeHtml(m, vs) {
  if (m.status !== 'watched') return '';
  if (vs.isHiddenForMe) {
    return `<span class="score-badge on-photo is-locked-badge">🔒 ${vs.needsMyVote ? 'Falta tu nota' : 'Oculta'}</span>`;
  }
  if (vs.waitingOnOther) {
    const otherName = profiles[vs.missingVoter]?.name || '';
    return `<span class="score-badge on-photo is-waiting-badge">⏳ Falta ${esc(otherName)}</span>`;
  }
  if (m.ratingAvg !== null) {
    return `<span class="score-badge on-photo ${getScoreBadgeClass(m.ratingAvg)}"><span class="star-glyph">★</span> ${fmtScore(m.ratingAvg)}</span>`;
  }
  return '';
}

function renderDualScoreBarsHtml(m, vs, compact = false) {
  const sHidden = vs.hideSebas;
  const rHidden = vs.hideRaquel;
  const sPct = (!sHidden && m.ratingSebas !== null) ? Math.round((m.ratingSebas / 5) * 100) : 0;
  const rPct = (!rHidden && m.ratingRaquel !== null) ? Math.round((m.ratingRaquel / 5) * 100) : 0;
  const txtCls = compact ? 'text-[10px]' : 'text-[10.5px]';

  const sebasRight = sHidden
    ? `<span class="font-mono-num text-gold">🔒 Votado</span>`
    : (m.ratingSebas !== null
      ? `<span class="font-mono-num" style="color:${profiles.sebas.color};">${fmtScore(m.ratingSebas)}</span>`
      : `<span class="font-mono-num text-inkMuted">${vs.isBlindPending ? 'Pendiente' : '—'}</span>`);

  const raquelRight = rHidden
    ? `<span class="font-mono-num text-gold">🔒 Votado</span>`
    : (m.ratingRaquel !== null
      ? `<span class="font-mono-num" style="color:${profiles.raquel.color};">${fmtScore(m.ratingRaquel)}</span>`
      : `<span class="font-mono-num text-inkMuted">${vs.isBlindPending ? 'Pendiente' : '—'}</span>`);

  return `
    <div class="grid grid-cols-2 ${compact ? 'gap-2.5 pt-0.5' : 'gap-3'}">
      <div class="space-y-1">
        <div class="flex items-center justify-between ${txtCls} font-bold">
          <span class="text-inkMuted truncate">${esc(profiles.sebas.name)}</span>
          ${sebasRight}
        </div>
        <div class="score-bar-track">
          ${sHidden
            ? `<div class="score-bar-locked"></div>`
            : `<div class="score-bar-fill" style="width:${sPct}%; background:${profiles.sebas.color};"></div>`}
        </div>
      </div>
      <div class="space-y-1">
        <div class="flex items-center justify-between ${txtCls} font-bold">
          <span class="text-inkMuted truncate">${esc(profiles.raquel.name)}</span>
          ${raquelRight}
        </div>
        <div class="score-bar-track">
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
  const vs = getMovieVoteState(m);
  const imgUrl = m.backdropUrl || m.posterUrl;
  const double5 = isW && !vs.isHiddenForMe && isDoubleFive(m);

  return `
    <article class="movie-gallery-card btn-tap ${double5 ? 'is-perfect' : ''}" data-action="open-movie-detail" data-id="${esc(m.id)}" role="button" tabindex="0">
      <div class="movie-backdrop-box">
        ${imgUrl ? `<img src="${esc(imgUrl)}" alt="${esc(m.title)}" loading="lazy" />` : renderMoviePosterFallbackHtml(m, false)}
        <div class="movie-backdrop-grad"></div>
        <div class="absolute top-2 left-2 right-2 flex items-center justify-between gap-2">
          <span class="status-pill ${isW ? 'is-watched on-photo' : 'is-watchlist on-photo'}">
            ${isW ? '● Vista' : '○ Por ver'}
          </span>
          ${renderCardTopRightBadgeHtml(m, vs)}
        </div>
        <div class="absolute bottom-2 left-2 right-2">
          <h3 class="font-display text-base font-extrabold text-white leading-tight truncate">${esc(m.title)}</h3>
          <div class="font-mono-num text-[10px] text-white/75 truncate mt-0.5">
            ${[m.year || '', formatRuntime(m.runtime), isW && m.dateWatched ? formatDisplayDate(m.dateWatched) : (m.proposedBy ? `Prop. ${m.proposedBy}` : '')].filter(Boolean).join(' · ') || 'Filmoteca'}
          </div>
        </div>
      </div>

      <div class="p-3">
        ${isW ? renderDualScoreBarsHtml(m, vs, false) : `
          <div class="flex items-center justify-between gap-2">
            <span class="text-[11px] text-inkMuted truncate">${(m.genres && m.genres.length) ? esc(m.genres.slice(0, 2).join(' · ')) : 'En lista de pendientes'}</span>
            <button type="button" data-action="mark-watched" data-id="${esc(m.id)}"
              class="btn-tap px-2.5 py-1 rounded-lg text-[11px] font-extrabold text-white shrink-0" style="background:var(--accent);">
              Ya la vimos →
            </button>
          </div>
        `}
      </div>
    </article>
  `;
}

function renderCatalogPosterCard(m) {
  const isW = m.status === 'watched';
  const vs = getMovieVoteState(m);
  const double5 = isW && !vs.isHiddenForMe && isDoubleFive(m);

  let topBadge = `<span class="absolute top-2 left-2 status-pill is-watchlist on-photo">Por ver</span>`;
  let subLine = '';
  if (isW) {
    if (vs.isHiddenForMe) {
      topBadge = `<span class="absolute top-2 right-2 score-badge on-photo is-locked-badge">🔒 Votar</span>`;
      subLine = `<div class="font-mono-num text-[9.5px] text-amber-200 mt-0.5">🔒 Falta tu nota</div>`;
    } else if (vs.waitingOnOther) {
      const myVal = deviceUser === 'sebas' ? m.ratingSebas : m.ratingRaquel;
      topBadge = `<span class="absolute top-2 right-2 score-badge on-photo is-waiting-badge">⏳ ${profiles[vs.missingVoter].initials}</span>`;
      subLine = `<div class="font-mono-num text-[9.5px] text-white/80 mt-0.5">Tú ${fmtScore(myVal)} · Esperando</div>`;
    } else {
      topBadge = m.ratingAvg !== null
        ? `<span class="absolute top-2 right-2 score-badge on-photo ${getScoreBadgeClass(m.ratingAvg)}"><span class="star-glyph">★</span> ${fmtScore(m.ratingAvg)}</span>`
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
    { id: 'recent',      l: 'Más recientes',           d: 'Por fecha de visionado o incorporación' },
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
// FICHA DE PELÍCULA (CON VOTO RÁPIDO Y REVELACIÓN INTEGRADA)
// =========================================================================
function openMovieDetailModal(movieId, { justSaved = false, justRevealed = false } = {}) {
  const m = movies.find((x) => x.id === movieId);
  if (!m) return;

  const isW = m.status === 'watched';
  const vs = getMovieVoteState(m);
  const diff = getRatingDiff(m);
  const heroImg = m.backdropUrl || m.posterUrl;

  // Estado local para el voto rápido si la peli está oculta para este móvil
  let qvScore = null;
  const qvVoterKey = vs.isHiddenForMe
    ? ((deviceUser === 'sebas' || deviceUser === 'raquel') ? deviceUser : vs.missingVoter)
    : '';
  const qvProf = qvVoterKey ? profiles[qvVoterKey] : null;
  const otherVoterProf = vs.singleVoter ? profiles[vs.singleVoter] : null;

  const renderDetailContent = () => {
    const curM = movies.find((x) => x.id === movieId) || m;
    const curVs = getMovieVoteState(curM);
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

          <div class="voter-box space-y-2.5" style="--voter-col:${qvProf.color}; border-color:rgba(217,119,6,0.42);">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2 min-w-0">
                ${renderAvatarHtml(qvVoterKey, 'w-7 h-7 text-[10px]')}
                <div class="min-w-0">
                  <div class="font-display text-sm font-extrabold text-ink leading-tight">Tu nota (${esc(qvProf.name)})</div>
                  <div class="text-[10.5px] font-semibold text-gold">Puntúa para revelar ambas notas</div>
                </div>
              </div>
              <div class="score-stepper shrink-0">
                <button type="button" data-qv-action="step" data-delta="-0.1" class="btn-tap score-step-btn" aria-label="Bajar 0.1">−</button>
                <span id="qv-score-val" class="font-mono-num text-base font-extrabold tabular-nums text-center min-w-[40px]"
                  style="color:${hasQv ? qvProf.color : 'var(--ink-muted)'};">
                  ${hasQv ? qvScore.toFixed(1) : '—'}
                </span>
                <button type="button" data-qv-action="step" data-delta="0.1" class="btn-tap score-step-btn" aria-label="Subir 0.1">+</button>
              </div>
            </div>

            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-0.5" id="qv-stars-wrap">
                ${renderHalfStarPickerHtml(qvVoterKey, qvScore, qvProf.color, 'qv-set-star')}
              </div>
              <span class="font-mono-num text-[10px] text-inkMuted">0.5 ★ · 0.1 barra</span>
            </div>

            <input id="qv-range-input" type="range" min="0" max="5" step="0.1" value="${hasQv ? qvScore : 0}"
              class="cine-range-filled ${hasQv ? 'has-val' : ''}"
              style="--slider-col:${qvProf.color}; --slider-pct:${qvPct}%;" />

            <button type="button" data-qv-action="submit-reveal" ${!hasQv ? 'disabled' : ''}
              class="btn-tap btn-gold-pro w-full py-2.5 px-4 rounded-xl font-display text-sm font-extrabold disabled:opacity-40">
              ★ Guardar y revelar notas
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
            <div class="font-mono-num text-[10px] font-bold uppercase tracking-widest text-amber-300">★ ¡Notas reveladas!</div>
            <div class="flex items-center justify-center gap-6 pt-0.5">
              <div>
                <div class="text-[11px] font-bold text-white/75">${esc(profiles.sebas.name)}</div>
                <div class="font-display text-2xl font-extrabold text-white tabular-nums">${fmtScore(curM.ratingSebas)}</div>
              </div>
              <div class="px-3.5 py-2 rounded-2xl bg-white/10 border border-white/15">
                <div class="font-mono-num text-[9px] uppercase text-amber-200">Media</div>
                <div class="font-display text-2xl font-extrabold text-amber-300 tabular-nums leading-none mt-0.5"><span class="star-glyph text-base">★</span> ${fmtScore(curM.ratingAvg)}</div>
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
          ` : ''}
        </div>
      `;
    }

    const bodyHtml = `
      <div class="space-y-3.5">
        <div class="rounded-2xl overflow-hidden border relative" style="aspect-ratio:16/9; background:#141215;">
          ${heroImg ? `<img src="${esc(heroImg)}" alt="${esc(curM.title)}" class="w-full h-full object-cover" />` : renderMoviePosterFallbackHtml(curM, false)}
          <div class="movie-backdrop-grad"></div>
          <div class="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between">
            <span class="status-pill ${isW ? 'is-watched on-photo' : 'is-watchlist on-photo'}">${isW ? '● Vista' : '○ Por ver'}</span>
            ${renderCardTopRightBadgeHtml(curM, curVs)}
          </div>
          <div class="absolute bottom-2.5 left-3 right-3">
            <h4 class="font-display text-lg font-extrabold text-white leading-tight">${esc(curM.title)}</h4>
            <div class="font-mono-num text-[10.5px] text-white/80 mt-0.5">
              ${[curM.year || '', formatRuntime(curM.runtime), isW && curM.dateWatched ? formatDisplayDate(curM.dateWatched) : ''].filter(Boolean).join(' · ')}
            </div>
          </div>
        </div>

        ${(curM.genres && curM.genres.length > 0) ? `
          <div class="flex flex-wrap gap-1.5">
            ${curM.genres.map((g) => `<span class="chip-pill" style="height:24px; font-size:10.5px;">${esc(g)}</span>`).join('')}
          </div>
        ` : ''}

        ${scoresCardHtml}

        ${(curM.place || curM.proposedBy || curM.notes) ? `
          <div class="card-pro p-3.5 space-y-1.5 text-xs">
            ${curM.place ? `<div><span class="text-inkMuted">Lugar:</span> <strong>${esc(curM.place)}</strong></div>` : ''}
            ${curM.proposedBy ? `<div><span class="text-inkMuted">Propuesta por:</span> <strong>${esc(curM.proposedBy)}</strong></div>` : ''}
            ${curM.notes ? `<p class="italic text-inkMuted pt-1">"${esc(curM.notes)}"</p>` : ''}
          </div>
        ` : ''}

        ${curM.overview ? `<div class="text-xs text-inkMuted leading-relaxed">${esc(curM.overview)}</div>` : ''}
      </div>
    `;

    const actions = isW
      ? (curVs.isHiddenForMe
        ? [
            { label: 'Cerrar' },
          ]
        : [
            {
              label: 'Tarjeta PNG',
              className: 'btn-tap btn-secondary-pro px-3.5 py-2.5 rounded-xl text-xs font-bold',
              keepOpen: true,
              onClick: () => {
                pushCurrentModalToStack(() => openMovieDetailModal(curM.id));
                ensureShareAndRun('openShareMoviePngModal', curM.id);
              },
            },
            {
              label: 'Editar',
              className: 'btn-tap btn-secondary-pro px-3.5 py-2.5 rounded-xl text-xs font-bold',
              onClick: () => startEditingMovie(curM.id),
            },
            {
              label: 'Listo',
              className: 'btn-tap btn-primary-pro px-5 py-2.5 rounded-xl text-xs font-bold',
            },
          ])
      : [
          {
            label: 'Editar',
            className: 'btn-tap btn-secondary-pro px-3.5 py-2.5 rounded-xl text-xs font-bold',
            onClick: () => startEditingMovie(curM.id),
          },
          {
            label: 'Ya la vimos → Puntuar',
            className: 'btn-tap btn-primary-pro px-4 py-2.5 rounded-xl text-xs font-bold',
            onClick: () => startEditingMovie(curM.id, { forceWatched: true }),
          },
        ];

    openModal({
      title: justRevealed ? '¡Notas reveladas!' : (justSaved ? '¡Película guardada!' : curM.title),
      subtitle: isW ? (curVs.isHiddenForMe ? 'Voto oculto activo' : 'Ficha de visionado') : 'En lista de Por ver',
      bodyHtml,
      actions,
    });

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
      if (starsEl) starsEl.innerHTML = renderHalfStarPickerHtml(qvVoterKey, qvScore, qvProf.color, 'qv-set-star');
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
            ? `★ ¡5.0 unánime en ${saved.title}!`
            : `★ ¡Reveladas! Media ${fmtScore(saved.ratingAvg)}`,
          'gold'
        );
        openMovieDetailModal(saved.id, { justRevealed: true });
      } else if (act === 'mark-solo') {
        const saved = await persistSingleMovieRecord({ ...curM, soloMode: true });
        renderActiveTab();
        showToast('Marcada como vista en solitario', 'neutral');
        openMovieDetailModal(saved.id);
      }
    };
  };

  renderDetailContent();
}
