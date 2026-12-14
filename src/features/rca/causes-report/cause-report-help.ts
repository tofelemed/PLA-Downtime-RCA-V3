import { createElement, Fragment } from 'react';
import type { RcaCauseReportView } from '@/api/v2/types/rca-cause-report';
import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';
import { basisSentence, valueBasisLabel } from '@/features/ux-kit/labels/value-basis';

/** The card's former ⓘ sentence, word for word (ruling 22.12). */
const NOTE = 'Investigations of your units naming each code of the cause library; the top 20 by number of investigations.';

const SCOPE_LINE = 'Every investigation to date counts, whatever its status, for the header unit and the chosen cause kind.';
const COUNT_LINE = 'An investigation naming several codes counts in each of their rows, so rows are never added and there is no total; naming a code in two causes, it counts once in Investigations and twice in Causes recorded.';
const LOSS_LINES = [
  'Approved loss: the events and loss lines linked to those investigations, approved revisions only, the same figure as each investigation’s outcome.',
  '“Approved loss” orders the 20 codes named most often by their approved loss in US dollars, not valued last; a code outside those 20 is not listed, however large its loss.',
];
const NO_CODE_LINE = 'Investigations naming no code of the library are not ranked.';
const DRILL_LINE = 'A row or bar opens RCA analysis filtered by the code; it carries neither the unit nor the cause kind, so it can list more investigations than the row counts.';

export interface CauseReportHelpInput {
  view: RcaCauseReportView['view'];
  basis: string | null;
  /** the reader sees approved loss (`canViewMoney`); without it no amount, ranking or basis words */
  withMoney: boolean;
}

/** How the causes are ranked (the rule, trimmed: owner 14 Dec 2026 "? only for a formula or a hard rule"). */
function rankingOf({ withMoney }: CauseReportHelpInput): HelpSection {
  return {
    heading: 'How causes are ranked',
    text: createElement('span', { 'data-testid': 'cause-report-note' }, NOTE),
    lines: [SCOPE_LINE, COUNT_LINE, ...(withMoney ? LOSS_LINES : []), NO_CODE_LINE, DRILL_LINE],
  };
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

/** The one "?" of Recurring causes: how the causes are ranked (scope, counting, drill) and the data basis. */
export function causeReportHelp(input: CauseReportHelpInput): CardHelpContent {
  return { eyebrow: 'Reliability', title: 'About recurring causes', sections: [rankingOf(input), dataBasisOf(input)] };
}
