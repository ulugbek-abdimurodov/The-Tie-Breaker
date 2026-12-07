export type FrameworkTab = 'pros_cons' | 'comparison' | 'swot';

export type ImpactLevel = 'High' | 'Medium' | 'Low';

export interface DecisionOption {
  id: string;
  name: string;
  tagline: string;
}

export interface ProConItem {
  id: string;
  point: string;
  detail: string;
  weight: number; // 1 to 5 (AI assigns 1-3, user can adjust 1-5)
  category: string;
  dismissed?: boolean;
  isCustom?: boolean;
}

export interface OptionProsCons {
  optionId: string;
  pros: ProConItem[];
  cons: ProConItem[];
}

export interface CriterionEvaluation {
  optionId: string;
  summary: string;
  score: number; // 1 to 10
}

export interface ComparisonCriterion {
  id: string;
  name: string;
  description: string;
  weight: number; // 1 to 3
  evaluations: CriterionEvaluation[];
  isCustom?: boolean;
}

export interface SwotItem {
  id: string;
  title: string;
  detail: string;
  impact: ImpactLevel;
  isCustom?: boolean;
}

export interface OptionSwot {
  optionId: string;
  strengths: SwotItem[];
  weaknesses: SwotItem[];
  opportunities: SwotItem[];
  threats: SwotItem[];
}

export interface TieBreakerVerdict {
  recommendedOptionId: string;
  headline: string;
  rationale: string;
  decidingFactor: string;
  gutCheckQuestion: string;
  nextStep: string;
}

export interface DecisionAnalysis {
  title: string;
  summary: string;
  options: DecisionOption[];
  prosCons: OptionProsCons[];
  comparisonCriteria: ComparisonCriterion[];
  swot: OptionSwot[];
  tieBreaker: TieBreakerVerdict;
}

export interface SavedDecision {
  id: string;
  question: string;
  userOptions: string[];
  context: string;
  refinementHistory: string[];
  analysis: DecisionAnalysis;
  createdAt: string;
  updatedAt: string;
}

export interface DecisionTemplate {
  id: string;
  label: string;
  category: string;
  question: string;
  options: string[];
  context: string;
  preferredView: FrameworkTab;
}
