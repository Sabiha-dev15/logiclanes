import { useMemo, useState } from 'react';
import { Bookmark, CircleHelp, Moon, Search, Sun, Trash2, X } from 'lucide-react';
import type { SolveResult } from '../../shared/types';
import { LANGUAGE_MAP } from '../utils/languages';

interface SidebarProps {
  history: SolveResult[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onToggleBookmark: (id: string) => void;
  onNewProgram: () => void;
  onClearHistory: () => void;
  onOpenGuide: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  history,
  activeId,
  onSelect,
  onDelete,
  onToggleBookmark,
  onNewProgram,
  onClearHistory,
  onOpenGuide,
  theme,
  onToggleTheme,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const [query, setQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'saved'>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return history.filter((item) => {
      if (filterMode === 'saved' && !item.bookmarked) return false;
      if (!q) return true;
      return (
        item.problemTitle.toLowerCase().includes(q) ||
        item.languageLabel.toLowerCase().includes(q) ||
        item.problemPrompt.toLowerCase().includes(q)
      );
    });
  }, [history, query, filterMode]);

  const content = (
    <div className="flex flex-col h-full bg-[#FFFFFF] dark:bg-[#111722] border-r border-[#E4E7EC] dark:border-[#232E3E]">
      <div className="p-4 border-b border-[#E4E7EC] dark:border-[#232E3E]">
        <div className="flex items-center justify-between gap-2 mb-3 lg:hidden">
          <span className="font-display font-semibold text-sm text-[#111827] dark:text-[#F1F5F9]">
            Library
          </span>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close library sidebar"
            className="p-1.5 rounded-md text-[#64748B] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#64748B] dark:text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search programs..."
            className="w-full pl-8 pr-3 py-2 text-xs bg-[#F8F9FB] dark:bg-[#0C1118] border border-[#E4E7EC] dark:border-[#232E3E] rounded-md text-[#111827] dark:text-[#F1F5F9] placeholder-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
          />
        </div>

        <div className="flex items-center gap-1 p-1 mt-3 bg-[#F1F4F8] dark:bg-[#0C1118] rounded-md">
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`flex-1 px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
              filterMode === 'all'
                ? 'bg-[#FFFFFF] text-[#111827] shadow-xs dark:bg-[#1E293B] dark:text-[#F1F5F9]'
                : 'text-[#64748B] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]'
            }`}
          >
            All ({history.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('saved')}
            className={`flex-1 px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
              filterMode === 'saved'
                ? 'bg-[#FFFFFF] text-[#111827] shadow-xs dark:bg-[#1E293B] dark:text-[#F1F5F9]'
                : 'text-[#64748B] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]'
            }`}
          >
            Saved ({history.filter((h) => h.bookmarked).length})
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-2.5 py-3">
        {filtered.length === 0 ? (
          <div className="px-3 py-8 text-center">
            <p className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">
              {history.length === 0
                ? 'No programs analyzed yet.'
                : filterMode === 'saved'
                  ? 'No bookmarked programs yet.'
                  : 'No matches for your search.'}
            </p>
            <p className="mt-1.5 text-xs text-[#64748B] dark:text-[#64748B]">
              {history.length === 0
                ? 'Generate solutions to build your study library.'
                : 'Try another filter or start a fresh program.'}
            </p>
            {history.length === 0 && (
              <button
                type="button"
                onClick={() => {
                  onNewProgram();
                  onCloseMobile();
                }}
                className="mt-4 px-3 py-1.5 text-xs font-medium text-[#2563EB] dark:text-[#60A5FA] hover:underline cursor-pointer"
              >
                Open composer
              </button>
            )}
          </div>
        ) : (
          <ul className="space-y-1">
            {filtered.map((item) => {
              const isActive = item.id === activeId;
              const langLabel = LANGUAGE_MAP[item.language]?.label ?? item.languageLabel;
              return (
                <li key={item.id}>
                  <div
                    className={`group flex items-start justify-between gap-2 px-3 py-2.5 rounded-md transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#EFF6FF] dark:bg-[#17253B] text-[#111827] dark:text-[#F1F5F9]'
                        : 'hover:bg-[#F8F9FB] dark:hover:bg-[#182130] text-[#334155] dark:text-[#CBD5E1]'
                    }`}
                    onClick={() => {
                      onSelect(item.id);
                      onCloseMobile();
                    }}
                  >
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-[13px] font-medium truncate ${
                          isActive ? 'text-[#1D4ED8] dark:text-[#7AB3FF]' : ''
                        }`}
                      >
                        {item.problemTitle}
                      </p>
                      <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-[#64748B] dark:text-[#8292A8]">
                        <span>{langLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{item.solutions.length} approaches</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0 opacity-80 group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleBookmark(item.id);
                        }}
                        title={item.bookmarked ? 'Remove bookmark' : 'Bookmark program'}
                        className={`p-1 rounded hover:bg-[#E2E8F0] dark:hover:bg-[#243146] cursor-pointer ${
                          item.bookmarked
                            ? 'text-[#B45309] dark:text-[#FBBF24]'
                            : 'text-[#94A3B8] hover:text-[#475569] dark:hover:text-[#CBD5E1]'
                        }`}
                      >
                        <Bookmark
                          className="w-3.5 h-3.5"
                          fill={item.bookmarked ? 'currentColor' : 'none'}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDelete(item.id);
                        }}
                        title="Delete from history"
                        className="p-1 rounded text-[#94A3B8] hover:text-[#B91C1C] dark:hover:text-[#F87171] hover:bg-[#FEE2E2]/60 dark:hover:bg-[#3B1E22] opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="p-3 border-t border-[#E4E7EC] dark:border-[#232E3E] space-y-1.5">
        <button
          type="button"
          onClick={() => {
            onOpenGuide();
            onCloseMobile();
          }}
          title="Open interactive tour and notes explaining every feature"
          className="w-full inline-flex items-center gap-2 px-2.5 py-2 text-xs font-medium text-[#475569] dark:text-[#CBD5E1] hover:bg-[#F1F4F8] dark:hover:bg-[#1A2433] rounded-md transition-colors whitespace-nowrap cursor-pointer"
        >
          <CircleHelp className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
          <span>Feature guide & tour</span>
        </button>

        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onToggleTheme}
            title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className="inline-flex items-center gap-2 px-2.5 py-2 text-xs font-medium text-[#475569] dark:text-[#CBD5E1] hover:bg-[#F1F4F8] dark:hover:bg-[#1A2433] rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            <span>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
          </button>

          {history.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              title="Delete all saved programs from browser history"
              className="px-2 py-1.5 text-xs text-[#64748B] hover:text-[#B91C1C] dark:text-[#8292A8] dark:hover:text-[#F87171] transition-colors whitespace-nowrap cursor-pointer"
            >
              Clear all
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-[264px] shrink-0 h-[calc(100vh-61px)] sticky top-[61px]">
        {content}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-[280px] max-w-[85vw] h-full shadow-xl">
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
