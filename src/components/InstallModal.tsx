import React, { useEffect } from 'react';
import { CheckCircle2, Download, ExternalLink, PlusSquare, Share, Smartphone, X } from 'lucide-react';

interface InstallModalProps {
  isOpen: boolean;
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  onNativeInstall: () => Promise<boolean>;
  onClose: () => void;
}

export const InstallModal: React.FC<InstallModalProps> = ({
  isOpen,
  isInstallable,
  isInstalled,
  isIOS,
  onNativeInstall,
  onClose,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const currentUrl = typeof window !== 'undefined' ? window.location.href : '/';
  const inIframe = typeof window !== 'undefined' && window.self !== window.top;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-[#E8E6E1]/12 bg-[#181A20] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#D4A373]/15 text-[#D4A373] ring-1 ring-[#D4A373]/30">
              <Smartphone className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="install-modal-title" className="font-display text-lg font-medium text-[#E8E6E1]">
                Install QuietCinema
              </h2>
              <p className="text-xs text-[#9B9890]">App icon · Offline ready</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close install dialog"
            className="flex h-9 w-9 items-center justify-center rounded-full text-[#9B9890] transition-colors hover:bg-[#E8E6E1]/10 hover:text-[#E8E6E1]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 space-y-3">
          {isInstalled ? (
            <div className="flex items-center gap-3 rounded-xl border border-[#D4A373]/30 bg-[#0E0F12] p-4 text-sm text-[#E8E6E1]">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-[#D4A373]" aria-hidden="true" />
              <span>Installed on this device.</span>
            </div>
          ) : isInstallable ? (
            <button
              type="button"
              onClick={async () => {
                const ok = await onNativeInstall();
                if (ok) onClose();
              }}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#D4A373] px-4 py-2.5 text-sm font-semibold text-[#0E0F12] transition-opacity hover:opacity-90"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Install App</span>
            </button>
          ) : isIOS ? (
            <div className="space-y-2.5 rounded-xl border border-[#E8E6E1]/10 bg-[#0E0F12] p-4 text-xs text-[#E8E6E1]">
              <div className="flex items-center gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#181A20] text-[#D4A373]">
                  <Share className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span>1. Tap Share in Safari</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#181A20] text-[#D4A373]">
                  <PlusSquare className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span>2. Tap &ldquo;Add to Home Screen&rdquo;</span>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5 rounded-xl border border-[#E8E6E1]/10 bg-[#0E0F12] p-4 text-xs text-[#E8E6E1]">
              {inIframe && (
                <div className="flex items-center gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#181A20] text-[#D4A373]">
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <span>1. Open in its own browser tab</span>
                </div>
              )}
              <div className="flex items-center gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#181A20] text-[#D4A373]">
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span>{inIframe ? '2. Tap browser Install icon' : 'Tap browser menu → Install app'}</span>
              </div>
            </div>
          )}

          {!isInstalled && inIframe && (
            <a
              href={currentUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#D4A373]/40 bg-[#D4A373]/12 px-4 py-2.5 text-sm font-medium text-[#D4A373] transition-colors hover:bg-[#D4A373]/20"
            >
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              <span>Open App Tab</span>
            </a>
          )}
        </div>
      </div>
    </div>
  );
};
