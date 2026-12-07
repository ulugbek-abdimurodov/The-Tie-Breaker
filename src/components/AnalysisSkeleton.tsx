export function AnalysisSkeleton({ question }: { question: string }) {
  return (
    <div
      className="max-w-6xl mx-auto w-full py-8 px-4 sm:px-8 space-y-6"
      aria-busy="true"
      aria-live="polite"
    >
      <div className="space-y-3">
        <p className="text-xs font-medium text-blue-700">
          Building Pros &amp; Cons, Comparison Table, and SWOT Analysis...
        </p>
        <h2 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 [text-wrap:balance]">
          {question}
        </h2>
        <div className="h-4 w-2/3 bg-slate-200/80 rounded animate-pulse" />
      </div>

      <div className="h-10 w-80 bg-slate-200/70 rounded-lg animate-pulse" />

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="h-24 bg-slate-100 rounded-lg animate-pulse" />
          <div className="h-24 bg-slate-100 rounded-lg animate-pulse" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 pt-4 border-t border-slate-200">
          <div className="space-y-4">
            <div className="h-4 w-24 bg-slate-200 rounded animate-pulse" />
            <div className="h-16 bg-slate-100 rounded-lg animate-pulse" />
            <div className="h-16 bg-slate-100 rounded-lg animate-pulse" />
            <div className="h-16 bg-slate-100 rounded-lg animate-pulse" />
          </div>
          <div className="space-y-4">
            <div className="h-4 w-24 bg-slate-200 rounded animate-pulse" />
            <div className="h-16 bg-slate-100 rounded-lg animate-pulse" />
            <div className="h-16 bg-slate-100 rounded-lg animate-pulse" />
            <div className="h-16 bg-slate-100 rounded-lg animate-pulse" />
          </div>
        </div>
      </div>
    </div>
  );
}
