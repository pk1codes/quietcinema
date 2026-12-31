import React, { useEffect, useState } from 'react';
import { Check, Download, KeyRound, Smartphone, Trash2, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWA';

interface SettingsModalProps {
  isOpen: boolean;
  tmdbKey: string;
  watchlistCount: number;
  onSaveTmdbKey: (key: string) => void;
  onClearWatchlist: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  tmdbKey,
  watchlistCount,
  onSaveTmdbKey,
  onClearWatchlist,
  onClose,
}) => {
  const [draftKey, setDraftKey] = useState(tmdbKey);
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [confirmClearWatchlist, setConfirmClearWatchlist] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  useEffect(() => {
    setDraftKey(tmdbKey);
    setSavedFeedback(false);
    setConfirmClearWatchlist(false);
  }, [tmdbKey, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveTmdbKey(draftKey.trim());
    setSavedFeedback(true);
    window.setTimeout(() => setSavedFeedback(false), 2500);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-lg rounded-2xl border border-[#E8E6E1]/10 bg-[#181A20] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E8E6E1]/8 pb-4">
          <h2 id="settings-modal-title" className="font-display text-xl font-medium text-[#E8E6E1]">
            Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex h-10 w-10 items-center justify-center rounded-full text-[#9B9890] hover:bg-[#E8E6E1]/8 hover:text-[#E8E6E1] focus-visible:outline-2 focus-visible:outline-[#D4A373]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 space-y-6">
          {/* Optional TMDB Key Section */}
          <form onSubmit={handleSave} className="space-y-3">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[#D4A373]" aria-hidden="true" />
              <label htmlFor="tmdb-key-input" className="text-sm font-medium text-[#E8E6E1]">
                Optional TMDB API Key
              </label>
            </div>
            <p className="text-xs leading-relaxed text-[#9B9890]">
              QuietCinema works completely without any API key. If you have a free TMDB v3 key,
              paste it below to unlock live trending titles and global search inside Explore &amp;
              Trailers. Stored strictly in your browser&apos;s local storage.
            </p>
            <div className="flex gap-2">
              <input
                id="tmdb-key-input"
                type="password"
                value={draftKey}
                onChange={(e) => setDraftKey(e.target.value)}
                placeholder="Paste TMDB v3 API key (optional)"
                autoComplete="off"
                className="min-w-0 flex-1 rounded-xl border border-[#E8E6E1]/12 bg-[#0E0F12] px-3.5 py-2.5 text-sm text-[#E8E6E1] placeholder-[#9B9890]/60 focus:border-[#D4A373]/70 focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#D4A373] px-4 py-2 text-xs font-semibold text-[#0E0F12] transition-opacity hover:opacity-90 whitespace-nowrap"
              >
                {savedFeedback ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Saved</span>
                  </>
                ) : (
                  <span>Save Key</span>
                )}
              </button>
            </div>
            {tmdbKey && (
              <button
                type="button"
                onClick={() => {
                  setDraftKey('');
                  onSaveTmdbKey('');
                }}
                className="text-xs text-[#9B9890] hover:text-[#E8E6E1] underline"
              >
                Remove saved TMDB key
              </button>
            )}
          </form>

          {/* Install App / PWA */}
          <div className="border-t border-[#E8E6E1]/8 pt-5 space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Smartphone className="h-4 w-4 text-[#D4A373]" aria-hidden="true" />
                <span className="text-sm font-medium text-[#E8E6E1]">App Installation &amp; Offline</span>
              </div>
              {isInstalled ? (
                <span className="text-xs text-[#D4A373]">Installed</span>
              ) : isInstallable ? (
                <button
                  type="button"
                  onClick={install}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#D4A373] px-3.5 py-1.5 text-xs font-semibold text-[#0E0F12] hover:opacity-90"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Install App</span>
                </button>
              ) : isIOS ? (
                <button
                  type="button"
                  onClick={() => setShowIOSGuide((v) => !v)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#E8E6E1]/15 px-3.5 py-1.5 text-xs font-medium text-[#E8E6E1] hover:border-[#D4A373]/40"
                >
                  <span>Install on iOS</span>
                </button>
              ) : (
                <span className="text-xs text-[#9B9890]">PWA Ready</span>
              )}
            </div>
            <p className="text-xs leading-relaxed text-[#9B9890]">
              Your Watchlist and app shell are cached locally for calm offline browsing. Ready for
              Android TWA packaging by KapoorSons Digital Solutions.
            </p>
            {showIOSGuide && (
              <p className="rounded-xl border border-[#E8E6E1]/10 bg-[#0E0F12] p-3 text-xs text-[#E8E6E1]">
                Tap the Share button in Safari, then choose <strong>Add to Home Screen</strong>.
              </p>
            )}
          </div>

          {/* Local Watchlist Storage */}
          <div className="border-t border-[#E8E6E1]/8 pt-5 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-[#E8E6E1]">Local Watchlist</p>
              <p className="text-xs text-[#9B9890] tabular-nums">
                {watchlistCount} {watchlistCount === 1 ? 'film' : 'films'} stored locally on this
                device.
              </p>
            </div>
            {watchlistCount > 0 && !confirmClearWatchlist && (
              <button
                type="button"
                onClick={() => setConfirmClearWatchlist(true)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#E8E6E1]/12 px-3 py-1.5 text-xs font-medium text-[#9B9890] hover:border-red-400/40 hover:text-red-300"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear</span>
              </button>
            )}
            {confirmClearWatchlist && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClearWatchlist();
                    setConfirmClearWatchlist(false);
                  }}
                  className="rounded-lg bg-red-500/20 px-3 py-1.5 text-xs font-medium text-red-200 hover:bg-red-500/30"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearWatchlist(false)}
                  className="rounded-lg px-2 py-1.5 text-xs text-[#9B9890] hover:text-[#E8E6E1]"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
