// =========================================================================
// FILMOTECA v1.0 — MÓDULO LAZY: RULETA DE "POR VER" (SELECTOR ALEATORIO)
// =========================================================================
const rouletteState = {
  maxRuntime: 0, // 0 = cualquiera, 100, 120
  genre: 'all',
  proposer: 'all',
  rolling: false,
  winnerId: '',
  rafId: null,
};

function getRoulettePool() {
  return movies.filter((m) => {
    if (m.status !== 'watchlist') return false;
    if (rouletteState.maxRuntime > 0 && m.runtime && m.runtime > rouletteState.maxRuntime) return false;
    if (rouletteState.genre !== 'all' && !(m.genres || []).includes(rouletteState.genre)) return false;
    if (rouletteState.proposer !== 'all' && normStr(m.proposedBy) !== normStr(rouletteState.proposer)) return false;
    return true;
  });
}

function openRouletteModal() {
  if (rouletteState.rafId) {
    cancelAnimationFrame(rouletteState.rafId);
    rouletteState.rafId = null;
  }
  rouletteState.rolling = false;

  const renderModal = (reelItems = null) => {
    const pool = getRoulettePool();
    const winner = rouletteState.winnerId ? movies.find((m) => m.id === rouletteState.winnerId) : null;
    const allWatchGenres = [...new Set(movies.filter((m) => m.status === 'watchlist').flatMap((m) => m.genres || []))].slice(0, 8);

    const stageHtml = reelItems ? `
      <div class="reel-stage space-y-3">
        <div class="font-mono-num text-[9.5px] font-extrabold uppercase tracking-widest text-amber-300 text-center">Girando cartelera...</div>
        <div id="fm-reel-window" class="reel-window">
          <div class="reel-focus-frame"></div>
          <div id="fm-reel-track" class="reel-track">
            ${reelItems.map((m) => `
              <div class="reel-card">
                <div class="flex-1 overflow-hidden">
                  ${m.posterUrl
                    ? `<img src="${esc(m.posterUrl)}" alt="" class="w-full h-full object-cover" />`
                    : renderMoviePosterFallbackHtml(m, true)}
                </div>
                <div class="p-1.5 text-[9.5px] font-display font-bold text-white truncate text-center" style="background:rgba(10,8,10,0.88);">
                  ${esc(m.title)}
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    ` : (winner ? `
      <div class="hero-cinema p-4 space-y-3 anim-in">
        <div class="hero-top-rail"></div>
        <div class="text-center font-mono-num text-[10px] font-bold uppercase tracking-widest text-amber-300">¡Hoy toca ver!</div>
        <div class="flex items-center gap-3 relative z-10">
          <div class="w-16 rounded-xl overflow-hidden shrink-0 border border-white/15" style="aspect-ratio:2/3;">
            ${winner.posterUrl
              ? `<img src="${esc(winner.posterUrl)}" alt="" class="w-full h-full object-cover" />`
              : renderMoviePosterFallbackHtml(winner, true)}
          </div>
          <div class="min-w-0 flex-1">
            <div class="font-display text-lg font-extrabold text-white leading-tight">${esc(winner.title)}</div>
            <div class="font-mono-num text-[11px] text-white/75 mt-1">
              ${[winner.year || '', formatRuntime(winner.runtime), (winner.genres || []).slice(0, 2).join(', ')].filter(Boolean).join(' · ') || 'En vuestra lista Por ver'}
            </div>
            ${winner.overview ? `<p class="text-[11px] text-white/70 line-clamp-2 mt-1.5">${esc(winner.overview)}</p>` : ''}
          </div>
        </div>
        <div class="grid grid-cols-2 gap-2 pt-1 relative z-10">
          <button type="button" data-rl="roll" class="btn-tap py-2.5 rounded-xl bg-white/10 border border-white/15 text-xs font-bold text-white">
            Girar otra vez
          </button>
          <button type="button" data-rl="watch-winner" data-id="${esc(winner.id)}" class="btn-tap btn-gold-pro py-2.5 rounded-xl text-xs font-extrabold">
            Puntuar tras verla →
          </button>
        </div>
      </div>
    ` : `
      <div class="hero-cinema p-5 text-center space-y-2">
        <div class="hero-top-rail"></div>
        <div class="font-display text-base font-extrabold text-white">¿Qué vemos hoy?</div>
        <p class="text-xs text-white/70">${pool.length} ${pool.length === 1 ? 'película disponible' : 'películas disponibles'} con estos filtros.</p>
      </div>
    `);

    const bodyHtml = `
      <div class="space-y-3.5">
        ${stageHtml}

        ${!winner ? `
          <button type="button" data-rl="roll" ${pool.length === 0 || rouletteState.rolling ? 'disabled' : ''}
            class="btn-tap btn-primary-pro w-full py-3 rounded-xl font-display text-sm font-extrabold disabled:opacity-40">
            ${rouletteState.rolling ? 'Eligiendo...' : (pool.length > 0 ? `Girar ruleta (${pool.length} pelis)` : 'Sin películas con estos filtros')}
          </button>
        ` : ''}

        <div class="card-pro p-3.5 space-y-3">
          <div class="space-y-1.5">
            <div class="font-mono-num text-[9.5px] font-bold uppercase tracking-wider text-inkMuted">Duración máxima</div>
            <div class="flex flex-wrap gap-1.5">
              ${[{ v: 0, l: 'Cualquiera' }, { v: 100, l: '≤ 100 min' }, { v: 120, l: '≤ 2 horas' }].map((o) => `
                <button type="button" data-rl="max-rt" data-val="${o.v}" class="btn-tap chip-pill ${rouletteState.maxRuntime === o.v ? 'is-active' : ''}">${o.l}</button>
              `).join('')}
            </div>
          </div>

          ${allWatchGenres.length > 0 ? `
            <div class="space-y-1.5">
              <div class="font-mono-num text-[9.5px] font-bold uppercase tracking-wider text-inkMuted">Género</div>
              <div class="flex flex-wrap gap-1.5">
                <button type="button" data-rl="genre" data-val="all" class="btn-tap chip-pill ${rouletteState.genre === 'all' ? 'is-active' : ''}">Todos</button>
                ${allWatchGenres.map((g) => `
                  <button type="button" data-rl="genre" data-val="${esc(g)}" class="btn-tap chip-pill ${rouletteState.genre === g ? 'is-active' : ''}">${esc(g)}</button>
                `).join('')}
              </div>
            </div>
          ` : ''}
        </div>
      </div>
    `;

    openModal({
      title: 'Ruleta · Por ver',
      subtitle: 'Deja que el azar elija la película de hoy',
      bodyHtml,
      actions: [{ label: 'Cerrar' }],
    });

    document.getElementById('modal-body').onclick = (e) => {
      const btn = e.target.closest('[data-rl]');
      if (!btn) return;
      const act = btn.dataset.rl;
      if (act === 'max-rt') {
        rouletteState.maxRuntime = Number(btn.dataset.val) || 0;
        rouletteState.winnerId = '';
        renderModal();
      } else if (act === 'genre') {
        rouletteState.genre = btn.dataset.val || 'all';
        rouletteState.winnerId = '';
        renderModal();
      } else if (act === 'watch-winner') {
        const id = btn.dataset.id;
        closeModal();
        startEditingMovie(id, { forceWatched: true });
      } else if (act === 'roll') {
        spinMovieRoulette(renderModal);
      }
    };
  };

  renderModal();
}

function spinMovieRoulette(renderModal) {
  const pool = getRoulettePool();
  if (pool.length === 0) return;

  const candidates = pool.length > 1 ? pool.filter((m) => m.id !== rouletteState.winnerId) : pool;
  const winner = candidates[Math.floor(Math.random() * candidates.length)] || pool[0];

  if (pool.length === 1) {
    rouletteState.winnerId = winner.id;
    renderModal();
    return;
  }

  const stopIdx = 20;
  const reel = [];
  for (let i = 0; i < 26; i++) {
    reel.push(i === stopIdx ? winner : pool[Math.floor(Math.random() * pool.length)]);
  }

  rouletteState.rolling = true;
  rouletteState.winnerId = '';
  renderModal(reel);

  requestAnimationFrame(() => {
    const vp = document.getElementById('fm-reel-window');
    const track = document.getElementById('fm-reel-track');
    if (!vp || !track) {
      rouletteState.rolling = false;
      rouletteState.winnerId = winner.id;
      renderModal();
      return;
    }

    const stride = 122; // 112px card + 10px gap
    const targetShift = Math.max(0, stopIdx * stride + 56 - (vp.clientWidth / 2));
    const startTs = performance.now();
    const dur = 1650;

    const tick = (now) => {
      const t = Math.min(1, (now - startTs) / dur);
      const eased = 1 - Math.pow(1 - t, 3.8);
      track.style.transform = `translate3d(-${(targetShift * eased).toFixed(1)}px, 0, 0)`;
      if (t < 1) {
        rouletteState.rafId = requestAnimationFrame(tick);
      } else {
        rouletteState.rolling = false;
        rouletteState.winnerId = winner.id;
        try { if (navigator.vibrate) navigator.vibrate([12, 35, 18]); } catch (e) {}
        setTimeout(() => renderModal(), 340);
      }
    };
    rouletteState.rafId = requestAnimationFrame(tick);
  });
}

window.openRouletteModal = openRouletteModal;
