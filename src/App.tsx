import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  Bookmark,
  Compass,
  Film,
  Ghost,
  History,
  Moon,
  Palette,
  Plus,
  Radio,
  RefreshCw,
  Sparkles,
  Tv,
  WifiOff,
} from 'lucide-react';
import {
  ADVERTISEMENT_CLASSICS,
  EXPLORE_TRAILERS,
  REELS_CAMS_STARTER,
  WATCH_FREE_MOVIES,
} from './data/catalog';
import { ArchivePreset, MovieItem, TabId, TmdbMovieRaw } from './types/cinema';
import {
  buildArchiveSearchUrl,
  DailyFeedPayload,
  filterMovies,
  getAvailableGenres,
  getRelatedMovies,
  loadCustomAdCollections,
  loadCustomReelsCache,
  loadDailyFeedCache,
  loadReelsCamsCache,
  loadTmdbKey,
  loadWatchlistItems,
  normalizeArchiveDocs,
  normalizeTmdbMovies,
  ReelsCamsPayload,
  saveCustomAdCollections,
  saveCustomReelsCache,
  saveDailyFeedCache,
  saveReelsCamsCache,
  saveTmdbKey,
  saveWatchlistItems,
  toggleWatchlistItem,
} from './utils/cinema';
import { loadAllPlaybackProgress, PlaybackProgressEntry } from './utils/playerUtils';
import { useOnlineStatus, usePWAInstall } from './hooks/usePWA';
import { TopBar } from './components/TopBar';
import { MovieCard } from './components/MovieCard';
import { BottomNav } from './components/BottomNav';
import { TheaterModal } from './components/TheaterModal';
import { SettingsModal } from './components/SettingsModal';
import { InstallModal } from './components/InstallModal';

const ARCHIVE_PRESETS: {
  id: ArchivePreset;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'features', label: 'Features', icon: Film },
  { id: 'silent', label: 'Silent', icon: Sparkles },
  { id: 'scifi', label: 'Sci-Fi', icon: Ghost },
  { id: 'noir', label: 'Noir', icon: Moon },
  { id: 'animation', label: 'Animation', icon: Palette },
  { id: 'commercials', label: 'TV Ads', icon: Tv },
  { id: 'prelinger', label: 'Vintage', icon: History },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('watch-free');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGenre, setSelectedGenre] = useState('All');

  // Watchlist & Settings persisted strictly in localStorage
  const [watchlist, setWatchlist] = useState<MovieItem[]>(() => loadWatchlistItems());
  const [progressMap, setProgressMap] = useState<Record<string, PlaybackProgressEntry>>(() =>
    loadAllPlaybackProgress()
  );
  const [tmdbKey, setTmdbKey] = useState<string>(() => loadTmdbKey());
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isInstallModalOpen, setIsInstallModalOpen] = useState(false);

  // Daily contemporary free releases & trailers (auto-refreshed daily via /api/daily-cinema)
  const [dailyFeed, setDailyFeed] = useState<DailyFeedPayload | null>(() => loadDailyFeedCache());
  const [isRefreshingDaily, setIsRefreshingDaily] = useState(false);

  // Daily multi-source Popular Reels & Live Video Cam Feeds (/api/reels-cams)
  const [reelsCamsFeed, setReelsCamsFeed] = useState<ReelsCamsPayload | null>(() =>
    loadReelsCamsCache()
  );
  const [isRefreshingReels, setIsRefreshingReels] = useState(false);
  const [customReels, setCustomReels] = useState<MovieItem[]>(() => loadCustomReelsCache());
  const [reelPullInput, setReelPullInput] = useState('');
  const [isPullingReel, setIsPullingReel] = useState(false);
  const [reelPullFeedback, setReelPullFeedback] = useState<{
    kind: 'error' | 'ok';
    text: string;
  } | null>(null);
  const [reelsScope, setReelsScope] = useState<'all' | 'cams' | 'reels'>('all');

  // Theater Mode state
  const [theaterMovie, setTheaterMovie] = useState<MovieItem | null>(null);

  // Dedicated Archives Menu state
  const [archivePreset, setArchivePreset] = useState<ArchivePreset>('features');
  const [archiveResults, setArchiveResults] = useState<MovieItem[]>([]);
  const [isSearchingArchive, setIsSearchingArchive] = useState(false);
  const [archiveError, setArchiveError] = useState<string | null>(null);

  // Advertisements: Custom pulled YouTube collections & Archive.org vintage ads
  const [customAds, setCustomAds] = useState<MovieItem[]>(() => loadCustomAdCollections());
  const [pullInput, setPullInput] = useState('');
  const [isPullingCollection, setIsPullingCollection] = useState(false);
  const [pullFeedback, setPullFeedback] = useState<{ kind: 'error' | 'ok'; text: string } | null>(
    null
  );

  // Optional TMDB Explore state
  const [tmdbMovies, setTmdbMovies] = useState<MovieItem[]>([]);
  const [isLoadingTmdb, setIsLoadingTmdb] = useState(false);
  const [tmdbError, setTmdbError] = useState<string | null>(null);

  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  // Persist watchlist, custom ads, and custom reels/cams locally
  useEffect(() => {
    saveWatchlistItems(watchlist);
  }, [watchlist]);

  useEffect(() => {
    saveCustomAdCollections(customAds);
  }, [customAds]);

  useEffect(() => {
    saveCustomReelsCache(customReels);
  }, [customReels]);

  // Fetch daily contemporary releases & advertisements on mount
  const fetchDailyCinema = useCallback(async (forceRefresh = false) => {
    setIsRefreshingDaily(true);
    try {
      const res = await fetch(forceRefresh ? '/api/daily-cinema?refresh=1' : '/api/daily-cinema');
      if (!res.ok) return;
      const payload = (await res.json()) as DailyFeedPayload;
      if (
        payload &&
        Array.isArray(payload.freeReleases) &&
        Array.isArray(payload.trailers) &&
        (payload.freeReleases.length > 0 ||
          payload.trailers.length > 0 ||
          (payload.advertisements?.length ?? 0) > 0)
      ) {
        setDailyFeed(payload);
        saveDailyFeedCache(payload);
      }
    } catch {
      // Offline or unavailable: keep cached feed & starter catalog
    } finally {
      setIsRefreshingDaily(false);
    }
  }, []);

  // Fetch daily multi-source Reels & Live Cams on mount
  const fetchReelsAndCams = useCallback(async (forceRefresh = false) => {
    setIsRefreshingReels(true);
    try {
      const res = await fetch(forceRefresh ? '/api/reels-cams?refresh=1' : '/api/reels-cams');
      if (!res.ok) return;
      const payload = (await res.json()) as ReelsCamsPayload;
      if (
        payload &&
        Array.isArray(payload.liveCams) &&
        Array.isArray(payload.reels) &&
        (payload.liveCams.length > 0 || payload.reels.length > 0)
      ) {
        setReelsCamsFeed(payload);
        saveReelsCamsCache(payload);
      }
    } catch {
      // Offline or unavailable: keep cached feed & starter catalog
    } finally {
      setIsRefreshingReels(false);
    }
  }, []);

  useEffect(() => {
    fetchDailyCinema(false);
    fetchReelsAndCams(false);
  }, [fetchDailyCinema, fetchReelsAndCams]);

  const handleSelectTab = (tab: TabId) => {
    setActiveTab(tab);
    setSelectedGenre('All');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleWatchlist = useCallback((movie: MovieItem) => {
    setWatchlist((prev) => toggleWatchlistItem(prev, movie));
  }, []);

  const handleSaveTmdbKey = (key: string) => {
    setTmdbKey(key);
    saveTmdbKey(key);
    if (!key) {
      setTmdbMovies([]);
      setTmdbError(null);
    }
  };

  const handleInstallClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setIsInstallModalOpen(true);
  };

  // Live keyless Archive.org query for the Archives menu
  const runArchiveSearch = useCallback(async (query: string, preset: ArchivePreset) => {
    setIsSearchingArchive(true);
    setArchiveError(null);
    try {
      const url = buildArchiveSearchUrl(query, 24, preset);
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error(`Archive.org returned ${res.status}`);
      }
      const data = await res.json();
      const docs = data?.response?.docs;
      const normalized = Array.isArray(docs) ? normalizeArchiveDocs(docs) : [];
      setArchiveResults(normalized);
    } catch {
      setArchiveError('Offline fallback');
      setArchiveResults(preset === 'commercials' ? ADVERTISEMENT_CLASSICS : WATCH_FREE_MOVIES);
    } finally {
      setIsSearchingArchive(false);
    }
  }, []);

  // Automatically load & refresh Archive.org catalog whenever Archives tab, preset, or search changes
  useEffect(() => {
    if (activeTab !== 'archives') return;
    const timer = window.setTimeout(() => {
      runArchiveSearch(searchQuery, archivePreset);
    }, 280);
    return () => window.clearTimeout(timer);
  }, [activeTab, archivePreset, searchQuery, runArchiveSearch]);

  const handlePullCollection = async (inputOverride?: string, targetMode: 'ads' | 'reels' = 'ads') => {
    const isReels = targetMode === 'reels';
    const query = (inputOverride ?? (isReels ? reelPullInput : pullInput)).trim();
    const setLoading = isReels ? setIsPullingReel : setIsPullingCollection;
    const setFeedback = isReels ? setReelPullFeedback : setPullFeedback;

    if (!query) {
      setFeedback({
        kind: 'error',
        text: 'Paste a YouTube link or @handle.',
      });
      return;
    }
    setLoading(true);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/pull-collection?mode=${targetMode}&input=${encodeURIComponent(query)}`
      );
      const data = (await res.json()) as {
        items?: MovieItem[];
        label?: string;
        error?: string;
      };
      if (!res.ok || !Array.isArray(data.items) || data.items.length === 0) {
        setFeedback({
          kind: 'error',
          text: data.error || 'No playable videos found.',
        });
        return;
      }
      if (isReels) {
        setCustomReels((prev) => {
          const existingIds = new Set(data.items!.map((i) => i.id));
          return [...data.items!, ...prev.filter((p) => !existingIds.has(p.id))];
        });
        if (!inputOverride) setReelPullInput('');
      } else {
        setCustomAds((prev) => {
          const existingIds = new Set(data.items!.map((i) => i.id));
          return [...data.items!, ...prev.filter((p) => !existingIds.has(p.id))];
        });
        if (!inputOverride) setPullInput('');
      }
      setFeedback({
        kind: 'ok',
        text: `+${data.items.length} · ${data.label || 'YouTube'}`,
      });
    } catch {
      setFeedback({
        kind: 'error',
        text: 'Connection unavailable.',
      });
    } finally {
      setLoading(false);
    }
  };

  // Optional TMDB live trending / search when user provides a TMDB key
  useEffect(() => {
    if (!tmdbKey || activeTab !== 'explore') return;

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setIsLoadingTmdb(true);
      setTmdbError(null);
      try {
        const cleanQuery = searchQuery.trim();
        const endpoint = cleanQuery
          ? `https://api.themoviedb.org/3/search/movie?api_key=${encodeURIComponent(
              tmdbKey
            )}&query=${encodeURIComponent(cleanQuery)}&include_adult=false`
          : `https://api.themoviedb.org/3/trending/movie/week?api_key=${encodeURIComponent(
              tmdbKey
            )}`;

        const res = await fetch(endpoint);
        if (!res.ok) {
          throw new Error(`TMDB returned ${res.status}`);
        }
        const json = await res.json();
        const rawList: TmdbMovieRaw[] = Array.isArray(json?.results) ? json.results.slice(0, 12) : [];

        const trailerKeys: Record<number, string> = {};
        await Promise.all(
          rawList.map(async (item) => {
            try {
              const vidRes = await fetch(
                `https://api.themoviedb.org/3/movie/${item.id}/videos?api_key=${encodeURIComponent(
                  tmdbKey
                )}`
              );
              if (!vidRes.ok) return;
              const vidJson = await vidRes.json();
              const videos: { site?: string; type?: string; key?: string }[] = Array.isArray(
                vidJson?.results
              )
                ? vidJson.results
                : [];
              const trailer =
                videos.find((v) => v.site === 'YouTube' && v.type === 'Trailer' && v.key) ??
                videos.find((v) => v.site === 'YouTube' && v.key);
              if (trailer?.key) {
                trailerKeys[item.id] = trailer.key;
              }
            } catch {
              // Ignore per-film trailer failure
            }
          })
        );

        if (!cancelled) {
          setTmdbMovies(normalizeTmdbMovies(rawList, trailerKeys));
        }
      } catch {
        if (!cancelled) {
          setTmdbError('TMDB lookup failed — verify your key in Settings.');
        }
      } finally {
        if (!cancelled) {
          setIsLoadingTmdb(false);
        }
      }
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [tmdbKey, activeTab, searchQuery]);

  const dailyFreeReleases = dailyFeed?.freeReleases ?? [];
  const dailyTrailers = dailyFeed?.trailers ?? [];
  const dailyAdvertisements = dailyFeed?.advertisements ?? [];

  const liveCamsList = useMemo(() => {
    const live = reelsCamsFeed?.liveCams ?? [];
    return live.length > 0 ? live : REELS_CAMS_STARTER.filter((item) => item.isLiveCam);
  }, [reelsCamsFeed?.liveCams]);

  const popularReelsList = useMemo(() => {
    const fetched = reelsCamsFeed?.reels ?? [];
    return fetched.length > 0 ? fetched : REELS_CAMS_STARTER.filter((item) => !item.isLiveCam);
  }, [reelsCamsFeed?.reels]);

  // Active source catalog for genre filters
  const currentCatalog = useMemo(() => {
    if (activeTab === 'watch-free') {
      return [...dailyFreeReleases, ...WATCH_FREE_MOVIES];
    }
    if (activeTab === 'explore') {
      const base = [...dailyTrailers, ...EXPLORE_TRAILERS];
      if (tmdbKey && tmdbMovies.length > 0) {
        return searchQuery.trim() ? tmdbMovies : [...tmdbMovies, ...base];
      }
      return base;
    }
    if (activeTab === 'reels-cams') {
      return [...customReels, ...liveCamsList, ...popularReelsList];
    }
    if (activeTab === 'advertisements') {
      return [...customAds, ...dailyAdvertisements, ...ADVERTISEMENT_CLASSICS];
    }
    if (activeTab === 'archives') {
      return archiveResults;
    }
    return watchlist;
  }, [
    activeTab,
    archiveResults,
    customAds,
    customReels,
    dailyFreeReleases,
    dailyTrailers,
    dailyAdvertisements,
    liveCamsList,
    popularReelsList,
    tmdbKey,
    tmdbMovies,
    searchQuery,
    watchlist,
  ]);

  const genres = useMemo(() => getAvailableGenres(currentCatalog), [currentCatalog]);

  const visibleDailyFree = useMemo(
    () => filterMovies(dailyFreeReleases, searchQuery, selectedGenre),
    [dailyFreeReleases, searchQuery, selectedGenre]
  );

  const visibleClassics = useMemo(
    () => filterMovies(WATCH_FREE_MOVIES, searchQuery, selectedGenre),
    [searchQuery, selectedGenre]
  );

  const visibleCustomReels = useMemo(
    () => filterMovies(customReels, searchQuery, selectedGenre),
    [customReels, searchQuery, selectedGenre]
  );

  const visibleLiveCams = useMemo(
    () =>
      reelsScope === 'reels' ? [] : filterMovies(liveCamsList, searchQuery, selectedGenre),
    [reelsScope, liveCamsList, searchQuery, selectedGenre]
  );

  const visiblePopularReels = useMemo(
    () =>
      reelsScope === 'cams' ? [] : filterMovies(popularReelsList, searchQuery, selectedGenre),
    [reelsScope, popularReelsList, searchQuery, selectedGenre]
  );

  const visibleCustomAds = useMemo(
    () => filterMovies(customAds, searchQuery, selectedGenre),
    [customAds, searchQuery, selectedGenre]
  );

  const visibleDailyAds = useMemo(
    () => filterMovies(dailyAdvertisements, searchQuery, selectedGenre),
    [dailyAdvertisements, searchQuery, selectedGenre]
  );

  const visibleArchiveAds = useMemo(
    () => filterMovies(ADVERTISEMENT_CLASSICS, searchQuery, selectedGenre),
    [searchQuery, selectedGenre]
  );

  const visibleMovies = useMemo(() => {
    if (
      activeTab === 'archives' ||
      (activeTab === 'explore' && tmdbKey && tmdbMovies.length > 0 && searchQuery.trim().length > 0)
    ) {
      return filterMovies(currentCatalog, '', selectedGenre);
    }
    return filterMovies(currentCatalog, searchQuery, selectedGenre);
  }, [
    activeTab,
    tmdbKey,
    tmdbMovies.length,
    currentCatalog,
    searchQuery,
    selectedGenre,
  ]);

  const savedIds = useMemo(() => new Set(watchlist.map((m) => m.id)), [watchlist]);

  const relatedMovies = useMemo(() => {
    if (!theaterMovie) return [];
    const pool =
      activeTab === 'reels-cams' ||
      theaterMovie.isLiveCam ||
      theaterMovie.streamKind === 'embed'
        ? [...customReels, ...liveCamsList, ...popularReelsList]
        : activeTab === 'advertisements' ||
          theaterMovie.id.startsWith('ad-') ||
          theaterMovie.id.startsWith('pulled-')
        ? [...customAds, ...dailyAdvertisements, ...ADVERTISEMENT_CLASSICS]
        : activeTab === 'archives'
        ? archiveResults
        : theaterMovie.isDailyFresh && activeTab === 'watch-free'
        ? [...dailyFreeReleases, ...WATCH_FREE_MOVIES]
        : theaterMovie.streamKind === 'video'
        ? [...WATCH_FREE_MOVIES, ...dailyFreeReleases, ...archiveResults]
        : [...dailyTrailers, ...EXPLORE_TRAILERS, ...tmdbMovies];
    return getRelatedMovies(theaterMovie, pool, 4);
  }, [
    theaterMovie,
    activeTab,
    customAds,
    customReels,
    dailyAdvertisements,
    dailyFreeReleases,
    dailyTrailers,
    liveCamsList,
    popularReelsList,
    archiveResults,
    tmdbMovies,
  ]);

  const formattedUpdateDate = useMemo(() => {
    const raw = activeTab === 'reels-cams' ? reelsCamsFeed?.updatedAt : dailyFeed?.updatedAt;
    if (!raw) return null;
    try {
      return new Date(raw).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return null;
    }
  }, [activeTab, dailyFeed?.updatedAt, reelsCamsFeed?.updatedAt]);

  const tabTitles: Record<TabId, string> = {
    'watch-free': 'Watch Free',
    explore: 'Trailers',
    'reels-cams': 'Reels & Live Cams',
    advertisements: 'Ads',
    archives: 'Archives',
    watchlist: 'Saved',
  };

  const showTwoSectionsInWatchFree = activeTab === 'watch-free' && visibleDailyFree.length > 0;

  return (
    <div id="top" className="min-h-screen bg-[#0E0F12] text-[#E8E6E1] pb-20 md:pb-12">
      <TopBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSubmitSearch={() => {
          if (activeTab === 'archives') {
            runArchiveSearch(searchQuery, archivePreset);
          }
        }}
        searchPlaceholder={activeTab === 'archives' ? 'Search Archive.org…' : 'Search…'}
        isInstalled={isInstalled}
        onInstallClick={handleInstallClick}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />

      {!isOnline && (
        <div
          role="status"
          className="border-b border-[#D4A373]/25 bg-[#181A20] px-4 py-1.5 text-center text-xs text-[#D4A373]"
        >
          <span className="inline-flex items-center gap-2">
            <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Offline · Saved items available</span>
          </span>
        </div>
      )}

      <main className="mx-auto max-w-6xl px-4 pt-4 sm:px-6 md:pt-7">
        {/* Desktop 6-Tab Navigation */}
        <div className="hidden md:flex items-center justify-between border-b border-[#E8E6E1]/8 pb-3.5">
          <nav aria-label="Primary sections" className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => handleSelectTab('watch-free')}
              aria-current={activeTab === 'watch-free' ? 'page' : undefined}
              className={`relative inline-flex items-center gap-2 pb-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-[#D4A373] ${
                activeTab === 'watch-free'
                  ? 'text-[#D4A373]'
                  : 'text-[#9B9890] hover:text-[#E8E6E1]'
              }`}
            >
              <Film className="h-4 w-4" aria-hidden="true" />
              <span>Watch Free</span>
              {activeTab === 'watch-free' && (
                <span className="absolute inset-x-0 -bottom-[15px] h-0.5 bg-[#D4A373]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => handleSelectTab('explore')}
              aria-current={activeTab === 'explore' ? 'page' : undefined}
              className={`relative inline-flex items-center gap-2 pb-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-[#D4A373] ${
                activeTab === 'explore'
                  ? 'text-[#D4A373]'
                  : 'text-[#9B9890] hover:text-[#E8E6E1]'
              }`}
            >
              <Compass className="h-4 w-4" aria-hidden="true" />
              <span>Trailers</span>
              {activeTab === 'explore' && (
                <span className="absolute inset-x-0 -bottom-[15px] h-0.5 bg-[#D4A373]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => handleSelectTab('reels-cams')}
              aria-current={activeTab === 'reels-cams' ? 'page' : undefined}
              className={`relative inline-flex items-center gap-2 pb-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-[#D4A373] ${
                activeTab === 'reels-cams'
                  ? 'text-[#D4A373]'
                  : 'text-[#9B9890] hover:text-[#E8E6E1]'
              }`}
            >
              <Radio className="h-4 w-4" aria-hidden="true" />
              <span>Reels &amp; Cams</span>
              {activeTab === 'reels-cams' && (
                <span className="absolute inset-x-0 -bottom-[15px] h-0.5 bg-[#D4A373]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => handleSelectTab('advertisements')}
              aria-current={activeTab === 'advertisements' ? 'page' : undefined}
              className={`relative inline-flex items-center gap-2 pb-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-[#D4A373] ${
                activeTab === 'advertisements'
                  ? 'text-[#D4A373]'
                  : 'text-[#9B9890] hover:text-[#E8E6E1]'
              }`}
            >
              <Tv className="h-4 w-4" aria-hidden="true" />
              <span>Ads</span>
              {activeTab === 'advertisements' && (
                <span className="absolute inset-x-0 -bottom-[15px] h-0.5 bg-[#D4A373]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => handleSelectTab('archives')}
              aria-current={activeTab === 'archives' ? 'page' : undefined}
              className={`relative inline-flex items-center gap-2 pb-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-[#D4A373] ${
                activeTab === 'archives'
                  ? 'text-[#D4A373]'
                  : 'text-[#9B9890] hover:text-[#E8E6E1]'
              }`}
            >
              <Archive className="h-4 w-4" aria-hidden="true" />
              <span>Archives</span>
              {activeTab === 'archives' && (
                <span className="absolute inset-x-0 -bottom-[15px] h-0.5 bg-[#D4A373]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => handleSelectTab('watchlist')}
              aria-current={activeTab === 'watchlist' ? 'page' : undefined}
              className={`relative inline-flex items-center gap-2 pb-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors tabular-nums focus-visible:outline-2 focus-visible:outline-[#D4A373] ${
                activeTab === 'watchlist'
                  ? 'text-[#D4A373]'
                  : 'text-[#9B9890] hover:text-[#E8E6E1]'
              }`}
            >
              <Bookmark className="h-4 w-4" aria-hidden="true" />
              <span>Saved ({watchlist.length})</span>
              {activeTab === 'watchlist' && (
                <span className="absolute inset-x-0 -bottom-[15px] h-0.5 bg-[#D4A373]" />
              )}
            </button>
          </nav>
        </div>

        {/* Clean Visual Header Row */}
        <section className="mt-4 md:mt-7 flex items-center justify-between gap-3">
          <h1 className="font-display text-2xl sm:text-[28px] font-medium tracking-tight text-[#E8E6E1]">
            {tabTitles[activeTab]}
          </h1>

          <div className="flex items-center gap-2">
            {(activeTab === 'watch-free' || activeTab === 'explore' || activeTab === 'advertisements') && (
              <button
                type="button"
                onClick={() => fetchDailyCinema(true)}
                disabled={isRefreshingDaily}
                aria-label="Refresh daily feed"
                title="Refresh daily feed"
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#E8E6E1]/10 bg-[#181A20] px-3 text-xs font-medium text-[#9B9890] transition-colors hover:border-[#D4A373]/40 hover:text-[#E8E6E1] whitespace-nowrap disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isRefreshingDaily ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{formattedUpdateDate || 'Sync'}</span>
              </button>
            )}

            {activeTab === 'reels-cams' && (
              <button
                type="button"
                onClick={() => fetchReelsAndCams(true)}
                disabled={isRefreshingReels}
                aria-label="Refresh reels and live cams"
                title="Refresh reels and live cams"
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#E8E6E1]/10 bg-[#181A20] px-3 text-xs font-medium text-[#9B9890] transition-colors hover:border-[#D4A373]/40 hover:text-[#E8E6E1] whitespace-nowrap disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isRefreshingReels ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{formattedUpdateDate || 'Live Sync'}</span>
              </button>
            )}

            {activeTab === 'archives' && (
              <button
                type="button"
                onClick={() => runArchiveSearch(searchQuery, archivePreset)}
                disabled={isSearchingArchive}
                aria-label="Refresh Archive.org"
                title="Refresh Archive.org"
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#E8E6E1]/10 bg-[#181A20] px-3 text-xs font-medium text-[#9B9890] transition-colors hover:border-[#D4A373]/40 hover:text-[#E8E6E1] whitespace-nowrap disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isSearchingArchive ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>Archive.org</span>
              </button>
            )}
          </div>
        </section>

        {/* 1-Tap Visual Archive Collection Strip (Archives Menu) */}
        {activeTab === 'archives' && (
          <div
            role="group"
            aria-label="Archive collections"
            className="mt-4 flex items-center gap-2 overflow-x-auto pb-1 md:flex-wrap md:overflow-visible"
          >
            {ARCHIVE_PRESETS.map((preset) => {
              const Icon = preset.icon;
              const active = archivePreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setArchivePreset(preset.id);
                    setSelectedGenre('All');
                  }}
                  aria-pressed={active}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-[#D4A373] ${
                    active
                      ? 'bg-[#D4A373] text-[#0E0F12]'
                      : 'border border-[#E8E6E1]/10 bg-[#181A20] text-[#9B9890] hover:border-[#E8E6E1]/25 hover:text-[#E8E6E1]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{preset.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Reels & Live Cams Controls (Scope Toggle + Custom Pull Bar) */}
        {activeTab === 'reels-cams' && (
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Stream type">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'cams', label: 'Live Cams' },
                  { id: 'reels', label: 'Popular Reels' },
                ] as const
              ).map((opt) => {
                const active = reelsScope === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setReelsScope(opt.id)}
                    aria-pressed={active}
                    className={`min-h-[36px] rounded-full px-4 py-1 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-[#D4A373] ${
                      active
                        ? 'bg-[#D4A373] text-[#0E0F12]'
                        : 'border border-[#E8E6E1]/10 bg-[#181A20] text-[#9B9890] hover:border-[#E8E6E1]/25 hover:text-[#E8E6E1]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <section
              aria-label="Pull reel or live cam"
              className="rounded-2xl border border-[#E8E6E1]/8 bg-[#181A20] p-3.5"
            >
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handlePullCollection(undefined, 'reels');
                }}
                className="flex flex-col gap-2.5 sm:flex-row sm:items-center"
              >
                <label htmlFor="pull-reel-input" className="sr-only">
                  YouTube reel, live cam, or @handle
                </label>
                <input
                  id="pull-reel-input"
                  type="text"
                  value={reelPullInput}
                  onChange={(e) => setReelPullInput(e.target.value)}
                  placeholder="YouTube reel, live cam URL, or @handle…"
                  className="h-11 w-full sm:flex-1 rounded-xl border border-[#E8E6E1]/12 bg-[#0E0F12] px-3.5 text-sm text-[#E8E6E1] placeholder-[#9B9890]/75 focus:border-[#D4A373]/50 focus:outline-none"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="submit"
                    disabled={isPullingReel}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#D4A373] px-4 py-2 text-xs font-semibold text-[#0E0F12] transition-opacity hover:opacity-90 whitespace-nowrap disabled:opacity-60"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isPullingReel ? 'Pulling…' : 'Pull'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={isPullingReel}
                    onClick={() => handlePullCollection('@EarthCam', 'reels')}
                    className="inline-flex min-h-[40px] items-center rounded-xl border border-[#E8E6E1]/12 bg-[#0E0F12] px-3 py-2 text-xs text-[#9B9890] transition-colors hover:border-[#D4A373]/40 hover:text-[#E8E6E1] whitespace-nowrap"
                  >
                    + @EarthCam
                  </button>
                  <button
                    type="button"
                    disabled={isPullingReel}
                    onClick={() => handlePullCollection('@TheDodo', 'reels')}
                    className="inline-flex min-h-[40px] items-center rounded-xl border border-[#E8E6E1]/12 bg-[#0E0F12] px-3 py-2 text-xs text-[#9B9890] transition-colors hover:border-[#D4A373]/40 hover:text-[#E8E6E1] whitespace-nowrap"
                  >
                    + @TheDodo
                  </button>
                </div>
              </form>
              {reelPullFeedback && (
                <p
                  role="status"
                  className={`mt-2 text-xs ${
                    reelPullFeedback.kind === 'error' ? 'text-[#E89B73]' : 'text-[#D4A373]'
                  }`}
                >
                  {reelPullFeedback.text}
                </p>
              )}
            </section>
          </div>
        )}

        {/* Compact YouTube Pull Bar (Ads Tab) */}
        {activeTab === 'advertisements' && (
          <section
            aria-label="Pull YouTube collection"
            className="mt-4 rounded-2xl border border-[#E8E6E1]/8 bg-[#181A20] p-3.5"
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handlePullCollection(undefined, 'ads');
              }}
              className="flex flex-col gap-2.5 sm:flex-row sm:items-center"
            >
              <label htmlFor="pull-ad-input" className="sr-only">
                YouTube URL or @handle
              </label>
              <input
                id="pull-ad-input"
                type="text"
                value={pullInput}
                onChange={(e) => setPullInput(e.target.value)}
                placeholder="YouTube URL, playlist, or @handle…"
                className="h-11 w-full sm:flex-1 rounded-xl border border-[#E8E6E1]/12 bg-[#0E0F12] px-3.5 text-sm text-[#E8E6E1] placeholder-[#9B9890]/75 focus:border-[#D4A373]/50 focus:outline-none"
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="submit"
                  disabled={isPullingCollection}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#D4A373] px-4 py-2 text-xs font-semibold text-[#0E0F12] transition-opacity hover:opacity-90 whitespace-nowrap disabled:opacity-60"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isPullingCollection ? 'Pulling…' : 'Pull'}</span>
                </button>
                <button
                  type="button"
                  disabled={isPullingCollection}
                  onClick={() => handlePullCollection('@Coca-Cola', 'ads')}
                  className="inline-flex min-h-[40px] items-center rounded-xl border border-[#E8E6E1]/12 bg-[#0E0F12] px-3 py-2 text-xs text-[#9B9890] transition-colors hover:border-[#D4A373]/40 hover:text-[#E8E6E1] whitespace-nowrap"
                >
                  + @Coca-Cola
                </button>
                <button
                  type="button"
                  disabled={isPullingCollection}
                  onClick={() => handlePullCollection('@Nike', 'ads')}
                  className="inline-flex min-h-[40px] items-center rounded-xl border border-[#E8E6E1]/12 bg-[#0E0F12] px-3 py-2 text-xs text-[#9B9890] transition-colors hover:border-[#D4A373]/40 hover:text-[#E8E6E1] whitespace-nowrap"
                >
                  + @Nike
                </button>
              </div>
            </form>
            {pullFeedback && (
              <p
                role="status"
                className={`mt-2 text-xs ${
                  pullFeedback.kind === 'error' ? 'text-[#E89B73]' : 'text-[#D4A373]'
                }`}
              >
                {pullFeedback.text}
              </p>
            )}
          </section>
        )}

        {/* Genre Filter Bar */}
        {activeTab !== 'archives' && genres.length > 2 && (
          <div
            role="group"
            aria-label="Filter by genre"
            className="mt-4 flex items-center gap-2 overflow-x-auto pb-1 md:flex-wrap md:overflow-visible"
          >
            {genres.map((genre) => {
              const active = selectedGenre === genre;
              return (
                <button
                  key={genre}
                  type="button"
                  onClick={() => setSelectedGenre(genre)}
                  aria-pressed={active}
                  className={`min-h-[34px] rounded-full px-3.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-[#D4A373] ${
                    active
                      ? 'bg-[#D4A373] text-[#0E0F12]'
                      : 'border border-[#E8E6E1]/10 bg-[#181A20] text-[#9B9890] hover:border-[#E8E6E1]/25 hover:text-[#E8E6E1]'
                  }`}
                >
                  {genre}
                </button>
              );
            })}
          </div>
        )}

        {/* Subtle Status Notices */}
        {activeTab === 'archives' && archiveError && (
          <div className="mt-4 rounded-xl border border-[#D4A373]/25 bg-[#181A20] px-4 py-2.5 text-xs text-[#9B9890]">
            {archiveError}
          </div>
        )}
        {activeTab === 'explore' && tmdbError && (
          <div className="mt-4 rounded-xl border border-[#D4A373]/25 bg-[#181A20] px-4 py-2.5 text-xs text-[#E8E6E1]">
            {tmdbError}
          </div>
        )}

        {/* Loading Skeleton */}
        {(isSearchingArchive && activeTab === 'archives') ||
        (isLoadingTmdb && activeTab === 'explore' && tmdbKey) ? (
          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-[#E8E6E1]/6 bg-[#181A20] p-3 animate-pulse"
              >
                <div className="aspect-[2/3] w-full rounded-xl bg-[#22252D]" />
                <div className="mt-3 h-4 w-3/4 rounded bg-[#22252D]" />
                <div className="mt-1.5 h-3 w-1/2 rounded bg-[#22252D]" />
              </div>
            ))}
          </div>
        ) : activeTab === 'reels-cams' &&
          (visibleCustomReels.length > 0 ||
            visibleLiveCams.length > 0 ||
            visiblePopularReels.length > 0) ? (
          <div className="mt-6 space-y-10">
            {visibleCustomReels.length > 0 && (
              <section aria-labelledby="pulled-reels-heading">
                <div className="flex items-baseline justify-between gap-2">
                  <h2
                    id="pulled-reels-heading"
                    className="font-display text-lg font-medium text-[#E8E6E1]"
                  >
                    Pulled
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomReels([]);
                      setReelPullFeedback(null);
                    }}
                    className="text-xs text-[#9B9890] hover:text-[#D4A373]"
                  >
                    Clear
                  </button>
                </div>
                <div
                  data-testid="pulled-reels-grid"
                  className="mt-3.5 grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4 sm:gap-5"
                >
                  {visibleCustomReels.map((movie) => (
                    <MovieCard
                      key={movie.id}
                      movie={movie}
                      isSaved={savedIds.has(movie.id)}
                      onOpenTheater={setTheaterMovie}
                      onToggleWatchlist={handleToggleWatchlist}
                    />
                  ))}
                </div>
              </section>
            )}

            {visibleLiveCams.length > 0 && (
              <section
                aria-labelledby="live-cams-heading"
                className={visibleCustomReels.length > 0 ? 'border-t border-[#E8E6E1]/8 pt-8' : ''}
              >
                <h2
                  id="live-cams-heading"
                  className="font-display text-lg font-medium text-[#E8E6E1]"
                >
                  Live Cams
                </h2>
                <div
                  data-testid="live-cams-grid"
                  className="mt-3.5 grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4 sm:gap-5"
                >
                  {visibleLiveCams.map((movie) => (
                    <MovieCard
                      key={movie.id}
                      movie={movie}
                      isSaved={savedIds.has(movie.id)}
                      onOpenTheater={setTheaterMovie}
                      onToggleWatchlist={handleToggleWatchlist}
                    />
                  ))}
                </div>
              </section>
            )}

            {visiblePopularReels.length > 0 && (
              <section
                aria-labelledby="popular-reels-heading"
                className={
                  visibleCustomReels.length > 0 || visibleLiveCams.length > 0
                    ? 'border-t border-[#E8E6E1]/8 pt-8'
                    : ''
                }
              >
                <h2
                  id="popular-reels-heading"
                  className="font-display text-lg font-medium text-[#E8E6E1]"
                >
                  Popular Reels
                </h2>
                <div
                  data-testid="reels-grid"
                  className="mt-3.5 grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4 sm:gap-5"
                >
                  {visiblePopularReels.map((movie) => (
                    <MovieCard
                      key={movie.id}
                      movie={movie}
                      isSaved={savedIds.has(movie.id)}
                      onOpenTheater={setTheaterMovie}
                      onToggleWatchlist={handleToggleWatchlist}
                    />
                  ))}
                </div>
              </section>
            )}
          </div>
        ) : activeTab === 'advertisements' &&
          (visibleCustomAds.length > 0 ||
            visibleDailyAds.length > 0 ||
            visibleArchiveAds.length > 0) ? (
          <div className="mt-6 space-y-10">
            {visibleCustomAds.length > 0 && (
              <section aria-labelledby="pulled-ads-heading">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 id="pulled-ads-heading" className="font-display text-lg font-medium text-[#E8E6E1]">
                    Pulled
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomAds([]);
                      setPullFeedback(null);
                    }}
                    className="text-xs text-[#9B9890] hover:text-[#D4A373]"
                  >
                    Clear
                  </button>
                </div>
                <div
                  data-testid="pulled-ads-grid"
                  className="mt-3.5 grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4 sm:gap-5"
                >
                  {visibleCustomAds.map((movie) => (
                    <MovieCard
                      key={movie.id}
                      movie={movie}
                      isSaved={savedIds.has(movie.id)}
                      onOpenTheater={setTheaterMovie}
                      onToggleWatchlist={handleToggleWatchlist}
                    />
                  ))}
                </div>
              </section>
            )}

            {visibleDailyAds.length > 0 && (
              <section
                aria-labelledby="daily-ads-heading"
                className={visibleCustomAds.length > 0 ? 'border-t border-[#E8E6E1]/8 pt-8' : ''}
              >
                <h2 id="daily-ads-heading" className="font-display text-lg font-medium text-[#E8E6E1]">
                  Brands &amp; Retro
                </h2>
                <div
                  data-testid="daily-ads-grid"
                  className="mt-3.5 grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4 sm:gap-5"
                >
                  {visibleDailyAds.map((movie) => (
                    <MovieCard
                      key={movie.id}
                      movie={movie}
                      isSaved={savedIds.has(movie.id)}
                      onOpenTheater={setTheaterMovie}
                      onToggleWatchlist={handleToggleWatchlist}
                    />
                  ))}
                </div>
              </section>
            )}

            {visibleArchiveAds.length > 0 && (
              <section
                aria-labelledby="archive-ads-heading"
                className={
                  visibleCustomAds.length > 0 || visibleDailyAds.length > 0
                    ? 'border-t border-[#E8E6E1]/8 pt-8'
                    : ''
                }
              >
                <h2
                  id="archive-ads-heading"
                  className="font-display text-lg font-medium text-[#E8E6E1]"
                >
                  1950s–80s Vault
                </h2>
                <div
                  data-testid="archive-ads-grid"
                  className="mt-3.5 grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4 sm:gap-5"
                >
                  {visibleArchiveAds.map((movie) => (
                    <MovieCard
                      key={movie.id}
                      movie={movie}
                      isSaved={savedIds.has(movie.id)}
                      onOpenTheater={setTheaterMovie}
                      onToggleWatchlist={handleToggleWatchlist}
                    />
                  ))}
                </div>
              </section>
            )}
          </div>
        ) : showTwoSectionsInWatchFree ? (
          <div className="mt-6 space-y-10">
            <section aria-labelledby="daily-free-heading">
              <h2 id="daily-free-heading" className="font-display text-lg font-medium text-[#E8E6E1]">
                Fresh Daily
              </h2>
              <div
                data-testid="daily-free-grid"
                className="mt-3.5 grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4 sm:gap-5"
              >
                {visibleDailyFree.map((movie) => (
                  <MovieCard
                    key={movie.id}
                    movie={movie}
                    isSaved={savedIds.has(movie.id)}
                    onOpenTheater={setTheaterMovie}
                    onToggleWatchlist={handleToggleWatchlist}
                  />
                ))}
              </div>
            </section>

            {visibleClassics.length > 0 && (
              <section
                aria-labelledby="classics-heading"
                className="border-t border-[#E8E6E1]/8 pt-8"
              >
                <h2 id="classics-heading" className="font-display text-lg font-medium text-[#E8E6E1]">
                  Classics
                </h2>
                <div
                  data-testid="movie-grid"
                  className="mt-3.5 grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4 sm:gap-5"
                >
                  {visibleClassics.map((movie) => {
                    const entry = progressMap[movie.id];
                    const frac =
                      entry && entry.duration > 0 ? entry.time / entry.duration : undefined;
                    return (
                      <MovieCard
                        key={movie.id}
                        movie={movie}
                        isSaved={savedIds.has(movie.id)}
                        progressFraction={frac}
                        onOpenTheater={setTheaterMovie}
                        onToggleWatchlist={handleToggleWatchlist}
                      />
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        ) : visibleMovies.length > 0 ? (
          <div
            data-testid={activeTab === 'archives' ? 'archives-grid' : 'movie-grid'}
            className="mt-6 grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4 sm:gap-5"
          >
            {visibleMovies.map((movie) => {
              const entry = progressMap[movie.id];
              const frac = entry && entry.duration > 0 ? entry.time / entry.duration : undefined;
              return (
                <MovieCard
                  key={movie.id}
                  movie={movie}
                  isSaved={savedIds.has(movie.id)}
                  progressFraction={frac}
                  onOpenTheater={setTheaterMovie}
                  onToggleWatchlist={handleToggleWatchlist}
                />
              );
            })}
          </div>
        ) : (
          <div className="mt-10 flex flex-col items-center justify-center rounded-2xl border border-[#E8E6E1]/8 bg-[#181A20] px-6 py-14 text-center">
            {activeTab === 'watchlist' && watchlist.length === 0 ? (
              <>
                <Bookmark className="h-7 w-7 text-[#D4A373]/75" aria-hidden="true" />
                <h2 className="mt-3 font-display text-lg font-medium text-[#E8E6E1]">
                  Nothing saved yet
                </h2>
                <button
                  type="button"
                  onClick={() => handleSelectTab('watch-free')}
                  className="mt-5 inline-flex min-h-[42px] items-center rounded-full bg-[#D4A373] px-5 py-2 text-xs font-semibold text-[#0E0F12] transition-opacity hover:opacity-90"
                >
                  Watch Free
                </button>
              </>
            ) : (
              <>
                <Film className="h-7 w-7 text-[#D4A373]/75" aria-hidden="true" />
                <h2 className="mt-3 font-display text-lg font-medium text-[#E8E6E1]">
                  No results
                </h2>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedGenre('All');
                      setReelsScope('all');
                    }}
                    className="inline-flex min-h-[40px] items-center rounded-full border border-[#E8E6E1]/15 px-4 py-2 text-xs font-medium text-[#E8E6E1] hover:border-[#D4A373]/50"
                  >
                    Reset
                  </button>
                  {activeTab !== 'archives' && searchQuery.trim() && (
                    <button
                      type="button"
                      onClick={() => handleSelectTab('archives')}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#D4A373] px-4 py-2 text-xs font-semibold text-[#0E0F12]"
                    >
                      <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Search Archives</span>
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </main>

      <footer className="mx-auto mt-12 max-w-6xl border-t border-[#E8E6E1]/8 px-4 py-5 text-xs text-[#9B9890] sm:px-6">
        <div className="flex items-center justify-between gap-2">
          <span>QuietCinema</span>
          <span>Offline ready · Local only</span>
        </div>
      </footer>

      <BottomNav
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        watchlistCount={watchlist.length}
      />

      {theaterMovie && (
        <TheaterModal
          movie={theaterMovie}
          relatedMovies={relatedMovies}
          isSaved={savedIds.has(theaterMovie.id)}
          onClose={() => {
            setTheaterMovie(null);
            setProgressMap(loadAllPlaybackProgress());
          }}
          onSelectMovie={(next) => {
            setTheaterMovie(next);
            setProgressMap(loadAllPlaybackProgress());
          }}
          onToggleWatchlist={handleToggleWatchlist}
        />
      )}

      <InstallModal
        isOpen={isInstallModalOpen}
        isInstallable={isInstallable}
        isInstalled={isInstalled}
        isIOS={isIOS}
        onNativeInstall={install}
        onClose={() => setIsInstallModalOpen(false)}
      />

      <SettingsModal
        isOpen={isSettingsOpen}
        tmdbKey={tmdbKey}
        watchlistCount={watchlist.length}
        onSaveTmdbKey={handleSaveTmdbKey}
        onClearWatchlist={() => setWatchlist([])}
        onClose={() => setIsSettingsOpen(false)}
      />
    </div>
  );
}
