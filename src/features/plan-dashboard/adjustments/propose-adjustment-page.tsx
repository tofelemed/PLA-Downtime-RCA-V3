import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useProductionPeriod } from '@/api/v2/queries/production-periods';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { useOwnPeriodForm } from '../hooks/use-own-period-form';
import { usePeriodFormHead } from '../hooks/use-period-form-head';
import { returnHref } from '../model/adjustment-form';
import { AdjustmentForm } from './adjustment-form';
import { useAdjustmentRoute } from './use-adjustment-route';

/** Who may propose: the server's `PERIOD_WRITERS` (page 11 ruling 13). */
const NO_ACCESS = 'Production engineers, production accountants and manager approvers propose adjustments.';
/** What an adjustment does not move on a declared period: the form's one "!" (owner P02). */
const DECLARED = 'Declared period: the statement keeps the OT actual; this corrects the measured actuals.';

/** The period and what the page shows of it: the form only for a period writer once it loaded. */
function useProposalPage() {
  const route = useAdjustmentRoute();
  const { canWritePeriods } = useCapabilities();
  const period = useProductionPeriod(route.periodId || null);
  const state = dataStateOf(period);
  const ready = canWritePeriods && state === 'ready' ? period.data?.data : undefined;
  return { route, canWritePeriods, period, state, ready, head: usePeriodFormHead(period.data?.data, route.periodId, route.view) };
}

/**
 * `/plans/:planId/periods/:periodId/adjustments/new` (`/periods/:periodId/…` without a plan) (page 11; owner P02): the
 * title "<period> › Propose adjustment" with the period as the parent link back to Actuals & quality, the declared basis
 * as the title's "!", then the step form — or the no-access state, or the period's load state with Retry. A route whose
 * plan is not the period's goes to the period's own form address (`useOwnPeriodForm`). The form waits for the plant zone
 * (it converts plant-local times, 1.9 review fix 10). "Open period" returns to Actuals & quality at the new row, with the
 * period page's navigation state.
 */
export function ProposeAdjustmentPage() {
  const { route, canWritePeriods, period, state, ready, head } = useProposalPage();
  const navigate = useNavigate();
  const zone = usePlantTimezone();
  const { state: navState } = useLocation();
  const own = useOwnPeriodForm(route.planId, route.periodId, period.data?.data, 'adjustments');
  if (own) return <Navigate to={own} state={navState as unknown} replace />;
  const glyph = ready && head.declared ? <WarnGlyph text={DECLARED} testId="adjustment-declared-note" /> : undefined;
  return (
    <Page>
      <PageHeader parent={{ to: route.back, label: head.parentLabel }} title="Propose adjustment" titleAside={glyph} />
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
