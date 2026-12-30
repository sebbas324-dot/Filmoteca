// =========================================================================
// FILMOTECA v1.0 — MÓDULO PRINCIPAL (NAVEGACIÓN, EVENTOS, LAZY Y ARRANQUE)
// =========================================================================
const tabScrollTops = { log: 0, diary: 0, stats: 0, catalog: 0 };
let hasInitializedTabs = false;

function switchTab(tabName, { resetScroll = false } = {}) {
  const scroller = document.getElementById('main-scroll');
  if (hasInitializedTabs && tabName === uiState.activeTab && !resetScroll) {
    if (scroller) scroller.scrollTo({ top: 0, behavior: 'smooth' });
    tabScrollTops[tabName] = 0;
    return;
  }
  if (hasInitializedTabs && scroller) tabScrollTops[uiState.activeTab] = scroller.scrollTop;

  uiState.activeTab = tabName;
  hasInitializedTabs = true;

  ['log', 'diary', 'stats', 'catalog'].forEach((s) => {
    const el = document.getElementById(`view-${s}`);
    if (el) el.classList.toggle('hidden', s !== tabName);
  });

  document.querySelectorAll('.nav-btn').forEach((btn) => {
    const active = btn.dataset.nav === tabName;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-current', active ? 'page' : 'false');
  });

  updateHeaderSubtitle(tabName);
  renderActiveTab();

  if (scroller) {
    const targetY = resetScroll ? 0 : (tabScrollTops[tabName] || 0);
    if (resetScroll) tabScrollTops[tabName] = 0;
    requestAnimationFrame(() => { scroller.scrollTop = targetY; });
  }
}

function renderActiveTab() {
  if (uiState.activeTab === 'log') renderLogTab();
  else if (uiState.activeTab === 'diary') renderDiaryTab();
  else if (uiState.activeTab === 'stats') ensureStatsAndRun('renderStatsTab');
  else if (uiState.activeTab === 'catalog') renderCatalogTab();
}

function confirmDeleteMovie(movieId) {
  const target = movies.find((m) => m.id === movieId);
  if (!target) return;

  openModal({
    title: `¿Eliminar «${target.title}»?`,
    bodyHtml: '<p class="text-xs sm:text-sm text-inkMuted">Se borrará de tu Filmoteca y de Google Sheets (ahora o al reconectar).</p>',
    actions: [
      { label: 'Cancelar' },
      {
        label: 'Sí, eliminar',
        className: 'btn-tap btn-primary-pro px-4 py-2.5 rounded-xl text-xs font-bold',
        onClick: async () => {
          const hasSheets = Boolean(syncState.apiUrl || getSavedSheetsUrl());
          try {
            if (syncState.connected && syncState.apiUrl) {
              await fetchSheetsJson(syncState.apiUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                body: JSON.stringify({ action: 'delete', pin: syncState.pin || '', id: movieId }),
              });
            } else if (hasSheets && !pendingDeletes.includes(movieId)) {
              pendingDeletes.push(movieId);
              savePendingDeletesLocal();
            }
          } catch (err) {
            if (!pendingDeletes.includes(movieId)) {
              pendingDeletes.push(movieId);
              savePendingDeletesLocal();
            }
          }
          movies = movies.filter((m) => m.id !== movieId);
          saveMoviesLocal();
          renderDeviceUserBadge();
    renderSyncBadge();
          updateHeaderSubtitle();
          renderActiveTab();
          showToast(`«${target.title}» eliminada`, 'neutral');
        },
      },
    ],
  });
}

function ensureStatsAndRun(fnName, ...args) {
  if (typeof window[fnName] === 'function') { window[fnName](...args); return; }
  window.ensureLazyModule('views-stats')
    .then(() => { if (typeof window[fnName] === 'function') window[fnName](...args); })
    .catch(() => showToast('No se pudo cargar Stats', 'danger'));
}

function ensureRouletteAndRun() {
  if (typeof window.openRouletteModal === 'function') { window.openRouletteModal(); return; }
  window.ensureLazyModule('roulette')
    .then(() => { if (typeof window.openRouletteModal === 'function') window.openRouletteModal(); })
    .catch(() => showToast('No se pudo cargar la ruleta', 'danger'));
}

function ensureShareAndRun(fnName, ...args) {
  if (typeof window[fnName] === 'function') { window[fnName](...args); return; }
  window.ensureLazyModule('share')
    .then(() => { if (typeof window[fnName] === 'function') window[fnName](...args); })
    .catch(() => showToast('No se pudo cargar el generador PNG', 'danger'));
}

function bindGlobalEvents() {
  document.getElementById('btn-theme-toggle')?.addEventListener('click', () => {
    const isDark = document.documentElement.classList.contains('dark');
    applyTheme(isDark ? 'light' : 'dark');
  });
  document.getElementById('btn-sync-settings')?.addEventListener('click', openSyncSettingsModal);
  document.getElementById('modal-close-x')?.addEventListener('click', closeModal);
  document.getElementById('modal-back-btn')?.addEventListener('click', popModalHistory);
  document.getElementById('modal-backdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'modal-backdrop') closeModal();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const bd = document.getElementById('modal-backdrop');
      if (bd && !bd.classList.contains('hidden')) closeModal();
    }
  });

  // Delegación global de clicks
  document.body.addEventListener('click', (e) => {
    const navBtn = e.target.closest('[data-nav]');
    if (navBtn) { switchTab(navBtn.dataset.nav); return; }

    // Acciones de Registrar
    const logAct = e.target.closest('[data-log-action]');
    if (logAct) {
      const a = logAct.dataset.logAction;
      if (a === 'set-status') {
        const v = logAct.dataset.val;
        draft.status = (v === 'watchlist' || v === 'watching') ? v : 'watched';
        saveDraftLocal(); renderLogTab();
      } else if (a === 'toggle-media-type') {
        draft.mediaType = draft.mediaType === 'tv' ? 'movie' : 'tv';
        if (draft.mediaType === 'movie' && draft.status === 'watching') draft.status = 'watched';
        saveDraftLocal(); renderLogTab();
      } else if (a === 'toggle-priority') {
        draft.priority = !draft.priority;
        saveDraftLocal(); renderLogTab();
      } else if (a === 'step-season') {
        const d = Number(logAct.dataset.delta) || 0;
        draft.season = Math.max(1, (Number(draft.season) || 1) + d);
        if (d > 0) draft.episode = 1;
        saveDraftLocal(); renderLogTab();
      } else if (a === 'step-episode') {
        const d = Number(logAct.dataset.delta) || 0;
        draft.episode = Math.max(1, (Number(draft.episode) || 1) + d);
        saveDraftLocal(); renderLogTab();
      } else if (a === 'pick-tmdb') {
        const item = uiState.logTmdbResults[Number(logAct.dataset.idx)];
        applyTmdbPickToDraft(item);
      } else if (a === 'toggle-solo') {
        draft.soloMode = !draft.soloMode;
        saveDraftLocal(); renderLogTab();
      } else if (a === 'toggle-rate-both') {
        draft.rateBothHere = !draft.rateBothHere;
        if (!draft.rateBothHere) draft.blindMode = false;
        saveDraftLocal(); renderLogTab();
      } else if (a === 'toggle-blind') {
        draft.blindMode = !draft.blindMode;
        draft.blindTurn = 'sebas';
        draft.blindSebasLocked = false;
        draft.blindRaquelLocked = false;
        saveDraftLocal(); renderLogTab();
      } else if (a === 'lock-blind') {
        const who = logAct.dataset.who;
        if (who === 'sebas') {
          if (draft.ratingSebas === null) draft.ratingSebas = 3.5;
          draft.blindSebasLocked = true;
        } else {
          if (draft.ratingRaquel === null) draft.ratingRaquel = 3.5;
          draft.blindRaquelLocked = true;
        }
        try { if (navigator.vibrate) navigator.vibrate(8); } catch (err) {}
        saveDraftLocal(); renderLogTab();
      } else if (a === 'unlock-blind') {
        const who = logAct.dataset.who;
        if (who === 'sebas') draft.blindSebasLocked = false;
        else draft.blindRaquelLocked = false;
        draft.blindTurn = who;
        saveDraftLocal(); renderLogTab();
      } else if (a === 'reveal-blind') {
        draft.blindTurn = 'revealed';
        saveDraftLocal();
        launchCelebrationSparkles();
        renderLogTab();
      } else if (a === 'step-score') {
        const who = logAct.dataset.who;
        const delta = Number(logAct.dataset.delta) || 0;
        const cur = who === 'sebas' ? (draft.ratingSebas ?? 3.5) : (draft.ratingRaquel ?? 3.5);
        const next = clampRating(cur + delta);
        if (who === 'sebas') { draft.ratingSebas = next; draft.clearSebas = false; }
        else { draft.ratingRaquel = next; draft.clearRaquel = false; }
        saveDraftLocal(); syncVoterCardDom(who);
      } else if (a === 'set-score') {
        const who = logAct.dataset.who;
        const val = clampRating(logAct.dataset.val);
        if (who === 'sebas') { draft.ratingSebas = val; draft.clearSebas = false; }
        else { draft.ratingRaquel = val; draft.clearRaquel = false; }
        saveDraftLocal(); syncVoterCardDom(who);
      } else if (a === 'clear-score') {
        const who = logAct.dataset.who;
        if (who === 'sebas') { draft.ratingSebas = null; draft.clearSebas = true; }
        else { draft.ratingRaquel = null; draft.clearRaquel = true; }
        saveDraftLocal(); syncVoterCardDom(who);
      } else if (a === 'toggle-drawer') {
        const d = logAct.dataset.drawer;
        uiState.logOpenDrawer = uiState.logOpenDrawer === d ? '' : d;
        renderLogTab();
      } else if (a === 'set-place') {
        draft.place = logAct.dataset.val || '';
        saveDraftLocal(); renderLogTab();
      } else if (a === 'set-proposer') {
        draft.proposedBy = logAct.dataset.val || '';
        uiState.logOpenDrawer = '';
        saveDraftLocal(); renderLogTab();
      } else if (a === 'clear-draft' || a === 'cancel-edit') {
        cancelEditingMovie();
      } else if (a === 'save-movie') {
        saveDraftMovie();
      }
      return;
    }

    // Pestañas de Descubrir (Registrar)
    const discTabBtn = e.target.closest('[data-discover-tab]');
    if (discTabBtn) {
      const nextMode = discTabBtn.dataset.discoverTab || 'for_you';
      loadDiscoverShelf({ mode: nextMode, force: false });
      return;
    }

    // Filtros Diario
    const dfBtn = e.target.closest('[data-diary-filter]');
    if (dfBtn) { uiState.diaryFilter = dfBtn.dataset.diaryFilter; updateDiaryListOnly(); return; }

    // Filtros Cartelera
    const cmBtn = e.target.closest('[data-cat-media]');
    if (cmBtn) {
      uiState.catalogMedia = cmBtn.dataset.catMedia === 'tv' ? 'tv' : 'movie';
      uiState.catalogGenre = 'all';
      uiState.catalogOnlyPriority = false;
      updateHeaderSubtitle();
      renderCatalogTab();
      return;
    }
    const ctBtn = e.target.closest('[data-cat-tab]');
    if (ctBtn) { uiState.catalogTab = ctBtn.dataset.catTab; renderCatalogTab(); return; }
    const cgBtn = e.target.closest('[data-cat-genre]');
    if (cgBtn) { uiState.catalogGenre = cgBtn.dataset.catGenre; updateCatalogGridOnly(); return; }

    // Controles Stats
    const stMediaBtn = e.target.closest('[data-stats-media]');
    if (stMediaBtn) {
      uiState.statsMedia = stMediaBtn.dataset.statsMedia === 'tv' ? 'tv' : 'movie';
      uiState.statsSelectedMonth = '';
      updateHeaderSubtitle();
      ensureStatsAndRun('renderStatsTab');
      return;
    }
    const stYearBtn = e.target.closest('[data-stats-year]');
    if (stYearBtn) {
      uiState.statsYear = stYearBtn.dataset.statsYear || 'all';
      uiState.statsSelectedMonth = '';
      updateHeaderSubtitle();
      ensureStatsAndRun('renderStatsTab');
      return;
    }
    const stPeopleBtn = e.target.closest('[data-stats-people]');
    if (stPeopleBtn) {
      uiState.statsPeopleTab = stPeopleBtn.dataset.statsPeople || 'studios';
      ensureStatsAndRun('updateStatsSlot', 'people');
      return;
    }
    const stHtBtn = e.target.closest('[data-stats-hottake]');
    if (stHtBtn) {
      uiState.statsHotTakeTab = stHtBtn.dataset.statsHottake === 'harsher' ? 'harsher' : 'loved';
      ensureStatsAndRun('updateStatsSlot', 'hottakes');
      return;
    }
    const stScopeBtn = e.target.closest('[data-stats-topscope]');
    if (stScopeBtn) {
      uiState.statsTopScope = stScopeBtn.dataset.statsTopscope || 'pair';
      ensureStatsAndRun('updateStatsSlot', 'top');
      return;
    }
    const smBtn = e.target.closest('[data-stats-mscope]');
    if (smBtn) { uiState.statsMonthScope = smBtn.dataset.statsMscope; uiState.statsSelectedMonth = ''; ensureStatsAndRun('updateStatsSlot', 'monthly'); return; }
    const smBar = e.target.closest('[data-stats-month]');
    if (smBar) {
      const k = smBar.dataset.statsMonth;
      uiState.statsSelectedMonth = uiState.statsSelectedMonth === k ? '' : k;
      ensureStatsAndRun('updateStatsSlot', 'monthly');
      return;
    }

    // Acciones generales
    const actEl = e.target.closest('[data-action]');
    if (!actEl) return;
    const act = actEl.dataset.action;

    if (act === 'open-roulette') ensureRouletteAndRun();
    else if (act === 'discover-refresh') loadDiscoverShelf({ mode: uiState.discoverTab || 'for_you', force: true, advance: true });
    else if (act === 'discover-open-preview') openDiscoverMovieModal(Number(actEl.dataset.idx));
    else if (act === 'discover-quick-add') {
      e.stopPropagation();
      const rec = (uiState.discoverItems || [])[Number(actEl.dataset.idx)];
      if (rec) {
        actEl.disabled = true;
        actEl.classList.add('is-added');
        actEl.innerHTML = UI_ICONS.check;
        quickAddRecommendationToWatchlist(rec).then(() => updateDiscoverSlotOnly());
      }
    }
    else if (act === 'open-tie-breaker') ensureStatsAndRun('openTopTieBreakerModal', actEl.dataset.scope || uiState.statsTopScope || 'pair', '', actEl.dataset.media || uiState.statsMedia || 'movie');
    else if (act === 'open-device-user') openDeviceUserModal();
    else if (act === 'set-device-user') {
      const who = actEl.dataset.who;
      setDeviceUser(who);
      showToast(who === 'shared' ? 'Modo compartido activado' : `¡Listo, ${profiles[who].name}! Voto oculto activo`, 'success');
    } else if (act === 'go-diary-partial') {
      uiState.diaryFilter = 'partial';
      switchTab('diary', { resetScroll: true });
    }
    else if (act === 'open-sync') openSyncSettingsModal();
    else if (act === 'open-patch-notes') openPatchNotesModal();
    else if (act === 'open-recap-png') ensureShareAndRun('openRecapPngModal', actEl.dataset.year || uiState.statsYear || 'all');
    else if (act === 'open-saga-detail') openSagaDetailModal(Number(actEl.dataset.sagaId), actEl.dataset.sagaName || 'Saga');
    else if (act === 'open-all-sagas') ensureStatsAndRun('openAllSagasModal');
    else if (act === 'open-entity-movies') ensureStatsAndRun('openEntityMoviesModal', actEl.dataset.entityKind || '', actEl.dataset.entityName || '', actEl.dataset.entityIds || '');
    else if (act === 'share-movie-png') { e.stopPropagation(); ensureShareAndRun('openShareMoviePngModal', actEl.dataset.id); }
    else if (act === 'open-movie-detail') openMovieDetailModal(actEl.dataset.id);
    else if (act === 'edit-movie') { e.stopPropagation(); startEditingMovie(actEl.dataset.id); }
    else if (act === 'mark-watched') { e.stopPropagation(); startEditingMovie(actEl.dataset.id, { forceWatched: true }); }
    else if (act === 'delete-movie') { e.stopPropagation(); confirmDeleteMovie(actEl.dataset.id); }
    else if (act === 'toggle-diary-card') {
      toggleDiaryCardInPlace(actEl.dataset.id);
    } else if (act === 'diary-load-more') {
      uiState.diaryLimit += 40;
      updateDiaryListOnly();
    } else if (act === 'open-catalog-sort') openCatalogSortModal();
    else if (act === 'toggle-catalog-view') {
      uiState.catalogView = uiState.catalogView === 'gallery' ? 'posters' : 'gallery';
      renderCatalogTab();
    } else if (act === 'toggle-cat-priority') {
      uiState.catalogOnlyPriority = !uiState.catalogOnlyPriority;
      updateCatalogGridOnly();
    } else if (act === 'toggle-movie-priority') {
      e.stopPropagation();
      const target = movies.find((x) => x.id === actEl.dataset.id);
      if (target) {
        const nextP = !target.priority;
        const nextMeta = { ...(target.meta || {}) };
        if (nextP) nextMeta.priority = true;
        else delete nextMeta.priority;
        persistSingleMovieRecord({ ...target, priority: nextP, meta: nextMeta }, { clearFields: nextP ? [] : ['priority'] })
          .then(() => {
            renderActiveTab();
            showToast(nextP ? `«${target.title}» en Próximas` : `Quitada de Próximas`, 'neutral');
          });
      }
    } else if (act === 'tv-next-ep') {
      e.stopPropagation();
      const target = movies.find((x) => x.id === actEl.dataset.id);
      if (target) {
        const s = Math.max(1, Number(target.meta?.season || 1));
        const ep = Math.max(1, Number(target.meta?.episode || 1)) + 1;
        const progStr = `T${s} · E${String(ep).padStart(2, '0')}`;
        try { if (navigator.vibrate) navigator.vibrate(8); } catch (err) {}
        // Actualización instantánea en el sitio (cero parpadeo)
        document.querySelectorAll(`[data-tv-prog="${CSS.escape(target.id)}"]`).forEach((el) => { el.textContent = progStr; });
        persistSingleMovieRecord({ ...target, meta: { ...(target.meta || {}), mediaType: 'tv', season: s, episode: ep } })
          .then(() => {
            showToast(`${target.title} · ${progStr}`, 'success');
          });
      }
    } else if (act === 'tv-start-watching') {
      e.stopPropagation();
      const target = movies.find((x) => x.id === actEl.dataset.id);
      if (target) {
        persistSingleMovieRecord({ ...target, status: 'watching', meta: { ...(target.meta || {}), mediaType: 'tv', season: 1, episode: 1 } })
          .then(() => {
            renderActiveTab();
            showToast(`▶ «${target.title}» en Viendo ahora`, 'success');
          });
      }
    }
  });
}


function setupAutoRefreshSync() {
  const MIN_INTERVAL_MS = 22000;
  const triggerQuietSync = () => {
    if (document.visibilityState === 'hidden') return;
    if (syncState.isLoading || syncState.isSaving) return;
    const url = syncState.apiUrl || getSavedSheetsUrl();
    if (!url) return;
    const elapsed = Date.now() - (syncState.lastSyncedAt || 0);
    if (elapsed < MIN_INTERVAL_MS) return;
    syncFromSheets({ silent: true });
  };

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') triggerQuietSync();
  });
  window.addEventListener('focus', triggerQuietSync);
  window.addEventListener('online', () => {
    const url = syncState.apiUrl || getSavedSheetsUrl();
    if (url && !syncState.isLoading && !syncState.isSaving) {
      syncFromSheets({ silent: true });
    }
  });
}

function setupPullToRefresh() {
  const scroller = document.getElementById('main-scroll');
  const pill = document.getElementById('ptr-pill');
  const lbl = document.getElementById('ptr-label');
  const ico = document.getElementById('ptr-icon');
  if (!scroller || !pill || !lbl || !ico) return;

  let startY = 0;
  let pulling = false;
  let ready = false;
  let busy = false;
  const THRESHOLD = 66;

  const resetPill = () => {
    pulling = false;
    ready = false;
    pill.classList.remove('is-ready', 'is-refreshing');
    pill.style.opacity = '';
    pill.style.transform = '';
    ico.classList.remove('spin-fast');
  };

  scroller.addEventListener('touchstart', (e) => {
    if (busy || scroller.scrollTop > 2) return;
    if (e.touches.length !== 1) return;
    const bd = document.getElementById('modal-backdrop');
    if (bd && !bd.classList.contains('hidden')) return;
    startY = e.touches[0].clientY;
    pulling = true;
    ready = false;
  }, { passive: true });

  scroller.addEventListener('touchmove', (e) => {
    if (!pulling || busy) return;
    if (scroller.scrollTop > 2) { resetPill(); return; }
    const dy = e.touches[0].clientY - startY;
    if (dy <= 10) {
      pill.style.opacity = '0';
      return;
    }
    const clamped = Math.min(100, dy * 0.65);
    const ratio = Math.min(1, clamped / THRESHOLD);
    ready = clamped >= THRESHOLD;
    pill.style.opacity = String(Math.max(0.15, ratio));
    pill.style.transform = `translate3d(-50%, ${Math.round(-14 + clamped * 0.34)}px, 0) scale(${(0.92 + ratio * 0.08).toFixed(3)})`;
    pill.classList.toggle('is-ready', ready);
    lbl.textContent = ready ? 'Suelta para sincronizar' : 'Desliza para sincronizar';
  }, { passive: true });

  scroller.addEventListener('touchend', async () => {
    if (!pulling || busy) return;
    const shouldRefresh = ready;
    pulling = false;
    if (!shouldRefresh) { resetPill(); return; }

    const url = syncState.apiUrl || getSavedSheetsUrl();
    if (!url) {
      resetPill();
      showToast('Conecta Google Sheets para sincronizar', 'neutral');
      return;
    }

    busy = true;
    pill.style.opacity = '';
    pill.style.transform = '';
    pill.classList.remove('is-ready');
    pill.classList.add('is-refreshing');
    ico.classList.add('spin-fast');
    lbl.textContent = 'Sincronizando…';
    try { if (navigator.vibrate) navigator.vibrate(8); } catch (err) {}

    await syncFromSheets({ silent: false });
    busy = false;
    resetPill();
  }, { passive: true });

  scroller.addEventListener('touchcancel', resetPill, { passive: true });
}

window.bootFilmotecaApp = function bootFilmotecaApp() {
  const start = () => {
    syncIosStandaloneViewport();
    initTheme();
    registerOfflineServiceWorker();
    loadLocalData();
    bindGlobalEvents();
    setupAutoRefreshSync();
    setupPullToRefresh();
    renderDeviceUserBadge();
    renderSyncBadge();
    switchTab('catalog');

    const initialUrl = getSavedSheetsUrl();
    if (initialUrl) {
      syncState.apiUrl = initialUrl;
      syncState.pin = getSavedPin();
      syncFromSheets({ silent: true });
    }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
};
