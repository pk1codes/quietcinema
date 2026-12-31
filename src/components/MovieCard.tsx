import React from 'react';
import { Bookmark, Play } from 'lucide-react';
import { MovieItem } from '../types/cinema';
import { prefetchArchiveCandidates } from '../utils/playerUtils';
import { PosterArtwork } from './PosterArtwork';

interface MovieCardProps {
  movie: MovieItem;
  isSaved: boolean;
  progressFraction?: number;
  onOpenTheater: (movie: MovieItem) => void;
  onToggleWatchlist: (movie: MovieItem) => void;
}

export const MovieCard: React.FC<MovieCardProps> = ({
  movie,
  isSaved,
  progressFraction,
  onOpenTheater,
  onToggleWatchlist,
}) => {
  const aspectClass = movie.isDailyFresh ? 'aspect-[16/10]' : 'aspect-[2/3]';

  const handleIntentPrefetch = () => {
    if (movie.streamKind === 'video' && movie.archiveIdentifier) {
      prefetchArchiveCandidates(movie.archiveIdentifier, movie.videoUrl);
    }
  };

  return (
    <article
      onMouseEnter={handleIntentPrefetch}
      onFocus={handleIntentPrefetch}
      className="group flex flex-col rounded-2xl border border-[#E8E6E1]/8 bg-[#181A20] p-2.5 sm:p-3 transition-colors duration-200 hover:border-[#D4A373]/30 hover:bg-[#1D2028]"
    >
      <button
        type="button"
        onClick={() => onOpenTheater(movie)}
        aria-label={`Play ${movie.title} (${movie.year})`}
        className="relative block w-full text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4A373] rounded-xl overflow-hidden"
      >
        <PosterArtwork movie={movie} aspectClass={aspectClass} />
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-xl bg-black/0 opacity-0 transition-opacity duration-200 group-hover:bg-black/35 group-hover:opacity-100">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#0E0F12]/85 text-[#D4A373] ring-1 ring-[#D4A373]/40">
            <Play className="h-5 w-5 translate-x-0.5 fill-current" aria-hidden="true" />
          </span>
        </div>

        {typeof progressFraction === 'number' && progressFraction > 0.01 && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-1 bg-black/60"
          >
            <div
              className="h-full bg-[#D4A373]"
              style={{ width: `${Math.min(100, Math.round(progressFraction * 100))}%` }}
            />
          </div>
        )}
      </button>

      <div className="mt-2.5 flex items-start justify-between gap-2 px-0.5">
        <button
          type="button"
          onClick={() => onOpenTheater(movie)}
          className="min-w-0 flex-1 text-left focus-visible:outline-2 focus-visible:outline-[#D4A373] rounded"
        >
          <h3 className="font-display text-sm sm:text-[15px] font-medium leading-snug text-[#E8E6E1] line-clamp-1 group-hover:text-[#D4A373] transition-colors">
            {movie.title}
          </h3>
          <p className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-[#9B9890] tabular-nums truncate">
            <span>{movie.year}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{movie.runtime}</span>
          </p>
        </button>

        <button
          type="button"
          onClick={() => onToggleWatchlist(movie)}
          aria-pressed={isSaved}
          aria-label={isSaved ? `Remove ${movie.title} from saved` : `Save ${movie.title}`}
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-[#D4A373] ${
            isSaved
              ? 'bg-[#D4A373]/15 text-[#D4A373]'
              : 'text-[#9B9890] hover:bg-[#E8E6E1]/8 hover:text-[#E8E6E1]'
          }`}
        >
          <Bookmark className={`h-3.5 w-3.5 ${isSaved ? 'fill-current' : ''}`} aria-hidden="true" />
        </button>
      </div>
    </article>
  );
};
