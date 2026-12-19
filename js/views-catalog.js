// =========================================================================
// FILMOTECA v1.0 — TAB 4: CARTELERA (GALERÍA 16:9, PÓSTERES, POR VER Y FICHA)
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

  if (sort === 'avg_desc') {
    list.sort((a, b) => ((b.ratingAvg ?? -1) - (a.ratingAvg ?? -1)) || a.title.localeCompare(b.title, 'es'));
  } else if (sort === 'sebas_desc') {
    list.sort((a, b) => ((b.ratingSebas ?? -1) - (a.ratingSebas ?? -1)) || a.title.localeCompare(b.title, 'es'));
  } else if (sort === 'raquel_desc') {
    list.sort((a, b) => ((b.ratingRaquel ?? -1) - (a.ratingRaquel ?? -1)) || a.title.localeCompare(b.title, 'es'));
  } else if (sort === 'diff_desc') {
    list.sort((a, b) => ((getRatingDiff(b) ?? -1) - (getRatingDiff(a) ?? -1)) || a.title.localeCompare(b.title, 'es'));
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
    <!-- Segmentado Vistas | Por ver | Todas -->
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

    <!-- Barra de búsqueda + Orden + Vista Galería/Pósteres -->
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
          <div class="text-[11px] text-white/70">${watchlistCnt} películas esperando en vuestra lista</div>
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

function renderCatalogGalleryCard(m) {
  const isW = m.status === 'watched';
  const imgUrl = m.backdropUrl || m.posterUrl;
  const double5 = isW && isDoubleFive(m);
  const sPct = m.ratingSebas !== null ? Math.round((m.ratingSebas / 5) * 100) : 0;
  const rPct = m.ratingRaquel !== null ? Math.round((m.ratingRaquel / 5) * 100) : 0;

  return `
    <article class="movie-gallery-card btn-tap ${double5 ? 'is-perfect' : ''}" data-action="open-movie-detail" data-id="${esc(m.id)}" role="button" tabindex="0">
      <div class="movie-backdrop-box">
        ${imgUrl ? `<img src="${esc(imgUrl)}" alt="${esc(m.title)}" loading="lazy" />` : renderMoviePosterFallbackHtml(m, false)}
        <div class="movie-backdrop-grad"></div>
        <div class="absolute top-2 left-2 right-2 flex items-center justify-between gap-2">
          <span class="status-pill ${isW ? 'is-watched on-photo' : 'is-watchlist on-photo'}">
            ${isW ? '● Vista' : '○ Por ver'}
          </span>
          ${isW && m.ratingAvg !== null ? `
            <span class="score-badge on-photo ${getScoreBadgeClass(m.ratingAvg)}">
              <span class="star-glyph">★</span> ${fmtScore(m.ratingAvg)}
            </span>
          ` : ''}
        </div>
        <div class="absolute bottom-2 left-2 right-2">
          <h3 class="font-display text-base font-extrabold text-white leading-tight truncate">${esc(m.title)}</h3>
          <div class="font-mono-num text-[10px] text-white/75 truncate mt-0.5">
            ${[m.year || '', formatRuntime(m.runtime), isW && m.dateWatched ? formatDisplayDate(m.dateWatched) : (m.proposedBy ? `Prop. ${m.proposedBy}` : '')].filter(Boolean).join(' · ') || 'Filmoteca'}
          </div>
        </div>
      </div>

      <div class="p-3">
        ${isW ? `
          <div class="grid grid-cols-2 gap-3">
            <div class="space-y-1">
              <div class="flex items-center justify-between text-[10.5px] font-bold">
                <span class="text-inkMuted">${esc(profiles.sebas.name)}</span>
                <span class="font-mono-num" style="color:${profiles.sebas.color};">${fmtScore(m.ratingSebas)}</span>
              </div>
              <div class="score-bar-track"><div class="score-bar-fill" style="width:${sPct}%; background:${profiles.sebas.color};"></div></div>
            </div>
            <div class="space-y-1">
              <div class="flex items-center justify-between text-[10.5px] font-bold">
                <span class="text-inkMuted">${esc(profiles.raquel.name)}</span>
                <span class="font-mono-num" style="color:${profiles.raquel.color};">${fmtScore(m.ratingRaquel)}</span>
              </div>
              <div class="score-bar-track"><div class="score-bar-fill" style="width:${rPct}%; background:${profiles.raquel.color};"></div></div>
            </div>
          </div>
        ` : `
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
  const double5 = isW && isDoubleFive(m);
  return `
    <article class="movie-gallery-card btn-tap ${double5 ? 'is-perfect' : ''}" data-action="open-movie-detail" data-id="${esc(m.id)}" role="button" tabindex="0">
      <div class="movie-poster-box">
        ${m.posterUrl ? `<img src="${esc(m.posterUrl)}" alt="${esc(m.title)}" loading="lazy" />` : renderMoviePosterFallbackHtml(m, false)}
        <div class="movie-backdrop-grad"></div>
        ${isW && m.ratingAvg !== null ? `
          <span class="absolute top-2 right-2 score-badge on-photo ${getScoreBadgeClass(m.ratingAvg)}">
            <span class="star-glyph">★</span> ${fmtScore(m.ratingAvg)}
          </span>
        ` : `
          <span class="absolute top-2 left-2 status-pill is-watchlist on-photo">Por ver</span>
        `}
        <div class="absolute bottom-2 left-2 right-2">
          <div class="font-display text-xs font-extrabold text-white line-clamp-2 leading-tight">${esc(m.title)}</div>
          ${isW ? `
            <div class="font-mono-num text-[9.5px] text-white/80 mt-0.5">
              ${profiles.sebas.initials} ${fmtScore(m.ratingSebas)} · ${profiles.raquel.initials} ${fmtScore(m.ratingRaquel)}
            </div>
          ` : ''}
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

function openMovieDetailModal(movieId, { justSaved = false } = {}) {
  const m = movies.find((x) => x.id === movieId);
  if (!m) return;

  const isW = m.status === 'watched';
  const diff = getRatingDiff(m);
  const sPct = m.ratingSebas !== null ? Math.round((m.ratingSebas / 5) * 100) : 0;
  const rPct = m.ratingRaquel !== null ? Math.round((m.ratingRaquel / 5) * 100) : 0;
  const heroImg = m.backdropUrl || m.posterUrl;

  const bodyHtml = `
    <div class="space-y-3.5">
      <div class="rounded-2xl overflow-hidden border relative" style="aspect-ratio:16/9; background:#141215;">
        ${heroImg ? `<img src="${esc(heroImg)}" alt="${esc(m.title)}" class="w-full h-full object-cover" />` : renderMoviePosterFallbackHtml(m, false)}
        <div class="movie-backdrop-grad"></div>
        <div class="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between">
          <span class="status-pill ${isW ? 'is-watched on-photo' : 'is-watchlist on-photo'}">${isW ? '● Vista' : '○ Por ver'}</span>
          ${isW && m.ratingAvg !== null ? `<span class="score-badge on-photo ${getScoreBadgeClass(m.ratingAvg)}"><span class="star-glyph">★</span> ${fmtScore(m.ratingAvg)}</span>` : ''}
        </div>
        <div class="absolute bottom-2.5 left-3 right-3">
          <h4 class="font-display text-lg font-extrabold text-white leading-tight">${esc(m.title)}</h4>
          <div class="font-mono-num text-[10.5px] text-white/80 mt-0.5">
            ${[m.year || '', formatRuntime(m.runtime), isW && m.dateWatched ? formatDisplayDate(m.dateWatched) : ''].filter(Boolean).join(' · ')}
          </div>
        </div>
      </div>

      ${(m.genres && m.genres.length > 0) ? `
        <div class="flex flex-wrap gap-1.5">
          ${m.genres.map((g) => `<span class="chip-pill" style="height:24px; font-size:10.5px;">${esc(g)}</span>`).join('')}
        </div>
      ` : ''}

      ${isW ? `
        <div class="card-pro p-3.5 space-y-2.5">
          <div class="flex items-center justify-between">
            <span class="font-mono-num text-[10px] font-bold uppercase tracking-wider text-inkMuted">Vuestras notas</span>
            ${diff !== null ? `<span class="font-mono-num text-[10.5px] font-bold ${diff === 0 ? 'text-emerald' : diff >= 0.7 ? 'text-crimson' : 'text-inkMuted'}">${diff === 0 ? 'Acuerdo exacto' : `Diferencia Δ ${diff.toFixed(1)}`}</span>` : ''}
          </div>
          <div class="space-y-2">
            <div>
              <div class="flex items-center justify-between text-xs font-bold mb-1">
                <span class="inline-flex items-center gap-1.5">${renderAvatarHtml('sebas', 'w-5 h-5 text-[8.5px]')} ${esc(profiles.sebas.name)}</span>
                <span class="font-mono-num text-sm" style="color:${profiles.sebas.color};">${fmtScore(m.ratingSebas)}</span>
              </div>
              <div class="score-bar-track"><div class="score-bar-fill" style="width:${sPct}%; background:${profiles.sebas.color};"></div></div>
            </div>
            <div>
              <div class="flex items-center justify-between text-xs font-bold mb-1">
                <span class="inline-flex items-center gap-1.5">${renderAvatarHtml('raquel', 'w-5 h-5 text-[8.5px]')} ${esc(profiles.raquel.name)}</span>
                <span class="font-mono-num text-sm" style="color:${profiles.raquel.color};">${fmtScore(m.ratingRaquel)}</span>
              </div>
              <div class="score-bar-track"><div class="score-bar-fill" style="width:${rPct}%; background:${profiles.raquel.color};"></div></div>
            </div>
          </div>
        </div>
      ` : ''}

      ${(m.place || m.proposedBy || m.notes) ? `
        <div class="card-pro p-3.5 space-y-1.5 text-xs">
          ${m.place ? `<div><span class="text-inkMuted">Lugar:</span> <strong>${esc(m.place)}</strong></div>` : ''}
          ${m.proposedBy ? `<div><span class="text-inkMuted">Propuesta por:</span> <strong>${esc(m.proposedBy)}</strong></div>` : ''}
          ${m.notes ? `<p class="italic text-inkMuted pt-1">"${esc(m.notes)}"</p>` : ''}
        </div>
      ` : ''}

      ${m.overview ? `
        <div class="text-xs text-inkMuted leading-relaxed">${esc(m.overview)}</div>
      ` : ''}
    </div>
  `;

  const actions = isW
    ? [
        {
          label: 'Tarjeta PNG',
          className: 'btn-tap btn-secondary-pro px-3.5 py-2.5 rounded-xl text-xs font-bold',
          keepOpen: true,
          onClick: () => {
            pushCurrentModalToStack(() => openMovieDetailModal(m.id));
            ensureShareAndRun('openShareMoviePngModal', m.id);
          },
        },
        {
          label: 'Editar',
          className: 'btn-tap btn-secondary-pro px-3.5 py-2.5 rounded-xl text-xs font-bold',
          onClick: () => startEditingMovie(m.id),
        },
        {
          label: 'Listo',
          className: 'btn-tap btn-primary-pro px-5 py-2.5 rounded-xl text-xs font-bold',
        },
      ]
    : [
        {
          label: 'Editar',
          className: 'btn-tap btn-secondary-pro px-3.5 py-2.5 rounded-xl text-xs font-bold',
          onClick: () => startEditingMovie(m.id),
        },
        {
          label: 'Ya la vimos → Puntuar',
          className: 'btn-tap btn-primary-pro px-4 py-2.5 rounded-xl text-xs font-bold',
          onClick: () => startEditingMovie(m.id, { forceWatched: true }),
        },
      ];

  openModal({
    title: justSaved ? '¡Película guardada!' : m.title,
    subtitle: isW ? 'Ficha de visionado' : 'En lista de Por ver',
    bodyHtml,
    actions,
  });
}
