import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';

/** The card's former ⓘ, word for word (page 15 ruling 9). */
const ALLOCATION_INFO = 'Allocated: overlapping stops of several assets share each moment, so asset totals add up to the unit downtime. Stops without an asset are listed as “No asset”.';

const WHAT_IT_SHOWS: HelpSection = {
  heading: 'What it shows',
  text: 'Stop time per asset, largest first, with its stop count, for the units, products, shifts, crews, schedule class and revision in the band, from the page’s one calculation snapshot.',
};

const FIT: HelpSection = {
  heading: 'How the figures fit together',
  lines: [
    ALLOCATION_INFO,
    'An asset’s time is its allocated share, not its own outage time',
    'Share is of all asset rows; micro-stops are left out unless “Include micro-stops” is ticked',
    'Asset reliability › Bad actors is a different list: approved loss and unplanned incidents over the RCA policy’s window, with the bad-actor trigger.',
  ],
};

const FIGURES: HelpSection = {
  heading: 'Figures',
  terms: [
    { term: 'Downtime', text: 'Allocated stop time of the asset' },
    { term: 'Share', text: 'Of all asset rows' },
    { term: 'Stops', text: 'Stop occurrences starting in the window; “—” when no count is stored' },
  ],
};

const LEADS: HelpSection = {
  heading: 'Where the rows lead',
  terms: [
    { term: 'An asset', text: 'Event Hub: the stops of that asset, same units, window and schedule class; it does not carry products, shifts, crews or “Include micro-stops”, and lists stops overlapping the window.' },
    { term: 'No asset', text: '“Stops with no asset: no list of their own”.' },
    { term: 'Start investigation', text: 'Prefilled with the asset and the window; investigation writers, never on “No asset”.' },
  ],
};

const WHEN_MISSING: HelpSection = {
  heading: 'When figures are missing',
  terms: [
    { term: 'Totals are incomplete', text: 'The share of periods calculated and how many are missing; units and days without a plan or calendar are on calendar basis in the Downtime summary.' },
    { term: 'No calculated period in this window', text: 'Nothing is calculated, so no asset is ranked.' },
    { term: 'No asset downtime in this window', text: 'Periods are calculated and hold no stop.' },
  ],
};

export interface BadActorsHelpInput {
  /** revision, runs, policy, coverage and as-of in words; null while unknown */
  basis: string | null;
  /** the band offers "Export period summary" to this reader (money roles) */
  withExport: boolean;
}

/**
 * The Downtime by asset card's one help (page 15 rulings 9, 21): the allocation note word for word, the figures, where
 * an asset leads and why "No asset" does not, the missing-data rules and the page snapshot's data basis.
 */
export function badActorsHelp({ basis, withExport }: BadActorsHelpInput): CardHelpContent {
  const exportText = withExport ? ' Export period summary, at the band’s end, uses the same snapshot.' : '';
  const sections: HelpSection[] = [
    WHAT_IT_SHOWS,
    FIT,
    FIGURES,
    LEADS,
    WHEN_MISSING,
    ...(basis ? [{ heading: 'Data basis', text: `${basis}.${exportText}` }] : []),
  ];
  return { eyebrow: 'Downtime analysis', title: 'About downtime by asset', sections };
}
