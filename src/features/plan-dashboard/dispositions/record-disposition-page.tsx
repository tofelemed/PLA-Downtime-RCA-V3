import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useProductionPeriod } from '@/api/v2/queries/production-periods';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf, type DataStateKind } from '@/features/ux-kit/data-state-of';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { DeclaredPeriodNote } from '../components/declared-period-note';
import { PeriodContextBand } from '../components/period-context-band';
import { useCorrectedDisposition, type CorrectedStatus } from '../hooks/use-corrected-disposition';
import { useOwnPeriodForm } from '../hooks/use-own-period-form';
import { correctionOf } from '../model/disposition-form';
import { savedRowHref } from '../model/disposition-route';
import { DispositionForm } from './disposition-form';
import { useDispositionRoute } from './use-disposition-route';

/** Who may record: the server's `DISPOSITION_WRITERS` (text kept). */
const NO_ACCESS = 'Operators, production engineers, production accountants, manager approvers and Quality / Lab approvers record dispositions.';
const CANNOT_CORRECT = 'This disposition cannot be corrected: it is not approved, it was already corrected, or a correction of it is waiting for approval.';
/** Page 12 ruling 4: what a disposition does not move on a declared period. */
const DECLARED = 'the statement takes its actual from the production loss event, not from the measured actuals this disposition reclassifies.';

/** The form shows once the period (and a corrected disposition) are there; while either loads the band end stays empty. */
function viewOf(canWrite: boolean, period: DataStateKind, corrected: CorrectedStatus): { form: boolean; waiting: boolean } {
  if (!canWrite) return { form: false, waiting: false };
  if (period !== 'ready') return { form: false, waiting: period === 'loading' };
  return { form: corrected === 'none' || corrected === 'ready', waiting: corrected === 'loading' };
}

/** The period, the corrected disposition (`?supersedes=`) and what the page shows: the form, or why not, with the exit. */
function useDispositionPage() {
  const route = useDispositionRoute();
  const { canWriteDispositions } = useCapabilities();
  const period = useProductionPeriod(route.periodId || null);
  const corrected = useCorrectedDisposition(canWriteDispositions ? period.data?.data : undefined, route.supersedesId);
  const state = dataStateOf(period);
  const { form, waiting } = viewOf(canWriteDispositions, state, corrected.status);
  const exit = form || waiting ? null : { to: route.back, label: 'Actuals & quality', state: route.entryState };
  return { route, canWriteDispositions, period, state, corrected, form, exit };
}

type DispositionPage = ReturnType<typeof useDispositionPage>;

/** The form once the period (and the corrected disposition) are loaded, otherwise their state with Retry (ruling 12). */
function DispositionPageBody({ page, timezone }: { page: DispositionPage; timezone: string }) {
  const navigate = useNavigate();
  const { route, period, corrected } = page;
  const detail = period.data?.data;
  if (!page.canWriteDispositions) return <DataState state="no-permission" detail={NO_ACCESS} />;
  if (page.state !== 'ready' || !detail) return <DataState state={page.state} error={period.error} onRetry={() => void period.refetch()} back={{ to: route.planId ? `/plans/${route.planId}` : '/period-accounting', label: 'Period accounting' }} />;
  if (corrected.status === 'blocked') return <DataState state="empty" detail={CANNOT_CORRECT} />;
  if (!page.form) return <DataState state={corrected.status === 'error' ? 'error' : 'loading'} error={corrected.error} onRetry={corrected.refetch} />;
  const initial = corrected.row ? correctionOf(corrected.row) : undefined;
  return <DispositionForm period={detail} timezone={timezone} backTo={route.back} backState={route.entryState} initial={initial} onSaved={(saved) => navigate(savedRowHref(route.ret, saved, detail), { state: route.entryState })} />;
}

/**
 * `/plans/:planId/periods/:periodId/dispositions/new` (`/periods/:periodId/…` without a plan) (page 12): record a lot disposition or a recovery movement; with
 * `?supersedes=<id>` a correction of that approved disposition. The eyebrow and title, the band with the period it was
 * opened from, the declared-basis note, then the form — or the no-access, cannot-be-corrected or load state. A record
 * returns to Actuals & quality at its new row when its interval overlaps the period, with the navigation state. A route
 * whose plan is not the period's goes to the period's own form address (`useOwnPeriodForm`).
 */
export function RecordDispositionPage() {
  const page = useDispositionPage();
  const zone = usePlantTimezone();
  const { route, period } = page;
  const { state: navState } = useLocation();
  const own = useOwnPeriodForm(route.planId, route.periodId, period.data?.data, 'dispositions');
  if (own) return <Navigate to={own} state={navState as unknown} replace />;
  return (
    <Page>
      <PageHeader eyebrow="Production loss analysis" title={route.supersedesId ? 'Correct a product disposition' : 'Record a product disposition'} breadcrumbs={false} />
      <PeriodContextBand detail={period.data?.data} loading={period.isLoading} exit={page.exit} testId="disposition-band" periodTestId="disposition-period" />
      {page.form && <DeclaredPeriodNote periodId={route.periodId} view={route.view} text={DECLARED} testId="disposition-declared-note" />}
      {/* the form converts typed plant-local times: it waits for the plant zone (1.9 review fix 10) */}
      {zone.source === 'loading' ? <DataState state="loading" /> : <DispositionPageBody page={page} timezone={zone.timezone} />}
    </Page>
  );
}
