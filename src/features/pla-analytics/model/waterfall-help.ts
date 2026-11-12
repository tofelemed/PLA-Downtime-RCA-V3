import type { ReactNode } from 'react';
import type { ScopeWaterfallView } from '@/api/v2/types/pla-analytics';
import type { CardHelpContent, HelpTerm } from '@/features/ux-kit/card-help';
import { waterfallBarLabel } from '@/features/plan-dashboard/model/display';

type Ledger = ScopeWaterfallView['ledger'];
type Bar = ScopeWaterfallView['bars'][number];

/** The two tiles: where the waterfall starts on each ledger, and where it ends (UI review 1.6: the statement's name). */
export const OPENING: Readonly<Record<Ledger, HelpTerm & { term: string; text: string }>> = {
  plan: { term: 'Plan target', text: 'Planned production from the approved plan for the selected periods. The waterfall starts here and steps down through each loss to actual good production.' },
  capacity: { term: 'Sustained capacity', text: 'What the unit can make at its approved sustained rate over the full time of the selected periods, before planned downtime is taken off. The waterfall starts here.' },
};
export const CLOSING = { term: 'Actual good production', text: 'On-spec product made in the selected periods. Off-grade output is a quality loss, not counted here. The waterfall ends here.' } as const;

const WHAT: Readonly<Record<Ledger, string>> = {
  plan: 'How the plan target of the selected units and dates steps down through each loss to actual good production, after each period’s saved decisions.',
  capacity: 'How the sustained capacity of the selected units and dates steps down through planned downtime and each loss to actual good production.',
};

const BAR_TERMS: readonly HelpTerm[] = [
  { term: 'Loss bars', text: 'Equipment downtime loss, Reduced throughput loss, Quality loss and grade transition: the production each kind of loss took, from the periods’ loss lines. Their names are the Accounting statement’s.' },
  { term: 'Unaccounted', text: 'Shortfall that no cause explains yet: the open remainder, drawn as a loss.' },
  { term: 'Over-accounted', text: 'Causes claim more than the shortfall: a data error to correct before the period can be submitted, not good news. It is drawn in the loss colour.' },
  { term: 'Overproduction', text: 'Output above plan.' },
  { term: 'Closes to actual', text: 'The start plus every bar equals actual good production exactly. “Does not close” means a figure is missing or inconsistent, and the bars need review.' },
];

const LEADS: Readonly<Record<Ledger, string>> = {
  plan: 'Per day opens the Accounting statement rows of the same units and dates. A loss bar opens its loss events, quality its lot dispositions, Unaccounted the reconciliation.',
  capacity: 'Sustained capacity opens the approved rates (Capacity gap); Actual good production opens the Accounting statement rows. A loss bar opens its loss events, quality its lot dispositions, Unaccounted the reconciliation.',
};

const MISSING =
  'Periods without a calculation, and product parts of periods whose target, actual or capacity is unknown, are left out of the bars and counted in the note above the chart; nothing is drawn as 0. The note counts product parts of periods, while the Accounting statement counts whole periods not in its total, so the two numbers can differ for the same dates.';

/** One step of the identity as a line: "− Equipment downtime loss 121.00 t" (the sign is the server delta's, shown once). */
function stepLine(bar: Bar, quantity: (value: string) => string): string {
  const delta = bar.delta ?? '0';
  const negative = delta.startsWith('-');
  return `${negative ? '−' : '+'} ${waterfallBarLabel(bar)} ${quantity(negative ? delta.slice(1) : delta)}`;
}

/**
 * The identity with the live figures (owner D10): the start, every step with its server sign, and the end — the same
 * figures as "View waterfall values", nothing computed here.
 */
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
  /** runs, policy versions and as-of time */
  basis: ReactNode;
}

/**
 * The overview card's help (owner D10, UI review 1.4): what it shows, how the figures fit together with the live
 * figures, the tiles, every bar kind and the close check, where the figures lead (the rates only on the capacity
 * ledger), the missing-data rules and the data basis.
 */
export function waterfallHelp({ ledger, data, quantity, basis }: WaterfallHelpInput): CardHelpContent {
  return {
    eyebrow: 'Overview',
    title: 'About the waterfall',
    sections: [
      { heading: 'What it shows', text: WHAT[ledger] },
      ...(data ? [{ heading: 'How the figures fit together', lines: fitLines(data, quantity) }] : []),
      { heading: 'Figures', terms: [OPENING[ledger], CLOSING, ...BAR_TERMS] },
      { heading: 'Where the figures lead', text: LEADS[ledger] },
      { heading: 'When figures are missing', text: MISSING },
      ...(basis ? [{ heading: 'Data basis', text: basis }] : []),
    ],
  };
}
