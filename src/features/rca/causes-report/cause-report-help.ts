import { createElement, Fragment } from 'react';
import type { RcaCauseReportView } from '@/api/v2/types/rca-cause-report';
import type { CardHelpContent, HelpSection, HelpTerm } from '@/features/ux-kit/card-help';
import { basisSentence, valueBasisLabel } from '@/features/ux-kit/labels/value-basis';

/** The card's former ⓘ sentence, word for word (ruling 22.12). */
const NOTE = 'Investigations of your units naming each code of the cause library; the top 20 by number of investigations.';

const WHAT_IT_SHOWS: HelpSection = {
  heading: 'What it shows',
  text: createElement(
    Fragment,
    null,
    createElement('span', { 'data-testid': 'cause-report-note' }, NOTE),
    ' Every investigation to date counts, whatever its status, for the unit and cause kind in the band.',
  ),
};

const OTHER_RANKINGS: HelpSection = {
  heading: 'Other rankings',
  text: 'Cause portfolio counts the investigations opened in its window, by one cause kind, with their actions and outcomes. PLA › Loss breakdown › Repeat causes ranks stop reasons that repeat, not cause codes.',
};

const COUNT_LINES = [
  'An investigation that names several codes counts in each of their rows, so rows are never added and there is no total.',
  'An investigation that names a code in two causes counts once in Investigations and twice in Causes recorded.',
  'Causes count as recorded in the investigations.',
];
const LOSS_RANK_LINE = '“Approved loss” ranking orders the 20 codes named most often by their approved loss in the display currency; a code outside those 20 is not listed, however large its loss.';
const NO_CODE_LINE = 'Investigations naming no code of the library are not ranked; Cause portfolio lists them in its “No root-cause code” row.';

const CAUSE_TERMS: readonly HelpTerm[] = [
  { term: 'Cause', text: 'The code and name in the cause library; “Retired” when the code can no longer be assigned (its investigations still count).' },
  { term: 'Investigations', text: 'Investigations with at least one cause of this code.' },
  { term: 'Causes recorded', text: 'Causes naming this code across those investigations.' },
];
const LOSS_TERM: HelpTerm = {
  term: 'Approved loss',
  text: 'The approved loss of the events and loss lines linked to those investigations, the same figure as each investigation’s outcome; “No approved loss” when none is linked; “Not valued” when no approved price applies, never 0; “partly valued” and “provisional exchange rate” as on the outcome.',
};

const DRILL_TERM: HelpTerm = {
  term: 'Investigations',
  text: 'RCA analysis filtered by the code (“Cause: CODE — Name”). It carries neither the unit nor the cause kind, so it can list more investigations than the row counts.',
};
const LOSS_DRILL_TERM: HelpTerm = { term: 'Approved loss', text: 'No list of its own; each investigation’s Links & outcome lists the events and loss lines behind it.' };

const EMPTY_TERM: HelpTerm = { term: 'No investigation … names a cause code', text: 'No investigation of these units names a library code in a cause of this kind yet.' };
const NOT_VALUED_TERM: HelpTerm = { term: 'Not valued', text: 'The linked loss has no approved price in this currency.' };

export interface CauseReportHelpInput {
  view: RcaCauseReportView['view'];
  basis: string | null;
  /** the reader sees approved loss (`canViewMoney`); without it no amount, ranking or basis words */
  withMoney: boolean;
}

/** The value basis and the basis sentence as sent (money roles); otherwise what the counts are. */
function dataBasisOf({ view, basis, withMoney }: CauseReportHelpInput): HelpSection {
  if (!withMoney) return { heading: 'Data basis', text: 'Counts as recorded now in the investigations of your units.' };
  return {
    heading: 'Data basis',
    text: createElement(
      Fragment,
      null,
      view ? `${valueBasisLabel(view)}. ` : '',
      basis ? createElement('span', { 'data-testid': 'cause-report-basis' }, basisSentence(basis)) : null,
    ),
  };
}

/**
 * The one help of Top recurring causes (rulings 22.5–22.8, 22.10, 22.12): the old ⓘ word for word, why rows are never
 * added, what the approved-loss ranking does, what is not ranked, where the count leads and what it does not carry, the
 * other rankings, the missing-data words and the data basis (money roles).
 */
export function causeReportHelp(input: CauseReportHelpInput): CardHelpContent {
  const { withMoney } = input;
  const sections: HelpSection[] = [
    WHAT_IT_SHOWS,
    { heading: 'How the figures fit together', lines: [...COUNT_LINES, ...(withMoney ? [LOSS_RANK_LINE] : []), NO_CODE_LINE] },
    { heading: 'Figures', terms: withMoney ? [...CAUSE_TERMS, LOSS_TERM] : CAUSE_TERMS },
    { heading: 'Where the rows lead', terms: withMoney ? [DRILL_TERM, LOSS_DRILL_TERM] : [DRILL_TERM] },
    OTHER_RANKINGS,
    { heading: 'When figures are missing', terms: withMoney ? [EMPTY_TERM, NOT_VALUED_TERM] : [EMPTY_TERM] },
    dataBasisOf(input),
  ];
  return { eyebrow: 'Asset reliability', title: 'About top recurring causes', sections };
}
