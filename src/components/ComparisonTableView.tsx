import { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import type { DecisionAnalysis } from '../types/decision';
import { calculateMatrixSummaries } from '../utils/scoring';

interface ComparisonTableViewProps {
  analysis: DecisionAnalysis;
  onUpdateCriterionWeight: (criterionId: string, weight: number) => void;
  onUpdateCellScore: (criterionId: string, optionId: string, nextScore: number) => void;
  onAddCriterion: (criterionName: string) => Promise<void>;
  isAddingCriterion: boolean;
  addCriterionError: string | null;
}

export function ComparisonTableView({
  analysis,
  onUpdateCriterionWeight,
  onUpdateCellScore,
  onAddCriterion,
  isAddingCriterion,
  addCriterionError,
}: ComparisonTableViewProps) {
  const [newCriterion, setNewCriterion] = useState('');
  const { summaries, leaderId, isTie } = calculateMatrixSummaries(analysis);

  const handleSubmitCriterion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCriterion.trim() || isAddingCriterion) return;
    const name = newCriterion.trim();
    await onAddCriterion(name);
    setNewCriterion('');
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Weighted Comparison Matrix
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Set each criterion priority (1x–3x) or fine-tune any 1–10 score to reflect your priorities.
            </p>
          </div>
          <span className="text-xs text-slate-500 tabular-nums whitespace-nowrap">
            {analysis.comparisonCriteria.length} criteria · {analysis.options.length} options
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left min-w-[680px]">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200">
                <th
                  scope="col"
                  className="py-3.5 px-5 text-xs font-semibold text-slate-600 w-[260px]"
                >
                  Criterion &amp; Priority
                </th>
                {analysis.options.map((opt) => {
                  const isLeader = !isTie && leaderId === opt.id;
                  return (
                    <th
                      key={opt.id}
                      scope="col"
                      className="py-3.5 px-5 text-xs font-semibold text-slate-900 border-l border-slate-200/80 align-top"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900">
                          {opt.name}
                        </span>
                        {isLeader && (
                          <span className="text-xs font-medium text-blue-700 whitespace-nowrap">
                            Leading
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs font-normal text-slate-500 line-clamp-1">
                        {opt.tagline}
                      </p>
                    </th>
                  );
                })}
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-200">
              {analysis.comparisonCriteria.map((criterion) => {
                const maxScoreInRow = Math.max(
                  ...criterion.evaluations.map((e) => e.score),
                  0
                );

                return (
                  <tr
                    key={criterion.id}
                    className="hover:bg-slate-50/50 transition-colors"
                  >
                    <td className="py-4 px-5 align-top">
                      <p className="text-sm font-semibold text-slate-900">
                        {criterion.name}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 leading-relaxed">
                        {criterion.description}
                      </p>
                      <div
                        role="group"
                        aria-label={`Priority weight for ${criterion.name}`}
                        className="mt-2.5 inline-flex items-center p-0.5 bg-slate-100 rounded-md"
                      >
                        {[1, 2, 3].map((w) => {
                          const active = criterion.weight === w;
                          return (
                            <button
                              key={w}
                              type="button"
                              onClick={() => onUpdateCriterionWeight(criterion.id, w)}
                              className={`px-2 py-0.5 text-xs font-mono tabular-nums rounded transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                                active
                                  ? 'bg-white text-slate-900 font-semibold shadow-xs'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              {w}x
                            </button>
                          );
                        })}
                      </div>
                    </td>

                    {analysis.options.map((opt) => {
                      const ev = criterion.evaluations.find((e) => e.optionId === opt.id);
                      const score = ev?.score ?? 5;
                      const isRowHigh =
                        score === maxScoreInRow &&
                        criterion.evaluations.filter((e) => e.score === maxScoreInRow)
                          .length < analysis.options.length;

                      return (
                        <td
                          key={opt.id}
                          className="py-4 px-5 align-top border-l border-slate-200/80"
                        >
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <span
                              className={`font-mono text-sm font-semibold tabular-nums ${
                                isRowHigh ? 'text-emerald-700' : 'text-slate-900'
                              }`}
                            >
                              {score}
                              <span className="text-slate-400 font-normal">/10</span>
                            </span>
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={score <= 1}
                                onClick={() =>
                                  onUpdateCellScore(criterion.id, opt.id, score - 1)
                                }
                                aria-label={`Decrease ${opt.name} score for ${criterion.name}`}
                                className="w-6 h-6 inline-flex items-center justify-center rounded border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30 transition-colors"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                disabled={score >= 10}
                                onClick={() =>
                                  onUpdateCellScore(criterion.id, opt.id, score + 1)
                                }
                                aria-label={`Increase ${opt.name} score for ${criterion.name}`}
                                className="w-6 h-6 inline-flex items-center justify-center rounded border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30 transition-colors"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          </div>

                          <div className="h-1 w-full bg-slate-100 rounded-full overflow-hidden mb-2">
                            <div
                              className={`h-full transition-all duration-200 ${
                                isRowHigh ? 'bg-emerald-600' : 'bg-slate-400'
                              }`}
                              style={{ width: `${score * 10}%` }}
                            />
                          </div>

                          <p className="text-xs text-slate-600 leading-relaxed">
                            {ev?.summary ?? 'No evaluation available.'}
                          </p>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>

            <tfoot>
              <tr className="bg-slate-50 border-t-2 border-slate-200">
                <td className="py-4 px-5">
                  <p className="text-sm font-semibold text-slate-900">
                    Weighted Total
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Sum of (Score × Priority)
                  </p>
                </td>
                {analysis.options.map((opt) => {
                  const sum = summaries.find((s) => s.optionId === opt.id);
                  const isLeader = !isTie && leaderId === opt.id;
                  return (
                    <td
                      key={opt.id}
                      className="py-4 px-5 border-l border-slate-200/80 align-middle"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span
                          className={`font-mono text-lg font-semibold tabular-nums ${
                            isLeader ? 'text-blue-700' : 'text-slate-900'
                          }`}
                        >
                          {sum?.weightedAvgOutOf10.toFixed(1) ?? '0.0'}
                          <span className="text-xs font-normal text-slate-500"> / 10</span>
                        </span>
                        <span className="text-xs font-medium text-slate-600">
                          {isLeader ? 'Highest score' : isTie ? 'Tied' : ''}
                        </span>
                      </div>
                      <p className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums">
                        {sum?.weightedTotal ?? 0} / {sum?.maxPossible ?? 0} weighted pts
                      </p>
                    </td>
                  );
                })}
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Add Custom Criterion Bar */}
        <div className="px-6 py-4 bg-slate-50/50 border-t border-slate-200">
          <form
            onSubmit={handleSubmitCriterion}
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
          >
            <input
              type="text"
              value={newCriterion}
              onChange={(e) => setNewCriterion(e.target.value)}
              placeholder="Add another criterion to score (e.g., Tax impact, Learning curve, Reversibility)..."
              aria-label="Add custom comparison criterion"
              disabled={isAddingCriterion}
              className="flex-1 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 bg-white border border-slate-200 rounded-lg focus:border-blue-600 focus:outline-none"
            />
            <button
              type="submit"
              disabled={isAddingCriterion || newCriterion.trim().length < 2}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              {isAddingCriterion ? 'Scoring criterion...' : 'Score with AI'}
            </button>
          </form>
          {addCriterionError && (
            <p role="alert" className="mt-2 text-xs text-red-700">
              {addCriterionError}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
