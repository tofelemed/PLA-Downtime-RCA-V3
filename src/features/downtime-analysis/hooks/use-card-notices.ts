import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import type { DayAccountedV2View } from '@/api/v2/types/reports';
import { dayAccountedNotice } from '@/features/pla-analytics/model/day-accounted-notice';
import { isIncomplete, snapshotNoteText } from '@/features/pla-analytics/model/snapshot-basis';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { useCalendarPreference } from '@/lib/dates';
import { INCOMPLETE_EXTRA } from '../model/kpi-display';

export interface CardNoticesInput {
  response: AnalyticsResponse<{ calculationRunIds: string[] }> | undefined;
  approvedOnly: boolean;
  /** the days of the window accounted as one daily total (a shift or crew view lists them; none elsewhere) */
  dayAccounted: readonly DayAccountedV2View[];
  /** opt-in: another card states the incomplete totals of the same snapshot (the Overview's summary) */
  sharedStatus?: boolean;
}

/**
 * The lines of a snapshot card's ONE "!" (owner 13 Dec 2026, round 3: no text above the chart or table): "Totals are
 * incomplete: …" with the share of periods calculated and where the calendar basis is, then the days recorded as one
 * daily total (no shift or crew figures), one hover line each. Words only: no figure is computed here.
 */
export function useCardNotices({ response, approvedOnly, dayAccounted, sharedStatus = false }: CardNoticesInput): string[] {
  const { digits } = useNumberFormat();
  const pref = useCalendarPreference();
  const facts = !sharedStatus && isIncomplete(response) ? snapshotNoteText(response, { approvedOnly, digits, extra: INCOMPLETE_EXTRA }) : null;
  const daily = dayAccountedNotice(dayAccounted, pref);
  return [facts && `Totals are incomplete: ${facts}`, daily?.text].filter((line): line is string => Boolean(line));
}
