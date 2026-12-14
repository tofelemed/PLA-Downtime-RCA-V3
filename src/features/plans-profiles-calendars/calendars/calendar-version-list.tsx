import type { CalendarVersionView } from '@/api/v2/types/calendars';
import { DataTable, StackedCell, type DataTableColumn, type DataTableStatus, type PagerModel } from '@/features/ux-kit/data-table';
import { VersionStateBadge } from '@/features/ux-kit/version-state-badge';
import { useCalendarPreference, type CalendarPreference } from '@/lib/dates';
import { plantToday } from '@/lib/dates/zoned-time';
import { effectiveFullText, effectiveListText, shiftCountText } from '../model/calendar-dates';
import { shownVersionState } from '../model/calendar-words';

export interface CalendarVersionListProps {
  /** the rows of the current page (`pager` given) or every version */
  versions: readonly CalendarVersionView[];
  /** the server pager of the list (`usePagedQuery`); without it the table pages the rows itself */
  pager?: PagerModel;
  status: DataTableStatus;
  onOpen: (version: CalendarVersionView) => void;
  /** the plant zone: the Time zone column shows only when a row's zone differs from it (ruling 5) */
  plantZone: string;
  /** 640 px and wider: columns; narrower: one stacked column (ruling 6) */
  wide: boolean;
  /** the empty text of this calendar (ruling 8) */
  emptyText: string;
}

interface CellContext {
  pref: CalendarPreference;
  today: string;
}

/** The version's state or, from the server's mark, "In force" in its place (Ask 52.1, UI review 52.5). */
function VersionBadges({ version }: { version: CalendarVersionView }) {
  return <VersionStateBadge state={shownVersionState(version)} inForce={version.inForce === true} />;
}

const versionName = (v: CalendarVersionView) => (
  <span data-testid="calendar-version-row" data-version={v.version}>
    Version {v.version}
  </span>
);

function Effective({ version, context }: { version: CalendarVersionView; context: CellContext }) {
  const range = { from: version.effectiveFrom, to: version.effectiveTo };
  return <span title={effectiveFullText(range, context.pref)}>{effectiveListText(range, context.pref, context.today)}</span>;
}

function wideColumns(context: CellContext, withZone: boolean): DataTableColumn<CalendarVersionView>[] {
  return [
    { id: 'version', header: 'Version', nowrap: true, cell: versionName },
    { id: 'state', header: 'State', nowrap: true, cell: (v) => <VersionBadges version={v} /> },
    { id: 'dayStart', header: 'Day starts', nowrap: true, cell: (v) => v.operationalDayStart },
    { id: 'effective', header: 'Effective', nowrap: true, cell: (v) => <Effective version={v} context={context} /> },
    { id: 'shifts', header: 'Shifts', nowrap: true, cell: (v) => shiftCountText(v.shiftTemplates.length) },
    ...(withZone ? [{ id: 'zone', header: 'Time zone', cell: (v: CalendarVersionView) => v.timezone }] : []),
  ];
}

/** Below 640 px: "Version 1" with its badges; the effective days; the shift count (and the zone when it differs). */
function stackedColumn(context: CellContext, plantZone: string): DataTableColumn<CalendarVersionView> {
  return {
    id: 'version',
    header: 'Version',
    cell: (v) => (
      <StackedCell
        testId="calendar-version-stacked"
        lines={[
          { parts: [versionName(v)], badge: <VersionBadges version={v} />, tone: 'strong' },
          { parts: [<Effective key="effective" version={v} context={context} />], keepWhole: true },
          { parts: [shiftCountText(v.shiftTemplates.length), ...(v.timezone !== plantZone ? [v.timezone] : [])], tone: 'muted' },
        ]}
      />
    ),
  };
}

/**
 * Versions of the chosen calendar (owner 14 Dec 2026: one value per cell): Version, State ("In force" in place of the
 * state), Day starts (the production day start the version owns), Effective in the short plant form, Shifts, and Time
 * zone only when a row's zone differs from the plant's; one stacked column on a phone.
 * Every row is of the calendar chosen in the band, so the calendar is not repeated per row. 20 per page.
 */
export function CalendarVersionList({ versions, pager, status, onOpen, plantZone, wide, emptyText }: CalendarVersionListProps) {
  const context: CellContext = { pref: useCalendarPreference(), today: plantToday(plantZone) };
  const withZone = versions.some((v) => v.timezone !== plantZone);
  return (
    <div data-testid="calendar-versions">
      <DataTable
        caption="Calendar versions"
        columns={wide ? wideColumns(context, withZone) : [stackedColumn(context, plantZone)]}
        rows={versions}
        getRowKey={(v) => v.id}
        pager={pager}
        status={status}
        empty={{ title: 'No calendar versions', text: emptyText }}
        onRowClick={onOpen}
        rowLabel={(v) => `Open calendar version ${v.version}`}
      />
    </div>
  );
}
