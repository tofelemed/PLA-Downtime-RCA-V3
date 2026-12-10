import { useState } from 'react';
import { usePlanVersion, usePlanVersions } from '@/api/v2/queries/plans';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import type { PlanView } from '@/api/v2/types/plans';
import type { PlanningRefs } from '../hooks/use-planning-refs';
import { usePlanVersionParam } from '../hooks/use-plan-version-param';
import { isOpenVersion } from '../model/plan-form';
import { ApprovalCard } from './approval-card';
import { PeriodsCard } from './periods-card';
import { VersionCard } from './version-card';
import { VersionHistory } from './version-history';

export interface PlanDetailProps {
  plan: PlanView;
  refs: PlanningRefs;
}

/**
 * The plan page's cards in work order (page 34 rulings 9, 11, 18): the shown version (`?version=`, the current one
 * without it), then Periods and Approval for the current open version only, then the version history.
 */
export function PlanDetail({ plan, refs }: PlanDetailProps) {
  const { shown, current } = usePlanVersionParam(plan);
  const query = usePlanVersion(plan.id, shown);
  const history = flattenPages(usePlanVersions(plan.id).data?.pages);
  const [jobId, setJobId] = useState<string | null>(null);
  const version = query.data;
  const open = version && version.version === current && isOpenVersion(version) ? version : null;
  return (
    <div className="space-y-6" data-testid="plan-detail" data-plan-id={plan.id}>
      <VersionCard query={query} shown={shown} current={current} history={history} refs={refs} />
      {open && (
        <>
          <PeriodsCard key={`${open.id}-${open.rowVersion}`} version={open} timezone={refs.timezone} productName={refs.productName} job={{ id: jobId, onAccepted: setJobId }} />
          <ApprovalCard plan={plan} version={open} history={history} timezone={refs.timezone} onGenerationAccepted={setJobId} />
        </>
      )}
      <VersionHistory planId={plan.id} timezone={refs.timezone} shown={shown} />
    </div>
  );
}
