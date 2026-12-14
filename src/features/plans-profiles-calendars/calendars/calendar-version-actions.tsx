import { useNavigate } from 'react-router-dom';
import { useCalendarVersions } from '@/api/v2/queries/calendars';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import type { CalendarVersionView } from '@/api/v2/types/calendars';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { Button } from '@/features/ux-kit/controls/button';
import { labelOf, VERSION_STATE_LABELS } from '@/features/ux-kit/labels';
import { withReturnTo } from '@/features/ux-kit/page-layout';
import { CALENDARS_LIST, calendarVersionPath, keepingBack } from '../model/calendar-paths';

const versionLabel = (v: Pick<CalendarVersionView, 'version' | 'state'>) => `Version ${v.version} · ${labelOf(VERSION_STATE_LABELS, v.state)}`;

/**
 * The calendar's versions newest first, one dropdown top right (owner 13 Dec 2026: no ‹ › steppers); choosing opens that
 * version with the list address kept (`?back=`). One calendar: a unit's own, or the site's without the units' own.
 */
export function CalendarVersionChoice({ version, listTo }: { version: CalendarVersionView; listTo: string }) {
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
  return <BandSelect id="calendarVersion" label="Version" value={version.id} options={versions.map((v) => v.id)} labelOf={(id) => versionLabel(byId.get(id) ?? version)} onChange={open} />;
}

/**
 * A published version's actions for calendar writers (owner 14 Dec 2026: top right): "End this override" (grey) on the
 * unit version in force (7.2a, T09) and "New version from this" (primary). Readers get none.
 */
export function PublishedVersionActions({ version, back }: { version: CalendarVersionView; back: string }) {
  const navigate = useNavigate();
  const { canWriteCalendars } = useCapabilities();
  if (version.state !== 'published' || !canWriteCalendars) return null;
  const endable = version.unitId !== null && version.inForce === true;
  return (
    <>
      {endable && (
        <Button variant="secondary" onClick={() => navigate(keepingBack(`/planning/calendars/new?from=${version.id}&endOverride=1`, back))}>
          End this override
        </Button>
      )}
      <Button onClick={() => navigate(keepingBack(`/planning/calendars/new?from=${version.id}`, back))} data-testid="calendar-new-from">
        New version from this
      </Button>
    </>
  );
}
