import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import type { DowntimeGroupView } from '@/api/v2/types/reports';
import { isIncomplete, snapshotNoteText } from '@/features/pla-analytics/model/snapshot-basis';
import type { DigitSystem } from '@/lib/dates';
import { originDrillNote } from './breakdown-label';
import { INCOMPLETE_EXTRA } from './kpi-display';
import { PRODUCT_BASIS_NOTICE } from './summary-notices';

type Snapshot = AnalyticsResponse<{ calculationRunIds: string[] }>;

export interface IncompleteInput {
  response: Snapshot | undefined;
  approvedOnly: boolean;
  digits?: DigitSystem;
  /** the card's clause after the coverage; the calendar-basis pointer by default, none with null */
  extra?: string | null;
}

/** "Totals are incomplete: 98 % of periods calculated (1 period not calculated yet); …" — null when nothing is missing. */
export function incompleteNotice({ response, approvedOnly, digits, extra }: IncompleteInput): string | null {
  if (!isIncomplete(response)) return null;
  const text = snapshotNoteText(response, { approvedOnly, digits, extra: extra === undefined ? INCOMPLETE_EXTRA : extra });
  return text ? `Totals are incomplete: ${text}` : null;
}

/** The lines that are notices, in order (a card's ONE "!", one hover line each). */
export function noticeLines(lines: ReadonlyArray<string | null | undefined>): string[] {
  return lines.filter((line): line is string => Boolean(line));
}

/**
 * The reason card's notices (owner 13 Dec 2026: no text rows in the card): incomplete totals, the product basis of a
 * product filter (F11) and, per derived starvation row, why its origin's stops can show more time (downtime-sme D2).
 */
export function reasonNotices(input: IncompleteInput & { productBasis: 'period' | null | undefined; groups: readonly DowntimeGroupView[] }): string[] {
  const origins = input.groups.flatMap((group) => (group.origin ? [`${originDrillNote(group.origin)}.`] : []));
  return noticeLines([incompleteNotice(input), input.productBasis === 'period' ? PRODUCT_BASIS_NOTICE : null, ...origins]);
}

/**
 * The stops list's one notice (downtime-sme invariant 6: a drill list states its exception): the filters it carries, and
 * that it lists stops overlapping the window while the bar sums periods starting in it.
 */
export const DRILL_NOTICE = 'Units, window and schedule class only; lists stops overlapping the window, while the bar sums periods starting in it.';
