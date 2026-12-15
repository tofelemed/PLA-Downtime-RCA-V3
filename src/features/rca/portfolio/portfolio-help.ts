import { createElement, Fragment } from 'react';
import type { RcaPortfolioCauseKind, RcaPortfolioView } from '@/api/v2/types/rca-portfolio';
import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';
import { basisSentence, valueBasisLabel } from '@/features/ux-kit/labels/value-basis';
import { REALIZED_SCALING } from '../model/realized-difference';
import { noCodeLabel } from './portfolio-model';

const REALIZED_RULE = `Realized difference: per measure, what the baseline expected against what was observed, summed over each investigation’s latest evaluated action. ${REALIZED_SCALING} “fewer” or “less” means better than the baseline, “more” means worse; “As expected” when they are equal. It is a difference, not a rate per investigation: a short verification window gives small fractions (“0.01 fewer recurrences than expected”).`;
const NOT_VERIFIABLE_RULE = 'Actions reading “Not enough evidence yet” are left out of the realized figure; “Not verifiable yet” when no verified figure is left.';
const COUNT_RULE = 'Actions and Effectiveness count the actions of those investigations; “Not verified yet” is an action that is not cancelled and has no verdict; overdue = past its due day and still open.';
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

/** The ranking rule: what a row is, its order, why rows are never added and what a row opens. */
function rowsOf(kind: RcaPortfolioCauseKind): HelpSection {
  return {
    heading: 'How rows are built',
    lines: [
      `Investigations opened in the window, grouped by the cause code of their ${kind} causes, most investigations first; those naming no such code form the “${noCodeLabel(kind)}” row.`,
      'An investigation counts in every row of its codes, so rows are never added and there is no total.',
      'A row opens RCA analysis filtered by its code; that list carries neither the window, the unit nor the cause kind, so it can list more, and older, investigations.',
    ],
  };
}

/** The figures' rules: the report's note word for word first, then the counts and the realised difference. */
function figuresOf({ note, withMoney }: PortfolioHelpInput): HelpSection {
  const noteLine = createElement('span', { 'data-testid': 'portfolio-note' }, note);
  return { heading: 'How the figures fit together', lines: [noteLine, COUNT_RULE, REALIZED_RULE, NOT_VERIFIABLE_RULE, ...(withMoney ? [CLAIMS_RULE] : [])] };
}

/** The window opened, then (money roles) the value basis and the basis sentence as sent. */
function dataBasisOf({ view, basis, windowText, withMoney }: PortfolioHelpInput): HelpSection {
  const value = withMoney && view ? ` ${valueBasisLabel(view)}.` : '';
  const sentence = withMoney && basis ? createElement('span', { 'data-testid': 'portfolio-basis' }, ` ${basisSentence(basis)}`) : null;
  return { heading: 'Data basis', text: createElement(Fragment, null, `Investigations opened ${windowText}.${value}`, sentence) };
}

/**
 * The one "?" of the cause portfolio (owner 14 Dec 2026: only a formula, a ranking rule or the data basis): how rows are
 * built, how the figures fit together (the report's note word for word, the counts, the realised difference and the D14
 * rule) and the data basis.
 */
export function portfolioHelp(input: PortfolioHelpInput): CardHelpContent {
  return { eyebrow: 'Reliability', title: 'About the cause portfolio', sections: [rowsOf(input.kind), figuresOf(input), dataBasisOf(input)] };
}
