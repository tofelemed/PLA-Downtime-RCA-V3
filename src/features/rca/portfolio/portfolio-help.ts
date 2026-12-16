import { createElement, Fragment } from 'react';
import type { RcaPortfolioCauseKind, RcaPortfolioView } from '@/api/v2/types/rca-portfolio';
import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';
import { basisSentence, valueBasisLabel } from '@/features/ux-kit/labels/value-basis';
import { noCodeLabel } from './portfolio-model';

const REALIZED_RULE = 'Realized difference = observed − expected (the baseline scaled to the verification window by run hours), per measure, summed over each investigation’s latest evaluated action; actions reading “Not enough evidence yet” are left out (“Not verifiable yet” when none is left).';
const COUNT_RULE = 'Not verified yet = an action not cancelled and without a verdict. Overdue = past its due day and still open.';
const CLAIMS_RULE = 'Claims in another currency are counted, never converted.';

export interface PortfolioHelpInput {
  /** the report's note on the separate figures, shown word for word */
  note: string;
  view: RcaPortfolioView['view'];
  basis: string | null;
  /** the window opened in the plant's short form ("15 Aug – 13 Nov 2026") */
  windowText: string;
  kind: RcaPortfolioCauseKind;
  /** the reader sees money (`canViewMoney`); without it no claims rule or value basis */
  withMoney: boolean;
}

/** The ranking rule: what a row is, its order, and why rows are never added. */
function rowsOf(kind: RcaPortfolioCauseKind): HelpSection {
  return {
    heading: 'How rows are built',
    lines: [
      `Investigations opened in the window, by the cause code of their ${kind} causes, most investigations first; none such → “${noCodeLabel(kind)}”.`,
      'An investigation counts in the row of each of its codes, so rows are never added.',
    ],
  };
}

/** The figures' rules: the report's note word for word first, then the counts and the realised difference. */
function figuresOf({ note, withMoney }: PortfolioHelpInput): HelpSection {
  const noteLine = createElement('span', { 'data-testid': 'portfolio-note' }, note);
  return { heading: 'Formulas', lines: [noteLine, REALIZED_RULE, COUNT_RULE, ...(withMoney ? [CLAIMS_RULE] : [])] };
}

/** The window opened, then (money roles) the value basis and the basis sentence as sent. */
function dataBasisOf({ view, basis, windowText, withMoney }: PortfolioHelpInput): HelpSection {
  const value = withMoney && view ? ` ${valueBasisLabel(view)}.` : '';
  const sentence = withMoney && basis ? createElement('span', { 'data-testid': 'portfolio-basis' }, ` ${basisSentence(basis)}`) : null;
  return { heading: 'Data basis', text: createElement(Fragment, null, `Investigations opened ${windowText}.${value}`, sentence) };
}

/**
 * The one "?" of the cause portfolio (owner 14–16 Dec 2026: only a formula, a ranking rule or the data basis, a few
 * short lines): how rows are built, the formulas (the report's note word for word, the realised difference with the D14
 * rule, the counts) and the data basis.
 */
export function portfolioHelp(input: PortfolioHelpInput): CardHelpContent {
  return { eyebrow: 'Reliability', title: 'About the cause portfolio', sections: [rowsOf(input.kind), figuresOf(input), dataBasisOf(input)] };
}
