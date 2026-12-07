import { Navigate, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { usePlantClock } from '@/api/v2/queries/plant-clock';
import type { CalendarPublishView, CalendarVersionView } from '@/api/v2/types/calendars';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Page, PageHeader, useDocumentTitle, useReturnTo } from '@/features/ux-kit/page-layout';
import { nextSetupLink, useSaveResult } from '@/features/ux-kit/save-result';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { useCalendarVersion } from '../hooks/use-calendar-reads';
import type { CalendarScope } from '../hooks/use-calendar-editor';
import { usePlanningRefs, type PlanningRefs } from '../hooks/use-planning-refs';
import { CALENDARS_LIST, calendarVersionPath } from '../model/calendar-paths';
import { calendarScopeText } from '../model/calendar-words';
import { draftOf, newCalendarDraft } from '../model/calendar-draft';
import { earliestEndDate, endOverrideDraft } from '../model/end-override';
import { plantToday } from '@/lib/dates/zoned-time';
import { calendarPublishedResult } from './calendar-published-result';
import { CalendarVersionBand } from './calendar-version-band';
import { EditWorkspace, ViewWorkspace } from './calendar-workspaces';

const EYEBROW = 'Configuration';

/** Cancel and "All calendars": the calendars list as the user left it (`?back=`, e.g. its unit), else the list. */
const useCalendarsBack = () => useReturnTo(CALENDARS_LIST, [CALENDARS_LIST]);

/**
 * The publish result dialog, held by the page: publishing turns the version read-only, so the page
 * redirects to its view URL and the workspace remounts; the dialog stays open across both.
 */
function usePublishedDialog(refs: PlanningRefs, listPath: string) {
  const saved = useSaveResult();
  const { number } = useNumberFormat();
  const capabilities = useCapabilities();
  const onPublished = (result: CalendarPublishView) => {
    const next = nextSetupLink('/setup/calendars', { unitId: result.version.unitId ?? undefined, capabilities });
    const scopeLabel = calendarScopeText(result.version.unitId, refs.unitName);
    saved.open(calendarPublishedResult({ result, scopeLabel, count: (value) => number(value), unitName: refs.unitName, next, listPath }));
  };
  return { onPublished, element: saved.element };
}

/** The tab title of a stored version: "HDPE Extruder 1 · calendar version 2" (ruling 14). */
function useVersionTitle(version: CalendarVersionView | undefined, refs: PlanningRefs) {
  const scope = version?.unitId ? refs.unitName(version.unitId) : 'Site calendar';
  useDocumentTitle(version ? `${scope} · calendar version ${version.version}` : `${EYEBROW} · Calendar version`);
}

/** A draft the user may edit opens as "Edit draft"; anything else is the read-only version. */
const isEditable = (version: CalendarVersionView | undefined, canWrite: boolean) => version?.state === 'draft' && canWrite;
const unitOf = (version: CalendarVersionView | undefined) => version?.unitId ?? null;

const scopeOf = (version: CalendarVersionView): CalendarScope => (version.unitId ? { unitId: version.unitId } : { siteId: version.siteId });

interface StoredBodyProps {
  version: CalendarVersionView;
  editable: boolean;
  refs: PlanningRefs;
  back: string;
  onPublished: (result: CalendarPublishView) => void;
}

/** The editable draft (Details, Preview, Publish) or the read-only version (its cards and the preview). */
function StoredBody({ version, editable, refs, back, onPublished }: StoredBodyProps) {
  if (!editable) return <ViewWorkspace version={version} refs={refs} back={back} />;
  return <EditWorkspace key={`${version.id}-${version.rowVersion}`} version={version} seed={draftOf(version)} scope={scopeOf(version)} refs={refs} back={back} onPublished={onPublished} />;
}

/**
 * A stored version (page 52 rulings 14–21): `/planning/calendars/:versionId/edit` for a draft the user may edit
 * ("Edit draft": Details, Preview, Publish), the read-only `/planning/calendars/:versionId` otherwise ("Calendar
 * version": the version's cards and the preview); the wrong one of the two redirects. The band names the calendar.
 */
export function CalendarVersionPage() {
  const { versionId = null } = useParams();
  const { pathname, search } = useLocation();
  const { canWriteCalendars } = useCapabilities();
  const refs = usePlanningRefs();
  const back = useCalendarsBack();
  const published = usePublishedDialog(refs, back);
  const version = useCalendarVersion(versionId);
  const shown = version.data;
  useVersionTitle(shown, refs);
  if (shown && calendarVersionPath(shown, canWriteCalendars) !== pathname) {
    return (
      <>
        <Navigate to={`${calendarVersionPath(shown, canWriteCalendars)}${search}`} replace />
        {published.element}
      </>
    );
  }
  const editable = isEditable(shown, canWriteCalendars);
  return (
    <Page>
      <PageHeader eyebrow={EYEBROW} title={editable ? 'Edit draft' : 'Calendar version'} breadcrumbs={false} documentTitle={false} />
      <CalendarVersionBand mode={editable ? 'edit' : 'view'} version={shown ?? null} unitId={unitOf(shown)} unitName={refs.unitName} listTo={back} />
      {shown ? (
        <StoredBody version={shown} editable={editable} refs={refs} back={back} onPublished={published.onPublished} />
      ) : (
        <DataState state={dataStateOf(version)} error={version.error} onRetry={() => void version.refetch()} />
      )}
      {published.element}
    </Page>
  );
}

/**
 * The new version's calendar and first values: from `?from=<versionId>` (its days cleared), else `?unitId=` or the
 * site, with the plant clock's day start.
 */
function useNewVersionStart(refs: PlanningRefs) {
  const [params] = useSearchParams();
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
    seed: from.data ? seedFrom(from.data, params.get('endOverride') === '1', refs.timezone) : fresh.draft,
  };
}

/** A copy of the version with its days cleared, or, to end a unit override (7.2a), its days kept and ending on the next production day. */
function seedFrom(version: CalendarVersionView, endOverride: boolean, plantZone: string) {
  if (endOverride && version.unitId) return endOverrideDraft(version, earliestEndDate(plantToday(plantZone)));
  return { ...draftOf(version), effectiveFrom: '' };
}

/** A blank draft with the plant clock's day start (empty, not configured, when the plant has none); `needed` waits for it. */
function useFreshDraft(timezone: string, needed: boolean) {
  const { clock, loading } = usePlantClock();
  return { draft: newCalendarDraft(timezone, clock?.dayStart ?? null), loading: needed && loading };
}

/** `/planning/calendars/new` (`?unitId=` for a unit's own calendar, `?from=<versionId>` to start from a version). */
export function NewCalendarVersionPage() {
  const refs = usePlanningRefs();
  const back = useCalendarsBack();
  const start = useNewVersionStart(refs);
  return (
    <Page>
      <PageHeader eyebrow={EYEBROW} title="New calendar version" breadcrumbs={false} />
      <CalendarVersionBand mode="new" version={start.from.data ?? null} unitId={start.unitId || null} unitName={refs.unitName} listTo={back} />
      {start.waiting ? (
        <DataState state={start.from.isError ? 'error' : 'loading'} error={start.from.error} />
      ) : (
        <EditWorkspace version={null} seed={start.seed} scope={start.scope} refs={refs} back={back} />
      )}
    </Page>
  );
}
