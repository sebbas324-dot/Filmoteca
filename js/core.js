// =========================================================================
// FILMOTECA v1.2 — MÓDULO CORE (ESTADO, PERFIL POR MÓVIL, VOTO OCULTO, MEDIAS ESTRELLAS)
// =========================================================================
const APP_VERSION = 'v2.0';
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
  DEVICE_USER: 'filmoteca_device_user_v1',
  COLOR_SWAP_V18: 'filmoteca_color_swap_v18',
};

const DEFAULT_PROFILES = {
  sebas:  { key: 'sebas',  name: 'Sebas',  initials: 'SE', color: '#E11D48', colorDark: '#FB7185' },
  raquel: { key: 'raquel', name: 'Raquel', initials: 'RA', color: '#0284C7', colorDark: '#38BDF8' },
};


const STAR_PATH_FULL = 'M 11.83 2.62 Q 12.00 2.10 12.17 2.62 L 14.29 9.06 Q 14.36 9.30 14.61 9.30 L 21.39 9.32 Q 21.94 9.32 21.49 9.65 L 16.03 13.65 Q 15.83 13.79 15.90 14.03 L 17.97 20.48 Q 18.14 21.00 17.70 20.68 L 12.20 16.72 Q 12.00 16.57 11.80 16.72 L 6.30 20.68 Q 5.86 21.00 6.03 20.48 L 8.10 14.03 Q 8.17 13.79 7.97 13.65 L 2.51 9.65 Q 2.06 9.32 2.61 9.32 L 9.39 9.30 Q 9.64 9.30 9.71 9.06 Z';
const STAR_PATH_HALF = 'M 12.00 2.36 L 12.00 16.65 Q 11.90 16.65 11.80 16.72 L 6.30 20.68 Q 5.86 21.00 6.03 20.48 L 8.10 14.03 Q 8.17 13.79 7.97 13.65 L 2.51 9.65 Q 2.06 9.32 2.61 9.32 L 9.39 9.30 Q 9.64 9.30 9.71 9.06 L 11.83 2.62 Q 11.91 2.36 12.00 2.36 Z';

function starSvg(cls = 'star-ico') {
  return `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${STAR_PATH_FULL}" fill="currentColor"/></svg>`;
}

function starOutlineSvg(cls = 'star-ico') {
  return `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${STAR_PATH_FULL}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/></svg>`;
}

const UI_ICONS = {
  film: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="4" width="19" height="16" rx="2.5"/><path d="M7 4v16M17 4v16M2.5 9.5h4.5M2.5 14.5h4.5M17 9.5h4.5M17 14.5h4.5"/></svg>',
  tv: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="6.5" width="19" height="13.5" rx="2.5"/><path d="m8.5 3 3.5 3.5L15.5 3"/></svg>',
  calendar: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M16 2.5v4M8 2.5v4M3 10h18"/></svg>',
  calendarSm: '<svg class="w-3 h-3 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M16 2.5v4M8 2.5v4M3 10h18"/></svg>',
  wrapped: '<svg class="w-[18px] h-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8.5 8.5h7M8.5 12h4.5"/><path d="m14.5 14.5 1 2 2 1-2 1-1 2-1-2-2-1 2-1 1-2Z" fill="currentColor" stroke="none"/></svg>',
  swords: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 4.5 19.5 9.5M4 20l6-6M19 4l-9 9M9.5 14.5l5 5M4 4l6 6"/></svg>',
  sortVert: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m7 15 5 5 5-5M7 9l5-5 5 5"/></svg>',
  lock: '<svg class="w-3 h-3 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/></svg>',
  eye: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="2.7"/></svg>',
  bookmark: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 4h11a1.5 1.5 0 0 1 1.5 1.5V20l-7-4-7 4V5.5A1.5 1.5 0 0 1 6.5 4Z"/></svg>',
  pin: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-6.5-5.2-6.5-11a6.5 6.5 0 1 1 13 0c0 5.8-6.5 11-6.5 11Z"/><circle cx="12" cy="10" r="2.3"/></svg>',
  user: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="3.8"/><path d="M4.8 19.5a7.2 7.2 0 0 1 14.4 0"/></svg>',
  note: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M5 5.5A2.5 2.5 0 0 1 7.5 3h9A2.5 2.5 0 0 1 19 5.5v13a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 5 18.5v-13Z"/><path d="M8.5 8.5h7M8.5 12.5h7M8.5 16.5h4"/></svg>',
  play: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="currentColor"><path d="M7.5 5.2c0-1.1 1.2-1.8 2.2-1.2l9.7 6.3c.9.6.9 1.9 0 2.5l-9.7 6.3c-1 .6-2.2-.1-2.2-1.2V5.2Z"/></svg>',
  x: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>',
  sparkles: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 1.7 4.8L18.5 9.5l-4.8 1.7L12 16l-1.7-4.8L5.5 9.5l4.8-1.7L12 3Z"/><path d="M19 15.5 19.8 18l2.2.8-2.2.8-.8 2.4-.8-2.4-2.2-.8 2.2-.8.8-2.5Z"/></svg>',
  flame: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.8c.5 3.6-2.4 5.2-2.4 8.2 0 1.6 1 2.7 2.4 2.7s2.4-1.1 2.4-2.7c0-.7-.2-1.4-.5-2 2.7 1.4 4.6 4.1 4.6 7a6.5 6.5 0 1 1-13 0c0-3.8 2.4-6.9 6.5-13.2Z"/></svg>',
  ticket: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8.5A2.5 2.5 0 0 1 5.5 6h13A2.5 2.5 0 0 1 21 8.5v1.3a2.2 2.2 0 0 0 0 4.4v1.3a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 15.5v-1.3a2.2 2.2 0 0 0 0-4.4V8.5Z"/><path d="M9.5 6v12" stroke-dasharray="2 2.5"/></svg>',
  refresh: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>',
  plus: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  check: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
};

// Paleta editorial curada (tonos joya apagados, elegantes y legibles en claro y oscuro)
const GENRE_COLORS = {
  'familia':           { hex: '#D97706', rgb: '217, 119, 6' },
  'aventura':          { hex: '#0D9488', rgb: '13, 148, 136' },
  'animacion':         { hex: '#7C3AED', rgb: '124, 58, 237' },
  'comedia':           { hex: '#EA580C', rgb: '234, 88, 12' },
  'fantasia':          { hex: '#9333EA', rgb: '147, 51, 234' },
  'romance':           { hex: '#E11D48', rgb: '225, 29, 72' },
  'accion':            { hex: '#DC2626', rgb: '220, 38, 38' },
  'ciencia ficcion':   { hex: '#0284C7', rgb: '2, 132, 199' },
  'sci-fi y fantasia': { hex: '#0284C7', rgb: '2, 132, 199' },
  'drama':             { hex: '#475569', rgb: '71, 85, 105' },
  'suspense':          { hex: '#4338CA', rgb: '67, 56, 202' },
  'misterio':          { hex: '#4F46E5', rgb: '79, 70, 229' },
  'terror':            { hex: '#991B1B', rgb: '153, 27, 27' },
  'crimen':            { hex: '#6D28D9', rgb: '109, 40, 217' },
  'historia':          { hex: '#92400E', rgb: '146, 64, 14' },
  'belica':            { hex: '#78350F', rgb: '120, 53, 15' },
  'western':           { hex: '#B45309', rgb: '180, 83, 9' },
  'musica':            { hex: '#DB2777', rgb: '219, 39, 119' },
  'documental':        { hex: '#059669', rgb: '5, 150, 105' },
  'accion y aventura': { hex: '#0F766E', rgb: '15, 118, 110' },
  'infantil':          { hex: '#CA8A04', rgb: '202, 138, 4' },
  'pelicula de tv':    { hex: '#64748B', rgb: '100, 116, 139' },
  'tv':                { hex: '#64748B', rgb: '100, 116, 139' },
};

const GENRE_FALLBACK_PAL = [
  { hex: '#0D9488', rgb: '13, 148, 136' },
  { hex: '#7C3AED', rgb: '124, 58, 237' },
  { hex: '#D97706', rgb: '217, 119, 6' },
  { hex: '#0284C7', rgb: '2, 132, 199' },
  { hex: '#E11D48', rgb: '225, 29, 72' },
  { hex: '#059669', rgb: '5, 150, 105' },
];

function getGenreColor(genreName) {
  const key = normStr(genreName);
  if (GENRE_COLORS[key]) return GENRE_COLORS[key];
  return GENRE_FALLBACK_PAL[hashIdx(key, GENRE_FALLBACK_PAL.length)];
}

function getScoreVerdict(val) {
  const n = clampRating(val);
  if (n === null) return { label: 'Toca estrellas o desliza', tone: 'muted' };
  if (n >= 4.95) return { label: 'Obra maestra', tone: 'gold' };
  if (n >= 4.5)  return { label: 'Imprescindible', tone: 'gold' };
  if (n >= 4.0)  return { label: 'Muy buena', tone: 'high' };
  if (n >= 3.4)  return { label: 'Buena', tone: 'mid' };
  if (n >= 2.7)  return { label: 'Entretenida', tone: 'mid' };
  if (n >= 1.8)  return { label: 'Floja', tone: 'low' };
  return { label: 'Para olvidar', tone: 'low' };
}

const PLACE_PRESETS = ['Casa', 'Cine', 'Videollamada', 'Viaje'];

const TMDB_GENRE_MAP = {
  28: 'Acción', 12: 'Aventura', 16: 'Animación', 35: 'Comedia', 80: 'Crimen',
  99: 'Documental', 18: 'Drama', 10751: 'Familia', 14: 'Fantasía', 36: 'Historia',
  27: 'Terror', 10402: 'Música', 9648: 'Misterio', 10749: 'Romance', 878: 'Ciencia ficción',
  10770: 'TV', 53: 'Suspense', 10752: 'Bélica', 37: 'Western',
  10759: 'Acción y Aventura', 10762: 'Infantil', 10763: 'Noticias', 10764: 'Reality',
  10765: 'Sci-Fi y Fantasía', 10766: 'Telenovela', 10767: 'Talk Show', 10768: 'Guerra y Política',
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
let deviceUser = ''; // '' | 'sebas' | 'raquel' | 'shared'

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
  diarySearch: '',
  diaryFilter: 'all', // 'all' | 'perfect' | 'tie' | 'clash' | 'partial'
  diaryExpandedId: null,
  diaryLimit: 40,
  catalogMedia: 'movie', // 'movie' | 'tv'
  catalogTab: 'watched', // 'watched' | 'watchlist' | 'all'
  catalogView: 'gallery', // 'gallery' | 'posters'
  catalogSearch: '',
  catalogSort: 'recent',
  catalogGenre: 'all',
  catalogOnlyPriority: false,
  logSearchQuery: '',
  logSearchMedia: 'multi', // 'multi' | 'movie' | 'tv'
  logTmdbResults: [],
  logTmdbLoading: false,
  logTmdbError: '',
  logOpenDrawer: '',
  statsMedia: 'movie', // 'movie' | 'tv'
  statsYear: 'all', // 'all' | '2026' | ...
  statsPeopleTab: 'studios', // 'studios' | 'directors' | 'cast'
  statsHotTakeTab: 'loved', // 'loved' | 'harsher'
  discoverTab: 'for_you', // 'for_you' | 'trending' | 'now_playing'
  discoverPage: { for_you: 1, trending: 1, now_playing: 1 },
  discoverSeedOffset: 0,
  discoverLoading: false,
  discoverItems: [],
  discoverContext: '',
  discoverError: '',
  discoverNeedsUpgrade: false,
  statsMonthScope: '6m',
  statsSelectedMonth: '',
  statsTopScope: 'pair',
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
    status: 'watched',
    dateWatched: todayISO(),
    place: '',
    proposedBy: '',
    notes: '',
    ratingSebas: null,
    ratingRaquel: null,
    soloMode: false,
    rateBothHere: false,
    clearSebas: false,
    clearRaquel: false,
    // Modo Voto Oculto en un solo móvil (por turnos)
    blindMode: false,
    blindTurn: 'sebas',
    blindSebasLocked: false,
    blindRaquelLocked: false,
    // Tipo, prioridad y progreso ligero de series
    mediaType: 'movie', // 'movie' | 'tv'
    priority: false,
    season: 1,
    episode: 1,
    seasonsCount: null,
    episodesCount: null,
    // Metadatos TMDB
    tmdbId: null,
    year: null,
    releaseDate: '',
    runtime: null,
    genres: [],
    posterUrl: '',
    backdropUrl: '',
    overview: '',
    tmdbVote: null,
    trailerUrl: '',
    collection: null,
    director: '',
    studio: '',
    cast: [],
  };
}

let draft = createEmptyDraft();

// =========================================================================
// PERFIL DE DISPOSITIVO Y LÓGICA DE VOTO OCULTO ENTRE MÓVILES
// =========================================================================
function getOtherUserKey(who) {
  if (who === 'sebas') return 'raquel';
  if (who === 'raquel') return 'sebas';
  return '';
}

function setDeviceUser(val) {
  const clean = (val === 'sebas' || val === 'raquel' || val === 'shared') ? val : '';
  deviceUser = clean;
  try { localStorage.setItem(KEYS.DEVICE_USER, clean); } catch (e) {}
  renderDeviceUserBadge();
  updateHeaderSubtitle();
  renderActiveTab();
}

function renderDeviceUserBadge() {
  const badge = document.getElementById('header-user-badge');
  const btn = document.getElementById('btn-device-user');
  if (!badge || !btn) return;
  if (deviceUser === 'sebas' || deviceUser === 'raquel') {
    const p = profiles[deviceUser];
    badge.textContent = p.initials;
    badge.style.background = p.color;
    badge.style.color = '#FFFFFF';
    btn.title = `Este móvil es de ${p.name} (toca para cambiar)`;
  } else if (deviceUser === 'shared') {
    badge.textContent = '2';
    badge.style.background = 'rgba(245, 158, 11, 0.34)';
    badge.style.color = '#FEF3C7';
    btn.title = 'Modo compartido (toca para cambiar)';
  } else {
    badge.textContent = '?';
    badge.style.background = 'rgba(255, 255, 255, 0.16)';
    badge.style.color = '#FDE68A';
    btn.title = 'Elige quién usa este móvil';
  }
}

function getMovieVoteState(m) {
  const hasSebas = clampRating(m?.ratingSebas) !== null;
  const hasRaquel = clampRating(m?.ratingRaquel) !== null;
  const bothVoted = hasSebas && hasRaquel;
  const noneVoted = !hasSebas && !hasRaquel;
  const isSolo = Boolean(m?.soloMode || m?.meta?.soloMode);
  const singleVoter = (hasSebas !== hasRaquel) ? (hasSebas ? 'sebas' : 'raquel') : null;
  const missingVoter = singleVoter ? getOtherUserKey(singleVoter) : null;

  // Solo se oculta cuando está marcada como Vista, tiene exactamente 1 nota y NO está marcada en modo solitario
  const isBlindPending = Boolean(m && (m.status === 'watched' || m.status === 'watching') && !isSolo && singleVoter !== null);
  const hideSebas = Boolean(isBlindPending && singleVoter === 'sebas' && deviceUser !== 'sebas');
  const hideRaquel = Boolean(isBlindPending && singleVoter === 'raquel' && deviceUser !== 'raquel');
  const isHiddenForMe = hideSebas || hideRaquel;
  const waitingOnOther = Boolean(isBlindPending && deviceUser === singleVoter);
  const needsMyVote = Boolean(isBlindPending && deviceUser === missingVoter);

  return {
    hasSebas,
    hasRaquel,
    bothVoted,
    noneVoted,
    isSolo,
    singleVoter,
    missingVoter,
    isBlindPending,
    hideSebas,
    hideRaquel,
    isHiddenForMe,
    waitingOnOther,
    needsMyVote,
  };
}

function renderDevicePickerBannerHtml() {
  if (deviceUser) return '';
  return `
    <div class="card-pro p-3.5 space-y-2.5" style="border-color:rgba(217,119,6,0.42); background:linear-gradient(135deg, rgba(245,158,11,0.08) 0%, var(--surface) 60%);">
      <div class="flex items-start justify-between gap-2">
        <div class="min-w-0">
          <div class="font-display text-xs sm:text-sm font-extrabold text-ink">¿Quién usa este móvil?</div>
          <p class="text-[11px] text-inkMuted leading-snug mt-0.5">
            Elige tu perfil una vez para ocultar automáticamente la nota del otro hasta que los dos votéis.
          </p>
        </div>
      </div>
      <div class="grid grid-cols-3 gap-1.5">
        <button type="button" data-action="set-device-user" data-who="sebas"
          class="btn-tap py-2 px-2 rounded-xl text-xs font-extrabold text-white flex items-center justify-center gap-1.5"
          style="background:${profiles.sebas.color};">
          <span>Soy ${esc(profiles.sebas.name)}</span>
        </button>
        <button type="button" data-action="set-device-user" data-who="raquel"
          class="btn-tap py-2 px-2 rounded-xl text-xs font-extrabold text-white flex items-center justify-center gap-1.5"
          style="background:${profiles.raquel.color};">
          <span>Soy ${esc(profiles.raquel.name)}</span>
        </button>
        <button type="button" data-action="set-device-user" data-who="shared"
          class="btn-tap btn-secondary-pro py-2 px-2 rounded-xl text-[11px] font-bold">
          Compartido
        </button>
      </div>
    </div>
  `;
}

function openDeviceUserModal() {
  const opts = [
    {
      id: 'sebas',
      title: `Móvil de ${profiles.sebas.name}`,
      desc: `Al registrar ves tu nota primero y ocultas la de ${profiles.raquel.name} hasta que ambos votéis.`,
      badge: renderAvatarHtml('sebas', 'w-9 h-9 text-xs'),
    },
    {
      id: 'raquel',
      title: `Móvil de ${profiles.raquel.name}`,
      desc: `Al registrar ves tu nota primero y ocultas la de ${profiles.sebas.name} hasta que ambos votéis.`,
      badge: renderAvatarHtml('raquel', 'w-9 h-9 text-xs'),
    },
    {
      id: 'shared',
      title: 'Modo compartido (1 móvil)',
      desc: 'Para votar los dos desde el mismo dispositivo usando el modo por turnos.',
      badge: `<span class="w-9 h-9 rounded-full inline-flex items-center justify-center font-display text-xs font-extrabold text-amber-700 shrink-0" style="background:rgba(245,158,11,0.20); border:1px solid rgba(217,119,6,0.35);">2×</span>`,
    },
  ];

  openModal({
    title: '¿Quién usa este móvil?',
    subtitle: 'Se guarda solo en este dispositivo',
    bodyHtml: `
      <div class="space-y-2">
        ${opts.map((o) => `
          <button type="button" data-pick-device-user="${o.id}"
            class="btn-tap w-full p-3 rounded-2xl border text-left flex items-center gap-3 ${deviceUser === o.id ? 'bg-surfaceAlt' : 'bg-white'}"
            style="${deviceUser === o.id ? 'border-color:var(--accent); box-shadow:0 0 0 2px var(--accent-soft);' : ''}">
            ${o.badge}
            <div class="min-w-0 flex-1">
              <div class="font-display text-sm font-extrabold text-ink">${esc(o.title)}</div>
              <div class="text-[11px] text-inkMuted leading-snug mt-0.5">${esc(o.desc)}</div>
            </div>
            ${deviceUser === o.id ? `<span class="text-crimson font-extrabold shrink-0">✓</span>` : ''}
          </button>
        `).join('')}
      </div>
    `,
    actions: [{ label: 'Cerrar' }],
  });

  document.getElementById('modal-body').onclick = (e) => {
    const b = e.target.closest('[data-pick-device-user]');
    if (!b) return;
    const picked = b.dataset.pickDeviceUser;
    closeModal();
    setDeviceUser(picked);
    const label = picked === 'shared' ? 'Modo compartido' : `Perfil: ${profiles[picked].name}`;
    showToast(label, 'success');
  };
}

// =========================================================================
// ESTRELLAS INTERACTIVAS DE 0.5 EN 0.5 (SVG PURO SIN CONFLICTOS EN SAFARI)
// =========================================================================
function renderHalfStarPickerHtml(personKey, scoreVal, colorHex, actionName = 'set-score', sizeCls = 'w-8 h-8') {
  const hasVal = scoreVal !== null && scoreVal !== undefined;
  const val = hasVal ? Number(scoreVal) : 0;

  return [1, 2, 3, 4, 5].map((star) => {
    const diff = val - (star - 1);
    const isFull = hasVal && diff >= 0.78;
    const isHalf = hasVal && !isFull && diff >= 0.25;
    const halfVal = (star - 0.5).toFixed(1);
    const fullVal = star.toFixed(1);

    return `
      <div class="half-star-slot ${isFull || isHalf ? 'is-lit' : ''}" style="--star-glow:${colorHex};">
        <svg class="${sizeCls} pointer-events-none" viewBox="0 0 24 24" aria-hidden="true">
          <path d="${STAR_PATH_FULL}" fill="rgba(130, 130, 145, 0.22)" />
          ${isFull ? `<path d="${STAR_PATH_FULL}" fill="${colorHex}" />` : ''}
          ${isHalf ? `<path d="${STAR_PATH_HALF}" fill="${colorHex}" />` : ''}
        </svg>
        <button type="button" data-log-action="${actionName}" data-who="${personKey}" data-val="${halfVal}"
          class="half-star-hit is-left" aria-label="${halfVal} estrellas" title="Poner ${halfVal}"></button>
        <button type="button" data-log-action="${actionName}" data-who="${personKey}" data-val="${fullVal}"
          class="half-star-hit is-right" aria-label="${fullVal} estrellas" title="Poner ${fullVal}"></button>
      </div>
    `;
  }).join('');
}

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

function formatShortDate(isoStr) {
  const norm = normalizeDateToISO(isoStr);
  const m = norm.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return 'Sin fecha';
  const mo = Number(m[2]) - 1;
  if (mo < 0 || mo > 11) return norm;
  const curYr = String(new Date().getFullYear());
  if (m[1] === curYr) return `${Number(m[3])} ${MONTHS_SHORT_ES[mo]}`;
  return `${Number(m[3])} ${MONTHS_SHORT_ES[mo]} '${m[1].slice(2)}`;
}

function cleanSagaName(raw) {
  let s = String(raw || '').trim();
  if (!s) return 'Saga';
  s = s
    .replace(/\s*[-–—:]\s*Colecci[oó]n$/i, '')
    .replace(/\s*\(Colecci[oó]n\)$/i, '')
    .replace(/\s+Colecci[oó]n$/i, '')
    .replace(/\s*[-–—:]\s*Collection$/i, '')
    .replace(/\s+Collection$/i, '')
    .replace(/\s*[-–—:]\s*Saga$/i, '')
    .trim();
  return s || String(raw || '').trim();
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
// PERSISTENCIA LOCAL Y GUARDADO INDIVIDUAL EN SHEETS
// =========================================================================
function isTvItem(m) {
  return Boolean(m && (m.mediaType === 'tv' || (m.meta && m.meta.mediaType === 'tv')));
}

function isUpcomingRelease(m) {
  const rd = normalizeDateToISO(m?.releaseDate || m?.meta?.releaseDate || '');
  if (!rd) return false;
  return rd > todayISO();
}

function getUpcomingCountdownLabel(m) {
  const rd = normalizeDateToISO(m?.releaseDate || m?.meta?.releaseDate || '');
  if (!rd || rd <= todayISO()) return '';
  const todayParts = todayISO().split('-').map(Number);
  const relParts = rd.split('-').map(Number);
  const t0 = Date.UTC(todayParts[0], todayParts[1] - 1, todayParts[2]);
  const t1 = Date.UTC(relParts[0], relParts[1] - 1, relParts[2]);
  const days = Math.round((t1 - t0) / 86400000);
  if (days <= 0) return '';
  if (days === 1) return 'Mañana';
  if (days <= 60) return `En ${days}d`;
  const mo = (MONTHS_SHORT_ES[(relParts[1] || 1) - 1] || '').toUpperCase();
  return `${mo} ${relParts[0]}`;
}

function formatTvProgress(m) {
  if (!isTvItem(m)) return '';
  const s = Math.max(1, Number(m?.meta?.season || m?.season || 1));
  const e = Math.max(1, Number(m?.meta?.episode || m?.episode || 1));
  return `T${s} · E${String(e).padStart(2, '0')}`;
}

function getMovieRewatches(m) {
  const arr = m?.meta?.rewatches;
  if (!Array.isArray(arr)) return [];
  return arr
    .filter((x) => x && typeof x === 'object')
    .map((x) => ({
      dateWatched: normalizeDateToISO(x.dateWatched),
      ratingSebas: clampRating(x.ratingSebas),
      ratingRaquel: clampRating(x.ratingRaquel),
      ratingAvg: clampRating(x.ratingAvg) ?? computeAverageRating(x.ratingSebas, x.ratingRaquel),
      place: String(x.place || '').trim(),
      notes: String(x.notes || '').trim(),
    }));
}

function getMovieViewCount(m) {
  if (!m || m.status !== 'watched') return 0;
  return 1 + getMovieRewatches(m).length;
}

function movieMatchesYear(m, yearFilter = 'all') {
  if (!yearFilter || yearFilter === 'all') return true;
  const y = String(yearFilter);
  if (String(m?.dateWatched || '').startsWith(`${y}-`)) return true;
  return getMovieRewatches(m).some((rw) => String(rw.dateWatched || '').startsWith(`${y}-`));
}

function getAvailableWatchedYears(mediaType = 'movie') {
  const wantTv = mediaType === 'tv';
  const years = new Set();
  movies.forEach((m) => {
    if (m.status !== 'watched' || isTvItem(m) !== wantTv) return;
    const y0 = String(m.dateWatched || '').slice(0, 4);
    if (/^\d{4}$/.test(y0)) years.add(y0);
    getMovieRewatches(m).forEach((rw) => {
      const yr = String(rw.dateWatched || '').slice(0, 4);
      if (/^\d{4}$/.test(yr)) years.add(yr);
    });
  });
  return [...years].sort((a, b) => b.localeCompare(a));
}


function mergeTmdbDetailsIntoMovie(m, details, { overwriteVisuals = false, overwriteTitle = false } = {}) {
  if (!details) return m;
  const nextMeta = { ...(m.meta || {}) };
  const mType = details.mediaType === 'tv' ? 'tv' : (isTvItem(m) ? 'tv' : 'movie');
  if (mType === 'tv') nextMeta.mediaType = 'tv';
  else delete nextMeta.mediaType;

  if (details.releaseDate) nextMeta.releaseDate = details.releaseDate;
  if (details.tmdbVote !== null && details.tmdbVote !== undefined) nextMeta.tmdbVote = Number(details.tmdbVote);
  if (details.trailerUrl) nextMeta.trailerUrl = details.trailerUrl;
  if (details.collection && details.collection.name) nextMeta.collection = details.collection;
  if (details.director) nextMeta.director = details.director;
  if (details.studio) nextMeta.studio = details.studio;
  if (Array.isArray(details.cast) && details.cast.length > 0) nextMeta.cast = details.cast;
  if (details.seasonsCount) nextMeta.seasonsCount = Number(details.seasonsCount);
  if (details.episodesCount) nextMeta.episodesCount = Number(details.episodesCount);

  return normalizeMovieRecord({
    ...m,
    title: (overwriteTitle && details.title) ? details.title : m.title,
    mediaType: mType,
    tmdbId: details.tmdbId || m.tmdbId,
    year: details.year || m.year,
    runtime: details.runtime || m.runtime,
    genres: (Array.isArray(details.genres) && details.genres.length > 0) ? details.genres : m.genres,
    posterUrl: (overwriteVisuals && details.posterUrl) ? details.posterUrl : (m.posterUrl || details.posterUrl || ''),
    backdropUrl: (overwriteVisuals && details.backdropUrl) ? details.backdropUrl : (m.backdropUrl || details.backdropUrl || ''),
    overview: (overwriteVisuals && details.overview) ? details.overview : (m.overview || details.overview || ''),
    meta: nextMeta,
  });
}

function normalizeMovieRecord(raw) {
  const rS = clampRating(raw.ratingSebas);
  const rR = clampRating(raw.ratingRaquel);
  const avg = computeAverageRating(rS, rR);
  const genres = Array.isArray(raw.genres)
    ? raw.genres.map((g) => String(g).trim()).filter(Boolean)
    : String(raw.genres || '').split(',').map((g) => g.trim()).filter(Boolean);

  const meta = { ...(raw.meta && typeof raw.meta === 'object' ? raw.meta : {}) };
  const mediaType = (raw.mediaType === 'tv' || meta.mediaType === 'tv') ? 'tv' : 'movie';
  if (mediaType === 'tv') meta.mediaType = 'tv';
  else delete meta.mediaType;

  const soloMode = Boolean(raw.soloMode || meta.soloMode);
  if (soloMode) meta.soloMode = true;
  else delete meta.soloMode;

  const priority = Boolean(raw.priority !== undefined ? raw.priority : meta.priority);
  if (priority) meta.priority = true;
  else delete meta.priority;

  const releaseDate = normalizeDateToISO(raw.releaseDate || meta.releaseDate || '');
  if (releaseDate) meta.releaseDate = releaseDate;

  if (raw.trailerUrl) meta.trailerUrl = String(raw.trailerUrl).trim();
  if (raw.tmdbVote !== undefined && raw.tmdbVote !== null && raw.tmdbVote !== '') meta.tmdbVote = Number(raw.tmdbVote);
  if (raw.collection && raw.collection.name) meta.collection = raw.collection;
  if (raw.director) meta.director = String(raw.director).trim();
  if (raw.studio) meta.studio = String(raw.studio).trim();
  if (Array.isArray(raw.cast) && raw.cast.length > 0) meta.cast = raw.cast;
  if (raw.season) meta.season = Math.max(1, Number(raw.season));
  if (raw.episode) meta.episode = Math.max(1, Number(raw.episode));
  if (raw.seasonsCount) meta.seasonsCount = Number(raw.seasonsCount);
  if (raw.episodesCount) meta.episodesCount = Number(raw.episodesCount);

  let status = 'watchlist';
  if (raw.status === 'watched') status = 'watched';
  else if (raw.status === 'watching') status = 'watching';

  return {
    id: String(raw.id || makeMovieSlug(raw.title || 'peli')),
    title: String(raw.title || 'Sin título').trim(),
    mediaType,
    status,
    dateWatched: normalizeDateToISO(raw.dateWatched),
    ratingSebas: rS,
    ratingRaquel: rR,
    ratingAvg: avg !== null ? avg : clampRating(raw.ratingAvg),
    place: String(raw.place || '').trim(),
    proposedBy: String(raw.proposedBy || '').trim(),
    notes: String(raw.notes || '').trim(),
    tmdbId: raw.tmdbId ? Number(raw.tmdbId) : null,
    year: raw.year ? Number(raw.year) : null,
    releaseDate,
    runtime: raw.runtime ? Number(raw.runtime) : null,
    genres,
    posterUrl: String(raw.posterUrl || '').trim(),
    backdropUrl: String(raw.backdropUrl || '').trim(),
    overview: String(raw.overview || '').trim(),
    priority,
    createdAtMs: Number(raw.createdAtMs) || Date.now(),
    updatedAtMs: Number(raw.updatedAtMs) || Number(raw.createdAtMs) || Date.now(),
    soloMode,
    meta,
    source: raw.source || 'local',
    pendingSync: Boolean(raw.pendingSync),
  };
}

async function persistSingleMovieRecord(record, opts = {}) {
  const clean = normalizeMovieRecord({
    ...record,
    updatedAtMs: Date.now(),
    source: syncState.connected ? 'sheets' : 'local',
    pendingSync: !syncState.connected && Boolean(syncState.apiUrl || getSavedSheetsUrl()),
  });

  let finalMovie = clean;
  let mergedWithRemote = false;

  try {
    if (syncState.connected && syncState.apiUrl) {
      const res = await fetchSheetsJson(syncState.apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'upsert',
          pin: syncState.pin || '',
          editedBy: deviceUser || '',
          clearFields: Array.isArray(opts.clearFields) ? opts.clearFields : [],
          allowStatusDowngrade: Boolean(opts.allowStatusDowngrade),
          movie: { ...clean, source: 'sheets', pendingSync: false },
        }),
      });
      if (res && res.movie && typeof mapSheetRowsToMovies === 'function') {
        const mapped = mapSheetRowsToMovies([res.movie])[0];
        if (mapped) finalMovie = mapped;
      } else {
        finalMovie.source = 'sheets';
        finalMovie.pendingSync = false;
      }
      mergedWithRemote = Boolean(res && res.mergedWithRemote);
    }
  } catch (err) {
    finalMovie.pendingSync = true;
    activateLocalMode('Sin conexión. Cambio guardado en cola offline.');
  }

  // Si el servidor fusionó con otro ID canónico, elimina el ID temporal local
  if (finalMovie.id !== clean.id) {
    movies = movies.filter((m) => m.id !== clean.id);
  }
  const idx = movies.findIndex((m) => m.id === finalMovie.id);
  if (idx >= 0) movies[idx] = finalMovie;
  else movies.unshift(finalMovie);

  saveMoviesLocal();
  renderSyncBadge();
  updateHeaderSubtitle();

  if (mergedWithRemote) {
    Object.defineProperty(finalMovie, '_mergedWithRemote', { value: true, enumerable: false, configurable: true });
  }
  return finalMovie;
}

async function persistBatchMovies(changedList) {
  if (!Array.isArray(changedList) || changedList.length === 0) return true;
  const now = Date.now();
  const hasUrl = Boolean(syncState.apiUrl || getSavedSheetsUrl());
  const normalized = changedList.map((m) => normalizeMovieRecord({
    ...m,
    updatedAtMs: now,
    source: syncState.connected ? 'sheets' : 'local',
    pendingSync: !syncState.connected && hasUrl,
  }));

  normalized.forEach((nm) => {
    const idx = movies.findIndex((x) => x.id === nm.id);
    if (idx >= 0) movies[idx] = nm;
    else movies.unshift(nm);
  });
  saveMoviesLocal();

  if (syncState.connected && syncState.apiUrl) {
    try {
      await fetchSheetsJson(syncState.apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'batchUpsert',
          pin: syncState.pin || '',
          movies: normalized.map((m) => ({ ...m, source: 'sheets', pendingSync: false })),
        }),
      });
      normalized.forEach((nm) => {
        const idx = movies.findIndex((x) => x.id === nm.id);
        if (idx >= 0) {
          movies[idx].source = 'sheets';
          movies[idx].pendingSync = false;
        }
      });
      saveMoviesLocal();
    } catch (err) {
      normalized.forEach((nm) => {
        const idx = movies.findIndex((x) => x.id === nm.id);
        if (idx >= 0) movies[idx].pendingSync = true;
      });
      saveMoviesLocal();
      activateLocalMode('Orden guardado en local. Se subirá al reconectar.');
    }
  }
  renderSyncBadge();
  return true;
}

// =========================================================================
// MOTOR DE RANKING Y DESEMPATE (PAREJA / SEBAS / RAQUEL)
// =========================================================================
function getTieMetaKey(scope = 'pair') {
  if (scope === 'sebas') return 'tieSebas';
  if (scope === 'raquel') return 'tieRaquel';
  return 'tiePair';
}

function getMovieScopeScore(m, scope = 'pair') {
  if (!m || m.status !== 'watched') return null;
  const vs = getMovieVoteState(m);
  if (scope === 'sebas') {
    return vs.hideSebas ? null : clampRating(m.ratingSebas);
  }
  if (scope === 'raquel') {
    return vs.hideRaquel ? null : clampRating(m.ratingRaquel);
  }
  if (vs.isHiddenForMe || vs.waitingOnOther) return null;
  return clampRating(m.ratingAvg);
}

function getSortedTopMovies(scope = 'pair', mediaType = 'movie', yearFilter = 'all') {
  const tieKey = getTieMetaKey(scope);
  const wantTv = mediaType === 'tv';
  const raw = [];
  movies.forEach((m) => {
    if (isTvItem(m) !== wantTv) return;
    if (!movieMatchesYear(m, yearFilter)) return;
    const score = getMovieScopeScore(m, scope);
    if (score === null) return;
    const tieVal = Number(m.meta && m.meta[tieKey]) || 0;
    raw.push({ movie: m, score, scoreKey: score.toFixed(1), tieVal });
  });

  raw.sort((a, b) =>
    (b.score - a.score)
    || (b.tieVal - a.tieVal)
    || a.movie.title.localeCompare(b.movie.title, 'es')
  );

  // Agrupar por nota exacta para detectar empates reales
  const groupsMap = new Map();
  raw.forEach((entry) => {
    if (!groupsMap.has(entry.scoreKey)) {
      groupsMap.set(entry.scoreKey, { scoreKey: entry.scoreKey, scoreNum: entry.score, items: [] });
    }
    groupsMap.get(entry.scoreKey).items.push(entry);
  });

  const list = [];
  const tieGroups = [];
  let cursor = 1;

  groupsMap.forEach((grp) => {
    // Contar cuántas veces aparece cada tieVal dentro del mismo tramo de nota
    const tieValCounts = {};
    grp.items.forEach((it) => {
      tieValCounts[it.tieVal] = (tieValCounts[it.tieVal] || 0) + 1;
    });

    let hasUnresolved = false;
    let unrankedCount = 0;

    // Calcular displayRank honesto: si dos pelis comparten score Y tieVal, comparten rango (#1=)
    let posInGroup = 0;
    while (posInGroup < grp.items.length) {
      const cur = grp.items[posInGroup];
      const sameCount = tieValCounts[cur.tieVal] || 1;
      const isTied = grp.items.length > 1 && sameCount > 1;
      if (isTied) hasUnresolved = true;
      if (cur.tieVal === 0 && grp.items.length > 1) unrankedCount += 1;

      const rankForBlock = cursor + posInGroup;
      for (let k = 0; k < sameCount && (posInGroup + k) < grp.items.length; k++) {
        const it = grp.items[posInGroup + k];
        list.push({
          movie: it.movie,
          score: it.score,
          scoreKey: it.scoreKey,
          tieVal: it.tieVal,
          displayRank: rankForBlock,
          isTied,
        });
      }
      posInGroup += sameCount;
    }

    if (grp.items.length >= 2) {
      tieGroups.push({
        scoreKey: grp.scoreKey,
        scoreNum: grp.scoreNum,
        startRank: cursor,
        items: grp.items.map((x) => x.movie),
        hasUnresolved,
        unrankedCount,
      });
    }
    cursor += grp.items.length;
  });

  return {
    list,
    tieGroups,
    unresolvedTieGroups: tieGroups.filter((g) => g.hasUnresolved),
  };
}

function loadLocalData() {
  try {
    const rawUser = localStorage.getItem(KEYS.DEVICE_USER);
    if (rawUser === 'sebas' || rawUser === 'raquel' || rawUser === 'shared') {
      deviceUser = rawUser;
    }
  } catch (e) {}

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
    if (!localStorage.getItem(KEYS.COLOR_SWAP_V18)) {
      if (String(profiles.sebas.color || '').toUpperCase() === '#0284C7'
          && String(profiles.raquel.color || '').toUpperCase() === '#E11D48') {
        profiles.sebas.color = DEFAULT_PROFILES.sebas.color;
        profiles.sebas.colorDark = DEFAULT_PROFILES.sebas.colorDark;
        profiles.raquel.color = DEFAULT_PROFILES.raquel.color;
        profiles.raquel.colorDark = DEFAULT_PROFILES.raquel.colorDark;
        saveProfilesLocal();
      }
      localStorage.setItem(KEYS.COLOR_SWAP_V18, '1');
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
  const restoredIds = new Set(restored.map((m) => m.id));
  pendingDeletes = pendingDeletes.filter((id) => !restoredIds.has(id));
  savePendingDeletesLocal();
  saveMoviesLocal();
  return restored.length;
}

// =========================================================================
// CLIENTE TMDB v1.4 (MULTI, PROVIDERS ES, TRÁILERS, IMÁGENES, RECOMENDACIONES)
// =========================================================================
const _tmdbDetailsCache = new Map();
const _tmdbImagesCache = new Map();
const _tmdbCollectionCache = new Map();
const _tmdbDiscoverCache = new Map();

function getSavedTmdbKey() {
  try { return (localStorage.getItem(KEYS.TMDB_KEY) || '').trim(); } catch (e) { return ''; }
}

function isTmdbReady() {
  return Boolean(syncState.serverTmdbEnabled || syncState.tmdbKey || getSavedTmdbKey());
}

function mapDirectTmdbSearchItem(item, forcedType = null) {
  const mType = forcedType || (item.media_type === 'tv' ? 'tv' : 'movie');
  const relDate = mType === 'tv' ? (item.first_air_date || '') : (item.release_date || '');
  return {
    tmdbId: item.id,
    mediaType: mType,
    title: (mType === 'tv' ? (item.name || item.original_name) : (item.title || item.original_title)) || '',
    originalTitle: (mType === 'tv' ? item.original_name : item.original_title) || '',
    year: relDate ? Number(String(relDate).slice(0, 4)) : null,
    releaseDate: relDate ? String(relDate).slice(0, 10) : '',
    genres: (item.genre_ids || []).map((id) => TMDB_GENRE_MAP[id] || '').filter(Boolean),
    posterUrl: item.poster_path ? `https://image.tmdb.org/t/p/w500${item.poster_path}` : '',
    backdropUrl: item.backdrop_path ? `https://image.tmdb.org/t/p/w780${item.backdrop_path}` : '',
    overview: item.overview || '',
    tmdbVote: item.vote_average ? Math.round(Number(item.vote_average) * 10) / 10 : null,
  };
}

function pickBestTrailerClient(videosObj) {
  const list = Array.isArray(videosObj?.results) ? videosObj.results : [];
  const yt = list.filter((v) => v && v.site === 'YouTube' && v.key);
  if (yt.length === 0) return '';
  const sc = (v) => (v.type === 'Trailer' ? 40 : (v.type === 'Teaser' ? 20 : 0))
    + (v.official ? 15 : 0)
    + (v.iso_639_1 === 'es' ? 25 : (v.iso_639_1 === 'en' ? 10 : 0));
  yt.sort((a, b) => sc(b) - sc(a));
  return `https://www.youtube.com/watch?v=${yt[0].key}`;
}

function parseProvidersESClient(wpObj) {
  const es = wpObj?.results?.ES || null;
  if (!es) return { link: '', flatrate: [], rent: [], buy: [] };
  const mapList = (arr) => {
    if (!Array.isArray(arr)) return [];
    const seen = new Set();
    const out = [];
    arr.forEach((p) => {
      if (!p || !p.provider_name || seen.has(p.provider_name)) return;
      seen.add(p.provider_name);
      out.push({ id: p.provider_id, name: p.provider_name, logoUrl: p.logo_path ? `https://image.tmdb.org/t/p/w92${p.logo_path}` : '' });
    });
    return out.slice(0, 6);
  };
  return { link: es.link || '', flatrate: mapList(es.flatrate), rent: mapList(es.rent), buy: mapList(es.buy) };
}

async function searchTmdbMovies(query, mediaFilter = 'multi') {
  const q = String(query || '').trim();
  if (!q) return [];
  const f = (mediaFilter === 'movie' || mediaFilter === 'tv') ? mediaFilter : 'multi';

  const sheetsUrl = syncState.apiUrl || getSavedSheetsUrl();
  if (sheetsUrl && syncState.serverTmdbEnabled) {
    const sep = sheetsUrl.includes('?') ? '&' : '?';
    const pinParam = syncState.pin ? `&pin=${encodeURIComponent(syncState.pin)}` : '';
    const data = await fetchSheetsJson(`${sheetsUrl}${sep}action=tmdb_search&q=${encodeURIComponent(q)}&type=${f}${pinParam}`);
    return Array.isArray(data.results) ? data.results.map((it) => ({ mediaType: 'movie', ...it })) : [];
  }

  const key = syncState.tmdbKey || getSavedTmdbKey();
  if (!key) {
    throw new Error('Configura tu clave de TMDB en la nube (arriba a la derecha) para autocompletar portadas.');
  }

  const endpoint = f === 'movie' ? '/search/movie' : (f === 'tv' ? '/search/tv' : '/search/multi');
  const isBearer = key.length > 60 && key.includes('.');
  const url = isBearer
    ? `https://api.themoviedb.org/3${endpoint}?query=${encodeURIComponent(q)}&language=es-ES&include_adult=false&page=1`
    : `https://api.themoviedb.org/3${endpoint}?api_key=${encodeURIComponent(key)}&query=${encodeURIComponent(q)}&language=es-ES&include_adult=false&page=1`;
  const headers = isBearer ? { Authorization: `Bearer ${key}`, accept: 'application/json' } : {};
  const res = await fetch(url, { headers });
  const data = await res.json();
  if (!res.ok) throw new Error(data.status_message || 'Error consultando TMDB');

  let list = Array.isArray(data.results) ? data.results : [];
  if (endpoint === '/search/multi') {
    list = list.filter((it) => it && (it.media_type === 'movie' || it.media_type === 'tv'));
  }
  return list.slice(0, 10).map((it) => mapDirectTmdbSearchItem(it, endpoint === '/search/multi' ? null : f));
}

async function fetchTmdbMovieDetails(tmdbId, mediaType = 'movie', { force = false } = {}) {
  const id = Number(tmdbId);
  if (!id) return null;
  const mType = mediaType === 'tv' ? 'tv' : 'movie';
  const cacheKey = `${mType}:${id}`;
  if (!force && _tmdbDetailsCache.has(cacheKey)) return _tmdbDetailsCache.get(cacheKey);

  const sheetsUrl = syncState.apiUrl || getSavedSheetsUrl();
  if (sheetsUrl && syncState.serverTmdbEnabled) {
    const sep = sheetsUrl.includes('?') ? '&' : '?';
    const pinParam = syncState.pin ? `&pin=${encodeURIComponent(syncState.pin)}` : '';
    const data = await fetchSheetsJson(`${sheetsUrl}${sep}action=tmdb_details&tmdbId=${id}&type=${mType}${pinParam}`);
    const out = data.movie ? { mediaType: mType, ...data.movie } : null;
    if (out) _tmdbDetailsCache.set(cacheKey, out);
    return out;
  }

  const key = syncState.tmdbKey || getSavedTmdbKey();
  if (!key) return null;
  const isBearer = key.length > 60 && key.includes('.');
  const extra = 'append_to_response=videos,watch/providers,recommendations,credits&include_video_language=es,en,null';
  const url = isBearer
    ? `https://api.themoviedb.org/3/${mType}/${id}?language=es-ES&${extra}`
    : `https://api.themoviedb.org/3/${mType}/${id}?api_key=${encodeURIComponent(key)}&language=es-ES&${extra}`;
  const headers = isBearer ? { Authorization: `Bearer ${key}`, accept: 'application/json' } : {};
  const res = await fetch(url, { headers });
  const item = await res.json();
  if (!res.ok) return null;

  const relDate = mType === 'tv' ? (item.first_air_date || '') : (item.release_date || '');
  const runtime = mType === 'movie'
    ? (item.runtime ? Number(item.runtime) : null)
    : (Array.isArray(item.episode_run_time) && item.episode_run_time[0] ? Number(item.episode_run_time[0]) : null);
  const director = mType === 'movie'
    ? ((item.credits?.crew || []).find((c) => c.job === 'Director')?.name || '')
    : ((item.created_by || [])[0]?.name || '');
  const cast = (item.credits?.cast || []).slice(0, 4).map((c) => c.name).filter(Boolean);
  const studio = (item.production_companies || [])[0]?.name || (mType === 'tv' ? ((item.networks || [])[0]?.name || '') : '');
  const collection = (mType === 'movie' && item.belongs_to_collection)
    ? { id: item.belongs_to_collection.id, name: item.belongs_to_collection.name || '' }
    : null;
  const recommendations = (item.recommendations?.results || []).slice(0, 6).map((r) => mapDirectTmdbSearchItem(r, mType));

  const out = {
    tmdbId: item.id,
    mediaType: mType,
    title: (mType === 'tv' ? (item.name || item.original_name) : (item.title || item.original_title)) || '',
    year: relDate ? Number(String(relDate).slice(0, 4)) : null,
    releaseDate: relDate ? String(relDate).slice(0, 10) : '',
    runtime,
    genres: (item.genres || []).map((g) => g.name || '').filter(Boolean),
    posterUrl: item.poster_path ? `https://image.tmdb.org/t/p/w500${item.poster_path}` : '',
    backdropUrl: item.backdrop_path ? `https://image.tmdb.org/t/p/w780${item.backdrop_path}` : '',
    overview: item.overview || '',
    tmdbVote: item.vote_average ? Math.round(Number(item.vote_average) * 10) / 10 : null,
    tmdbStatus: item.status || '',
    seasonsCount: mType === 'tv' ? (Number(item.number_of_seasons) || null) : null,
    episodesCount: mType === 'tv' ? (Number(item.number_of_episodes) || null) : null,
    collection,
    director,
    studio,
    cast,
    trailerUrl: pickBestTrailerClient(item.videos),
    providersES: parseProvidersESClient(item['watch/providers']),
    recommendations,
  };
  _tmdbDetailsCache.set(cacheKey, out);
  return out;
}

async function fetchTmdbImages(tmdbId, mediaType = 'movie') {
  const id = Number(tmdbId);
  if (!id) return { backdrops: [], posters: [] };
  const mType = mediaType === 'tv' ? 'tv' : 'movie';
  const cacheKey = `${mType}:${id}`;
  if (_tmdbImagesCache.has(cacheKey)) return _tmdbImagesCache.get(cacheKey);

  const sheetsUrl = syncState.apiUrl || getSavedSheetsUrl();
  if (sheetsUrl && syncState.serverTmdbEnabled) {
    const sep = sheetsUrl.includes('?') ? '&' : '?';
    const pinParam = syncState.pin ? `&pin=${encodeURIComponent(syncState.pin)}` : '';
    const data = await fetchSheetsJson(`${sheetsUrl}${sep}action=tmdb_images&tmdbId=${id}&type=${mType}${pinParam}`);
    const out = data.images || { backdrops: [], posters: [] };
    _tmdbImagesCache.set(cacheKey, out);
    return out;
  }

  const key = syncState.tmdbKey || getSavedTmdbKey();
  if (!key) return { backdrops: [], posters: [] };
  const isBearer = key.length > 60 && key.includes('.');
  const url = isBearer
    ? `https://api.themoviedb.org/3/${mType}/${id}/images?include_image_language=es,en,null`
    : `https://api.themoviedb.org/3/${mType}/${id}/images?api_key=${encodeURIComponent(key)}&include_image_language=es,en,null`;
  const headers = isBearer ? { Authorization: `Bearer ${key}`, accept: 'application/json' } : {};
  const res = await fetch(url, { headers });
  const data = await res.json();
  if (!res.ok) return { backdrops: [], posters: [] };

  const sortB = (a, b) => {
    const ac = !a.iso_639_1 ? 2 : (a.iso_639_1 === 'es' ? 1 : 0);
    const bc = !b.iso_639_1 ? 2 : (b.iso_639_1 === 'es' ? 1 : 0);
    return (bc - ac) || ((b.vote_average || 0) - (a.vote_average || 0));
  };
  const sortP = (a, b) => {
    const al = a.iso_639_1 === 'es' ? 2 : (a.iso_639_1 === 'en' ? 1 : 0);
    const bl = b.iso_639_1 === 'es' ? 2 : (b.iso_639_1 === 'en' ? 1 : 0);
    return (bl - al) || ((b.vote_average || 0) - (a.vote_average || 0));
  };
  const out = {
    backdrops: (data.backdrops || []).slice().sort(sortB).slice(0, 12).map((im) => `https://image.tmdb.org/t/p/w780${im.file_path}`),
    posters: (data.posters || []).slice().sort(sortP).slice(0, 12).map((im) => `https://image.tmdb.org/t/p/w500${im.file_path}`),
  };
  _tmdbImagesCache.set(cacheKey, out);
  return out;
}


async function fetchTmdbCollection(collectionId) {
  const id = Number(collectionId);
  if (!id) return null;
  if (_tmdbCollectionCache.has(id)) return _tmdbCollectionCache.get(id);

  const sheetsUrl = syncState.apiUrl || getSavedSheetsUrl();
  if (sheetsUrl && syncState.serverTmdbEnabled) {
    const sep = sheetsUrl.includes('?') ? '&' : '?';
    const pinParam = syncState.pin ? `&pin=${encodeURIComponent(syncState.pin)}` : '';
    const data = await fetchSheetsJson(`${sheetsUrl}${sep}action=tmdb_collection&collectionId=${id}${pinParam}`);
    const out = data.collection || null;
    if (out) _tmdbCollectionCache.set(id, out);
    return out;
  }

  const key = syncState.tmdbKey || getSavedTmdbKey();
  if (!key) return null;
  const isBearer = key.length > 60 && key.includes('.');
  const url = isBearer
    ? `https://api.themoviedb.org/3/collection/${id}?language=es-ES`
    : `https://api.themoviedb.org/3/collection/${id}?api_key=${encodeURIComponent(key)}&language=es-ES`;
  const headers = isBearer ? { Authorization: `Bearer ${key}`, accept: 'application/json' } : {};
  const res = await fetch(url, { headers });
  const data = await res.json();
  if (!res.ok) return null;

  const parts = Array.isArray(data.parts) ? [...data.parts] : [];
  parts.sort((a, b) => String(a.release_date || '9999-99-99').localeCompare(String(b.release_date || '9999-99-99')));
  const out = {
    id: data.id,
    name: data.name || '',
    overview: data.overview || '',
    posterUrl: data.poster_path ? `https://image.tmdb.org/t/p/w500${data.poster_path}` : '',
    backdropUrl: data.backdrop_path ? `https://image.tmdb.org/t/p/w780${data.backdrop_path}` : '',
    parts: parts.map((p) => mapDirectTmdbSearchItem(p, 'movie')),
  };
  _tmdbCollectionCache.set(id, out);
  return out;
}


function getCoupleTasteProfile(seedOffset = 0) {
  const watchedMovies = movies.filter((m) => m.status === 'watched' && !isTvItem(m));
  const genreScore = new Map();

  // Mapeo inverso nombre normalizado -> TMDB genre ID
  const nameToId = {};
  Object.entries(TMDB_GENRE_MAP).forEach(([id, name]) => {
    nameToId[normStr(name)] = Number(id);
  });

  watchedMovies.forEach((m) => {
    const vs = getMovieVoteState(m);
    const rating = (!vs.isHiddenForMe && m.ratingAvg !== null) ? m.ratingAvg : 3.5;
    // Ponderar mucho más los géneros de películas que os encantaron (4.2+)
    const weight = rating >= 4.7 ? 3.2 : (rating >= 4.2 ? 2.0 : (rating >= 3.5 ? 1.0 : 0.3));
    (m.genres || []).forEach((g) => {
      const gid = nameToId[normStr(g)];
      if (!gid) return;
      if (!genreScore.has(gid)) genreScore.set(gid, { id: gid, name: g, score: 0 });
      genreScore.get(gid).score += weight;
    });
  });

  const rankedGenres = [...genreScore.values()].sort((a, b) => b.score - a.score);
  const topGenres = rankedGenres.slice(0, 3);

  // Semillas favoritas (películas con 4.5+ y tmdbId válido)
  const favSeeds = watchedMovies
    .filter((m) => m.tmdbId && !getMovieVoteState(m).isHiddenForMe && (m.ratingAvg || 0) >= 4.5)
    .sort((a, b) => ((b.ratingAvg || 0) - (a.ratingAvg || 0)) || movieSortDateKey(b).localeCompare(movieSortDateKey(a)));

  const seedMovie = favSeeds.length > 0 ? favSeeds[seedOffset % favSeeds.length] : null;
  const genreSlice = topGenres.length >= 2
    ? [topGenres[0], topGenres[1 + (seedOffset % Math.max(1, topGenres.length - 1))]]
    : topGenres;

  return {
    topGenres: genreSlice,
    genreIdsCsv: genreSlice.map((g) => g.id).join(','),
    genreNames: genreSlice.map((g) => g.name),
    seedMovie,
    favSeeds,
  };
}

function isMovieAlreadyInFilmoteca(item) {
  if (!item) return false;
  const normT = normStr(item.title);
  return movies.some((m) =>
    !isTvItem(m) && (
      (item.tmdbId && m.tmdbId && Number(m.tmdbId) === Number(item.tmdbId))
      || (normT && normStr(m.title) === normT)
    )
  );
}

async function fetchTmdbDiscover(mode = 'for_you', { page = 1, seedOffset = 0, force = false } = {}) {
  const m = (mode === 'trending' || mode === 'now_playing') ? mode : 'for_you';
  const taste = getCoupleTasteProfile(seedOffset);
  const cacheKey = `${m}|p${page}|s${seedOffset}|g${taste.genreIdsCsv}|seed${taste.seedMovie?.tmdbId || 0}`;
  if (!force && _tmdbDiscoverCache.has(cacheKey)) {
    return _tmdbDiscoverCache.get(cacheKey);
  }

  let results = [];
  let needsUpgrade = false;
  const sheetsUrl = syncState.apiUrl || getSavedSheetsUrl();
  const key = syncState.tmdbKey || getSavedTmdbKey();

  if (sheetsUrl && syncState.serverTmdbEnabled) {
    const sep = sheetsUrl.includes('?') ? '&' : '?';
    const pinParam = syncState.pin ? `&pin=${encodeURIComponent(syncState.pin)}` : '';
    const gParam = m === 'for_you' && taste.genreIdsCsv ? `&genres=${encodeURIComponent(taste.genreIdsCsv)}` : '';
    const sParam = m === 'for_you' && taste.seedMovie?.tmdbId ? `&seedId=${taste.seedMovie.tmdbId}` : '';
    const data = await fetchSheetsJson(`${sheetsUrl}${sep}action=tmdb_discover&mode=${m}&page=${page}${gParam}${sParam}${pinParam}`);

    // Detectar si Apps Script sigue en v1.5 (devuelve { rows: [...] } en vez de { results: [...] })
    if (Array.isArray(data.results)) {
      results = data.results;
    } else {
      needsUpgrade = true;
      // Fallback elegante en Para vosotros usando recomendaciones de tmdb_details (v1.5)
      if (m === 'for_you' && taste.favSeeds.length > 0) {
        const picks = [
          taste.favSeeds[seedOffset % taste.favSeeds.length],
          taste.favSeeds[(seedOffset + 1) % taste.favSeeds.length],
        ].filter(Boolean);
        const seen = new Set();
        const combined = [];
        for (const sm of picks) {
          try {
            const det = await fetchTmdbMovieDetails(sm.tmdbId, 'movie');
            (det?.recommendations || []).forEach((rec) => {
              if (!rec || !rec.tmdbId || seen.has(rec.tmdbId)) return;
              seen.add(rec.tmdbId);
              combined.push(rec);
            });
          } catch (e) {}
        }
        results = combined;
      }
    }
  } else if (key) {
    const isBearer = key.length > 60 && key.includes('.');
    const headers = isBearer ? { Authorization: `Bearer ${key}`, accept: 'application/json' } : {};
    const callDirect = async (endpoint, qs) => {
      const auth = isBearer ? '' : `api_key=${encodeURIComponent(key)}&`;
      const res = await fetch(`https://api.themoviedb.org/3${endpoint}?${auth}language=es-ES&${qs}`, { headers });
      const d = await res.json();
      if (!res.ok) throw new Error(d.status_message || 'Error TMDB');
      return Array.isArray(d.results) ? d.results : [];
    };

    const seen = new Set();
    const pushArr = (arr) => {
      arr.forEach((it) => {
        if (!it || !it.id || seen.has(it.id)) return;
        seen.add(it.id);
        results.push(mapDirectTmdbSearchItem(it, 'movie'));
      });
    };

    if (m === 'now_playing') {
      pushArr(await callDirect('/movie/now_playing', `region=ES&page=${page}`));
    } else if (m === 'trending') {
      pushArr(await callDirect('/trending/movie/week', `page=${page}`));
    } else {
      if (taste.seedMovie?.tmdbId) {
        try { pushArr((await callDirect(`/movie/${taste.seedMovie.tmdbId}/recommendations`, 'page=1')).slice(0, 10)); } catch (e) {}
      }
      const gq = taste.genreIdsCsv ? `&with_genres=${encodeURIComponent(taste.genreIdsCsv)}` : '';
      try {
        pushArr(await callDirect('/discover/movie', `include_adult=false&include_video=false&sort_by=popularity.desc&vote_average.gte=7.0&vote_count.gte=200&page=${page}${gq}`));
      } catch (e) {}
      if (results.length === 0) pushArr(await callDirect('/trending/movie/week', 'page=1'));
    }
  }

  // Filtrar las que ya están en Filmoteca para que todo sea descubrimiento nuevo
  const fresh = results.filter((it) => it && it.title && !isMovieAlreadyInFilmoteca(it));
  let context = '';
  if (m === 'for_you') {
    if (taste.seedMovie && taste.genreNames.length > 0) {
      context = `Porque os gustó «${taste.seedMovie.title}» · ${taste.genreNames.slice(0, 2).join(' & ')}`;
    } else if (taste.genreNames.length > 0) {
      context = `Basado en vuestros géneros top: ${taste.genreNames.slice(0, 2).join(' · ')}`;
    } else {
      context = 'Selección destacada de TMDB';
    }
  } else if (m === 'now_playing') {
    context = 'Cartelera actual en cines de España';
  } else {
    context = 'Lo más popular esta semana en TMDB';
  }

  const payload = { items: fresh.slice(0, 14), context, needsUpgrade };
  _tmdbDiscoverCache.set(cacheKey, payload);
  return payload;
}

async function quickAddRecommendationToWatchlist(rec) {
  if (!rec || !rec.title) return null;
  const mType = rec.mediaType === 'tv' ? 'tv' : 'movie';
  const normT = normStr(rec.title);
  const existing = movies.find((m) =>
    (rec.tmdbId && m.tmdbId === rec.tmdbId && isTvItem(m) === (mType === 'tv'))
    || normStr(m.title) === normT
  );
  if (existing) {
    showToast(`«${existing.title}» ya está en tu Filmoteca`, 'neutral');
    return existing;
  }

  let base = normalizeMovieRecord({
    id: makeMovieSlug(rec.title),
    title: rec.title,
    mediaType: mType,
    status: 'watchlist',
    tmdbId: rec.tmdbId || null,
    year: rec.year || null,
    releaseDate: rec.releaseDate || '',
    genres: rec.genres || [],
    posterUrl: rec.posterUrl || '',
    backdropUrl: rec.backdropUrl || '',
    overview: rec.overview || '',
    tmdbVote: rec.tmdbVote ?? null,
    proposedBy: (deviceUser === 'sebas' || deviceUser === 'raquel') ? profiles[deviceUser].name : '',
  });

  if (rec.tmdbId && isTmdbReady()) {
    try {
      const full = await fetchTmdbMovieDetails(rec.tmdbId, mType);
      if (full) base = mergeTmdbDetailsIntoMovie(base, full);
    } catch (e) {}
  }

  const saved = await persistSingleMovieRecord(base);
  renderActiveTab();
  showToast(`«${saved.title}» añadida a Por ver`, 'success');
  return saved;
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
  const movieOnly = movies.filter((m) => !isTvItem(m));
  const tvOnly = movies.filter(isTvItem);
  const watchedCount = movieOnly.filter((m) => m.status === 'watched').length;
  const watchCount = movieOnly.filter((m) => m.status === 'watchlist').length;
  const watchingTv = tvOnly.filter((m) => m.status === 'watching').length;
  const pendingMyVote = movies.filter((m) => getMovieVoteState(m).needsMyVote).length;
  const isCatalogTv = uiState.catalogMedia === 'tv' && tvOnly.length > 0;
  const yrSuffix = (uiState.statsYear && uiState.statsYear !== 'all') ? ` · ${uiState.statsYear}` : '';

  const map = {
    log: draft.editingId ? `Editando · ${draft.title || 'Título'}` : 'Registrar o Por ver',
    diary: pendingMyVote > 0 ? `${watchedCount} vistas · ${pendingMyVote} por votar` : `${watchedCount} ${watchedCount === 1 ? 'película vista' : 'películas vistas'}`,
    stats: `${profiles.sebas.name} & ${profiles.raquel.name}${yrSuffix}`,
    catalog: isCatalogTv
      ? `${tvOnly.length} ${tvOnly.length === 1 ? 'serie' : 'series'}${watchingTv > 0 ? ` · ${watchingTv} en curso` : ''}`
      : `${watchedCount} vistas · ${watchCount} por ver`,
  };
  el.textContent = map[tabName] || 'Diario de Cine';
}
