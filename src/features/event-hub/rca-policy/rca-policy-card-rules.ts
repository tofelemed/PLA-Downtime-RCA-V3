import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { formatDecimal } from '@/features/ux-kit/format/decimal';
import type { DigitSystem } from '@/lib/dates';
import type { RcaPolicyVersion } from './rca-policy-api';

const EYEBROW = 'RCA triggers';

/**
 * The Triggers card's "?" (owner 14 Dec 2026: "?" only for a formula or a hard rule, trimmed to it): any one trigger is
 * enough, what a firing does, and how critical assets scale the limits.
 */
export function triggersRule(policy: RcaPolicyVersion, { money, digits }: { money: boolean; digits?: DigitSystem }): CardHelpContent {
  const factor = formatDecimal(String(policy.criticalAssets.thresholdFactor), 2, digits);
  const unscaled = money ? 'Repeats and the money limit are not scaled.' : 'Repeats are not scaled.';
  return {
    eyebrow: EYEBROW,
    title: 'Triggers',
    sections: [
      {
        heading: 'Rule',
        text: 'Any one trigger is enough. It recommends an investigation on the event, or opens a Draft investigation with “Open an investigation automatically”; a repeat of a problem with an open investigation is added to it.',
      },
      { heading: 'Critical assets', text: `Stop, quantity and bad-actor limits × ${factor} for assets with a listed criticality. ${unscaled}` },
    ],
  };
}

/** The Effectiveness card's "?": the verdict's formula and its conditions. */
export function effectivenessRule(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'Effectiveness',
    sections: [
      { heading: 'Formula', lines: ['rate = same-mode incidents ÷ run hours', 'reduction = 1 − rate after the action ÷ baseline rate'] },
      { heading: 'Rule', text: 'Effective when the reduction reaches the required share, with the minimum run hours and state-data coverage; in the classes named, one repeat is Not effective.' },
    ],
  };
}

/** The Methods card's "?": what accepting an investigation needs. */
export function methodsRule(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'Methods per consequence class',
    sections: [{ heading: 'Rule', text: 'Accepting an investigation needs one method of each group of its class and at least the minimum team. A class without its own row uses the default.' }],
  };
}
