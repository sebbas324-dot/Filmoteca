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
        draft.status = logAct.dataset.val === 'watchlist' ? 'watchlist' : 'watched';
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
        if (who === 'sebas') draft.ratingSebas = next;
        else draft.ratingRaquel = next;
        saveDraftLocal(); renderLogTab();
      } else if (a === 'set-score') {
        const who = logAct.dataset.who;
        const val = clampRating(logAct.dataset.val);
        if (who === 'sebas') draft.ratingSebas = val;
        else draft.ratingRaquel = val;
        saveDraftLocal(); renderLogTab();
      } else if (a === 'clear-score') {
        if (logAct.dataset.who === 'sebas') draft.ratingSebas = null;
        else draft.ratingRaquel = null;
        saveDraftLocal(); renderLogTab();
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

    // Filtros Diario
    const dfBtn = e.target.closest('[data-diary-filter]');
    if (dfBtn) { uiState.diaryFilter = dfBtn.dataset.diaryFilter; renderDiaryTab(); return; }

    // Filtros Cartelera
    const ctBtn = e.target.closest('[data-cat-tab]');
    if (ctBtn) { uiState.catalogTab = ctBtn.dataset.catTab; renderCatalogTab(); return; }
    const cgBtn = e.target.closest('[data-cat-genre]');
    if (cgBtn) { uiState.catalogGenre = cgBtn.dataset.catGenre; renderCatalogTab(); return; }

    // Controles Stats
    const smBtn = e.target.closest('[data-stats-mscope]');
    if (smBtn) { uiState.statsMonthScope = smBtn.dataset.statsMscope; uiState.statsSelectedMonth = ''; ensureStatsAndRun('renderStatsTab'); return; }
    const smBar = e.target.closest('[data-stats-month]');
    if (smBar) {
      const k = smBar.dataset.statsMonth;
      uiState.statsSelectedMonth = uiState.statsSelectedMonth === k ? '' : k;
      ensureStatsAndRun('renderStatsTab');
      return;
    }

    // Acciones generales
    const actEl = e.target.closest('[data-action]');
    if (!actEl) return;
    const act = actEl.dataset.action;

    if (act === 'open-roulette') ensureRouletteAndRun();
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
    else if (act === 'open-recap-png') ensureShareAndRun('openRecapPngModal');
    else if (act === 'share-movie-png') { e.stopPropagation(); ensureShareAndRun('openShareMoviePngModal', actEl.dataset.id); }
    else if (act === 'open-movie-detail') openMovieDetailModal(actEl.dataset.id);
    else if (act === 'edit-movie') { e.stopPropagation(); startEditingMovie(actEl.dataset.id); }
    else if (act === 'mark-watched') { e.stopPropagation(); startEditingMovie(actEl.dataset.id, { forceWatched: true }); }
    else if (act === 'delete-movie') { e.stopPropagation(); confirmDeleteMovie(actEl.dataset.id); }
    else if (act === 'toggle-diary-card') {
      const id = actEl.dataset.id;
      uiState.diaryExpandedId = uiState.diaryExpandedId === id ? null : id;
      renderDiaryTab();
    } else if (act === 'diary-load-more') {
      uiState.diaryLimit += 40;
      renderDiaryTab();
    } else if (act === 'open-catalog-sort') openCatalogSortModal();
    else if (act === 'toggle-catalog-view') {
      uiState.catalogView = uiState.catalogView === 'gallery' ? 'posters' : 'gallery';
      renderCatalogTab();
    }
  });
}

window.bootFilmotecaApp = function bootFilmotecaApp() {
  const start = () => {
    syncIosStandaloneViewport();
    initTheme();
    registerOfflineServiceWorker();
    loadLocalData();
    bindGlobalEvents();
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
