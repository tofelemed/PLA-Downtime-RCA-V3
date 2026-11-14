import type { CalendarVersionView, Holiday, ScheduleExclusion, ShiftTemplate } from '@/api/v2/types/calendars';
import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { EXCLUSION_KIND_LABELS, HOLIDAY_TREATMENT_LABELS, labelOf } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useCalendarPreference } from '@/lib/dates';
import { formatShortDate, formatShortDateTime } from '@/lib/dates/short-date';
import { daysWords } from '../model/calendar-days';
import { shiftEndText } from '../model/calendar-words';

/** The Shifts card of a stored version (ruling 17): Name · Start · End · Days, stacked on a phone. */
export function ShiftsCard({ version, weekStart }: { version: CalendarVersionView; weekStart: string | null | undefined }) {
  const wide = useMediaQuery('(min-width: 640px)', true);
  const days = (s: ShiftTemplate) => daysWords(s.daysOfWeek, weekStart);
  const columns: DataTableColumn<ShiftTemplate>[] = wide
    ? [
        { id: 'name', header: 'Name', cell: (s) => s.name },
        { id: 'start', header: 'Start', nowrap: true, cell: (s) => s.startLocal },
        { id: 'end', header: 'End', nowrap: true, cell: shiftEndText },
        { id: 'days', header: 'Days', cell: days },
      ]
    : [{ id: 'shift', header: 'Shift', cell: (s) => <StackedCell lines={[{ parts: [s.name], tone: 'strong' }, { parts: [`${s.startLocal} – ${shiftEndText(s)}`], keepWhole: true }, { parts: [days(s)], tone: 'muted' }]} /> }];
  return (
    <Section framed title="Shifts">
      <div data-testid="shift-templates">
        <DataTable caption="Shifts" columns={columns} rows={version.shiftTemplates} getRowKey={(s) => s.name} empty={{ title: 'No shifts', text: 'No shifts.' }} />
      </div>
    </Section>
  );
}

const windowsText = (holiday: Holiday) => (holiday.treatment === 'reduced' ? (holiday.workingIntervals ?? []).map((w) => `${w.startLocal} – ${w.endLocal}`).join(', ') || 'None entered' : '');

/**
 * The Holidays and exclusions card of a stored version (ruling 16): two tables, "No holidays." / "No exclusions." when
 * empty; exclusion times on the calendar's own clock, named once in the card.
 */
export function HolidaysCard({ version }: { version: CalendarVersionView }) {
  const pref = useCalendarPreference();
  const at = (iso: string) => formatShortDateTime(iso, { ...pref, timeZone: version.timezone }, true);
  const holidayColumns: DataTableColumn<Holiday>[] = [
    { id: 'date', header: 'Date', nowrap: true, cell: (h) => formatShortDate(h.date, pref) },
    { id: 'name', header: 'Name', cell: (h) => h.name },
    { id: 'treatment', header: 'Treatment', cell: (h) => labelOf(HOLIDAY_TREATMENT_LABELS, h.treatment) },
    { id: 'windows', header: 'Working windows', cell: windowsText },
  ];
  const exclusionColumns: DataTableColumn<ScheduleExclusion>[] = [
    { id: 'from', header: 'Start', nowrap: true, cell: (e) => at(e.from) },
    { id: 'to', header: 'End', nowrap: true, cell: (e) => at(e.to) },
    { id: 'kind', header: 'Kind', cell: (e) => labelOf(EXCLUSION_KIND_LABELS, e.kind) },
    { id: 'reason', header: 'Reason', cell: (e) => e.reason },
  ];
  return (
    <Section framed title="Holidays and exclusions">
      <div className="space-y-4">
        <div data-testid="holidays">
          <DataTable caption="Holidays" columns={holidayColumns} rows={version.holidays} getRowKey={(h) => `${h.date}-${h.name}`} empty={{ title: 'No holidays', text: 'No holidays.' }} />
        </div>
        <div className="space-y-1" data-testid="exclusions">
          <p className="text-sm text-muted-foreground">Exclusions, on the calendar’s clock ({version.timezone})</p>
          <DataTable caption="Exclusions" columns={exclusionColumns} rows={version.exclusions} getRowKey={(e) => `${e.from}-${e.kind}`} empty={{ title: 'No exclusions', text: 'No exclusions.' }} />
        </div>
      </div>
    </Section>
  );
}
