import type { PlantPolicyKind } from '@/api/v2/types/plant-policies';
import type { CardHelpContent } from '@/features/ux-kit/card-help';

const EYEBROW = 'Loss accounting rules';

/**
 * The "?" of the plant rules that carry a formula or a hard rule (owner 14 Dec 2026: "?" only for a formula or a hard
 * rule, trimmed to it). The others have none: their facts say everything.
 */
const HELP: Readonly<Partial<Record<PlantPolicyKind, CardHelpContent>>> = {
  month_close: {
    eyebrow: EYEBROW,
    title: 'About the month close',
    sections: [
      { heading: 'Deadlines', text: 'Working days after month end on the plant’s month calendar, weekend days and holidays not counted. Finance signs off on or after the quantities close.' },
      { heading: 'Materiality review', lines: ['Σ | bridge + classified unaccounted + tolerance adjustment | of the month ≥ threshold', '→ a reviewer of the named roles confirms before finance signs off'] },
    ],
  },
  coverage_gate: {
    eyebrow: EYEBROW,
    title: 'About the coverage gate',
    sections: [{ heading: 'Rule', lines: ['accepted measurement ÷ period ≥ required coverage', 'below it: the uncovered part is estimated proportionally, when allowed'] }],
  },
  reconciliation_tolerance: {
    eyebrow: EYEBROW,
    title: 'About tolerance and coding gates',
    sections: [
      { heading: 'Approval tolerance', lines: ['| unaccounted loss | ≤ tolerance', 'percent: tolerance = value % × plan target (0.5 = 0.5 %)'] },
      { heading: 'Coding gates', lines: ['coded stopped time ÷ stopped time ≥ target', 'below it: warn, or block the shift submission / day certification'] },
      { heading: 'Bridge limits', lines: ['a bridge line above the quantity or the share limit (the smaller binds)', '→ a second reviewer before approval, or refused at save'] },
    ],
  },
};

/** The rule card's "?", or none when the rule has no formula or hard rule to state. */
export function policyHelp(kind: PlantPolicyKind): CardHelpContent | undefined {
  return HELP[kind];
}
