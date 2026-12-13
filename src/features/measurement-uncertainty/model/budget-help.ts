import type { CardHelpContent } from '@/features/ux-kit/card-help';

/**
 * The one "?" of Measurement uncertainty (owner 13 Dec 2026): the formulas only, and how U becomes the tolerance.
 */
export function budgetsHelp(): CardHelpContent {
  return {
    title: 'Uncertainty budgets',
    sections: [
      {
        heading: 'Formulas',
        lines: [
          'u_c = √(Σ (cᵢ·uᵢ)² + 2 · Σ rᵢⱼ · (cᵢ·uᵢ) · (cⱼ·uⱼ))',
          'U = k·u_c',
          '“Use as tolerance…” makes U the unit’s absolute tolerance once a second person approves it.',
        ],
      },
    ],
  };
}
