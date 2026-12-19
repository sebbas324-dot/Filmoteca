// =========================================================================
// FILMOTECA v1.0 — TAB 2: DIARIO CRONOLÓGICO DE PELÍCULAS VISTAS
// =========================================================================
function renderDiaryTab() {
  const container = document.getElementById('view-diary');
  if (!container) return;

  const watched = movies
    .filter((m) => m.status === 'watched')
    .sort((a, b) => movieSortDateKey(b).localeCompare(movieSortDateKey(a)));

  const q = normStr(uiState.diarySearch);
  const f = uiState.diaryFilter || 'all';

  const filtered = watched.filter((m) => {
    if (f === 'perfect' && !isDoubleFive(m)) return false;
    if (f === 'tie') {
      const d = getRatingDiff(m);
      if (d === null || d !== 0) return false;
    }
    if (f === 'clash') {
      const d = getRatingDiff(m);
      if (d === null || d < 0.7) return false;
    }
    if (f === 'partial' && (m.ratingSebas !== null && m.ratingRaquel !== null)) return false;
    if (q) {
      const blob = normStr(`${m.title} ${m.place} ${m.notes} ${(m.genres || []).join(' ')} ${m.year || ''}`);
      if (!blob.includes(q)) return false;
    }
    return true;
  });

  const visible = filtered.slice(0, uiState.diaryLimit);
  const remaining = Math.max(0, filtered.length - visible.length);

  // Agrupar por mes (YYYY-MM)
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

  const filterChips = [
    { id: 'all',     label: `Todas (${watched.length})` },
    { id: 'perfect', label: '★ 5.0 Doble' },
    { id: 'tie',     label: 'Acuerdos' },
    { id: 'clash',   label: 'Polémicas Δ' },
    { id: 'partial', label: 'Falta 1 nota' },
  ];

  const groupsHtml = monthGroups.length > 0 ? monthGroups.map((grp) => {
    const mins = grp.items.reduce((s, m) => s + (Number(m.runtime) || 0), 0);
    return `
      <section class="space-y-2.5">
        <div class="flex items-center justify-between gap-2 px-1">
          <div class="flex items-center gap-2">
            <span class="w-2 h-2 rounded-full" style="background:var(--accent);"></span>
            <h3 class="font-display text-xs font-extrabold uppercase tracking-wider text-ink">${esc(grp.title)}</h3>
          </div>
          <span class="font-mono-num text-[10.5px] font-bold text-inkMuted">
            ${grp.items.length} ${grp.items.length === 1 ? 'peli' : 'pelis'}${mins > 0 ? ` · ${formatRuntime(mins)}` : ''}
          </span>
        </div>

        <div class="space-y-2">
          ${grp.items.map((m) => renderDiaryMovieRowHtml(m)).join('')}
        </div>
      </section>
    `;
  }).join('') : `
    <div class="card-pro border-dashed p-8 text-center space-y-2">
      <div class="font-display text-sm font-extrabold text-ink">No hay películas con este filtro</div>
      <p class="text-xs text-inkMuted">Prueba con otra búsqueda o registra vuestra próxima peli.</p>
    </div>
  `;

  container.innerHTML = `
    <!-- Buscador y filtros rápidos -->
    <div class="space-y-2.5">
      <div class="relative">
        <svg class="w-4 h-4 text-inkMuted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
        <input id="diary-search-input" type="search" value="${esc(uiState.diarySearch)}" placeholder="Buscar por título, lugar, género o nota..."
          class="w-full h-10 input-pro rounded-xl pl-9 pr-3 text-xs font-semibold" />
      </div>

      <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        ${filterChips.map((c) => `
          <button type="button" data-diary-filter="${c.id}"
            class="btn-tap chip-pill ${f === c.id ? 'is-active' : ''}">${esc(c.label)}</button>
        `).join('')}
      </div>
    </div>

    <div class="space-y-4">
      ${groupsHtml}
    </div>

    ${remaining > 0 ? `
      <div class="text-center pt-1">
        <button type="button" data-action="diary-load-more" class="btn-tap btn-secondary-pro px-5 py-2.5 rounded-xl text-xs font-bold">
          Cargar más (${remaining} restantes)
        </button>
      </div>
    ` : ''}
  `;

  const inp = document.getElementById('diary-search-input');
  if (inp) {
    inp.addEventListener('input', (e) => {
      uiState.diarySearch = e.target.value;
      renderDiaryTab();
      const inp2 = document.getElementById('diary-search-input');
      if (inp2) { inp2.focus(); inp2.setSelectionRange(inp2.value.length, inp2.value.length); }
    });
  }
}

function renderDiaryMovieRowHtml(m) {
  const isExp = uiState.diaryExpandedId === m.id;
  const diff = getRatingDiff(m);
  const sPct = m.ratingSebas !== null ? Math.round((m.ratingSebas / 5) * 100) : 0;
  const rPct = m.ratingRaquel !== null ? Math.round((m.ratingRaquel / 5) * 100) : 0;
  const double5 = isDoubleFive(m);

  return `
    <article class="diary-card ${isExp ? 'is-expanded' : ''}" style="${double5 ? 'border-color:rgba(217,119,6,0.42);' : ''}">
      <div class="p-3 cursor-pointer" data-action="toggle-diary-card" data-id="${esc(m.id)}">
        <div class="flex items-center gap-3">
          <!-- Mini póster -->
          <div class="w-11 rounded-xl overflow-hidden shrink-0 border" style="aspect-ratio:2/3;">
            ${m.posterUrl
              ? `<img src="${esc(m.posterUrl)}" alt="" loading="lazy" class="w-full h-full object-cover" />`
              : renderMoviePosterFallbackHtml(m, true)}
          </div>

          <div class="min-w-0 flex-1 space-y-1.5">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <div class="flex items-center gap-1.5 min-w-0">
                  <h4 class="font-display text-sm font-extrabold text-ink truncate leading-tight">${esc(m.title)}</h4>
                  ${m.pendingSync ? `<span class="font-mono-num text-[9px] font-bold px-1.5 py-0.5 rounded bg-surfaceAlt text-gold shrink-0">Pend.</span>` : ''}
                </div>
                <div class="font-mono-num text-[10px] text-inkMuted mt-0.5 truncate">
                  ${esc(formatDisplayDate(m.dateWatched))}${m.place ? ` · ${esc(m.place)}` : ''}${m.runtime ? ` · ${formatRuntime(m.runtime)}` : ''}
                </div>
              </div>
              <span class="score-badge ${getScoreBadgeClass(m.ratingAvg)} shrink-0">
                <span class="star-glyph">★</span> ${fmtScore(m.ratingAvg)}
              </span>
            </div>

            <!-- Barras paralelas Sebas y Raquel -->
            <div class="grid grid-cols-2 gap-2.5 pt-0.5">
              <div class="space-y-1">
                <div class="flex items-center justify-between text-[10px] font-bold">
                  <span class="text-inkMuted truncate">${esc(profiles.sebas.name)}</span>
                  <span class="font-mono-num" style="color:${profiles.sebas.color};">${fmtScore(m.ratingSebas)}</span>
                </div>
                <div class="score-bar-track"><div class="score-bar-fill" style="width:${sPct}%; background:${profiles.sebas.color};"></div></div>
              </div>
              <div class="space-y-1">
                <div class="flex items-center justify-between text-[10px] font-bold">
                  <span class="text-inkMuted truncate">${esc(profiles.raquel.name)}</span>
                  <span class="font-mono-num" style="color:${profiles.raquel.color};">${fmtScore(m.ratingRaquel)}</span>
                </div>
                <div class="score-bar-track"><div class="score-bar-fill" style="width:${rPct}%; background:${profiles.raquel.color};"></div></div>
              </div>
            </div>
          </div>
        </div>

        ${m.notes ? `<p class="mt-2 text-[11.5px] italic text-inkMuted line-clamp-2 pl-2" style="border-left:2px solid var(--accent);">"${esc(m.notes)}"</p>` : ''}
      </div>

      <!-- Acciones plegables -->
      <div class="drawer-collapse ${isExp ? 'is-open' : ''}">
        <div class="drawer-collapse-inner">
          <div class="px-3 pb-2.5 pt-2 border-t grid grid-cols-4 gap-1">
            <button type="button" data-action="open-movie-detail" data-id="${esc(m.id)}" class="action-btn-row btn-tap">
              <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><circle cx="12" cy="12" r="9"/><path d="M12 8v4M12 16h.01"/></svg>
              <span>Ficha</span>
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
