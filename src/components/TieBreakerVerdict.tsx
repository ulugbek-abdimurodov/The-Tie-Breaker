import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import type { DecisionAnalysis } from '../types/decision';
import {
  calculateMatrixSummaries,
  calculateProsConsSummaries,
} from '../utils/scoring';

interface TieBreakerVerdictProps {
  analysis: DecisionAnalysis;
  refinementHistory: string[];
  onRefine: (whatIfPrompt: string) => Promise<void>;
  isRefining: boolean;
  refineError: string | null;
}

export function TieBreakerVerdict({
  analysis,
  refinementHistory,
  onRefine,
  isRefining,
  refineError,
}: TieBreakerVerdictProps) {
  const [whatIf, setWhatIf] = useState('');

  const recOption = analysis.options.find(
    (o) => o.id === analysis.tieBreaker.recommendedOptionId
  );
  const pc = calculateProsConsSummaries(analysis);
  const matrix = calculateMatrixSummaries(analysis);

  const pcLeader = analysis.options.find((o) => o.id === pc.leaderId);
  const matrixLeader = analysis.options.find((o) => o.id === matrix.leaderId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!whatIf.trim() || isRefining) return;
    const text = whatIf.trim();
    setWhatIf('');
    await onRefine(text);
  };

  return (
    <section
      aria-label="Tie-Breaker Verdict and What-If Refinement"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      {/* Top Synthesis Row */}
      <div className="p-6 sm:p-7 border-b border-slate-200">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 mb-2">
          <span className="font-semibold text-blue-700">Tie-Breaker Verdict</span>
          <span aria-hidden="true">·</span>
          <span>
            AI Edge: <strong className="text-slate-800">{recOption?.name ?? 'Balanced'}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Your Pros/Cons:{' '}
            <strong className="text-slate-800">
              {pc.isTie ? 'Tied' : (pcLeader?.name ?? '—')}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Your Matrix:{' '}
            <strong className="text-slate-800">
              {matrix.isTie ? 'Tied' : (matrixLeader?.name ?? '—')}
            </strong>
          </span>
        </div>

        <h2 className="font-display text-2xl font-semibold text-slate-900 tracking-tight [text-wrap:balance]">
          {analysis.tieBreaker.headline}
        </h2>
        <p className="mt-2.5 text-sm sm:text-base text-slate-700 leading-relaxed max-w-3xl">
          {analysis.tieBreaker.rationale}
        </p>
      </div>

      {/* 3-Column Actionable Tie-Breakers */}
      <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200 border-b border-slate-200">
        <div className="p-5 sm:p-6">
          <h3 className="text-xs font-semibold text-slate-500">
            The Deciding Factor
          </h3>
          <p className="mt-2 text-sm text-slate-800 leading-relaxed">
            {analysis.tieBreaker.decidingFactor}
          </p>
        </div>

        <div className="p-5 sm:p-6">
          <h3 className="text-xs font-semibold text-slate-500">
            Gut-Check Question
          </h3>
          <p className="mt-2 text-sm text-slate-800 leading-relaxed">
            {analysis.tieBreaker.gutCheckQuestion}
          </p>
        </div>

        <div className="p-5 sm:p-6">
          <h3 className="text-xs font-semibold text-slate-500">
            Low-Regret Next Step
          </h3>
          <p className="mt-2 text-sm text-slate-800 leading-relaxed">
            {analysis.tieBreaker.nextStep}
          </p>
        </div>
      </div>

      {/* What-If Refinement Bar */}
      <div className="p-5 sm:p-6 bg-slate-50/60">
        <div className="mb-3">
          <h3 className="text-sm font-semibold text-slate-900">
            Test a "What If" scenario
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Add a new constraint, counter-offer, or assumption to re-evaluate every framework.
          </p>
        </div>

        {refinementHistory.length > 0 && (
          <div className="mb-3 text-xs text-slate-600 space-y-1">
            {refinementHistory.map((item, idx) => (
              <p key={idx}>
                <span className="font-medium text-slate-800">Constraint {idx + 1}:</span>{' '}
                {item}
              </p>
            ))}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
        >
          <input
            type="text"
            value={whatIf}
            onChange={(e) => setWhatIf(e.target.value)}
            placeholder='e.g., "What if I negotiate 2 remote days per week?" or "Assume budget is capped at $15k"'
            aria-label="Test a what-if constraint"
            disabled={isRefining}
            className="flex-1 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 bg-white border border-slate-200 rounded-lg focus:border-blue-600 focus:outline-none"
          />
          <button
            type="submit"
            disabled={isRefining || whatIf.trim().length < 3}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <span>{isRefining ? 'Re-analyzing...' : 'Re-evaluate'}</span>
            {!isRefining && <ArrowRight className="w-4 h-4 shrink-0" />}
          </button>
        </form>

        {refineError && (
          <p role="alert" className="mt-2 text-xs text-red-700">
            {refineError}
          </p>
        )}
      </div>
    </section>
  );
}
