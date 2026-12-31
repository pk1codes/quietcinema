import { ArchiveDocRaw, ArchivePreset, MovieItem, PosterPalette, TmdbMovieRaw } from '../types/cinema';

const WATCHLIST_KEY = 'quietcinema.watchlist.v1';
const TMDB_KEY_STORAGE = 'quietcinema.tmdb_api_key.v1';

const ARCHIVE_PALETTES: PosterPalette[] = [
  { bgFrom: '#1D2026', bgTo: '#0E0F12', accent: '#D4A373', motif: 'frame' },
  { bgFrom: '#221D19', bgTo: '#0F0D0B', accent: '#D4A373', motif: 'arch' },
  { bgFrom: '#1B2320', bgTo: '#0D100F', accent: '#D4A373', motif: 'horizon' },
  { bgFrom: '#211D25', bgTo: '#0F0D12', accent: '#D4A373', motif: 'circle' },
];

const TMDB_GENRE_MAP: Record<number, string> = {
  28: 'Action',
  12: 'Adventure',
  16: 'Animation',
  35: 'Comedy',
  80: 'Crime',
  99: 'Documentary',
  18: 'Drama',
  10751: 'Family',
  14: 'Fantasy',
  36: 'History',
  27: 'Horror',
  10402: 'Music',
  9648: 'Mystery',
  10749: 'Romance',
  878: 'Sci-Fi',
  53: 'Thriller',
  10752: 'War',
  37: 'Western',
};

export function filterMovies(movies: MovieItem[], query: string, genre: string): MovieItem[] {
  const normalizedQuery = query.trim().toLowerCase();
  const normalizedGenre = genre.trim().toLowerCase();

  return movies.filter((movie) => {
    const matchesGenre =
      !normalizedGenre ||
      normalizedGenre === 'all' ||
      movie.genres.some((g) => g.toLowerCase() === normalizedGenre);

    if (!matchesGenre) return false;
    if (!normalizedQuery) return true;

    const haystack = [
      movie.title,
      String(movie.year),
      movie.director ?? '',
      movie.synopsis,
      ...(movie.cast ?? []),
      ...movie.genres,
    ]
      .join(' ')
      .toLowerCase();

    return haystack.includes(normalizedQuery);
  });
}

export function getAvailableGenres(movies: MovieItem[]): string[] {
  const set = new Set<string>();
  for (const movie of movies) {
    for (const genre of movie.genres) {
      set.add(genre);
    }
  }
  return ['All', ...Array.from(set).sort((a, b) => a.localeCompare(b))];
}

export function getRelatedMovies(current: MovieItem, pool: MovieItem[], limit = 4): MovieItem[] {
  const candidates = pool.filter((item) => item.id !== current.id);
  const scored = candidates.map((item) => {
    const sharedGenres = item.genres.filter((g) => current.genres.includes(g)).length;
    const sameKind = item.streamKind === current.streamKind ? 1 : 0;
    return { item, score: sharedGenres * 3 + sameKind };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((entry) => entry.item);
}

export function formatPlaybackTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const secStr = secs < 10 ? `0${secs}` : `${secs}`;
  if (hrs > 0) {
    const minStr = mins < 10 ? `0${mins}` : `${mins}`;
    return `${hrs}:${minStr}:${secStr}`;
  }
  return `${mins}:${secStr}`;
}

export function formatCountdown(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '00:00';
  const total = Math.ceil(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function buildYouTubeEmbedUrl(youtubeId: string, autoplay = true): string {
  const cleanId = youtubeId.replace(/[^a-zA-Z0-9_-]/g, '');
  const params = new URLSearchParams({
    rel: '0',
    modestbranding: '1',
    playsinline: '1',
    enablejsapi: '1',
    ...(autoplay ? { autoplay: '1' } : {}),
  });
  return `https://www.youtube-nocookie.com/embed/${cleanId}?${params.toString()}`;
}

const ARCHIVE_COLLECTION_QUERIES: Record<ArchivePreset, string> = {
  features: 'collection:(feature_films)',
  silent: 'collection:(silent_films OR feature_films) AND (silent OR 191* OR 192*)',
  scifi: 'collection:(sci_fi_horror)',
  noir: 'collection:(film_noir)',
  animation: 'collection:(animationandcartoons)',
  commercials: 'collection:(classic_tv_commercials OR tv_commercials)',
  prelinger: 'collection:(prelinger)',
};

export function buildArchiveSearchUrl(
  query: string,
  rows = 18,
  scope: 'films' | 'ads' | ArchivePreset = 'films'
): string {
  const clean = query.replace(/[()":]/g, ' ').trim();
  const safeFilter = 'AND NOT subject:(nudie OR sex OR exploitation OR adult OR erotica)';

  let collectionClause = ARCHIVE_COLLECTION_QUERIES.features;
  if (scope === 'ads') {
    collectionClause = clean
      ? 'collection:(classic_tv_commercials OR tv_commercials OR prelinger)'
      : 'collection:(classic_tv_commercials OR tv_commercials) AND (commercial OR advertisement OR ad OR spot)';
  } else if (scope === 'films') {
    collectionClause = clean
      ? 'collection:(feature_films OR classic_tv OR sci_fi_horror OR film_noir)'
      : ARCHIVE_COLLECTION_QUERIES.features;
  } else {
    collectionClause = ARCHIVE_COLLECTION_QUERIES[scope] ?? ARCHIVE_COLLECTION_QUERIES.features;
  }

  const baseQuery = clean
    ? `(${clean}) AND ${collectionClause} AND mediatype:movies ${safeFilter}`
    : `${collectionClause} AND mediatype:movies ${safeFilter}`;

  const params = new URLSearchParams({
    q: baseQuery,
    output: 'json',
    rows: String(rows),
    page: '1',
  });

  const fields = ['identifier', 'title', 'year', 'description', 'creator', 'subject', 'runtime', 'avg_rating'];
  const fieldParams = fields.map((f) => `fl[]=${encodeURIComponent(f)}`).join('&');
  const sortParam = 'sort[]=downloads+desc';

  return `https://archive.org/advancedsearch.php?${params.toString()}&${fieldParams}&${sortParam}`;
}

function firstString(val: string | string[] | number | undefined): string {
  if (val === undefined || val === null) return '';
  if (Array.isArray(val)) return String(val[0] ?? '').trim();
  return String(val).trim();
}

function stripHtmlTags(raw: string): string {
  return raw.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

export function normalizeArchiveDocs(docs: ArchiveDocRaw[]): MovieItem[] {
  return docs
    .filter((doc) => typeof doc.identifier === 'string' && doc.identifier.trim().length > 0)
    .map((doc, idx) => {
      const id = doc.identifier!.trim();
      const rawTitle = firstString(doc.title) || id.replace(/[_-]+/g, ' ');
      const rawYear = Number.parseInt(firstString(doc.year), 10);
      const year = Number.isFinite(rawYear) && rawYear > 1880 && rawYear <= 2030 ? rawYear : 1950;
      const rawDesc = stripHtmlTags(firstString(doc.description));
      const synopsis =
        rawDesc.length > 0
          ? rawDesc.slice(0, 220) + (rawDesc.length > 220 ? '…' : '')
          : 'Archival public-domain feature preserved by the Internet Archive.';

      const creator = firstString(doc.creator);
      const subjectList = Array.isArray(doc.subject)
        ? doc.subject
        : typeof doc.subject === 'string'
        ? doc.subject.split(/[;,]/)
        : [];
      const genres = subjectList
        .map((s) => s.trim())
        .filter((s) => s.length > 2 && s.length < 18)
        .slice(0, 2);

      const palette = ARCHIVE_PALETTES[idx % ARCHIVE_PALETTES.length];
      const ratingVal =
        typeof doc.avg_rating === 'number' && doc.avg_rating > 0
          ? doc.avg_rating.toFixed(1)
          : 'PD';

      return {
        id: `archive-${id}`,
        title: rawTitle,
        year,
        runtime: firstString(doc.runtime) || 'Feature',
        genres: genres.length > 0 ? genres : ['Classic', 'Archive'],
        rating: ratingVal,
        director: creator || undefined,
        synopsis,
        posterImage: `https://archive.org/services/img/${encodeURIComponent(id)}`,
        posterPalette: palette,
        streamKind: 'video' as const,
        videoUrl: `https://archive.org/download/${encodeURIComponent(id)}/${encodeURIComponent(id)}_512kb.mp4`,
        archiveIdentifier: id,
        archiveUrl: `https://archive.org/details/${encodeURIComponent(id)}`,
        sourceLabel: 'Internet Archive',
      };
    });
}

export function normalizeTmdbMovies(
  results: TmdbMovieRaw[],
  trailerKeysById: Record<number, string> = {}
): MovieItem[] {
  return results
    .filter((item) => item && item.id && item.title)
    .map((item, idx) => {
      const yearNum = item.release_date ? Number.parseInt(item.release_date.slice(0, 4), 10) : 2024;
      const year = Number.isFinite(yearNum) ? yearNum : 2024;
      const genres = (item.genre_ids ?? [])
        .map((gid) => TMDB_GENRE_MAP[gid])
        .filter((name): name is string => Boolean(name))
        .slice(0, 2);

      const youtubeId = trailerKeysById[item.id];
      const palette = ARCHIVE_PALETTES[idx % ARCHIVE_PALETTES.length];

      return {
        id: `tmdb-${item.id}`,
        title: item.title!,
        year,
        runtime: 'Feature',
        genres: genres.length > 0 ? genres : ['Cinema'],
        rating: item.vote_average ? item.vote_average.toFixed(1) : '7.0',
        synopsis: item.overview || 'Curated cinema discovery via your TMDB key.',
        posterImage: item.poster_path
          ? `https://image.tmdb.org/t/p/w500${item.poster_path}`
          : undefined,
        posterPalette: palette,
        streamKind: 'youtube' as const,
        youtubeId,
        sourceLabel: 'TMDB',
      };
    });
}

export function loadWatchlistItems(storage?: Pick<Storage, 'getItem'>): MovieItem[] {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) return [];
  try {
    const raw = target.getItem(WATCHLIST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveWatchlistItems(items: MovieItem[], storage?: Pick<Storage, 'setItem'>): void {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) return;
  try {
    target.setItem(WATCHLIST_KEY, JSON.stringify(items));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function toggleWatchlistItem(items: MovieItem[], movie: MovieItem): MovieItem[] {
  const exists = items.some((entry) => entry.id === movie.id);
  if (exists) {
    return items.filter((entry) => entry.id !== movie.id);
  }
  return [movie, ...items];
}

export function loadTmdbKey(storage?: Pick<Storage, 'getItem'>): string {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) return '';
  try {
    return target.getItem(TMDB_KEY_STORAGE) ?? '';
  } catch {
    return '';
  }
}

export function saveTmdbKey(key: string, storage?: Pick<Storage, 'setItem' | 'removeItem'>): void {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) return;
  const trimmed = key.trim();
  try {
    if (trimmed) {
      target.setItem(TMDB_KEY_STORAGE, trimmed);
    } else {
      target.removeItem(TMDB_KEY_STORAGE);
    }
  } catch {
    // Ignore storage errors gracefully
  }
}

export interface DailyFeedPayload {
  updatedAt: string;
  freeReleases: MovieItem[];
  trailers: MovieItem[];
  advertisements?: MovieItem[];
}

const DAILY_FEED_CACHE_KEY = 'quietcinema.daily_feed.v1';
const CUSTOM_AD_COLLECTIONS_KEY = 'quietcinema.custom_ads.v1';

export function loadDailyFeedCache(storage?: Pick<Storage, 'getItem'>): DailyFeedPayload | null {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) return null;
  try {
    const raw = target.getItem(DAILY_FEED_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      Array.isArray(parsed.freeReleases) &&
      Array.isArray(parsed.trailers)
    ) {
      return parsed as DailyFeedPayload;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveDailyFeedCache(
  payload: DailyFeedPayload,
  storage?: Pick<Storage, 'setItem'>
): void {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) return;
  try {
    target.setItem(DAILY_FEED_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function loadCustomAdCollections(storage?: Pick<Storage, 'getItem'>): MovieItem[] {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) return [];
  try {
    const raw = target.getItem(CUSTOM_AD_COLLECTIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomAdCollections(
  items: MovieItem[],
  storage?: Pick<Storage, 'setItem'>
): void {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) return;
  try {
    target.setItem(CUSTOM_AD_COLLECTIONS_KEY, JSON.stringify(items.slice(0, 60)));
  } catch {
    // Ignore quota errors gracefully
  }
}

export interface ReelsCamsPayload {
  updatedAt: string;
  liveCams: MovieItem[];
  reels: MovieItem[];
}

const REELS_CAMS_CACHE_KEY = 'quietcinema.reels_cams.v1';
const CUSTOM_REELS_KEY = 'quietcinema.custom_reels.v1';

export function loadReelsCamsCache(storage?: Pick<Storage, 'getItem'>): ReelsCamsPayload | null {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) return null;
  try {
    const raw = target.getItem(REELS_CAMS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.liveCams) && Array.isArray(parsed.reels)) {
      return parsed as ReelsCamsPayload;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveReelsCamsCache(
  payload: ReelsCamsPayload,
  storage?: Pick<Storage, 'setItem'>
): void {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) return;
  try {
    target.setItem(REELS_CAMS_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function loadCustomReelsCache(storage?: Pick<Storage, 'getItem'>): MovieItem[] {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) return [];
  try {
    const raw = target.getItem(CUSTOM_REELS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomReelsCache(
  items: MovieItem[],
  storage?: Pick<Storage, 'setItem'>
): void {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) return;
  try {
    target.setItem(CUSTOM_REELS_KEY, JSON.stringify(items.slice(0, 60)));
  } catch {
    // Ignore quota errors gracefully
  }
}

