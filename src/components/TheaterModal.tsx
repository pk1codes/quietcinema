import React, { useCallback, useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  Bookmark,
  ExternalLink,
  Loader2,
  Maximize2,
  Minimize2,
  Moon,
  Pause,
  PictureInPicture2,
  Play,
  RotateCcw,
  RotateCw,
  Sun,
  Timer,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { MovieItem, SleepTimerMinutes } from '../types/cinema';
import {
  buildYouTubeEmbedUrl,
  formatCountdown,
  formatPlaybackTime,
} from '../utils/cinema';
import {
  clampSeekTime,
  computeBufferedFraction,
  loadPlaybackProgress,
  PLAYBACK_RATES,
  prefetchArchiveCandidates,
  savePlaybackProgress,
} from '../utils/playerUtils';
import { PosterArtwork } from './PosterArtwork';

interface TheaterModalProps {
  movie: MovieItem;
  relatedMovies: MovieItem[];
  isSaved: boolean;
  onClose: () => void;
  onSelectMovie: (movie: MovieItem) => void;
  onToggleWatchlist: (movie: MovieItem) => void;
}

const SLEEP_OPTIONS: { value: SleepTimerMinutes; label: string }[] = [
  { value: 0, label: 'Off' },
  { value: 15, label: '15m' },
  { value: 30, label: '30m' },
  { value: 60, label: '60m' },
];

export const TheaterModal: React.FC<TheaterModalProps> = ({
  movie,
  relatedMovies,
  isSaved,
  onClose,
  onSelectMovie,
  onToggleWatchlist,
}) => {
  const playerContainerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const hideControlsTimerRef = useRef<number | null>(null);
  const seekFeedbackTimerRef = useRef<number | null>(null);
  const lastSavedSecRef = useRef<number>(0);

  const [dimLights, setDimLights] = useState(false);
  const [sleepMinutes, setSleepMinutes] = useState<SleepTimerMinutes>(0);
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number>(0);
  const [sleepNotice, setSleepNotice] = useState(false);

  // Adaptive streaming & mirror failover state
  const [streamCandidates, setStreamCandidates] = useState<string[]>(() =>
    movie.videoUrl ? [movie.videoUrl] : []
  );
  const [candidateIndex, setCandidateIndex] = useState(0);
  const activeVideoUrl = streamCandidates[candidateIndex];

  // Player state
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedFraction, setBufferedFraction] = useState(0);
  const [volume, setVolume] = useState(0.9);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [seekBadge, setSeekBadge] = useState<string | null>(null);
  const [resumedLabel, setResumedLabel] = useState<string | null>(null);
  const [streamError, setStreamError] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [trailerPausedBySleep, setTrailerPausedBySleep] = useState(false);

  const canPip =
    typeof document !== 'undefined' &&
    Boolean(document.pictureInPictureEnabled) &&
    movie.streamKind === 'video';

  // Keep player controls visible on interaction, auto-hide cleanly after 2.6s during playback
  const revealControls = useCallback(() => {
    setControlsVisible(true);
    if (hideControlsTimerRef.current) {
      window.clearTimeout(hideControlsTimerRef.current);
    }
    hideControlsTimerRef.current = window.setTimeout(() => {
      if (videoRef.current && !videoRef.current.paused) {
        setControlsVisible(false);
      }
    }, 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (hideControlsTimerRef.current) window.clearTimeout(hideControlsTimerRef.current);
      if (seekFeedbackTimerRef.current) window.clearTimeout(seekFeedbackTimerRef.current);
    };
  }, []);

  // Resolve full candidate/mirror list (uses cached hover prefetch immediately when available)
  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setBufferedFraction(0);
    setStreamError(false);
    setIsBuffering(false);
    setSleepNotice(false);
    setTrailerPausedBySleep(false);
    setResumedLabel(null);
    setControlsVisible(true);
    setCandidateIndex(0);
    lastSavedSecRef.current = 0;

    const initial = movie.videoUrl ? [movie.videoUrl] : [];
    setStreamCandidates(initial);

    if (movie.streamKind === 'video' && movie.archiveIdentifier) {
      let cancelled = false;
      prefetchArchiveCandidates(movie.archiveIdentifier, movie.videoUrl).then((candidates) => {
        if (!cancelled && candidates.length > 0) {
          setStreamCandidates(candidates);
        }
      });
      return () => {
        cancelled = true;
      };
    }
  }, [movie.id, movie.videoUrl, movie.archiveIdentifier, movie.streamKind]);

  // Attach hls.js for .m3u8 streams or direct src for MP4, plus auto-resume from saved timestamp
  useEffect(() => {
    const video = videoRef.current;
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }
    if (!video || movie.streamKind !== 'video' || !activeVideoUrl || streamError) return;

    const isHlsSource = activeVideoUrl.toLowerCase().includes('.m3u8');

    if (isHlsSource && Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: true,
        backBufferLength: 30,
        maxBufferLength: 45,
      });
      hlsRef.current = hls;
      hls.loadSource(activeVideoUrl);
      hls.attachMedia(video);
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) {
          if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
            hls.startLoad();
          } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
            hls.recoverMediaError();
          } else {
            hls.destroy();
            setStreamError(true);
          }
        }
      });
    } else {
      video.src = activeVideoUrl;
    }

    video.playbackRate = playbackRate;
    video.volume = volume;
    video.muted = isMuted;

    // Gentle autoplay on direct click into Theater Mode
    video.play().catch(() => {
      // Browser autoplay policy fallback: keep poster + play button ready
    });

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [activeVideoUrl, movie.streamKind, streamError]);

  // Save final playback timestamp on close/switch
  useEffect(() => {
    return () => {
      const vid = videoRef.current;
      if (vid && movie.streamKind === 'video' && vid.duration > 0) {
        savePlaybackProgress(movie.id, vid.currentTime, vid.duration);
      }
    };
  }, [movie.id, movie.streamKind]);

  // Sleep timer countdown
  useEffect(() => {
    if (sleepMinutes === 0) {
      setSleepRemainingSec(0);
      return;
    }

    setSleepNotice(false);
    setSleepRemainingSec(sleepMinutes * 60);

    const interval = window.setInterval(() => {
      setSleepRemainingSec((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          if (videoRef.current && !videoRef.current.paused) {
            videoRef.current.pause();
          }
          if (movie.streamKind === 'youtube' || movie.streamKind === 'embed') {
            setTrailerPausedBySleep(true);
          }
          setIsPlaying(false);
          setSleepMinutes(0);
          setSleepNotice(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [sleepMinutes, movie.streamKind]);

  const triggerSeekFeedback = useCallback((text: string) => {
    setSeekBadge(text);
    if (seekFeedbackTimerRef.current) window.clearTimeout(seekFeedbackTimerRef.current);
    seekFeedbackTimerRef.current = window.setTimeout(() => setSeekBadge(null), 650);
  }, []);

  const seekBy = useCallback(
    (deltaSeconds: number) => {
      const video = videoRef.current;
      if (!video || !Number.isFinite(video.duration)) return;
      const next = clampSeekTime(video.currentTime + deltaSeconds, video.duration);
      video.currentTime = next;
      setCurrentTime(next);
      revealControls();
      triggerSeekFeedback(deltaSeconds > 0 ? `+${deltaSeconds}s` : `${deltaSeconds}s`);
    },
    [revealControls, triggerSeekFeedback]
  );

  const togglePlayPause = useCallback(() => {
    const video = videoRef.current;
    if (!video || streamError) return;
    revealControls();
    if (video.paused) {
      video.play().catch(() => {});
    } else {
      video.pause();
    }
  }, [streamError, revealControls]);

  const toggleFullscreen = useCallback(() => {
    const el = playerContainerRef.current;
    if (!el) return;
    revealControls();
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, [revealControls]);

  const togglePictureInPicture = useCallback(async () => {
    const video = videoRef.current;
    if (!video || !document.pictureInPictureEnabled) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else {
        await video.requestPictureInPicture();
      }
    } catch {
      // Ignore PiP rejection if browser blocks it
    }
  }, []);

  const cyclePlaybackRate = useCallback(() => {
    const idx = PLAYBACK_RATES.indexOf(playbackRate as (typeof PLAYBACK_RATES)[number]);
    const nextRate = PLAYBACK_RATES[(idx + 1) % PLAYBACK_RATES.length];
    setPlaybackRate(nextRate);
    if (videoRef.current) {
      videoRef.current.playbackRate = nextRate;
    }
    revealControls();
  }, [playbackRate, revealControls]);

  const adjustVolume = useCallback(
    (delta: number) => {
      const video = videoRef.current;
      const nextVol = Math.min(1, Math.max(0, Number((volume + delta).toFixed(2))));
      setVolume(nextVol);
      setIsMuted(nextVol === 0);
      if (video) {
        video.volume = nextVol;
        video.muted = nextVol === 0;
      }
      revealControls();
      triggerSeekFeedback(`${Math.round(nextVol * 100)}%`);
    },
    [volume, revealControls, triggerSeekFeedback]
  );

  // OS Media Session API for Android/iOS lock-screen & hardware media keys
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    try {
      ms.metadata = new MediaMetadata({
        title: movie.title,
        artist: movie.director || movie.sourceLabel,
        album: 'QuietCinema',
        artwork: movie.posterImage
          ? [{ src: movie.posterImage, sizes: '512x512', type: 'image/jpeg' }]
          : [],
      });
      ms.setActionHandler('play', () => videoRef.current?.play().catch(() => {}));
      ms.setActionHandler('pause', () => videoRef.current?.pause());
      ms.setActionHandler('seekbackward', () => seekBy(-10));
      ms.setActionHandler('seekforward', () => seekBy(10));
      ms.setActionHandler('seekto', (details) => {
        if (videoRef.current && typeof details.seekTime === 'number') {
          videoRef.current.currentTime = clampSeekTime(
            details.seekTime,
            videoRef.current.duration || 0
          );
        }
      });
    } catch {
      // Ignore unsupported mediaSession actions
    }
    return () => {
      try {
        ms.setActionHandler('play', null);
        ms.setActionHandler('pause', null);
        ms.setActionHandler('seekbackward', null);
        ms.setActionHandler('seekforward', null);
        ms.setActionHandler('seekto', null);
      } catch {
        // Ignore cleanup errors
      }
    };
  }, [movie.title, movie.director, movie.sourceLabel, movie.posterImage, seekBy]);

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  // Industry-standard keyboard shortcuts: Space/K, J/Left (-10s), L/Right (+10s), Up/Down (vol), M, F, P, Esc
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') {
        if (e.key === 'Escape') onClose();
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        if (document.fullscreenElement) {
          document.exitFullscreen?.().catch(() => {});
        } else {
          onClose();
        }
        return;
      }

      if ((e.key === 'f' || e.key === 'F') && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        toggleFullscreen();
        return;
      }

      if (movie.streamKind !== 'video') return;

      if (e.code === 'Space' || e.key === 'k' || e.key === 'K') {
        e.preventDefault();
        togglePlayPause();
      } else if (e.key === 'ArrowLeft' || e.key === 'j' || e.key === 'J') {
        e.preventDefault();
        seekBy(-10);
      } else if (e.key === 'ArrowRight' || e.key === 'l' || e.key === 'L') {
        e.preventDefault();
        seekBy(10);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        adjustVolume(0.1);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        adjustVolume(-0.1);
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        const vid = videoRef.current;
        if (vid) {
          const next = !isMuted;
          vid.muted = next;
          setIsMuted(next);
          revealControls();
        }
      } else if ((e.key === 'p' || e.key === 'P') && canPip) {
        e.preventDefault();
        togglePictureInPicture();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    movie.streamKind,
    onClose,
    togglePlayPause,
    toggleFullscreen,
    seekBy,
    adjustVolume,
    isMuted,
    revealControls,
    canPip,
    togglePictureInPicture,
  ]);

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextTime = Number(e.target.value);
    if (videoRef.current) {
      videoRef.current.currentTime = nextTime;
      setCurrentTime(nextTime);
      revealControls();
    }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextVol = Number(e.target.value);
    setVolume(nextVol);
    if (videoRef.current) {
      videoRef.current.volume = nextVol;
      videoRef.current.muted = nextVol === 0;
    }
    setIsMuted(nextVol === 0);
    revealControls();
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !isMuted;
    video.muted = nextMuted;
    setIsMuted(nextMuted);
    if (!nextMuted && volume === 0) {
      setVolume(0.7);
      video.volume = 0.7;
    }
    revealControls();
  };

  const handleVideoDoubleClick = (e: React.MouseEvent<HTMLVideoElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    if (clickX < rect.width * 0.35) {
      seekBy(-10);
    } else if (clickX > rect.width * 0.65) {
      seekBy(10);
    } else {
      toggleFullscreen();
    }
  };

  const handleVideoError = () => {
    // Seamless mirror failover: advance to next candidate MP4 before showing fallback card
    if (candidateIndex + 1 < streamCandidates.length) {
      setCandidateIndex((prev) => prev + 1);
      setIsBuffering(true);
      return;
    }
    setStreamError(true);
    setIsBuffering(false);
  };

  const updateBufferProgress = (vid: HTMLVideoElement) => {
    const ranges: { start: number; end: number }[] = [];
    for (let i = 0; i < vid.buffered.length; i++) {
      ranges.push({ start: vid.buffered.start(i), end: vid.buffered.end(i) });
    }
    setBufferedFraction(computeBufferedFraction(ranges, vid.currentTime, vid.duration || 0));
  };

  const playedPercent = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const bufferedPercent = Math.min(100, Math.max(playedPercent, bufferedFraction * 100));

  // Add autoplay=1 cleanly for Dailymotion/PeerTube embeds when opening Theater Mode
  const enhancedEmbedUrl = (() => {
    if (!movie.embedUrl) return undefined;
    try {
      const u = new URL(movie.embedUrl);
      if (u.hostname.includes('dailymotion.com')) {
        u.searchParams.set('autoplay', '1');
      } else {
        u.searchParams.set('autoplay', '1');
      }
      return u.toString();
    } catch {
      return movie.embedUrl;
    }
  })();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="theater-movie-title"
      className={`fixed inset-0 z-50 overflow-y-auto transition-colors duration-500 ${
        dimLights ? 'bg-black' : 'bg-[#0E0F12]/97 backdrop-blur-md'
      }`}
    >
      {/* Top Theater Control Bar */}
      <div
        className={`sticky top-0 z-20 transition-opacity duration-500 ${
          dimLights ? 'opacity-25 hover:opacity-100 focus-within:opacity-100' : 'opacity-100'
        }`}
      >
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="min-w-0">
            <p className="text-xs text-[#9B9890] truncate">{movie.sourceLabel}</p>
            <h2
              id="theater-movie-title"
              className="font-display text-lg sm:text-xl font-medium text-[#E8E6E1] truncate"
            >
              {movie.title}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDimLights((prev) => !prev)}
              aria-pressed={dimLights}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-[#D4A373] ${
                dimLights
                  ? 'border-[#D4A373]/50 bg-[#D4A373]/15 text-[#D4A373]'
                  : 'border-[#E8E6E1]/12 bg-[#181A20] text-[#E8E6E1] hover:border-[#D4A373]/40'
              }`}
            >
              {dimLights ? (
                <Sun className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{dimLights ? 'Lights On' : 'Dim Lights'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Theater Mode"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E8E6E1]/12 bg-[#181A20] text-[#E8E6E1] transition-colors hover:border-[#D4A373]/40 hover:text-[#D4A373] focus-visible:outline-2 focus-visible:outline-[#D4A373]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Theater Body */}
      <div className="mx-auto max-w-5xl px-4 pb-16 sm:px-6">
        {/* Video / Embed Stage */}
        <div
          ref={playerContainerRef}
          onMouseMove={revealControls}
          onTouchStart={revealControls}
          className="relative overflow-hidden rounded-2xl border border-[#E8E6E1]/10 bg-black shadow-2xl"
        >
          {movie.streamKind === 'video' && activeVideoUrl && !streamError ? (
            <div className="relative aspect-video w-full bg-black select-none">
              <video
                ref={videoRef}
                key={activeVideoUrl}
                poster={movie.posterImage}
                playsInline
                preload="auto"
                onClick={togglePlayPause}
                onDoubleClick={handleVideoDoubleClick}
                onPlay={() => {
                  setIsPlaying(true);
                  setIsBuffering(false);
                  revealControls();
                }}
                onPause={() => {
                  setIsPlaying(false);
                  setControlsVisible(true);
                  if (videoRef.current && videoRef.current.duration > 0) {
                    savePlaybackProgress(
                      movie.id,
                      videoRef.current.currentTime,
                      videoRef.current.duration
                    );
                  }
                }}
                onWaiting={() => setIsBuffering(true)}
                onPlaying={() => setIsBuffering(false)}
                onCanPlay={() => setIsBuffering(false)}
                onProgress={(e) => updateBufferProgress(e.currentTarget)}
                onLoadedMetadata={(e) => {
                  const vid = e.currentTarget;
                  setDuration(vid.duration || 0);
                  vid.volume = volume;
                  vid.playbackRate = playbackRate;

                  // Auto-resume saved playback progress seamlessly
                  const saved = loadPlaybackProgress(movie.id);
                  if (saved && vid.duration > 30 && saved.time < vid.duration - 15) {
                    vid.currentTime = saved.time;
                    setCurrentTime(saved.time);
                    setResumedLabel(formatPlaybackTime(saved.time));
                    window.setTimeout(() => setResumedLabel(null), 3200);
                  }
                }}
                onTimeUpdate={(e) => {
                  const vid = e.currentTarget;
                  setCurrentTime(vid.currentTime);
                  updateBufferProgress(vid);
                  if (
                    vid.duration > 0 &&
                    Math.abs(vid.currentTime - lastSavedSecRef.current) >= 5
                  ) {
                    lastSavedSecRef.current = vid.currentTime;
                    savePlaybackProgress(movie.id, vid.currentTime, vid.duration);
                  }
                }}
                onEnded={() => {
                  setIsPlaying(false);
                  setControlsVisible(true);
                  if (videoRef.current?.duration) {
                    savePlaybackProgress(
                      movie.id,
                      videoRef.current.duration,
                      videoRef.current.duration
                    );
                  }
                }}
                onError={handleVideoError}
                className="h-full w-full cursor-pointer object-contain bg-black"
              />

              {/* Subtle Buffering Spinner */}
              {isBuffering && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/20">
                  <Loader2
                    className="h-10 w-10 animate-spin text-[#D4A373]"
                    aria-label="Buffering video"
                  />
                </div>
              )}

              {/* Transient Seek / Volume Feedback Pill */}
              {(seekBadge || resumedLabel) && (
                <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 rounded-full bg-[#0E0F12]/85 px-3.5 py-1 text-xs font-medium text-[#D4A373] ring-1 ring-[#D4A373]/30 backdrop-blur-sm">
                  {seekBadge || `Resumed · ${resumedLabel}`}
                </div>
              )}

              {/* Center play button when paused and not buffering */}
              {!isPlaying && !isBuffering && (
                <button
                  type="button"
                  onClick={togglePlayPause}
                  aria-label={`Play ${movie.title}`}
                  className="absolute inset-0 flex items-center justify-center bg-black/25 transition-colors hover:bg-black/15 focus-visible:outline-2 focus-visible:outline-[#D4A373]"
                >
                  <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#0E0F12]/90 text-[#D4A373] ring-1 ring-[#D4A373]/50 shadow-lg">
                    <Play className="h-7 w-7 translate-x-0.5 fill-current" aria-hidden="true" />
                  </span>
                </button>
              )}

              {/* Auto-hiding Industry-Grade Bottom Control Bar */}
              <div
                className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/65 to-transparent px-4 pb-3 pt-10 transition-opacity duration-300 ${
                  controlsVisible || !isPlaying
                    ? 'opacity-100'
                    : 'pointer-events-none opacity-0'
                }`}
              >
                {/* Dual-Layer Buffered + Played Progress Scrub Track */}
                <div className="relative mb-2.5 flex h-4 items-center">
                  <div className="pointer-events-none relative h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                    <div
                      className="absolute inset-y-0 left-0 bg-white/30 transition-[width] duration-150"
                      style={{ width: `${bufferedPercent}%` }}
                    />
                    <div
                      className="absolute inset-y-0 left-0 bg-[#D4A373]"
                      style={{ width: `${playedPercent}%` }}
                    />
                  </div>
                  <label htmlFor="theater-seek" className="sr-only">
                    Seek playback position
                  </label>
                  <input
                    id="theater-seek"
                    type="range"
                    min={0}
                    max={duration || 100}
                    step={0.25}
                    value={currentTime}
                    onChange={handleSeek}
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  />
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1 sm:gap-2">
                    <button
                      type="button"
                      onClick={togglePlayPause}
                      aria-label={isPlaying ? 'Pause' : 'Play'}
                      className="flex h-9 w-9 items-center justify-center rounded-full text-[#E8E6E1] hover:bg-white/10 hover:text-[#D4A373] focus-visible:outline-2 focus-visible:outline-[#D4A373]"
                    >
                      {isPlaying ? (
                        <Pause className="h-4 w-4 fill-current" aria-hidden="true" />
                      ) : (
                        <Play className="h-4 w-4 translate-x-0.5 fill-current" aria-hidden="true" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => seekBy(-10)}
                      aria-label="Rewind 10 seconds"
                      title="Rewind 10s (J / Left)"
                      className="flex h-9 w-9 items-center justify-center rounded-full text-[#E8E6E1] hover:bg-white/10 hover:text-[#D4A373]"
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() => seekBy(10)}
                      aria-label="Forward 10 seconds"
                      title="Forward 10s (L / Right)"
                      className="flex h-9 w-9 items-center justify-center rounded-full text-[#E8E6E1] hover:bg-white/10 hover:text-[#D4A373]"
                    >
                      <RotateCw className="h-4 w-4" aria-hidden="true" />
                    </button>

                    <span className="ml-1 text-xs text-[#E8E6E1]/90 tabular-nums whitespace-nowrap">
                      {formatPlaybackTime(currentTime)} / {formatPlaybackTime(duration)}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 sm:gap-2">
                    <div className="hidden sm:flex items-center gap-1.5 mr-1">
                      <button
                        type="button"
                        onClick={toggleMute}
                        aria-label={isMuted ? 'Unmute' : 'Mute'}
                        className="flex h-9 w-9 items-center justify-center rounded-full text-[#E8E6E1] hover:bg-white/10"
                      >
                        {isMuted || volume === 0 ? (
                          <VolumeX className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Volume2 className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                      <label htmlFor="theater-volume" className="sr-only">
                        Volume
                      </label>
                      <input
                        id="theater-volume"
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={isMuted ? 0 : volume}
                        onChange={handleVolumeChange}
                        className="h-1 w-16 cursor-pointer accent-[#D4A373]"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={cyclePlaybackRate}
                      aria-label={`Playback speed ${playbackRate}x`}
                      title="Playback speed"
                      className="flex h-8 min-w-[38px] items-center justify-center rounded-full px-2 text-xs font-medium text-[#E8E6E1] hover:bg-white/10 hover:text-[#D4A373] tabular-nums"
                    >
                      {playbackRate}x
                    </button>

                    {canPip && (
                      <button
                        type="button"
                        onClick={togglePictureInPicture}
                        aria-label="Picture in Picture"
                        title="Picture in Picture (P)"
                        className="hidden sm:flex h-9 w-9 items-center justify-center rounded-full text-[#E8E6E1] hover:bg-white/10 hover:text-[#D4A373]"
                      >
                        <PictureInPicture2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={toggleFullscreen}
                      aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                      className="flex h-9 w-9 items-center justify-center rounded-full text-[#E8E6E1] hover:bg-white/10 hover:text-[#D4A373] focus-visible:outline-2 focus-visible:outline-[#D4A373]"
                    >
                      {isFullscreen ? (
                        <Minimize2 className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Maximize2 className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : movie.streamKind === 'youtube' && movie.youtubeId && !trailerPausedBySleep ? (
            <div className="relative aspect-video w-full bg-black">
              <iframe
                key={movie.youtubeId}
                src={buildYouTubeEmbedUrl(movie.youtubeId, true)}
                title={`${movie.title} player`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
                className="h-full w-full border-0"
              />
            </div>
          ) : movie.streamKind === 'embed' && enhancedEmbedUrl && !trailerPausedBySleep ? (
            <div className="relative aspect-video w-full bg-black">
              <iframe
                key={enhancedEmbedUrl}
                src={enhancedEmbedUrl}
                title={`${movie.title} player`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
                className="h-full w-full border-0"
              />
            </div>
          ) : (
            /* Graceful fallback */
            <div className="flex aspect-video w-full flex-col items-center justify-center bg-[#14161B] px-6 text-center">
              <p className="font-display text-xl text-[#E8E6E1]">
                {trailerPausedBySleep
                  ? 'Sleep timer ended'
                  : 'Direct video stream is temporarily unavailable'}
              </p>
              <p className="mt-2 max-w-md text-sm text-[#9B9890]">
                {trailerPausedBySleep
                  ? 'Playback was gently paused for rest. Resume anytime below.'
                  : 'Open the original source link below to continue watching smoothly.'}
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                {trailerPausedBySleep && (
                  <button
                    type="button"
                    onClick={() => setTrailerPausedBySleep(false)}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#D4A373] px-5 py-2 text-sm font-medium text-[#0E0F12] transition-opacity hover:opacity-90"
                  >
                    <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                    <span>Resume</span>
                  </button>
                )}
                {movie.archiveUrl && (
                  <a
                    href={movie.archiveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#D4A373] px-5 py-2 text-sm font-medium text-[#0E0F12] transition-opacity hover:opacity-90"
                  >
                    <span>Open on Archive.org</span>
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </a>
                )}
                {movie.streamKind === 'youtube' && !movie.youtubeId && (
                  <a
                    href={`https://www.youtube.com/results?search_query=${encodeURIComponent(
                      `${movie.title} ${movie.year} official trailer`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#E8E6E1]/15 bg-[#181A20] px-5 py-2 text-sm font-medium text-[#E8E6E1] hover:border-[#D4A373]/40"
                  >
                    <span>Find on YouTube</span>
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Sleep notice */}
        {sleepNotice && (
          <div
            role="status"
            className="mt-4 flex items-center justify-between rounded-xl border border-[#D4A373]/30 bg-[#181A20] px-4 py-3 text-sm text-[#E8E6E1]"
          >
            <span>Sleep timer finished — playback gently paused.</span>
            <button
              type="button"
              onClick={() => setSleepNotice(false)}
              className="text-xs font-medium text-[#D4A373] hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Controls & Metadata Below Player */}
        <div
          className={`mt-6 transition-opacity duration-500 ${
            dimLights ? 'opacity-20 hover:opacity-100 focus-within:opacity-100' : 'opacity-100'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E8E6E1]/8 pb-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9B9890] mr-1">
                <Timer className="h-4 w-4 text-[#D4A373]" aria-hidden="true" />
                <span>Sleep Timer</span>
              </span>
              <div
                role="group"
                aria-label="Sleep Timer"
                className="inline-flex items-center rounded-full border border-[#E8E6E1]/10 bg-[#181A20] p-1"
              >
                {SLEEP_OPTIONS.map((opt) => {
                  const active = sleepMinutes === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setSleepMinutes(opt.value)}
                      aria-pressed={active}
                      className={`min-h-[34px] rounded-full px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#D4A373] ${
                        active
                          ? 'bg-[#D4A373] text-[#0E0F12]'
                          : 'text-[#9B9890] hover:text-[#E8E6E1]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              {sleepMinutes > 0 && sleepRemainingSec > 0 && (
                <span className="ml-1 text-xs text-[#D4A373] tabular-nums">
                  {formatCountdown(sleepRemainingSec)} remaining
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {movie.archiveUrl && !streamError && (
                <a
                  href={movie.archiveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#E8E6E1]/10 bg-[#181A20] px-4 py-2 text-xs font-medium text-[#9B9890] transition-colors hover:border-[#D4A373]/40 hover:text-[#E8E6E1]"
                >
                  <span>Open on Archive.org</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
              {movie.streamKind === 'youtube' && movie.youtubeId && (
                <a
                  href={`https://www.youtube.com/watch?v=${encodeURIComponent(movie.youtubeId)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#E8E6E1]/10 bg-[#181A20] px-4 py-2 text-xs font-medium text-[#9B9890] transition-colors hover:border-[#D4A373]/40 hover:text-[#E8E6E1]"
                >
                  <span>Open on YouTube</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
              {movie.streamKind === 'embed' && movie.externalUrl && (
                <a
                  href={movie.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#E8E6E1]/10 bg-[#181A20] px-4 py-2 text-xs font-medium text-[#9B9890] transition-colors hover:border-[#D4A373]/40 hover:text-[#E8E6E1]"
                >
                  <span>Open Source</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}

              <button
                type="button"
                onClick={() => onToggleWatchlist(movie)}
                aria-pressed={isSaved}
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-full px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#D4A373] ${
                  isSaved
                    ? 'bg-[#D4A373] text-[#0E0F12]'
                    : 'border border-[#E8E6E1]/15 bg-[#181A20] text-[#E8E6E1] hover:border-[#D4A373]/50'
                }`}
              >
                <Bookmark className={`h-3.5 w-3.5 ${isSaved ? 'fill-current' : ''}`} aria-hidden="true" />
                <span>{isSaved ? 'Saved to Watchlist' : 'Save to Watchlist'}</span>
              </button>
            </div>
          </div>

          <div className="mt-6 grid gap-6 md:grid-cols-3">
            <div className="md:col-span-2 space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-sm text-[#9B9890] tabular-nums">
                <span>{movie.year}</span>
                <span aria-hidden="true">·</span>
                <span>{movie.runtime}</span>
                <span aria-hidden="true">·</span>
                <span>{movie.genres.join(' / ')}</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#D4A373]">{movie.rating}</span>
              </div>
              <p className="max-w-2xl text-base leading-relaxed text-[#E8E6E1]/90">
                {movie.synopsis}
              </p>
              {movie.streamKind === 'video' && (
                <p className="text-xs text-[#9B9890]">
                  Space play/pause · J/L ±10s · P Picture-in-Picture · F fullscreen · Esc close
                </p>
              )}
            </div>

            <div className="space-y-2 text-sm text-[#9B9890]">
              {movie.director && (
                <div>
                  <span className="text-xs text-[#9B9890]/75 block">Directed by</span>
                  <span className="text-[#E8E6E1]">{movie.director}</span>
                </div>
              )}
              {movie.cast && movie.cast.length > 0 && (
                <div className="pt-1">
                  <span className="text-xs text-[#9B9890]/75 block">Featuring</span>
                  <span className="text-[#E8E6E1]">{movie.cast.join(', ')}</span>
                </div>
              )}
            </div>
          </div>

          {relatedMovies.length > 0 && (
            <section aria-label="Related films" className="mt-10 border-t border-[#E8E6E1]/8 pt-8">
              <h3 className="font-display text-lg font-medium text-[#E8E6E1]">
                More to watch
              </h3>
              <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
                {relatedMovies.map((rel) => (
                  <button
                    key={rel.id}
                    type="button"
                    aria-label={`Watch ${rel.title} (${rel.year})`}
                    onClick={() => onSelectMovie(rel)}
                    className="group flex flex-col rounded-xl border border-[#E8E6E1]/8 bg-[#181A20] p-2.5 text-left transition-colors hover:border-[#D4A373]/35 focus-visible:outline-2 focus-visible:outline-[#D4A373]"
                  >
                    <PosterArtwork movie={rel} aspectClass="aspect-[2/3]" />
                    <p className="mt-2.5 font-display text-sm font-medium text-[#E8E6E1] line-clamp-1 group-hover:text-[#D4A373]">
                      {rel.title}
                    </p>
                    <p className="mt-0.5 text-xs text-[#9B9890] tabular-nums">
                      {rel.year} · {rel.runtime}
                    </p>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
