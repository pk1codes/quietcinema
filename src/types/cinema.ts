export type TabId =
  | 'watch-free'
  | 'explore'
  | 'reels-cams'
  | 'advertisements'
  | 'archives'
  | 'watchlist';

export type ArchivePreset =
  | 'features'
  | 'silent'
  | 'scifi'
  | 'noir'
  | 'animation'
  | 'commercials'
  | 'prelinger';

export type MovieStreamKind = 'video' | 'youtube' | 'embed';

export type SleepTimerMinutes = 0 | 15 | 30 | 60;

export interface PosterPalette {
  bgFrom: string;
  bgTo: string;
  accent: string;
  motif: 'circle' | 'arch' | 'horizon' | 'prism' | 'frame' | 'wave';
}

export interface MovieItem {
  id: string;
  title: string;
  year: number;
  runtime: string;
  genres: string[];
  rating: string;
  synopsis: string;
  director?: string;
  cast?: string[];
  posterImage?: string;
  posterPalette: PosterPalette;
  streamKind: MovieStreamKind;
  videoUrl?: string;
  youtubeId?: string;
  embedUrl?: string;
  externalUrl?: string;
  archiveIdentifier?: string;
  archiveUrl?: string;
  sourceLabel: string;
  publishedAt?: string;
  isDailyFresh?: boolean;
  isLiveCam?: boolean;
}

export interface ArchiveDocRaw {
  identifier?: string;
  title?: string | string[];
  year?: string | number;
  description?: string | string[];
  creator?: string | string[];
  subject?: string | string[];
  runtime?: string;
  avg_rating?: number;
}

export interface TmdbMovieRaw {
  id: number;
  title?: string;
  release_date?: string;
  overview?: string;
  vote_average?: number;
  poster_path?: string | null;
  genre_ids?: number[];
}
