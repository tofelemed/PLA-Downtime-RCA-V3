import { createElement, Fragment } from 'react';
import type { RcaPortfolioCauseKind, RcaPortfolioView } from '@/api/v2/types/rca-portfolio';
import type { CardHelpContent, HelpSection, HelpTerm } from '@/features/ux-kit/card-help';
import { basisSentence, valueBasisLabel } from '@/features/ux-kit/labels/value-basis';
import { REALIZED_SCALING } from '../model/realized-difference';
import { noCodeLabel } from './portfolio-model';

const FIT_LINES = [
  'Rows are never added, so there is no total.',
  'Actions and Effectiveness count the actions of those investigations; “Not verified yet” is an action that is not cancelled and has no verdict.',
  `Realized difference: per measure, what the baseline expected against what was observed, summed over each investigation’s latest evaluated action. ${REALIZED_SCALING} “fewer” or “less” means better than the baseline, “more” means worse; “As expected” when they are equal. It is a difference, not a rate per investigation: a short verification window gives small fractions (“0.01 fewer recurrences than expected”).`,
  'Claims in another currency are counted, never converted.',
  'Causes count as recorded in the investigations.',
];

const CASE_TERMS: readonly HelpTerm[] = [{ term: 'Investigations', text: 'Investigations opened in the window that name this code, by status; the newest five are listed under “Newest investigations”.' }];
const APPROVED_TERM: HelpTerm = {
  term: 'Approved loss',
  text: 'The approved loss of their linked events and loss lines, the same figure as each investigation’s outcome; “Not reported in <currency>” when it exists only in another currency; “Not valued” when no approved price applies.',
};
const ACTION_TERMS: readonly HelpTerm[] = [
  { term: 'Actions', text: 'All, then open, done, cancelled; overdue = past its due day and still open (a warning badge). Zero counts are left out; “None” when every count is zero.' },
  { term: 'Effectiveness', text: 'Action verdicts: Effective · Not effective · Not enough evidence yet · Not verified yet. Zero counts are left out; “None” when every count is zero.' },
];
const CLAIMED_TERM: HelpTerm = { term: 'Claimed avoided', text: 'What action owners claim they avoided; “No claim” when none; “+n in another currency”.' };
const REALIZED_TERM: HelpTerm = { term: 'Realized difference', text: 'Fewer or more recurrences, or less or more downtime, than the baseline expected, with the number of investigations it sums; “As expected” when equal; “Not evaluated” until an action is verified.' };

const LEADS: HelpSection = {
  heading: 'Where the rows lead',
  terms: [
    { term: 'Investigations count', text: 'RCA analysis filtered by the code (“Cause: CODE — Name”). It carries neither the window, the unit nor the cause kind, so it can list more, and older, investigations.' },
    { term: 'A status count', text: 'The same list, also filtered by that status.' },
    { term: 'Newest investigations', text: 'The investigation; its Actions tab; its Links tab, with the events and loss lines behind the approved loss.' },
    { term: 'Action and verdict counts', text: 'No list of their own: actions are not listed by cause code. The newest investigations’ Actions links open theirs.' },
    { term: 'No-code row', text: 'No list: the investigation list cannot filter for “no code”. The newest are listed in the row.' },
  ],
};

const RECURRING: HelpSection = {
  heading: 'Recurring causes',
  text: 'Recurring causes ranks every investigation to date, every cause kind, by investigations or approved loss; this page judges the investigations opened in the window.',
};

const EMPTY_TERM: HelpTerm = { term: 'No investigation was opened in this window', text: 'No investigation of these units opened in the window.' };
const NO_LOSS_TERM: HelpTerm = { term: 'No approved loss', text: 'No approved loss line is linked to these investigations.' };
const NOT_EVALUATED_TERM: HelpTerm = { term: 'Not evaluated', text: 'No action of these investigations has a verdict with a measured difference yet.' };

export interface PortfolioHelpInput {
  /** the report's note on the separate figures, shown word for word */
  note: string;
  view: RcaPortfolioView['view'];
  basis: string | null;
  /** the window opened in the plant's short form ("15 Aug – 13 Nov 2026") */
  windowText: string;
  kind: RcaPortfolioCauseKind;
  /** the reader sees money (`canViewMoney`); without it no money terms or value basis */
  withMoney: boolean;
}

function whatItShows(kind: RcaPortfolioCauseKind): HelpSection {
  return {
    heading: 'What it shows',
    text: `The investigations of your units opened in the window, grouped by the cause code of their ${kind} causes (as chosen in the band), most investigations first: what they cost, what is being done and whether it worked. Investigations naming no code of that kind form the “${noCodeLabel(kind)}” row.`,
  };
}

/** The window opened, then (money roles) the value basis and the basis sentence as sent. */
function dataBasisOf({ view, basis, windowText, withMoney }: PortfolioHelpInput): HelpSection {
  const value = withMoney && view ? ` ${valueBasisLabel(view)}.` : '';
  const sentence = withMoney && basis ? createElement('span', { 'data-testid': 'portfolio-basis' }, ` ${basisSentence(basis)}`) : null;
  return { heading: 'Data basis', text: createElement(Fragment, null, `Investigations opened ${windowText}.${value}`, sentence) };
}

/**
 * The one help of the cause portfolio (ruling 23.14): the report's note word for word first, why rows are never added,
 * that actions and verdicts count actions, the realised difference and its sign, where each count leads and what it
 * carries, how it differs from Recurring causes, the missing-data words and the data basis.
 */
export function portfolioHelp(input: PortfolioHelpInput): CardHelpContent {
  const { note, withMoney } = input;
  const money = (term: HelpTerm) => (withMoney ? [term] : []);
  const sections: HelpSection[] = [
    whatItShows(input.kind),
    { heading: 'How the figures fit together', lines: [createElement('span', { 'data-testid': 'portfolio-note' }, note), ...FIT_LINES] },
    { heading: 'Figures', terms: [...CASE_TERMS, ...money(APPROVED_TERM), ...ACTION_TERMS, ...money(CLAIMED_TERM), REALIZED_TERM] },
    LEADS,
    RECURRING,
    { heading: 'When figures are missing', terms: [EMPTY_TERM, ...money(NO_LOSS_TERM), NOT_EVALUATED_TERM] },
    dataBasisOf(input),
  ];
  return { eyebrow: 'Asset reliability', title: 'About loss, cause, action and outcome', sections };
}
