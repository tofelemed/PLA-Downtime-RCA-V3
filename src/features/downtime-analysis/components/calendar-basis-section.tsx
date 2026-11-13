import type { CalendarBasisUnitView, CalendarBasisView } from '@/api/v2/types/reports';
import { Badge } from '@/components/ui/badge';
import { useCalendarPreference } from '@/lib/dates';
import { dayRangesText } from '../model/day-ranges';
import type { DowntimeFilters } from '../model/downtime-filters';
import { tileDrill } from '../model/downtime-links';
import { CALENDAR_BASIS_BADGE, CALENDAR_TILES } from '../model/kpi-display';
import { FigureRow } from './figure-row';

const OMITTED_TEXT: Readonly<Record<NonNullable<CalendarBasisView['omitted']>, string>> = {
  approved_only: 'Units/days without a calculation run are not shown: “Approved only” counts calculated periods only.',
  period_selection: 'Units/days without a calculation run are not shown: product, shift and crew filters apply to calculated periods only.',
  schedule_class: 'Units/days without a calculation run are not shown while a schedule class is chosen.',
};

/** A unit and its days as short ranges ("13 – 16 Oct 2026, 6 – 11 Nov 2026", page 13 ruling 18). */
function UnitDays({ unit }: { unit: CalendarBasisUnitView }) {
  const pref = useCalendarPreference();
  return (
    <li data-testid="calendar-basis-unit" data-unit-id={unit.unitId}>
      <span className="font-medium">{unit.unitName ?? 'Unit'}</span>: {dayRangesText(unit.days.map((day) => day.localDate), pref)}
      {unit.policy === 'default' && <span className="text-muted-foreground"> (default OEE policy)</span>}
    </li>
  );
}

/**
 * Plan 2.3: the calendar-basis figures for units/days without a calculation run, under their own badge and apart from
 * the calculated summary (never added to it). Its meaning is in the summary's help; its tiles open the stops of the
 * section's units, the MTBF has no list (page 13 rulings 16, 18).
 */
export function CalendarBasisSection({ calendar, filters }: { calendar: CalendarBasisView | undefined; filters: DowntimeFilters }) {
  if (!calendar) return null;
  if (calendar.omitted) {
    return <p className="text-xs text-muted-foreground" data-testid="calendar-basis-omitted">{OMITTED_TEXT[calendar.omitted]}</p>;
  }
  if (calendar.units.length === 0) return null;
  const unitIds = calendar.units.map((unit) => unit.unitId);
  return (
    <section className="space-y-2 rounded-md border border-dashed p-3" data-testid="calendar-basis" aria-label="Calendar basis">
      <Badge variant="outline" data-testid="calendar-basis-badge">{calendar.label || CALENDAR_BASIS_BADGE}</Badge>
      <ul className="text-xs">{calendar.units.map((unit) => <UnitDays key={unit.unitId} unit={unit} />)}</ul>
      <FigureRow tiles={CALENDAR_TILES} views={calendar.total} drillOf={(metric) => tileDrill(metric, filters, { basis: 'calendar', unitIds })} testId="calendar-basis-tiles" />
    </section>
  );
}
