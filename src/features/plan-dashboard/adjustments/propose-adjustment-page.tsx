import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useProductionPeriod } from '@/api/v2/queries/production-periods';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { DeclaredPeriodNote } from '../components/declared-period-note';
import { useOwnPeriodForm } from '../hooks/use-own-period-form';
import { PeriodContextBand } from '../components/period-context-band';
import { returnHref } from '../model/adjustment-form';
import { AdjustmentForm } from './adjustment-form';
import { useAdjustmentRoute } from './use-adjustment-route';

/** Who may propose: the server's `PERIOD_WRITERS` (page 11 ruling 13). */
const NO_ACCESS = 'Production engineers, production accountants and manager approvers propose adjustments.';
/** Page 11 ruling 4: what an adjustment does not move on a declared period. */
const DECLARED = 'the statement takes its actual from the production loss event, not from the measured actuals this adjustment corrects.';

/** The period and what the page shows of it: the form only for a period writer once it loaded; the exit otherwise. */
function useProposalPage() {
  const route = useAdjustmentRoute();
  const { canWritePeriods } = useCapabilities();
  const period = useProductionPeriod(route.periodId || null);
  const state = dataStateOf(period);
  const ready = canWritePeriods && state === 'ready' ? period.data?.data : undefined;
  const exitShown = !ready && !(canWritePeriods && state === 'loading');
  return { route, canWritePeriods, period, state, ready, exit: exitShown ? { to: route.back, label: 'Actuals & quality', state: route.entryState } : null };
}

/**
 * `/plans/:planId/periods/:periodId/adjustments/new` (`/periods/:periodId/…` without a plan) (page 11): the eyebrow and title, the band with the period it was
 * opened from, the declared-basis note, then the form — or the no-access state, or the period's load state with Retry.
 * A route whose plan is not the period's goes to the period's own form address (`useOwnPeriodForm`).
 * The form waits for the plant zone (it converts typed plant-local times, 1.9 review fix 10). A proposal returns to Actuals & quality at its new row, with the period page's navigation state.
 */
export function ProposeAdjustmentPage() {
  const { route, canWritePeriods, period, state, ready, exit } = useProposalPage();
  const navigate = useNavigate();
  const zone = usePlantTimezone();
  const { state: navState } = useLocation();
  const own = useOwnPeriodForm(route.planId, route.periodId, period.data?.data, 'adjustments');
  if (own) return <Navigate to={own} state={navState as unknown} replace />;
  return (
    <Page>
      <PageHeader eyebrow="Production loss analysis" title="Propose an actuals adjustment" breadcrumbs={false} />
      <PeriodContextBand detail={period.data?.data} loading={period.isLoading} exit={exit} testId="adjustment-band" periodTestId="adjustment-period" />
      {ready && <DeclaredPeriodNote periodId={route.periodId} view={route.view} text={DECLARED} testId="adjustment-declared-note" />}
      {!canWritePeriods ? (
        <DataState state="no-permission" detail={NO_ACCESS} />
      ) : ready && zone.source !== 'loading' ? (
        <AdjustmentForm period={ready} timezone={zone.timezone} backTo={route.back} backState={route.entryState} onSaved={(saved) => navigate(returnHref(route.back, saved.id), { state: route.entryState })} />
      ) : (
        <DataState state={ready ? 'loading' : state} error={period.error} onRetry={() => void period.refetch()} back={{ to: route.planId ? `/plans/${route.planId}` : '/period-accounting', label: 'Period accounting' }} />
      )}
    </Page>
  );
}
