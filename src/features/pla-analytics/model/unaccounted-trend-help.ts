import type { HelpSection } from '@/features/ux-kit/card-help';
import { inSentence } from './display';
import { revisionSelectionLabel } from './links';
import type { TrendCardHelp } from './oee-trend-help';

const FIGURES: HelpSection = {
  heading: 'Figures',
  terms: [
    { term: 'Unaccounted', text: 'The open remainder where causes explain less than the gap, summed over the row’s periods.' },
    { term: 'Over-accounted', text: 'Where causes claim more than the gap: a data-quality flag to correct, not good news.' },
    { term: 'Overproduction', text: 'Output above plan.' },
    {
      term: 'Unaccounted / gap',
      text: 'Loss nobody explained (the open remainder, tolerance adjustments and lines classified as unaccounted, capped at each product’s own gap) divided by the sum of the positive gaps, so it is not the Unaccounted column divided by another column. Marked “above target” when above the tolerance policy’s improvement target, which the cell’s tooltip names.',
    },
    { term: 'Unaccounted / plan', text: 'The same loss nobody explained, divided by planned production.' },
    { term: 'Periods', text: 'Production periods starting in that day (or shift, week or month), including any left out of the figures.' },
  ],
};

const DECLARED: HelpSection = {
  heading: 'Declared accounting',
  text: 'This plant declares its losses: availability, performance and quality in these losses are labels from the reason code, not measured parts. The OEE trends of a declared unit come from its declared production and say so; performance and quality stay blank.',
};

/**
 * The unaccounted trend card (page 4 rulings 5, 8, 13): what the three closing steps are, why "Unaccounted / gap" is
 * not one column divided by another, where the bars lead, the ledger and buckets, and on a declared plant why the
 * OEE views are missing.
 */
export function unaccountedTrendHelp({ declared, approvedOnly }: { declared: boolean; approvedOnly: boolean }): TrendCardHelp {
  const sections: HelpSection[] = [
    {
      heading: 'How the figures fit together',
      lines: [
        'Unaccounted, Over-accounted and Overproduction are the Overview waterfall’s three closing steps, summed per day (or shift, week or month), so the rows add up to its bars',
        'On the Accounting statement, Unaccounted and Over-accounted are one signed figure: Unaccounted loss',
        'Unaccounted / gap = loss nobody explained ÷ the sum of the positive gaps',
        'Unaccounted / plan = loss nobody explained ÷ planned production',
      ],
    },
    FIGURES,
    {
      heading: 'Where the figures lead',
      text: 'Unaccounted and Over-accounted open Reconciliation & data quality for the same units, window and revision, where each period shows its unaccounted state. Overproduction has no list of its own. The links cover the whole window, not one row.',
    },
    {
      heading: 'Ledger and grain',
      text: `Plan ledger, after each period’s saved decisions. Grain: the plant’s production days, shifts, weeks from the plant’s week start, or months of the plant calendar. Revisions: ${inSentence(revisionSelectionLabel(approvedOnly))}.`,
    },
    ...(declared ? [DECLARED] : []),
    {
      heading: 'When figures are missing',
      text: 'A row with periods but no computable product part (target or actual unknown) shows — in every figure. A row whose periods all lack a calculation is not listed, and days with no period are not drawn on the axis. The warning note counts the missing periods and the product parts of periods left out; the Accounting statement counts whole periods not in its total, so the two numbers can differ. No “above target” mark when the row’s periods have no target or different targets.',
    },
  ];
  return {
    info: 'For each production day (or shift, week or month), the plan ledger’s closing steps after each period’s saved decisions: what no cause explains, where causes claim more than the gap, and what was made above plan. One chart and table per unit of measure; units are never added together.',
    help: { eyebrow: 'Trends', title: 'About the unaccounted trend', sections },
  };
}
