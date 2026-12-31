import { useState, useEffect, useCallback, useRef, useMemo, Suspense } from "react";
import { flushSync } from "react-dom";

import { AppSkeleton } from './components/Skeleton';
import { Notification } from './components/Notification';

import { t, detectLang, saveLang } from './translations';
// ─── Config imports ───────────────────────────────────────────────────────────
import { MEDIA_TYPES, STATUS_OPTIONS, mediaLabel } from './config/constants';
import { MAX_FAVORITES_PER_TYPE } from './config/limits';
import { lazyNamed, prefetchIdle } from './lib/lazyNamed';
import { wrappedEnabled } from './lib/wrappedAccess';
import { parseRoute, buildHash } from './lib/routes';
import { isColorDark, accentShade } from './config/theme';
import { imageLuminance, imageStats, needsLegibility, legibleTheme, isLightOverlay, LEGIBLE_MIN_OVERLAY, overlayAlpha, isDarkLum, hexRgb, relLum, onAccent as onAccentColor } from './lib/contrast';
import { appBgPaint } from './lib/bannerColors';
import { useUiPref } from './lib/uiPrefs';
import { usePersistedState } from './lib/usePersistedState';
import { WallpaperLayer } from './components/WallpaperLayer';
import { ResetPasswordScreen } from "./components/ResetPasswordScreen";
import { feedPatch } from './lib/listFeed';
import { supabase, supa } from './config/supabase';
import { SearchView } from './views/SearchView';
import { ExploreView } from './views/ExploreView';
import { LibraryView } from './views/LibraryView';
import { HomeView } from './views/HomeView';

// ─── Lib imports ──────────────────────────────────────────────────────────────
import { normalizeMediaId, mediaIdCandidates, findLibraryEntry, normalizeMediaItem } from './lib/mediaIds';
import { normalizeChars } from './lib/favCharacters';
import { chapterNumber } from './lib/progress';
import { addRevision, removeRevision } from './lib/revisions';
import { initErrorReporting } from './lib/errorReporting';
import { PwaHints } from './components/PwaHints';

import { cacheGet, cacheSet, cacheClearAll } from './lib/bootCache';
import { diffLibrary } from './lib/libraryDiff';
import { notesMapOf, mergeNotes, legacyNoteIds, applyNote, NOTES_ROW } from "./lib/reviews";
import { resolveLetterboxd, isLetterboxdStub } from "./lib/letterboxdResolve";
import { setImageUser, isDataUrl, uploadDataUrl } from './lib/imageStore';

// ─── API imports ──────────────────────────────────────────────────────────────
import { searchAniList, fetchAniListSafe, fetchTrendingAnime, fetchTrendingManga } from './api/anilist';
import { fetchTrendingMovies, fetchTrendingSeries, searchTMDB } from './api/tmdb';
import { fetchTrendingGames } from './api/igdb';

import { searchComicVine } from './api/comicvine';

import { fetchPersonalizedRecos } from './api/recommendations';
import { smartSearch, searchPage, SEARCH_PAGED_TYPES, CACHE, cacheKey } from './api/smartSearch';

// ─── Contexts ─────────────────────────────────────────────────────────────────
import { ThemeBridge, LangBridge } from './components/ContextBridges';

// Carregados só quando são precisos (code splitting): modais, editores e ecrãs secundários
const ProfileView = lazyNamed(() => import('./components/ProfileView'), 'ProfileView');
const CollectionModal = lazyNamed(() => import('./components/CollectionModal'), 'CollectionModal');
const DetailModal = lazyNamed(() => import('./components/DetailModal'), 'DetailModal');
const AuthScreen = lazyNamed(() => import('./components/AuthScreen'), 'AuthScreen');
const LandingPage = lazyNamed(() => import('./components/LandingPage'), 'LandingPage');
const FriendsView = lazyNamed(() => import('./components/FriendsView'), 'FriendsView');
const CollectionViewer = lazyNamed(() => import('./components/CollectionViewer'), 'CollectionViewer');
const TierListEditor = lazyNamed(() => import('./components/TierListEditor'), 'TierListEditor');
const WrappedView = lazyNamed(() => import('./components/WrappedView'), 'WrappedView');
const TierListViewer = lazyNamed(() => import('./components/TierListViewer'), 'TierListViewer');
import { LogScreen } from './components/LogScreen'; // estático: abre instantâneo no Log Rápido
import { DEMO_LIBRARY, DEMO_PROFILE } from './config/demoData';
import { GlobalStyles } from './components/GlobalStyles';
import { DesktopSidebar } from './components/DesktopSidebar';
import { LogSheet } from './components/LogSheet';
import { BottomNav } from './components/BottomNav';
import { TopNav } from './components/TopNav';
import { stripPersonal } from './lib/friendItem';

// ─── Configurações padrão ────────────────────────────────────────────────────
const DEFAULT_TMDB_KEY = ""; // Chave movida para o Cloudflare Worker (variável TMDB_KEY)
const DEFAULT_WORKER_URL = "https://trackall-proxy.mcmeskajr.workers.dev";
// Tema da última sessão (cores apenas, ~200 bytes, leitura síncrona): evita o "flash" da cor por defeito antes do perfil chegar.
// Escrito pelo efeito "bootTheme" abaixo; o index.html lê a mesma chave para pintar o fundo antes do React.
const BOOT_THEME_KEY = "trackall_boot_theme";
const _bt = (() => { try { return JSON.parse(localStorage.getItem(BOOT_THEME_KEY) || "null") || {}; } catch { return {}; } })();

// Mistura duas cores hex (usada para a meta theme-color)
const mixHex = (hex, base, amt) => {
  try {
    const p = (h) => { const x = h.replace("#", ""); const f = x.length === 3 ? x.split("").map(c => c + c).join("") : x; return [0, 2, 4].map(i => parseInt(f.slice(i, i + 2), 16)); };
    const [a, b] = [p(hex), p(base)];
    return "#" + a.map((v, i) => Math.round(v * amt + b[i] * (1 - amt)).toString(16).padStart(2, "0")).join("");
  } catch { return base; }
};

// ─── Main App ──────────────────────────────────────────────────────────────────

export default function TrackAll() {
  const [lang, setLang] = useState(() => detectLang());
  const useT = (key) => t(key, lang);
  const changeLang = (newLang) => { setLang(newLang); saveLang(newLang); };
  const [accent, setAccent] = useState(_bt.accent || "#f97316");
  const [bgColor, setBgColor] = useState(_bt.bgColor || "#0d1117");
  const [bgColorMobile, setBgColorMobile] = useState(_bt.bgColorMobile || ""); // "" = igual ao PC
  const [sidebarColor, setSidebarColor] = useState(_bt.sidebarColor || ""); // "" = igual ao bgColor
  const [sidebarMode] = useUiPref("trackall_sidebar_mode");   // auto | glass | solid | clear
  const [sidebarGlass] = useUiPref("trackall_sidebar_glass");  // 0–100
  const [topAccent] = useUiPref("trackall_top_accent");        // profile | all | none
  const [textContrast, setTextContrast] = useState(100);
  const [textContrastMobile, setTextContrastMobile] = useState(100);
  // Voltaste pelo link do email de «esqueci-me da palavra-passe»: mostra o ecrã de nova palavra-passe
  const [recovery, setRecovery] = useState(() => supa.isRecovery());
  useEffect(() => {
    const on = () => setRecovery(true);
    // Outro separador começou ou terminou a recuperação: este acompanha-o
    const onStorage = (e) => { if (e.key === "trackall_recovery") setRecovery(!!e.newValue && supa.isRecovery()); };
    window.addEventListener("trackall-recovery", on);
    window.addEventListener("storage", onStorage);
    return () => { window.removeEventListener("trackall-recovery", on); window.removeEventListener("storage", onStorage); };
  }, []);
  const [savedThemes, setSavedThemes] = useState(() => { try { return JSON.parse(localStorage.getItem("trackall_themes") || "[]"); } catch { return []; } });
  const [panelBg, setPanelBg] = useState(_bt.panelBg || "");
  const [panelOpacity, setPanelOpacity] = useState(_bt.panelOpacity ?? 100);

  const [bgImage, setBgImage] = useState("");
  const [bgImageMobile, setBgImageMobile] = useState("");
  const [bgSeparateDevices, setBgSeparateDevices] = useState(!!_bt.bgSeparateDevices);
  const [bgOverlay, setBgOverlay] = useState("rgba(0,0,0,0.55)");
  const [legiblePanels, setLegiblePanels] = useState(false); // «Garantir leitura sobre wallpaper» (por conta)
  const [bgBlur, setBgBlur] = useState(0);
  const [bgParallax, setBgParallax] = useState(true);
  const [bgLum, setBgLum] = useState({ url: "", lum: null });
  // Tema do amigo enquanto se vê o perfil dele ({ bgColor, bgImage, overlay, blur, panelBg, panelOpacity } | null)
  const [friendThemeRaw, setFriendTheme] = useState(null);
  const ownDarkRef = useRef(true); // modo claro/escuro do TEU tema (guardado para a barra lateral e a barra de baixo não mudarem com o tema do amigo)
  const [darkMode, setDarkMode] = useState(() => isColorDark(_bt.bgColor || "#0d1117"));
  const [profile, setProfile] = useState({ name: "", bio: "", avatar: "", hallOfFame: [] });
  const [library, setLibrary] = useState({});
  const [showWrapped, setShowWrapped] = useState(false);
  const wrappedOn = useMemo(() => wrappedEnabled(), []);
  // Cópia sempre atualizada da biblioteca: os handlers leem daqui para nunca gravarem por cima de alterações recentes (ex.: rating + completado seguidos)
  const libraryRef = useRef({});
  const saveQueueRef = useRef(Promise.resolve());
  const notesSavedRef = useRef(""); // última versão das notas privadas já gravada em "__notes__"
  // Hall of Fame: só se escreve depois de carregado (evita gravar uma lista vazia por cima da real)
  const hallRef = useRef({ loaded: false, hall: [], featured: null, layout: null, chars: [] });
  const [favChars, setFavChars] = useState([]); // personagens favoritas (vivem na linha do Hall of Fame)
  libraryRef.current = library;
  const [tmdbKey, setTmdbKey] = useState(DEFAULT_TMDB_KEY);
  const [workerUrl, setWorkerUrl] = useState(DEFAULT_WORKER_URL);
  const TAB_IDS = useMemo(() => MEDIA_TYPES.map(t => t.id), []);
  const [view, setView] = useState(() => { try { return parseRoute(window.location.hash, MEDIA_TYPES.map(t => t.id))?.view || "home"; } catch { return "home"; } });
  // Vistas pesadas só montam na 1.ª visita (depois ficam montadas, escondidas) — menos JS no arranque
  const seen = useRef({ home: true });
  seen.current[view] = true;
  // O tema do amigo só vale enquanto a vista Amigos está ativa (as vistas ficam montadas em segundo plano)
  const friendTheme = view === "friends" ? friendThemeRaw : null;
  // Filtros da biblioteca lembrados neste dispositivo (a pesquisa de texto e o filtro por nota vindo do perfil não)
  const [activeTab, setActiveTab] = usePersistedState("trackall_lib_tab", "all", v => v === "all" || MEDIA_TYPES.some(t => t.id === v));
  const [homeFilter, setHomeFilter] = useState([]);

  // ── PWA: Register service worker + inject manifest meta tags ──
  useEffect(() => {
    // Bloquear zoom no mobile
    let vp = document.querySelector('meta[name="viewport"]');
    if (!vp) { vp = document.createElement('meta'); vp.name = 'viewport'; document.head.appendChild(vp); }
    vp.content = 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no';
    // Inject manifest link
    if (!document.querySelector('link[rel="manifest"]')) {
      const link = document.createElement('link');
      link.rel = 'manifest';
      link.href = '/manifest.json';
      document.head.appendChild(link);
    }
    // Theme color meta — segue a cor de fundo do dispositivo atual
    const isMobile = window.innerWidth < 768;
    const activeColor = (bgSeparateDevices && isMobile)
      ? (bgColorMobile || "#0d1117")  // mobile: usa cor mobile, nunca herda PC
      : bgColor;
    const barColor = /^#[0-9a-f]{3,6}$/i.test(activeColor || "") ? mixHex(activeColor, "#07090c", 0.22) : activeColor;
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.content = barColor;
    } else {
      const meta = document.createElement('meta');
      meta.name = 'theme-color';
      meta.content = barColor;
      document.head.appendChild(meta);
    }
    // Apple mobile web app
    if (!document.querySelector('meta[name="apple-mobile-web-app-capable"]')) {
      const m1 = document.createElement('meta');
      m1.name = 'apple-mobile-web-app-capable';
      m1.content = 'yes';
      document.head.appendChild(m1);
      const m2 = document.createElement('meta');
      m2.name = 'apple-mobile-web-app-status-bar-style';
      m2.content = 'black-translucent';
      document.head.appendChild(m2);
      const m3 = document.createElement('meta');
      m3.name = 'apple-mobile-web-app-title';
      m3.content = 'TrackAll';
      document.head.appendChild(m3);
      const icon = document.createElement('link');
      icon.rel = 'apple-touch-icon';
      icon.href = '/icon-192.png';
      document.head.appendChild(icon);
      // Favicon SVG inline — evita o globo do browser
      if (!document.querySelector('link[rel="icon"]')) {
        const favicon = document.createElement('link');
        favicon.rel = 'icon';
        favicon.type = 'image/svg+xml';
        favicon.href = `data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' rx='8' fill='%23f97316'/><text x='16' y='23' text-anchor='middle' font-size='20' font-weight='900' font-family='Arial,sans-serif' fill='white'>T</text></svg>`;
        document.head.appendChild(favicon);
      }
    }
    // Register service worker
    if (import.meta.env.DEV && 'serviceWorker' in navigator) {
      // Em desenvolvimento (npm run dev) o service worker só atrapalha: serve ficheiros antigos da cache. Desregista-o e limpa as caches.
      navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.unregister())).catch(() => {});
      if (window.caches) caches.keys().then(ks => ks.forEach(k => caches.delete(k))).catch(() => {});
    } else if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js', { scope: '/' })
        .then(reg => console.log('[PWA] SW registered:', reg.scope))
        .catch(err => console.log('[PWA] SW failed:', err));
    }
    // Capture install prompt
    const onPrompt = (e) => { e.preventDefault(); setPwaPrompt(e); };
    const onInstalled = () => { setPwaInstalled(true); setPwaPrompt(null); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    // Check if already running as PWA
    if (window.matchMedia('(display-mode: standalone)').matches) setPwaInstalled(true);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, [bgColor, bgColorMobile, bgSeparateDevices]);

  // Attach mouse-wheel → horizontal scroll on all .recents-row elements
  // + keyboard arrow keys when hovering ANY horizontal scroll container
  useEffect(() => {
    let hoveredRow = null;

    const onKeyDown = (e) => {
      if (!hoveredRow) return;
      if (hoveredRow.scrollWidth <= hoveredRow.clientWidth) return;
      if (e.key === "ArrowLeft") { e.preventDefault(); hoveredRow.scrollLeft -= 200; }
      if (e.key === "ArrowRight") { e.preventDefault(); hoveredRow.scrollLeft += 200; }
    };
    document.addEventListener('keydown', onKeyDown);

    // Selector que cobre todos os scrolls horizontais
    const SCROLL_SEL = '.recents-row, .tabs-scroll, [style*="overflowX: auto"], [style*="overflow-x: auto"]';

    const attachEl = (el) => {
      if (el._scrollKeyOk) return;
      el._scrollKeyOk = true;
      // (a roda do rato/trackpad já não é desviada para horizontal: o scroll vertical da página nunca fica preso nas filas)
      // keyboard hover
      el.addEventListener('mouseenter', () => { hoveredRow = el; });
      el.addEventListener('mouseleave', () => { if (hoveredRow === el) hoveredRow = null; });
    };

    const attach = () => {
      document.querySelectorAll(SCROLL_SEL).forEach(attachEl);
    };

    attach();
    // agrupa mutações (um varrimento por frame em vez de um por alteração do DOM)
    let _raf = 0;
    const obs = new MutationObserver(() => { if (_raf) return; _raf = requestAnimationFrame(() => { _raf = 0; attach(); }); });
    obs.observe(document.body, { childList: true, subtree: true });
    return () => { obs.disconnect(); document.removeEventListener('keydown', onKeyDown); };
  }, []);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResultsByType, setSearchResultsByType] = useState({});
  const searchSeqRef = useRef(0);
  const searchPagesRef = useRef({});          // página já carregada por tipo («Carregar mais»)
  const [searchMoreByType, setSearchMoreByType] = useState({}); // tipo → ainda há mais resultados?
  const [loadingMore, setLoadingMore] = useState(false);
  const searchQueryRef = useRef("");
  const [searchHistory, setSearchHistory] = useState(() => { try { return JSON.parse(localStorage.getItem("trackall_search_history") || "[]"); } catch { return []; } });
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [selectedItem, setSelectedItem] = useState(null);
  const [openFriendRequest, setOpenFriendRequest] = useState(null); // Home → abrir o perfil de um amigo
  const [notif, setNotif] = useState(null);
  const [pwaPrompt, setPwaPrompt] = useState(null); // deferred install prompt
  const [pwaInstalled, setPwaInstalled] = useState(false);
  const [filterStatus, setFilterStatus] = usePersistedState("trackall_lib_status", "all", v => v === "all" || STATUS_OPTIONS.some(o => o.id === v));
  const [filterRating, setFilterRating] = useState(null); // null | "rated" | nota exata (vem das estatísticas do perfil)
  const [libSort, setLibSort] = usePersistedState("trackall_lib_sort", "date", v => ["date", "title", "rating"].includes(v));
  const [libSearch, setLibSearch] = useState("");
  const [filterMinRating, setFilterMinRating] = useState(0);   // Filtros (telemóvel): nota mínima · 0 = sem filtro
  const [filterGenre, setFilterGenre] = useState(null);        // Filtros (telemóvel): género · null = sem filtro
  const [libViewMode, setLibViewMode] = useState(() => { 
    try { 
      const saved = localStorage.getItem("trackall_lib_view") || "grid";
      // "large" (1 coluna) não existe no mobile; foi substituído pelo modo de 4 colunas ("compact")
      if (saved === "large" && typeof window !== 'undefined' && window.innerWidth < 600) return "grid";
      return saved;
    } catch { return "grid"; } 
  });
  const setLibViewModePersist = (mode) => { setLibViewMode(mode); try { localStorage.setItem("trackall_lib_view", mode); } catch {} };
  const [logOpen, setLogOpen] = useState(false);
  const [graveyardOpen, setGraveyardOpen] = useState(false);
  // Refs para o back handler (lê estado actual sem deps no useEffect)
  const selectedItemRef = useRef(null);
  const logOpenRef = useRef(false);
  const showTierlistEditorRef = useRef(false);
  const viewingTierlistRef = useRef(null);
  const showCollectionEditorRef = useRef(false);
  const viewingCollectionRef = useRef(null);
  const viewRef = useRef("home");
  const [logQuery, setLogQuery] = useState("");
  const [logResults, setLogResults] = useState([]);
  const [logSearching, setLogSearching] = useState(false);
  const logInputRef = useRef(null);
  const [quickSearchType, setQuickSearchType] = useState(null);
  const [logPendingItem, setLogPendingItem] = useState(null); // item awaiting rating after log
  const [favorites, setFavorites] = useState([]);
  const [recos, setRecos] = useState({});
  const [personalRecos, setPersonalRecos] = useState([]);
  const personalRecosLoadedRef = useRef(false);
  const recoLoadIdRef = useRef(0);
  const recosFetchedRef = useRef(false);
  const [recoLoading, setRecoLoading] = useState(false);
  const [userTierlists, setUserTierlists] = useState([]);
  const [userLikes, setUserLikes] = useState([]);
  const [viewingTierlist, setViewingTierlist] = useState(null);
  const [tierReturn, setTierReturn] = useState(null); // tier list a reabrir quando o detalhe fechar
  const [editingTierlist, setEditingTierlist] = useState(null);
  const [showTierlistEditor, setShowTierlistEditor] = useState(false);
  const [userCollections, setUserCollections] = useState([]);
  const [userCollectionLikes, setUserCollectionLikes] = useState([]);
  const [viewingCollection, setViewingCollection] = useState(null);
  const [editingCollection, setEditingCollection] = useState(null);
  const [showCollectionEditor, setShowCollectionEditor] = useState(false);

  // Auth state
  const [user, setUser] = useState(null);
  // bootTheme: guarda só as cores (com sessão iniciada) para o próximo arranque. Um setItem pequeno, só quando alguma muda.
  useEffect(() => {
    if (!user) return;
    try {
      localStorage.setItem(BOOT_THEME_KEY, JSON.stringify({ accent, bgColor, bgColorMobile, sidebarColor, panelBg, panelOpacity, bgSeparateDevices }));
    } catch { /* quota/privado: ignora */ }
  }, [user, accent, bgColor, bgColorMobile, sidebarColor, panelBg, panelOpacity, bgSeparateDevices]);
  // Depois de entrar, descarrega em segundo plano o modal de detalhe (o mais usado), para o 1.º clique ser instantâneo
  useEffect(() => { if (user) prefetchIdle(() => import('./components/ProfileView'), () => import('./components/DetailModal')); }, [user]);
  const [authLoading, setAuthLoading] = useState(true);
  const libDirtyRef = useRef(false); // true se alteraste a biblioteca nesta sessão
  const [bootError, setBootError] = useState(false); // servidor não respondeu ao carregar os dados
  const [showLanding, setShowLanding] = useState(false);
  const [demoMode, setDemoMode] = useState(false);
  const mainSwipeRef = useRef({ tracking: false, blocked: false, isHorizontal: false, startX: 0, startY: 0, lastX: 0, lastY: 0 });
  const mainSwipeAnimRef = useRef(null);
  const mainSwipeContentRef = useRef(null);
  const mainSwipePeekRef = useRef(null);
  const mainSwipePeekState = useRef({ dir: 1 });
  const MAIN_SWIPE_VIEWS = ["home", "library", "friends", "profile"];

  // ── Restaurar sessão ao arrancar ──
  useEffect(() => {
    // Nunca fica preso no ecrã de arranque: cada passo tem limite de tempo.
    const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);
    const restore = async () => {
      try {
        const user = await withTimeout(supa.getSession(), 8000);
        if (user) {
          setUser(user);
          try { sessionStorage.removeItem("trackall_boot_retry"); } catch {}
          // os dados são pesados (capas personalizadas): espera até 30s no skeleton; depois mostra erro e recupera sozinho se chegarem
          // Com cópia local: abre logo (perfil do servidor, que é leve) e atualiza o resto por baixo
          const cached = await cacheGet(`boot_${user.id}`);
          if (cached?.lib && cached.v === 1 && Object.keys(cached.lib).length > 0) {
            let prof = null;
            // Se a cópia já tem o perfil, abre sem esperar pela rede (o perfil do servidor chega por baixo); sem perfil na cópia, espera por ele
            if (!cached.prof) { try { prof = await withTimeout(fetchProfileRow(user.id), 8000); } catch {} }
            applyUserData(user.id, { prof: prof || cached.prof, lib: cached.lib, hr: cached.hr }, true);
            setAuthLoading(false);
            (async () => {
              try {
                const freshProf = prof || await fetchProfileRow(user.id);
                const [freshLib, freshHr] = await fetchHeavyData(user.id);
                if (freshProf || freshHr?.data) {
                  // se mexeste na biblioteca entretanto, não a substitui (as tuas alterações já seguiram para o servidor)
                  applyUserData(user.id, { prof: freshProf || prof || cached.prof, lib: libDirtyRef.current ? null : freshLib, hr: freshHr });
                  if (freshLib) setDataFresh(true);
                  if (!libDirtyRef.current) cacheSet(`boot_${user.id}`, { v: 1, ts: Date.now(), prof: bootCacheRef.current.prof, hr: bootCacheRef.current.hr, lib: freshLib });
                }
              } catch (e) { console.warn("[TrackAll] atualização em segundo plano falhou:", e?.message); }
            })();
            return;
          }
          const loadP = loadUserData(user.id);
          let ok = false;
          try { ok = await withTimeout(loadP, 30000); }
          catch (e) {
            console.warn("[TrackAll] carregamento lento:", e?.message);
            // se os dados chegarem mais tarde, a app recupera sozinha
            loadP.then(r => { if (r) setBootError(false); }).catch(() => {});
          }
          if (!ok) setBootError(true);
        } else {
          try { sessionStorage.removeItem("trackall_boot_retry"); } catch {}
          setShowLanding(true);
        }
      } catch (e) {
        // a sessão não respondeu (bloqueio do cliente de auth): tenta recarregar uma vez, como fazias à mão
        let retry = false;
        try {
          const last = Number(sessionStorage.getItem("trackall_boot_retry") || 0);
          if (e?.message === "timeout" && Date.now() - last > 60000) { sessionStorage.setItem("trackall_boot_retry", String(Date.now())); retry = true; }
        } catch {}
        if (retry) { window.location.reload(); return; }
        setShowLanding(true);
      }
      setAuthLoading(false);
    };
    restore();
  }, []);

  // Pedidos ao servidor (separados da aplicação ao estado para poder usar a cópia local)
  const fetchProfileRow = (userId) => supa.getProfile(userId);
  // Se o pedido falhar devolve null (nunca uma biblioteca vazia) — assim não se mostra nem se guarda "vazio" por engano
  const fetchLibrary = async (userId) => {
    const { data, error } = await supabase.from("library").select("media_id, data").eq("user_id", userId).neq("media_id", "__hall_of_fame__");
    if (error) throw error;
    const lib = {};
    let notes = {};
    (data || []).forEach(row => {
      if (row.media_id === NOTES_ROW) { notes = (row.data && row.data.notes) || {}; return; }
      if (row.media_id && !row.media_id.startsWith("__") && row.data) lib[row.media_id] = { ...row.data, id: row.media_id };
    });
    // As notas privadas vivem na linha "__notes__"; as que ainda estão dentro do item (formato antigo) são movidas uma vez
    const legacy = legacyNoteIds(lib).filter(id => !(typeof notes[id] === "string" && notes[id]));
    const merged = mergeNotes(lib, notes);
    notesSavedRef.current = JSON.stringify(notesMapOf(merged));
    if (legacy.length) {
      (async () => {
        try {
          await supa.upsertLibraryItem(userId, NOTES_ROW, { notes: notesMapOf(merged) });
          for (const id of legacy) await supa.upsertLibraryItem(userId, id, merged[id]); // o upsert tira a nota de dentro do item
        } catch (e) { console.warn("[TrackAll] migração das notas:", e?.message || e); }
      })();
    }
    return merged;
  };
  const fetchHeavyData = (userId) => Promise.all([
    fetchLibrary(userId).catch((e) => { console.warn("[TrackAll] biblioteca não carregou:", e?.message || e); return null; }),
    supabase.from("library").select("data").eq("user_id", userId).eq("media_id", "__hall_of_fame__").maybeSingle().then(r => r, e => ({ error: e })),
  ]);

  // Aplica perfil + biblioteca + Hall of Fame ao estado. fromCache: não repara a BD com dados possivelmente antigos.
  const applyUserData = (userId, { prof, lib, hr }, fromCache = false) => {
    setImageUser(userId);
    if (lib) setLibrary(lib); // primeiro: nada do que vem a seguir pode impedir a biblioteca de aparecer
    bootCacheRef.current = { prof: prof || bootCacheRef.current.prof, hr: hr ? { data: hr.data || null, error: null } : bootCacheRef.current.hr };
      if (prof) {
        // (as chaves antigas SEM id de utilizador deixaram de ser lidas: noutra conta do mesmo browser traziam o Hall of Fame da conta anterior)
        const _savedHall = null;
        // Tentar ler Hall of Fame da library (mais fiável que coluna profiles)
        let _featuredData = null;
        const _scoped = (k) => { try { const v = localStorage.getItem(`${k}_${userId}`); return v ? JSON.parse(v) : null; } catch { return null; } };
        const _cands = [];
        let _rowHall = null, _rowErr = false;
        try {
          if (hr?.error) _rowErr = true;
          else if (hr.data?.data) { _rowHall = hr.data.data; if (_rowHall.featured) _featuredData = _rowHall.featured; }
        } catch { _rowErr = true; }
        if (Array.isArray(_rowHall?.hall)) _cands.push(_rowHall.hall);
        if (Array.isArray(prof.hall_of_fame)) _cands.push(prof.hall_of_fame);
        const _sc = _scoped("trackall_hall_of_fame"); if (Array.isArray(_sc)) _cands.push(_sc);
        if (Array.isArray(_savedHall)) _cands.push(_savedHall);
        // escolhe a lista mais completa entre todas as fontes (nunca perde itens)
        let _hallData = _cands.reduce((best, c) => (c.length > best.length ? c : best), []);
        if (!_featuredData) _featuredData = _scoped("trackall_featured");
        hallRef.current = { loaded: !_rowErr || _hallData.length > 0, hall: _hallData, featured: _featuredData, layout: _rowHall?.layout === "classic" ? "classic" : null, chars: normalizeChars(_rowHall?.chars) };
        setFavChars(hallRef.current.chars);
        try { localStorage.setItem(`trackall_hall_of_fame_${userId}`, JSON.stringify(_hallData)); if (_featuredData) localStorage.setItem(`trackall_featured_${userId}`, JSON.stringify(_featuredData)); } catch {}
        // auto-reparação: se a linha na BD está vazia/desatualizada mas há dados noutra fonte, volta a gravar
        if (!fromCache && !_rowErr && _hallData.length > (_rowHall?.hall?.length || 0)) {
          supa.upsertLibraryItem(userId, "__hall_of_fame__", { hall: _hallData, featured: _featuredData || null, layout: hallRef.current.layout || null, chars: hallRef.current.chars || [] }).catch(() => {});
        }
        setProfile({ name: prof.name || "", bio: prof.bio || "", avatar: prof.avatar || "", banner: prof.banner || "", hideBannerMobile: prof.hide_banner_mobile || false, hallOfFame: _hallData, featuredItem: _featuredData });
        if (prof.accent) setAccent(prof.accent);
        if (prof.panel_bg !== undefined) setPanelBg(prof.panel_bg || "");
        if (prof.panel_opacity !== undefined) setPanelOpacity(prof.panel_opacity ?? 100);
        if (prof.sidebar_color !== undefined) setSidebarColor(prof.sidebar_color || "");
        if (prof.text_contrast !== undefined) setTextContrast(prof.text_contrast ?? 100);
        if (prof.text_contrast_mobile !== undefined) setTextContrastMobile(prof.text_contrast_mobile ?? 100);
        if (prof.bg_color_mobile) setBgColorMobile(prof.bg_color_mobile);

        if (prof.bg_color) {
          setBgColor(prof.bg_color);
          setDarkMode(isColorDark(prof.bg_color));
        }
        if (prof.bg_image) setBgImage(prof.bg_image);
        if (prof.bg_image_mobile) setBgImageMobile(prof.bg_image_mobile);
        if (prof.bg_separate_devices) setBgSeparateDevices(true);
        if (prof.bg_overlay !== undefined) setBgOverlay(prof.bg_overlay);
        setLegiblePanels(!!prof.legible_panels);
        if (prof.bg_blur !== undefined) setBgBlur(prof.bg_blur);
        if (prof.bg_parallax !== undefined) setBgParallax(prof.bg_parallax);
        if (prof.tmdb_key) setTmdbKey(prof.tmdb_key);
        else setTmdbKey(DEFAULT_TMDB_KEY);
        if (prof.worker_url) setWorkerUrl(prof.worker_url);
        else setWorkerUrl(DEFAULT_WORKER_URL);
        if (prof.favorites) setFavorites(prof.favorites);
      }
      if (lib) {
        setLibrary(lib);
        // Tentar cache do sessionStorage primeiro
        if (!personalRecosLoadedRef.current) {
          try {
            const cached = sessionStorage.getItem("trackall_personal_recos");
            if (cached) {
              const parsed = JSON.parse(cached);
              if (parsed?.length) { setPersonalRecos(parsed); personalRecosLoadedRef.current = true; }
            }
          } catch {}
        }
        // Carregar recos personalizadas logo após ter a library — só uma vez
        if (!personalRecosLoadedRef.current && Object.keys(lib).length > 0) {
          personalRecosLoadedRef.current = true;
          const workerU = prof?.worker_url || DEFAULT_WORKER_URL;
          fetchPersonalizedRecos(lib, workerU).then(personal => {
            if (personal?.length) {
              setPersonalRecos(personal);
              try { sessionStorage.setItem("trackall_personal_recos", JSON.stringify(personal)); } catch {}
            }
          });
        }
      }
    return !(!prof && hr?.error); // false = o servidor não respondeu (perfil em falta e pedido falhou)
  };

  // Guarda a cópia local (com pequeno atraso para juntar várias alterações seguidas)
  const bootCacheRef = useRef({ prof: null, hr: null });
  const bootCacheTimerRef = useRef(null);
  const scheduleBootCache = () => {
    if (!user?.id) return;
    clearTimeout(bootCacheTimerRef.current);
    bootCacheTimerRef.current = setTimeout(() => {
      cacheSet(`boot_${user.id}`, { v: 1, ts: Date.now(), prof: bootCacheRef.current.prof, hr: bootCacheRef.current.hr, lib: libraryRef.current });
    }, 2000);
  };

  // Arranque sem cópia local: tudo do servidor, como antes
  const loadUserData = async (userId) => {
    try {
      const [prof, [lib, hr]] = await Promise.all([fetchProfileRow(userId), fetchHeavyData(userId)]);
      const ok = applyUserData(userId, { prof, lib, hr }) && !!lib;
      if (ok) setDataFresh(true);
      if (ok && prof) cacheSet(`boot_${userId}`, { v: 1, ts: Date.now(), prof, hr: { data: hr?.data || null, error: null }, lib });
      return ok;
    } catch (err) {
      console.error('[TrackAll] Erro ao carregar dados do utilizador:', err);
      return false;
    }
  };

  // Carrega recos UMA VEZ — ref garante que não repete mesmo com re-renders
  const recosInitRef = useRef(false);
  useEffect(() => {
    if (user?.id && !recosInitRef.current) {
      recosInitRef.current = true;
      loadRecos();
    }
  });  // sem dependências — corre a cada render mas a ref para depois da 1ª vez

  // Carrega tierlists/collections uma vez
  // Guarda DE QUEM são as listas já carregadas: se entrares com outra conta sem recarregar a página,
  // as listas, os likes e tudo o que estava aberto da conta anterior são limpos e voltam a carregar.
  const profileInitRef = useRef(null);
  useEffect(() => {
    if (user?.id && profileInitRef.current !== user.id) {
      profileInitRef.current = user.id;
      setUserTierlists([]); setUserCollections([]); setUserLikes([]); setUserCollectionLikes([]);
      setViewingTierlist(null); setViewingCollection(null); setEditingTierlist(null); setEditingCollection(null);
      loadUserTierlists();
      loadUserCollections();
    }
  });  // sem dependências — idem

  useEffect(() => () => {
    if (mainSwipeAnimRef.current) clearTimeout(mainSwipeAnimRef.current);
  }, []);

  const loadRecos = async (manual = false) => {
    if (!manual && recosFetchedRef.current) return; // já carregou, não repetir
    recosFetchedRef.current = true;
    const loadId = ++recoLoadIdRef.current;
    setRecoLoading(true);
    if (!manual) {
      // Tentar restaurar de sessionStorage antes de fazer fetch
      try {
        const cached = sessionStorage.getItem("trackall_trending_recos");
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed && Object.keys(parsed).length > 0) {
            setRecos(parsed);
            setRecoLoading(false);
            return;
          }
        }
      } catch {}
    }
    setRecos({});
    const applyRecoChunk = (key, items) => {
      if (recoLoadIdRef.current !== loadId) return;
      if (items?.length) setRecos(r => ({ ...r, [key]: items }));
    };
    if (manual) {
      setPersonalRecos([]);
      personalRecosLoadedRef.current = false;
      recosFetchedRef.current = false;
      try { sessionStorage.removeItem("trackall_personal_recos"); } catch {}
      try { sessionStorage.removeItem("trackall_trending_recos"); } catch {}
      // Re-fetch personalRecos with current library
      if (Object.keys(library).length > 0) {
        personalRecosLoadedRef.current = true;
        fetchPersonalizedRecos(library, workerUrl).then(personal => {
          if (recoLoadIdRef.current !== loadId) return;
          if (personal?.length) {
            setPersonalRecos(personal);
            try { sessionStorage.setItem("trackall_personal_recos", JSON.stringify(personal)); } catch {}
          }
        }).catch(() => {});
      }
    }
    try {
      // Carregar progressivamente — cada categoria aparece quando fica pronta
      await Promise.allSettled([
        fetchTrendingAnime(workerUrl).then(items => applyRecoChunk("anime", items)),
        fetchTrendingManga(workerUrl).then(items => applyRecoChunk("manga", items)),
        fetchTrendingMovies(tmdbKey, workerUrl).then(items => applyRecoChunk("filmes", items)),
        fetchTrendingSeries(tmdbKey, workerUrl).then(items => applyRecoChunk("series", items)),
        fetchTrendingGames(workerUrl).then(items => applyRecoChunk("jogos", items)),
      ]);
    } catch {}
    if (recoLoadIdRef.current === loadId) {
      setRecoLoading(false);
      // Guardar trending em cache para restaurar sem reload
      if (!manual) {
        setRecos(current => {
          try { sessionStorage.setItem("trackall_trending_recos", JSON.stringify(current)); } catch {}
          return current;
        });
      }
    }
  };

  // Abre uma lista/tier list de um amigo. As Listas vivem numa página própria (view "collection"), por isso
  // guardamos de onde vieste para o «fechar» te devolver lá em vez de ir sempre para o perfil.
  const collectionReturnRef = useRef(null);
  const openFriendList = (row) => {
    if (row.kind === "tier") { setViewingTierlist(row); return; }
    collectionReturnRef.current = view;
    setViewingCollection(row);
    setView("collection");
  };

  const handleSaveTierlist = async (title, tiers, meta = {}) => {
    if (!user) return;
    const fields = { title, tiers, visibility: meta.visibility || "private", notify_feed: meta.notify_feed !== false };
    const body = { ...fields, ...feedPatch(editingTierlist?.id ? editingTierlist : null, fields) };
    if (editingTierlist?.id) {
      await supa.updateTierlist(editingTierlist.id, body);
      setUserTierlists(prev => prev.map(tl => tl.id === editingTierlist.id ? { ...tl, ...body } : tl));
    } else {
      const newTl = await supa.createTierlist(user.id, body);
      if (newTl) setUserTierlists(prev => [newTl, ...prev]);
    }
    setShowTierlistEditor(false);
    setEditingTierlist(null);
  };

  const loadUserTierlists = async () => {
    if (!user) return;
    const [tls, likes] = await Promise.all([
      supa.getUserTierlists(user.id),
      supa.getUserLikes(user.id),
    ]);
    setUserTierlists(tls);
    setUserLikes(likes);
  };

  const loadUserCollections = async () => {
    if (!user) return;
    const [cols, colLikes] = await Promise.all([
      supa.getUserCollections(user.id),
      supa.getUserCollectionLikes(user.id),
    ]);
    setUserCollections(cols);
    setUserCollectionLikes(colLikes);
  };

  const likingTierlistRef = useRef(new Set());
  const handleTierlistLike = async (tierlistId) => {
    if (!user) return;
    if (likingTierlistRef.current.has(tierlistId)) return; // já em curso, ignora clique repetido
    likingTierlistRef.current.add(tierlistId);
    try {
      const isLiked = await supa.toggleTierlistLike(user.id, tierlistId);
      if (isLiked === null) { showNotif(lang === "en" ? "Couldn't save the like" : "Não foi possível guardar o like", "#ef4444"); return; }
      setUserLikes(prev => isLiked ? [...prev, String(tierlistId)] : prev.filter(id => id !== String(tierlistId)));
      setUserTierlists(prev => prev.map(tl => tl.id === tierlistId ? { ...tl, likes_count: Math.max(0, (tl.likes_count || 0) + (isLiked ? 1 : -1)) } : tl));
      if (viewingTierlist?.id === tierlistId) {
        setViewingTierlist(prev => ({ ...prev, likes_count: Math.max(0, (prev.likes_count || 0) + (isLiked ? 1 : -1)) }));
      }
    } finally {
      likingTierlistRef.current.delete(tierlistId);
    }
  };

  const handleDeleteTierlist = async (id) => {
    await supa.deleteTierlist(id);
    setUserTierlists(prev => prev.filter(tl => tl.id !== id));
  };

  const handleSaveCollection = async (colData) => {
    if (!user) return;
    const body = { ...colData, ...feedPatch(editingCollection || null, colData) };
    if (editingCollection) {
      await supa.updateCollection(editingCollection.id, body);
      setUserCollections(prev => prev.map(c => c.id === editingCollection.id ? { ...c, ...body } : c));
      if (viewingCollection?.id === editingCollection.id) setViewingCollection(prev => ({ ...prev, ...body }));
    } else {
      const created = await supa.createCollection(user.id, body);
      setUserCollections(prev => [created, ...prev]);
    }
    setShowCollectionEditor(false);
    setEditingCollection(null);
  };

  const handleCollectionLike = async (collectionId) => {
    if (!user) return;
    const isLiked = await supa.toggleCollectionLike(user.id, collectionId);
    if (isLiked === null) { showNotif(lang === "en" ? "Couldn't save the like" : "Não foi possível guardar o like", "#ef4444"); return; }
    setUserCollectionLikes(prev => isLiked ? [...prev, String(collectionId)] : prev.filter(id => id !== String(collectionId)));
    setUserCollections(prev => prev.map(c => c.id === collectionId ? { ...c, likes_count: Math.max(0, (c.likes_count || 0) + (isLiked ? 1 : -1)) } : c));
    if (viewingCollection?.id === collectionId) setViewingCollection(prev => ({ ...prev, likes_count: (prev.likes_count || 0) + (isLiked ? 1 : -1) }));
  };

  const handleDeleteCollection = async (id) => {
    await supa.deleteCollection(id);
    setUserCollections(prev => prev.filter(c => c.id !== id));
    if (viewingCollection?.id === id) setViewingCollection(null);
  };

  const handleAuth = async (u) => {
    setUser(u);
    await loadUserData(u.id);
  };

  const handleSignOut = async () => {
    await supa.signOut();
    cacheClearAll();
    try { localStorage.removeItem(BOOT_THEME_KEY); } catch {}
    // dados pessoais guardados no dispositivo: não podem passar para a próxima conta que entrar
    try { ["trackall_home_picks", "trackall_search_history"].forEach(k => localStorage.removeItem(k)); } catch {}
    try { ["trackall_personal_recos", "trackall_trending_recos"].forEach(k => sessionStorage.removeItem(k)); } catch {}
    setSearchHistory([]); setPersonalRecos([]); personalRecosLoadedRef.current = false; recosFetchedRef.current = false;
    profileInitRef.current = null;
    setUserTierlists([]); setUserCollections([]); setUserLikes([]); setUserCollectionLikes([]);
    setViewingTierlist(null); setViewingCollection(null); setShowTierlistEditor(false); setShowCollectionEditor(false);
    libDirtyRef.current = false;
    setDataFresh(false);
    bootCacheRef.current = { prof: null, hr: null };
    setUser(null);
    setLibrary({});
    hallRef.current = { loaded: false, hall: [], featured: null, layout: null, chars: [] };
    setFavChars([]);
    setProfile({ name: "", bio: "", avatar: "", hallOfFame: [] });
    setView("home");
  };

  const notifTimerRef = useRef(null);
  const showNotif = (msg, color, action) => {
    clearTimeout(notifTimerRef.current);
    setNotif({ msg, color, action });
    notifTimerRef.current = setTimeout(() => setNotif(null), action ? 6500 : Math.max(2000, Math.min(msg.length * 60, 4500)));
  };

  useEffect(() => { initErrorReporting(); }, []);

  // avisos vindos de fora de React (ex.: validação de imagens em lib/imageCheck.js)
  const showNotifRef = useRef(showNotif);
  showNotifRef.current = showNotif;
  useEffect(() => {
    const h = (e) => { const d = e.detail || {}; if (d.message) showNotifRef.current(d.message, d.error ? "#ef4444" : undefined); };
    window.addEventListener("trackall-notice", h);
    return () => window.removeEventListener("trackall-notice", h);
  }, []);

  const saveLibrary = (lib) => {
    const prev = libraryRef.current;
    libraryRef.current = lib;
    libDirtyRef.current = true;
    setLibrary(lib);
    scheduleBootCache();
    if (!user) return Promise.resolve();
    // Escritas em fila: chegam ao Supabase pela mesma ordem em que foram feitas
    saveQueueRef.current = saveQueueRef.current.then(async () => {
      try {
        const { upserts, deletes } = diffLibrary(prev, lib);
        // Notas privadas primeiro (se a escrita da linha falhar, os itens não chegam a perder a nota)
        const notesMap = notesMapOf(lib), notesStr = JSON.stringify(notesMap);
        if (notesStr !== notesSavedRef.current) { await supa.upsertLibraryItem(user.id, NOTES_ROW, { notes: notesMap }); notesSavedRef.current = notesStr; }
        for (const [id, item] of upserts) await supa.upsertLibraryItem(user.id, id, item);
        for (const id of deletes) await supa.deleteLibraryItem(user.id, id);
      } catch (err) {
        console.error('[TrackAll] Erro ao guardar biblioteca:', err?.message || err, err?.details || '', err?.hint || '', err?.code || '');
        showNotif(lang === "en" ? "Could not sync — check your connection" : "Não foi possível sincronizar — verifica a ligação", "#ef4444");
      }
    });
    return saveQueueRef.current;
  };

  // ── Migração única: imagens base64 (capas personalizadas, fundos) → Supabase Storage ──
  // Só corre com dados confirmados do servidor. Cada ficheiro é enviado e só depois substituído; se algo falhar, fica o original.
  const [dataFresh, setDataFresh] = useState(false);
  const migratingRef = useRef(false);
  const favoritesRef = useRef([]);
  favoritesRef.current = favorites;
  const migrateImages = async () => {
    if (!user || demoMode || migratingRef.current) return;
    const flagKey = `trackall_img_migrated_${user.id}`;
    try { if (localStorage.getItem(flagKey) === "2") return; } catch {}
    const lib0 = libraryRef.current;
    const prof0 = bootCacheRef.current.prof || {};
    const hall0 = hallRef.current;
    if (!hall0.loaded) return;
    const profFields = ["bg_image", "bg_image_mobile", "bg_image_desktop", "stats_card_bg", "avatar", "banner"];
    const found = new Set();
    const collect = (o) => { if (!o || typeof o !== "object") return; for (const k of ["customCover", "cover"]) if (isDataUrl(o[k])) found.add(o[k]); };
    Object.entries(lib0).forEach(([id, it]) => { if (!id.startsWith("__")) collect(it); });
    (hall0.hall || []).forEach(collect); collect(hall0.featured);
    favoritesRef.current.forEach(collect);
    profFields.forEach(f => { if (isDataUrl(prof0[f])) found.add(prof0[f]); });
    if (!found.size) { try { localStorage.setItem(flagKey, "2"); } catch {} return; }

    migratingRef.current = true;
    try {
      // cópia de segurança local antes de mexer em qualquer coisa
      try { await cacheSet(`backup_pre_storage_${user.id}`, { ts: Date.now(), lib: lib0, hall: hall0.hall, featured: hall0.featured, favorites: favoritesRef.current, prof: prof0 }); } catch {}
      showNotif(lang === "en" ? "Moving images to cloud storage…" : "A mover imagens para o armazenamento…", accent);
      const map = new Map(); let fails = 0;
      for (const d of found) {
        if (fails >= 3) break; // provavelmente permissões/rede: pára e tenta noutra sessão
        try { map.set(d, await uploadDataUrl(d, user.id)); } catch (e) { fails++; console.warn("[TrackAll] migração: upload falhou:", e?.message || e); }
      }
      const sub = (v) => (isDataUrl(v) && map.has(v)) ? map.get(v) : v;
      const subObj = (o) => { if (!o || typeof o !== "object") return o; const out = { ...o }; let ch = false; for (const k of ["customCover", "cover"]) { const n = sub(o[k]); if (n !== o[k]) { out[k] = n; ch = true; } } return ch ? out : o; };
      let dbOk = true;
      if (map.size) {
        // biblioteca (sempre sobre o estado mais recente)
        const curLib = libraryRef.current; const nextLib = {}; let libCh = false;
        for (const [id, it] of Object.entries(curLib)) { const n = id.startsWith("__") ? it : subObj(it); if (n !== it) libCh = true; nextLib[id] = n; }
        if (libCh) await saveLibrary(nextLib);
        // Hall of Fame + destaque
        const h = hallRef.current; const nh = (h.hall || []).map(subObj); const nf = h.featured ? subObj(h.featured) : h.featured;
        if (nh.some((x, i) => x !== h.hall[i]) || nf !== h.featured) {
          setProfile(prev => ({ ...prev, hallOfFame: nh, featuredItem: nf || null }));
          await persistHall(nh, nf);
        }
        // favoritos
        const favs = favoritesRef.current.map(subObj);
        if (favs.some((x, i) => x !== favoritesRef.current[i])) {
          setFavorites(favs);
          const { error } = await supabase.from("profiles").update({ favorites: favs }).eq("id", user.id);
          if (error) dbOk = false;
        }
        // campos do perfil (fundos, etc.)
        const upd = {}; profFields.forEach(f => { const n = sub(prof0[f]); if (n !== prof0[f]) upd[f] = n; });
        if (Object.keys(upd).length) {
          const { error } = await supabase.from("profiles").update(upd).eq("id", user.id);
          if (error) { dbOk = false; console.warn("[TrackAll] migração: perfil não gravou:", error.message); }
          else {
            if (upd.bg_image) setBgImage(upd.bg_image);
            if (upd.bg_image_mobile) setBgImageMobile(upd.bg_image_mobile);
            if (upd.avatar || upd.banner) setProfile(prev => ({ ...prev, ...(upd.avatar ? { avatar: upd.avatar } : {}), ...(upd.banner ? { banner: upd.banner } : {}) }));
            bootCacheRef.current = { ...bootCacheRef.current, prof: { ...prof0, ...upd } };
          }
        }
        scheduleBootCache();
      }
      if (map.size === found.size && dbOk) {
        try { localStorage.setItem(flagKey, "2"); } catch {}
        showNotif(lang === "en" ? `Done: ${map.size} images moved` : `Feito: ${map.size} imagens migradas`, "#22c55e");
      } else {
        showNotif(lang === "en" ? "Could not move all images — will retry next time" : "Nem todas as imagens foram migradas — tento de novo na próxima vez", "#f59e0b");
      }
    } catch (err) {
      console.error("[TrackAll] migração de imagens:", err);
    } finally { migratingRef.current = false; }
  };
  const migrateRef = useRef(migrateImages);
  migrateRef.current = migrateImages;
  useEffect(() => {
    if (!user?.id || !dataFresh) return;
    const t = setTimeout(() => { migrateRef.current(); }, 4000);
    return () => clearTimeout(t);
  }, [user?.id, dataFresh]);

  const getLibraryMatch = (id, type = "") => findLibraryEntry(library, id, type);

  const saveProfile = async (p) => {
    setProfile(p);
    if (user) {
      try {
        await supa.upsertProfile(user.id, {
          name: p.name || "",
          bio: p.bio || "",
          avatar: p.avatar || "",
          banner: p.banner || "",
          hide_banner_mobile: p.hideBannerMobile || false,
        });
      } catch (err) {
        console.error('[TrackAll] Erro ao guardar perfil:', err);
        showNotif(lang === "en" ? "Error saving profile. Check your connection." : "Erro ao guardar perfil. Verifica a ligação.", "#ef4444");
      }
    }
  };

  // Grava Hall of Fame + destaque num só sítio (linha especial na BD) com cópia local por utilizador.
  // Usa sempre o último valor conhecido (ref) e nunca grava antes de o Hall ter sido carregado.
  const persistHall = async (hall, featured, layout, chars) => {
    const cur = hallRef.current;
    const next = { loaded: cur.loaded, hall: hall !== undefined ? hall : cur.hall, featured: featured !== undefined ? featured : cur.featured, layout: layout !== undefined ? layout : cur.layout, chars: chars !== undefined ? chars : (cur.chars || []) };
    hallRef.current = next;
    bootCacheRef.current = { ...bootCacheRef.current, hr: { data: { data: { hall: next.hall, featured: next.featured || null, layout: next.layout || null, chars: next.chars || [] } }, error: null } };
    scheduleBootCache();
    if (user) try {
      localStorage.setItem(`trackall_hall_of_fame_${user.id}`, JSON.stringify(next.hall));
      if (next.featured) localStorage.setItem(`trackall_featured_${user.id}`, JSON.stringify(next.featured)); else localStorage.removeItem(`trackall_featured_${user.id}`);
    } catch {}
    if (!user || !next.loaded) return;
    try { await supa.upsertLibraryItem(user.id, "__hall_of_fame__", { hall: next.hall, featured: next.featured || null, layout: next.layout || null, chars: next.chars || [] }); }
    catch (err) { console.error("[TrackAll] Erro ao guardar Hall of Fame:", err); showNotif(lang === "en" ? "Could not sync Hall of Fame" : "Não foi possível sincronizar o Hall of Fame", "#ef4444"); }
  };

  const saveFavChars = async (list) => { const n = normalizeChars(list); setFavChars(n); await persistHall(undefined, undefined, undefined, n); };
  const uploadCharImage = async (blob) => { if (!user) throw new Error(lang === "en" ? "Sign in to upload images." : "Inicia sessão para carregar imagens."); return supa.uploadImage(user.id, blob, `char-${Date.now()}.jpg`); };

  const toggleHallOfFame = async (item) => {
    const normalizedItem = normalizeMediaItem(item);
    const currentHall = hallRef.current.loaded ? hallRef.current.hall : (Array.isArray(profile?.hallOfFame) ? profile.hallOfFame : []);
    const hallIds = new Set(mediaIdCandidates(normalizedItem.id, normalizedItem.type));
    const exists = currentHall.some(entry => hallIds.has(entry.id));
    let nextHall;
    if (exists) {
      nextHall = currentHall.filter(entry => !hallIds.has(entry.id));
      showNotif(lang === "en" ? "Removed from Hall of Fame" : "Removido do Hall of Fame", "#8b949e");
    } else {
      if (currentHall.length >= 10) {
        showNotif(lang === "en" ? "Hall of Fame max: 10 titles" : "Hall of Fame máximo: 10 obras", "#ef4444");
        return;
      }
      const libItem = getLibraryMatch(normalizedItem.id, normalizedItem.type)?.item;
      nextHall = [...currentHall, { id: normalizedItem.id, title: normalizedItem.title, cover: normalizedItem.cover, customCover: libItem?.customCover || normalizedItem.customCover || "", type: normalizedItem.type }];
      const wasFav = favorites.some(f => hallIds.has(f.id));
      showNotif(wasFav ? (lang === "en" ? "Added to Hall of Fame (moved out of favorites)" : "Adicionado ao Hall of Fame (saiu dos favoritos)") : (lang === "en" ? "Added to Hall of Fame" : "Adicionado ao Hall of Fame"), "#fbbf24");
      if (wasFav) { // passa de favorito a Hall of Fame: nunca nos dois
        const newFavs = favorites.filter(f => !hallIds.has(f.id));
        setFavorites(newFavs);
        if (user) try { await supa.updateFavorites(user.id, newFavs); } catch {}
      }
      if (navigator.vibrate) navigator.vibrate(40);
    }
    setProfile(prev => ({ ...prev, hallOfFame: nextHall }));
    await persistHall(nextHall, undefined);
  };

  // Reordenar (toque longo): a ordem fica na própria lista, sem coluna nova
  const reorderHallOfFame = async (nextHall) => {
    setProfile(prev => ({ ...prev, hallOfFame: nextHall }));
    await persistHall(nextHall, undefined);
  };
  const reorderFavorites = async (newFavs) => {
    setFavorites(newFavs);
    if (user) try { await supa.updateFavorites(user.id, newFavs); } catch {}
  };

  // Item em destaque do cartão de perfil — guardado na mesma linha especial do Hall of Fame (não precisa de coluna nova)
  const saveFeatured = async (item, note) => {
    const cur = hallRef.current?.featured;
    const featured = item ? (() => {
      const n = normalizeMediaItem(item);
      const libItem = getLibraryMatch(n.id, n.type)?.item;
      const keepNote = note === undefined ? (cur && cur.id === n.id ? cur.note : "") : note;
      return { id: n.id, type: n.type, title: n.title, cover: n.cover || "", customCover: libItem?.customCover || n.customCover || "", note: String(keepNote || "").slice(0, 140) };
    })() : null;
    setProfile(prev => ({ ...prev, featuredItem: featured }));
    await persistHall(undefined, featured);
  };

  // Layout do perfil no PC (novo | clássico): fica também na conta, para os amigos verem o teu perfil como o escolheste.
  // Só grava quando o valor muda neste PC (nunca ao abrir a app nem a partir do telemóvel).
  const [profileLayoutPref] = useUiPref("trackall_profile_layout");
  const layoutPrefSeen = useRef(profileLayoutPref);
  useEffect(() => {
    if (layoutPrefSeen.current === profileLayoutPref) return;
    layoutPrefSeen.current = profileLayoutPref;
    if (isMobileDevice || !user) return;
    const want = profileLayoutPref === "classic" ? "classic" : null;
    if ((hallRef.current.layout || null) !== want) persistHall(undefined, undefined, want);
    // eslint-disable-next-line
  }, [profileLayoutPref]);

  const saveAccent = async (c) => {
    setAccent(c);
    if (user) try { await supa.upsertProfile(user.id, { accent: c }); } catch (err) { console.error("[TrackAll] Erro ao guardar accent:", err); }
  };
  const savePanelBg = async (c) => {
    setPanelBg(c);
    if (user) try { await supa.upsertProfile(user.id, { panel_bg: c }); } catch (err) { console.error("[TrackAll] Erro ao guardar panel_bg:", err); }
  };
  const savePanelOpacity = async (v) => {
    setPanelOpacity(v);
    if (user) try { await supa.upsertProfile(user.id, { panel_opacity: v }); } catch (err) { console.error("[TrackAll] Erro ao guardar panel_opacity:", err); }
  };
  const saveSidebarColor = async (c) => {
    setSidebarColor(c);
    if (user) try { await supa.upsertProfile(user.id, { sidebar_color: c }); } catch (err) { console.error("[TrackAll] Erro ao guardar sidebar_color:", err); }
  };
  const saveSavedThemes = (themes) => {
    setSavedThemes(themes);
    try { localStorage.setItem("trackall_themes", JSON.stringify(themes)); } catch {}
  };
  const saveTextContrast = async (v) => {
    setTextContrast(v);
    if (user) try { await supa.upsertProfile(user.id, { text_contrast: v }); } catch (err) { console.error("[TrackAll] Erro ao guardar text_contrast:", err); }
  };
  const saveTextContrastMobile = async (v) => {
    setTextContrastMobile(v);
    if (user) try { await supa.upsertProfile(user.id, { text_contrast_mobile: v }); } catch (err) { console.error("[TrackAll] Erro ao guardar text_contrast_mobile:", err); }
  };
  const saveBgColorMobile = async (c) => {
    setBgColorMobile(c);
    if (user) try { await supa.upsertProfile(user.id, { bg_color_mobile: c }); } catch (err) { console.error("[TrackAll] Erro ao guardar bg_color_mobile:", err); }
  };
  const saveBg = async (c) => {
    setBgColor(c);
    setDarkMode(isColorDark(c));
    if (user) try { await supa.upsertProfile(user.id, { bg_color: c }); } catch (err) { console.error("[TrackAll] Erro ao guardar bg_color:", err); }
  };
  const saveBgOverlay = async (o) => {
    setBgOverlay(o);
    if (user) try { await supa.upsertProfile(user.id, { bg_overlay: o }); } catch (err) { console.error("[TrackAll] Erro ao guardar bg_overlay:", err); }
  };
  // «Garantir leitura sobre wallpaper»: ao ligar, a película sobe para pelo menos 70% (só uma vez; depois podes baixá-la)
  const saveLegiblePanels = async (on, { raiseOverlay = true } = {}) => {
    setLegiblePanels(!!on);
    if (user) try { await supa.upsertProfile(user.id, { legible_panels: !!on }); } catch (err) { console.error("[TrackAll] Erro ao guardar legible_panels:", err); }
    if (on && raiseOverlay && !isLightOverlay(bgOverlay) && overlayAlpha(bgOverlay) < LEGIBLE_MIN_OVERLAY) await saveBgOverlay(`rgba(0,0,0,${LEGIBLE_MIN_OVERLAY})`);
  };
  // Imagem clara ou muito contrastada carregada agora → liga a leitura garantida sozinha, com «Desfazer»
  const autoLegibleForImage = async (img) => {
    if (!img || legiblePanels) return;
    const st = await imageStats(img);
    if (!needsLegibility(st)) return;
    const prevOverlay = bgOverlay;
    await saveLegiblePanels(true);
    showNotifRef.current(lang === "en" ? "Bright image: readability guarantee turned on" : "Imagem clara: ativámos a leitura garantida", undefined, {
      label: lang === "en" ? "Undo" : "Desfazer",
      onClick: async () => { await saveLegiblePanels(false, { raiseOverlay: false }); await saveBgOverlay(prevOverlay); },
    });
  };
  const saveBgBlur = async (v) => {
    setBgBlur(v);
    if (user) try { await supa.upsertProfile(user.id, { bg_blur: v }); } catch (err) { console.error("[TrackAll] Erro ao guardar bg_blur:", err); }
  };
  const saveBgParallax = async (v) => {
    setBgParallax(v);
    if (user) try { await supa.upsertProfile(user.id, { bg_parallax: v }); } catch (err) { console.error("[TrackAll] Erro ao guardar bg_parallax:", err); }
  };
  // isMobile check — calculado uma vez, estável entre renders
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [isMobileDevice, setIsMobileDevice] = useState(() => typeof window !== 'undefined' && window.innerWidth < 768);
  // Reativo à largura (só muda ao cruzar os 768px; o teclado do telemóvel não altera a largura).
  // Permite ver o layout de telemóvel no PC só redimensionando a janela / usando o simulador do browser.
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(max-width: 767px)');
    const onChange = (e) => setIsMobileDevice(e.matches);
    setIsMobileDevice(mq.matches);
    if (mq.addEventListener) mq.addEventListener('change', onChange); else mq.addListener(onChange);
    return () => { if (mq.removeEventListener) mq.removeEventListener('change', onChange); else mq.removeListener(onChange); };
  }, []);

  // Sincronizar refs com estados para o back handler
  useEffect(() => { selectedItemRef.current = selectedItem; }, [selectedItem]);
  useEffect(() => { logOpenRef.current = logOpen; }, [logOpen]);
  useEffect(() => { showTierlistEditorRef.current = showTierlistEditor; }, [showTierlistEditor]);
  useEffect(() => { viewingTierlistRef.current = viewingTierlist; }, [viewingTierlist]);
  useEffect(() => { showCollectionEditorRef.current = showCollectionEditor; }, [showCollectionEditor]);
  useEffect(() => { viewingCollectionRef.current = viewingCollection; }, [viewingCollection]);
  useEffect(() => { viewRef.current = view; }, [view]);

  // ── Android Back Button ──
  useEffect(() => {
    if (!isMobileDevice) return;
    // Empurrar estado inicial para o history
    window.history.pushState({ trackall: true }, "");
    const onPop = () => {
      // Fechar o primeiro estado aberto encontrado
      if (selectedItemRef.current) { setSelectedItem(null); window.history.pushState({ trackall: true }, ""); return; }
      if (logOpenRef.current) { setLogOpen(false); window.history.pushState({ trackall: true }, ""); return; }
      if (showTierlistEditorRef.current) { setShowTierlistEditor(false); window.history.pushState({ trackall: true }, ""); return; }
      if (viewingTierlistRef.current) { setViewingTierlist(null); window.history.pushState({ trackall: true }, ""); return; }
      if (showCollectionEditorRef.current) { setShowCollectionEditor(false); window.history.pushState({ trackall: true }, ""); return; }
      if (viewingCollectionRef.current) { setViewingCollection(null); window.history.pushState({ trackall: true }, ""); return; }
      if (viewRef.current !== "home") { setView("home"); window.history.pushState({ trackall: true }, ""); return; }
      // Nada aberto + home → sair (deixar o browser fazer pop normal)
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [isMobileDevice]);

  // ── Endereço = separador atual (#/biblioteca/anime, #/perfil, …) ──
  // Ao abrir um link já pronto, a biblioteca abre no tipo do endereço
  useEffect(() => {
    const r = parseRoute(window.location.hash, TAB_IDS);
    if (r?.view === "library") setActiveTab(r.tab);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Estado → endereço: no PC cada mudança de separador é uma entrada no histórico (Voltar/Avançar funcionam);
  // no telemóvel só atualiza o endereço, porque o botão Voltar já tem o comportamento próprio acima.
  const urlReady = useRef(false);
  useEffect(() => {
    if (!user && !demoMode) return;
    const hash = buildHash(view, activeTab);
    if (hash === null) return;
    if (!urlReady.current) { urlReady.current = true; return; } // 1.ª vez: o endereço de entrada manda (e hashes alheios ficam como estão)
    const cur = window.location.hash;
    const curR = parseRoute(cur, TAB_IDS);
    const curNorm = curR ? buildHash(curR.view, curR.tab || "all") : cur;
    if (curNorm === hash) return;
    const url = window.location.pathname + window.location.search + hash;
    const sameLib = curR?.view === "library" && view === "library";
    try { if (isMobileDevice || sameLib) window.history.replaceState(window.history.state, "", url); else window.history.pushState({ trackall: true }, "", url); } catch {}
  }, [view, activeTab, user, demoMode, isMobileDevice, TAB_IDS]);
  // Endereço → estado (PC: botões Voltar/Avançar do browser ou endereço editado)
  useEffect(() => {
    if (isMobileDevice) return undefined;
    const onPop = () => {
      const r = parseRoute(window.location.hash, TAB_IDS);
      if (!r) return;
      setSelectedItem(null);
      setView(r.view);
      if (r.view === "library") setActiveTab(r.tab);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [isMobileDevice, TAB_IDS]); // eslint-disable-line react-hooks/exhaustive-deps

  // Barra de topo: transparente no topo da página (mesmo fundo), vidro só depois de deslizar
  const [navScrolled, setNavScrolled] = useState(false);
  useEffect(() => {
    const on = () => setNavScrolled((v) => { const n = window.scrollY > 6; return v === n ? v : n; });
    on(); window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  // Luminância do wallpaper ativo → texto/ícones claros ou escuros automaticamente
  const _wpUrl = friendTheme ? (isMobileDevice ? "" : (friendTheme.bgImage || "")) : (bgSeparateDevices ? (isMobileDevice ? bgImageMobile : bgImage) : bgImage);
  useEffect(() => {
    if (!_wpUrl) return;
    let alive = true;
    imageLuminance(_wpUrl).then((lum) => { if (alive) setBgLum({ url: _wpUrl, lum }); });
    return () => { alive = false; };
  }, [_wpUrl]);

  const canUseMainSwipe = isMobileDevice
    && MAIN_SWIPE_VIEWS.includes(view)
    && !selectedItem
    && !viewingTierlist
    && !showTierlistEditor
    && !showCollectionEditor
    && !logOpen
    && !logPendingItem;

  const hasHorizontalScrollableParent = (target, dx = 0) => {
    let el = target instanceof HTMLElement ? target : null;
    while (el && el !== document.body) {
      const ox = window.getComputedStyle(el)?.overflowX || "";
      if ((ox === "auto" || ox === "scroll") && el.scrollWidth > el.clientWidth + 8) {
        if (dx === 0) return true;
        if (dx > 0 && el.scrollLeft > 2) return true;
        if (dx < 0 && el.scrollLeft < el.scrollWidth - el.clientWidth - 2) return true;
      }
      el = el.parentElement;
    }
    return false;
  };
  const isMainSwipeBlockedTarget = (target, dx = 0) => {
    if (!(target instanceof HTMLElement)) return true;
    if (target.closest('input,textarea,select,[contenteditable="true"],.modal,.bottom-nav,.top-nav-bar')) return true;
    if (target.closest(".recents-row,.tabs-scroll")) return true;
    if (hasHorizontalScrollableParent(target, dx)) return true;
    return false;
  };
  const resetMainSwipe = () => { mainSwipeRef.current = { tracking: false, blocked: false, isHorizontal: false, startX: 0, startY: 0, lastX: 0, lastY: 0, startTarget: null, peekShown: false }; };
  const hidePeek = () => {
    const el = mainSwipePeekRef.current; if (!el) return;
    el.style.opacity = "0";
    el.style.display = "none";
  };
  const showPeek = (targetView, dir) => {
    const el = mainSwipePeekRef.current; if (!el) return;
    mainSwipePeekState.current.dir = dir;
    const tabInfo = { home: ["home", "Home"], library: ["library", lang === "en" ? "Library" : "Biblioteca"], friends: ["friends", lang === "en" ? "Friends" : "Amigos"], profile: ["profile", lang === "en" ? "Profile" : "Perfil"] };
    const [icon, label] = tabInfo[targetView] || ["", ""];
    const icon_el = el.querySelector("[data-peek-icon]");
    const label_el = el.querySelector("[data-peek-label]");
    const glyph = { home: "⌂", library: "▤", friends: "◔", profile: "◉" }[icon] || "";
    if (icon_el) icon_el.textContent = glyph;
    if (label_el) { label_el.textContent = label; }
    el.style.display = "block";
    el.style.opacity = "1";
  };
  const applyMainSwipeStyle = (offset = 0, transition = "none") => {
    const W = window.innerWidth || 360;
    const cur = mainSwipeContentRef.current; const peek = mainSwipePeekRef.current;
    const dir = mainSwipePeekState.current.dir;
    if (cur) {
      cur.style.transition = transition === "none" ? "none" : transition.replace(/transform/g, "transform, opacity"); cur.style.transform = `translate3d(${offset}px,0,0)`; cur.style.willChange = offset !== 0 ? "transform, opacity" : "auto";
      cur.style.opacity = offset === 0 ? "1" : String(1 - Math.min(Math.abs(offset) / W, 1) * 0.5);
    }
    const pill = peek && peek.querySelector("[data-peek-content]");
    if (pill) {
      const abs = Math.abs(offset);
      const cx = dir > 0 ? W + offset / 2 : offset / 2;
      const t = Math.min(1, abs / 90);
      pill.style.transition = transition === "none" ? "none" : transition.replace(/transform/g, "transform, opacity");
      pill.style.transform = `translate3d(${cx}px, -50%, 0) translateX(-50%) scale(${0.7 + 0.3 * t})`;
      pill.style.opacity = String(t);
    }
  };
  const animateMainSwipeToView = (nextView, direction) => {
    const W = window.innerWidth || 360;
    if (mainSwipeAnimRef.current) clearTimeout(mainSwipeAnimRef.current);
    applyMainSwipeStyle(direction * -W, "transform 260ms cubic-bezier(0.25,0.46,0.45,0.94)");
    mainSwipeAnimRef.current = setTimeout(() => {
      // flushSync força o React a re-renderizar a nova view de forma síncrona
      // ANTES de escondermos o peek — assim nunca há flash de conteúdo vazio
      flushSync(() => { setView(nextView); });
      hidePeek();
      const cur = mainSwipeContentRef.current;
      if (cur) { cur.style.transition = "none"; cur.style.transform = "translate3d(0,0,0)"; cur.style.opacity = "1"; cur.style.willChange = "auto"; }
      mainSwipeAnimRef.current = null;
    }, 260);
  };
  const handleMainSwipeStart = (e) => {
    if (!canUseMainSwipe) return;
    const touch = e.touches?.[0]; if (!touch) return;
    if (mainSwipeAnimRef.current) { clearTimeout(mainSwipeAnimRef.current); mainSwipeAnimRef.current = null; }
    hidePeek();
    const cur = mainSwipeContentRef.current; if (cur) { cur.style.transition = "none"; cur.style.transform = "translate3d(0,0,0)"; cur.style.opacity = "1"; }
    mainSwipeRef.current = { tracking: true, blocked: !!(e.target instanceof HTMLElement && e.target.closest('input,textarea,select,[contenteditable="true"],.modal,.bottom-nav,.top-nav-bar')), startTarget: e.target, isHorizontal: false, peekShown: false, startX: touch.clientX, startY: touch.clientY, lastX: touch.clientX, lastY: touch.clientY };
  };
  const handleMainSwipeMove = (e) => {
    const state = mainSwipeRef.current;
    if (!state.tracking || state.blocked) return;
    const touch = e.touches?.[0]; if (!touch) return;
    state.lastX = touch.clientX; state.lastY = touch.clientY;
    const dx = touch.clientX - state.startX, dy = touch.clientY - state.startY;
    if (!state.isHorizontal && Math.abs(dx) > 5 && Math.abs(dx) > Math.abs(dy) * 0.9) {
      if (isMainSwipeBlockedTarget(state.startTarget, dx)) { state.blocked = true; return; }
      state.isHorizontal = true;
    }
    if (state.isHorizontal) {
      const ci = MAIN_SWIPE_VIEWS.indexOf(view), atFirst = ci <= 0, atLast = ci >= MAIN_SWIPE_VIEWS.length - 1;
      if (!state.peekShown) { state.peekShown = true; if (dx < 0 && !atLast) showPeek(MAIN_SWIPE_VIEWS[ci + 1], 1); else if (dx > 0 && !atFirst) showPeek(MAIN_SWIPE_VIEWS[ci - 1], -1); }
      let off = dx * 0.98; if ((atFirst && dx > 0) || (atLast && dx < 0)) off = dx * 0.18;
      applyMainSwipeStyle(off, "none"); if (e.cancelable) e.preventDefault(); return;
    }
    if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { state.blocked = true; applyMainSwipeStyle(0, "transform 200ms ease"); }
  };
  const handleMainSwipeEnd = () => {
    const state = mainSwipeRef.current; resetMainSwipe();
    if (!canUseMainSwipe || !state.tracking || state.blocked || !state.isHorizontal) { hidePeek(); applyMainSwipeStyle(0, "transform 220ms cubic-bezier(0.25,0.46,0.45,0.94)"); return; }
    const dx = state.lastX - state.startX, dy = state.lastY - state.startY;
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.1) { hidePeek(); applyMainSwipeStyle(0, "transform 220ms cubic-bezier(0.25,0.46,0.45,0.94)"); return; }
    const ci = MAIN_SWIPE_VIEWS.indexOf(view);
    if (ci === -1) { hidePeek(); applyMainSwipeStyle(0, "transform 220ms cubic-bezier(0.25,0.46,0.45,0.94)"); return; }
    if (dx < 0 && ci < MAIN_SWIPE_VIEWS.length - 1) animateMainSwipeToView(MAIN_SWIPE_VIEWS[ci + 1], 1);
    else if (dx > 0 && ci > 0) animateMainSwipeToView(MAIN_SWIPE_VIEWS[ci - 1], -1);
    else { hidePeek(); applyMainSwipeStyle(0, "transform 220ms cubic-bezier(0.25,0.46,0.45,0.94)"); }
  };
  const handleMainSwipeCancel = () => { resetMainSwipe(); hidePeek(); applyMainSwipeStyle(0, "transform 220ms cubic-bezier(0.25,0.46,0.45,0.94)"); };
  useEffect(() => { window.scrollTo(0, 0); }, [view]);

  /* const mainSwipeTabs = [
    { id: "home", icon: "⌂", label: useT("home") },
    { id: "library", icon: "▤", label: useT("library") },
    { id: "friends", icon: "◔", label: useT("friends") },
    { id: "profile", icon: "◉", label: lang === "en" ? "Profile" : "Perfil" },
  ]; */
  const saveBgImage = async (img) => {
    if (bgSeparateDevices) {
      if (isMobileDevice) {
        setBgImageMobile(img);
        if (user) try { await supa.upsertProfile(user.id, { bg_image_mobile: img }); } catch (err) { console.error("[TrackAll] Erro ao guardar bg_image_mobile:", err); }
      } else {
        setBgImage(img);
        if (user) try { await supa.upsertProfile(user.id, { bg_image: img }); } catch (err) { console.error("[TrackAll] Erro ao guardar bg_image:", err); }
      }
    } else {
      setBgImage(img);
      setBgImageMobile(img);
      if (user) try { await supa.upsertProfile(user.id, { bg_image: img, bg_image_mobile: img }); } catch (err) { console.error("[TrackAll] Erro ao guardar bg_image:", err); }
    }
    autoLegibleForImage(img);
  };
  const saveMobileBgImage = async (img) => {
    setBgImageMobile(img);
    if (user) try { await supa.upsertProfile(user.id, { bg_image_mobile: img }); } catch (err) { console.error("[TrackAll] Erro ao guardar bg_image_mobile:", err); }
    autoLegibleForImage(img);
  };
  const saveBgSeparateDevices = async (val) => {
    setBgSeparateDevices(val);
    if (user) try { await supa.upsertProfile(user.id, { bg_separate_devices: val }); } catch (err) { console.error("[TrackAll] Erro ao guardar bg_separate_devices:", err); }
  };
  const saveTmdbKey = async (k) => {
    setTmdbKey(k);
    if (user) try { await supa.upsertProfile(user.id, { tmdb_key: k }); } catch (err) { console.error("[TrackAll] Erro ao guardar tmdb_key:", err); }
  };
  const saveWorkerUrl = async (k) => {
    setWorkerUrl(k);
    if (user) try { await supa.upsertProfile(user.id, { worker_url: k }); } catch (err) { console.error("[TrackAll] Erro ao guardar worker_url:", err); }
  };

  const addToLibrary = useCallback((item, status, rating = 0) => {
    const { fromFriendId: _from, ...rawItem } = item || {}; // (marca interna de quem abriu o item a partir do perfil de um amigo)
    const cleanItem = _from ? stripPersonal(rawItem) : rawItem; // vindo de um amigo: nada do que é pessoal dele (capa, review, datas…) entra na tua biblioteca
    const normalizedItem = normalizeMediaItem(cleanItem);
    const existing = findLibraryEntry(library, normalizedItem.id, normalizedItem.type);
    const canonicalId = normalizeMediaId(normalizedItem.id, normalizedItem.type);
    const lib = { ...library };
    if (existing?.key && existing.key !== canonicalId) delete lib[existing.key];
    lib[canonicalId] = {
      ...(existing?.item || {}),
      ...normalizedItem,
      id: canonicalId,
      userStatus: status,
      userRating: rating,
      addedAt: Date.now(),
    };
    saveLibrary(lib);
    showNotif(`"${(normalizedItem.title || "Item").slice(0, 30)}" adicionado!`, "#10b981");
    if (navigator.vibrate) navigator.vibrate(50);
  }, [library]);

  const importPaperback = async (pbItems) => {
    const lib = { ...library };
    let added = 0, updated = 0;
    const needsCover = []; // itens novos que precisam de capa
    const existingByTitle = {};
    Object.values(lib).forEach(e => { const n = (e.title||'').toLowerCase().trim(); if (n) existingByTitle[n] = e.id; });
    pbItems.forEach(item => {
      const norm = (item.title || "").toLowerCase().trim();
      const existingId = existingByTitle[norm];
      if (lib[item.id]) {
        lib[item.id] = { ...lib[item.id], userStatus: item.userStatus, chaptersRead: item.chaptersRead, totalChapters: item.totalChapters };
        updated++;
      } else if (existingId) {
        lib[existingId] = { ...lib[existingId], userStatus: item.userStatus, chaptersRead: item.chaptersRead, totalChapters: item.totalChapters };
        updated++;
      } else {
        lib[item.id] = { ...item, userRating: 0 };
        added++;
        // Marcar para enriquecimento de capa se não tiver cover fiável
        needsCover.push({ id: item.id, title: item.title, type: item.type });
      }
    });
    saveLibrary(lib);
    showNotif(`Paperback: ${added} adicionados, ${updated} atualizados ✓ — A buscar capas...`, "#10b981");

    // ── Enriquecimento de capas em background ──
    // Processa em lotes de 3 para não sobrecarregar as APIs
    const enrichCover = async (id, title, type) => {
      try {
        let cover = '';
        if (type === 'comics') {
          const results = await searchComicVine(title, workerUrl);
          if (results?.length) {
            // Tentar match exato primeiro, senão usar o primeiro resultado
            const exact = results.find(r => r.title.toLowerCase() === title.toLowerCase());
            cover = (exact || results[0]).cover;
          }
        } else {
          // manga / manhwa — usar AniList
          const results = await searchAniList(title, 'MANGA');
          if (results?.length) {
            const exact = results.find(r => r.title.toLowerCase() === title.toLowerCase());
            cover = (exact || results[0]).cover;
          }
        }
        if (cover) {
          // Usar setLibrary com callback para não perder atualizações concorrentes
          setLibrary(prev => {
            if (!prev[id]) return prev;
            const next = { ...prev, [id]: { ...prev[id], cover } };
            // Persistir no Supabase em background
            if (user) supa.upsertLibraryItem(user.id, id, next[id]).catch(() => {});
            return next;
          });
        }
      } catch { /* silent */ }
    };

    // Processar em lotes
    for (let i = 0; i < needsCover.length; i += 3) {
      const batch = needsCover.slice(i, i + 3);
      await Promise.all(batch.map(({ id, title, type }) => enrichCover(id, title, type)));
      if (i + 3 < needsCover.length) await new Promise(r => setTimeout(r, 400)); // throttle
    }

    if (needsCover.length > 0) showNotif(`Capas atualizadas ✓`, "#10b981");
  };

  // Letterboxd: o CSV só traz título/ano/nota, por isso cada filme é ligado ao TMDB (capa, sinopse, elenco…) antes de entrar na biblioteca
  const lbSearch = (title) => searchTMDB(title, "filmes", tmdbKey, workerUrl).then(r => r || []);
  const importLetterboxd = async (lbItems) => {
    showNotif(lang === "en" ? `Letterboxd: linking ${lbItems.length} films to TMDB…` : `Letterboxd: a ligar ${lbItems.length} filmes ao TMDB…`, "#00e054");
    const { items: resolved, missed } = await resolveLetterboxd(lbItems, { search: lbSearch });
    const lib = { ...(libraryRef.current || library) };
    let added = 0, updated = 0;
    const existingByTitle = {};
    Object.values(lib).forEach(e => { const n = (e.title||'').toLowerCase().trim(); if (n) existingByTitle[n] = e.id; });
    resolved.forEach(item => {
      const found = findLibraryEntry(lib, item.id, item.type);
      const existingId = found?.key || existingByTitle[(item.title || "").toLowerCase().trim()];
      if (existingId && lib[existingId]) {
        const ex = lib[existingId];
        // Reimportar o diary.csv corrige a data dos filmes que já vieram do Letterboxd (antes entravam com o dia do registo); datas que mexeste à mão ficam
        const fromLb = ex.importedFrom === 'letterboxd' || ex.source === 'Letterboxd' || isLetterboxdStub(ex);
        lib[existingId] = { ...ex, userStatus: 'completo', userRating: item.userRating || ex.userRating, ...(item.addedAt && (fromLb || !ex.addedAt) ? { addedAt: item.addedAt } : {}) };
        updated++;
      } else {
        lib[item.id] = { ...item };
        added++;
      }
    });
    saveLibrary(lib);
    showNotif(`Letterboxd: ${added} filmes adicionados, ${updated} atualizados${missed ? `, ${missed} sem ligação ao TMDB` : ""} ✓`, "#00e054");
  };

  // Repara filmes já importados do Letterboxd (ids «lb-…» sem capa nem detalhes): liga-os ao TMDB e mantém estado, nota, data e notas
  const repairLetterboxd = async () => {
    const cur = libraryRef.current || library;
    const stubs = Object.values(cur).filter(isLetterboxdStub);
    if (!stubs.length) { showNotif(lang === "en" ? "No films to repair ✓" : "Não há filmes por reparar ✓", accent); return; }
    showNotif(lang === "en" ? `Linking ${stubs.length} films to TMDB…` : `A ligar ${stubs.length} filmes ao TMDB…`, "#00e054");
    const { items: res, missed } = await resolveLetterboxd(stubs, { search: lbSearch });
    const lib = { ...(libraryRef.current || cur) };
    let fixed = 0;
    res.forEach((r, i) => {
      const old = stubs[i];
      if (!r || r.id === old.id || !lib[old.id]) return;
      const ex = lib[r.id];
      delete lib[old.id];
      lib[r.id] = ex ? { ...ex, userRating: ex.userRating || old.userRating, userStatus: ex.userStatus || old.userStatus } : { ...lib[old.id], ...r };
      fixed++;
    });
    saveLibrary(lib);
    showNotif(`${lang === "en" ? "Repaired" : "Reparados"}: ${fixed}${missed ? ` · ${missed} ${lang === "en" ? "not found on TMDB" : "sem correspondência no TMDB"}` : ""} ✓`, "#00e054");
  };

  // AniList: grava o que a pré-visualização aprovou. Os itens já vêm no formato da pesquisa (ids al-anime-N / al-manga-N), por isso
  // ficam ligados às APIs (banner, descrição, personagens). Sem data de conclusão → sem addedAt (fora do Diário, nunca "hoje").
  const importAniList = (alItems, { withDates = true, withRatings = true, skipExisting = true, username = "", source = "anilist" } = {}) => {
    const before = libraryRef.current || library;
    const lib = { ...before };
    let added = 0, updated = 0;
    alItems.forEach(item => {
      const { addedAt, ...rest } = item;
      const date = withDates && addedAt ? { addedAt } : {};
      const existing = findLibraryEntry(lib, item.id, item.type);
      if (existing?.key) {
        if (skipExisting) return;
        lib[existing.key] = { ...existing.item, userStatus: item.userStatus, userRating: (withRatings && item.userRating) || existing.item.userRating || 0, ...date };
        updated++;
      } else {
        lib[item.id] = { ...rest, userRating: withRatings ? (item.userRating || 0) : 0, ...date, importedFrom: `${source}:${username}`, importedAt: Date.now() }; // marca o lote (permite desfazer/limpar mais tarde)
        added++;
      }
    });
    saveLibrary(lib);
    showNotif(`${source === "mal" ? "MyAnimeList" : "AniList"}: ${added} adicionados${updated ? `, ${updated} atualizados` : ""} ✓`, source === "mal" ? "#2e51a2" : "#2563eb", { label: lang === "en" ? "Undo" : "Desfazer", onClick: () => saveLibrary(before) });
  };

  // Notas: itens já resolvidos pela pesquisa (ids das APIs → ligados). Sem data de conclusão: fora do Diário.
  const importNotes = (nItems) => {
    const before = libraryRef.current || library;
    const lib = { ...before };
    let added = 0, had = 0;
    nItems.forEach(item => {
      const n = normalizeMediaItem(item);
      const canon = normalizeMediaId(n.id, n.type);
      if (findLibraryEntry(lib, canon, n.type)) { had++; return; }
      lib[canon] = { ...n, id: canon, importedFrom: "notas", importedAt: Date.now() };
      added++;
    });
    saveLibrary(lib);
    showNotif((lang === "en" ? `Notes: ${added} added${had ? `, ${had} already yours` : ""} ✓` : `Notas: ${added} adicionados${had ? `, ${had} já tinhas` : ""} ✓`), "#ea580c", { label: lang === "en" ? "Undo" : "Desfazer", onClick: () => saveLibrary(before) });
  };

  // Goodreads: livros já ligados ao Google Books (ids gb-…). Só "completo" com data de leitura leva addedAt (entra no Diário).
  const importGoodreads = (gItems) => {
    const before = libraryRef.current || library;
    const lib = { ...before };
    let added = 0, had = 0;
    gItems.forEach(item => {
      const n = normalizeMediaItem(item);
      const canon = normalizeMediaId(n.id, n.type);
      if (findLibraryEntry(lib, canon, n.type)) { had++; return; }
      lib[canon] = { ...n, id: canon, importedFrom: "goodreads", importedAt: Date.now() };
      added++;
    });
    saveLibrary(lib);
    showNotif((lang === "en" ? `Goodreads: ${added} added${had ? `, ${had} already yours` : ""} ✓` : `Goodreads: ${added} adicionados${had ? `, ${had} já tinhas` : ""} ✓`), "#7c5a3a", { label: lang === "en" ? "Undo" : "Desfazer", onClick: () => saveLibrary(before) });
  };

  const importMihon = async (items) => {
    const lib = { ...library };
    let added = 0, updated = 0, skipped = 0;

    // Build title lookup for existing library items (normalize to lowercase)
    const existingByTitle = {};
    Object.values(lib).forEach(entry => {
      const norm = (entry.title || '').toLowerCase().trim();
      if (norm) existingByTitle[norm] = entry.id;
    });

    const coversMissing = [];

    items.forEach(item => {
      const norm = item.title.toLowerCase().trim();
      const existingId = existingByTitle[norm];

      if (lib[item.id]) {
        // Exact ID match — update progress only
        lib[item.id] = { ...lib[item.id], userStatus: item.userStatus, lastChapter: item.lastChapter, chaptersRead: item.chaptersRead, totalChapters: item.totalChapters };
        updated++;
      } else if (existingId) {
        // Title match — update progress on existing entry, don't create duplicate
        lib[existingId] = { ...lib[existingId], userStatus: item.userStatus, lastChapter: item.lastChapter, chaptersRead: item.chaptersRead, totalChapters: item.totalChapters };
        updated++;
      } else {
        // New entry
        lib[item.id] = { ...item, userRating: 0, addedAt: Date.now() };
        added++;
        if (!item.thumbnailUrl || item.thumbnailUrl.includes('mangadex.org/covers')) {
          coversMissing.push(item);
        }
      }
    });

    saveLibrary(lib);
    showNotif(`Mihon: ${added} adicionados, ${updated} atualizados${skipped ? `, ${skipped} ignorados` : ''} ✓`, "#10b981");

    // Fetch missing covers from AniList
    if (!coversMissing.length) return;
    showNotif(`A buscar capas para ${coversMissing.length} mangas...`, accent);

    const chunkSize = 10;
    const updatedLib = { ...lib };
    for (let i = 0; i < coversMissing.length; i += chunkSize) {
      const chunk = coversMissing.slice(i, i + chunkSize);
      const queryParts = chunk.map((item, idx) => `
        m${idx}: Media(search: ${JSON.stringify(item.title)}, type: MANGA, sort: SEARCH_MATCH) {
          id coverImage { large medium } title { romaji english }
        }`).join('\n');
      try {
        const wUrlMihon = (workerUrl || "https://trackall-proxy.mcmeskajr.workers.dev").replace(/\/$/, "");
        const data = await fetchAniListSafe(["https://graphql.anilist.co", `${wUrlMihon}/anilist`], JSON.stringify({ query: `query { ${queryParts} }` }));
        if (data?.data) {
          chunk.forEach((item, idx) => {
            const result = data.data[`m${idx}`];
            if (result?.coverImage) {
              const cover = result.coverImage.large || result.coverImage.medium;
              if (cover && updatedLib[item.id]) {
                updatedLib[item.id] = { ...updatedLib[item.id], cover, thumbnailUrl: cover };
              }
            }
          });
        }
      } catch {}
      if (i + chunkSize < coversMissing.length) await new Promise(r => setTimeout(r, 500));
    }
    saveLibrary(updatedLib);
    showNotif(`Capas atualizadas ✓`, "#10b981");
  };
  const removeFromLibrary = (id) => {
   const matched = findLibraryEntry(library, id);
   if (!matched) return;
   const lib = { ...library };
   delete lib[matched.key];
   saveLibrary(lib);
   const removed = { key: matched.key, item: matched.item };
   showNotif(lang === "en" ? "Removed from library" : "Removido da biblioteca", "#ef4444", {
     label: lang === "en" ? "Undo" : "Desfazer",
     onClick: () => {
       if (libraryRef.current[removed.key]) return;
       saveLibrary({ ...libraryRef.current, [removed.key]: removed.item });
       showNotif(lang === "en" ? "Restored ✓" : "Reposto ✓", "#10b981");
     },
   });

  };
  const updateDuration = useCallback((id, type, dur) => {
    if (!dur.episodes && !dur.chapters && !dur.runtime) return;
    const matched = findLibraryEntry(libraryRef.current, id, type);
    if (!matched) return;
    // Só actualiza se faltar algum campo
    if (matched.item.episodes || matched.item.chapters || matched.item.runtime) return;
    const canonicalId = normalizeMediaId(id, type);
    const next = { ...libraryRef.current };
    if (matched.key !== canonicalId) delete next[matched.key];
    next[canonicalId] = { ...matched.item, id: canonicalId, episodes: dur.episodes || matched.item.episodes, chapters: dur.chapters || matched.item.chapters, runtime: dur.runtime || matched.item.runtime };
    saveLibrary(next);
  }, [library]);

  // Guarda os géneros e as keywords que o detalhe descobriu (só se faltarem), para as tags passarem a encontrar este item na Biblioteca
  const updateTags = useCallback((id, type, tags) => {
    const matched = findLibraryEntry(libraryRef.current, id, type);
    if (!matched) return;
    const genres = Array.isArray(tags?.genres) ? tags.genres.filter(Boolean) : [];
    const keywords = Array.isArray(tags?.keywords) ? tags.keywords.filter(Boolean) : [];
    const needG = genres.length > 0 && !(matched.item.genres?.length > 0);
    const needK = keywords.length > 0 && !(matched.item.keywords?.length > 0);
    if (!needG && !needK) return;
    const canonicalId = normalizeMediaId(id, type);
    const next = { ...libraryRef.current };
    if (matched.key !== canonicalId) delete next[matched.key];
    next[canonicalId] = { ...matched.item, id: canonicalId, ...(needG ? { genres } : {}), ...(needK ? { keywords } : {}) };
    saveLibrary(next);
  }, [library]);

  // shared: o texto é uma review visível aos amigos (guardada no item); senão é a nota privada
  const updateNote = useCallback((id, note, shared = false) => {
    const matched = findLibraryEntry(libraryRef.current, id);
    if (!matched) return;
    const canonicalId = normalizeMediaId(id, matched.item.type);
    const next = { ...libraryRef.current };
    if (matched.key !== canonicalId) delete next[matched.key];
    next[canonicalId] = { ...applyNote(matched.item, note, shared), id: canonicalId };
    saveLibrary(next);
  }, [library]);

  const updateStatus = useCallback((id, status) => {
    const matched = findLibraryEntry(libraryRef.current, id);
    if (!matched) return;
    const canonicalId = normalizeMediaId(id, matched.item?.type);
    const update = { ...matched.item, id: canonicalId, userStatus: status };
    // Atualizar addedAt quando muda para completo — para o diário mostrar a data correta
    if (status === "completo") {
      update.addedAt = Date.now();
      if (!update.completedAt) update.completedAt = Date.now();
    }
    const next = { ...libraryRef.current };
    if (matched.key !== canonicalId) delete next[matched.key];
    next[canonicalId] = update;
    saveLibrary(next);
    const prevEntry = { key: matched.key, item: matched.item };
    showNotif(useT("statusUpdated"), accent, {
      label: lang === "en" ? "Undo" : "Desfazer",
      onClick: () => {
        const cur = { ...libraryRef.current };
        delete cur[canonicalId];
        cur[prevEntry.key] = prevEntry.item;
        saveLibrary(cur);
        showNotif(lang === "en" ? "Restored ✓" : "Reposto ✓", "#10b981");
      },
    });
    if (navigator.vibrate) navigator.vibrate(30);
  }, [library, accent]);

  // Data de conclusão (addedAt). at = null → «Sem data»: tira a data (nunca põe a de hoje sozinho).
  const updateDate = useCallback((id, at) => {
    const matched = findLibraryEntry(libraryRef.current, id);
    if (!matched) return;
    const canonicalId = normalizeMediaId(id, matched.item?.type);
    const { addedAt: _old, ...rest } = matched.item;
    const update = at ? { ...rest, id: canonicalId, addedAt: at, completedAt: matched.item.completedAt || at } : { ...rest, id: canonicalId };
    const next = { ...libraryRef.current };
    if (matched.key !== canonicalId) delete next[matched.key];
    next[canonicalId] = update;
    saveLibrary(next);
    showNotif(at ? (lang === "en" ? "Date saved" : "Data guardada") : (lang === "en" ? "Date removed" : "Data removida"), accent);
  }, [library, accent, lang]);

  // Log Rápido → «Registar»: grava tudo de uma vez (estado, data, nota, nota pessoal, «já vi antes») e deixa «Desfazer»
  const saveLog = (pending, ex) => {
    const normalized = normalizeMediaItem(pending);
    const matched = findLibraryEntry(libraryRef.current, normalized.id, normalized.type);
    const canonicalId = normalizeMediaId(normalized.id, normalized.type);
    const prev = matched ? { key: matched.key, item: matched.item } : null;
    const next = { ...libraryRef.current };
    if (matched?.key && matched.key !== canonicalId) delete next[matched.key];
    const base = matched?.item || { ...normalized, userRating: 0 };
    let upd;
    if (ex.again && matched) {
      upd = { ...addRevision(base, { at: ex.at || Date.now(), rating: ex.rating }), id: canonicalId, userStatus: "completo" };
    } else {
      const { addedAt: baseAdded, ...rest } = base;
      upd = { ...rest, id: canonicalId, userStatus: ex.status, ...(ex.rating > 0 ? { userRating: ex.rating } : {}) };
      if (ex.status === "completo") {
        if (ex.at === undefined) { if (baseAdded) upd.addedAt = baseAdded; }
        else if (ex.at) { upd.addedAt = ex.at; upd.completedAt = base.completedAt || ex.at; } // at = null → «Sem data»
      } else {
        upd.addedAt = baseAdded || Date.now();
      }
    }
    const noteTxt = (ex.note || "").trim();
    const prevShared = !!String(base.review || "").trim();
    if (noteTxt !== (base.review || base.userNote || "").trim() || !!ex.shared !== prevShared) upd = applyNote(upd, noteTxt, !!ex.shared);
    next[canonicalId] = upd;
    saveLibrary(next);
    showNotif(`"${(pending.title || "Item").slice(0, 24)}" ✓${upd.userRating > 0 && ex.rating > 0 ? `  ★ ${ex.rating}` : ""}`, accent, {
      label: lang === "en" ? "Undo" : "Desfazer",
      onClick: () => {
        const cur = { ...libraryRef.current };
        delete cur[canonicalId];
        if (prev) cur[prev.key] = prev.item;
        saveLibrary(cur);
        showNotif(lang === "en" ? "Undone ✓" : "Desfeito ✓", "#10b981");
      },
    });
    if (navigator.vibrate) navigator.vibrate(30);
    if (ex.favorite) toggleFavorite(upd);
    if (ex.hof) toggleHallOfFame(upd);
  };

  // «Completar outra vez»: acrescenta uma revisão (data + nota desta vez); não mexe na entrada original
  const addRewatch = useCallback((id, { at, rating } = {}) => {
    const matched = findLibraryEntry(libraryRef.current, id);
    if (!matched) return;
    const canonicalId = normalizeMediaId(id, matched.item?.type);
    const next = { ...libraryRef.current };
    if (matched.key !== canonicalId) delete next[matched.key];
    next[canonicalId] = { ...addRevision(matched.item, { at, rating }), id: canonicalId, userStatus: "completo" };
    saveLibrary(next);
    showNotif(lang === "en" ? "Completed again ✓" : "Completo outra vez ✓", accent);
    if (navigator.vibrate) navigator.vibrate(30);
  }, [library, accent, lang]);

  // Remove só uma entrada de «Completar outra vez» (a n.ª revisão); o item fica na biblioteca
  const removeRewatch = useCallback((id, index) => {
    const matched = findLibraryEntry(libraryRef.current, id);
    if (!matched) return;
    const canonicalId = normalizeMediaId(id, matched.item?.type);
    const next = { ...libraryRef.current };
    if (matched.key !== canonicalId) delete next[matched.key];
    next[canonicalId] = { ...removeRevision(matched.item, index), id: canonicalId };
    saveLibrary(next);
    showNotif(lang === "en" ? "Entry removed" : "Entrada removida", accent);
  }, [library, accent, lang]);

  const updateLastChapter = useCallback((id, chapter) => {
    const matched = findLibraryEntry(libraryRef.current, id);
    if (!matched || !chapter) return;
    const canonicalId = normalizeMediaId(id, matched.item?.type);
    const next = { ...libraryRef.current };
    if (matched.key !== canonicalId) delete next[matched.key];
    next[canonicalId] = { ...matched.item, id: canonicalId, lastChapter: chapter, ...(chapterNumber(chapter) > 0 ? { chaptersRead: chapterNumber(chapter) } : {}) };
    saveLibrary(next);
    showNotif(`${lang === "en" ? "Chapter" : "Capítulo"}: ${chapter} ✓`, accent);
  }, [library, accent]);
  const updateRating = (id, rating) => {
   const matched = findLibraryEntry(libraryRef.current, id);
   if (!matched) return;
   const canonicalId = normalizeMediaId(id, matched.item?.type);
   const next = { ...libraryRef.current };
   if (matched.key !== canonicalId) delete next[matched.key];
   next[canonicalId] = { ...matched.item, id: canonicalId, userRating: rating };
   saveLibrary(next);
   showNotif(rating > 0 ? `${rating} ★` : useT("ratingRemoved"), "#f59e0b");

  };
  const updateCover = async (id, url) => {
   const matched = findLibraryEntry(library, id);
   if (!matched) return;
    const canonicalId = normalizeMediaId(id, matched.item?.type);
    const next = { ...library };
    if (matched.key !== canonicalId) delete next[matched.key];
    next[canonicalId] = { ...matched.item, id: canonicalId, customCover: url };
    saveLibrary(next);
    // Sincronizar cover nos favoritos se este item estiver lá
    const inFavs = favorites.some(f => f.id === id || f.id === matched.key || f.id === canonicalId);
    if (inFavs) {
      const newFavs = favorites.map(f => (f.id === id || f.id === matched.key || f.id === canonicalId) ? { ...f, id: canonicalId, customCover: url } : f);
      setFavorites(newFavs);
      if (user) try { await supa.updateFavorites(user.id, newFavs); } catch {}
    }
    const currentHall = Array.isArray(profile?.hallOfFame) ? profile.hallOfFame : [];
    const inHall = currentHall.some(f => f.id === id || f.id === matched.key || f.id === canonicalId);
    if (inHall) {
      const newHall = currentHall.map(f => (f.id === id || f.id === matched.key || f.id === canonicalId) ? { ...f, id: canonicalId, customCover: url } : f);
      setProfile(prev => ({ ...prev, hallOfFame: newHall }));
      await persistHall(newHall, undefined);
    }
    showNotif(useT("coverUpdated"), accent);
  };

  const toggleFavorite = async (item) => {
    const normalizedItem = normalizeMediaItem(item);
    const favoriteIds = new Set(mediaIdCandidates(normalizedItem.id, normalizedItem.type));
    const exists = favorites.some(f => favoriteIds.has(f.id));
    let newFavs;
    if (exists) {
      newFavs = favorites.filter(f => !favoriteIds.has(f.id));
      showNotif("Removido dos favoritos", "#8b949e");
    } else {
      // O Hall of Fame e os favoritos não se repetem: o que está no Hall of Fame não entra nos favoritos
      const hallNow = hallRef.current.loaded ? hallRef.current.hall : (Array.isArray(profile?.hallOfFame) ? profile.hallOfFame : []);
      if (hallNow.some(h => favoriteIds.has(h.id))) {
        showNotif(lang === "en" ? "Already in your Hall of Fame, so it can't also be a favorite" : "Já está no Hall of Fame, por isso não pode ser também favorito", "#fbbf24");
        return;
      }
      const sameType = favorites.filter(f => f.type === normalizedItem.type).length;
      if (sameType >= MAX_FAVORITES_PER_TYPE) {
        const t = MEDIA_TYPES.find(x => x.id === normalizedItem.type);
        showNotif(lang === "en" ? `You already have ${MAX_FAVORITES_PER_TYPE} favorites for ${t ? mediaLabel(t, lang) : "this type"}. Remove one to add this.` : `Já tens ${MAX_FAVORITES_PER_TYPE} favoritos de ${t ? mediaLabel(t, lang) : "este tipo"}. Remove um para adicionar este.`, "#ef4444");
        return;
      }
      const libItem = getLibraryMatch(normalizedItem.id, normalizedItem.type)?.item;
      newFavs = [...favorites, { id: normalizedItem.id, title: normalizedItem.title, cover: normalizedItem.cover, customCover: libItem?.customCover || normalizedItem.customCover || "", type: normalizedItem.type }];
      showNotif(useT("addedToFavorites"), "#f59e0b");
      if (navigator.vibrate) navigator.vibrate(50);
    }
    setFavorites(newFavs);
    if (user) try { await supa.updateFavorites(user.id, newFavs); } catch {}
  };

  // Mudar de separador pelas barras de navegação fecha o detalhe aberto e qualquer ecrã por cima (ex.: lista de uma pilha de favoritos)
  const goTab = (id) => {
    setSelectedItem(null);
    try { window.dispatchEvent(new Event("trackall:nav")); } catch {}
    setView(id);
  };

  const doSearch = useCallback(async (q, type) => {
    if (!q.trim()) return;
    const mySeq = ++searchSeqRef.current;
    const qNorm = q.trim().toLowerCase();
    const isNewQuery = qNorm !== searchQueryRef.current;
    searchQueryRef.current = qNorm;
    setIsSearching(true); setSearchError(""); setView("search");
    if (isNewQuery) { setSearchResultsByType({}); setSearchMoreByType({}); searchPagesRef.current = {}; }
    try {
      if (type === "all") {
        const [anime, manga, manhwa, lightnovels, livros, filmes, series, jogos, visualnovels, comics] = await Promise.allSettled([
          smartSearch(q, "anime", { tmdb: tmdbKey, workerUrl }),
          smartSearch(q, "manga", { tmdb: tmdbKey, workerUrl }),
          smartSearch(q, "manhwa", { tmdb: tmdbKey, workerUrl }),
          smartSearch(q, "lightnovels", { tmdb: tmdbKey, workerUrl }),
          smartSearch(q, "livros", { tmdb: tmdbKey, workerUrl }),
          smartSearch(q, "filmes", { tmdb: tmdbKey, workerUrl }),
          smartSearch(q, "series", { tmdb: tmdbKey, workerUrl }),
          smartSearch(q, "jogos", { tmdb: tmdbKey, workerUrl }),
          smartSearch(q, "visualnovels", { tmdb: tmdbKey, workerUrl }),
          smartSearch(q, "comics", { tmdb: tmdbKey, workerUrl }),
        ]);
        const byType = {
          anime: anime.status === "fulfilled" ? anime.value || [] : [],
          manga: manga.status === "fulfilled" ? manga.value || [] : [],
          manhwa: manhwa.status === "fulfilled" ? manhwa.value || [] : [],
          lightnovels: lightnovels.status === "fulfilled" ? lightnovels.value || [] : [],
          livros: livros.status === "fulfilled" ? livros.value || [] : [],
          filmes: filmes.status === "fulfilled" ? filmes.value || [] : [],
          series: series.status === "fulfilled" ? series.value || [] : [],
          jogos: jogos.status === "fulfilled" ? jogos.value || [] : [],
          visualnovels: visualnovels.status === "fulfilled" ? visualnovels.value || [] : [],
          comics: comics.status === "fulfilled" ? comics.value || [] : [],
        };
        // Ignorar se entretanto já foi disparada outra pesquisa mais recente
        if (searchSeqRef.current !== mySeq) return;
        setSearchResultsByType(byType);
        searchPagesRef.current = Object.fromEntries(Object.keys(byType).map(k => [k, 1]));
        setSearchMoreByType(Object.fromEntries(Object.entries(byType).map(([k, v]) => [k, SEARCH_PAGED_TYPES.includes(k) && v.length >= 20])));
      } else {
        // Limpar cache para garantir resultados frescos ao trocar de tipo
        const ck = cacheKey(q, type);
        CACHE.delete(ck);
        const typeResults = (await smartSearch(q, type, { tmdb: tmdbKey, workerUrl })) || [];
        // Ignorar se entretanto já foi disparada outra pesquisa mais recente
        // (ex: trocaste de separador antes desta responder) — nunca apagar
        // os resultados já obtidos para os outros tipos.
        if (searchSeqRef.current !== mySeq) return;
        setSearchResultsByType(prev => ({ ...prev, [type]: typeResults }));
        searchPagesRef.current[type] = 1;
        setSearchMoreByType(prev => ({ ...prev, [type]: SEARCH_PAGED_TYPES.includes(type) && typeResults.length >= 20 }));
      }
      // Guardar no histórico
      if (q.trim()) {
        setSearchHistory(prev => {
          const next = [q.trim(), ...prev.filter(h => h.toLowerCase() !== q.trim().toLowerCase())].slice(0, 8);
          try { localStorage.setItem("trackall_search_history", JSON.stringify(next)); } catch {}
          return next;
        });
      }
    } catch (e) {
      if (searchSeqRef.current === mySeq) setSearchError(lang === "en" ? "Search failed. Check your internet connection." : "Erro ao pesquisar. Verifica a tua ligação à internet.");
    } finally {
      if (searchSeqRef.current === mySeq) setIsSearching(false);
    }
  }, [tmdbKey, workerUrl]);

  // «Carregar mais» na Pesquisa: pede a página seguinte (de um tipo, ou de todos os que ainda têm mais no separador «All»)
  const loadMoreSearch = useCallback(async (tab) => {
    const q = searchQueryRef.current;
    if (!q || loadingMore) return;
    const types = (tab === "all" ? Object.keys(searchMoreByType) : [tab]).filter(t => searchMoreByType[t]);
    if (!types.length) return;
    const mySeq = searchSeqRef.current;
    setLoadingMore(true);
    try {
      const pages = await Promise.all(types.map(async (t) => {
        const next = (searchPagesRef.current[t] || 1) + 1;
        return [t, next, await searchPage(q, t, { tmdb: tmdbKey, workerUrl }, next)];
      }));
      if (searchSeqRef.current !== mySeq) return;
      const fresh = {}; const more = {};
      setSearchResultsByType(prev => {
        const out = { ...prev };
        for (const [t, next, list] of pages) {
          const have = new Set((prev[t] || []).map(i => i.id));
          const add = list.filter(i => !have.has(i.id));
          fresh[t] = add.length;
          out[t] = [...(prev[t] || []), ...add];
        }
        return out;
      });
      for (const [t, next, list] of pages) { searchPagesRef.current[t] = next; more[t] = list.length >= 20; }
      setSearchMoreByType(prev => ({ ...prev, ...more }));
    } finally {
      setLoadingMore(false);
    }
  }, [tmdbKey, workerUrl, searchMoreByType, loadingMore]);

  // Clicar no nome de um autor (no detalhe de um livro) pesquisa os livros dele
  useEffect(() => {
    const onAuthor = (e) => {
      const name = String(e.detail || "").trim();
      if (!name) return;
      setSelectedItem(null);
      setActiveTab("livros");
      const q = `autor: ${name}`;
      setSearchQuery(q);
      doSearch(q, "livros");
    };
    window.addEventListener("trackall:search-author", onAuthor);
    return () => window.removeEventListener("trackall:search-author", onAuthor);
  }, [doSearch]);

  // Log quick-add search — respects quickSearchType filter
  const doLogSearch = useCallback(async (q) => {
    if (!q.trim()) { setLogResults([]); return; }
    setLogSearching(true);
    try {
      let results = [];
      if (quickSearchType) {
        results = await smartSearch(q, quickSearchType, { tmdb: tmdbKey, workerUrl });
      } else {
        const [anime, manga, filmes, series] = await Promise.allSettled([
          smartSearch(q, "anime", { tmdb: tmdbKey, workerUrl }),
          smartSearch(q, "manga", { tmdb: tmdbKey, workerUrl }),
          smartSearch(q, "filmes", { tmdb: tmdbKey, workerUrl }),
          smartSearch(q, "series", { tmdb: tmdbKey, workerUrl }),
        ]);
        const all = [...(anime.value||[]), ...(manga.value||[]), ...(filmes.value||[]), ...(series.value||[])];
        const seen = new Set();
        results = all.filter(i => { if (seen.has(i.id)) return false; seen.add(i.id); return true; });
      }
      setLogResults(results.slice(0, 8));
    } catch (err) {
      console.error('[QuickLog] Erro na pesquisa:', err);
      setLogResults([]);
    }
    setLogSearching(false);
  }, [tmdbKey, workerUrl, quickSearchType]);

  useEffect(() => {
    if (logOpen) setTimeout(() => logInputRef.current?.focus(), 80);
    else { setLogQuery(""); setLogResults([]); }
  }, [logOpen]);

  useEffect(() => {
    const t = setTimeout(() => { if (logQuery) doLogSearch(logQuery); else setLogResults([]); }, 600);
    return () => clearTimeout(t);
  }, [logQuery, quickSearchType]);

  const items = useMemo(() => {
    if (demoMode) return Object.values(DEMO_LIBRARY);
    return Object.values(library);
  }, [library, demoMode]);

  const activeProfile = demoMode ? DEMO_PROFILE : profile;
  const activeFavorites = demoMode ? DEMO_PROFILE.favorites : (Array.isArray(favorites) ? favorites : []);

  const stats = useMemo(() => ({
    assistindo: items.filter((i) => i.userStatus === "assistindo").length,
    completo: items.filter((i) => i.userStatus === "completo").length,
    planejado: items.filter((i) => i.userStatus === "planejado").length,
  }), [items]);

  const filteredLib = useMemo(() => items.filter((i) => {
    if (filterStatus !== "all" && i.userStatus !== filterStatus) return false;
    if (activeTab !== "all" && i.type !== activeTab) return false;
    if (filterRating === "rated" ? !(i.userRating > 0) : (filterRating !== null && i.userRating !== filterRating)) return false;
    if (filterMinRating > 0 && !(i.userRating >= filterMinRating)) return false;
    if (filterGenre && !(Array.isArray(i.genres) && i.genres.includes(filterGenre))) return false;
    if (libSearch.trim()) {
      const q = libSearch.toLowerCase().trim(); // procura no título e também nos géneros (as tags do detalhe)
      const hit = (arr) => Array.isArray(arr) && arr.some((g) => String(g).toLowerCase().includes(q));
      if (!i.title?.toLowerCase().includes(q) && !hit(i.genres) && !hit(i.keywords)) return false;
    }
    return true;
  }), [items, filterStatus, activeTab, libSearch, filterRating, filterMinRating, filterGenre]);

  // Estatísticas do perfil → abre a Biblioteca já filtrada
  const openLibraryFiltered = ({ type, status, rating, sort } = {}) => {
    setActiveTab(type || "all");
    setFilterStatus(status || "all");
    setFilterRating(rating ?? null);
    setFilterMinRating(0);
    setFilterGenre(null);
    setLibSearch("");
    if (sort) setLibSort(sort);
    setView("library");
  };

  const sortedLib = useMemo(() => {
    const arr = [...filteredLib];
    if (libSort === "title") return arr.sort((a,b) => (a.title||"").localeCompare(b.title||""));
    if (libSort === "rating") return arr.sort((a,b) => (b.userRating||0) - (a.userRating||0));
    return arr.sort((a,b) => (b.addedAt||0) - (a.addedAt||0));
  }, [filteredLib, libSort]);

  const accentRgb = useMemo(() => `${parseInt(accent.slice(1, 3), 16)},${parseInt(accent.slice(3, 5), 16)},${parseInt(accent.slice(5, 7), 16)}`, [accent]);

  // Stat colors pré-calculados — evita accentShade() em cada render
  const homeStatColors = useMemo(() => ({
    assistindo: accentShade(accent, 0),
    completo:   accentShade(accent, 15),
    pausa:      accentShade(accent, 30),
    largado:    accentShade(accent, -20),
    planejado:  accentShade(accent, 45),
  }), [accent]);

  const homeDashboard = useMemo(() => {
    const plannedStatuses = new Set(["planejado", "planeado"]);
    const pausedStatuses = new Set(["pausado", "pausa"]);
    const watchTypes = new Set(["anime", "filmes", "series"]);
    const actionable = items.filter(i => i && i.userStatus !== "completo" && i.userStatus !== "largado" && i.userStatus !== "dropado");
    const withPriority = (list, extra = () => 0) => [...list].sort((a, b) => {
      const aScore = ((a.userRating || 0) * 20) + (a.score || 0) + extra(a);
      const bScore = ((b.userRating || 0) * 20) + (b.score || 0) + extra(b);
      if (bScore !== aScore) return bScore - aScore;
      return (b.addedAt || 0) - (a.addedAt || 0);
    });

    const inProgress = withPriority(actionable.filter(i => i.userStatus === "assistindo"), () => 30);
    const paused = withPriority(actionable.filter(i => pausedStatuses.has(i.userStatus)), () => 12);
    const planned = withPriority(actionable.filter(i => plannedStatuses.has(i.userStatus)), () => 4);
    const today = new Date();
    const daySeed = today.getFullYear() * 10000 + (today.getMonth() + 1) * 100 + today.getDate();
    const seededPick = (arr, offset = 0) => arr.length ? arr[(daySeed + offset) % arr.length] : null;

    const currentFocus = inProgress[0] || paused[0] || planned[0] || null;

    // Forgotten: mais antigo no Planejo, excluindo currentFocus
    const oldestPlanned = [...planned]
      .filter(i => i.id !== currentFocus?.id)
      .sort((a, b) => (a.addedAt || 0) - (b.addedAt || 0));
    const forgottenPlanned = seededPick(oldestPlanned.slice(0, Math.min(8, oldestPlanned.length)), 1) || oldestPlanned[0] || null;

    // Worth Returning: pausados, excluindo currentFocus
    const pausedFiltered = paused.filter(i => i.id !== currentFocus?.id);
    const worthReturning = seededPick(pausedFiltered, 2) || pausedFiltered[0] || null;

    // Best for Today: candidatos excluindo currentFocus, forgotten e worthReturning
    // Com diversidade de tipos — não repetir o mesmo tipo que currentFocus
    const excludeIds = new Set([currentFocus?.id, forgottenPlanned?.id, worthReturning?.id].filter(Boolean));
    const bestCandidates = withPriority(actionable, (item) => {
      if (item.userStatus === "assistindo") return 28;
      if (pausedStatuses.has(item.userStatus)) return 14;
      if (watchTypes.has(item.type)) return 6;
      return 0;
    }).filter(item => !excludeIds.has(item.id));

    const prime = 31;
    const seededPickPrime = (arr, offset = 0) => arr.length ? arr[Math.abs((daySeed * prime + offset * 17)) % arr.length] : null;

    // Diversidade: para cada slot, preferir tipo diferente dos slots já preenchidos
    const pickWithDiversity = (candidates, usedTypes, seed, offset) => {
      if (!candidates.length) return null;
      // Primeiro tentar tipo não usado
      const fresh = candidates.filter(i => !usedTypes.has(i.type));
      if (fresh.length > 0) return seededPickPrime(fresh.slice(0, Math.min(10, fresh.length)), offset);
      // Fallback: qualquer candidato
      return seededPickPrime(candidates.slice(0, Math.min(10, candidates.length)), offset);
    };

    const usedTypes = new Set([currentFocus?.type].filter(Boolean));

    // Best for Today — tipo diferente do currentFocus
    const bestForToday = pickWithDiversity(bestCandidates, usedTypes, daySeed, 0) || bestCandidates[0] || null;
    if (bestForToday) usedTypes.add(bestForToday.type);

    // Forgotten — tipo diferente dos anteriores, dos mais antigos no planejo
    const forgottenDiverse = oldestPlanned.filter(i => !usedTypes.has(i.type));
    const forgottenFinal = forgottenDiverse.length > 0
      ? (seededPickPrime(forgottenDiverse.slice(0, Math.min(8, forgottenDiverse.length)), 1) || forgottenDiverse[0])
      : forgottenPlanned;
    if (forgottenFinal) usedTypes.add(forgottenFinal.type);

    // Worth Returning — tipo diferente dos anteriores
    const returnDiverse = pausedFiltered.filter(i => !usedTypes.has(i.type));
    const worthReturningFinal = returnDiverse.length > 0
      ? (seededPickPrime(returnDiverse, 2) || returnDiverse[0])
      : worthReturning;

    const quickPicks = [];
    const pushPick = (slot, item) => {
      if (!item || quickPicks.some(p => p.item?.id === item.id)) return;
      quickPicks.push({ slot, item });
    };
    if (currentFocus) pushPick("focus", currentFocus);
    pushPick("today", bestForToday);
    pushPick("forgotten", forgottenFinal || forgottenPlanned);
    pushPick("return", worthReturningFinal || worthReturning);

    return {
      currentFocus,
      quickPicks: quickPicks.slice(0, 4),
    };
  }, [items]);

  // Loading screen
  if (recovery) return <ResetPasswordScreen accent={accent} lang={lang} />;

  if (authLoading) return <AppSkeleton accent={accent} />;

  // Servidor não respondeu: não mostra uma app vazia (parece que perdeste os dados)
  if (bootError && user) {
    const hardLogout = async () => {
      try { await Promise.race([supa.signOut(), new Promise(r => setTimeout(r, 3000))]); } catch {}
      try { Object.keys(localStorage).filter(k => k.startsWith("sb-")).forEach(k => localStorage.removeItem(k)); } catch {}
      window.location.reload();
    };
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24, background: "#0d1117", color: "#e6edf3", fontFamily: "'Outfit', 'Segoe UI', sans-serif" }}>
        <div style={{ maxWidth: 420, width: "100%", textAlign: "center", display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ fontSize: 34 }}>📡</div>
          <h2 style={{ fontSize: 22, fontWeight: 800 }}>{lang === "en" ? "Could not reach the server" : "Não consegui ligar ao servidor"}</h2>
          <p style={{ fontSize: 14, color: "#8b949e", lineHeight: 1.6 }}>{lang === "en" ? "Your data is safe, it just didn't load right now. It may be your connection or the service being unavailable. Try again in a moment." : "Os teus dados estão seguros, mas não chegaram agora. Pode ser a ligação ou o serviço estar indisponível. Tenta outra vez dentro de instantes."}</p>
          <button onClick={() => window.location.reload()} style={{ padding: "13px", borderRadius: 12, background: accent, border: "none", color: "#fff", fontWeight: 800, fontSize: 15, cursor: "pointer", fontFamily: "inherit" }}>Tentar novamente</button>
          <button onClick={hardLogout} style={{ padding: "11px", borderRadius: 12, background: "transparent", border: "1px solid rgba(255,255,255,0.14)", color: "#8b949e", fontWeight: 600, fontSize: 13, cursor: "pointer", fontFamily: "inherit" }}>{lang === "en" ? "Sign out and sign in again" : "Terminar sessão e entrar de novo"}</button>
        </div>
      </div>
    );
  }

  // Auth screen
  if (!user && !demoMode) {
    if (showLanding) return <Suspense fallback={<div style={{ minHeight: "100vh", background: "#0a0c10" }} />}><LandingPage accent={accent} onEnter={() => setShowLanding(false)} onDemo={() => { setDemoMode(true); setShowLanding(false); }} lang={lang} useT={useT} changeLang={changeLang} workerUrl={workerUrl} /></Suspense>;
    return <Suspense fallback={<div style={{ minHeight: "100vh", background: "#0a0c10" }} />}><AuthScreen onAuth={handleAuth} accent={accent} onBack={() => setShowLanding(true)} lang={lang} useT={useT} /></Suspense>;
  }

  // Which bg image to show based on device + separate setting
  const ownBgImage = bgSeparateDevices
    ? (isMobileDevice ? bgImageMobile : bgImage)
    : bgImage;
  // Ao ver o perfil de um amigo: no PC o wallpaper dele; no telemóvel só as cores (sem imagem, mais leve)
  const activeBgImage = friendTheme ? (isMobileDevice ? "" : (friendTheme.bgImage || "")) : ownBgImage;
  const activeOverlay = friendTheme ? (isMobileDevice ? "rgba(0,0,0,0)" : friendTheme.overlay) : bgOverlay;
  const activeBlur = friendTheme ? (isMobileDevice ? 0 : friendTheme.blur) : bgBlur;

  // Active bg color: mobile can have different color when bgSeparateDevices is on
  const ownBgColor = (bgSeparateDevices && isMobileDevice)
    ? (bgColorMobile || "#0d1117")  // mobile sem cor = noturno por defeito, nunca herda PC
    : bgColor;
  const activeBgColor = friendTheme ? friendTheme.bgColor : ownBgColor;

  // darkMode separado: PC usa bgColor, mobile usa bgColorMobile quando separado está ligado
  // Se bgSeparateDevices ligado e no mobile: usa bgColorMobile se tiver valor, senão mantém darkMode independente do PC
  const _colorDark = friendTheme ? isColorDark(friendTheme.bgColor) : (bgSeparateDevices && isMobileDevice)
    ? (bgColorMobile ? isColorDark(bgColorMobile) : true)  // mobile sem cor definida = noturno por defeito
    : darkMode;
  // Com wallpaper, o modo claro/escuro (texto e ícones) segue a luminância real da imagem já escurecida pela película
  const _imgLum = activeBgImage && bgLum.url === activeBgImage ? bgLum.lum : null;
  // «Garantir leitura»: com wallpaper (e película escura) o texto é claro e os painéis são vidro escuro, seja qual for a imagem
  const legibleActive = !friendTheme && !!legiblePanels && !!activeBgImage && !isLightOverlay(activeOverlay);
  const activeDarkMode = legibleActive ? true : (_imgLum != null ? isDarkLum(_imgLum * (1 - overlayAlpha(activeOverlay))) : _colorDark);
  const _lg = legibleTheme({ on: legibleActive, hasImage: !!activeBgImage, overlay: activeOverlay, panelBg: friendTheme ? friendTheme.panelBg : panelBg, panelOpacity: friendTheme ? friendTheme.panelOpacity : panelOpacity });
  const activePanelBg = _lg.panelBg;
  const activePanelOpacity = _lg.panelOpacity;
  // Modo claro/escuro DOS PAINÉIS: segue a cor real do painel (misturada com o fundo por baixo), não a do fundo da página.
  // Assim um painel escuro sobre fundo branco (ou o contrário) continua a ter texto legível.
  const panelDark = (() => {
    if (!activePanelBg || !/^#[0-9a-f]{3,6}$/i.test(activePanelBg)) return activeDarkMode;
    // mistura feita em sRGB (como o navegador faz), não em luminância linear
    const pr = hexRgb(activePanelBg); if (!pr) return activeDarkMode;
    const a = Math.max(0, Math.min(1, (activePanelOpacity ?? 100) / 100));
    let ur;
    if (_imgLum != null) { const v = Math.round(255 * Math.pow(Math.max(0, _imgLum * (1 - overlayAlpha(activeOverlay))), 1 / 2.2)); ur = [v, v, v]; }
    else ur = hexRgb(activeBgColor) || [13, 17, 23];
    return isDarkLum(relLum([0, 1, 2].map(i => a * pr[i] + (1 - a) * ur[i])));
  })();
  if (!friendTheme) ownDarkRef.current = activeDarkMode;
  const ownDark = ownDarkRef.current;
  const onAccentTxt = onAccentColor(accent);
  // Brilho de destaque no topo: por defeito só no Perfil (nas outras abas fica uma linha fina); no telemóvel mantém-se como antes
  const _glowOn = isMobileDevice ? topAccent !== "none" : (topAccent === "all" || (topAccent !== "none" && view === "profile"));
  const activeBgPaint = (activeBgImage || !_glowOn) ? "none" : appBgPaint(activeBgColor, friendTheme?.accent || accent, activeDarkMode);
  const _topLine = !isMobileDevice && topAccent === "profile" && view !== "profile";

  // Barra lateral: «auto» = vidro quando há imagem de fundo, sólida quando não há
  const sbMode = sidebarMode === "auto" ? (activeBgImage ? "glass" : "solid") : sidebarMode;
  // Texto da barra lateral: vidro/transparente são sempre escuros por baixo (texto claro); sólida segue a cor real da barra
  const sbDark = sbMode === "solid" ? isColorDark(sidebarColor || ownBgColor) : true;
  const _g = Math.max(0, Math.min(100, Number(sidebarGlass) || 0)) / 100;
  const sbBackground = sbMode === "glass" ? `rgba(8,10,14,${(0.28 + _g * 0.47).toFixed(2)})` : sbMode === "clear" ? "transparent" : `${sidebarColor || ownBgColor}f5`;
  const sbBlur = sbMode === "glass" ? `blur(${Math.round(8 + _g * 20)}px) saturate(1.25)` : "none";
  const sbBorder = sbMode === "clear" ? "transparent" : sbMode === "glass" ? "rgba(255,255,255,0.14)" : (sbDark ? "#21262d" : "#e2e8f0");

  // Computed panel bg para uso no CSS global (lib-sidebar)
  const computedPanelBgCSS = (() => {
    if (!activePanelBg) return activeDarkMode ? "#161b22" : "rgba(255,255,255,0.7)";
    const op = (activePanelOpacity ?? 100) / 100;
    try {
      const hex = activePanelBg.replace("#", "");
      if (hex.length === 6) {
        const r = parseInt(hex.slice(0,2),16);
        const g = parseInt(hex.slice(2,4),16);
        const b = parseInt(hex.slice(4,6),16);
        return `rgba(${r},${g},${b},${op})`;
      }
    } catch {}
    return activePanelBg;
  })();

  // Active text contrast: mobile can have different value when bgSeparateDevices is on
  const activeTextContrast = (bgSeparateDevices && isMobileDevice) ? textContrastMobile : textContrast;
  const baseTextColor = activeDarkMode ? "#e6edf3" : "#0d1117";

  return (
    <ThemeBridge accent={accent} bg={activeBgColor} darkMode={activeDarkMode} legible={legibleActive} panelDark={panelDark} isMobileDevice={isMobileDevice} panelBg={activePanelBg ? computedPanelBgCSS : null} setFriendTheme={setFriendTheme}>
      <LangBridge lang={lang}>
      <div style={{
        minHeight: "100vh",
        backgroundColor: activeBgColor, backgroundImage: activeBgPaint, backgroundRepeat: "no-repeat", transition: "background-color 0.4s ease, color 0.3s ease",
        color: baseTextColor,
        textShadow: legibleActive ? "0 1px 2px rgba(0,0,0,0.4)" : undefined,
        fontFamily: "'Outfit', 'Segoe UI', sans-serif",
        paddingBottom: 96,
        position: "relative",
        overflowX: "clip",
      }}>
        {/* Demo mode banner */}
        {demoMode && (
          <div style={{ position: "fixed", bottom: 0, left: 0, right: 0, zIndex: 9999, background: `linear-gradient(135deg, ${accent}, ${accent}cc)`, padding: "10px 20px", display: "flex", alignItems: "center", justifyContent: "center", gap: 16 }}>
            <span style={{ color: "white", fontSize: 13, fontWeight: 700 }}>{lang === "en" ? "👀 Demo mode — the data is fictional" : "👀 Modo Demonstração — os dados são fictícios"}</span>
            <button onClick={() => { setDemoMode(false); setShowLanding(false); }} style={{ padding: "5px 14px", borderRadius: 8, background: "rgba(255,255,255,0.25)", border: "1px solid rgba(255,255,255,0.4)", color: "white", cursor: "pointer", fontSize: 12, fontWeight: 700, fontFamily: "inherit" }}>{useT("landingCreateFree")}</button>
            <button onClick={() => { setDemoMode(false); setShowLanding(true); }} style={{ padding: "5px 14px", borderRadius: 8, background: "transparent", border: "1px solid rgba(255,255,255,0.3)", color: "rgba(255,255,255,0.8)", cursor: "pointer", fontSize: 12, fontWeight: 700, fontFamily: "inherit" }}>{lang === "en" ? "✕ Exit" : "✕ Sair"}</button>
          </div>
        )}
        <WallpaperLayer src={activeBgImage} blur={activeBlur} />
        {activeBgImage && (
          <div style={{
            position: "fixed", inset: 0, zIndex: 1,
            background: activeOverlay, transition: "background 0.4s ease",
          }} />
        )}
        {/* ── Desktop Sidebar ── */}
          {!isMobileDevice && <DesktopSidebar library={library} useT={useT} lang={lang} sbMode={sbMode} sbDark={sbDark} accent={accent} view={view} goTab={goTab} activeTab={activeTab} doSearch={doSearch} setSearchQuery={setSearchQuery} setView={setView} setLogOpen={setLogOpen} setActiveTab={setActiveTab} profile={profile} />}

        {_topLine && <div aria-hidden="true" className="top-accent-line" style={{ position: "fixed", top: 0, left: 220, right: 0, height: 2, zIndex: 3, pointerEvents: "none", background: `linear-gradient(90deg, transparent, ${accent}dd 22%, ${accent}dd 78%, transparent)` }} />}
        <div className="desktop-main tc-zone" style={{ position: "relative", zIndex: 2, minHeight: "100vh", background: "transparent" }}>
        <GlobalStyles activeTextContrast={activeTextContrast} darkMode={darkMode} activeDarkMode={activeDarkMode} accent={accent} onAccentTxt={onAccentTxt} accentRgb={accentRgb} legibleActive={legibleActive} activeBgImage={activeBgImage} ownDark={ownDark} ownBgColor={ownBgColor} computedPanelBgCSS={computedPanelBgCSS} sbMode={sbMode} sidebarColor={sidebarColor} sbBackground={sbBackground} sbBlur={sbBlur} sbBorder={sbBorder} sbDark={sbDark} />

        <PwaHints accent={accent} darkMode={darkMode} lang={lang} isMobile={isMobileDevice} />
        <Notification notif={notif} isMobile={isMobileDevice} onDismiss={() => setNotif(null)} />

        {/* ── Rating prompt after quick-log ── */}
        {logPendingItem && (
          <LogScreen
            item={logPendingItem}
            existing={findLibraryEntry(library, logPendingItem.id, logPendingItem.type)?.item || null}
            isFavorite={(() => { const ids = new Set(mediaIdCandidates(logPendingItem.id, logPendingItem.type) || []); return activeFavorites.some(f => ids.has(f?.id)); })()}
            isHallOfFame={(() => { const ids = new Set(mediaIdCandidates(logPendingItem.id, logPendingItem.type)); return ((activeProfile && activeProfile.hallOfFame) || []).some(h => ids.has(h.id)); })()}
            canHallOfFame={((activeProfile && activeProfile.hallOfFame) || []).length < 10}
            onClose={() => setLogPendingItem(null)}
            onSave={(ex) => { const pending = logPendingItem; setLogPendingItem(null); saveLog(pending, ex); }}
          />
        )}

        {/* Detail Modal */}
        {selectedItem && (
          <Suspense fallback={null}><DetailModal
            item={selectedItem}
            library={library}
            onAdd={addToLibrary}
            onRemove={(id) => { removeFromLibrary(id); setSelectedItem(null); }}
            onUpdateStatus={updateStatus}
            onUpdateDuration={updateDuration}
            onUpdateTags={updateTags}
            onUpdateNote={updateNote}
            user={user ? { ...user, avatar: profile.avatar || user.avatar, name: profile.name || user.name } : user}
            onOpenFriend={(id, info) => { setOpenFriendRequest({ id, info }); setView("friends"); }}
            onUpdateLastChapter={updateLastChapter}
            onUpdateRating={updateRating}
            onUpdateDate={updateDate}
            onRewatch={addRewatch}
            onChangeCover={updateCover}
            onClose={() => { setSelectedItem(null); if (tierReturn) { setViewingTierlist(tierReturn); setTierReturn(null); } }}
            accent={accent}
            favorites={activeFavorites}
            onToggleFavorite={toggleFavorite}
            hallOfFame={activeProfile.hallOfFame || []}
            onToggleHallOfFame={toggleHallOfFame}
            tmdbKey={tmdbKey}
            workerUrl={workerUrl}
            onOpenItem={(newItem) => setSelectedItem(newItem)}
            showNotif={showNotif}
            setView={setView}
            setLibSearch={setLibSearch}
          /></Suspense>
        )}

        {/* NAV TOP */}
        <TopNav navScrolled={navScrolled} activeDarkMode={activeDarkMode} activeBgColor={activeBgColor} activeBgImage={activeBgImage} isMobileDevice={isMobileDevice} view={view} profile={profile} mobileSearchOpen={mobileSearchOpen} setView={setView} accent={accent} goTab={goTab} lang={lang} setMobileSearchOpen={setMobileSearchOpen} searchQuery={searchQuery} setSearchQuery={setSearchQuery} doSearch={doSearch} activeTab={activeTab} />

        <div
          onTouchStart={handleMainSwipeStart}
          onTouchMove={handleMainSwipeMove}
          onTouchEnd={handleMainSwipeEnd}
          onTouchCancel={handleMainSwipeCancel}
          style={{
            touchAction: canUseMainSwipe ? "pan-y" : "auto",
            position: "relative",
            overflow: "hidden",
          }}
        >

        {canUseMainSwipe && (
          <div ref={mainSwipePeekRef} style={{ display: "none", position: "fixed", top: 0, left: 0, width: "100%", height: "100%", zIndex: 5, pointerEvents: "none", overflow: "hidden" }}>
            <div data-peek-content style={{ position: "absolute", top: "50%", left: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 8, opacity: 0, willChange: "transform, opacity" }}>
              <span data-peek-icon style={{ width: 52, height: 52, borderRadius: 18, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24, lineHeight: 1, color: "#fff", background: "rgba(13,17,23,0.72)", border: "1px solid rgba(255,255,255,0.14)", backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)", boxShadow: `0 8px 24px -8px ${accent}99` }}></span>
              <span data-peek-label style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: "#fff", textShadow: "0 1px 6px rgba(0,0,0,0.7)" }}></span>
            </div>
          </div>
        )}

        <div
          ref={mainSwipeContentRef}
          style={{
            transform: "translate3d(0, 0, 0)",
            willChange: canUseMainSwipe ? "transform" : "auto",
            backfaceVisibility: "hidden",
          }}
        >

        <HomeView onOpenWrapped={wrappedOn ? () => setShowWrapped(true) : null} onOpenFriendItem={setSelectedItem} onOpenFriendList={openFriendList} onOpenFriend={(id, info) => { setOpenFriendRequest({ id, info }); setView("friends"); }} view={view} setView={setView} profile={profile} user={user} items={items} library={library} setLibrary={setLibrary} stats={stats} homeStatColors={homeStatColors} homeDashboard={homeDashboard} homeFilter={homeFilter} setHomeFilter={setHomeFilter} graveyardOpen={graveyardOpen} setGraveyardOpen={setGraveyardOpen} recos={recos} personalRecos={personalRecos} recoLoading={recoLoading} loadRecos={loadRecos} setFilterStatus={setFilterStatus} setSelectedItem={setSelectedItem} />
        {seen.current.search && <SearchView canLoadMore={searchMoreByType} loadingMore={loadingMore} onLoadMore={loadMoreSearch} view={view} activeTab={activeTab} setActiveTab={setActiveTab} searchQuery={searchQuery} setSearchQuery={setSearchQuery} doSearch={doSearch} isSearching={isSearching} searchError={searchError} searchResultsByType={searchResultsByType} searchHistory={searchHistory} setSearchHistory={setSearchHistory} library={library} setSelectedItem={setSelectedItem} />}
        {seen.current.explore && <ExploreView view={view} library={library} setSelectedItem={setSelectedItem} addToLibrary={addToLibrary} workerUrl={workerUrl} onBack={() => goTab("home")} />}
        {seen.current.library && <LibraryView view={view} setView={setView} items={items} filteredLib={filteredLib} sortedLib={sortedLib} library={library} activeTab={activeTab} setActiveTab={setActiveTab} filterStatus={filterStatus} setFilterStatus={setFilterStatus} filterRating={filterRating} setFilterRating={setFilterRating} libSearch={libSearch} setLibSearch={setLibSearch} libSort={libSort} setLibSort={setLibSort} libViewMode={libViewMode} setLibViewModePersist={setLibViewModePersist} searchQuery={searchQuery} doSearch={doSearch} setSelectedItem={setSelectedItem} filterMinRating={filterMinRating} setFilterMinRating={setFilterMinRating} filterGenre={filterGenre} setFilterGenre={setFilterGenre} onChangeStatus={updateStatus} onAdd={(t) => { setQuickSearchType(t && t !== "all" ? t : null); setLogOpen(true); }} />}
        <div style={{ display: view === "friends" ? "block" : "none" }}>{seen.current.friends && <>
        {/* ── FRIENDS ── */}
          {demoMode || !user ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "80px 24px", textAlign: "center" }}>
              <div style={{ fontSize: 52, marginBottom: 16 }}>👥</div>
              <h3 style={{ fontSize: 20, fontWeight: 800, marginBottom: 8 }}>{lang === "en" ? "Friends are waiting!" : "Os teus amigos estão à espera!"}</h3>
              <p style={{ fontSize: 14, color: darkMode ? "#8b949e" : "#64748b", marginBottom: 24, maxWidth: 300, lineHeight: 1.6 }}>{lang === "en" ? "Create a free account to add friends and share your library." : "Cria uma conta gratuita para adicionar amigos e partilhar a tua biblioteca."}</p>
              <button className="btn-accent" style={{ padding: "12px 28px", fontSize: 15, borderRadius: 12 }} onClick={() => { setDemoMode(false); setShowLanding(false); }}>
                {lang === "en" ? "Create free account" : "Criar conta grátis"}
              </button>
            </div>
          ) : (
            <Suspense fallback={null}><FriendsView user={user} library={library} onOpenItem={setSelectedItem} onOpenList={openFriendList} openFriendRequest={openFriendRequest} onOpenFriendHandled={() => setOpenFriendRequest(null)} /></Suspense>
          )}
        </>}</div>
        <div style={{ display: view === "profile" ? "block" : "none" }}>{seen.current.profile && <>
          <div className="profile-desktop-wrap" style={{ padding: 0, background: "transparent", minHeight: "100vh" }}>
          <Suspense fallback={null}><ProfileView
            favChars={favChars}
            onFavChars={saveFavChars}
            onUploadCharImage={uploadCharImage}
            onOpenWrapped={wrappedOn ? () => setShowWrapped(true) : null}
            onOpenLibrary={openLibraryFiltered}
            onRemoveRevision={removeRewatch}
            profile={activeProfile}
            library={library}
            accent={accent}
            bgColor={bgColor}
            bgColorMobile={bgColorMobile}
            bgImage={bgImage}
            bgOverlay={bgOverlay}
            bgBlur={bgBlur}
            bgParallax={bgParallax}
            darkMode={activeDarkMode}
            onUpdateProfile={saveProfile}
            onAccentChange={saveAccent}
            onBgChange={saveBg}
            onBgImage={saveBgImage}
            bgImageMobile={bgImageMobile}
            bgSeparateDevices={bgSeparateDevices}
            onBgSeparateDevices={saveBgSeparateDevices}
            onBgImageMobile={saveMobileBgImage}
            onBgColorMobile={saveBgColorMobile}
            isMobileDevice={isMobileDevice}
            onBgOverlay={saveBgOverlay}
            legiblePanels={legiblePanels}
            onLegiblePanels={saveLegiblePanels}
            onBgBlur={saveBgBlur}
            onBgParallax={saveBgParallax}
            panelBg={panelBg}
            panelOpacity={panelOpacity}
            onPanelBg={savePanelBg}
            onPanelOpacity={savePanelOpacity}
            textContrast={textContrast}
            onTextContrast={saveTextContrast}
            textContrastMobile={textContrastMobile}
            onTextContrastMobile={saveTextContrastMobile}
            sidebarColor={sidebarColor}
            onSidebarColor={saveSidebarColor}
            lang={lang}
            useT={useT}
            onChangeLang={changeLang}
            userTierlists={userTierlists}
            userLikes={userLikes}
            currentUserId={user?.id}
            onCreateTierlist={() => { setEditingTierlist(null); setShowTierlistEditor(true); }}
            onViewTierlist={setViewingTierlist}
            onLikeTierlist={handleTierlistLike}
            onDeleteTierlist={handleDeleteTierlist}
            userCollections={userCollections}
            userCollectionLikes={userCollectionLikes}
            onCreateCollection={() => { setEditingCollection(null); setShowCollectionEditor(true); }}
            onViewCollection={(col) => { setViewingCollection(col); setView("collection"); }}
            onLikeCollection={handleCollectionLike}
            onDeleteCollection={handleDeleteCollection}
            onSavedThemes={{ themes: savedThemes, save: saveSavedThemes }}
            onTmdbKey={saveTmdbKey}
            tmdbKey={tmdbKey}
            workerUrl={workerUrl}
            onWorkerUrl={saveWorkerUrl}
            onSignOut={handleSignOut}
            userEmail={user?.email || ""}
            favorites={activeFavorites}
            onToggleFavorite={toggleFavorite}
            hallOfFame={activeProfile.hallOfFame || []}
            featuredItem={activeProfile.featuredItem || null}
            onSetFeatured={demoMode ? null : saveFeatured}
            onToggleHallOfFame={toggleHallOfFame}
            onReorderHallOfFame={demoMode ? null : reorderHallOfFame}
            onReorderFavorites={demoMode ? null : reorderFavorites}
            onSaveLibrary={saveLibrary}
            onImportMihon={importMihon}
            onImportPaperback={importPaperback}
            onImportLetterboxd={importLetterboxd}
            onRepairLetterboxd={repairLetterboxd}
            onImportAniList={importAniList}
            onImportMal={(items, opts) => importAniList(items, { ...opts, source: "mal" })}
            onImportNotes={importNotes}
            onImportGoodreads={importGoodreads}
            onOpen={setSelectedItem}
            diaryPanel={null}
          /></Suspense>
          </div>
        </>}</div>
        <div style={{ display: view === "collection" ? "block" : "none" }}>{seen.current.collection && <>
          {viewingCollection && (
            <div style={{ background: "transparent", minHeight: "100vh" }}>
              <Suspense fallback={null}><CollectionViewer
                col={viewingCollection}
                onClose={() => { const back = collectionReturnRef.current; collectionReturnRef.current = null; setViewingCollection(null); setView(back || "profile"); }}
                onLike={handleCollectionLike}
                liked={userCollectionLikes.includes(String(viewingCollection.id))}
                currentUserId={user?.id}
                workerUrl={workerUrl}
                onEdit={(col) => { setEditingCollection(col); setShowCollectionEditor(true); }}
                onOpenMedia={(item) => {
                  const libItem = findLibraryEntry(library, item.id, item.type || item.mediaType || "anime")?.item;
                  if (libItem) { setSelectedItem(libItem); } else { setSelectedItem({ id: item.id, title: item.title, type: item.type || item.mediaType || "anime", cover: item.cover }); }
                }}
              /></Suspense>
            </div>
          )}
        </>}</div>

        </div>
        </div>

        {showWrapped && <Suspense fallback={null}><WrappedView library={library} lang={lang} name={profile?.name || ""} onClose={() => setShowWrapped(false)} /></Suspense>}

        {/* TierList Viewer */}
        {viewingTierlist && (
          <Suspense fallback={null}><TierListViewer
            tl={viewingTierlist}
            onClose={() => setViewingTierlist(null)}
            onLike={handleTierlistLike}
            liked={userLikes.includes(String(viewingTierlist.id))}
            currentUserId={user?.id}
            onEdit={(tl) => { setViewingTierlist(null); setEditingTierlist(tl); setShowTierlistEditor(true); }}
            onOpenItem={(item) => { const foreign = viewingTierlist.user_id && viewingTierlist.user_id !== user?.id; setTierReturn(viewingTierlist); setViewingTierlist(null); setSelectedItem(foreign ? stripPersonal(item) : item); }} // tier list de outra pessoa: a capa personalizada dela não vem contigo
          /></Suspense>
        )}

        {/* TierList Editor */}
        {showTierlistEditor && (
          <Suspense fallback={null}><TierListEditor
            initialData={editingTierlist}
            library={library}
            onSave={handleSaveTierlist}
            onClose={() => { setShowTierlistEditor(false); setEditingTierlist(null); }}
            workerUrl={workerUrl}
            tmdbKey={tmdbKey}
          /></Suspense>
        )}

        {/* Collection Editor */}
        {showCollectionEditor && (
          <Suspense fallback={null}><CollectionModal
            initialData={editingCollection}
            library={Object.values(library)}
            onSave={handleSaveCollection}
            onClose={() => { setShowCollectionEditor(false); setEditingCollection(null); }}
            workerUrl={workerUrl}
          /></Suspense>
        )}

        {/* PWA Install Banner — mobile only */}
        {pwaPrompt && !pwaInstalled && isMobileDevice && (
          <div style={{ position: 'fixed', bottom: 72, left: 12, right: 12, zIndex: 60, background: '#161b22', border: `1px solid ${accent}44`, borderRadius: 14, padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 12, boxShadow: '0 4px 24px rgba(0,0,0,0.5)' }}>
            <div style={{ fontSize: 28 }}>📲</div>
            <div style={{ flex: 1 }}>
              <p style={{ fontSize: 13, fontWeight: 700, color: '#e6edf3' }}>{useT("installApp")}</p>
              <p style={{ fontSize: 11, color: '#8b949e' }}>{useT("installDesc")}</p>
            </div>
            <button onClick={async () => { pwaPrompt.prompt(); const r = await pwaPrompt.userChoice; if (r.outcome === 'accepted') setPwaInstalled(true); setPwaPrompt(null); }} style={{ background: accent, border: 'none', borderRadius: 10, padding: '8px 14px', color: 'white', fontWeight: 700, fontSize: 13, cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0 }}>{useT("install")}</button>
            <button onClick={() => setPwaPrompt(null)} style={{ background: 'none', border: 'none', color: '#484f58', fontSize: 18, cursor: 'pointer', padding: '4px', flexShrink: 0 }}>✕</button>
          </div>
        )}

        {/* LOG BOTTOM SHEET */}
          {logOpen && <LogSheet setLogOpen={setLogOpen} setLogQuery={setLogQuery} setLogResults={setLogResults} isMobileDevice={isMobileDevice} darkMode={darkMode} accent={accent} lang={lang} setQuickSearchType={setQuickSearchType} quickSearchType={quickSearchType} useT={useT} logInputRef={logInputRef} logQuery={logQuery} logSearching={logSearching} logResults={logResults} setLogPendingItem={setLogPendingItem} library={library} saveLog={saveLog} />}

        </div>

        {/* BOTTOM NAV */}
        {/* BOTTOM NAV */}
        <BottomNav useT={useT} view={view} goTab={goTab} accent={accent} setLogOpen={setLogOpen} logOpen={logOpen} lang={lang} />
      </div>
      </LangBridge>
    </ThemeBridge>
  );
}
