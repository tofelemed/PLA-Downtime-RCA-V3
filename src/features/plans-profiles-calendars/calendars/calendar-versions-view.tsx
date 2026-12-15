import { useNavigate } from 'react-router-dom';
import { useCalendarVersionPage } from '@/api/v2/queries/calendars';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useRecordLookup } from '@/features/master-data/api/use-record-queries';
import { UNITS } from '@/features/master-data/api/record-resource';
import type { MasterUnitView } from '@/features/master-data/api/master-data-types';
import { ObjectSearchSelect } from '@/features/ux-kit/band';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';
import { useCurrentAddress, withReturnTo } from '@/features/ux-kit/page-layout';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import type { SiteWords } from '@/features/ux-kit/site-words';
import { useShowsSites, useSitesStatus, useSiteWords } from '@/features/ux-kit/use-shows-sites';
import { TableCard } from '../components/table-card';
import type { CalendarScope } from '../hooks/use-calendar-editor';
import { usePlanningRefs, type PlanningRefs } from '../hooks/use-planning-refs';
import { useUnitParam } from '../hooks/use-unit-param';
import { calendarVersionsHelp } from '../model/calendar-help';
import { calendarVersionPath } from '../model/calendar-paths';
import { sharedCalendarName } from '../model/calendar-words';
import { CalendarVersionList } from './calendar-version-list';
import { CalendarsHeaderActions } from './calendars-header-actions';
import { OwnCalendarLine } from './own-calendar-line';

/**
 * The card's one filter (owner 14 Dec 2026: left in the card head): the shared single-choice search field over the
 * plant's active units, "Plant calendar" first ('' keeps the site in `?unitId=`), named "Calendar of".
 */
function CalendarScopeField({ unitId, onChange }: { unitId: string; onChange: (unitId: string) => void }) {
  const shared = sharedCalendarName(useShowsSites());
  const units = useRecordLookup<MasterUnitView>(UNITS, { status: 'active', sort: 'code' });
  const unitOptions = units.items.map((unit) => ({ value: unit.id, label: codeNameLabel(unit) }));
  const chosen = unitOptions.find((option) => option.value === unitId)?.label;
  const text = chosen ?? (unitId ? (units.isLoading ? 'Loading units…' : 'Unknown unit') : shared);
  return (
    <ObjectSearchSelect
      mode="single"
      label="Calendar of"
      widthClass="w-64"
      allLabel={text}
      options={[{ value: '', label: shared }, ...unitOptions]}
      selected={unitId ? [unitId] : []}
      onChange={(next) => onChange(next[0] ?? '')}
      testId="calendar-scope-unit"
    />
  );
}

/**
 * What an empty calendar means (ruling 8, UI review 52.7): no site version yet, which leaves only the units without
 * their own calendar without shifts, or a unit that uses the site calendar.
 */
const emptyTextOf = (unitId: string, refs: PlanningRefs, words: SiteWords) =>
  unitId
    ? `${refs.unitName(unitId)} has no calendar of its own: ${words('the site calendar applies.')}`
    : words('No site calendar version yet: units without their own calendar get no shifts until one is published.');

/**
 * The Calendars tab (owner 14 Dec 2026): one "Calendar versions" card, the calendar chosen in its head (`?unitId=`, the
 * site calendar by default), its "?" and "New calendar version" at the right end; the units on their own calendar (site
 * view, Ask 52.2) and the versions, 20 per page. A row opens the version at `/planning/calendars/:versionId[/edit]`.
 */
export function CalendarVersionsView() {
  const { canWriteCalendars } = useCapabilities();
  const refs = usePlanningRefs();
  const showsSites = useShowsSites();
  const words = useSiteWords();
  const navigate = useNavigate();
  const [unitId, setUnitId] = useUnitParam();
  const here = useCurrentAddress();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const scope: CalendarScope = unitId ? { unitId } : refs.defaultSiteId ? { siteId: refs.defaultSiteId } : {};
  // one calendar per list (the site's list leaves the units' own calendars out), 20 versions per page
  const versions = useCalendarVersionPage(scope, Boolean(unitId || refs.defaultSiteId));
  // the site's calendar is unknown until the plant's sites are: never "no version yet"; a unit's own needs no site
  const sites = useSitesStatus();
  const status = !unitId && (sites.isLoading || sites.isError) ? sites : versions.status;
  // a list kept on screen while another calendar's loads never shows under the new name: loading until its own rows
  const otherCalendar = versions.rows.some((v) => (v.unitId ?? '') !== unitId);
  const shown = otherCalendar ? { rows: [], status: { ...status, isLoading: true } } : { rows: versions.rows, status };
  return (
    <TableCard
      title="Calendar versions"
      testId="calendars-tab"
      filters={<CalendarScopeField unitId={unitId} onChange={setUnitId} />}
      help={calendarVersionsHelp({ showsSites })}
      actions={<CalendarsHeaderActions />}
    >
      <div className="space-y-3">
        {!unitId && <OwnCalendarLine siteId={refs.defaultSiteId} unitName={(id) => refs.unitName(id)} />}
        <CalendarVersionList
          versions={shown.rows}
          pager={versions.pager}
          status={shown.status}
          plantZone={refs.timezone}
          wide={wide}
          emptyText={emptyTextOf(unitId, refs, words)}
          onOpen={(v) => navigate(withReturnTo(calendarVersionPath(v, canWriteCalendars), here))}
        />
      </div>
    </TableCard>
  );
}
