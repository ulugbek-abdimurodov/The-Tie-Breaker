import { useState } from 'react';
import { Minus, Plus, RotateCcw, EyeOff, Eye } from 'lucide-react';
import type { DecisionAnalysis, ProConItem } from '../types/decision';
import { calculateProsConsSummaries } from '../utils/scoring';

interface ProsConsViewProps {
  analysis: DecisionAnalysis;
  onUpdateWeight: (
    optionId: string,
    side: 'pros' | 'cons',
    itemId: string,
    nextWeight: number
  ) => void;
  onToggleDismiss: (
    optionId: string,
    side: 'pros' | 'cons',
    itemId: string
  ) => void;
  onAddItem: (
    optionId: string,
    side: 'pros' | 'cons',
    item: Omit<ProConItem, 'id'>
  ) => void;
  onResetWeights: () => void;
  hasCustomChanges: boolean;
}

const WEIGHT_LABELS: Record<number, string> = {
  1: 'Minor',
  2: 'Moderate',
  3: 'Strong',
  4: 'Major',
  5: 'Deal-breaker',
};

export function ProsConsView({
  analysis,
  onUpdateWeight,
  onToggleDismiss,
  onAddItem,
  onResetWeights,
  hasCustomChanges,
}: ProsConsViewProps) {
  const [selectedOptionId, setSelectedOptionId] = useState<string>(
    analysis.options[0]?.id ?? ''
  );
  const [addingSide, setAddingSide] = useState<'pros' | 'cons' | null>(null);
  const [draftPoint, setDraftPoint] = useState('');
  const [draftDetail, setDraftDetail] = useState('');
  const [draftWeight, setDraftWeight] = useState(3);

  const activeOption =
    analysis.options.find((o) => o.id === selectedOptionId) ?? analysis.options[0];
  const activeGroup = analysis.prosCons.find((g) => g.optionId === activeOption?.id);

  const { summaries, leaderId, isTie } = calculateProsConsSummaries(analysis);

  const handleCreateItem = (e: React.FormEvent, side: 'pros' | 'cons') => {
    e.preventDefault();
    if (!activeOption || !draftPoint.trim()) return;
    onAddItem(activeOption.id, side, {
      point: draftPoint.trim(),
      detail: draftDetail.trim() || 'Added by you as a personal factor.',
      weight: draftWeight,
      category: 'Personal',
      isCustom: true,
    });
    setDraftPoint('');
    setDraftDetail('');
    setDraftWeight(3);
    setAddingSide(null);
  };

  if (!activeOption || !activeGroup) {
    return null;
  }

  const renderColumn = (side: 'pros' | 'cons', items: ProConItem[]) => {
    const isPro = side === 'pros';
    const activeItems = items.filter((i) => !i.dismissed);
    const totalPoints = activeItems.reduce((sum, i) => sum + i.weight, 0);

    return (
      <div className="flex flex-col">
        <div className="flex items-baseline justify-between pb-3 border-b border-slate-200">
          <div className="flex items-baseline gap-2.5">
            <h3
              className={`text-sm font-semibold ${
                isPro ? 'text-emerald-800' : 'text-red-800'
              }`}
            >
              {isPro ? 'Pros' : 'Cons'}
            </h3>
            <span className="text-xs text-slate-500 tabular-nums">
              {activeItems.length} active
            </span>
          </div>
          <span
            className={`font-mono text-xs font-medium tabular-nums ${
              isPro ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {isPro ? '+' : '-'}
            {totalPoints} pts
          </span>
        </div>

        <ul className="divide-y divide-slate-200/80" role="list">
          {items.map((item) => {
            const dismissed = Boolean(item.dismissed);
            return (
              <li
                key={item.id}
                className={`py-4 transition-opacity ${
                  dismissed ? 'opacity-45' : 'opacity-100'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <p
                        className={`text-sm font-semibold text-slate-900 ${
                          dismissed ? 'line-through' : ''
                        }`}
                      >
                        {item.point}
                      </p>
                      <span className="text-xs text-slate-500">
                        · {item.category}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                      {item.detail}
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex items-center gap-1.5">
                    <span className="text-xs text-slate-500 mr-1">Weight</span>
                    <button
                      type="button"
                      disabled={dismissed || item.weight <= 1}
                      onClick={() =>
                        onUpdateWeight(activeOption.id, side, item.id, item.weight - 1)
                      }
                      aria-label={`Decrease weight for ${item.point}`}
                      className="w-7 h-7 inline-flex items-center justify-center rounded border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-35 disabled:cursor-not-allowed transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="font-mono text-xs font-semibold text-slate-900 w-5 text-center tabular-nums">
                      {item.weight}
                    </span>
                    <button
                      type="button"
                      disabled={dismissed || item.weight >= 5}
                      onClick={() =>
                        onUpdateWeight(activeOption.id, side, item.id, item.weight + 1)
                      }
                      aria-label={`Increase weight for ${item.point}`}
                      className="w-7 h-7 inline-flex items-center justify-center rounded border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-35 disabled:cursor-not-allowed transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-xs text-slate-500 ml-1">
                      {WEIGHT_LABELS[item.weight] ?? 'Strong'}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleDismiss(activeOption.id, side, item.id)}
                    className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded px-1.5 py-1"
                  >
                    {dismissed ? (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        Restore
                      </>
                    ) : (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        Ignore
                      </>
                    )}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>

        <div className="pt-3 mt-auto border-t border-slate-200/80">
          {addingSide === side ? (
            <form
              onSubmit={(e) => handleCreateItem(e, side)}
              className="space-y-2.5 bg-slate-50 border border-slate-200 rounded-lg p-3.5"
            >
              <input
                type="text"
                value={draftPoint}
                onChange={(e) => setDraftPoint(e.target.value)}
                placeholder={isPro ? 'Add your own pro...' : 'Add your own con...'}
                autoFocus
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-md focus:border-blue-600 focus:outline-none"
                required
              />
              <input
                type="text"
                value={draftDetail}
                onChange={(e) => setDraftDetail(e.target.value)}
                placeholder="Brief note or reason (optional)"
                className="w-full px-3 py-1.5 text-xs text-slate-700 bg-white border border-slate-200 rounded-md focus:border-blue-600 focus:outline-none"
              />
              <div className="flex items-center justify-between gap-2 pt-1">
                <label className="inline-flex items-center gap-2 text-xs text-slate-600">
                  Weight:
                  <select
                    value={draftWeight}
                    onChange={(e) => setDraftWeight(Number(e.target.value))}
                    className="bg-white border border-slate-200 rounded px-2 py-1 text-xs font-mono text-slate-900 focus:border-blue-600 focus:outline-none"
                  >
                    {[1, 2, 3, 4, 5].map((w) => (
                      <option key={w} value={w}>
                        {w} — {WEIGHT_LABELS[w]}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAddingSide(null);
                      setDraftPoint('');
                      setDraftDetail('');
                    }}
                    className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md"
                  >
                    Add
                  </button>
                </div>
              </div>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => {
                setAddingSide(side);
                setDraftPoint('');
                setDraftDetail('');
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 py-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
            >
              <Plus className="w-3.5 h-3.5" />
              {isPro ? 'Add a custom pro' : 'Add a custom con'}
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Live Weighted Balance Strip across all options */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Weighted Balance Ledger
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Adjust any item weight (1–5) or ignore factors that do not matter to you. Scores recalculate live.
            </p>
          </div>
          {hasCustomChanges && (
            <button
              type="button"
              onClick={onResetWeights}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 px-2.5 py-1.5 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset weights
            </button>
          )}
        </div>

        <div
          className={`grid grid-cols-1 gap-4 ${
            summaries.length === 2
              ? 'sm:grid-cols-2'
              : summaries.length === 3
                ? 'sm:grid-cols-3'
                : 'sm:grid-cols-2 lg:grid-cols-4'
          }`}
        >
          {summaries.map((sum) => {
            const isSelected = sum.optionId === activeOption.id;
            const isLeader = !isTie && leaderId === sum.optionId;
            return (
              <button
                key={sum.optionId}
                type="button"
                onClick={() => {
                  setSelectedOptionId(sum.optionId);
                  setAddingSide(null);
                }}
                className={`text-left p-4 rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  isSelected
                    ? 'border-blue-600 bg-blue-50/40'
                    : 'border-slate-200 bg-slate-50/40 hover:border-slate-300'
                }`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900 truncate">
                    {sum.optionName}
                  </span>
                  <span
                    className={`font-mono text-sm font-semibold tabular-nums shrink-0 ${
                      sum.netScore > 0
                        ? 'text-emerald-700'
                        : sum.netScore < 0
                          ? 'text-red-700'
                          : 'text-slate-700'
                    }`}
                  >
                    {sum.netScore > 0 ? `+${sum.netScore}` : sum.netScore}
                  </span>
                </div>

                <div className="mt-2.5 h-1.5 w-full bg-red-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 transition-all duration-200"
                    style={{ width: `${sum.favorabilityPct}%` }}
                  />
                </div>

                <div className="mt-2 flex items-center justify-between text-xs text-slate-500 tabular-nums">
                  <span>
                    +{sum.proPoints} pro · -{sum.conPoints} con
                  </span>
                  <span className="font-medium text-slate-700">
                    {isLeader ? 'Leading' : isTie ? 'Tied' : 'Inspect'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Option Pros & Cons 2-Column Detail */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="pb-5 mb-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
          <div>
            <h3 className="font-display text-xl font-semibold text-slate-900">
              {activeOption.name}
            </h3>
            <p className="text-sm text-slate-600 mt-1">{activeOption.tagline}</p>
          </div>
          <span className="text-xs text-slate-500 whitespace-nowrap">
            Showing option {analysis.options.findIndex((o) => o.id === activeOption.id) + 1} of{' '}
            {analysis.options.length}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-10">
          {renderColumn('pros', activeGroup.pros)}
          {renderColumn('cons', activeGroup.cons)}
        </div>
      </div>
    </div>
  );
}
