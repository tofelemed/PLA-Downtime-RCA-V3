import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import type { ReliabilityReportView } from '@/api/v2/types/reports';
import { NO_COVER_TEXT } from '@/features/month-close/components/no-plan-notice';
import { isIncomplete, snapshotNoteText } from '@/features/pla-analytics/model/snapshot-basis';
import { plural } from '@/features/ux-kit/format/plural';
import type { DigitSystem } from '@/lib/dates';
import { notAppliedKinds, notAppliedText } from './carried-filters';
import type { DowntimeFilters } from './downtime-filters';
import { formatRatio, hasUnknownStateTime, INCOMPLETE_EXTRA } from './kpi-display';

export interface ReliabilityNoticeInput {
  response: AnalyticsResponse<ReliabilityReportView> | undefined;
  filters: DowntimeFilters;
  digits?: DigitSystem;
  /** a count in the plant's digits */
  count: (value: number) => string;
}

/** "Totals are incomplete: 98 % of periods calculated (1 …); units and days without a plan … in the Downtime summary." */
function coverageNotice({ response, filters, digits }: ReliabilityNoticeInput): string | null {
  if (!isIncomplete(response)) return null;
  const facts = snapshotNoteText(response, { approvedOnly: filters.approvedOnly, digits, extra: INCOMPLETE_EXTRA });
  return facts ? `Totals are incomplete: ${facts}` : null;
}

/** The periods no approved plan or declared target covers, and the window's state data coverage. */
function dataNotices({ response, digits, count }: ReliabilityNoticeInput): Array<string | null> {
  const coverage = response?.data.dataCoverage;
  const withoutPlan = coverage?.periodsWithoutPlan ?? 0;
  return [
    withoutPlan > 0 ? `${plural(withoutPlan, 'period', 'periods', count)} in this window: ${NO_COVER_TEXT}.` : null,
    hasUnknownStateTime(coverage) ? `Data covers ${formatRatio(coverage?.ratio, 0, digits)} of the window.` : null,
  ];
}

/** The server's note on repair evidence, while a row lacks it (mean active repair time reads "No repair evidence"). */
function repairNotice({ response }: ReliabilityNoticeInput): string | null {
  const note = response?.dataQuality.notes?.[0];
  const missing = (response?.data.units ?? []).some((row) => row.mttr.reason === 'repair_evidence_missing');
  if (!note || !missing) return null;
  return /[.!?]$/.test(note) ? note : `${note}.`;
}

/**
 * The Reliability card's ONE "!" (owner 13 Dec 2026), one hover line each: incomplete totals (with where the calendar
 * basis is), periods no approved plan or declared target covers, state data coverage, the choices carried from another
 * page that these figures do not apply (page 17 ruling 3) and the server's repair-evidence note. With nothing calculated
 * only the carried choices stay (the card says "No calculated period" itself). Words only: no figure is computed here.
 */
export function reliabilityNotices(input: ReliabilityNoticeInput): string[] {
  const carried = notAppliedText(notAppliedKinds(input.filters, 'reliability'), 'reliability');
  const nothingCalculated = input.response?.coverage.ratio === 0;
  const figures = nothingCalculated ? [] : [coverageNotice(input), ...dataNotices(input), repairNotice(input)];
  const lines = [...figures, carried];
  return lines.filter((line): line is string => line !== null);
}
