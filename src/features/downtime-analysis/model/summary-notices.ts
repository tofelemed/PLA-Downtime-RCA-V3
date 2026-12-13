import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import type { CalendarBasisView } from '@/api/v2/types/reports';
import { NO_COVER_TEXT } from '@/features/month-close/components/no-plan-notice';
import { isIncomplete, snapshotNoteText } from '@/features/pla-analytics/model/snapshot-basis';
import { formatDuration } from '@/features/ux-kit/format/duration';
import { plural } from '@/features/ux-kit/format/plural';
import type { DigitSystem } from '@/lib/dates';
import { countedAtOriginText } from './breakdown-label';
import type { DowntimeBundleData } from './bundle-views';
import { formatRatio, hasUnknownStateTime, hasUnknownTime } from './kpi-display';

/** F11 (5.8): stop time is stored per period, so a product filter keeps the whole periods that ran the product. */
export const PRODUCT_BASIS_NOTICE = 'Durations count whole periods that ran the selected product.';

/** Why the calendar basis is left out under a filter only calculated periods carry (plan 2.3). */
export const CALENDAR_OMITTED_TEXT: Readonly<Record<NonNullable<CalendarBasisView['omitted']>, string>> = {
  approved_only: 'Units/days without a calculation run are not shown: “Approved only” counts calculated periods only.',
  period_selection: 'Units/days without a calculation run are not shown: product, shift and crew filters apply to calculated periods only.',
  schedule_class: 'Units/days without a calculation run are not shown while a schedule class is chosen.',
};

/** A bundle read whose notices are said: the runs and coverage facts, the rest when the read carries them. */
type NoticeResponse = AnalyticsResponse<Pick<DowntimeBundleData, 'calculationRunIds'> & Partial<DowntimeBundleData>>;

export interface SummaryNoticeInput {
  response: NoticeResponse | undefined;
  approvedOnly: boolean;
  digits?: DigitSystem;
  /** a count in the plant's digits */
  count: (value: number) => string;
}

/** The coverage facts of an incomplete snapshot: "Totals are incomplete: 98 % of periods calculated (1 …)." */
function coverageNotice({ response, approvedOnly, digits }: SummaryNoticeInput): string | null {
  if (!isIncomplete(response)) return null;
  const facts = snapshotNoteText(response, { approvedOnly, digits });
  return facts ? `Totals are incomplete: ${facts}` : null;
}

function calendarNotice(calendar: CalendarBasisView | undefined): string | null {
  if (!calendar) return null;
  if (calendar.omitted) return CALENDAR_OMITTED_TEXT[calendar.omitted];
  return calendar.units.length > 0 ? 'Units and days without a plan or calendar are on calendar basis below.' : null;
}

/** The periods no approved plan or declared target covers, and the window's state data coverage. */
function coverageFacts(input: SummaryNoticeInput): Array<string | null> {
  const coverage = input.response?.data.dataCoverage;
  const withoutPlan = coverage?.periodsWithoutPlan ?? 0;
  return [
    withoutPlan > 0 ? `${plural(withoutPlan, 'period', 'periods', input.count)} in this window: ${NO_COVER_TEXT}.` : null,
    hasUnknownStateTime(coverage) ? `Data covers ${formatRatio(coverage?.ratio, 0, input.digits)} of the window.` : null,
  ];
}

/** Unclassified stop time, the product basis and starvation counted at an origin unit in the scope. */
function figureFacts(input: SummaryNoticeInput): Array<string | null> {
  const data = input.response?.data;
  const origins = (data?.starvationAtOrigin ?? []).map((row) => `${countedAtOriginText(row)}: ${formatDuration(row.seconds, 'long', input.digits)}, not in Total downtime.`);
  return [
    hasUnknownTime(data?.summary) ? 'Some stop time is not classed planned or unplanned yet.' : null,
    data?.productFilterBasis === 'period' ? PRODUCT_BASIS_NOTICE : null,
    ...origins,
  ];
}

/** The period, coverage and class facts of a calculated snapshot (page 13 ruling 11's clauses, one line each). */
function snapshotNotices(input: SummaryNoticeInput): Array<string | null> {
  return [coverageNotice(input), ...coverageFacts(input), ...figureFacts(input)];
}

/**
 * The Downtime summary's ONE "!" (owner 13 Dec 2026): each notice on its own hover line — incomplete totals, periods no
 * approved plan or declared target covers, state data coverage, unclassified stop time, the product basis, starvation
 * counted at an origin unit, and where the calendar basis is (or why it is left out). With nothing calculated only the
 * calendar line stays (the card says "No calculated period" itself). Words only: no figure is computed here.
 */
export function summaryNotices(input: SummaryNoticeInput, nothingCalculated: boolean): string[] {
  const calendar = calendarNotice(input.response?.data.calendarBasis);
  const lines = nothingCalculated ? [calendar] : [...snapshotNotices(input), calendar];
  return lines.filter((line): line is string => line !== null);
}

/**
 * One column's "!" of the previous-period comparison (page 16 ruling 8; owner 13 Dec 2026): incomplete totals, the
 * periods no approved plan or declared target covers, the state data coverage and the product basis, one line each. The
 * calendar basis and the unclassified stop time are the Overview's (these figures are not split by class).
 */
export function windowNotices(input: SummaryNoticeInput): string[] {
  const product = input.response?.data.productFilterBasis === 'period' ? PRODUCT_BASIS_NOTICE : null;
  return [coverageNotice(input), ...coverageFacts(input), product].filter((line): line is string => line !== null);
}
