import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { DecisionAnalysis, ImpactLevel, SwotItem } from '../types/decision';

type SwotQuadrantKey = 'strengths' | 'weaknesses' | 'opportunities' | 'threats';

interface SwotAnalysisViewProps {
  analysis: DecisionAnalysis;
  onAddSwotItem: (
    optionId: string,
    quadrant: SwotQuadrantKey,
    item: Omit<SwotItem, 'id'>
  ) => void;
  onDeleteSwotItem: (
    optionId: string,
    quadrant: SwotQuadrantKey,
    itemId: string
  ) => void;
}

const QUADRANTS: Array<{
  key: SwotQuadrantKey;
  title: string;
  subtitle: string;
  titleClass: string;
}> = [
  {
    key: 'strengths',
    title: 'Strengths',
    subtitle: 'Internal · Helpful',
    titleClass: 'text-emerald-800',
  },
  {
    key: 'weaknesses',
    title: 'Weaknesses',
    subtitle: 'Internal · Harmful',
    titleClass: 'text-amber-800',
  },
  {
    key: 'opportunities',
    title: 'Opportunities',
    subtitle: 'External · Helpful',
    titleClass: 'text-blue-800',
  },
  {
    key: 'threats',
    title: 'Threats',
    subtitle: 'External · Harmful',
    titleClass: 'text-red-800',
  },
];

export function SwotAnalysisView({
  analysis,
  onAddSwotItem,
  onDeleteSwotItem,
}: SwotAnalysisViewProps) {
  const [selectedOptionId, setSelectedOptionId] = useState<string>(
    analysis.options[0]?.id ?? ''
  );
  const [addingQuadrant, setAddingQuadrant] = useState<SwotQuadrantKey | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftDetail, setDraftDetail] = useState('');
  const [draftImpact, setDraftImpact] = useState<ImpactLevel>('Medium');

  const activeOption =
    analysis.options.find((o) => o.id === selectedOptionId) ?? analysis.options[0];
  const activeSwot = analysis.swot.find((s) => s.optionId === activeOption?.id);

  if (!activeOption || !activeSwot) {
    return null;
  }

  const handleCreate = (e: React.FormEvent, quadrant: SwotQuadrantKey) => {
    e.preventDefault();
    if (!draftTitle.trim()) return;
    onAddSwotItem(activeOption.id, quadrant, {
      title: draftTitle.trim(),
      detail: draftDetail.trim() || 'Added to SWOT matrix.',
      impact: draftImpact,
      isCustom: true,
    });
    setDraftTitle('');
    setDraftDetail('');
    setDraftImpact('Medium');
    setAddingQuadrant(null);
  };

  return (
    <div className="space-y-5">
      {/* Option Selector Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            SWOT Matrix by Option
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Inspect internal strengths and weaknesses alongside external opportunities and threats.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Select option for SWOT analysis"
          className="inline-flex items-center p-1 bg-slate-200/70 rounded-lg self-start overflow-x-auto max-w-full"
        >
          {analysis.options.map((opt) => {
            const active = opt.id === activeOption.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setSelectedOptionId(opt.id);
                  setAddingQuadrant(null);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2x2 Architectural SWOT Grid */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50/50">
          <h3 className="font-display text-lg font-semibold text-slate-900">
            {activeOption.name}
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">{activeOption.tagline}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 divide-slate-200">
          {QUADRANTS.map((quad, index) => {
            const items = activeSwot[quad.key] ?? [];
            const borderClasses = [
              index === 0 ? 'md:border-r md:border-b border-slate-200' : '',
              index === 1 ? 'md:border-b border-slate-200' : '',
              index === 2 ? 'md:border-r border-slate-200' : '',
              index === 3 ? '' : '',
            ].join(' ');

            return (
              <div key={quad.key} className={`p-6 flex flex-col ${borderClasses}`}>
                <div className="flex items-baseline justify-between gap-2 pb-3 mb-4 border-b border-slate-200/80">
                  <h4 className={`text-sm font-semibold ${quad.titleClass}`}>
                    {quad.title}
                  </h4>
                  <span className="text-xs text-slate-500">{quad.subtitle}</span>
                </div>

                <ul className="space-y-4 flex-1" role="list">
                  {items.map((item) => (
                    <li key={item.id} className="group flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-x-2">
                          <p className="text-sm font-semibold text-slate-900">
                            {item.title}
                          </p>
                          <span className="text-xs text-slate-500">
                            · {item.impact} impact
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                          {item.detail}
                        </p>
                      </div>
                      {item.isCustom && (
                        <button
                          type="button"
                          onClick={() =>
                            onDeleteSwotItem(activeOption.id, quad.key, item.id)
                          }
                          aria-label={`Remove ${item.title}`}
                          className="p-1 text-slate-400 hover:text-red-700 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>

                <div className="pt-4 mt-4 border-t border-slate-100">
                  {addingQuadrant === quad.key ? (
                    <form
                      onSubmit={(e) => handleCreate(e, quad.key)}
                      className="space-y-2 bg-slate-50 border border-slate-200 rounded-lg p-3"
                    >
                      <input
                        type="text"
                        value={draftTitle}
                        onChange={(e) => setDraftTitle(e.target.value)}
                        placeholder={`Add to ${quad.title.toLowerCase()}...`}
                        autoFocus
                        required
                        className="w-full px-3 py-1.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-md focus:border-blue-600 focus:outline-none"
                      />
                      <input
                        type="text"
                        value={draftDetail}
                        onChange={(e) => setDraftDetail(e.target.value)}
                        placeholder="Short explanation (optional)"
                        className="w-full px-3 py-1.5 text-xs text-slate-700 bg-white border border-slate-200 rounded-md focus:border-blue-600 focus:outline-none"
                      />
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <select
                          value={draftImpact}
                          onChange={(e) => setDraftImpact(e.target.value as ImpactLevel)}
                          aria-label="Impact level"
                          className="bg-white border border-slate-200 rounded px-2 py-1 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
                        >
                          <option value="High">High impact</option>
                          <option value="Medium">Medium impact</option>
                          <option value="Low">Low impact</option>
                        </select>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setAddingQuadrant(null)}
                            className="px-2 py-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            className="px-3 py-1 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md"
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
                        setAddingQuadrant(quad.key);
                        setDraftTitle('');
                        setDraftDetail('');
                        setDraftImpact('Medium');
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add {quad.title.slice(0, -1).toLowerCase()}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
