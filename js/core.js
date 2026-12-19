// =========================================================================
// FILMOTECA v1.0 — MÓDULO CORE (ESTADO, PERFILES, TMDB, CÁLCULO Y UI BASE)
// =========================================================================
const APP_VERSION = 'v1.1';
const GOOGLE_SHEETS_API_URL = 'PEGA_AQUI_TU_URL_EXEC';

const KEYS = {
  THEME: 'filmoteca_theme_v1',
  SHEETS_URL: 'filmoteca_sheets_url_v1',
  SHEETS_PIN: 'filmoteca_sheets_pin_v1',
  TMDB_KEY: 'filmoteca_tmdb_key_v1',
  MOVIES: 'filmoteca_movies_v1',
  PENDING_DELETES: 'filmoteca_pending_deletes_v1',
  PROFILES: 'filmoteca_profiles_v1',
  DRAFT: 'filmoteca_draft_v1',
};

const DEFAULT_PROFILES = {
  sebas:  { key: 'sebas',  name: 'Sebas',  initials: 'SE', color: '#0284C7', colorDark: '#38BDF8' },
  raquel: { key: 'raquel', name: 'Raquel', initials: 'RA', color: '#E11D48', colorDark: '#FB7185' },
};

const PLACE_PRESETS = ['Casa', 'Cine', 'Videollamada', 'Viaje'];

const TMDB_GENRE_MAP = {
  28: 'Acción', 12: 'Aventura', 16: 'Animación', 35: 'Comedia', 80: 'Crimen',
  99: 'Documental', 18: 'Drama', 10751: 'Familia', 14: 'Fantasía', 36: 'Historia',
  27: 'Terror', 10402: 'Música', 9648: 'Misterio', 10749: 'Romance', 878: 'Ciencia ficción',
  10770: 'TV', 53: 'Suspense', 10752: 'Bélica', 37: 'Western',
};

const MONTHS_SHORT_ES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MONTHS_LONG_ES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

const PLACEHOLDER_GRADIENTS = [
  ['#881337', '#4C0519'],
  ['#1E3A8A', '#0F172A'],
  ['#065F46', '#022C22'],
  ['#92400E', '#451A03'],
  ['#581C87', '#2E1065'],
  ['#0E7490', '#164E63'],
  ['#9A3412', '#431407'],
  ['#3730A3', '#1E1B4B'],
];

// Estado global
let movies = [];
let pendingDeletes = [];
let profiles = JSON.parse(JSON.stringify(DEFAULT_PROFILES));

let syncState = {
  mode: 'local', // 'local' | 'connecting' | 'sheets'
  connected: false,
  apiUrl: '',
  pin: '',
  tmdbKey: '',
  serverTmdbEnabled: false,
  errorMessage: '',
  isSaving: false,
  isLoading: false,
  lastSyncedAt: null,
  swStatus: 'checking',
  updateAvailable: false,
};

let uiState = {
  activeTab: 'catalog', // 'log' | 'diary' | 'stats' | 'catalog'
  // Diario
  diarySearch: '',
  diaryFilter: 'all', // 'all' | 'perfect' | 'tie' | 'clash' | 'partial'
  diaryExpandedId: null,
  diaryLimit: 40,
  // Cartelera
  catalogTab: 'watched', // 'watched' | 'watchlist' | 'all'
  catalogView: 'gallery', // 'gallery' | 'posters'
  catalogSearch: '',
  catalogSort: 'recent', // 'recent' | 'avg_desc' | 'sebas_desc' | 'raquel_desc' | 'diff_desc' | 'az' | 'runtime_asc'
  catalogGenre: 'all',
  // Registrar
  logSearchQuery: '',
  logTmdbResults: [],
  logTmdbLoading: false,
  logTmdbError: '',
  logOpenDrawer: '', // '' | 'place' | 'proposer' | 'notes' | 'manual'
  // Stats
  statsMonthScope: '6m',
  statsSelectedMonth: '',
};

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function createEmptyDraft() {
  return {
    editingId: null,
    editingCreatedAtMs: null,
    title: '',
    status: 'watched', // 'watched' | 'watchlist'
    dateWatched: todayISO(),
    place: '',
    proposedBy: '',
    notes: '',
    // Calificaciones
    ratingSebas: null,
    ratingRaquel: null,
    // Modo Voto Oculto (Ciego)
    blindMode: false,
    blindTurn: 'sebas', // 'sebas' | 'raquel' | 'revealed'
    blindSebasLocked: false,
    blindRaquelLocked: false,
    // Metadatos TMDB
    tmdbId: null,
    year: null,
    runtime: null,
    genres: [],
    posterUrl: '',
    backdropUrl: '',
    overview: '',
  };
}

let draft = createEmptyDraft();

// =========================================================================
// UTILIDADES DE FORMATO Y CÁLCULO DE NOTAS
// =========================================================================
function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normStr(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function hashIdx(str, mod) {
  let h = 2166136261;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) % Math.max(1, mod);
}

function getPlaceholderGradient(title) {
  return PLACEHOLDER_GRADIENTS[hashIdx(normStr(title), PLACEHOLDER_GRADIENTS.length)];
}

function clampRating(val) {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(String(val).replace(',', '.'));
  if (isNaN(n)) return null;
  const clamped = Math.max(0, Math.min(5, n));
  return Math.round(clamped * 10) / 10;
}

function computeAverageRating(rSebas, rRaquel) {
  const s = clampRating(rSebas);
  const r = clampRating(rRaquel);
  const vals = [s, r].filter((v) => v !== null);
  if (vals.length === 0) return null;
  const raw = vals.reduce((a, b) => a + b, 0) / vals.length;
  // Redondeo half-up a 1 decimal (idéntico a Notion)
  return Math.floor(raw * 10 + 0.5) / 10;
}

function fmtScore(val) {
  const n = clampRating(val);
  return n === null ? '—' : n.toFixed(1);
}

function getScoreBadgeClass(val) {
  const n = clampRating(val);
  if (n === null) return 'is-mid';
  if (n >= 4.95) return 'is-50';
  if (n >= 4.2) return 'is-high';
  if (n >= 3.2) return 'is-mid';
  return 'is-low';
}

function getRatingDiff(m) {
  const s = clampRating(m?.ratingSebas);
  const r = clampRating(m?.ratingRaquel);
  if (s === null || r === null) return null;
  return Math.round(Math.abs(s - r) * 10) / 10;
}

function isDoubleFive(m) {
  return clampRating(m?.ratingSebas) === 5 && clampRating(m?.ratingRaquel) === 5;
}

function formatRuntime(mins) {
  const n = Number(mins) || 0;
  if (n <= 0) return '';
  if (n < 60) return `${n} min`;
  const h = Math.floor(n / 60);
  const rem = n % 60;
  return rem > 0 ? `${h}h ${rem}m` : `${h}h`;
}

function normalizeDateToISO(raw, fallbackMs = null) {
  const s = String(raw || '').trim();
  if (s) {
    if (/^\d{4}-\d{2}-\d{2}T/.test(s)) {
      const dt = new Date(s);
      if (!isNaN(dt.getTime())) {
        return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
      }
    }
    const iso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (iso) return `${iso[1]}-${String(Number(iso[2])).padStart(2, '0')}-${String(Number(iso[3])).padStart(2, '0')}`;
    const es = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (es) return `${es[3]}-${String(Number(es[2])).padStart(2, '0')}-${String(Number(es[1])).padStart(2, '0')}`;
  }
  if (fallbackMs) {
    const dt = new Date(Number(fallbackMs));
    if (!isNaN(dt.getTime())) {
      return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    }
  }
  return '';
}

function formatDisplayDate(isoStr) {
  const norm = normalizeDateToISO(isoStr);
  const m = norm.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return 'Sin fecha';
  const mo = Number(m[2]) - 1;
  if (mo < 0 || mo > 11) return norm;
  return `${Number(m[3])} ${MONTHS_SHORT_ES[mo]} ${m[1]}`;
}

function formatMonthTitle(ym) {
  const m = String(ym || '').match(/^(\d{4})-(\d{2})$/);
  if (!m) return 'Sin fecha';
  const mo = Number(m[2]) - 1;
  return `${MONTHS_LONG_ES[mo] || m[2]} ${m[1]}`;
}

function movieSortDateKey(m) {
  const d = normalizeDateToISO(m?.dateWatched);
  const ts = String(Number(m?.createdAtMs) || 0).padStart(15, '0');
  return d ? `1|${d}|${ts}` : `0|0000-00-00|${ts}`;
}

function makeMovieSlug(title) {
  const base = normStr(title).replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 26) || 'peli';
  return `mov_${base}_${Date.now().toString(36).slice(-4)}`;
}

function renderAvatarHtml(key, sizeCls = 'w-6 h-6 text-[9.5px]') {
  const p = profiles[key] || DEFAULT_PROFILES.sebas;
  return `<span class="${sizeCls} rounded-full inline-flex items-center justify-center font-display font-extrabold text-white shrink-0 select-none" style="background:${p.color};" title="${esc(p.name)}">${esc(p.initials)}</span>`;
}

function renderMoviePosterFallbackHtml(movie, compact = false) {
  const [c1, c2] = getPlaceholderGradient(movie.title);
  const initial = (movie.title || 'P').trim().slice(0, 2).toUpperCase();
  return `
    <div class="movie-poster-placeholder" style="background: radial-gradient(circle at 22% 18%, rgba(255,255,255,0.14), transparent 62%), linear-gradient(140deg, ${c1} 0%, ${c2} 100%);">
      <svg class="${compact ? 'w-6 h-6' : 'w-8 h-8'} text-white/30 mb-1" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <rect x="2" y="4" width="20" height="16" rx="2.5"/><path d="M7 4v16M17 4v16M2 9.5h5M2 14.5h5M17 9.5h5M17 14.5h5"/>
      </svg>
      ${compact ? '' : `<div class="font-display text-xs font-extrabold text-white/90 line-clamp-2 leading-tight px-1">${esc(movie.title)}</div>`}
      ${compact ? `<span class="font-display text-[10px] font-extrabold text-white/80">${esc(initial)}</span>` : ''}
    </div>
  `;
}

// =========================================================================
// PERSISTENCIA LOCAL
// =========================================================================
function normalizeMovieRecord(raw) {
  const rS = clampRating(raw.ratingSebas);
  const rR = clampRating(raw.ratingRaquel);
  const avg = computeAverageRating(rS, rR);
  const genres = Array.isArray(raw.genres)
    ? raw.genres.map((g) => String(g).trim()).filter(Boolean)
    : String(raw.genres || '').split(',').map((g) => g.trim()).filter(Boolean);

  return {
    id: String(raw.id || makeMovieSlug(raw.title || 'peli')),
    title: String(raw.title || 'Sin título').trim(),
    status: raw.status === 'watched' ? 'watched' : 'watchlist',
    dateWatched: normalizeDateToISO(raw.dateWatched),
    ratingSebas: rS,
    ratingRaquel: rR,
    ratingAvg: avg !== null ? avg : clampRating(raw.ratingAvg),
    place: String(raw.place || '').trim(),
    proposedBy: String(raw.proposedBy || '').trim(),
    notes: String(raw.notes || '').trim(),
    tmdbId: raw.tmdbId ? Number(raw.tmdbId) : null,
    year: raw.year ? Number(raw.year) : null,
    runtime: raw.runtime ? Number(raw.runtime) : null,
    genres,
    posterUrl: String(raw.posterUrl || '').trim(),
    backdropUrl: String(raw.backdropUrl || '').trim(),
    overview: String(raw.overview || '').trim(),
    createdAtMs: Number(raw.createdAtMs) || Date.now(),
    updatedAtMs: Number(raw.updatedAtMs) || Number(raw.createdAtMs) || Date.now(),
    source: raw.source || 'local',
    pendingSync: Boolean(raw.pendingSync),
  };
}

function loadLocalData() {
  try {
    const rawProf = localStorage.getItem(KEYS.PROFILES);
    if (rawProf) {
      const parsed = JSON.parse(rawProf);
      if (parsed && parsed.sebas && parsed.raquel) {
        profiles = {
          sebas: { ...DEFAULT_PROFILES.sebas, ...parsed.sebas },
          raquel: { ...DEFAULT_PROFILES.raquel, ...parsed.raquel },
        };
      }
    }
  } catch (e) {}

  try {
    const rawMov = localStorage.getItem(KEYS.MOVIES);
    if (rawMov) {
      const parsed = JSON.parse(rawMov);
      if (Array.isArray(parsed)) {
        movies = parsed.map(normalizeMovieRecord);
      }
    } else if (Array.isArray(window.FILMOTECA_SEED_MOVIES)) {
      movies = window.FILMOTECA_SEED_MOVIES.map(normalizeMovieRecord);
      saveMoviesLocal();
    }
  } catch (e) {
    movies = Array.isArray(window.FILMOTECA_SEED_MOVIES)
      ? window.FILMOTECA_SEED_MOVIES.map(normalizeMovieRecord)
      : [];
  }

  try {
    const rawDel = localStorage.getItem(KEYS.PENDING_DELETES);
    const parsed = rawDel ? JSON.parse(rawDel) : [];
    pendingDeletes = Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    pendingDeletes = [];
  }

  try {
    const rawDraft = localStorage.getItem(KEYS.DRAFT);
    if (rawDraft) {
      const parsed = JSON.parse(rawDraft);
      if (parsed && typeof parsed === 'object') {
        draft = { ...createEmptyDraft(), ...parsed };
      }
    }
  } catch (e) {}

  syncState.apiUrl = getSavedSheetsUrl();
  syncState.pin = getSavedPin();
  syncState.tmdbKey = getSavedTmdbKey();
}

function saveMoviesLocal() {
  try { localStorage.setItem(KEYS.MOVIES, JSON.stringify(movies)); } catch (e) {}
}

function savePendingDeletesLocal() {
  try { localStorage.setItem(KEYS.PENDING_DELETES, JSON.stringify(pendingDeletes)); } catch (e) {}
}

function saveProfilesLocal() {
  try { localStorage.setItem(KEYS.PROFILES, JSON.stringify(profiles)); } catch (e) {}
}

function saveDraftLocal() {
  try { localStorage.setItem(KEYS.DRAFT, JSON.stringify(draft)); } catch (e) {}
}

function getPendingSyncCount() {
  const unsynced = movies.filter((m) => m.pendingSync).length;
  return unsynced + pendingDeletes.length;
}

// =========================================================================
// CLIENTE TMDB (VÍA PUENTE APPS SCRIPT O CLAVE DIRECTA LOCAL)
// =========================================================================
function getSavedTmdbKey() {
  try { return (localStorage.getItem(KEYS.TMDB_KEY) || '').trim(); } catch (e) { return ''; }
}

function isTmdbReady() {
  return Boolean(syncState.serverTmdbEnabled || syncState.tmdbKey || getSavedTmdbKey());
}

async function searchTmdbMovies(query) {
  const q = String(query || '').trim();
  if (!q) return [];

  // 1) Si Apps Script tiene TMDB_API_KEY configurado, usamos el puente seguro
  const sheetsUrl = syncState.apiUrl || getSavedSheetsUrl();
  if (sheetsUrl && syncState.serverTmdbEnabled) {
    const sep = sheetsUrl.includes('?') ? '&' : '?';
    const pinParam = syncState.pin ? `&pin=${encodeURIComponent(syncState.pin)}` : '';
    const data = await fetchSheetsJson(`${sheetsUrl}${sep}action=tmdb_search&q=${encodeURIComponent(q)}${pinParam}`);
    return Array.isArray(data.results) ? data.results : [];
  }

  // 2) Fallback: clave directa de TMDB guardada localmente en el dispositivo
  const key = syncState.tmdbKey || getSavedTmdbKey();
  if (!key) {
    throw new Error('Configura tu clave de TMDB en la nube (arriba a la derecha) para autocompletar portadas.');
  }

  const isBearer = key.length > 60 && key.includes('.');
  const url = isBearer
    ? `https://api.themoviedb.org/3/search/movie?query=${encodeURIComponent(q)}&language=es-ES&include_adult=false&page=1`
    : `https://api.themoviedb.org/3/search/movie?api_key=${encodeURIComponent(key)}&query=${encodeURIComponent(q)}&language=es-ES&include_adult=false&page=1`;
  const headers = isBearer ? { Authorization: `Bearer ${key}`, accept: 'application/json' } : {};
  const res = await fetch(url, { headers });
  const data = await res.json();
  if (!res.ok) throw new Error(data.status_message || 'Error consultando TMDB');

  return (data.results || []).slice(0, 8).map((item) => ({
    tmdbId: item.id,
    title: item.title || item.original_title || '',
    originalTitle: item.original_title || '',
    year: item.release_date ? Number(String(item.release_date).slice(0, 4)) : null,
    genres: (item.genre_ids || []).map((id) => TMDB_GENRE_MAP[id] || '').filter(Boolean),
    posterUrl: item.poster_path ? `https://image.tmdb.org/t/p/w500${item.poster_path}` : '',
    backdropUrl: item.backdrop_path ? `https://image.tmdb.org/t/p/w780${item.backdrop_path}` : '',
    overview: item.overview || '',
  }));
}

async function fetchTmdbMovieDetails(tmdbId) {
  const id = Number(tmdbId);
  if (!id) return null;

  const sheetsUrl = syncState.apiUrl || getSavedSheetsUrl();
  if (sheetsUrl && syncState.serverTmdbEnabled) {
    const sep = sheetsUrl.includes('?') ? '&' : '?';
    const pinParam = syncState.pin ? `&pin=${encodeURIComponent(syncState.pin)}` : '';
    const data = await fetchSheetsJson(`${sheetsUrl}${sep}action=tmdb_details&tmdbId=${id}${pinParam}`);
    return data.movie || null;
  }

  const key = syncState.tmdbKey || getSavedTmdbKey();
  if (!key) return null;
  const isBearer = key.length > 60 && key.includes('.');
  const url = isBearer
    ? `https://api.themoviedb.org/3/movie/${id}?language=es-ES`
    : `https://api.themoviedb.org/3/movie/${id}?api_key=${encodeURIComponent(key)}&language=es-ES`;
  const headers = isBearer ? { Authorization: `Bearer ${key}`, accept: 'application/json' } : {};
  const res = await fetch(url, { headers });
  const item = await res.json();
  if (!res.ok) return null;

  return {
    tmdbId: item.id,
    title: item.title || item.original_title || '',
    year: item.release_date ? Number(String(item.release_date).slice(0, 4)) : null,
    runtime: item.runtime ? Number(item.runtime) : null,
    genres: (item.genres || []).map((g) => g.name || '').filter(Boolean),
    posterUrl: item.poster_path ? `https://image.tmdb.org/t/p/w500${item.poster_path}` : '',
    backdropUrl: item.backdrop_path ? `https://image.tmdb.org/t/p/w780${item.backdrop_path}` : '',
    overview: item.overview || '',
  };
}

// =========================================================================
// TEMA, TOASTS, CHISPAS Y MODALES CON PILA DE NAVEGACIÓN
// =========================================================================
function applyTheme(theme) {
  const isDark = theme === 'dark';
  document.documentElement.classList.toggle('dark', isDark);
  const sun = document.getElementById('icon-sun');
  const moon = document.getElementById('icon-moon');
  if (sun && moon) {
    sun.classList.toggle('hidden', !isDark);
    moon.classList.toggle('hidden', isDark);
  }
  const meta = document.getElementById('meta-theme-color');
  if (meta) meta.content = isDark ? '#090608' : '#11090C';
  try { localStorage.setItem(KEYS.THEME, isDark ? 'dark' : 'light'); } catch (e) {}
}

function initTheme() {
  let saved = null;
  try { saved = localStorage.getItem(KEYS.THEME); } catch (e) {}
  applyTheme(saved === 'dark' ? 'dark' : 'light');
}

function syncIosStandaloneViewport() {
  try {
    const isIos = /iP(hone|ad|od)/i.test(navigator.userAgent || '')
      || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isStandalone = window.navigator.standalone === true
      || Boolean(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
    document.documentElement.classList.toggle('ios-standalone', Boolean(isIos && isStandalone));
  } catch (e) {}
}

function showToast(msg, tone = 'neutral') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const el = document.createElement('div');
  const bg = {
    success: 'background:#059669; color:#FFFFFF;',
    danger:  'background:#BE123C; color:#FFFFFF;',
    gold:    'background:linear-gradient(135deg,#190A10 0%,#881337 52%,#B45309 100%); color:#FEF3C7; border:1px solid rgba(251,191,36,0.45);',
    neutral: 'background:#161513; color:#FFFFFF;',
  }[tone] || 'background:#161513; color:#FFFFFF;';
  el.setAttribute('style', bg);
  el.className = 'px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-semibold shadow-elevated anim-in text-center';
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => {
    el.style.transition = 'opacity 0.24s ease, transform 0.24s ease';
    el.style.opacity = '0';
    el.style.transform = 'translateY(-6px)';
    setTimeout(() => el.remove(), 260);
  }, tone === 'gold' ? 3200 : 2300);
}

function launchCelebrationSparkles() {
  const palette = ['#FBBF24', '#E11D48', '#FDE68A', '#FB7185', '#34D399'];
  for (let i = 0; i < 16; i++) {
    const dot = document.createElement('span');
    dot.className = 'cine-sparkle';
    const angle = (-Math.PI * 0.85) + (i / 15) * (Math.PI * 0.7) + (Math.random() - 0.5) * 0.18;
    const dist = 56 + Math.random() * 68;
    dot.style.background = palette[i % palette.length];
    dot.style.setProperty('--sx', `${Math.round(Math.cos(angle) * dist)}px`);
    dot.style.setProperty('--sy', `${Math.round(Math.sin(angle) * dist * 0.65 + 32 + Math.random() * 34)}px`);
    dot.style.setProperty('--sr', `${Math.round((Math.random() - 0.5) * 260)}deg`);
    dot.style.animationDelay = `${Math.round(Math.random() * 140)}ms`;
    document.body.appendChild(dot);
    setTimeout(() => dot.remove(), 1400);
  }
}

let modalNavStack = [];
let _restoringModal = false;

function pushCurrentModalToStack(restoreFn) {
  if (typeof restoreFn === 'function') modalNavStack.push(restoreFn);
}

function popModalHistory() {
  if (modalNavStack.length === 0) { closeModal(); return; }
  const fn = modalNavStack.pop();
  _restoringModal = true;
  try { fn(); } finally { _restoringModal = false; }
}

function openModal({ title, subtitle = '', bodyHtml, actions = [] }) {
  const backdrop = document.getElementById('modal-backdrop');
  const wasClosed = backdrop.classList.contains('hidden');
  if (wasClosed && !_restoringModal) modalNavStack = [];

  const backBtn = document.getElementById('modal-back-btn');
  if (backBtn) backBtn.classList.toggle('hidden', modalNavStack.length === 0);

  const titleEl = document.getElementById('modal-title');
  const subEl = document.getElementById('modal-subtitle');
  const bodyEl = document.getElementById('modal-body');
  const actionsEl = document.getElementById('modal-actions');

  const isSame = !wasClosed && titleEl.textContent === title;
  const prevTop = isSame ? bodyEl.scrollTop : 0;

  titleEl.textContent = title;
  if (subtitle) {
    subEl.textContent = subtitle;
    subEl.classList.remove('hidden');
  } else {
    subEl.classList.add('hidden');
  }

  bodyEl.onclick = null;
  bodyEl.innerHTML = bodyHtml;
  bodyEl.scrollTop = isSame ? prevTop : 0;

  actionsEl.innerHTML = '';
  if (!actions || actions.length === 0) {
    actionsEl.classList.add('hidden');
  } else {
    actionsEl.classList.remove('hidden');
    actions.forEach((act) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = act.label;
      btn.className = act.className || 'btn-tap btn-secondary-pro px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold';
      btn.addEventListener('click', () => {
        if (!act.keepOpen) closeModal();
        if (typeof act.onClick === 'function') act.onClick();
      });
      actionsEl.appendChild(btn);
    });
  }

  const card = document.getElementById('modal-card');
  if (card) card.style.transform = '';
  backdrop.style.backgroundColor = '';
  backdrop.classList.remove('hidden');
  backdrop.classList.add('flex');
}

function closeModal() {
  modalNavStack = [];
  const backBtn = document.getElementById('modal-back-btn');
  if (backBtn) backBtn.classList.add('hidden');
  const backdrop = document.getElementById('modal-backdrop');
  const card = document.getElementById('modal-card');
  if (card) card.style.transform = '';
  backdrop.style.backgroundColor = '';
  backdrop.classList.add('hidden');
  backdrop.classList.remove('flex');
}

function updateHeaderSubtitle(tabName = uiState.activeTab) {
  const el = document.getElementById('header-subtitle');
  if (!el) return;
  const watchedCount = movies.filter((m) => m.status === 'watched').length;
  const watchCount = movies.filter((m) => m.status === 'watchlist').length;
  const map = {
    log: draft.editingId ? `Editando · ${draft.title || 'Película'}` : 'Registrar o añadir a Por ver',
    diary: `${watchedCount} ${watchedCount === 1 ? 'película vista' : 'películas vistas'}`,
    stats: `Afinidad y récords · ${profiles.sebas.name} & ${profiles.raquel.name}`,
    catalog: `${watchedCount} vistas · ${watchCount} por ver`,
  };
  el.textContent = map[tabName] || 'Diario de Cine';
}


function getMissingSeedMovies() {
  if (!Array.isArray(window.FILMOTECA_SEED_MOVIES)) return [];
  const existingIds = new Set(movies.map((m) => m.id));
  const existingTitles = new Set(movies.map((m) => normStr(m.title)));
  return window.FILMOTECA_SEED_MOVIES.filter((sm) => {
    if (existingIds.has(sm.id)) return false;
    if (existingTitles.has(normStr(sm.title))) return false;
    return true;
  });
}

function restoreMissingSeedMovies() {
  const missing = getMissingSeedMovies();
  if (missing.length === 0) return 0;
  const restored = missing.map((sm) => normalizeMovieRecord({ ...sm, source: 'seed', pendingSync: true }));
  movies = [...movies, ...restored];
  // Quita de pendingDeletes si alguno estaba ahí por error
  const restoredIds = new Set(restored.map((m) => m.id));
  pendingDeletes = pendingDeletes.filter((id) => !restoredIds.has(id));
  savePendingDeletesLocal();
  saveMoviesLocal();
  return restored.length;
}
