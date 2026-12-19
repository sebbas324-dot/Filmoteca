// =========================================================================
// FILMOTECA v1.5 — STATS: AÑO, SAGAS, ESTUDIOS/DIRECTORES/ACTORES, HOT TAKES, DUELOS
// =========================================================================
function aggregateEntityStats(watchedList, extractorFn) {
  const map = new Map();
  watchedList.forEach((m) => {
    const names = extractorFn(m);
    if (!Array.isArray(names) || names.length === 0) return;
    const vs = getMovieVoteState(m);
    const usableAvg = (m.ratingAvg !== null && !vs.isHiddenForMe && !vs.waitingOnOther) ? m.ratingAvg : null;
    const seenInMovie = new Set();
    names.forEach((rawName) => {
      const name = String(rawName || '').trim();
      if (!name || seenInMovie.has(name)) return;
      seenInMovie.add(name);
      if (!map.has(name)) {
        map.set(name, { name, count: 0, sumAvg: 0, ratedCount: 0, movieIds: [] });
      }
      const entry = map.get(name);
      entry.count += 1;
      entry.movieIds.push(m.id);
      if (usableAvg !== null) {
        entry.sumAvg += usableAvg;
        entry.ratedCount += 1;
      }
    });
  });

  return [...map.values()]
    .map((e) => ({
      name: e.name,
      count: e.count,
      avg: e.ratedCount > 0 ? e.sumAvg / e.ratedCount : null,
      movieIds: e.movieIds,
    }))
    .sort((a, b) => (b.count - a.count) || ((b.avg || 0) - (a.avg || 0)) || a.name.localeCompare(b.name, 'es'));
}

function computeCinemaStats(mediaType = 'movie', yearFilter = 'all') {
  const wantTv = mediaType === 'tv';
  const yearVal = (yearFilter && yearFilter !== 'all') ? String(yearFilter) : 'all';
  const pool = movies.filter((m) => isTvItem(m) === wantTv);
  const watchedAll = pool.filter((m) => m.status === 'watched');
  const watched = watchedAll.filter((m) => movieMatchesYear(m, yearVal));
  const watchlist = pool.filter((m) => m.status === 'watchlist');
  const hiddenForMe = watched.filter((m) => getMovieVoteState(m).isHiddenForMe);

  const ratedSebas = watched.filter((m) => m.ratingSebas !== null && !getMovieVoteState(m).hideSebas);
  const ratedRaquel = watched.filter((m) => m.ratingRaquel !== null && !getMovieVoteState(m).hideRaquel);
  const bothRated = watched.filter((m) => m.ratingSebas !== null && m.ratingRaquel !== null);

  const avgSebas = ratedSebas.length > 0
    ? ratedSebas.reduce((s, m) => s + m.ratingSebas, 0) / ratedSebas.length
    : null;
  const avgRaquel = ratedRaquel.length > 0
    ? ratedRaquel.reduce((s, m) => s + m.ratingRaquel, 0) / ratedRaquel.length
    : null;
  const globalAvgList = watched.filter((m) => {
    const vs = getMovieVoteState(m);
    return m.ratingAvg !== null && !vs.isHiddenForMe && !vs.waitingOnOther;
  });
  const avgGlobal = globalAvgList.length > 0
    ? globalAvgList.reduce((s, m) => s + m.ratingAvg, 0) / globalAvgList.length
    : null;

  const meanAbsDiff = bothRated.length > 0
    ? bothRated.reduce((s, m) => s + Math.abs(m.ratingSebas - m.ratingRaquel), 0) / bothRated.length
    : null;
  const affinityPct = meanAbsDiff !== null
    ? Math.max(0, Math.min(100, Math.round((1 - meanAbsDiff / 5) * 100)))
    : null;

  const exactMatches = bothRated.filter((m) => Math.abs(m.ratingSebas - m.ratingRaquel) < 0.01);
  const doubleFives = bothRated.filter(isDoubleFive);
  const biggestClashes = [...bothRated]
    .map((m) => ({ movie: m, diff: Math.round(Math.abs(m.ratingSebas - m.ratingRaquel) * 10) / 10 }))
    .filter((x) => x.diff > 0)
    .sort((a, b) => (b.diff - a.diff) || ((b.movie.ratingAvg || 0) - (a.movie.ratingAvg || 0)))
    .slice(0, 5);

  const totalMins = watched.reduce((s, m) => s + (Number(m.runtime) || 0), 0);
  const totalHours = totalMins > 0 ? Number((totalMins / 60).toFixed(1)) : 0;
  const rewatchCount = watched.reduce((s, m) => s + getMovieRewatches(m).length, 0);

  const buckets = [
    { label: '< 3.0',   test: (v) => v < 3.0 },
    { label: '3.0–3.5', test: (v) => v >= 3.0 && v <= 3.5 },
    { label: '3.6–4.0', test: (v) => v > 3.5 && v <= 4.0 },
    { label: '4.1–4.5', test: (v) => v > 4.0 && v <= 4.5 },
    { label: '4.6–5.0', test: (v) => v > 4.5 },
  ].map((b) => ({
    label: b.label,
    sebas: ratedSebas.filter((m) => b.test(m.ratingSebas)).length,
    raquel: ratedRaquel.filter((m) => b.test(m.ratingRaquel)).length,
  }));

  const genreCounts = {};
  watched.forEach((m) => (m.genres || []).forEach((g) => { genreCounts[g] = (genreCounts[g] || 0) + 1; }));
  const topGenres = Object.entries(genreCounts).sort((a, b) => b[1] - a[1]).slice(0, 6);

  // Efectividad de propuestas
  const sNameNorm = normStr(profiles.sebas.name);
  const rNameNorm = normStr(profiles.raquel.name);
  const propSebas = [];
  const propRaquel = [];
  const propAmbos = [];

  globalAvgList.forEach((m) => {
    const p = normStr(m.proposedBy);
    if (!p) return;
    if (p === sNameNorm || p === 'sebas') propSebas.push(m);
    else if (p === rNameNorm || p === 'raquel') propRaquel.push(m);
    else if (p === 'ambos') propAmbos.push(m);
  });

  const buildPropStat = (list) => {
    if (list.length === 0) return { count: 0, avg: null, best: null };
    const avg = list.reduce((s, m) => s + m.ratingAvg, 0) / list.length;
    const best = [...list].sort((a, b) => (b.ratingAvg - a.ratingAvg) || a.title.localeCompare(b.title, 'es'))[0];
    return { count: list.length, avg, best };
  };

  const proposals = {
    sebas: buildPropStat(propSebas),
    raquel: buildPropStat(propRaquel),
    ambosCount: propAmbos.length,
    totalTagged: propSebas.length + propRaquel.length + propAmbos.length,
  };

  // Sagas (solo películas con belongs_to_collection de TMDB)
  const sagaMap = new Map();
  if (!wantTv) {
    pool.forEach((m) => {
      const col = m.meta?.collection;
      if (!col || !col.id || !col.name) return;
      if (m.status === 'watched' && !movieMatchesYear(m, yearVal)) return;
      const cid = Number(col.id);
      if (!sagaMap.has(cid)) {
        sagaMap.set(cid, { id: cid, name: col.name, watchedCount: 0, watchlistCount: 0, sumAvg: 0, ratedCount: 0, posterUrl: '' });
      }
      const sg = sagaMap.get(cid);
      if (!sg.posterUrl && m.posterUrl) sg.posterUrl = m.posterUrl;
      if (m.status === 'watched') {
        sg.watchedCount += 1;
        const vs = getMovieVoteState(m);
        if (m.ratingAvg !== null && !vs.isHiddenForMe && !vs.waitingOnOther) {
          sg.sumAvg += m.ratingAvg;
          sg.ratedCount += 1;
        }
      } else if (m.status === 'watchlist') {
        sg.watchlistCount += 1;
      }
    });
  }
  const sagas = [...sagaMap.values()]
    .filter((sg) => sg.watchedCount > 0)
    .map((sg) => ({ ...sg, avg: sg.ratedCount > 0 ? sg.sumAvg / sg.ratedCount : null }))
    .sort((a, b) => (b.watchedCount - a.watchedCount) || ((b.avg || 0) - (a.avg || 0)) || a.name.localeCompare(b.name, 'es'));

  // Vosotros vs el Mundo (Hot Takes)
  const hotTakeCandidates = [];
  globalAvgList.forEach((m) => {
    const rawVote = Number(m.meta?.tmdbVote);
    if (!rawVote || isNaN(rawVote) || rawVote <= 0) return;
    const world5 = Math.round((rawVote / 2) * 10) / 10;
    const delta = Math.round((m.ratingAvg - world5) * 10) / 10;
    hotTakeCandidates.push({ movie: m, yours: m.ratingAvg, world: world5, delta });
  });
  const lovedMore = hotTakeCandidates
    .filter((x) => x.delta >= 0.4)
    .sort((a, b) => (b.delta - a.delta) || (b.yours - a.yours))
    .slice(0, 4);
  const harsherThanWorld = hotTakeCandidates
    .filter((x) => x.delta <= -0.4)
    .sort((a, b) => (a.delta - b.delta) || (a.yours - b.yours))
    .slice(0, 4);
  const biggestHotTake = [...hotTakeCandidates].sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))[0] || null;

  // Estudios, Directores y Reparto
  const studios = aggregateEntityStats(watched, (m) => (m.meta?.studio ? [m.meta.studio] : [])).slice(0, 8);
  const directors = aggregateEntityStats(watched, (m) => (m.meta?.director ? [m.meta.director] : [])).slice(0, 8);
  const castList = aggregateEntityStats(watched, (m) => (Array.isArray(m.meta?.cast) ? m.meta.cast : [])).slice(0, 10);

  const pairTop = getSortedTopMovies('pair', mediaType, yearVal);

  return {
    mediaType, yearFilter: yearVal,
    watched, watchlist, bothRated, hiddenForMe,
    avgSebas, avgRaquel, avgGlobal,
    meanAbsDiff, affinityPct,
    exactMatches, doubleFives, biggestClashes,
    totalMins, totalHours, rewatchCount,
    buckets, topGenres,
    proposals,
    sagas,
    hotTakes: { total: hotTakeCandidates.length, lovedMore, harsherThanWorld, biggestHotTake },
    studios, directors, castList,
    topRated: pairTop.list.slice(0, 10).map((x) => x.movie),
  };
}

function buildProposalsCardHtml(proposals) {
  const s = proposals.sebas;
  const r = proposals.raquel;

  if (proposals.totalTagged === 0) {
    return `
      <div class="card-pro p-4 space-y-2">
        <div class="flex items-center justify-between gap-2">
          <div>
            <h3 class="font-display text-sm font-extrabold text-ink">¿Quién elige mejores pelis?</h3>
            <p class="text-[11px] text-inkMuted">Compara la nota media según quién propuso la película</p>
          </div>
          <span class="font-mono-num text-[10px] font-bold text-inkMuted px-2 py-0.5 rounded-lg bg-surfaceAlt border">Sin datos</span>
        </div>
        <p class="text-[11.5px] text-inkMuted leading-relaxed">
          Marca <strong>Propuesta</strong> (${esc(profiles.sebas.name)} o ${esc(profiles.raquel.name)}) al registrar o editar una película para activar este marcador.
        </p>
      </div>
    `;
  }

  let leaderKey = '';
  let leaderMsg = 'Empate en el radar de cine';
  if (s.avg !== null && r.avg !== null) {
    const diff = s.avg - r.avg;
    if (Math.abs(diff) >= 0.03) {
      leaderKey = diff > 0 ? 'sebas' : 'raquel';
      const winnerName = profiles[leaderKey].name;
      leaderMsg = `★ ${winnerName} va ganando por +${Math.abs(diff).toFixed(2)}`;
    }
  } else if (s.avg !== null) {
    leaderKey = 'sebas';
    leaderMsg = `Solo hay propuestas etiquetadas de ${profiles.sebas.name}`;
  } else if (r.avg !== null) {
    leaderKey = 'raquel';
    leaderMsg = `Solo hay propuestas etiquetadas de ${profiles.raquel.name}`;
  }

  const renderSide = (key, stObj) => {
    const prof = profiles[key];
    const isLeader = leaderKey === key && s.count > 0 && r.count > 0;
    const pct = stObj.avg !== null ? Math.round((stObj.avg / 5) * 100) : 0;
    return `
      <div class="p-3 rounded-2xl bg-surfaceAlt border space-y-2" style="${isLeader ? `border-color:${prof.color};` : ''}">
        <div class="flex items-center justify-between gap-1.5">
          <div class="flex items-center gap-1.5 min-w-0">
            ${renderAvatarHtml(key, 'w-6 h-6 text-[9px]')}
            <span class="font-display text-xs font-extrabold text-ink truncate">${esc(prof.name)}</span>
          </div>
          ${isLeader ? `<span class="font-mono-num text-[9.5px] font-extrabold text-gold shrink-0">★ TOP</span>` : ''}
        </div>
        <div class="flex items-baseline justify-between gap-1">
          <span class="font-display text-2xl font-extrabold tabular-nums leading-none" style="color:${stObj.avg !== null ? prof.color : 'var(--ink-muted)'};">
            ${stObj.avg !== null ? stObj.avg.toFixed(2) : '—'}
          </span>
          <span class="font-mono-num text-[10px] text-inkMuted">${stObj.count} ${stObj.count === 1 ? 'peli' : 'pelis'}</span>
        </div>
        <div class="score-bar-track"><div class="score-bar-fill" style="width:${pct}%; background:${prof.color};"></div></div>
        ${stObj.best ? `
          <button type="button" data-action="open-movie-detail" data-id="${esc(stObj.best.id)}"
            class="btn-tap w-full text-left text-[10.5px] text-inkMuted truncate">
            Mejor: <strong class="text-ink">${esc(stObj.best.title)}</strong> (${fmtScore(stObj.best.ratingAvg)})
          </button>
        ` : `<div class="text-[10.5px] text-inkMuted">Sin propuestas aún</div>`}
      </div>
    `;
  };

  return `
    <div class="card-pro p-4 space-y-3">
      <div class="flex items-start justify-between gap-2">
        <div>
          <h3 class="font-display text-sm font-extrabold text-ink">¿Quién elige mejores pelis?</h3>
          <p class="text-[11px] text-inkMuted">${esc(leaderMsg)}</p>
        </div>
        <span class="font-mono-num text-[10px] font-bold text-inkMuted shrink-0">${proposals.totalTagged} etiq.</span>
      </div>
      <div class="grid grid-cols-2 gap-2.5">
        ${renderSide('sebas', s)}
        ${renderSide('raquel', r)}
      </div>
    </div>
  `;
}

function buildSagasCardHtml(sagas) {
  if (!sagas || sagas.length === 0) {
    return `
      <div class="card-pro p-4 space-y-2">
        <div class="flex items-center justify-between gap-2">
          <div>
            <h3 class="font-display text-sm font-extrabold text-ink">Sagas y franquicias</h3>
            <p class="text-[11px] text-inkMuted">Agrupación automática desde TMDB con entregas faltantes</p>
          </div>
          <button type="button" data-action="open-sync" class="btn-tap btn-gold-pro px-2.5 py-1.5 rounded-xl text-[10.5px] font-extrabold shrink-0">
            Enriquecer →
          </button>
        </div>
        <p class="text-[11px] text-inkMuted leading-relaxed">
          Pulsa <strong>Enriquecer fichas TMDB v1.5</strong> en la nube una vez para detectar automáticamente vuestras sagas (Toy Story, Shrek, Spider-Man, Vengadores...).
        </p>
      </div>
    `;
  }

  return `
    <div class="card-pro p-4 space-y-3">
      <div class="flex items-center justify-between gap-2">
        <div>
          <h3 class="font-display text-sm font-extrabold text-ink">Sagas y franquicias</h3>
          <p class="text-[11px] text-inkMuted">Toca una saga para ver todas sus entregas y añadir las faltantes</p>
        </div>
        <span class="font-mono-num text-[10.5px] font-bold text-gold shrink-0">${sagas.length} sagas</span>
      </div>
      <div class="space-y-2">
        ${sagas.slice(0, 8).map((sg) => `
          <button type="button" data-action="open-saga-detail" data-saga-id="${sg.id}" data-saga-name="${esc(sg.name)}"
            class="btn-tap w-full p-2.5 rounded-xl bg-surfaceAlt border flex items-center justify-between gap-2.5 text-left">
            <div class="flex items-center gap-2.5 min-w-0 flex-1">
              <div class="w-8 rounded-lg overflow-hidden shrink-0 border" style="aspect-ratio:2/3; background:#141215;">
                ${sg.posterUrl
                  ? `<img src="${esc(sg.posterUrl)}" alt="" loading="lazy" class="w-full h-full object-cover" />`
                  : renderMoviePosterFallbackHtml({ title: sg.name }, true)}
              </div>
              <div class="min-w-0 flex-1">
                <div class="font-display text-xs sm:text-sm font-extrabold text-ink truncate">${esc(sg.name)}</div>
                <div class="font-mono-num text-[10px] text-inkMuted mt-0.5">
                  ${sg.watchedCount} ${sg.watchedCount === 1 ? 'vista' : 'vistas'}${sg.watchlistCount > 0 ? ` · ${sg.watchlistCount} por ver` : ''}
                </div>
              </div>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              ${sg.avg !== null ? `<span class="score-badge ${getScoreBadgeClass(sg.avg)}"><span class="star-glyph">★</span> ${sg.avg.toFixed(1)}</span>` : ''}
              <span class="text-inkMuted text-xs font-bold">›</span>
            </div>
          </button>
        `).join('')}
      </div>
    </div>
  `;
}

function buildHotTakesCardHtml(hotTakes) {
  if (!hotTakes || hotTakes.total === 0) return '';
  if (hotTakes.lovedMore.length === 0 && hotTakes.harsherThanWorld.length === 0) return '';

  const renderRow = (item, isPositive) => `
    <button type="button" data-action="open-movie-detail" data-id="${esc(item.movie.id)}"
      class="btn-tap w-full p-2.5 rounded-xl bg-surfaceAlt border flex items-center justify-between gap-2 text-left">
      <div class="min-w-0 flex-1">
        <div class="font-display text-xs sm:text-sm font-extrabold text-ink truncate">${esc(item.movie.title)}</div>
        <div class="font-mono-num text-[10px] text-inkMuted mt-0.5">
          Vosotros <strong class="text-ink">${item.yours.toFixed(1)}</strong> · Mundo ${item.world.toFixed(1)}
        </div>
      </div>
      <span class="score-badge ${isPositive ? 'is-high' : 'is-low'} shrink-0">
        ${item.delta > 0 ? `+${item.delta.toFixed(1)}` : item.delta.toFixed(1)}
      </span>
    </button>
  `;

  return `
    <div class="card-pro p-4 space-y-3">
      <div class="flex items-start justify-between gap-2">
        <div>
          <h3 class="font-display text-sm font-extrabold text-ink">Vosotros vs el Mundo</h3>
          <p class="text-[11px] text-inkMuted">Vuestros mayores <em>hot takes</em> frente a la media global de TMDB</p>
        </div>
        <span class="font-mono-num text-[10px] font-bold text-inkMuted shrink-0">TMDB /5</span>
      </div>

      ${hotTakes.lovedMore.length > 0 ? `
        <div class="space-y-1.5">
          <div class="font-mono-num text-[10px] font-bold uppercase tracking-wider text-emerald">Os gustó mucho más que al resto</div>
          ${hotTakes.lovedMore.slice(0, 3).map((it) => renderRow(it, true)).join('')}
        </div>
      ` : ''}

      ${hotTakes.harsherThanWorld.length > 0 ? `
        <div class="space-y-1.5 ${hotTakes.lovedMore.length > 0 ? 'pt-2 border-t' : ''}">
          <div class="font-mono-num text-[10px] font-bold uppercase tracking-wider text-crimson">Fuisteis más exigentes que el mundo</div>
          ${hotTakes.harsherThanWorld.slice(0, 3).map((it) => renderRow(it, false)).join('')}
        </div>
      ` : ''}
    </div>
  `;
}

function buildPeopleStudiosCardHtml(st) {
  const hasAny = st.studios.length > 0 || st.directors.length > 0 || st.castList.length > 0;
  if (!hasAny) return '';

  const pTab = uiState.statsPeopleTab || 'studios';
  const activeList = pTab === 'directors'
    ? st.directors
    : (pTab === 'cast' ? st.castList : st.studios);
  const maxC = Math.max(1, activeList[0]?.count || 1);
  const labelKind = pTab === 'directors' ? 'Director' : (pTab === 'cast' ? 'Reparto' : 'Estudio');

  return `
    <div class="card-pro p-4 space-y-3">
      <div>
        <h3 class="font-display text-sm font-extrabold text-ink">Estudios, Directores y Reparto</h3>
        <p class="text-[11px] text-inkMuted">Toca cualquiera para ver qué títulos habéis visto</p>
      </div>

      <div class="seg-rail grid-cols-3">
        <button type="button" data-stats-people="studios" class="seg-tab is-crimson btn-tap ${pTab === 'studios' ? 'is-active' : ''}" style="height:28px; font-size:11px;">Estudios</button>
        <button type="button" data-stats-people="directors" class="seg-tab is-crimson btn-tap ${pTab === 'directors' ? 'is-active' : ''}" style="height:28px; font-size:11px;">Directores</button>
        <button type="button" data-stats-people="cast" class="seg-tab is-crimson btn-tap ${pTab === 'cast' ? 'is-active' : ''}" style="height:28px; font-size:11px;">Reparto</button>
      </div>

      ${activeList.length > 0 ? `
        <div class="space-y-2">
          ${activeList.slice(0, 6).map((item) => {
            const pct = Math.max(10, Math.round((item.count / maxC) * 100));
            return `
              <button type="button" data-action="open-entity-movies" data-entity-kind="${esc(labelKind)}" data-entity-name="${esc(item.name)}" data-entity-ids="${esc(item.movieIds.join(','))}"
                class="btn-tap w-full text-left space-y-1">
                <div class="flex items-center justify-between gap-2 text-xs font-bold">
                  <span class="truncate text-ink">${esc(item.name)}</span>
                  <span class="font-mono-num text-[10.5px] text-inkMuted shrink-0">
                    ${item.count} ${item.count === 1 ? 'título' : 'títulos'}${item.avg !== null ? ` · <strong class="text-gold">★${item.avg.toFixed(1)}</strong>` : ''}
                  </span>
                </div>
                <div class="score-bar-track"><div class="score-bar-fill" style="width:${pct}%; background:linear-gradient(90deg,#9F1239,#F59E0B);"></div></div>
              </button>
            `;
          }).join('')}
        </div>
      ` : `<div class="text-xs text-inkMuted text-center py-3">Sin datos todavía en esta categoría.</div>`}
    </div>
  `;
}

function openEntityMoviesModal(kind, name, idsCsv) {
  const idSet = new Set(String(idsCsv || '').split(',').filter(Boolean));
  const matched = movies
    .filter((m) => idSet.has(m.id))
    .sort((a, b) => (b.ratingAvg || 0) - (a.ratingAvg || 0));

  openModal({
    title: name,
    subtitle: `${kind} · ${matched.length} ${matched.length === 1 ? 'título' : 'títulos'}`,
    bodyHtml: `
      <div class="space-y-2">
        ${matched.map((m) => {
          const vs = getMovieVoteState(m);
          return `
            <button type="button" data-ent-open="${esc(m.id)}"
              class="btn-tap w-full p-2.5 rounded-xl bg-surfaceAlt border flex items-center justify-between gap-2.5 text-left">
              <div class="flex items-center gap-2.5 min-w-0 flex-1">
                <div class="w-8 rounded-lg overflow-hidden shrink-0 border" style="aspect-ratio:2/3;">
                  ${m.posterUrl ? `<img src="${esc(m.posterUrl)}" alt="" class="w-full h-full object-cover" />` : renderMoviePosterFallbackHtml(m, true)}
                </div>
                <div class="min-w-0 flex-1">
                  <div class="font-display text-xs sm:text-sm font-extrabold text-ink truncate">${esc(m.title)}</div>
                  <div class="font-mono-num text-[10px] text-inkMuted">${m.year || ''} ${m.dateWatched ? `· ${formatDisplayDate(m.dateWatched)}` : ''}</div>
                </div>
              </div>
              <span class="score-badge ${vs.isHiddenForMe ? 'is-high' : getScoreBadgeClass(m.ratingAvg)} shrink-0">
                ${vs.isHiddenForMe ? '🔒' : `★ ${fmtScore(m.ratingAvg)}`}
              </span>
            </button>
          `;
        }).join('')}
      </div>
    `,
    actions: [{ label: 'Cerrar' }],
  });

  document.getElementById('modal-body').onclick = (e) => {
    const b = e.target.closest('[data-ent-open]');
    if (!b) return;
    pushCurrentModalToStack(() => openEntityMoviesModal(kind, name, idsCsv));
    openMovieDetailModal(b.dataset.entOpen);
  };
}

function buildTopRankingCardHtml(mediaType = 'movie', yearFilter = 'all') {
  const scope = uiState.statsTopScope || 'pair';
  const sorted = getSortedTopMovies(scope, mediaType, yearFilter);
  const top10 = sorted.list.slice(0, 10);
  const topTies = sorted.tieGroups.filter((g) => g.startRank <= 10);
  const unresolvedInTop = topTies.filter((g) => g.hasUnresolved);
  const hasAnyTies = sorted.tieGroups.length > 0;
  const titleSuffix = yearFilter !== 'all' ? ` · ${yearFilter}` : ' histórico';

  return `
    <div class="card-pro p-4 space-y-3">
      <div class="flex items-start justify-between gap-2">
        <div class="min-w-0">
          <h3 class="font-display text-sm font-extrabold text-ink">Top 10${esc(titleSuffix)}</h3>
          <p class="text-[11px] text-inkMuted">
            ${unresolvedInTop.length > 0
              ? `Hay ${unresolvedInTop.length} ${unresolvedInTop.length === 1 ? 'empate' : 'empates'} sin resolver en el Top`
              : (hasAnyTies ? 'Orden desempatado y guardado en Sheets' : 'Sin empates en el Top 10')}
          </p>
        </div>
        ${hasAnyTies ? `
          <button type="button" data-action="open-tie-breaker" data-scope="${scope}" data-media="${mediaType}"
            class="btn-tap ${unresolvedInTop.length > 0 ? 'btn-gold-pro' : 'btn-secondary-pro'} px-3 py-1.5 rounded-xl text-[11px] font-extrabold shrink-0">
            ${unresolvedInTop.length > 0 ? '⚔️ Desempatar' : '↕ Ordenar empates'}
          </button>
        ` : ''}
      </div>

      <div class="seg-rail grid-cols-3">
        <button type="button" data-stats-topscope="pair" class="seg-tab is-crimson btn-tap ${scope === 'pair' ? 'is-active' : ''}" style="height:30px; font-size:11.5px;">Pareja</button>
        <button type="button" data-stats-topscope="sebas" class="seg-tab is-crimson btn-tap ${scope === 'sebas' ? 'is-active' : ''}" style="height:30px; font-size:11.5px;">${esc(profiles.sebas.name)}</button>
        <button type="button" data-stats-topscope="raquel" class="seg-tab is-crimson btn-tap ${scope === 'raquel' ? 'is-active' : ''}" style="height:30px; font-size:11.5px;">${esc(profiles.raquel.name)}</button>
      </div>

      ${top10.length > 0 ? `
        <div class="space-y-1.5">
          ${top10.map((entry) => {
            const m = entry.movie;
            const rankStr = entry.isTied ? `#${entry.displayRank}=` : `#${entry.displayRank}`;
            const subLine = scope === 'pair'
              ? `${profiles.sebas.initials} ${fmtScore(m.ratingSebas)} · ${profiles.raquel.initials} ${fmtScore(m.ratingRaquel)}`
              : `${m.dateWatched ? formatDisplayDate(m.dateWatched) : (m.year || 'Filmoteca')}${m.ratingAvg !== null && !getMovieVoteState(m).isHiddenForMe ? ` · Media ${fmtScore(m.ratingAvg)}` : ''}`;
            return `
              <button type="button" data-action="open-movie-detail" data-id="${esc(m.id)}"
                class="btn-tap w-full p-2.5 rounded-xl bg-surfaceAlt border flex items-center justify-between gap-2 text-left">
                <div class="flex items-center gap-2.5 min-w-0 flex-1">
                  <span class="font-mono-num text-xs font-extrabold text-center shrink-0 ${entry.displayRank <= 3 ? 'text-gold' : 'text-inkMuted'}" style="min-width:28px;">
                    ${rankStr}
                  </span>
                  <div class="w-7 rounded-md overflow-hidden shrink-0 border" style="aspect-ratio:2/3;">
                    ${m.posterUrl
                      ? `<img src="${esc(m.posterUrl)}" alt="" loading="lazy" class="w-full h-full object-cover" />`
                      : renderMoviePosterFallbackHtml(m, true)}
                  </div>
                  <div class="min-w-0 flex-1">
                    <div class="font-display text-xs sm:text-sm font-extrabold text-ink truncate">${esc(m.title)}</div>
                    <div class="font-mono-num text-[10px] text-inkMuted truncate">${esc(subLine)}</div>
                  </div>
                </div>
                <span class="score-badge ${getScoreBadgeClass(entry.score)} shrink-0"><span class="star-glyph">★</span> ${entry.score.toFixed(1)}</span>
              </button>
            `;
          }).join('')}
        </div>
      ` : `<div class="text-xs text-inkMuted text-center py-4">Aún no hay suficientes notas en este filtro.</div>`}
    </div>
  `;
}

// =========================================================================
// MODAL DESEMPATAR TOP: DUELOS 1 VS 1 + ORDEN MANUAL ↑/↓
// =========================================================================
function openTopTieBreakerModal(scope = 'pair', initialScoreKey = '', mediaType = 'movie') {
  const tieKey = getTieMetaKey(scope);
  const scopeLabel = scope === 'pair' ? 'Pareja' : profiles[scope].name;
  const sortedData = getSortedTopMovies(scope, mediaType, 'all');
  const tieGroups = sortedData.tieGroups;

  if (tieGroups.length === 0) {
    showToast('No hay empates en este ranking', 'neutral');
    return;
  }

  let selectedScoreKey = initialScoreKey && tieGroups.some((g) => g.scoreKey === initialScoreKey)
    ? initialScoreKey
    : ((tieGroups.find((g) => g.hasUnresolved) || tieGroups[0]).scoreKey);
  let mode = 'duel';
  let manualList = [];
  let duel = null;

  const getActiveGroup = () => tieGroups.find((g) => g.scoreKey === selectedScoreKey) || tieGroups[0];

  const initGroupState = ({ forceResetDuel = false } = {}) => {
    const grp = getActiveGroup();
    manualList = [...grp.items];

    const ranked = [];
    const unranked = [];
    if (forceResetDuel) {
      const shuffled = [...grp.items];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      ranked.push(shuffled[0]);
      unranked.push(...shuffled.slice(1));
    } else {
      const seenTieVals = new Set();
      grp.items.forEach((m) => {
        const tv = Number(m.meta && m.meta[tieKey]) || 0;
        if (tv > 0 && !seenTieVals.has(tv)) {
          seenTieVals.add(tv);
          ranked.push(m);
        } else {
          unranked.push(m);
        }
      });
      if (ranked.length === 0 && unranked.length > 0) {
        ranked.push(unranked.shift());
      }
    }

    const estTotal = unranked.reduce((acc, _, idx) => acc + Math.max(1, Math.ceil(Math.log2(ranked.length + idx + 1))), 0);
    if (unranked.length === 0) {
      duel = { sorted: ranked, queue: [], current: null, lo: 0, hi: 0, mid: 0, stepCount: 0, estTotal: 0, done: true, alreadyRanked: !forceResetDuel };
    } else {
      const first = unranked.shift();
      duel = {
        sorted: ranked,
        queue: unranked,
        current: first,
        lo: 0,
        hi: ranked.length,
        mid: Math.floor(ranked.length / 2),
        stepCount: 0,
        estTotal: Math.max(1, estTotal),
        done: false,
        alreadyRanked: false,
      };
    }
  };

  initGroupState();

  const saveOrderedMovies = async (orderedMovies) => {
    const n = orderedMovies.length;
    const toPersist = orderedMovies.map((m, idx) => {
      const nextMeta = { ...(m.meta || {}) };
      nextMeta[tieKey] = (n - idx) * 10;
      return { ...m, meta: nextMeta };
    });
    await persistBatchMovies(toPersist);
    renderStatsTab();
    showToast(`¡Empate ★ ${selectedScoreKey} guardado!`, 'success');
    closeModal();
  };

  const renderDuelCard = (m, side) => {
    const imgUrl = m.backdropUrl || m.posterUrl;
    return `
      <button type="button" data-tb="pick-duel" data-side="${side}"
        class="duel-pick-card btn-tap text-left overflow-hidden flex flex-col">
        <div class="relative w-full" style="aspect-ratio:16/10; background:#141215;">
          ${imgUrl
            ? `<img src="${esc(imgUrl)}" alt="${esc(m.title)}" class="w-full h-full object-cover" />`
            : renderMoviePosterFallbackHtml(m, false)}
          <div class="movie-backdrop-grad"></div>
          ${m.year ? `<span class="absolute top-2 right-2 font-mono-num text-[9.5px] font-bold px-1.5 py-0.5 rounded-md text-white/90" style="background:rgba(0,0,0,0.65);">${m.year}</span>` : ''}
        </div>
        <div class="p-2.5 flex-1 flex flex-col justify-between gap-1">
          <div class="font-display text-xs sm:text-sm font-extrabold text-ink line-clamp-2 leading-tight">${esc(m.title)}</div>
          <div class="font-mono-num text-[10px] font-bold text-crimson">Elegir esta →</div>
        </div>
      </button>
    `;
  };

  const renderModal = () => {
    const grp = getActiveGroup();

    const groupChipsHtml = tieGroups.length > 1 ? `
      <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        ${tieGroups.map((g) => `
          <button type="button" data-tb="select-group" data-key="${g.scoreKey}"
            class="btn-tap chip-pill ${g.hasUnresolved ? 'is-gold' : ''} ${g.scoreKey === selectedScoreKey ? 'is-active' : ''}">
            ★ ${g.scoreKey} (${g.items.length})${g.hasUnresolved ? ' · !' : ' ✓'}
          </button>
        `).join('')}
      </div>
    ` : '';

    let contentHtml = '';
    if (mode === 'duel') {
      if (duel.done && duel.alreadyRanked) {
        contentHtml = `
          <div class="card-pro p-4 text-center space-y-3 anim-in">
            <div class="font-display text-sm font-extrabold text-ink">Las ${grp.items.length} películas con ★ ${grp.scoreKey} ya están desempatadas</div>
            <p class="text-xs text-inkMuted">Puedes ajustar puestos concretos en <strong>Orden manual</strong> o repetir los duelos desde cero.</p>
            <div class="grid grid-cols-2 gap-2">
              <button type="button" data-tb="restart-duel" class="btn-tap btn-gold-pro py-2.5 px-3 rounded-xl text-xs font-extrabold">⚔️ Repetir duelos</button>
              <button type="button" data-tb="switch-mode" data-mode="manual" class="btn-tap btn-secondary-pro py-2.5 px-3 rounded-xl text-xs font-bold">↕ Orden manual</button>
            </div>
          </div>
        `;
      } else if (duel.done) {
        contentHtml = `
          <div class="space-y-3 anim-in">
            <div class="hero-cinema p-3.5 text-center space-y-1">
              <div class="hero-top-rail"></div>
              <div class="font-mono-num text-[10px] font-bold uppercase tracking-widest text-amber-300">¡Duelos completados!</div>
              <div class="font-display text-base font-extrabold text-white">Nuevo orden para ★ ${grp.scoreKey}</div>
            </div>
            <div class="space-y-1.5">
              ${duel.sorted.map((m, idx) => `
                <div class="p-2.5 rounded-xl bg-surfaceAlt border flex items-center gap-2.5">
                  <span class="font-mono-num text-xs font-extrabold ${idx === 0 ? 'text-gold' : 'text-inkMuted'}" style="min-width:24px;">#${grp.startRank + idx}</span>
                  <div class="font-display text-xs sm:text-sm font-extrabold text-ink truncate flex-1">${esc(m.title)}</div>
                </div>
              `).join('')}
            </div>
            <div class="grid grid-cols-2 gap-2 pt-1">
              <button type="button" data-tb="restart-duel" class="btn-tap btn-secondary-pro py-2.5 rounded-xl text-xs font-bold">Repetir</button>
              <button type="button" data-tb="save-duel" class="btn-tap btn-primary-pro py-2.5 rounded-xl text-xs font-extrabold">Guardar orden</button>
            </div>
          </div>
        `;
      } else {
        const opponent = duel.sorted[duel.mid];
        const pct = Math.min(96, Math.round((duel.stepCount / Math.max(1, duel.estTotal)) * 100));
        contentHtml = `
          <div class="space-y-3 anim-in">
            <div class="space-y-1.5">
              <div class="flex items-center justify-between font-mono-num text-[10px] font-bold text-inkMuted">
                <span>DUELO ${duel.stepCount + 1} · ★ ${grp.scoreKey}</span>
                <span>Quedan ${duel.queue.length + 1} por colocar</span>
              </div>
              <div class="score-bar-track"><div class="score-bar-fill" style="width:${Math.max(8, pct)}%; background:linear-gradient(90deg,#E11D48,#F59E0B);"></div></div>
            </div>

            <div class="text-center font-display text-sm font-extrabold text-ink">¿Con cuál os quedáis por encima?</div>

            <div class="grid grid-cols-2 gap-2.5">
              ${renderDuelCard(duel.current, 'current')}
              ${renderDuelCard(opponent, 'opponent')}
            </div>
          </div>
        `;
      }
    } else {
      contentHtml = `
        <div class="space-y-2.5 anim-in">
          <p class="text-[11px] text-inkMuted">Sube o baja películas dentro del empate de <strong>★ ${grp.scoreKey}</strong>.</p>
          <div class="space-y-1.5">
            ${manualList.map((m, idx) => `
              <div class="p-2.5 rounded-xl bg-surfaceAlt border flex items-center justify-between gap-2">
                <div class="flex items-center gap-2.5 min-w-0 flex-1">
                  <span class="font-mono-num text-xs font-extrabold ${idx === 0 ? 'text-gold' : 'text-inkMuted'}" style="min-width:24px;">#${grp.startRank + idx}</span>
                  <div class="w-7 rounded-md overflow-hidden shrink-0 border" style="aspect-ratio:2/3;">
                    ${m.posterUrl
                      ? `<img src="${esc(m.posterUrl)}" alt="" class="w-full h-full object-cover" />`
                      : renderMoviePosterFallbackHtml(m, true)}
                  </div>
                  <div class="font-display text-xs sm:text-sm font-extrabold text-ink truncate">${esc(m.title)}</div>
                </div>
                <div class="flex items-center gap-1 shrink-0">
                  <button type="button" data-tb="move-up" data-idx="${idx}" ${idx === 0 ? 'disabled' : ''}
                    class="btn-tap btn-secondary-pro w-8 h-8 rounded-lg flex items-center justify-center font-bold text-sm disabled:opacity-40" aria-label="Subir">↑</button>
                  <button type="button" data-tb="move-down" data-idx="${idx}" ${idx === manualList.length - 1 ? 'disabled' : ''}
                    class="btn-tap btn-secondary-pro w-8 h-8 rounded-lg flex items-center justify-center font-bold text-sm disabled:opacity-40" aria-label="Bajar">↓</button>
                </div>
              </div>
            `).join('')}
          </div>
          <button type="button" data-tb="save-manual" class="btn-tap btn-primary-pro w-full py-2.5 rounded-xl text-xs sm:text-sm font-extrabold">
            Guardar orden de ★ ${grp.scoreKey}
          </button>
        </div>
      `;
    }

    openModal({
      title: `Desempatar Top · ${scopeLabel}`,
      subtitle: `Tramo ★ ${grp.scoreKey} (${grp.items.length} películas)`,
      bodyHtml: `
        <div class="space-y-3">
          ${groupChipsHtml}
          <div class="seg-rail grid-cols-2">
            <button type="button" data-tb="switch-mode" data-mode="duel" class="seg-tab is-crimson btn-tap ${mode === 'duel' ? 'is-active' : ''}">⚔️ Duelos 1 vs 1</button>
            <button type="button" data-tb="switch-mode" data-mode="manual" class="seg-tab is-crimson btn-tap ${mode === 'manual' ? 'is-active' : ''}">↕ Orden manual</button>
          </div>
          ${contentHtml}
        </div>
      `,
      actions: [{ label: 'Cerrar' }],
    });

    document.getElementById('modal-body').onclick = async (e) => {
      const btn = e.target.closest('[data-tb]');
      if (!btn) return;
      const act = btn.dataset.tb;

      if (act === 'select-group') {
        selectedScoreKey = btn.dataset.key;
        initGroupState();
        renderModal();
      } else if (act === 'switch-mode') {
        mode = btn.dataset.mode === 'manual' ? 'manual' : 'duel';
        renderModal();
      } else if (act === 'restart-duel') {
        initGroupState({ forceResetDuel: true });
        renderModal();
      } else if (act === 'pick-duel') {
        if (!duel || duel.done || !duel.current) return;
        const side = btn.dataset.side;
        duel.stepCount += 1;
        if (side === 'current') duel.hi = duel.mid;
        else duel.lo = duel.mid + 1;
        if (duel.lo >= duel.hi) {
          duel.sorted.splice(duel.lo, 0, duel.current);
          if (duel.queue.length === 0) {
            duel.current = null;
            duel.done = true;
            manualList = [...duel.sorted];
            try { if (navigator.vibrate) navigator.vibrate([10, 30, 14]); } catch (err) {}
          } else {
            duel.current = duel.queue.shift();
            duel.lo = 0;
            duel.hi = duel.sorted.length;
            duel.mid = Math.floor((duel.lo + duel.hi) / 2);
          }
        } else {
          duel.mid = Math.floor((duel.lo + duel.hi) / 2);
        }
        renderModal();
      } else if (act === 'save-duel') {
        btn.disabled = true;
        btn.textContent = 'Guardando...';
        await saveOrderedMovies(duel.sorted);
      } else if (act === 'move-up') {
        const idx = Number(btn.dataset.idx);
        if (idx > 0) {
          [manualList[idx - 1], manualList[idx]] = [manualList[idx], manualList[idx - 1]];
          renderModal();
        }
      } else if (act === 'move-down') {
        const idx = Number(btn.dataset.idx);
        if (idx >= 0 && idx < manualList.length - 1) {
          [manualList[idx + 1], manualList[idx]] = [manualList[idx], manualList[idx + 1]];
          renderModal();
        }
      } else if (act === 'save-manual') {
        btn.disabled = true;
        btn.textContent = 'Guardando...';
        await saveOrderedMovies(manualList);
      }
    };
  };

  renderModal();
}

function buildMonthlyBarChartHtml(watched, yearFilter = 'all') {
  const isFixedYear = yearFilter && yearFilter !== 'all';
  const is12m = isFixedYear || uiState.statsMonthScope === '12m';
  const months = [];

  if (isFixedYear) {
    const yr = Number(yearFilter);
    for (let moIdx = 0; moIdx < 12; moIdx++) {
      const key = `${yr}-${String(moIdx + 1).padStart(2, '0')}`;
      const shortLbl = MONTHS_SHORT_ES[moIdx];
      months.push({
        key,
        label: shortLbl.slice(0, 1).toUpperCase(),
        fullTitle: formatMonthTitle(key),
        items: [],
      });
    }
  } else {
    const count = is12m ? 12 : 6;
    const now = new Date();
    for (let i = count - 1; i >= 0; i--) {
      const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      const shortLbl = MONTHS_SHORT_ES[dt.getMonth()];
      months.push({
        key,
        label: is12m ? shortLbl.slice(0, 1).toUpperCase() : (shortLbl.charAt(0).toUpperCase() + shortLbl.slice(1)),
        fullTitle: formatMonthTitle(key),
        items: [],
      });
    }
  }

  watched.forEach((m) => {
    const k = String(m.dateWatched || '').slice(0, 7);
    const found = months.find((x) => x.key === k);
    if (found) found.items.push(m);
  });

  const maxCnt = Math.max(1, ...months.map((x) => x.items.length));
  const sel = months.find((x) => x.key === uiState.statsSelectedMonth) || null;

  return `
    <div class="card-pro p-4 space-y-3">
      <div class="flex items-center justify-between gap-2">
        <div>
          <h3 class="font-display text-sm font-extrabold text-ink">Ritmo mensual${isFixedYear ? ` · ${yearFilter}` : ''}</h3>
          <p class="text-[11px] text-inkMuted">Toca un mes para ver las películas vistas</p>
        </div>
        ${!isFixedYear ? `
          <div class="seg-rail grid-cols-2 shrink-0" style="width:94px;">
            <button type="button" data-stats-mscope="6m" class="seg-tab btn-tap ${!is12m ? 'is-active' : ''}" style="height:26px; font-size:10.5px;">6M</button>
            <button type="button" data-stats-mscope="12m" class="seg-tab btn-tap ${is12m ? 'is-active' : ''}" style="height:26px; font-size:10.5px;">12M</button>
          </div>
        ` : `<span class="font-mono-num text-[10px] font-bold text-gold">Ene–Dic</span>`}
      </div>

      <div class="grid grid-cols-6 gap-2 items-end h-32 pt-2" style="${is12m ? 'grid-template-columns:repeat(12,minmax(0,1fr)); gap:4px;' : ''}">
        ${months.map((mo) => {
          const n = mo.items.length;
          const hPct = n > 0 ? Math.max(14, Math.round((n / maxCnt) * 100)) : 6;
          const isSel = uiState.statsSelectedMonth === mo.key;
          const barBg = isSel
            ? 'linear-gradient(180deg,#FBBF24,#D97706)'
            : (n > 0 ? 'linear-gradient(180deg,#E11D48,#9F1239)' : 'rgba(15,23,28,0.08)');
          return `
            <button type="button" data-stats-month="${mo.key}" class="btn-tap flex flex-col items-center gap-1.5 h-full justify-end">
              <span class="font-mono-num text-[10px] font-extrabold ${isSel ? 'text-gold' : (n > 0 ? 'text-ink' : 'opacity-50')}">${n > 0 ? n : ''}</span>
              <div style="width:100%; max-width:${is12m ? '18px' : '34px'}; height:${hPct}%; border-radius:7px 7px 3px 3px; background:${barBg}; transition:height 0.3s ease;"></div>
              <span class="font-mono-num text-[9.5px] font-semibold uppercase ${isSel ? 'text-gold' : 'text-inkMuted'}">${mo.label}</span>
            </button>
          `;
        }).join('')}
      </div>

      ${sel ? `
        <div class="p-3 rounded-xl bg-surfaceAlt border space-y-1.5 anim-in">
          <div class="flex items-center justify-between text-xs font-bold">
            <span>${esc(sel.fullTitle)}</span>
            <span class="font-mono-num text-crimson">${sel.items.length} ${sel.items.length === 1 ? 'película' : 'películas'}</span>
          </div>
          ${sel.items.length > 0 ? `
            <div class="flex flex-wrap gap-1.5 pt-0.5">
              ${sel.items.slice(0, 8).map((m) => `
                <button type="button" data-action="open-movie-detail" data-id="${esc(m.id)}"
                  class="btn-tap chip-pill" style="height:24px; font-size:10.5px;">
                  <span class="truncate" style="max-width:120px;">${esc(m.title)}</span>
                  ${(() => { const vs = getMovieVoteState(m); if (vs.isHiddenForMe) return '<strong class="text-gold">🔒</strong>'; if (vs.waitingOnOther) return '<strong class="text-inkMuted">⏳</strong>'; return m.ratingAvg !== null ? `<strong class="text-gold">★${fmtScore(m.ratingAvg)}</strong>` : ''; })()}
                </button>
              `).join('')}
              ${sel.items.length > 8 ? `<span class="text-[10.5px] text-inkMuted font-bold">+${sel.items.length - 8} más</span>` : ''}
            </div>
          ` : `<div class="text-[11px] text-inkMuted">Sin películas registradas este mes.</div>`}
        </div>
      ` : ''}
    </div>
  `;
}

function renderStatsTab() {
  const container = document.getElementById('view-stats');
  if (!container) return;

  const tvCount = movies.filter(isTvItem).length;
  if (uiState.statsMedia === 'tv' && tvCount === 0) uiState.statsMedia = 'movie';
  const mediaType = uiState.statsMedia || 'movie';
  const wantTv = mediaType === 'tv';

  const availYears = getAvailableWatchedYears(mediaType);
  if (uiState.statsYear !== 'all' && !availYears.includes(uiState.statsYear)) {
    uiState.statsYear = 'all';
  }
  const yearFilter = uiState.statsYear || 'all';
  const st = computeCinemaStats(mediaType, yearFilter);

  const mediaSwitcherHtml = tvCount > 0 ? `
    <div class="seg-rail grid-cols-2">
      <button type="button" data-stats-media="movie" class="seg-tab is-crimson btn-tap ${!wantTv ? 'is-active' : ''}">🎬 Stats de Pelis</button>
      <button type="button" data-stats-media="tv" class="seg-tab is-crimson btn-tap ${wantTv ? 'is-active' : ''}">📺 Stats de Series</button>
    </div>
  ` : '';

  const yearFilterHtml = availYears.length > 0 ? `
    <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
      <button type="button" data-stats-year="all" class="btn-tap chip-pill ${yearFilter === 'all' ? 'is-active' : ''}">
        Histórico
      </button>
      ${availYears.map((yr) => `
        <button type="button" data-stats-year="${yr}" class="btn-tap chip-pill is-gold ${yearFilter === yr ? 'is-active' : ''}">
          ${yr}
        </button>
      `).join('')}
    </div>
  ` : '';

  if (st.watched.length === 0) {
    container.innerHTML = `
      ${mediaSwitcherHtml}
      ${yearFilterHtml}
      <div class="card-pro border-dashed p-8 text-center space-y-2">
        <div class="font-display text-base font-extrabold text-ink">Aún no hay ${wantTv ? 'series terminadas' : 'películas vistas'}${yearFilter !== 'all' ? ` en ${yearFilter}` : ''}</div>
        <p class="text-xs text-inkMuted">Registra y puntúa ${wantTv ? 'una serie terminada' : 'vuestra primera película'} para activar estas estadísticas.</p>
      </div>
    `;
    return;
  }

  let strictText = 'Empate técnico en exigencia';
  if (st.avgSebas !== null && st.avgRaquel !== null) {
    const d = st.avgSebas - st.avgRaquel;
    if (Math.abs(d) >= 0.05) {
      strictText = d < 0
        ? `${profiles.sebas.name} es un poco más exigente`
        : `${profiles.raquel.name} es un poco más exigente`;
    }
  }

  const maxBucket = Math.max(1, ...st.buckets.map((b) => Math.max(b.sebas, b.raquel)));
  const wrappedBtnLbl = yearFilter !== 'all' ? `Wrapped ${yearFilter} PNG` : 'Wrapped / PNG';

  container.innerHTML = `
    ${mediaSwitcherHtml}
    ${yearFilterHtml}

    ${st.hiddenForMe.length > 0 ? `
      <button type="button" data-action="go-diary-partial"
        class="btn-tap w-full p-3 rounded-2xl text-left flex items-center justify-between gap-2.5"
        style="background:linear-gradient(135deg, rgba(217,119,6,0.12), rgba(159,18,57,0.08)); border:1px solid rgba(217,119,6,0.34);">
        <div class="min-w-0">
          <div class="font-display text-xs font-extrabold text-ink truncate">🔒 ${st.hiddenForMe.length} ${st.hiddenForMe.length === 1 ? 'película oculta' : 'películas ocultas'} esperando tu nota</div>
          <div class="text-[10.5px] text-inkMuted truncate">No cuentan en tus medias ni en el Top 10 hasta que votes</div>
        </div>
        <span class="font-mono-num text-[11px] font-extrabold text-gold shrink-0">Ver →</span>
      </button>
    ` : ''}

    <!-- Hero Afinidad de Pareja -->
    <div class="hero-cinema p-4 sm:p-5 space-y-4 anim-in">
      <div class="hero-top-rail"></div>
      <div class="flex items-start justify-between gap-3 relative z-10">
        <div class="min-w-0">
          <span class="font-mono-num text-[9.5px] font-bold uppercase tracking-widest text-amber-300">Afinidad de pareja${yearFilter !== 'all' ? ` · ${yearFilter}` : ''}</span>
          <div class="flex items-baseline gap-2 mt-1">
            <span class="font-display text-3xl font-extrabold text-white tabular-nums leading-none">${st.affinityPct !== null ? `${st.affinityPct}%` : '—'}</span>
            ${st.meanAbsDiff !== null ? `<span class="font-mono-num text-xs font-semibold text-white/65">Δ medio ${st.meanAbsDiff.toFixed(2)}</span>` : ''}
          </div>
          <p class="text-xs text-white/75 mt-1">${esc(strictText)} · ${st.exactMatches.length} acuerdos exactos</p>
        </div>

        ${!wantTv ? `
          <button type="button" data-action="open-recap-png" data-year="${esc(yearFilter)}" class="btn-tap btn-gold-pro px-3 py-1.5 rounded-xl text-[11px] font-extrabold shrink-0">
            ${esc(wrappedBtnLbl)}
          </button>
        ` : ''}
      </div>

      <div class="grid grid-cols-2 gap-2.5 pt-2 border-t border-white/10 relative z-10">
        <div class="p-2.5 rounded-xl bg-white/10 border border-white/10 flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            ${renderAvatarHtml('sebas', 'w-7 h-7 text-[10px]')}
            <div class="min-w-0">
              <div class="text-xs font-extrabold text-white truncate">${esc(profiles.sebas.name)}</div>
              <div class="font-mono-num text-[9.5px] text-white/60">Media</div>
            </div>
          </div>
          <span class="font-display text-xl font-extrabold text-white tabular-nums">${st.avgSebas !== null ? st.avgSebas.toFixed(2) : '—'}</span>
        </div>

        <div class="p-2.5 rounded-xl bg-white/10 border border-white/10 flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            ${renderAvatarHtml('raquel', 'w-7 h-7 text-[10px]')}
            <div class="min-w-0">
              <div class="text-xs font-extrabold text-white truncate">${esc(profiles.raquel.name)}</div>
              <div class="font-mono-num text-[9.5px] text-white/60">Media</div>
            </div>
          </div>
          <span class="font-display text-xl font-extrabold text-white tabular-nums">${st.avgRaquel !== null ? st.avgRaquel.toFixed(2) : '—'}</span>
        </div>
      </div>
    </div>

    <!-- 4 KPIs -->
    <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
      <div class="kpi-card" style="--kpi-col:#E11D48;">
        <div class="font-mono-num text-[10px] font-bold uppercase tracking-wider text-inkMuted">${wantTv ? 'Terminadas' : 'Vistas'}</div>
        <div class="font-display text-2xl font-extrabold text-ink tabular-nums mt-1 leading-none">${st.watched.length}</div>
        <div class="text-[10.5px] text-inkMuted mt-1">${st.rewatchCount > 0 ? `+${st.rewatchCount} ${st.rewatchCount === 1 ? 'rewatch' : 'rewatches'}` : `${st.bothRated.length} votadas ambos`}</div>
      </div>
      <div class="kpi-card" style="--kpi-col:#F59E0B;">
        <div class="font-mono-num text-[10px] font-bold uppercase tracking-wider text-inkMuted">Nota media</div>
        <div class="font-display text-2xl font-extrabold text-gold tabular-nums mt-1 leading-none">${st.avgGlobal !== null ? st.avgGlobal.toFixed(2) : '—'}</div>
        <div class="text-[10.5px] text-inkMuted mt-1">${st.doubleFives.length} dobles 5.0</div>
      </div>
      <div class="kpi-card" style="--kpi-col:#0284C7;">
        <div class="font-mono-num text-[10px] font-bold uppercase tracking-wider text-inkMuted">Horas cine</div>
        <div class="font-display text-2xl font-extrabold text-ink tabular-nums mt-1 leading-none">${st.totalHours > 0 ? `${st.totalHours}h` : '—'}</div>
        <div class="text-[10.5px] text-inkMuted mt-1">${st.totalMins > 0 ? `${st.totalMins} min` : 'Conecta TMDB'}</div>
      </div>
      <div class="kpi-card" style="--kpi-col:#059669;">
        <div class="font-mono-num text-[10px] font-bold uppercase tracking-wider text-inkMuted">Por ver</div>
        <div class="font-display text-2xl font-extrabold text-emerald tabular-nums mt-1 leading-none">${st.watchlist.length}</div>
        <div class="text-[10.5px] text-inkMuted mt-1">en cartera</div>
      </div>
    </div>

    <!-- Top 10 Ranking Histórico -->
    ${buildTopRankingCardHtml(mediaType, yearFilter)}

    <!-- ¿Quién elige mejores pelis? -->
    ${buildProposalsCardHtml(st.proposals)}

    <!-- Sagas y Franquicias (solo Pelis) -->
    ${!wantTv ? buildSagasCardHtml(st.sagas) : ''}

    <!-- Estudios, Directores y Reparto -->
    ${buildPeopleStudiosCardHtml(st)}

    <!-- Vosotros vs el Mundo (Hot Takes) -->
    ${buildHotTakesCardHtml(st.hotTakes)}

    <!-- Obras Maestras (5.0 ambos) -->
    ${st.doubleFives.length > 0 ? `
      <div class="card-pro p-4 space-y-2.5" style="border-color:rgba(217,119,6,0.36);">
        <div class="flex items-center justify-between gap-2">
          <div>
            <h3 class="font-display text-sm font-extrabold text-ink">Hall of Fame · Doble 5.0</h3>
            <p class="text-[11px] text-inkMuted">Títulos en los que ambos pusisteis un 5.0</p>
          </div>
          <span class="score-badge is-50"><span class="star-glyph">★</span> ${st.doubleFives.length}</span>
        </div>
        <div class="flex flex-wrap gap-1.5">
          ${st.doubleFives.map((m) => `
            <button type="button" data-action="open-movie-detail" data-id="${esc(m.id)}"
              class="btn-tap chip-pill" style="border-color:rgba(217,119,6,0.35); color:var(--ink);">
              <span class="star-glyph text-gold">★</span>
              <span>${esc(m.title)}</span>
            </button>
          `).join('')}
        </div>
      </div>
    ` : ''}

    <!-- Mayores Polémicas (Δ) -->
    ${st.biggestClashes.length > 0 ? `
      <div class="card-pro p-4 space-y-2.5">
        <div class="flex items-center justify-between gap-2">
          <div>
            <h3 class="font-display text-sm font-extrabold text-ink">Mayores polémicas</h3>
            <p class="text-[11px] text-inkMuted">Títulos con mayor diferencia de opinión</p>
          </div>
          <span class="font-mono-num text-[10.5px] font-bold text-crimson">Top Δ</span>
        </div>
        <div class="space-y-2">
          ${st.biggestClashes.map(({ movie: m, diff }) => `
            <button type="button" data-action="open-movie-detail" data-id="${esc(m.id)}"
              class="btn-tap w-full p-2.5 rounded-xl bg-surfaceAlt border flex items-center justify-between gap-2 text-left">
              <div class="min-w-0 flex-1">
                <div class="font-display text-xs sm:text-sm font-extrabold text-ink truncate">${esc(m.title)}</div>
                <div class="font-mono-num text-[10.5px] text-inkMuted mt-0.5">
                  <span style="color:${profiles.sebas.color}; font-weight:700;">${esc(profiles.sebas.name)} ${fmtScore(m.ratingSebas)}</span>
                  ·
                  <span style="color:${profiles.raquel.color}; font-weight:700;">${esc(profiles.raquel.name)} ${fmtScore(m.ratingRaquel)}</span>
                </div>
              </div>
              <span class="score-badge is-low shrink-0">Δ ${diff.toFixed(1)}</span>
            </button>
          `).join('')}
        </div>
      </div>
    ` : ''}

    <!-- Distribución de Notas -->
    <div class="card-pro p-4 space-y-3">
      <div class="flex items-center justify-between gap-2">
        <div>
          <h3 class="font-display text-sm font-extrabold text-ink">Distribución de notas</h3>
          <p class="text-[11px] text-inkMuted">Cómo repartís vuestras puntuaciones</p>
        </div>
        <div class="flex items-center gap-2 text-[10.5px] font-bold">
          <span class="inline-flex items-center gap-1"><span class="w-2 h-2 rounded-full" style="background:${profiles.sebas.color};"></span>${esc(profiles.sebas.name)}</span>
          <span class="inline-flex items-center gap-1"><span class="w-2 h-2 rounded-full" style="background:${profiles.raquel.color};"></span>${esc(profiles.raquel.name)}</span>
        </div>
      </div>
      <div class="space-y-2.5">
        ${st.buckets.map((b) => {
          const wS = b.sebas > 0 ? Math.max(6, Math.round((b.sebas / maxBucket) * 100)) : 0;
          const wR = b.raquel > 0 ? Math.max(6, Math.round((b.raquel / maxBucket) * 100)) : 0;
          return `
            <div class="space-y-1">
              <div class="flex items-center justify-between font-mono-num text-[10.5px] font-bold">
                <span class="text-inkMuted">${b.label}</span>
                <span><span style="color:${profiles.sebas.color};">${b.sebas}</span> · <span style="color:${profiles.raquel.color};">${b.raquel}</span></span>
              </div>
              <div class="space-y-1">
                <div class="score-bar-track"><div class="score-bar-fill" style="width:${wS}%; background:${profiles.sebas.color};"></div></div>
                <div class="score-bar-track"><div class="score-bar-fill" style="width:${wR}%; background:${profiles.raquel.color};"></div></div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>

    <!-- Ritmo Mensual -->
    ${buildMonthlyBarChartHtml(st.watched, yearFilter)}

    <!-- Géneros más vistos -->
    ${st.topGenres.length > 0 ? `
      <div class="card-pro p-4 space-y-2.5">
        <h3 class="font-display text-sm font-extrabold text-ink">Géneros más vistos</h3>
        <div class="space-y-2">
          ${st.topGenres.map(([gName, cnt]) => {
            const pct = Math.max(8, Math.round((cnt / st.topGenres[0][1]) * 100));
            return `
              <div class="space-y-1">
                <div class="flex items-center justify-between text-xs font-bold">
                  <span>${esc(gName)}</span>
                  <span class="font-mono-num text-inkMuted">${cnt}</span>
                </div>
                <div class="score-bar-track"><div class="score-bar-fill" style="width:${pct}%; background:var(--accent);"></div></div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    ` : ''}
  `;
}

window.computeCinemaStats = computeCinemaStats;
window.renderStatsTab = renderStatsTab;
window.openTopTieBreakerModal = openTopTieBreakerModal;
window.openEntityMoviesModal = openEntityMoviesModal;
