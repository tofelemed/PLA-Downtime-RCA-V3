import type { HelpSection } from '@/features/ux-kit/card-help';
import { declaredPart, DOLLARS, FINANCE_INPUTS, LEFT_OUT, ledgerPart, VALUATION_EYEBROW, VALUATION_HELP_TITLE, type ValuationCardHelp, type ValuationHelpInput } from './valuation-help';

/** The economic view's identity in words (server `economic-view.ts`, `rework-parts.ts`): the parts never overlap. */
const FIT_LINES = [
  'Total = the parts added up (the economic-impact total)',
  'Output never made → lost contribution, only when demand was not met: the lost output was a lost sale',
  'Scrap → lost contribution + variable cost already spent − salvage + disposal',
  'Downgrade → price difference + disposal',
  'Successful rework → rework cost + yield loss + output displaced at a sold-out unit, never the lost contribution of the recovered sale',
  'Not broken down: values stored before the breakdown existed, kept so that the parts still add up to the total',
];

const FIGURES: HelpSection = {
  heading: 'Figures',
  terms: [
    { term: 'Component', text: 'One economic part, in the report’s order. “Not broken down” and “Not valued” come last.' },
    { term: 'Value (USD) · Economic impact', text: 'The part’s value in US dollars. Salvage is negative: it reduces the cost of scrap. A part with a missing value reads “Not valued”; its reasons are in Notes.' },
    { term: 'Quantity', text: 'The quantity the part applies to, in each unit of measure.' },
    { term: 'Notes', text: '“partly valued”, “provisional FX rate”, and the reasons a value is missing.' },
    { term: 'Total', text: 'The economic-impact total, with the number of parts it covers. Not shown when the table has a single row.' },
  ],
};

const LEAD: HelpSection = {
  heading: 'Where the figures lead',
  terms: [
    { term: 'Lost contribution', text: 'Opens the loss events of every component for the same dates and revision. Scrapped lots’ lost sales are listed under the dispositions. Lines with no event are not in the list. The list shows quantities, not values.' },
    { term: 'Scrap, downgrade, rework, yield-loss and displaced-output parts', text: 'Open the periods with their lot dispositions (Reconciliation & data quality). The periods list dispositions, not values.' },
    { term: 'Not broken down', text: 'No list of its own: these values were stored before the breakdown existed.' },
    { term: 'Not valued', text: 'No amount, and no list of its own. The reasons are in Notes.' },
    { term: 'Total', text: 'No link of its own: its rows are the parts above.' },
  ],
};

const VIEW =
  'Economic impact: lost contribution on sales actually forgone, plus the extra costs of scrap, downgrade and rework. It is never added to contribution margin, standard cost or operational cost.';

const MISSING = `A part with a line that lacks an approved exchange rate reads “Not valued”, never a partial sum. “No economic value in these periods.” means the valuation policy has no economic view, or no loss line was valued in it. ${FINANCE_INPUTS} ${LEFT_OUT}`;

/** The economic impact card, one row per economic part (page 7 rulings 12, 13, 15 and 17). */
export function economicHelp(input: ValuationHelpInput): ValuationCardHelp {
  const sections: HelpSection[] = [
    { heading: 'How the figures fit together', lines: FIT_LINES },
    FIGURES,
    LEAD,
    { heading: 'Valuation view and currency', text: `${VIEW} ${DOLLARS} When no dollar value exists, the table shows the first currency reported.` },
    ledgerPart(input, 'line values'),
    ...(input.isDeclared ? [declaredPart('its parts price')] : []),
    { heading: 'When figures are missing', text: MISSING },
  ];
  return {
    info: 'The economic impact of the losses of the selected units and dates, split into parts that do not overlap. Each part is added up from the stored line values.',
    help: { eyebrow: VALUATION_EYEBROW, title: VALUATION_HELP_TITLE, sections },
  };
}
