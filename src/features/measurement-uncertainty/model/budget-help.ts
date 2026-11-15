import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';

/**
 * The card helps of Measurement uncertainty (page 38 ruling 18, owner D10): what the card shows, how the figures fit
 * together, each figure, the states, from budget to tolerance, who does what and the data basis. No "server".
 */
const EYEBROW = 'Measurement uncertainty';

export const TOLERANCE_WHERE = 'The unit’s tolerance in force shows on each period’s Reconciliation tab.';

const FIGURES: HelpSection = {
  heading: 'Figures',
  terms: [
    { term: 'Standard uncertainty u', text: 'One standard deviation of the input, in the budget’s unit of measure' },
    { term: 'Sensitivity c', text: 'How the input enters the result: 1 when added, −1 when subtracted' },
    { term: 'Contribution |c·u|', text: 'The input’s share of the result before combining' },
    { term: 'Combined standard uncertainty (u_c)', text: 'The inputs combined as the root sum of squares, with the stated correlations' },
    { term: 'Coverage factor (k)', text: 'k = 2 covers about 95 % for a normal distribution' },
    { term: 'Expanded uncertainty (U = k·u_c)', text: 'The figure a tolerance can take' },
    { term: 'Covariance term', text: 'The correlations’ part of the combined variance; shown when not 0' },
  ],
};

const STATES: HelpSection = {
  heading: 'States',
  terms: [
    { term: 'Waiting for approval', text: 'Proposed; the metrology approver decides' },
    { term: 'In force', text: 'Approved and effective now' },
    { term: 'Approved, not yet in force', text: 'Approved; its effective date is still to come' },
    { term: 'Ended', text: 'Approved, and ended by a later budget of the same boundary' },
    { term: 'Rejected', text: 'Not approved; the reason is on its decision line' },
  ],
};

const TO_TOLERANCE: HelpSection = {
  heading: 'From budget to tolerance',
  lines: [
    'Adoption is explicit: “Use as tolerance…” makes the expanded uncertainty the unit’s absolute tolerance, in the budget’s unit of measure — not converted, so it must match the unit’s production quantity.',
    'A new tolerance version takes effect at once; periods already calculated keep theirs until they are recalculated.',
    'A residual within the tolerance shows as the statement’s tolerance adjustment; Unaccounted loss is still published.',
    'The period’s tolerance badge warns when the budget’s review date passes, and turns red when the budget is missing or no longer equals U.',
    'The line at the top warns when the tolerance no longer equals its budget’s U, or when its budget no longer exists.',
    TOLERANCE_WHERE,
  ],
};

export function budgetsHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About uncertainty budgets',
    sections: [
      {
        heading: 'What it shows',
        text: 'The uncertainty budgets of the unit’s measurement boundaries (meters, scales, inventory, conversion, timing), newest first: each one’s inputs, its combined and expanded uncertainty, its evidence and review, and who proposed and decided it. The line at the top is the unit’s tolerance in force now and the budget it came from.',
      },
      {
        heading: 'How the figures fit together',
        lines: [
          'u_c = √(Σ (c·u)² + 2 · Σ r · (c·u)ᵢ · (c·u)ⱼ)',
          'U = k·u_c',
          'Share of variance = (c·u)² ÷ u_c²; with correlations the shares do not add to 100 %',
        ],
      },
      FIGURES,
      STATES,
      TO_TOLERANCE,
      {
        heading: 'Who does what',
        text: 'Production engineering, integration, production accounting, plant management and the metrology approver propose. The metrology approver approves or rejects, never their own. Production accounting or plant management adopt a budget in force, never their own.',
      },
      { heading: 'Data basis', text: 'Up to 200 budgets per unit, newest effective date first; every figure is calculated when the budget is proposed.' },
    ],
  };
}

export function budgetFormHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About a new budget',
    sections: [
      { heading: 'What it records', text: 'The uncertainty budget of one measurement boundary of the unit, proposed for approval.' },
      {
        heading: 'Parts',
        terms: [
          { term: 'Boundary', text: 'The boundary’s name (letters, digits, _ . -), the unit of measure and the coverage factor k (2 for about 95 %)' },
          { term: 'Components', text: 'Each input: kind, name, standard uncertainty u and sensitivity c (1 by default, −1 for a reading that is subtracted)' },
          { term: 'Correlations (optional)', text: 'Two components that move together, with r between −1 and 1; components are independent unless stated' },
          { term: 'Result', text: '“Compute” shows the combined and expanded uncertainty before anything is saved' },
          { term: 'Evidence and dates', text: 'The calibration evidence, further evidence, when the budget takes effect and its next review' },
        ],
      },
      { heading: 'Next', text: 'The metrology approver approves or rejects it; only then can someone adopt it as the tolerance.' },
    ],
  };
}
