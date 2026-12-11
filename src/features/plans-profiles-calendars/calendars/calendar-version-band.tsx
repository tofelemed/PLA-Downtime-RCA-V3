import { Link, useNavigate } from 'react-router-dom';
import { useCalendarVersions } from '@/api/v2/queries/calendars';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import type { CalendarVersionView } from '@/api/v2/types/calendars';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { PageBand } from '@/features/ux-kit/band';
import { BandReadOnlyField } from '@/features/ux-kit/band/band-read-only-field';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { withReturnTo } from '@/features/ux-kit/page-layout';
import { labelOf, VERSION_STATE_LABELS } from '@/features/ux-kit/labels';
import { useShowsSites } from '@/features/ux-kit/use-shows-sites';
import { CALENDARS_LIST, calendarVersionPath } from '../model/calendar-paths';
import { calendarScopeText, sharedCalendarName } from '../model/calendar-words';

export type CalendarBandMode = 'view' | 'edit' | 'new';

export interface CalendarVersionBandProps {
  mode: CalendarBandMode;
  /** the shown version (view, edit) or the version a new one starts from (new with `?from=`) */
  version: CalendarVersionView | null;
  /** the calendar's unit, or null for the site calendar */
  unitId: string | null;
  unitName: (id: string) => string;
  /** the calendars list as the user left it (`?back=`), else the list */
  listTo: string;
}

const EXIT = 'text-sm font-medium text-primary hover:underline';

const versionLabel = (v: Pick<CalendarVersionView, 'version' | 'state'>) => `Version ${v.version} · ${labelOf(VERSION_STATE_LABELS, v.state)}`;

/** The calendar's versions newest first (one calendar: a unit's own, or the site's without the units' own). */
function VersionChoice({ version, listTo }: { version: CalendarVersionView; listTo: string }) {
  const navigate = useNavigate();
  const { canWriteCalendars } = useCapabilities();
  const scope = version.unitId ? { unitId: version.unitId } : { siteId: version.siteId };
  const rows = flattenPages(useCalendarVersions(scope).data?.pages).filter((v) => v.unitId === version.unitId);
  const versions = rows.length > 0 ? [...rows].sort((a, b) => b.version - a.version) : [version];
  const byId = new Map(versions.map((v) => [v.id, v]));
  const open = (id: string) => {
    const target = byId.get(id);
    if (!target) return;
    const path = calendarVersionPath(target, canWriteCalendars);
    navigate(listTo === CALENDARS_LIST ? path : withReturnTo(path, listTo));
  };
  return <BandSelect id="calendarVersion" label="Version" value={version.id} options={versions.map((v) => v.id)} labelOf={(id) => versionLabel(byId.get(id) ?? version)} onChange={open} widthClass="sm:w-56" />;
}

const summaryOf = ({ mode, version, unitId, unitName }: CalendarVersionBandProps, showsSites: boolean) => {
  const scope = unitId ? unitName(unitId) : sharedCalendarName(showsSites);
  if (mode === 'new' || !version) return `${scope} · New version`;
  return `${scope} · Version\u00a0${version.version}`;
};

/**
 * The version page's band (page 52 ruling 15): the calendar as a read-only field, then the version select of that
 * calendar and "All calendars ↗" at the far end. A draft being edited, or a new version, shows read-only fields only and
 * no exit while the form is on screen. One summary button below 640 px.
 */
export function CalendarVersionBand(props: CalendarVersionBandProps) {
  const { mode, version, unitId, unitName, listTo } = props;
  const showsSites = useShowsSites();
  const end =
    mode === 'view' ? (
      <Link to={listTo} className={EXIT} data-testid="calendar-list-exit">
        All calendars
        <ExitGlyph />
      </Link>
    ) : undefined;
  return (
    <PageBand label="Calendar version" summary={summaryOf(props, showsSites)} end={end} testId="calendar-version-band">
      {/* a stored version names its calendar once it is read, never "Site calendar" while it loads */}
      {(mode === 'new' || version) && <BandReadOnlyField label="Calendar">{calendarScopeText(unitId, unitName, showsSites)}</BandReadOnlyField>}
      {mode === 'view' && version && <VersionChoice version={version} listTo={listTo} />}
      {mode === 'edit' && version && <BandReadOnlyField label="Version">{versionLabel(version)}</BandReadOnlyField>}
      {mode === 'new' && version && <BandReadOnlyField label="Starts from">{`From version ${version.version}`}</BandReadOnlyField>}
    </PageBand>
  );
}
