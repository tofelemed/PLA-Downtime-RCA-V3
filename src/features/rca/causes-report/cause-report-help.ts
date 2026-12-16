import { createElement, Fragment } from 'react';
import type { RcaCauseReportView } from '@/api/v2/types/rca-cause-report';
import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';
import { basisSentence, valueBasisLabel } from '@/features/ux-kit/labels/value-basis';

/** The card's former ⓘ sentence, word for word (ruling 22.12). */
const NOTE = 'Investigations of your units naming each code of the cause library; the top 20 by number of investigations.';

const SCOPE_LINE = 'Every investigation to date, whatever its status, for the header unit and the chosen cause kind; investigations naming no library code are not ranked.';
const COUNT_LINE = 'An investigation counts in the row of each code it names, so rows are never added; a code named in two causes counts once in Investigations, twice in Causes recorded.';
const LOSS_LINES = ['“Approved loss” orders the 20 codes named most by their approved loss in US dollars (approved revisions only), not valued last.'];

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
    lines: [SCOPE_LINE, COUNT_LINE, ...(withMoney ? LOSS_LINES : [])],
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
