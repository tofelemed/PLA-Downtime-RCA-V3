import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { usePlantClock } from '@/api/v2/queries/plant-clock';
import type { CalendarPublishView, CalendarVersionView } from '@/api/v2/types/calendars';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { useReturnTo } from '@/features/ux-kit/page-layout';
import { useSaveResult } from '@/features/ux-kit/save-result';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { useShowsSites } from '@/features/ux-kit/use-shows-sites';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { plantToday } from '@/lib/dates/zoned-time';
import { ShiftsRatesSubLayout } from '../components/shifts-rates-layout';
import { useCalendarVersion } from '../hooks/use-calendar-reads';
import type { CalendarScope } from '../hooks/use-calendar-editor';
import { usePlanningRefs, type PlanningRefs } from '../hooks/use-planning-refs';
import { CALENDARS_LIST, calendarVersionPath, keepingBack } from '../model/calendar-paths';
import { calendarScopeText } from '../model/calendar-words';
import { newCalendarDraft } from '../model/calendar-draft';
import { newVersionSeed } from '../model/end-override';
import { calendarPublishedResult } from './calendar-published-result';
import { DraftWorkspace, NewWorkspace, ReadWorkspace } from './calendar-workspaces';

/** The parent link and Cancel: the calendars list as the user left it (`?back=`, e.g. its unit), else the list. */
const useCalendarsBack = () => useReturnTo(CALENDARS_LIST, [CALENDARS_LIST]);

/**
 * The publish result dialog, held by the page: publishing turns the version read-only, so the page
 * redirects to its view URL and the workspace remounts; the dialog stays open across both. No "Next: …" link (owner
 * 14 Dec 2026).
 */
function usePublishedDialog(refs: PlanningRefs, listPath: string) {
  const saved = useSaveResult();
  const { number } = useNumberFormat();
  const showsSites = useShowsSites();
  const onPublished = (result: CalendarPublishView) => {
    const scopeLabel = calendarScopeText(result.version.unitId, refs.unitName, showsSites);
    saved.open(calendarPublishedResult({ result, scopeLabel, count: (value) => number(value), unitName: refs.unitName, next: null, listPath }));
  };
  return { onPublished, element: saved.element };
}

/** A draft the user may edit opens as the draft workspace; anything else is the read-only version. */
const isEditable = (version: CalendarVersionView, canWrite: boolean) => version.state === 'draft' && canWrite;

/**
 * A stored version (owner 14 Dec 2026): `/planning/calendars/:versionId/edit` for a draft the user may edit (read first,
 * "Edit" opens the step form, "Publish…"), the read-only `/planning/calendars/:versionId` otherwise; the wrong one of the
 * two redirects. Title "Shifts & rates › <calendar> · Version n", the parent opening the list as it was left.
 */
export function CalendarVersionPage() {
  const { versionId = null } = useParams();
  const { pathname, search } = useLocation();
  const { canWriteCalendars } = useCapabilities();
  const showsSites = useShowsSites();
  const refs = usePlanningRefs();
  const back = useCalendarsBack();
  const published = usePublishedDialog(refs, back);
  const version = useCalendarVersion(versionId);
  const shown = version.data;
  if (!shown) {
    return (
      <ShiftsRatesSubLayout parentTo={back} title="Calendar version" tabTitle="Configuration · Calendar version">
        <DataState state={dataStateOf(version)} error={version.error} onRetry={() => void version.refetch()} />
        {published.element}
      </ShiftsRatesSubLayout>
    );
  }
  if (calendarVersionPath(shown, canWriteCalendars) !== pathname) {
    return (
      <>
        <Navigate to={`${calendarVersionPath(shown, canWriteCalendars)}${search}`} replace />
        {published.element}
      </>
    );
  }
  const calendarName = calendarScopeText(shown.unitId, refs.unitName, showsSites);
  const props = { version: shown, refs, calendarName, back };
  return (
    <>
      {isEditable(shown, canWriteCalendars) ? <DraftWorkspace key={shown.id} {...props} onPublished={published.onPublished} /> : <ReadWorkspace {...props} />}
      {published.element}
    </>
  );
}

/**
 * The new version's calendar and first values: from `?from=<versionId>` (its days cleared), else `?unitId=` or the
 * site, with the plant clock's day start.
 */
function useNewVersionStart(refs: PlanningRefs) {
  const [params] = useLatestSearchParams();
  const fromId = params.get('from');
  const from = useCalendarVersion(fromId);
  const unitId = from.data?.unitId ?? params.get('unitId') ?? '';
  const siteScope: CalendarScope = refs.defaultSiteId ? { siteId: refs.defaultSiteId } : {};
  const fresh = useFreshDraft(refs.timezone, !fromId);
  return {
    from,
    unitId,
    scope: unitId ? { unitId } : siteScope,
    waiting: Boolean(fromId && !from.data) || refs.loading || fresh.loading,
    seed: from.data ? newVersionSeed(from.data, params.get('endOverride') === '1', plantToday(refs.timezone)) : fresh.draft,
  };
}

/** A blank draft with the plant clock's day start (empty, not configured, when the plant has none); `needed` waits for it. */
function useFreshDraft(timezone: string, needed: boolean) {
  const { clock, loading } = usePlantClock();
  return { draft: newCalendarDraft(timezone, clock?.dayStart ?? null), loading: needed && loading };
}

/**
 * `/planning/calendars/new` (`?unitId=` for a unit's own calendar, `?from=<versionId>` to start from a version):
 * "Shifts & rates › New calendar version", the version it starts from as a badge, then the step form.
 */
export function NewCalendarVersionPage() {
  const navigate = useNavigate();
  const { canWriteCalendars } = useCapabilities();
  const showsSites = useShowsSites();
  const refs = usePlanningRefs();
  const back = useCalendarsBack();
  const start = useNewVersionStart(refs);
  const calendarName = calendarScopeText(start.unitId || null, refs.unitName, showsSites);
  const fromBadge = start.from.data ? <StatusBadge tone="neutral" data-testid="calendar-starts-from">{`From version ${start.from.data.version}`}</StatusBadge> : undefined;
  const openSaved = (saved: CalendarVersionView) => navigate(keepingBack(calendarVersionPath(saved, canWriteCalendars), back), { replace: true });
  return (
    <ShiftsRatesSubLayout parentTo={back} title="New calendar version" titleAside={fromBadge}>
      {start.waiting ? (
        <DataState state={start.from.isError ? 'error' : 'loading'} error={start.from.error} />
      ) : (
        <NewWorkspace seed={start.seed} scope={start.scope} refs={refs} calendarName={calendarName} back={back} openSaved={openSaved} />
      )}
    </ShiftsRatesSubLayout>
  );
}
