import type { StatusSlaPolicyView } from '@/api/v2/types/pla-analytics';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { displayCount, plural } from '@/features/ux-kit/format/plural';
import { GRID_WORKFLOW_LABELS, RESIDUAL_LABELS } from '@/features/ux-kit/labels';
import type { AnalyticsScope } from './analytics-scope';
import { revisionSelectionLabel } from './links';
import type { PeriodListFilter } from './period-list';

/**
 * The help of the Reconciliation & data quality cards (page 6 ruling 17, owner D10): what each card shows, how its
 * figures fit together, each figure, where it leads (or why it cannot), missing-data rules and its basis. Numbers are
 * only the server's (period count, slice count, SLA hours, listed rows) in the plant's digits; on the analytics cards
 * `AnalyticsCard` adds the runs, policy versions, coverage and as-of time to "Data basis".
 */
type Count = (value: number) => string;

const EYEBROW = 'Reconciliation & data quality';
const WINDOW_RULE = 'Periods whose start falls in the window.';

const WORKFLOW_TERM = 'Not calculated: no calculation yet. Draft: calculated, not submitted. In review: submitted, waiting for approval. In review (inputs changed): submitted, but its inputs changed since. Approved: closed.';
const UNACCOUNTED_TERM =
  'The state of each period’s plan-ledger balance, counted in periods. Balanced; Within tolerance; Unaccounted: shortfall that no cause explains, above tolerance; Over-accounted: causes claim more than the shortfall; Overproduction: actual above plan; Conflict: a loss booked on overproduction; Not computable: no calculation, target or actual.';

/** The status counts (Workflow, Unaccounted, Age, Held up) of each period's current revision. */
export function statusCardHelp(data: { periods: number }, number: Count): CardHelpContent {
  const periods = plural(data.periods, 'period', 'periods', number);
  return {
    eyebrow: EYEBROW,
    title: 'About the reconciliation status',
    sections: [
      {
        heading: 'What it shows',
        text: 'Every period of the selected units whose start falls in the window, counted by the state of its current revision (the newest one, approved or not). The rows give its place in the workflow, the state of its plan-ledger balance, how long the periods not yet approved have waited since their production day ended, and which periods are held up.',
      },
      { heading: 'How the figures fit together', lines: [`Workflow counts add up to the ${periods}.`, `Unaccounted counts add up to the same ${periods}.`, 'Age counts add up to the periods that are not approved.'] },
      {
        heading: 'Figures',
        terms: [
          { term: 'Workflow', text: WORKFLOW_TERM },
          { term: 'Unaccounted', text: UNACCOUNTED_TERM },
          { term: 'Age (not approved)', text: 'Time since the production day ended, for periods not approved. “Not ended yet”: the period is still running.' },
          { term: 'Held up', text: 'Waiting for data: the period waits for data and its clocks are paused. Escalated after rejections: its current revision was rejected as often as the SLA policy allows.' },
        ],
      },
      {
        heading: 'Where the figures lead',
        terms: [
          { term: 'A Workflow or Unaccounted count', text: 'Opens the list of those periods (current revision, every plan, newest first). Each period opens its page.' },
          { term: 'Age, Held up, zero counts', text: 'No list of their own: the period list filters only by workflow and Unaccounted state. Overdue periods are listed in the Overdue card.' },
        ],
      },
      { heading: 'When figures are missing', text: 'A period with no calculation counts as “Not calculated”, and its balance as “Not computable”. No period is left out of these counts, so no incomplete note shows here.' },
      { heading: 'Data basis', text: `Each period’s current revision. The Revision choice does not change these counts; it decides only whether the Provisional mark shows. ${WINDOW_RULE}` },
    ],
  };
}

/** The overdue list: the reconciliation SLA's hours and policy version; the limit sentence only when the server cut the list. */
export function overdueCardHelp(sla: Pick<StatusSlaPolicyView, 'version' | 'submitWithinHours' | 'approveWithinHours'>, overdueCount: number, listed: number, number: Count = displayCount): CardHelpContent {
  const hours = `not submitted within ${number(sla.submitWithinHours)} h, or not approved within ${number(sla.approveWithinHours)} h`;
  const cut = overdueCount > listed ? ` Only the ${number(listed)} oldest are listed; the count covers all ${number(overdueCount)}, and no list holds the rest.` : '';
  return {
    eyebrow: EYEBROW,
    title: 'About Overdue',
    sections: [
      { heading: 'What it shows', text: `The periods past the due time of their current stage, oldest first: ${hours}, after their production day ended. Time waiting for data is not counted.` },
      {
        heading: 'Figures',
        terms: [
          { term: 'Period', text: 'Operational date, shift and start time on the plant clock. A period an approved plan covers opens its page, where it is submitted or approved.' },
          { term: 'State', text: 'Workflow state of its current revision. A revision after the first is named.' },
          { term: 'Unaccounted', text: 'State of its plan-ledger balance; “—” when not known.' },
          { term: 'Age', text: 'Time since its production day ended.' },
        ],
      },
      { heading: 'Where the figures lead', text: `Each period opens its period page. A period no approved plan covers has no page to open; the note says so, with Plans ↗ for those who can open Plans.${cut}` },
      { heading: 'When figures are missing', text: '“Nothing overdue.” when no period is past its due time.' },
      { heading: 'Data basis', text: `Reconciliation SLA policy version ${sla.version}, in force now: submit within ${number(sla.submitWithinHours)} h, approve within ${number(sla.approveWithinHours)} h. Current revision of each period. ${WINDOW_RULE}` },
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
