import type { CardHelpContent, HelpSection, HelpTerm } from '@/features/ux-kit/card-help';

/** The card's former ⓘ, word for word (page 15 ruling 9). */
const LEDGER_INFO = 'Availability losses of the plan ledger: approved lines where the period is approved, else its current calculation.';

function whatItShows(declared: boolean): HelpSection {
  const rows = declared
    ? 'One row per reason for the units, window and revision in the band, largest first: the declared loss, by reason.'
    : 'One row per stop reason for the units, window and revision in the band, largest first: what the stops cost in production.';
  return { heading: 'What it shows', text: `${LEDGER_INFO} ${rows}` };
}

/** What one row holds: stop time × rate on a computed plant; the declared shortfall by reason on a declared one (F3). */
const ROW_COMPUTED =
  'A row = the availability loss lines coded in that reason: stopped time × planned rate, for full stops at or above the micro-stop threshold; uncoded stops keep their lines under “Not coded”';
const ROW_DECLARED =
  'A row = the availability loss lines of that reason: on this declared plant, the declared shortfall of each production loss event × that reason’s share (see Declared accounting)';

const fit = (declared: boolean): HelpSection => ({
  heading: 'How the figures fit together',
  lines: [
    declared ? ROW_DECLARED : ROW_COMPUTED,
    'Share and Cumulative are of the total of all groups in the unit or currency shown',
    'Total = the sum of these loss lines, every group included. It is not the Accounting statement’s gross attributed loss, which is taken after each period’s decisions, and it holds no micro-stop or rate (performance) loss',
    'Amounts in different units or currencies are never added: one table per unit of measure; Lost value shows the display currency (USD by default, IRR by the header switch), or every currency when none is in the display currency',
    'The 20 largest reasons are listed; when more exist the card says how many are left out, and the total still covers every group',
  ],
});

const FIGURES: HelpSection = {
  heading: 'Figures',
  terms: [
    { term: 'Amount', text: 'Lost quantity of the reason’s availability loss lines, in the unit the heading names' },
    { term: 'Lost value', text: 'The same lines in one valuation view, named under the currency in the heading; views are never added. Lines without an approved price read “Not valued (reason)”, never 0; “partly valued” when some are' },
    { term: 'provisional rate', text: 'Converted with a provisional exchange rate; revalued when the final rate is approved' },
    { term: 'Share · Cumulative', text: 'The row’s share of the total shown, and that share added to every larger row before it' },
    { term: 'Lines', text: 'Loss lines behind the row' },
  ],
};

/** The reason and Not coded rows: stops on a computed plant, the OT-declared production loss events on a declared one (owner 2026-11-13). */
function leadTerms(declared: boolean): HelpTerm[] {
  if (!declared) {
    return [
      { term: 'A reason', text: 'Event Hub: the stops coded in that reason, same units and window, every coding state. The list shows time, not tonnes, and lists stops overlapping the window while the figures sum periods starting in it.' },
      { term: 'Not coded', text: 'Event Hub “To code”: the uncoded stops of the same units and window, with Code for event writers.' },
    ];
  }
  return [
    { term: 'A reason', text: 'Event Hub: the production loss events of that reason, same units and window, every coding state, the events the row’s tonnes come from. The list lists events overlapping the window while the figures sum periods starting in it.' },
    { term: 'Not coded', text: 'Event Hub “To code”: the uncoded production loss events of the same units and window, with Code for event writers.' },
  ];
}

function leads(declared: boolean): HelpSection {
  return {
    heading: 'Where the rows lead',
    terms: [
      ...leadTerms(declared),
      { term: 'Manual line, no event', text: 'Manual loss lines with no event: nothing to open.' },
      { term: 'Start investigation', text: 'On Downtime reasons and Assets / bad actors, for investigation writers.' },
    ],
  };
}

const DECLARED: HelpSection = {
  heading: 'Declared accounting',
  text: 'This plant declares its losses: the loss lines here come from the production loss events the OT system declares, by their reasons; stops add no loss line of their own. Each period page shows the stops cross-check (stop time × planned rate) beside the declared shortfall; it is never a loss line. Downtime reasons ranks stopped time and stop count.',
};

const NO_LINES_COMPUTED = { term: 'No availability losses in this scope', text: 'Periods are calculated and hold no availability loss line.' };
const NO_LINES_DECLARED = { term: 'No declared availability loss in this window', text: 'Periods are calculated and their declared losses hold no availability loss line.' };

const whenMissing = (declared: boolean): HelpSection => ({
  heading: 'When figures are missing',
  terms: [
    { term: 'Totals are incomplete', text: 'The share of periods calculated and how many are missing; those periods have no loss lines here.' },
    { term: 'No calculated period in this window', text: 'No calculated period of these units starts in the window.' },
    declared ? NO_LINES_DECLARED : NO_LINES_COMPUTED,
  ],
});

export interface LostProductionHelpInput {
  /** the plant declares its losses: its lines come from the declared production loss events, none from stops */
  declared: boolean;
  /** ledger, revision, runs, policy, coverage and as-of in words; null while unknown */
  basis: string | null;
}

/**
 * The Lost production card's one help (page 15 rulings 9, 14–17, 22): the ledger rule word for word, how the rows add
 * up and what the total is not, each figure, where rows lead or why not, the declared case with the stops cross-check,
 * the missing-data rules and the data basis. The dialog prints no figure.
 */
export function lostProductionHelp({ declared, basis }: LostProductionHelpInput): CardHelpContent {
  const sections: HelpSection[] = [
    whatItShows(declared),
    fit(declared),
    FIGURES,
    leads(declared),
    ...(declared ? [DECLARED] : []),
    whenMissing(declared),
    ...(basis ? [{ heading: 'Data basis', text: `${basis}.` }] : []),
  ];
  return { eyebrow: 'Downtime analysis', title: 'About lost production by stop reason', sections };
}
