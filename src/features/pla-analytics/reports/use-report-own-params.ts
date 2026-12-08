import { useSearchParams } from 'react-router-dom';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { formatShortDate, useCalendarPreference } from '@/lib/dates';
import type { MonthSelection } from '@/api/v2/queries/month-close';
import { useShiftOptions } from '@/features/downtime-analysis/model/use-shift-options';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { lastProductionDate } from '@/features/ops-reports/model/month-to-date';
import type { AnalyticsScope } from '../model/analytics-scope';

/**
 * A report's own controls in the URL (page 40 ruling 4): the band writes them, the report reads them, so Back and a
 * shared link keep them. Absent or unreadable keys take the old defaults; nothing is written on render.
 */
function useOwnParams() {
  const [params, setParams] = useLatestSearchParams();
  const write = (key: string, value: string) =>
    setParams(
      (current) => {
        const copy = new URLSearchParams(current);
        copy.set(key, value);
        return copy;
      },
      { replace: true },
    );
  return { params, write };
}

export type ChronicGroup = 'reason' | 'asset';

/** The grouping's words, as the band's select and the phone summary say them. */
export const CHRONIC_GROUP_LABELS: Readonly<Record<ChronicGroup, string>> = { reason: 'By reason', asset: 'By asset' };

/** Chronic vs sporadic: by reason (default) or by asset (`?groupBy=`). */
export function useChronicGroup() {
  const { params, write } = useOwnParams();
  const groupBy: ChronicGroup = params.get('groupBy') === 'asset' ? 'asset' : 'reason';
  return { groupBy, setGroupBy: (next: ChronicGroup) => write('groupBy', next) };
}

const MONTH_KEY = /^\d{4}-\d{2}$/;

/** Monthly statement: a financial month key (`?month=1405-08`), else the current month. */
export function useStatementMonth() {
  const { params, write } = useOwnParams();
  const value = params.get('month');
  const month: MonthSelection = value && MONTH_KEY.test(value) ? value : 'current';
  return { month, setMonth: (next: string) => write('month', next) };
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * The handover's plant date: `?date=`, else the last production day of the band's window (as before). A cleared field
 * (`?date=`) stays cleared, so the report asks for a date instead of jumping back while the reader types one.
 */
export function useHandoverDate(scope: Pick<AnalyticsScope, 'to'>, dayStart: string): string {
  const env = useEventHubEnv();
  const [params] = useSearchParams();
  const value = params.get('date');
  if (value === '' || (value && ISO_DATE.test(value))) return value;
  return lastProductionDate(scope.to, dayStart, env.timezone) ?? '';
}

/**
 * Shift handover: the plant date (`?date=`) and the shift (`?shift=`, else the first shift of the published calendars;
 * a shift the calendars no longer name falls back to it).
 */
export function useHandoverChoice(scope: Pick<AnalyticsScope, 'to'>, dayStart: string) {
  const { params, write } = useOwnParams();
  const shifts = useShiftOptions();
  const localDate = useHandoverDate(scope, dayStart);
  const shift = params.get('shift');
  const known = shift !== null && (shifts.length === 0 || shifts.some((option) => option.value === shift));
  const shiftName = known ? shift : (shifts[0]?.value ?? '');
  return { localDate, shiftName, shifts, setDate: (next: string) => write('date', next), setShift: (next: string) => write('shift', next) };
}

/**
 * A report's own controls in the band's phone summary, from the URL alone (no request of its own): the grouping, the
 * handover's date and the shift it names. The statement's month is named by the report itself.
 */
export function useReportOwnSummary(view: string, scope: Pick<AnalyticsScope, 'to'>, dayStart: string): string | null {
  const [params] = useSearchParams();
  const pref = useCalendarPreference();
  const localDate = useHandoverDate(scope, dayStart);
  if (view === 'chronic') return CHRONIC_GROUP_LABELS[params.get('groupBy') === 'asset' ? 'asset' : 'reason'];
  if (view !== 'shift') return null;
  const parts = [localDate ? formatShortDate(localDate, pref, false) : null, params.get('shift')];
  return parts.filter((part): part is string => Boolean(part)).join(' · ') || null;
}
