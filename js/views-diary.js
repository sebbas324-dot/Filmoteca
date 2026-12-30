// =========================================================================
// FILMOTECA v1.8 — TAB 2: DIARIO EDITORIAL SIN PARPADEOS
// =========================================================================
function buildDiaryListHtml() {
  const watched = movies
    .filter((m) => m.status === 'watched')
    .sort((a, b) => movieSortDateKey(b).localeCompare(movieSortDateKey(a)));

  const q = normStr(uiState.diarySearch);
  const f = uiState.diaryFilter || 'all';

  const filtered = watched.filter((m) => {
    const vs = getMovieVoteState(m);
    if (f === 'perfect' && (vs.isHiddenForMe || !isDoubleFive(m))) return false;
    if (f === 'tie') {
      const d = getRatingDiff(m);
      if (vs.isHiddenForMe || d === null || d !== 0) return false;
    }
    if (f === 'clash') {
      const d = getRatingDiff(m);
      if (vs.isHiddenForMe || d === null || d < 0.7) return false;
    }
    if (f === 'partial' && (m.ratingSebas !== null && m.ratingRaquel !== null)) return false;
    if (f === 'rewatch' && getMovieViewCount(m) <= 1) return false;
    if (q) {
      const blob = normStr(`${m.title} ${m.place} ${m.notes} ${(m.genres || []).join(' ')} ${m.year || ''}`);
      if (!blob.includes(q)) return false;
    }
    return true;
  });

  const visible = filtered.slice(0, uiState.diaryLimit);
  const remaining = Math.max(0, filtered.length - visible.length);

  const monthGroups = [];
  visible.forEach((m) => {
    const ym = m.dateWatched ? m.dateWatched.slice(0, 7) : 'sin-fecha';
    let grp = monthGroups.find((g) => g.ym === ym);
    if (!grp) {
      grp = { ym, title: ym === 'sin-fecha' ? 'Sin fecha asignada' : formatMonthTitle(ym), items: [] };
      monthGroups.push(grp);
    }
    grp.items.push(m);
  });

  const groupsHtml = monthGroups.length > 0 ? monthGroups.map((grp) => {
    const mins = grp.items.reduce((s, m) => s + (Number(m.runtime) || 0), 0);
    return `
      <section class="space-y-2.5">
        <div class="diary-month-head">
          <div class="flex items-center gap-2 shrink-0">
            <span class="w-2 h-2 rounded-full" style="background:var(--accent);"></span>
            <h3 class="font-display text-xs font-extrabold uppercase tracking-wider text-ink">${esc(grp.title)}</h3>
          </div>
          <span class="diary-month-line"></span>
          <span class="font-mono-num text-[10px] font-bold text-inkMuted shrink-0">
            ${grp.items.length}${mins > 0 ? ` · ${formatRuntime(mins)}` : ''}
          </span>
        </div>

        <div class="space-y-2.5">
          ${grp.items.map((m) => renderDiaryMovieRowHtml(m)).join('')}
        </div>
      </section>
    `;
  }).join('') : `
    <div class="card-pro border-dashed p-8 text-center space-y-2">
      <div class="font-display text-sm font-extrabold text-ink">No hay títulos con este filtro</div>
      <p class="text-xs text-inkMuted">Prueba con otra búsqueda o registra vuestra próxima peli.</p>
    </div>
  `;

  return `
    <div class="space-y-4">${groupsHtml}</div>
    ${remaining > 0 ? `
      <div class="text-center pt-1">
        <button type="button" data-action="diary-load-more" class="btn-tap btn-secondary-pro px-5 py-2.5 rounded-xl text-xs font-bold">
          Cargar más (${remaining} restantes)
        </button>
      </div>
    ` : ''}
  `;
}

function updateDiaryListOnly() {
  const slot = document.getElementById('diary-list-slot');
  if (!slot) { renderDiaryTab(); return; }
  slot.innerHTML = buildDiaryListHtml();
  const activeF = uiState.diaryFilter || 'all';
  document.querySelectorAll('#view-diary [data-diary-filter]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.diaryFilter === activeF);
  });
}

function toggleDiaryCardInPlace(movieId) {
  const prevId = uiState.diaryExpandedId;
  const nextId = prevId === movieId ? null : movieId;
  uiState.diaryExpandedId = nextId;

  if (prevId && prevId !== nextId) {
    const prevEl = document.querySelector(`[data-diary-card="${CSS.escape(prevId)}"]`);
    if (prevEl) {
      prevEl.classList.remove('is-expanded');
      prevEl.querySelector('.drawer-collapse')?.classList.remove('is-open');
    }
  }
  if (nextId) {
    const nextEl = document.querySelector(`[data-diary-card="${CSS.escape(nextId)}"]`);
    if (nextEl) {
      nextEl.classList.add('is-expanded');
      nextEl.querySelector('.drawer-collapse')?.classList.add('is-open');
    }
  }
}

function renderDiaryTab() {
  const container = document.getElementById('view-diary');
  if (!container) return;

  const watched = movies.filter((m) => m.status === 'watched');
  const f = uiState.diaryFilter || 'all';
  const partialCount = watched.filter((m) => m.ratingSebas === null || m.ratingRaquel === null).length;
  const rewatchCount = watched.filter((m) => getMovieViewCount(m) > 1).length;

  const filterChips = [
    { id: 'all',     label: `Todas (${watched.length})` },
    { id: 'partial', label: partialCount > 0 ? `🔒 Pendientes (${partialCount})` : 'Pendientes' },
    { id: 'perfect', label: '5.0 Doble', star: true },
    { id: 'tie',     label: 'Acuerdos' },
    { id: 'clash',   label: 'Polémicas Δ' },
    ...(rewatchCount > 0 ? [{ id: 'rewatch', label: `↻ Rewatches (${rewatchCount})` }] : []),
  ];

  container.innerHTML = `
    ${renderDevicePickerBannerHtml()}

    <div class="space-y-2">
      <div class="relative">
        <svg class="w-4 h-4 text-inkMuted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
        <input id="diary-search-input" type="search" value="${esc(uiState.diarySearch)}" placeholder="Buscar en vuestro diario..."
          class="w-full h-10 input-pro rounded-xl pl-9 pr-3 text-xs font-semibold" />
      </div>

      <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        ${filterChips.map((c) => `
          <button type="button" data-diary-filter="${c.id}"
            class="btn-tap chip-pill ${c.id === 'partial' && partialCount > 0 ? 'is-gold' : ''} ${f === c.id ? 'is-active' : ''}">${c.star ? starSvg('w-3 h-3') : ''}<span>${esc(c.label)}</span></button>
        `).join('')}
      </div>
    </div>

    <div id="diary-list-slot" class="space-y-4">
      ${buildDiaryListHtml()}
    </div>
  `;

  const inp = document.getElementById('diary-search-input');
  if (inp) {
    inp.addEventListener('input', (e) => {
      uiState.diarySearch = e.target.value;
      updateDiaryListOnly();
    });
  }
}

function renderDiaryMovieRowHtml(m) {
  const vs = getMovieVoteState(m);
  const isExp = uiState.diaryExpandedId === m.id;
  const double5 = !vs.isHiddenForMe && isDoubleFive(m);

  let rightBadgeHtml = `<span class="score-badge ${getScoreBadgeClass(m.ratingAvg)} shrink-0">${starSvg('star-ico')} ${fmtScore(m.ratingAvg)}</span>`;
  if (vs.isHiddenForMe) {
    rightBadgeHtml = `<span class="score-badge is-high shrink-0">🔒 ${vs.needsMyVote ? 'Votar' : 'Oculta'}</span>`;
  } else if (vs.waitingOnOther) {
    rightBadgeHtml = `<span class="score-badge is-mid shrink-0">⏳ ${esc(profiles[vs.missingVoter].initials)}</span>`;
  }

  return `
    <article data-diary-card="${esc(m.id)}" class="diary-card ${isExp ? 'is-expanded' : ''} ${double5 ? 'is-perfect-row' : (vs.needsMyVote ? 'is-pending-row' : '')}">
      <div class="p-3 cursor-pointer" data-action="${vs.needsMyVote ? 'open-movie-detail' : 'toggle-diary-card'}" data-id="${esc(m.id)}">
        <div class="flex items-center gap-3">
          <div class="w-12 rounded-xl overflow-hidden shrink-0 border shadow-soft" style="aspect-ratio:2/3; background:#141215;">
            ${m.posterUrl
              ? `<img src="${esc(m.posterUrl)}" alt="" loading="lazy" class="w-full h-full object-cover" />`
              : renderMoviePosterFallbackHtml(m, true)}
          </div>

          <div class="min-w-0 flex-1 space-y-1.5">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <div class="flex items-center gap-1.5 min-w-0">
                  ${isTvItem(m) ? `<span class="media-type-pill is-tv shrink-0">SERIE</span>` : ''}<h4 class="font-display text-sm font-extrabold text-ink truncate leading-tight">${esc(m.title)}</h4>
                  ${getMovieViewCount(m) > 1 ? `<span class="font-mono-num text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-surfaceAlt text-crimson shrink-0">↻×${getMovieViewCount(m)}</span>` : ''}${m.pendingSync ? `<span class="font-mono-num text-[9px] font-bold px-1.5 py-0.5 rounded bg-surfaceAlt text-gold shrink-0">Pend.</span>` : ''}
                </div>
                <div class="font-mono-num text-[10px] text-inkMuted mt-0.5 truncate">
                  ${esc(formatShortDate(m.dateWatched))}${m.place ? ` · ${esc(m.place)}` : ''}${m.runtime ? ` · ${formatRuntime(m.runtime)}` : ''}
                </div>
              </div>
              ${rightBadgeHtml}
            </div>

            ${renderDualScoreBarsHtml(m, vs, true)}
          </div>
        </div>

        ${m.notes ? `<p class="mt-2.5 text-[11.5px] italic text-inkMuted line-clamp-2 pl-2.5" style="border-left:2px solid var(--accent);">"${esc(m.notes)}"</p>` : ''}
      </div>

      <div class="drawer-collapse ${isExp ? 'is-open' : ''}">
        <div class="drawer-collapse-inner">
          <div class="px-3 pb-2.5 pt-2 border-t grid grid-cols-4 gap-1">
            <button type="button" data-action="open-movie-detail" data-id="${esc(m.id)}" class="action-btn-row btn-tap">
              <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><circle cx="12" cy="12" r="9"/><path d="M12 8v4M12 16h.01"/></svg>
              <span>${vs.isHiddenForMe ? 'Votar' : 'Ficha'}</span>
            </button>
            <button type="button" data-action="share-movie-png" data-id="${esc(m.id)}" class="action-btn-row btn-tap">
              <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>
              <span>PNG</span>
            </button>
            <button type="button" data-action="edit-movie" data-id="${esc(m.id)}" class="action-btn-row btn-tap">
              <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
              <span>Editar</span>
            </button>
            <button type="button" data-action="delete-movie" data-id="${esc(m.id)}" class="action-btn-row is-danger btn-tap">
              <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/></svg>
              <span>Borrar</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  `;
}
