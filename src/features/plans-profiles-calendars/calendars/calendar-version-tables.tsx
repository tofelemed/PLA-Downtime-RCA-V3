import type { WeekStart } from '@/api/v2/types/administration';
import type { CalendarVersionView, Holiday, ScheduleExclusion, ShiftTemplate } from '@/api/v2/types/calendars';
import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { EXCLUSION_KIND_LABELS, HOLIDAY_TREATMENT_LABELS, labelOf } from '@/features/ux-kit/labels';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useCalendarPreference } from '@/lib/dates';
import { formatShortDate, formatShortDateTime } from '@/lib/dates/short-date';
import { TableCard } from '../components/table-card';
import { detailsHelp } from '../model/calendar-help';
import { daysWords } from '../model/calendar-days';
import { shiftEndText } from '../model/calendar-words';

/** The Shifts card of a stored version (ruling 17): Name · Start · End · Days, stacked on a phone; the end rule in its "?". */
export function ShiftsCard({ version, weekStart }: { version: CalendarVersionView; weekStart: WeekStart }) {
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
    <TableCard title="Shifts" help={detailsHelp()}>
      <div data-testid="shift-templates">
        <DataTable caption="Shifts" columns={columns} rows={version.shiftTemplates} getRowKey={(s) => s.name} empty={{ title: 'No shifts', text: 'No shifts.' }} />
      </div>
    </TableCard>
  );
}

const windowsText = (holiday: Holiday) => (holiday.treatment === 'reduced' ? (holiday.workingIntervals ?? []).map((w) => `${w.startLocal} – ${w.endLocal}`).join(', ') || 'None entered' : '');

const NONE_CLASS = 'text-sm text-muted-foreground';

function HolidaysTable({ holidays }: { holidays: Holiday[] }) {
  const pref = useCalendarPreference();
  const columns: DataTableColumn<Holiday>[] = [
    { id: 'date', header: 'Date', nowrap: true, cell: (h) => formatShortDate(h.date, pref) },
    { id: 'name', header: 'Name', cell: (h) => h.name },
    { id: 'treatment', header: 'Treatment', cell: (h) => labelOf(HOLIDAY_TREATMENT_LABELS, h.treatment) },
    { id: 'windows', header: 'Working windows', cell: windowsText },
  ];
  if (holidays.length === 0) return <p className={NONE_CLASS}>No holidays.</p>;
  return <DataTable caption="Holidays" columns={columns} rows={holidays} getRowKey={(h) => `${h.date}-${h.name}`} />;
}

function ExclusionsTable({ exclusions, timezone }: { exclusions: ScheduleExclusion[]; timezone: string }) {
  const pref = useCalendarPreference();
  const at = (iso: string) => formatShortDateTime(iso, { ...pref, timeZone: timezone }, true);
  const columns: DataTableColumn<ScheduleExclusion>[] = [
    { id: 'from', header: 'Start', nowrap: true, cell: (e) => at(e.from) },
    { id: 'to', header: 'End', nowrap: true, cell: (e) => at(e.to) },
    { id: 'kind', header: 'Kind', cell: (e) => labelOf(EXCLUSION_KIND_LABELS, e.kind) },
    { id: 'reason', header: 'Reason', cell: (e) => e.reason },
  ];
  if (exclusions.length === 0) return <p className={NONE_CLASS}>No exclusions.</p>;
  return <DataTable caption="Exclusions" columns={columns} rows={exclusions} getRowKey={(e) => `${e.from}-${e.kind}`} />;
}

/**
 * The Holidays and exclusions card of a stored version (ruling 16, UI review 52.3): one muted line, "No holidays or
 * exclusions.", when both lists are empty; otherwise each list under its caption ("Holidays"; "Exclusions (zone)", on
 * the calendar's clock), an empty one as one muted line instead of an empty-state panel.
 */
export function HolidaysCard({ version }: { version: CalendarVersionView }) {
  const empty = version.holidays.length === 0 && version.exclusions.length === 0;
  return (
    <TableCard title="Holidays and exclusions">
      {empty ? (
        <p className={NONE_CLASS} data-testid="holidays-none">
          No holidays or exclusions.
        </p>
      ) : (
        <div className="space-y-4">
          <div className="space-y-1" data-testid="holidays">
            <p className={NONE_CLASS}>Holidays</p>
            <HolidaysTable holidays={version.holidays} />
          </div>
          <div className="space-y-1" data-testid="exclusions">
            <p className={NONE_CLASS}>Exclusions ({version.timezone})</p>
            <ExclusionsTable exclusions={version.exclusions} timezone={version.timezone} />
          </div>
        </div>
      )}
    </TableCard>
  );
}
