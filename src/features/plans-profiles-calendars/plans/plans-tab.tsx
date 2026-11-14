import { useNavigate } from 'react-router-dom';
import { DataTable } from '@/features/ux-kit/data-table';
import { Section } from '@/features/ux-kit/page-layout';
import { useCurrentAddress, withReturnTo } from '@/features/ux-kit/page-layout/return-to';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { usePlanListValues } from '../hooks/use-plan-list-values';
import { usePagedPlans, usePrefetchPlanVersion } from '../hooks/use-plan-reads';
import { usePlanningRefs } from '../hooks/use-planning-refs';
import { isFiltered, planListQuery } from '../model/plan-list-filters';
import { planListHelp } from '../model/plan-list-help';
import { planListColumns } from './plan-list-columns';
import { PlansBand } from './plans-band';
import { PlansHeaderActions } from './plans-header-actions';

const EMPTY_PLANT = 'No plans in this plant yet.';
const EMPTY_FILTERED = 'No plan matches these filters.';

/**
 * The plans list (page 33): the band (unit, version state, in the URL), then the "Plan list" card — "New plan" or the
 * Read-only hint and the help in its head — with the plans newest window first (owner D25), 20 per page. A row opens the plan at
 * `/planning/plans/:planId?back=<this list>`; "Periods ↗" opens its period accounting at `/plans/:planId`.
 */
export function PlansTab() {
  const refs = usePlanningRefs();
  const navigate = useNavigate();
  const prefetch = usePrefetchPlanVersion();
  const here = useCurrentAddress();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const values = usePlanListValues();
  const plans = usePagedPlans(planListQuery(values));
  const inForceKnown = plans.rows.some((plan) => plan.inForceVersion !== undefined);
  return (
    <div className="space-y-6" data-testid="plans-tab">
      <PlansBand refs={refs} />
      <Section framed title="Plan list" actions={<PlansHeaderActions />} help={planListHelp({ inForceKnown })}>
        <DataTable
          caption="Plans"
          columns={planListColumns({ refs, prefetch, wide })}
          rows={plans.rows}
          getRowKey={(plan) => plan.id}
          pager={plans.pager}
          status={plans.status}
          empty={{ title: 'No plans', text: isFiltered(values) ? EMPTY_FILTERED : EMPTY_PLANT }}
          onRowClick={(plan) => navigate(withReturnTo(`/planning/plans/${plan.id}`, here))}
          rowLabel={(plan) => `Open plan ${plan.name}`}
        />
      </Section>
    </div>
  );
}
