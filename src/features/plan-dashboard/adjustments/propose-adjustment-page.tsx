import { useNavigate } from 'react-router-dom';
import { useProductionPeriod } from '@/api/v2/queries/production-periods';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { returnHref } from '../model/adjustment-form';
import { AdjustmentBand } from './adjustment-band';
import { AdjustmentForm } from './adjustment-form';
import { DeclaredBasisNote } from './declared-basis-note';
import { useAdjustmentRoute } from './use-adjustment-route';

/** Who may propose: the server's `PERIOD_WRITERS` (page 11 ruling 13). */
const NO_ACCESS = 'Production engineers, production accountants and manager approvers propose adjustments.';

/** The period and what the page shows of it: the form only for a period writer once it loaded; the exit otherwise. */
function useProposalPage() {
  const route = useAdjustmentRoute();
  const { canWritePeriods } = useCapabilities();
  const period = useProductionPeriod(route.periodId || null);
  const state = dataStateOf(period);
  const ready = canWritePeriods && state === 'ready' ? period.data?.data : undefined;
  const exitShown = !ready && !(canWritePeriods && state === 'loading');
  return { route, canWritePeriods, period, state, ready, exit: exitShown ? { to: route.back, state: route.entryState } : null };
}

/**
 * `/plans/:planId/periods/:periodId/adjustments/new` (page 11): the eyebrow and title, the band with the period it was
 * opened from, the declared-basis note, then the form — or the no-access state, or the period's load state with Retry.
 * A proposal returns to Actuals & quality at its new row, with the period page's navigation state.
 */
export function ProposeAdjustmentPage() {
  const { route, canWritePeriods, period, state, ready, exit } = useProposalPage();
  const navigate = useNavigate();
  const zone = usePlantTimezone();
  return (
    <Page>
      <PageHeader eyebrow="Production loss analysis" title="Propose an actuals adjustment" breadcrumbs={false} />
      <AdjustmentBand detail={period.data?.data} loading={period.isLoading} exit={exit} />
      {ready && <DeclaredBasisNote periodId={route.periodId} view={route.view} />}
      {!canWritePeriods ? (
        <DataState state="no-permission" detail={NO_ACCESS} />
      ) : ready ? (
        <AdjustmentForm period={ready} timezone={zone.timezone} backTo={route.back} backState={route.entryState} onSaved={(saved) => navigate(returnHref(route.back, saved.id), { state: route.entryState })} />
      ) : (
        <DataState state={state} error={period.error} onRetry={() => void period.refetch()} back={{ to: `/plans/${route.planId}`, label: 'Period accounting' }} />
      )}
    </Page>
  );
}
