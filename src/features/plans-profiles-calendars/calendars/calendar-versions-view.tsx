import { useNavigate } from 'react-router-dom';
import { useCalendarVersionPage } from '@/api/v2/queries/calendars';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { UnitBandField } from '@/features/master-data/components/unit-band-field';
import { Section, useCurrentAddress, withReturnTo } from '@/features/ux-kit/page-layout';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import type { SiteWords } from '@/features/ux-kit/site-words';
import { useShowsSites, useSitesStatus, useSiteWords } from '@/features/ux-kit/use-shows-sites';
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
 * The view's band (ruling 3, UI review 52.4): page 51's unit search field, "Site calendar" first ('' keeps the site in
 * `?unitId=`), named "Calendar of"; a band with one control never folds on a phone.
 */
function CalendarScopeBand({ unitId, onChange }: { unitId: string; onChange: (unitId: string) => void }) {
  const showsSites = useShowsSites();
  return <UnitBandField bandLabel="Calendar" label="Calendar of" allLabel={sharedCalendarName(showsSites)} value={unitId} onChange={onChange} testId="calendar-scope" />;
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
 * The Calendar versions view (page 52 rulings 3–8): the band chooses the site calendar or a unit's own calendar
 * (`?unitId=`); the "Calendar versions" card holds "New calendar version" or the Read-only hint and its help in the
 * head, the units on their own calendar (site view, Ask 52.2) and the versions, 20 per page. A row opens the version at
 * `/planning/calendars/:versionId[/edit]?back=<this list>`.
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
  const inForceKnown = versions.rows.some((v) => v.inForce !== undefined);
  return (
    <div className="space-y-6" data-testid="calendars-tab">
      <CalendarScopeBand unitId={unitId} onChange={setUnitId} />
      <Section framed title="Calendar versions" actions={<CalendarsHeaderActions />} help={calendarVersionsHelp({ inForceKnown, showsSites })}>
        <div className="space-y-3">
          {!unitId && <OwnCalendarLine siteId={refs.defaultSiteId} unitName={(id) => refs.unitName(id)} />}
          <CalendarVersionList
            versions={versions.rows}
            pager={versions.pager}
            status={status}
            plantZone={refs.timezone}
            wide={wide}
            emptyText={emptyTextOf(unitId, refs, words)}
            onOpen={(v) => navigate(withReturnTo(calendarVersionPath(v, canWriteCalendars), here))}
          />
        </div>
      </Section>
    </div>
  );
}
