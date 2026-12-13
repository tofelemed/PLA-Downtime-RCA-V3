import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLossStatement } from '@/api/v2/queries/loss-statement';
import { usePeriodSummaryList } from '@/api/v2/queries/period-summaries';
import { usePlans } from '@/api/v2/queries/plans';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import type { PeriodSummaryView } from '@/api/v2/types/period-overview';
import { residualStatesOf } from '@/features/plan-dashboard/model/period-grid-params';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { registerRowHref } from './model/register-params';
import { registerStatementHref } from './model/register-statement-link';
import { PLAN_UNREAD, totalsNotices } from './model/totals-notices';
import { RegisterKpis } from './register-kpis';
import { RegisterTable } from './register-table';
import type { RegisterScope } from './use-register-scope';

type Window = { from: string; to: string };

/** The Plan column (only when a listed period has a plan): the plan's name, or "OT target" for a period without one. */
function usePlanNames(rows: readonly PeriodSummaryView[]): ((row: PeriodSummaryView) => string) | null {
  const withPlan = rows.some((row) => row.planId);
  const plans = usePlans();
  const names = useMemo(() => new Map(flattenPages(plans.data?.pages).map((plan) => [plan.id, plan.name])), [plans.data]);
  if (!withPlan) return null;
  return (row) => (row.planId ? (names.get(row.planId) ?? 'Plan') : 'OT target');
}

/** The window statement's query for the register's units, window and revision (page one only: its total). */
function statementQuery(window: Window, unitIds: readonly string[], approvedOnly: boolean) {
  return { from: window.from, to: window.to, ...(unitIds.length > 0 ? { unitIds: [...unitIds] } : {}), ...(approvedOnly ? { approvedOnly } : {}), limit: 1 };
}

/**
 * The register's figures (owner P02 D1, D6, D8): the server's window statement for the KPI row and the paged period
 * list (`GET /v2/period-summaries`), both for the same units, window and revision. No figure is computed here.
 */
export function RegisterBody({ scope, window }: { scope: RegisterScope; window: Window }) {
  const navigate = useNavigate();
  const { timezone } = usePlantTimezone();
  const { params, unitIds } = scope;
  const statement = useLossStatement(statementQuery(window, unitIds, params.view === 'approved'), timezone);
  const list = usePeriodSummaryList(
    { unitIds, from: window.from, to: window.to, view: params.view, sort: '-utcStart', workflowState: params.workflow ? [params.workflow] : undefined, residualStates: residualStatesOf(params.residual) },
    'period-register',
  );
  const planName = usePlanNames(list.rows);
  const first = statement.data?.pages[0];
  const total = first?.data.total ?? null;
  const statementTo = registerStatementHref({ unitIds, view: params.view, planWindow: scope.plan ? window : null });
  const open = (row: PeriodSummaryView) => navigate(registerRowHref(row, params.view), { state: { gridSearch: scope.search } });
  return (
    <>
      <RegisterKpis statement={total} to={statementTo} />
      <RegisterTable
        list={list}
        timezone={timezone}
        planName={planName}
        notices={scope.planFailed ? [PLAN_UNREAD, ...totalsNotices(first, statement.isError)] : totalsNotices(first, statement.isError)}
        provisional={total?.revisionState === 'provisional'}
        filtered={Boolean(params.workflow || params.residual)}
        onOpen={open}
      />
    </>
  );
}
