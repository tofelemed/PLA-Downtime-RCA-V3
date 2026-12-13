import type { ScopeWaterfallView } from '@/api/v2/types/pla-analytics';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { waterfallBarLabel } from '@/features/plan-dashboard/model/display';

type Ledger = ScopeWaterfallView['ledger'];
type Bar = ScopeWaterfallView['bars'][number];

/** The two cards: where the waterfall starts on each ledger, and where it ends (UI review 1.6: the statement's name); the text is their hover line. */
export const OPENING: Readonly<Record<Ledger, { term: string; text: string }>> = {
  plan: { term: 'Plan target', text: 'Planned production from the approved plan for these periods' },
  capacity: { term: 'Sustained capacity', text: 'What the units can make at their approved sustained rate over the full time of these periods' },
};
export const CLOSING = { term: 'Actual good production', text: 'On-spec product made in these periods; off-grade output is a quality loss' } as const;

/** What the server's close check means when it fails: the "Does not close" badge's hover line (owner 13 Dec 2026: "?" holds the formula only). */
export const CLOSE_RULE = 'A figure is missing or inconsistent, and the bars need review.';

/** One step of the identity as a line: "− Equipment downtime loss 121.00 t" (the sign is the server delta's, shown once). */
function stepLine(bar: Bar, quantity: (value: string) => string): string {
  const delta = bar.delta ?? '0';
  const negative = delta.startsWith('-');
  return `${negative ? '−' : '+'} ${waterfallBarLabel(bar)} ${quantity(negative ? delta.slice(1) : delta)}`;
}

/** The identity with the live figures: the start, every step with its server sign, and the end. */
function fitLines(data: ScopeWaterfallView, quantity: (value: string) => string): string[] {
  const opening = OPENING[data.ledger];
  const steps = data.bars.filter((bar) => bar.kind === 'step');
  return [
    `${opening.term} − the losses ± the closing steps = ${CLOSING.term}`,
    ...(data.opening === null ? [] : [`${opening.term} ${quantity(data.opening)}`]),
    ...steps.map((bar) => stepLine(bar, quantity)),
    ...(data.closing === null ? [] : [`= ${CLOSING.term} ${quantity(data.closing)}`]),
  ];
}

export interface WaterfallHelpInput {
  ledger: Ledger;
  /** the server's waterfall, when it has arrived */
  data: ScopeWaterfallView | undefined;
  /** a server quantity in the plant's digits with the waterfall's unit, e.g. "1,392.00 t" */
  quantity: (value: string) => string;
}

/**
 * The overview card's "?" (owner P01 D4; owner 13 Dec 2026: trimmed to the formula): the identity with the live
 * figures — the same figures as the values table, nothing computed here.
 */
export function waterfallHelp({ ledger, data, quantity }: WaterfallHelpInput): CardHelpContent {
  const lines = data ? fitLines(data, quantity) : [`${OPENING[ledger].term} − the losses ± the closing steps = ${CLOSING.term}`];
  return {
    title: 'About the waterfall',
    sections: [{ heading: 'Formula', lines }],
  };
}
