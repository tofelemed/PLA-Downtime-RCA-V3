import type { LossAccountingUnitView } from '@/api/v2/types/loss-accounting';
import type { CadencePreviewView, PeriodGrain, UnitPeriodGrainView } from '@/api/v2/types/unit-cadence';
import { addCalendarDays, formatShortDate, formatShortDateRange, type CalendarDisplayOptions } from '@/lib/dates';

/** One stretch of a unit's PLA cadence as the card shows it; `toDate` is exclusive, null = open-ended. */
export interface CadenceSegment {
  id: string;
  fromDate: string;
  toDate: string | null;
  grain: PeriodGrain;
  state: 'approved' | 'proposed';
  inForce: boolean;
}

const byFromDate = (a: UnitPeriodGrainView, b: UnitPeriodGrainView) => a.fromDate.localeCompare(b.fromDate) || a.createdAt.localeCompare(b.createdAt);

/**
 * The row's end for display: its own until date, else the next approved row's start, whichever comes first. A request's
 * return row starts on the until date it shares with the first row (the server stores both so), so that date is no end.
 */
function endOf(row: UnitPeriodGrainView, next: UnitPeriodGrainView | undefined): string | null {
  const until = row.untilDate !== null && row.untilDate > row.fromDate ? row.untilDate : null;
  const candidates = [until, next?.fromDate].filter((date): date is string => Boolean(date));
  return candidates.length > 0 ? candidates.sort()[0] : null;
}

/**
 * The approved rows of a unit as display stretches, then its open proposals marked `proposed` (P4 4.10b). Which row
 * applies today is the server's (`unit.cadenceRowId`, A32): the browser computes only the from / to it shows.
 */
export function cadenceTimeline(rows: readonly UnitPeriodGrainView[], inForceRowId: string | null): CadenceSegment[] {
  const approved = rows.filter((row) => row.state === 'approved').sort(byFromDate);
  const proposed = rows.filter((row) => row.state === 'proposed').sort(byFromDate);
  const segment = (row: UnitPeriodGrainView, toDate: string | null, state: CadenceSegment['state']): CadenceSegment => ({
    id: row.id,
    fromDate: row.fromDate,
    toDate,
    grain: row.grain,
    state,
    inForce: inForceRowId !== null && row.id === inForceRowId,
  });
  return [...approved.map((row, index) => segment(row, endOf(row, approved[index + 1]), 'approved')), ...proposed.map((row) => segment(row, row.untilDate, 'proposed'))];
}

/** "Declared · per day", "Declared · per shift" or "Computed · per shift": the server's unit block, never plant-wide (F10). */
export function modeLabel(unit: Pick<LossAccountingUnitView, 'lossBasis' | 'grain'>): string {
  return `${unit.lossBasis === 'declared' ? 'Declared' : 'Computed'} · per ${unit.grain}`;
}

/** "per day 4 Nov 2026" (one day), "per shift from 5 Nov 2026" (open, or followed at once by the next), else a closed range. */
function segmentText(segment: CadenceSegment, next: CadenceSegment | undefined, pref: CalendarDisplayOptions): string {
  const grain = `per ${segment.grain}`;
  const from = `${grain} from ${formatShortDate(segment.fromDate, pref)}`;
  if (segment.toDate === null) return from;
  const last = addCalendarDays(segment.toDate, -1);
  if (last !== segment.fromDate && next?.fromDate === segment.toDate) return from;
  return `${grain} ${formatShortDateRange(segment.fromDate, last, pref)}`;
}

/** "Per shift from 1 Nov 2026 · per day 4 Nov 2026 · per shift from 5 Nov 2026" over the approved stretches. */
export function timelineText(segments: readonly CadenceSegment[], pref: CalendarDisplayOptions): string {
  const approved = segments.filter((segment) => segment.state === 'approved');
  if (approved.length === 0) return 'Per shift (no PLA cadence set)';
  const text = approved.map((segment, index) => segmentText(segment, approved[index + 1], pref)).join(' · ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

/** What a request would rebuild, from its stored preview (A22); `toDate` is exclusive, so 4 → 5 Nov reads "4 Nov 2026". */
export function previewText(preview: CadencePreviewView, pref: CalendarDisplayOptions): string {
  const dates = preview.toDate ? formatShortDateRange(preview.fromDate, addCalendarDays(preview.toDate, -1), pref) : `From ${formatShortDate(preview.fromDate, pref)}`;
  return `${dates}: ${plural(preview.currentPeriods, 'period')} to rebuild, ${plural(preview.openRevisions, 'open revision')}`;
}
