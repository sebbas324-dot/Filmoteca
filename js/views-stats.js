// =========================================================================
// FILMOTECA v1.0 — MÓDULO LAZY: ESTADÍSTICAS DE PAREJA (100% SVG/CSS NATIVO)
// =========================================================================
function computeCinemaStats() {
  const watched = movies.filter((m) => m.status === 'watched');
  const watchlist = movies.filter((m) => m.status === 'watchlist');
  const hiddenForMe = watched.filter((m) => getMovieVoteState(m).isHiddenForMe);

  // Nunca incluir notas ocultas en promedios, distribución ni Top 10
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

  // Distribución por tramos [0-2, 2-3, 3-3.9, 4-4.5, 4.6-5]
  const buckets = [
    { label: '< 3.0',  test: (v) => v < 3.0 },
    { label: '3.0–3.5', test: (v) => v >= 3.0 && v <= 3.5 },
    { label: '3.6–4.0', test: (v) => v > 3.5 && v <= 4.0 },
    { label: '4.1–4.5', test: (v) => v > 4.0 && v <= 4.5 },
    { label: '4.6–5.0', test: (v) => v > 4.5 },
  ].map((b) => ({
    label: b.label,
    sebas: ratedSebas.filter((m) => b.test(m.ratingSebas)).length,
    raquel: ratedRaquel.filter((m) => b.test(m.ratingRaquel)).length,
  }));

  // Géneros
  const genreCounts = {};
  watched.forEach((m) => (m.genres || []).forEach((g) => { genreCounts[g] = (genreCounts[g] || 0) + 1; }));
  const topGenres = Object.entries(genreCounts).sort((a, b) => b[1] - a[1]).slice(0, 6);

  // Top 10 histórico
  const topRated = [...globalAvgList]
    .sort((a, b) => (b.ratingAvg - a.ratingAvg) || ((getRatingDiff(a) ?? 9) - (getRatingDiff(b) ?? 9)) || a.title.localeCompare(b.title, 'es'))
    .slice(0, 10);

  return {
    watched, watchlist, bothRated, hiddenForMe,
    avgSebas, avgRaquel, avgGlobal,
    meanAbsDiff, affinityPct,
    exactMatches, doubleFives, biggestClashes,
    totalMins, totalHours,
    buckets, topGenres, topRated,
  };
}

function buildMonthlyBarChartHtml(watched) {
  const is12m = uiState.statsMonthScope === '12m';
  const count = is12m ? 12 : 6;
  const now = new Date();
  const months = [];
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
          <h3 class="font-display text-sm font-extrabold text-ink">Ritmo mensual</h3>
          <p class="text-[11px] text-inkMuted">Toca un mes para ver las películas vistas</p>
        </div>
        <div class="seg-rail grid-cols-2 shrink-0" style="width:94px;">
          <button type="button" data-stats-mscope="6m" class="seg-tab btn-tap ${!is12m ? 'is-active' : ''}" style="height:26px; font-size:10.5px;">6M</button>
          <button type="button" data-stats-mscope="12m" class="seg-tab btn-tap ${is12m ? 'is-active' : ''}" style="height:26px; font-size:10.5px;">12M</button>
        </div>
      </div>

      <div class="grid ${is12m ? 'grid-cols-6' : 'grid-cols-6'} gap-2 items-end h-32 pt-2" style="${is12m ? 'grid-template-columns:repeat(12,minmax(0,1fr)); gap:4px;' : ''}">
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

  const st = computeCinemaStats();
  if (st.watched.length === 0) {
    container.innerHTML = `
      <div class="card-pro border-dashed p-8 text-center space-y-2">
        <div class="font-display text-base font-extrabold text-ink">Aún no hay películas vistas</div>
        <p class="text-xs text-inkMuted">Registra y puntúa vuestra primera película para activar las estadísticas de afinidad.</p>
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

  container.innerHTML = `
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
          <span class="font-mono-num text-[9.5px] font-bold uppercase tracking-widest text-amber-300">Afinidad de pareja</span>
          <div class="flex items-baseline gap-2 mt-1">
            <span class="font-display text-3xl font-extrabold text-white tabular-nums leading-none">${st.affinityPct !== null ? `${st.affinityPct}%` : '—'}</span>
            ${st.meanAbsDiff !== null ? `<span class="font-mono-num text-xs font-semibold text-white/65">Δ medio ${st.meanAbsDiff.toFixed(2)}</span>` : ''}
          </div>
          <p class="text-xs text-white/75 mt-1">${esc(strictText)} · ${st.exactMatches.length} acuerdos exactos</p>
        </div>

        <button type="button" data-action="open-recap-png" class="btn-tap btn-gold-pro px-3 py-1.5 rounded-xl text-[11px] font-extrabold shrink-0">
          Resumen PNG
        </button>
      </div>

      <!-- Comparativa de medias Sebas vs Raquel -->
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
        <div class="font-mono-num text-[10px] font-bold uppercase tracking-wider text-inkMuted">Vistas</div>
        <div class="font-display text-2xl font-extrabold text-ink tabular-nums mt-1 leading-none">${st.watched.length}</div>
        <div class="text-[10.5px] text-inkMuted mt-1">${st.bothRated.length} votadas ambos</div>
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

    <!-- Obras Maestras (5.0 ambos) -->
    ${st.doubleFives.length > 0 ? `
      <div class="card-pro p-4 space-y-2.5" style="border-color:rgba(217,119,6,0.36);">
        <div class="flex items-center justify-between gap-2">
          <div>
            <h3 class="font-display text-sm font-extrabold text-ink">Hall of Fame · Doble 5.0</h3>
            <p class="text-[11px] text-inkMuted">Películas en las que ambos pusisteis un 5.0</p>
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
            <p class="text-[11px] text-inkMuted">Películas con mayor diferencia de opinión</p>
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

    <!-- Distribución de Notas (Sebas vs Raquel) -->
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
    ${buildMonthlyBarChartHtml(st.watched)}

    <!-- Géneros más vistos (si TMDB enriqueció) -->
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

    <!-- Top 10 Ranking Histórico -->
    <div class="card-pro p-4 space-y-2.5">
      <div class="flex items-center justify-between">
        <h3 class="font-display text-sm font-extrabold text-ink">Top 10 histórico</h3>
        <span class="font-mono-num text-[10.5px] text-inkMuted">Por media</span>
      </div>
      <div class="space-y-1.5">
        ${st.topRated.map((m, idx) => `
          <button type="button" data-action="open-movie-detail" data-id="${esc(m.id)}"
            class="btn-tap w-full p-2.5 rounded-xl bg-surfaceAlt border flex items-center justify-between gap-2 text-left">
            <div class="flex items-center gap-2.5 min-w-0 flex-1">
              <span class="font-mono-num text-xs font-extrabold w-5 text-center shrink-0 ${idx < 3 ? 'text-gold' : 'text-inkMuted'}">#${idx + 1}</span>
              <div class="min-w-0 flex-1">
                <div class="font-display text-xs sm:text-sm font-extrabold text-ink truncate">${esc(m.title)}</div>
                <div class="font-mono-num text-[10px] text-inkMuted">
                  ${profiles.sebas.initials} ${fmtScore(m.ratingSebas)} · ${profiles.raquel.initials} ${fmtScore(m.ratingRaquel)}
                </div>
              </div>
            </div>
            <span class="score-badge ${getScoreBadgeClass(m.ratingAvg)} shrink-0"><span class="star-glyph">★</span> ${fmtScore(m.ratingAvg)}</span>
          </button>
        `).join('')}
      </div>
    </div>
  `;
}

window.renderStatsTab = renderStatsTab;
