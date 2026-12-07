import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Copy, Menu, SlidersHorizontal } from 'lucide-react';
import { AnalysisSkeleton } from './components/AnalysisSkeleton';
import { ComparisonTableView } from './components/ComparisonTableView';
import { DecisionComposer } from './components/DecisionComposer';
import { ProsConsView } from './components/ProsConsView';
import { Sidebar } from './components/Sidebar';
import { SwotAnalysisView } from './components/SwotAnalysisView';
import { TieBreakerVerdict } from './components/TieBreakerVerdict';
import type {
  ComparisonCriterion,
  DecisionAnalysis,
  DecisionTemplate,
  FrameworkTab,
  ProConItem,
  SavedDecision,
  SwotItem,
} from './types/decision';
import { buildMarkdownBrief, formatRelativeDate } from './utils/scoring';

const STORAGE_KEY = 'the_tie_breaker_decisions_v1';

const FRAMEWORK_TABS: Array<{ id: FrameworkTab; label: string }> = [
  { id: 'pros_cons', label: 'Pros & Cons' },
  { id: 'comparison', label: 'Comparison Table' },
  { id: 'swot', label: 'SWOT Analysis' },
];

function loadSavedDecisions(): SavedDecision[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function parseApiJson<T>(res: Response, fallbackError: string): Promise<T> {
  const rawText = await res.text();
  let parsed: unknown = null;

  if (rawText) {
    try {
      parsed = JSON.parse(rawText);
    } catch {
      // Upstream returned HTML or plain text instead of JSON
      throw new Error(
        res.ok
          ? 'Received an unexpected non-JSON response from the server. Please reload the page and try again.'
          : `${fallbackError} (HTTP ${res.status}). Please try again in a moment.`
      );
    }
  }

  if (!res.ok) {
    const msg =
      typeof parsed === 'object' &&
      parsed !== null &&
      'error' in parsed &&
      typeof (parsed as { error?: unknown }).error === 'string'
        ? (parsed as { error: string }).error
        : fallbackError;
    throw new Error(msg);
  }

  return parsed as T;
}

export default function App() {
  const [decisions, setDecisions] = useState<SavedDecision[]>(() => loadSavedDecisions());
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<FrameworkTab>('pros_cons');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Composer state
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState<string[]>(['', '']);
  const [context, setContext] = useState('');
  const [preferredView, setPreferredView] = useState<FrameworkTab>('pros_cons');

  // Async request states
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [isRefining, setIsRefining] = useState(false);
  const [refineError, setRefineError] = useState<string | null>(null);
  const [isAddingCriterion, setIsAddingCriterion] = useState(false);
  const [addCriterionError, setAddCriterionError] = useState<string | null>(null);

  // UI feedback states
  const [copiedBrief, setCopiedBrief] = useState(false);
  const [showPromptDetails, setShowPromptDetails] = useState(false);
  const [dirtyProsConsIds, setDirtyProsConsIds] = useState<Set<string>>(() => new Set());
  const baselineProsConsRef = useRef<Map<string, DecisionAnalysis['prosCons']>>(new Map());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(decisions));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [decisions]);

  const activeDecision = useMemo(
    () => decisions.find((d) => d.id === activeId) ?? null,
    [decisions, activeId]
  );

  const mutateActiveAnalysis = (
    updater: (analysis: DecisionAnalysis) => DecisionAnalysis
  ) => {
    if (!activeId) return;
    setDecisions((prev) =>
      prev.map((item) => {
        if (item.id !== activeId) return item;
        return {
          ...item,
          analysis: updater(item.analysis),
          updatedAt: new Date().toISOString(),
        };
      })
    );
  };

  const handleAnalyze = async () => {
    const trimmedQuestion = question.trim();
    if (trimmedQuestion.length < 4) return;

    setAnalyzeError(null);
    setIsAnalyzing(true);
    setActiveId(null);

    try {
      const cleanedOptions = options.map((o) => o.trim()).filter(Boolean);
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: trimmedQuestion,
          options: cleanedOptions,
          context: context.trim(),
        }),
      });

      const data = await parseApiJson<{ analysis: DecisionAnalysis }>(
        res,
        'Could not analyze this decision right now.'
      );

      const now = new Date().toISOString();
      const newDecision: SavedDecision = {
        id: `dec-${Date.now()}`,
        question: trimmedQuestion,
        userOptions: cleanedOptions,
        context: context.trim(),
        refinementHistory: [],
        analysis: data.analysis as DecisionAnalysis,
        createdAt: now,
        updatedAt: now,
      };

      baselineProsConsRef.current.set(
        newDecision.id,
        structuredClone(newDecision.analysis.prosCons)
      );

      setDecisions((prev) => [newDecision, ...prev]);
      setActiveId(newDecision.id);
      setActiveTab(preferredView);
      setShowPromptDetails(false);
    } catch (err) {
      setAnalyzeError(
        err instanceof Error ? err.message : 'Something went wrong. Please try again.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSelectTemplate = (template: DecisionTemplate) => {
    setQuestion(template.question);
    setOptions([...template.options]);
    setContext(template.context);
    setPreferredView(template.preferredView);
    setAnalyzeError(null);
  };

  const handleNewDecision = () => {
    setActiveId(null);
    setAnalyzeError(null);
    setRefineError(null);
    setAddCriterionError(null);
    setShowPromptDetails(false);
  };

  const handleEditInputs = () => {
    if (!activeDecision) return;
    setQuestion(activeDecision.question);
    setOptions(
      activeDecision.userOptions.length >= 2
        ? [...activeDecision.userOptions]
        : activeDecision.analysis.options.map((o) => o.name)
    );
    setContext(activeDecision.context);
    setPreferredView(activeTab);
    setActiveId(null);
    setAnalyzeError(null);
  };

  const handleDeleteDecision = (id: string) => {
    setDecisions((prev) => prev.filter((d) => d.id !== id));
    if (activeId === id) {
      setActiveId(null);
    }
  };

  const handleRefine = async (whatIfPrompt: string) => {
    if (!activeDecision) return;
    setRefineError(null);
    setIsRefining(true);

    const nextRefinements = [...activeDecision.refinementHistory, whatIfPrompt];

    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: activeDecision.question,
          options:
            activeDecision.userOptions.length > 0
              ? activeDecision.userOptions
              : activeDecision.analysis.options.map((o) => o.name),
          context: activeDecision.context,
          refinements: nextRefinements,
        }),
      });

      const data = await parseApiJson<{ analysis: DecisionAnalysis }>(
        res,
        'Could not re-evaluate with this constraint.'
      );

      const updatedAnalysis = data.analysis as DecisionAnalysis;
      baselineProsConsRef.current.set(
        activeDecision.id,
        structuredClone(updatedAnalysis.prosCons)
      );
      setDirtyProsConsIds((prev) => {
        const next = new Set(prev);
        next.delete(activeDecision.id);
        return next;
      });

      setDecisions((prev) =>
        prev.map((d) =>
          d.id === activeDecision.id
            ? {
                ...d,
                refinementHistory: nextRefinements,
                analysis: updatedAnalysis,
                updatedAt: new Date().toISOString(),
              }
            : d
        )
      );
    } catch (err) {
      setRefineError(
        err instanceof Error ? err.message : 'Failed to re-evaluate decision.'
      );
    } finally {
      setIsRefining(false);
    }
  };

  const markProsConsDirty = () => {
    if (!activeDecision) return;
    if (!baselineProsConsRef.current.has(activeDecision.id)) {
      baselineProsConsRef.current.set(
        activeDecision.id,
        structuredClone(activeDecision.analysis.prosCons)
      );
    }
    setDirtyProsConsIds((prev) => {
      const next = new Set(prev);
      next.add(activeDecision.id);
      return next;
    });
  };

  const handleUpdateProConWeight = (
    optionId: string,
    side: 'pros' | 'cons',
    itemId: string,
    nextWeight: number
  ) => {
    const clamped = Math.min(5, Math.max(1, nextWeight));
    markProsConsDirty();
    mutateActiveAnalysis((analysis) => ({
      ...analysis,
      prosCons: analysis.prosCons.map((group) => {
        if (group.optionId !== optionId) return group;
        return {
          ...group,
          [side]: group[side].map((item) =>
            item.id === itemId ? { ...item, weight: clamped } : item
          ),
        };
      }),
    }));
  };

  const handleToggleDismissProCon = (
    optionId: string,
    side: 'pros' | 'cons',
    itemId: string
  ) => {
    markProsConsDirty();
    mutateActiveAnalysis((analysis) => ({
      ...analysis,
      prosCons: analysis.prosCons.map((group) => {
        if (group.optionId !== optionId) return group;
        return {
          ...group,
          [side]: group[side].map((item) =>
            item.id === itemId ? { ...item, dismissed: !item.dismissed } : item
          ),
        };
      }),
    }));
  };

  const handleAddProConItem = (
    optionId: string,
    side: 'pros' | 'cons',
    item: Omit<ProConItem, 'id'>
  ) => {
    markProsConsDirty();
    const created: ProConItem = {
      ...item,
      id: `custom-${side}-${Date.now()}`,
    };
    mutateActiveAnalysis((analysis) => ({
      ...analysis,
      prosCons: analysis.prosCons.map((group) => {
        if (group.optionId !== optionId) return group;
        return {
          ...group,
          [side]: [...group[side], created],
        };
      }),
    }));
  };

  const handleResetProsConsWeights = () => {
    if (!activeDecision) return;
    const baseline = baselineProsConsRef.current.get(activeDecision.id);
    if (baseline) {
      mutateActiveAnalysis((analysis) => ({
        ...analysis,
        prosCons: structuredClone(baseline),
      }));
    } else {
      mutateActiveAnalysis((analysis) => ({
        ...analysis,
        prosCons: analysis.prosCons.map((g) => ({
          ...g,
          pros: g.pros.filter((p) => !p.isCustom).map((p) => ({ ...p, dismissed: false })),
          cons: g.cons.filter((c) => !c.isCustom).map((c) => ({ ...c, dismissed: false })),
        })),
      }));
    }
    setDirtyProsConsIds((prev) => {
      const next = new Set(prev);
      next.delete(activeDecision.id);
      return next;
    });
  };

  const handleUpdateCriterionWeight = (criterionId: string, weight: number) => {
    mutateActiveAnalysis((analysis) => ({
      ...analysis,
      comparisonCriteria: analysis.comparisonCriteria.map((c) =>
        c.id === criterionId ? { ...c, weight } : c
      ),
    }));
  };

  const handleUpdateCellScore = (
    criterionId: string,
    optionId: string,
    nextScore: number
  ) => {
    const clamped = Math.min(10, Math.max(1, nextScore));
    mutateActiveAnalysis((analysis) => ({
      ...analysis,
      comparisonCriteria: analysis.comparisonCriteria.map((c) => {
        if (c.id !== criterionId) return c;
        return {
          ...c,
          evaluations: c.evaluations.map((ev) =>
            ev.optionId === optionId ? { ...ev, score: clamped } : ev
          ),
        };
      }),
    }));
  };

  const handleAddCriterion = async (criterionName: string) => {
    if (!activeDecision) return;
    setAddCriterionError(null);
    setIsAddingCriterion(true);

    try {
      const res = await fetch('/api/evaluate-criterion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: activeDecision.question,
          context: activeDecision.context,
          options: activeDecision.analysis.options,
          criterionName,
        }),
      });

      const data = await parseApiJson<{ criterion: ComparisonCriterion }>(
        res,
        'Could not score this criterion.'
      );

      const added = data.criterion as ComparisonCriterion;
      mutateActiveAnalysis((analysis) => ({
        ...analysis,
        comparisonCriteria: [...analysis.comparisonCriteria, added],
      }));
    } catch (err) {
      setAddCriterionError(
        err instanceof Error ? err.message : 'Failed to score criterion.'
      );
    } finally {
      setIsAddingCriterion(false);
    }
  };

  const handleAddSwotItem = (
    optionId: string,
    quadrant: 'strengths' | 'weaknesses' | 'opportunities' | 'threats',
    item: Omit<SwotItem, 'id'>
  ) => {
    const created: SwotItem = {
      ...item,
      id: `custom-swot-${Date.now()}`,
    };
    mutateActiveAnalysis((analysis) => ({
      ...analysis,
      swot: analysis.swot.map((entry) => {
        if (entry.optionId !== optionId) return entry;
        return {
          ...entry,
          [quadrant]: [...entry[quadrant], created],
        };
      }),
    }));
  };

  const handleDeleteSwotItem = (
    optionId: string,
    quadrant: 'strengths' | 'weaknesses' | 'opportunities' | 'threats',
    itemId: string
  ) => {
    mutateActiveAnalysis((analysis) => ({
      ...analysis,
      swot: analysis.swot.map((entry) => {
        if (entry.optionId !== optionId) return entry;
        return {
          ...entry,
          [quadrant]: entry[quadrant].filter((i) => i.id !== itemId),
        };
      }),
    }));
  };

  const handleCopyBrief = async () => {
    if (!activeDecision) return;
    try {
      const markdown = buildMarkdownBrief(activeDecision);
      await navigator.clipboard.writeText(markdown);
      setCopiedBrief(true);
      setTimeout(() => setCopiedBrief(false), 2000);
    } catch {
      // Fallback: silent no-op if clipboard blocked
    }
  };

  return (
    <div className="min-h-screen flex bg-[#F7F8FA] text-slate-900">
      <Sidebar
        decisions={decisions}
        activeId={activeId}
        onSelectDecision={(id) => {
          setActiveId(id);
          setAnalyzeError(null);
          setRefineError(null);
          setAddCriterionError(null);
          setShowPromptDetails(false);
        }}
        onNewDecision={handleNewDecision}
        onDeleteDecision={handleDeleteDecision}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Contextual Workspace Header */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Open saved decisions"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <Menu className="w-5 h-5" />
            </button>

            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-2 text-sm min-w-0"
            >
              <button
                type="button"
                onClick={handleNewDecision}
                className="text-slate-500 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
              >
                Decisions
              </button>
              <span className="text-slate-300" aria-hidden="true">
                /
              </span>
              <span className="font-medium text-slate-900 truncate">
                {activeDecision
                  ? activeDecision.analysis.title
                  : isAnalyzing
                    ? 'Analyzing...'
                    : 'New Decision'}
              </span>
            </nav>
          </div>

          {activeDecision && (
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleEditInputs}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 bg-white border border-slate-200 hover:border-slate-300 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Edit Inputs
              </button>
              <button
                type="button"
                onClick={handleCopyBrief}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                {copiedBrief ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Copied Brief
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy Brief
                  </>
                )}
              </button>
            </div>
          )}
        </header>

        {/* Main Workspace Canvas */}
        <main className="flex-1">
          {isAnalyzing ? (
            <AnalysisSkeleton question={question} />
          ) : activeDecision ? (
            <div className="max-w-6xl mx-auto w-full py-8 px-4 sm:px-8 space-y-6">
              {/* Decision Overview Header */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                  <span className="tabular-nums">
                    {activeDecision.analysis.options.length} options
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {activeDecision.analysis.comparisonCriteria.length} criteria
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Updated {formatRelativeDate(activeDecision.updatedAt)}</span>
                </div>

                <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 [text-wrap:balance]">
                  {activeDecision.analysis.title}
                </h1>

                <p className="text-sm sm:text-base text-slate-600 max-w-3xl leading-relaxed">
                  {activeDecision.analysis.summary}
                </p>

                <div>
                  <button
                    type="button"
                    onClick={() => setShowPromptDetails((v) => !v)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded py-0.5"
                  >
                    <span>
                      {showPromptDetails ? 'Hide original prompt' : 'View original prompt & context'}
                    </span>
                    {showPromptDetails ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>

                  {showPromptDetails && (
                    <div className="mt-2.5 p-4 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 space-y-2 max-w-3xl">
                      <p>
                        <span className="font-semibold text-slate-900">Decision: </span>
                        {activeDecision.question}
                      </p>
                      {activeDecision.context && (
                        <p>
                          <span className="font-semibold text-slate-900">Context: </span>
                          {activeDecision.context}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Workspace Framework Segmented Tabs */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <div
                  role="tablist"
                  aria-label="Decision analysis frameworks"
                  className="inline-flex items-center p-1 bg-slate-200/75 rounded-lg self-start overflow-x-auto max-w-full"
                >
                  {FRAMEWORK_TABS.map((tab) => {
                    const active = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setActiveTab(tab.id)}
                        className={`px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                          active
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                {isRefining && (
                  <span className="text-xs font-medium text-blue-700">
                    Updating all frameworks with your new constraint...
                  </span>
                )}
              </div>

              {/* Active Framework Panel */}
              <div className={isRefining ? 'opacity-60 pointer-events-none transition-opacity' : ''}>
                {activeTab === 'pros_cons' && (
                  <ProsConsView
                    key={`${activeDecision.id}-pc`}
                    analysis={activeDecision.analysis}
                    onUpdateWeight={handleUpdateProConWeight}
                    onToggleDismiss={handleToggleDismissProCon}
                    onAddItem={handleAddProConItem}
                    onResetWeights={handleResetProsConsWeights}
                    hasCustomChanges={dirtyProsConsIds.has(activeDecision.id)}
                  />
                )}

                {activeTab === 'comparison' && (
                  <ComparisonTableView
                    key={`${activeDecision.id}-matrix`}
                    analysis={activeDecision.analysis}
                    onUpdateCriterionWeight={handleUpdateCriterionWeight}
                    onUpdateCellScore={handleUpdateCellScore}
                    onAddCriterion={handleAddCriterion}
                    isAddingCriterion={isAddingCriterion}
                    addCriterionError={addCriterionError}
                  />
                )}

                {activeTab === 'swot' && (
                  <SwotAnalysisView
                    key={`${activeDecision.id}-swot`}
                    analysis={activeDecision.analysis}
                    onAddSwotItem={handleAddSwotItem}
                    onDeleteSwotItem={handleDeleteSwotItem}
                  />
                )}
              </div>

              {/* Tie-Breaker Verdict & What-If Panel */}
              <TieBreakerVerdict
                analysis={activeDecision.analysis}
                refinementHistory={activeDecision.refinementHistory}
                onRefine={handleRefine}
                isRefining={isRefining}
                refineError={refineError}
              />
            </div>
          ) : (
            <DecisionComposer
              question={question}
              onQuestionChange={setQuestion}
              options={options}
              onOptionsChange={setOptions}
              context={context}
              onContextChange={setContext}
              preferredView={preferredView}
              onPreferredViewChange={setPreferredView}
              isAnalyzing={isAnalyzing}
              error={analyzeError}
              onSubmit={handleAnalyze}
              onSelectTemplate={handleSelectTemplate}
            />
          )}
        </main>
      </div>
    </div>
  );
}
