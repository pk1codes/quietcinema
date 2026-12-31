import React, { useEffect, useState } from 'react';
import { MovieItem } from '../types/cinema';

interface PosterArtworkProps {
  movie: MovieItem;
  aspectClass?: string;
}

export const PosterArtwork: React.FC<PosterArtworkProps> = ({
  movie,
  aspectClass = 'aspect-[2/3]',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);
  const { bgFrom, bgTo, accent, motif } = movie.posterPalette;

  useEffect(() => {
    setImgFailed(false);
    setImgLoaded(false);
  }, [movie.id, movie.posterImage]);

  const showImage = Boolean(movie.posterImage) && !imgFailed;

  return (
    <div
      className={`relative w-full overflow-hidden rounded-xl bg-[#14161B] ${aspectClass}`}
      style={{
        backgroundImage: `linear-gradient(165deg, ${bgFrom} 0%, ${bgTo} 100%)`,
      }}
    >
      {/* Always render architectural SVG artwork underneath while image loads or on fallback */}
      {(!showImage || !imgLoaded) && (
        <div className="relative flex h-full w-full flex-col justify-between p-4 sm:p-5 select-none">
          <svg
            aria-hidden="true"
            viewBox="0 0 200 260"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-25"
            preserveAspectRatio="xMidYMid slice"
          >
            {motif === 'circle' && (
              <>
                <circle cx="100" cy="118" r="56" stroke={accent} strokeWidth="1.2" fill="none" />
                <circle cx="100" cy="118" r="32" stroke={accent} strokeWidth="0.7" fill="none" strokeDasharray="3 4" />
              </>
            )}
            {motif === 'arch' && (
              <>
                <path d="M52 210 V106 A48 48 0 0 1 148 106 V210" stroke={accent} strokeWidth="1.2" fill="none" />
                <path d="M68 210 V110 A32 32 0 0 1 132 110 V210" stroke={accent} strokeWidth="0.7" fill="none" />
              </>
            )}
            {motif === 'horizon' && (
              <>
                <line x1="20" y1="145" x2="180" y2="145" stroke={accent} strokeWidth="1.2" />
                <circle cx="100" cy="145" r="36" stroke={accent} strokeWidth="0.9" fill="none" />
                <line x1="36" y1="162" x2="164" y2="162" stroke={accent} strokeWidth="0.6" />
              </>
            )}
            {motif === 'prism' && (
              <>
                <polygon points="100,48 156,162 44,162" stroke={accent} strokeWidth="1.1" fill="none" />
                <line x1="100" y1="48" x2="100" y2="190" stroke={accent} strokeWidth="0.6" />
              </>
            )}
            {motif === 'frame' && (
              <>
                <rect x="34" y="42" width="132" height="176" stroke={accent} strokeWidth="1" fill="none" />
                <rect x="46" y="54" width="108" height="152" stroke={accent} strokeWidth="0.6" fill="none" />
              </>
            )}
            {motif === 'wave' && (
              <>
                <path d="M20 120 Q60 90 100 120 T180 120" stroke={accent} strokeWidth="1.1" fill="none" />
                <path d="M20 140 Q60 110 100 140 T180 140" stroke={accent} strokeWidth="0.7" fill="none" />
              </>
            )}
          </svg>

          <div className="relative z-10 flex items-center justify-between text-[11px] text-[#9B9890] tabular-nums">
            <span>{movie.year}</span>
            <span className="truncate max-w-[65%]">{movie.sourceLabel}</span>
          </div>

          <div className="relative z-10 my-auto text-center">
            <p className="font-display text-base sm:text-lg font-medium leading-snug text-[#E8E6E1] line-clamp-3">
              {movie.title}
            </p>
            {movie.director && (
              <p className="mt-2 text-xs text-[#9B9890] truncate">{movie.director}</p>
            )}
          </div>

          <div className="relative z-10 flex items-center justify-center border-t border-[#E8E6E1]/10 pt-2 text-[11px] text-[#D4A373]">
            <span className="truncate">{movie.genres.slice(0, 2).join(' · ')}</span>
          </div>
        </div>
      )}

      {showImage && (
        <img
          src={movie.posterImage}
          alt={`${movie.title} (${movie.year}) poster`}
          loading="lazy"
          referrerPolicy="no-referrer"
          onLoad={() => setImgLoaded(true)}
          onError={() => setImgFailed(true)}
          className={`absolute inset-0 h-full w-full object-cover transition-all duration-500 ease-out group-hover:scale-[1.03] ${
            imgLoaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}

      {movie.isLiveCam && (
        <span
          aria-label="Live camera"
          className="pointer-events-none absolute top-2 left-2 z-20 inline-flex items-center gap-1 rounded-full bg-[#0E0F12]/80 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-[#E8E6E1] backdrop-blur-sm ring-1 ring-white/10"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-rose-500 animate-pulse" />
          <span>LIVE</span>
        </span>
      )}

      {/* Subtle border ring */}
      <div className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-inset ring-white/8" />
    </div>
  );
};
