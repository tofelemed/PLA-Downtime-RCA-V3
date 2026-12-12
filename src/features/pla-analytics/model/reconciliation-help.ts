import type { StatusSlaPolicyView } from '@/api/v2/types/pla-analytics';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { displayCount, plural } from '@/features/ux-kit/format/plural';
import { GRID_WORKFLOW_LABELS, RESIDUAL_LABELS } from '@/features/ux-kit/labels';
import type { AnalyticsScope } from './analytics-scope';
import { revisionSelectionLabel } from './links';
import type { PeriodListFilter } from './period-list';

/**
 * The help of the Reconciliation & data quality cards (page 6 ruling 17). The status and overdue cards carry the P01 "?"
 * (owner D4: formula and one rule); the quality and period-list helps keep their owner-D10 parts for now. Numbers are
 * only the server's (period count, slice count, SLA hours) in the plant's digits.
 */
type Count = (value: number) => string;

const EYEBROW = 'Reconciliation & data quality';
const WINDOW_RULE = 'Periods whose start falls in the window.';

/** The status card's "?" (owner P01 D4): how the counts fit together with the server's period count, and the one rule. */
export function statusCardHelp(data: { periods: number }, number: Count): CardHelpContent {
  const periods = plural(data.periods, 'period', 'periods', number);
  return {
    title: 'About the reconciliation status',
    sections: [
      { heading: 'Formula', lines: [`Workflow counts add up to the ${periods}.`, `Unaccounted counts add up to the same ${periods}.`, 'Age counts add up to the periods that are not approved.'] },
      { heading: 'Rule', text: 'Each period counts once, by its current revision, approved or not.' },
    ],
  };
}

/** The overdue list's "?" (owner P01 D4): the reconciliation SLA's hours from the response, and the one rule. */
export function overdueCardHelp(sla: Pick<StatusSlaPolicyView, 'submitWithinHours' | 'approveWithinHours'>, number: Count = displayCount): CardHelpContent {
  return {
    title: 'About Overdue',
    sections: [
      { heading: 'Formula', lines: [`Overdue = not submitted within ${number(sla.submitWithinHours)} h, or not approved within ${number(sla.approveWithinHours)} h, after the production day ended`] },
      { heading: 'Rule', text: 'Time waiting for data is not counted.' },
    ],
  };
}

const QUALITY_STATES_TERM =
  'Complete: a quantity with full coverage and no problem found. Partial: the quantity is missing or negative, a problem was found, or coverage is below 100 %. Missing: no quantity and no source. Conflict: sources disagree.';

/** Actuals quality coverage: per product slice behind the shown runs (the Revision choice applies here). */
export function qualityCardHelp(approvedOnly: boolean, slices: number, number: Count = displayCount): CardHelpContent {
  const share = approvedOnly ? 'approved' : 'calculated';
  return {
    eyebrow: EYEBROW,
    title: 'About actuals quality coverage',
    sections: [
      {
        heading: 'What it shows',
        text: 'For the periods of the window, the stored actuals results behind the shown calculations, one per product part of a period (a period is cut at each product change): their quality state, how much of the period measured data covers, and the measured and estimated output per unit of measure. They are counted and summed as stored; nothing is estimated on this page.',
      },
      { heading: 'How the figures fit together', lines: [`Quality state and Coverage each count the same ${plural(slices, 'product part', 'product parts', number)}.`, 'Periods without actuals: no shown calculation, or one without an actuals result.'] },
      {
        heading: 'Figures',
        terms: [
          { term: 'Quality state', text: QUALITY_STATES_TERM },
          { term: 'Coverage', text: `Share of the product part’s time backed by measured data, in bands; “Not recorded”: no share stored. This is not the share of periods ${share} in the note above.` },
          { term: 'Lowest coverage', text: 'The lowest share of any product part.' },
          { term: 'Output', text: 'Measured and estimated output, one row per unit of measure, never added across units.' },
        ],
      },
      { heading: 'Where the figures lead', text: 'Periods ↗ opens every period of the window, each at its Actuals & quality section, where each product part’s state, coverage and quantities are listed. The counts have no list of their own.' },
      {
        heading: 'When figures are missing',
        text: 'Periods without a calculation are left out and counted in the note. Lowest coverage reads “—” when no product part has a share. A plant that declares its losses takes each period’s actual from its production loss event, not from an actuals result.',
      },
      { heading: 'Data basis', text: `${revisionSelectionLabel(approvedOnly)}. ${WINDOW_RULE}` },
    ],
  };
}

function listedPeriods(filter: PeriodListFilter): string {
  if (filter.kind === 'quality') return '';
  return filter.kind === 'workflow' ? ` whose current revision is ${GRID_WORKFLOW_LABELS[filter.state]}` : ` whose plan-ledger balance is ${RESIDUAL_LABELS[filter.state]}`;
}

/** The periods behind one count (or every period, for Actuals & quality): what the list holds and where its rows lead. */
export function periodListHelp(scope: Pick<AnalyticsScope, 'unitIds' | 'windowLabel'>, filter: PeriodListFilter): CardHelpContent {
  const units = scope.unitIds.length > 0 ? 'the selected units' : 'the whole plant';
  const quality = filter.kind === 'quality';
  const dispositions = quality ? ' Quality losses are recorded as lot dispositions on each period’s Actuals & quality, not as events.' : '';
  const opens = quality ? 'Each period opens its Actuals & quality section.' : 'Each period opens its page.';
  return {
    eyebrow: EYEBROW,
    sections: [
      { heading: 'What it shows', text: `Every period of ${units} in the ${scope.windowLabel.toLowerCase()}${listedPeriods(filter)}, from every plan, newest first.${dispositions}` },
      { heading: 'Where the rows lead', text: `${opens} “Show more” loads the next periods. A period no approved plan covers has no page to open.` },
      { heading: 'Data basis', text: `Current revision of each period; all plans of ${units}.` },
    ],
  };
}
