import React from 'react';
import { Download, Search, Settings, X } from 'lucide-react';

interface TopBarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onSubmitSearch: () => void;
  searchPlaceholder?: string;
  isInstalled: boolean;
  onInstallClick: () => void;
  onOpenSettings: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  searchQuery,
  onSearchChange,
  onSubmitSearch,
  searchPlaceholder = 'Search…',
  isInstalled,
  onInstallClick,
  onOpenSettings,
}) => {
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmitSearch();
  };

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-[#E8E6E1]/8 bg-[#0E0F12]/92 backdrop-blur-md">
        <div className="mx-auto flex h-13 md:h-16 max-w-6xl items-center justify-between gap-3 md:gap-8 px-4 sm:px-6">
          {/* Brand wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="font-display text-xl md:text-[22px] font-medium tracking-tight text-[#E8E6E1] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D4A373] rounded"
          >
            QuietCinema
          </a>

          {/* Centered rounded search bar (desktop) */}
          <form
            onSubmit={handleSubmit}
            role="search"
            aria-label="Search"
            className="hidden md:flex flex-1 max-w-md items-center rounded-full border border-[#E8E6E1]/10 bg-[#181A20] px-3.5 py-1.5 transition-colors focus-within:border-[#D4A373]/60"
          >
            <Search className="h-4 w-4 shrink-0 text-[#9B9890]" aria-hidden="true" />
            <label htmlFor="desktop-film-search" className="sr-only">
              Search
            </label>
            <input
              id="desktop-film-search"
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full bg-transparent px-2.5 py-1 text-sm text-[#E8E6E1] placeholder-[#9B9890]/75 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#9B9890] hover:text-[#E8E6E1] focus-visible:outline-2 focus-visible:outline-[#D4A373]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </form>

          {/* Compact Install icon + Settings gear */}
          <div className="flex items-center gap-1.5 shrink-0">
            {!isInstalled && (
              <button
                type="button"
                onClick={onInstallClick}
                aria-label="Install app"
                title="Install app"
                data-testid="install-app-icon"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[#D4A373]/30 bg-[#D4A373]/10 text-[#D4A373] transition-colors hover:bg-[#D4A373]/20 focus-visible:outline-2 focus-visible:outline-[#D4A373]"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Settings"
              title="Settings"
              className="flex h-10 w-10 items-center justify-center rounded-full text-[#9B9890] transition-colors hover:bg-[#181A20] hover:text-[#E8E6E1] focus-visible:outline-2 focus-visible:outline-[#D4A373]"
            >
              <Settings className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile scrollable search bar (not sticky) */}
      <div className="md:hidden border-b border-[#E8E6E1]/6 bg-[#0E0F12] px-4 py-2.5">
        <form
          onSubmit={handleSubmit}
          role="search"
          aria-label="Search"
          className="flex items-center rounded-full border border-[#E8E6E1]/10 bg-[#181A20] px-3 py-1 focus-within:border-[#D4A373]/60"
        >
          <Search className="h-4 w-4 shrink-0 text-[#9B9890]" aria-hidden="true" />
          <label htmlFor="mobile-film-search" className="sr-only">
            Search
          </label>
          <input
            id="mobile-film-search"
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="min-w-0 flex-1 bg-transparent px-2 py-1 text-sm text-[#E8E6E1] placeholder-[#9B9890]/75 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#9B9890] hover:text-[#E8E6E1]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </form>
      </div>
    </>
  );
};
