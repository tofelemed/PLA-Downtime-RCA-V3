import { useNavigate } from 'react-router-dom';
import { useCalendarVersionPage } from '@/api/v2/queries/calendars';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { PageBand } from '@/features/ux-kit/band';
import { Section, useCurrentAddress, withReturnTo } from '@/features/ux-kit/page-layout';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import type { CalendarScope } from '../hooks/use-calendar-editor';
import { usePlanningRefs, type PlanningRefs } from '../hooks/use-planning-refs';
import { useUnitParam } from '../hooks/use-unit-param';
import { calendarVersionsHelp } from '../model/calendar-help';
import { calendarVersionPath } from '../model/calendar-paths';
import { CalendarVersionList } from './calendar-version-list';
import { CalendarsHeaderActions } from './calendars-header-actions';
import { OwnCalendarLine } from './own-calendar-line';

const SITE_CALENDAR = 'Site calendar';

/** The view's band (ruling 3): one unlabelled select, "Site calendar" then each unit; a phone reads the choice. */
function CalendarScopeBand({ refs, unitId, onChange }: { refs: PlanningRefs; unitId: string; onChange: (unitId: string) => void }) {
  const loaded = refs.unitOptions.map((option) => option.value);
  // a unit from the address stays chosen while the units load
  const options = ['', ...loaded, ...(unitId && !loaded.includes(unitId) ? [unitId] : [])];
  const labelOf = (id: string) => (id ? refs.unitName(id) : SITE_CALENDAR);
  return (
    <PageBand label="Calendar" summary={labelOf(unitId)}>
      <BandSelect id="calendarScope" label="Calendar of" value={unitId} options={options} labelOf={labelOf} onChange={onChange} widthClass="sm:w-56" />
    </PageBand>
  );
}

/** What an empty calendar means (ruling 8): no site version yet, or a unit that uses the site calendar. */
const emptyTextOf = (unitId: string, refs: PlanningRefs) =>
  unitId ? `${refs.unitName(unitId)} has no calendar of its own: the site calendar applies.` : 'No site calendar version yet: shifts cannot be generated until one is published.';

/**
 * The Calendar versions view (page 52 rulings 3–8): the band chooses the site calendar or a unit's own calendar
 * (`?unitId=`); the "Calendar versions" card holds "New calendar version" or the Read-only hint and its help in the
 * head, the units on their own calendar (site view, Ask 52.2) and the versions, 20 per page. A row opens the version at
 * `/planning/calendars/:versionId[/edit]?back=<this list>`.
 */
export function CalendarVersionsView() {
  const { canWriteCalendars } = useCapabilities();
  const refs = usePlanningRefs();
  const navigate = useNavigate();
  const [unitId, setUnitId] = useUnitParam();
  const here = useCurrentAddress();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const scope: CalendarScope = unitId ? { unitId } : refs.defaultSiteId ? { siteId: refs.defaultSiteId } : {};
  // one calendar per list (the site's list leaves the units' own calendars out), 20 versions per page
  const versions = useCalendarVersionPage(scope, Boolean(unitId || refs.defaultSiteId));
  const inForceKnown = versions.rows.some((v) => v.inForce !== undefined);
  return (
    <div className="space-y-6" data-testid="calendars-tab">
      <CalendarScopeBand refs={refs} unitId={unitId} onChange={setUnitId} />
      <Section framed title="Calendar versions" actions={<CalendarsHeaderActions />} help={calendarVersionsHelp({ inForceKnown })}>
        <div className="space-y-3">
          {!unitId && <OwnCalendarLine siteId={refs.defaultSiteId} unitName={(id) => refs.unitName(id)} />}
          <CalendarVersionList
            versions={versions.rows}
            pager={versions.pager}
            status={versions.status}
            plantZone={refs.timezone}
            wide={wide}
            emptyText={emptyTextOf(unitId, refs)}
            onOpen={(v) => navigate(withReturnTo(calendarVersionPath(v, canWriteCalendars), here))}
          />
        </div>
      </Section>
    </div>
  );
}
