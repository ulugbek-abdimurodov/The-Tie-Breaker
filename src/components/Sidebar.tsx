import { useState } from 'react';
import { Plus, Search, Trash2, X } from 'lucide-react';
import type { SavedDecision } from '../types/decision';
import { formatRelativeDate } from '../utils/scoring';

interface SidebarProps {
  decisions: SavedDecision[];
  activeId: string | null;
  onSelectDecision: (id: string) => void;
  onNewDecision: () => void;
  onDeleteDecision: (id: string) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  decisions,
  activeId,
  onSelectDecision,
  onNewDecision,
  onDeleteDecision,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const [search, setSearch] = useState('');

  const filtered = decisions.filter((item) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      item.analysis.title.toLowerCase().includes(q) ||
      item.question.toLowerCase().includes(q) ||
      item.analysis.options.some((opt) => opt.name.toLowerCase().includes(q))
    );
  });

  const content = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      <div className="flex items-center justify-between px-5 h-16 border-b border-slate-200 shrink-0">
        <button
          type="button"
          onClick={() => {
            onNewDecision();
            onCloseMobile();
          }}
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
        >
          The Tie Breaker
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close sidebar"
          className="lg:hidden p-2 -mr-2 text-slate-500 hover:text-slate-900 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-4 space-y-3 border-b border-slate-200 shrink-0">
        <button
          type="button"
          onClick={() => {
            onNewDecision();
            onCloseMobile();
          }}
          className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
        >
          <Plus className="w-4 h-4 shrink-0" />
          New Decision
        </button>

        {decisions.length > 0 && (
          <div className="relative">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter decisions..."
              aria-label="Filter saved decisions"
              className="w-full pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-blue-600 focus:outline-none transition-colors"
            />
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-3">
        <div className="px-2 pb-2 flex items-center justify-between text-xs font-medium text-slate-500">
          <span>Saved Decisions</span>
          <span className="font-mono tabular-nums">{decisions.length}</span>
        </div>

        {decisions.length === 0 ? (
          <div className="px-2 py-6 text-sm text-slate-500 leading-relaxed">
            Your analyzed decisions will appear here so you can revisit weights, compare frameworks, or refine assumptions anytime.
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-2 py-6 text-sm text-slate-500">
            No saved decisions match "{search}".
          </div>
        ) : (
          <ul className="space-y-1" role="list">
            {filtered.map((item) => {
              const isActive = item.id === activeId;
              return (
                <li key={item.id} className="group relative">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectDecision(item.id);
                      onCloseMobile();
                    }}
                    className={`w-full text-left px-3 py-2.5 pr-9 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                      isActive
                        ? 'bg-slate-100 text-slate-900'
                        : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <p className="text-sm font-medium truncate">{item.analysis.title}</p>
                    <p className="mt-0.5 text-xs text-slate-500 flex items-center gap-1.5 truncate">
                      <span className="tabular-nums">
                        {item.analysis.options.length} options
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatRelativeDate(item.updatedAt)}</span>
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteDecision(item.id);
                    }}
                    aria-label={`Delete ${item.analysis.title}`}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-red-700 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="px-5 py-3.5 border-t border-slate-200 text-xs text-slate-500 shrink-0">
        Saved locally in your browser
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-[268px] shrink-0 h-screen sticky top-0">
        {content}
      </aside>

      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-900/35"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[280px] max-w-[85vw] h-full shadow-xl">
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
