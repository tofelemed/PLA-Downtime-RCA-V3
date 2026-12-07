import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';
import type { AnalyticsScope } from './analytics-scope';
import { revisionSelectionLabel } from './links';
import { valuationViewLabel, type UnitValuationMetric } from './valuation-card';

/**
 * The help of the Loss valuation cards (page 7 ruling 15, owner D10): what the card shows (`info`, "What it shows"), how
 * its figures fit together, each figure, where it leads, the view and currency, the ledger and revisions, the declared
 * rule and the missing-data rules. No figure is printed; `AnalyticsCard` adds "Data basis" (runs, valuation policy,
 * coverage, as of) last.
 */
export interface ValuationCardHelp {
  info: string;
  help: CardHelpContent;
}

export interface ValuationHelpInput {
  ledger: AnalyticsScope['ledger'];
  isDeclared: boolean;
  approvedOnly: boolean;
}

export const VALUATION_EYEBROW = 'Loss valuation';

/** The title of both valuation cards' help: the card title is hidden and changes with the view (batch B1 check). */
export const VALUATION_HELP_TITLE = 'About loss valuation';

/** Where finance keeps the inputs, in words only (pla-sme R4: nothing editable here). */
export const FINANCE_INPUTS = 'Finance maintains valuation policies, rates, exchange rates and demand status under Configuration › Valuation.';

/** The incomplete note's rule, said in every valuation help. */
export const LEFT_OUT = 'Periods without a calculation are left out and counted in the note above the table.';

/** How the currency is chosen today (ruling 16): the switch is hidden, so US dollars, picked and never converted. */
export const DOLLARS = 'Amounts are in US dollars. Every value is stored in US dollars and Iranian rials, from approved, dated exchange rates; the page picks the dollar figures and converts nothing.';

/** The ledger the band shows and the revision choice (pla-sme §3.4): where the values come from. */
export function ledgerPart({ ledger, approvedOnly }: Omit<ValuationHelpInput, 'isDeclared'>, values: string): HelpSection {
  const source =
    ledger === 'plan'
      ? `Plan ledger: approved periods keep the ${values} stored when they were approved; other periods use their calculation’s ${values}.`
      : 'Capacity ledger: always the calculation’s values, approved or not.';
  return { heading: 'Ledger and revisions', text: `${source} ${revisionSelectionLabel(approvedOnly)}. Provisional shows when a draft period is included. Periods whose start falls in the window.` };
}

/** A declared plant (ruling 18): what a declared line's value prices, and no capacity ledger. */
export function declaredPart(prices: string): HelpSection {
  return { heading: 'Declared accounting', text: `This plant declares its losses. Each loss line is a reason’s share of the day’s shortfall, and ${prices} that share. The plant has no capacity ledger.` };
}

const VIEW_MEANING: Readonly<Record<UnitValuationMetric, string>> = {
  margin: 'Selling price minus variable cost, times the quantity lost: the cash forgone on output not sold.',
  standard_cost: 'What the quantity lost would have cost to make at standard: an absorption figure, not cash lost.',
  operational_cost: 'The cost per hour valuation rate of each line’s cost code, times the hours lost.',
};

const VIEWS =
  'Contribution margin: the cash forgone on output not sold. Standard cost: what the lost output would have cost at standard, an absorption figure, not cash lost. Operational cost: the cost per hour of downtime from the cost codes’ valuation rates, times the hours lost. Economic impact: lost contribution on sales actually forgone, plus the extra costs of scrap, downgrade and rework, shown by component. These are alternative costings of the same losses: one is shown at a time, and they are never added together.';

function fitLines(): string[] {
  return [
    'Total = the unit rows added up, over the same periods and loss kinds',
    'A unit = its valued loss lines: equipment downtime, reduced throughput, quality, transition, loss classified as unaccounted, and bridges',
    'Recovery is not subtracted, and unaccounted loss that no line explains carries no value, so this total is neither the accounting statement’s nor the loss tree’s figure',
  ];
}

function figureSection(metric: UnitValuationMetric, viewLabel: string): HelpSection {
  return {
    heading: 'Figures',
    terms: [
      { term: 'Unit', text: 'A unit in the band’s scope. Its name opens its loss events.' },
      { term: `Value (USD) · ${viewLabel}`, text: VIEW_MEANING[metric] },
      { term: 'Total', text: 'The total of the unit rows, with the number of units it covers, shown on every page of the table. Not shown when the table has a single row: that row is the total.' },
      { term: 'partly valued', text: 'Some loss lines of the row have no price. The amount covers the priced lines only.' },
      { term: 'provisional rate', text: 'Converted with a provisional exchange rate authorised by finance. Revalued when the final rate is approved.' },
      { term: 'Not valued (reason)', text: 'No amount could be given; the reason names the missing input. Never shown as 0. The “Not valued” badge beside the title means nothing in this view is valued for these periods.' },
    ],
  };
}

const LEAD: HelpSection = {
  heading: 'Where the figures lead',
  terms: [
    { term: 'A unit', text: 'Opens the loss events of that unit for the same dates and revision (Loss breakdown › Loss events). The list shows lost quantities, not values. Values by reason are on Loss breakdown › Loss tree, with this view as the metric.' },
    { term: 'Total', text: 'No link of its own: its rows are the units above.' },
    {
      term: 'Differences',
      text: 'The event list shows events overlapping the dates; these values count periods starting in them, so the edges can differ. Loss lines with no event (manual lines, bridges, loss classified as unaccounted) are valued here but are not in the event list. On the capacity ledger the values come from capacity-ledger lines, while the event list shows plan-ledger quantities.',
    },
  ],
};

const MISSING = `A line without an approved valuation policy, rate, exchange rate or demand status stays unvalued, with its reason. Nothing is valued before finance approves the policy. “Nothing valued in these periods.”: no loss line of the window was valued in this view. ${FINANCE_INPUTS} ${LEFT_OUT}`;

/** The unit card of the three cost views (contribution margin, standard cost, operational cost). */
export function lossValueHelp({ metric, ...input }: ValuationHelpInput & { metric: UnitValuationMetric }): ValuationCardHelp {
  const viewLabel = valuationViewLabel(metric);
  const sections: HelpSection[] = [
    { heading: 'How the figures fit together', lines: fitLines() },
    figureSection(metric, viewLabel),
    LEAD,
    { heading: 'Valuation view and currency', text: `${VIEWS} ${DOLLARS} When no dollar value exists, each reported currency has its own column.` },
    ledgerPart(input, 'values'),
    ...(input.isDeclared ? [declaredPart('its value prices')] : []),
    { heading: 'When figures are missing', text: MISSING },
  ];
  return {
    info: `What the losses of the selected units and dates are worth on the ${viewLabel} view, one row per unit, largest first. Each value prices a period’s loss lines with the valuation policy, rates and exchange rates its calculation captured, and these are added up.`,
    help: { eyebrow: VALUATION_EYEBROW, title: VALUATION_HELP_TITLE, sections },
  };
}
