import type { DecisionTemplate } from '../types/decision';

export const DECISION_TEMPLATES: DecisionTemplate[] = [
  {
    id: 'career-offer',
    label: 'Startup leadership vs. big tech stability',
    category: 'Career',
    question:
      'Should I leave my Staff Engineer role at a stable public company to become Founding Head of Engineering at a Series A startup?',
    options: ['Join Series A Startup', 'Stay as Staff Engineer'],
    context:
      'I have 18 months of cash runway, want meaningful equity upside, but also value predictable evenings with family over the next 2 years.',
    preferredView: 'pros_cons',
  },
  {
    id: 'rent-vs-buy',
    label: 'Buy a condo now vs. keep renting and investing',
    category: 'Housing',
    question:
      'Should I buy a 2-bedroom condo in the city with a 20% down payment or keep renting for 3 more years and invest the difference in index funds?',
    options: ['Buy 2BR Condo Now', 'Rent & Invest Difference'],
    context:
      'Mortgage rates are around 6.3%. I am about 70% sure I will stay in this city for at least 5 years, and HOA fees are $650/month.',
    preferredView: 'comparison',
  },
  {
    id: 'product-pricing',
    label: 'Freemium self-serve vs. sales-led annual plans',
    category: 'Product Strategy',
    question:
      'For our B2B analytics tool, should we launch a self-serve freemium tier or focus exclusively on sales-led annual contracts?',
    options: ['Self-Serve Freemium', 'Sales-Led Annual Contracts', 'Hybrid 14-Day Free Trial'],
    context:
      'Small team of 5 engineers and 1 founder handling sales. Current ACV is $18,000, onboarding takes 2 days, and runway is 14 months.',
    preferredView: 'swot',
  },
  {
    id: 'relocation',
    label: 'Relocate to a coastal hub vs. stay near family',
    category: 'Lifestyle',
    question:
      'Should I move to a major coastal tech hub for stronger in-person network opportunities, or remain remote in my lower-cost hometown near family?',
    options: ['Move to Coastal Hub', 'Stay Remote Near Family'],
    context:
      'Cost of living would jump ~45%, but my role is increasingly shifting toward hybrid leadership roles.',
    preferredView: 'pros_cons',
  },
];
