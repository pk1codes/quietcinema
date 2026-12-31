import React from 'react';
import { Archive, Bookmark, Compass, Film, Radio, Tv } from 'lucide-react';
import { TabId } from '../types/cinema';

interface BottomNavProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  watchlistCount: number;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onSelectTab,
  watchlistCount,
}) => {
  const items: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'watch-free', label: 'Free', icon: Film },
    { id: 'explore', label: 'Trailers', icon: Compass },
    { id: 'reels-cams', label: 'Reels', icon: Radio },
    { id: 'advertisements', label: 'Ads', icon: Tv },
    { id: 'archives', label: 'Archives', icon: Archive },
    {
      id: 'watchlist',
      label: watchlistCount > 0 ? `Saved (${watchlistCount})` : 'Saved',
      icon: Bookmark,
    },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-[#E8E6E1]/10 bg-[#0E0F12]/95 backdrop-blur-md"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <div className="grid h-14 grid-cols-6 items-center">
        {items.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 px-0.5 transition-colors focus-visible:outline-2 focus-visible:outline-[#D4A373] ${
                active ? 'text-[#D4A373]' : 'text-[#9B9890] hover:text-[#E8E6E1]'
              }`}
            >
              <Icon className="h-[17px] w-[17px]" aria-hidden="true" />
              <span className="text-[10px] font-medium tracking-tight whitespace-nowrap truncate max-w-full tabular-nums">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
