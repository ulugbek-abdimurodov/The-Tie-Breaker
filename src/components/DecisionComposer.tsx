import { ArrowRight, Plus, X } from 'lucide-react';
import { DECISION_TEMPLATES } from '../data/templates';
import type { DecisionTemplate, FrameworkTab } from '../types/decision';

interface DecisionComposerProps {
  question: string;
  onQuestionChange: (val: string) => void;
  options: string[];
  onOptionsChange: (val: string[]) => void;
  context: string;
  onContextChange: (val: string) => void;
  preferredView: FrameworkTab;
  onPreferredViewChange: (view: FrameworkTab) => void;
  isAnalyzing: boolean;
  error: string | null;
  onSubmit: () => void;
  onSelectTemplate: (template: DecisionTemplate) => void;
}

const VIEW_OPTIONS: Array<{ id: FrameworkTab; label: string }> = [
  { id: 'pros_cons', label: 'Pros & Cons' },
  { id: 'comparison', label: 'Comparison Table' },
  { id: 'swot', label: 'SWOT Analysis' },
];

export function DecisionComposer({
  question,
  onQuestionChange,
  options,
  onOptionsChange,
  context,
  onContextChange,
  preferredView,
  onPreferredViewChange,
  isAnalyzing,
  error,
  onSubmit,
  onSelectTemplate,
}: DecisionComposerProps) {
  const handleOptionEdit = (index: number, value: string) => {
    const next = [...options];
    next[index] = value;
    onOptionsChange(next);
  };

  const handleAddOption = () => {
    if (options.length >= 4) return;
    onOptionsChange([...options, '']);
  };

  const handleRemoveOption = (index: number) => {
    if (options.length <= 2) {
      const next = [...options];
      next[index] = '';
      onOptionsChange(next);
      return;
    }
    onOptionsChange(options.filter((_, idx) => idx !== index));
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAnalyzing && question.trim().length >= 4) {
      onSubmit();
    }
  };

  return (
    <div className="max-w-4xl mx-auto w-full py-8 sm:py-12 px-4 sm:px-8">
      <div className="mb-8">
        <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 [text-wrap:balance]">
          Settle the tradeoff with clarity.
        </h1>
        <p className="mt-2.5 text-base text-slate-600 max-w-2xl leading-relaxed">
          Describe the decision you are weighing. We will break down every option into an interactive Pros &amp; Cons ledger, a weighted Comparison Table, and a SWOT Analysis.
        </p>
      </div>

      <form
        onSubmit={handleFormSubmit}
        className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6"
      >
        <div>
          <label
            htmlFor="decision-question"
            className="block text-sm font-semibold text-slate-900 mb-2"
          >
            What decision do you need to make?
          </label>
          <textarea
            id="decision-question"
            rows={3}
            value={question}
            onChange={(e) => onQuestionChange(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                e.preventDefault();
                if (!isAnalyzing && question.trim().length >= 4) {
                  onSubmit();
                }
              }
            }}
            placeholder="e.g., Should I accept the remote senior offer or stay for a likely promotion in six months?"
            className="w-full px-4 py-3 text-base text-slate-900 placeholder:text-slate-400 bg-slate-50/70 border border-slate-200 rounded-lg focus:bg-white focus:border-blue-600 focus:outline-none transition-colors resize-y leading-relaxed"
            disabled={isAnalyzing}
            required
          />
        </div>

        <div>
          <div className="flex items-center justify-between gap-4 mb-2">
            <label className="text-sm font-semibold text-slate-900">
              Options to compare
              <span className="ml-2 font-normal text-slate-500">
                Optional — leave blank to auto-detect
              </span>
            </label>
            {options.length < 4 && (
              <button
                type="button"
                onClick={handleAddOption}
                disabled={isAnalyzing}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded px-1.5 py-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Add option
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {options.map((opt, idx) => (
              <div key={idx} className="relative flex items-center">
                <input
                  type="text"
                  value={opt}
                  onChange={(e) => handleOptionEdit(idx, e.target.value)}
                  placeholder={`Option ${String.fromCharCode(65 + idx)}`}
                  aria-label={`Option ${String.fromCharCode(65 + idx)}`}
                  disabled={isAnalyzing}
                  className="w-full pl-3.5 pr-9 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 bg-slate-50/70 border border-slate-200 rounded-lg focus:bg-white focus:border-blue-600 focus:outline-none transition-colors"
                />
                {(options.length > 2 || opt.trim().length > 0) && (
                  <button
                    type="button"
                    onClick={() => handleRemoveOption(idx)}
                    aria-label={`Clear option ${idx + 1}`}
                    disabled={isAnalyzing}
                    className="absolute right-2 p-1 text-slate-400 hover:text-slate-700 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        <div>
          <label
            htmlFor="decision-context"
            className="block text-sm font-semibold text-slate-900 mb-2"
          >
            Context, constraints, or priorities
            <span className="ml-2 font-normal text-slate-500">Optional</span>
          </label>
          <textarea
            id="decision-context"
            rows={2}
            value={context}
            onChange={(e) => onContextChange(e.target.value)}
            placeholder="Budget limits, timeline, risk tolerance, non-negotiables, or personal goals..."
            className="w-full px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 bg-slate-50/70 border border-slate-200 rounded-lg focus:bg-white focus:border-blue-600 focus:outline-none transition-colors resize-y leading-relaxed"
            disabled={isAnalyzing}
          />
        </div>

        {error && (
          <div
            role="alert"
            className="p-3.5 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={onSubmit}
              disabled={isAnalyzing || question.trim().length < 4}
              className="px-3 py-1.5 text-xs font-medium text-red-900 bg-white border border-red-200 hover:bg-red-100/60 rounded-md transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              Try Again
            </button>
          </div>
        )}

        <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <span className="text-xs font-medium text-slate-500 whitespace-nowrap">
              Open first in
            </span>
            <div
              role="group"
              aria-label="Preferred starting framework"
              className="inline-flex items-center p-1 bg-slate-100 rounded-lg self-start"
            >
              {VIEW_OPTIONS.map((item) => {
                const active = preferredView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onPreferredViewChange(item.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={isAnalyzing || question.trim().length < 4}
            className="inline-flex items-center justify-center gap-2 py-2.5 px-5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            <span>{isAnalyzing ? 'Analyzing Decision...' : 'Analyze Decision'}</span>
            {!isAnalyzing && <ArrowRight className="w-4 h-4 shrink-0" />}
          </button>
        </div>
      </form>

      <section className="mt-10" aria-label="Example decisions">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Start from a realistic scenario
          </h2>
          <span className="text-xs text-slate-500">
            Click to pre-fill and customize
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {DECISION_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              disabled={isAnalyzing}
              onClick={() => onSelectTemplate(tpl)}
              className="text-left p-4 bg-white border border-slate-200 hover:border-slate-300 rounded-xl transition-colors group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <div className="text-xs text-slate-500 flex items-center gap-1.5">
                <span>{tpl.category}</span>
                <span aria-hidden="true">·</span>
                <span>{tpl.options.length} options</span>
              </div>
              <p className="mt-1.5 text-sm font-semibold text-slate-900 group-hover:text-blue-700 transition-colors">
                {tpl.label}
              </p>
              <p className="mt-1 text-xs text-slate-600 line-clamp-2 leading-relaxed">
                {tpl.question}
              </p>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
