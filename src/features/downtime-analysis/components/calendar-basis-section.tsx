import type { CalendarBasisView } from '@/api/v2/types/reports';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { useCalendarPreference } from '@/lib/dates';
import { dayRangesText } from '../model/day-ranges';
import type { DowntimeFilters } from '../model/downtime-filters';
import { tileDrill } from '../model/downtime-links';
import { CALENDAR_BASIS_BADGE, CALENDAR_TILES } from '../model/kpi-display';
import { FigureCards } from './figure-cards';

/** Each unit and its days as short ranges ("HDPE Extruder 1: 13 – 16 Oct 2026, 6 – 11 Nov 2026", page 13 ruling 18). */
function useUnitDays(calendar: CalendarBasisView | undefined): string[] {
  const pref = useCalendarPreference();
  return (calendar?.units ?? []).map((unit) => `${unit.unitName ?? 'Unit'}: ${dayRangesText(unit.days.map((day) => day.localDate), pref)}`);
}

/**
 * Plan 2.3: the calendar-basis figures for units/days without a calculation run, under their own badge and apart from
 * the calculated summary (never added to it). The units and their days are the badge's hover (owner 13 Dec 2026: no text
 * rows); the cards open the stops of the section's units, the MTBF has no list. Why the section is left out under a
 * filter is a line of the summary's "!".
 */
export function CalendarBasisSection({ calendar, filters }: { calendar: CalendarBasisView | undefined; filters: DowntimeFilters }) {
  const units = useUnitDays(calendar);
  if (!calendar || calendar.omitted || calendar.units.length === 0) return null;
  const unitIds = calendar.units.map((unit) => unit.unitId);
  return (
    <section className="space-y-2 rounded-lg border border-dashed p-3" data-testid="calendar-basis" aria-label="Calendar basis">
      <StatusBadge tone="neutral" title={units.join('\n')} data-testid="calendar-basis-badge" data-units={units.join(' · ')}>
        {calendar.label || CALENDAR_BASIS_BADGE}
      </StatusBadge>
      <span className="sr-only">{units.join('; ')}</span>
      <FigureCards tiles={CALENDAR_TILES} views={calendar.total} drillOf={(metric) => tileDrill(metric, filters, { basis: 'calendar', unitIds })} testId="calendar-basis-tiles" idPrefix="kpi-calendar-" />
    </section>
  );
}
