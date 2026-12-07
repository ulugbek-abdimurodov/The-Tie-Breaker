import type { DecisionAnalysis, SavedDecision } from '../types/decision';

export interface OptionProsConsSummary {
  optionId: string;
  optionName: string;
  proPoints: number;
  conPoints: number;
  netScore: number;
  proCount: number;
  conCount: number;
  favorabilityPct: number;
}

export interface OptionMatrixSummary {
  optionId: string;
  optionName: string;
  weightedTotal: number;
  maxPossible: number;
  weightedAvgOutOf10: number;
}

export function calculateProsConsSummaries(
  analysis: DecisionAnalysis
): {
  summaries: OptionProsConsSummary[];
  leaderId: string | null;
  isTie: boolean;
} {
  const summaries: OptionProsConsSummary[] = analysis.options.map((opt) => {
    const group = analysis.prosCons.find((p) => p.optionId === opt.id);
    const activePros = (group?.pros ?? []).filter((item) => !item.dismissed);
    const activeCons = (group?.cons ?? []).filter((item) => !item.dismissed);

    const proPoints = activePros.reduce((acc, item) => acc + item.weight, 0);
    const conPoints = activeCons.reduce((acc, item) => acc + item.weight, 0);
    const total = proPoints + conPoints;
    const favorabilityPct = total > 0 ? Math.round((proPoints / total) * 100) : 50;

    return {
      optionId: opt.id,
      optionName: opt.name,
      proPoints,
      conPoints,
      netScore: proPoints - conPoints,
      proCount: activePros.length,
      conCount: activeCons.length,
      favorabilityPct,
    };
  });

  if (summaries.length === 0) {
    return { summaries, leaderId: null, isTie: false };
  }

  const sorted = [...summaries].sort((a, b) => b.netScore - a.netScore);
  const isTie = sorted.length > 1 && sorted[0].netScore === sorted[1].netScore;
  return {
    summaries,
    leaderId: isTie ? null : sorted[0].optionId,
    isTie,
  };
}

export function calculateMatrixSummaries(
  analysis: DecisionAnalysis
): {
  summaries: OptionMatrixSummary[];
  leaderId: string | null;
  isTie: boolean;
} {
  const totalWeight = analysis.comparisonCriteria.reduce((acc, c) => acc + c.weight, 0);
  const maxPossible = totalWeight * 10;

  const summaries: OptionMatrixSummary[] = analysis.options.map((opt) => {
    let weightedTotal = 0;
    for (const criterion of analysis.comparisonCriteria) {
      const evaluation = criterion.evaluations.find((ev) => ev.optionId === opt.id);
      const score = evaluation?.score ?? 0;
      weightedTotal += score * criterion.weight;
    }
    const weightedAvgOutOf10 =
      totalWeight > 0 ? Number((weightedTotal / totalWeight).toFixed(1)) : 0;

    return {
      optionId: opt.id,
      optionName: opt.name,
      weightedTotal,
      maxPossible,
      weightedAvgOutOf10,
    };
  });

  if (summaries.length === 0) {
    return { summaries, leaderId: null, isTie: false };
  }

  const sorted = [...summaries].sort((a, b) => b.weightedTotal - a.weightedTotal);
  const isTie = sorted.length > 1 && sorted[0].weightedTotal === sorted[1].weightedTotal;
  return {
    summaries,
    leaderId: isTie ? null : sorted[0].optionId,
    isTie,
  };
}

export function formatRelativeDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function buildMarkdownBrief(decision: SavedDecision): string {
  const { analysis, question, context } = decision;
  const pcResult = calculateProsConsSummaries(analysis);
  const matrixResult = calculateMatrixSummaries(analysis);
  const recOpt = analysis.options.find((o) => o.id === analysis.tieBreaker.recommendedOptionId);

  const lines: string[] = [];
  lines.push(`# ${analysis.title}`);
  lines.push('');
  lines.push(`**Decision:** ${question}`);
  if (context.trim()) {
    lines.push(`**Context:** ${context.trim()}`);
  }
  lines.push('');
  lines.push(analysis.summary);
  lines.push('');

  lines.push('## Tie-Breaker Verdict');
  lines.push(`**Recommended Edge:** ${recOpt?.name ?? 'N/A'} — ${analysis.tieBreaker.headline}`);
  lines.push('');
  lines.push(analysis.tieBreaker.rationale);
  lines.push('');
  lines.push(`- **Deciding Factor:** ${analysis.tieBreaker.decidingFactor}`);
  lines.push(`- **Gut-Check Question:** ${analysis.tieBreaker.gutCheckQuestion}`);
  lines.push(`- **Suggested Next Step:** ${analysis.tieBreaker.nextStep}`);
  lines.push('');

  lines.push('## Pros & Cons');
  for (const opt of analysis.options) {
    const group = analysis.prosCons.find((g) => g.optionId === opt.id);
    const sum = pcResult.summaries.find((s) => s.optionId === opt.id);
    lines.push(`### ${opt.name} (Net: ${sum && sum.netScore >= 0 ? `+${sum.netScore}` : sum?.netScore ?? 0})`);
    lines.push('**Pros:**');
    for (const pro of (group?.pros ?? []).filter((p) => !p.dismissed)) {
      lines.push(`- [Weight ${pro.weight}] **${pro.point}** (${pro.category}): ${pro.detail}`);
    }
    lines.push('');
    lines.push('**Cons:**');
    for (const con of (group?.cons ?? []).filter((c) => !c.dismissed)) {
      lines.push(`- [Weight ${con.weight}] **${con.point}** (${con.category}): ${con.detail}`);
    }
    lines.push('');
  }

  lines.push('## Weighted Comparison Table');
  const header = ['Criterion (Weight)', ...analysis.options.map((o) => o.name)];
  lines.push(`| ${header.join(' | ')} |`);
  lines.push(`| ${header.map(() => '---').join(' | ')} |`);
  for (const crit of analysis.comparisonCriteria) {
    const cells = analysis.options.map((opt) => {
      const ev = crit.evaluations.find((e) => e.optionId === opt.id);
      return ev ? `**${ev.score}/10** — ${ev.summary}` : '—';
    });
    lines.push(`| **${crit.name}** (${crit.weight}x) | ${cells.join(' | ')} |`);
  }
  const totals = analysis.options.map((opt) => {
    const s = matrixResult.summaries.find((m) => m.optionId === opt.id);
    return s ? `**${s.weightedAvgOutOf10}/10** (${s.weightedTotal}/${s.maxPossible})` : '—';
  });
  lines.push(`| **Weighted Total** | ${totals.join(' | ')} |`);
  lines.push('');

  lines.push('## SWOT Analysis');
  for (const opt of analysis.options) {
    const swot = analysis.swot.find((s) => s.optionId === opt.id);
    if (!swot) continue;
    lines.push(`### ${opt.name}`);
    const sections: Array<[string, typeof swot.strengths]> = [
      ['Strengths', swot.strengths],
      ['Weaknesses', swot.weaknesses],
      ['Opportunities', swot.opportunities],
      ['Threats', swot.threats],
    ];
    for (const [label, items] of sections) {
      lines.push(`**${label}**`);
      for (const item of items) {
        lines.push(`- **${item.title}** (${item.impact} impact): ${item.detail}`);
      }
      lines.push('');
    }
  }

  return lines.join('\n');
}
