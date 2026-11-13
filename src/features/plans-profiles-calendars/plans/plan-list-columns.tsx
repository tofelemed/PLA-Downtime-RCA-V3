import type { PlanView } from '@/api/v2/types/plans';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { BASIS_SHORT_LABELS, labelOf } from '@/features/ux-kit/labels';
import { PlantTimeRange } from '@/features/ux-kit/plant-time-range';
import { VersionStateBadge } from '@/features/ux-kit/version-state-badge';
import type { PlanningRefs } from '../hooks/use-planning-refs';
import { inForceText, latestVersionOf } from '../model/plan-list-filters';
import { CurrentVersionCell, PeriodsLink, PlanName } from './plan-list-cells';

export interface PlanListColumnsInput {
  refs: PlanningRefs;
  prefetch: (plan: PlanView) => void;
  /** 640 px and wider: six columns; narrower: one column of stacked rows (ruling 10) */
  wide: boolean;
}

const windowOf = (plan: PlanView, refs: PlanningRefs) => <PlantTimeRange short className="whitespace-nowrap" from={plan.version.validFrom} to={plan.version.validTo} tz={refs.timezone} />;

function wideColumns({ refs, prefetch }: PlanListColumnsInput): DataTableColumn<PlanView>[] {
  return [
    { id: 'name', header: 'Plan', cell: (plan) => <PlanName plan={plan} prefetch={prefetch} /> },
    { id: 'unit', header: 'Unit', cell: (plan) => refs.unitName(plan.version.unitId) },
    { id: 'window', header: 'Window', nowrap: true, cell: (plan) => windowOf(plan, refs) },
    { id: 'basis', header: 'Basis', cell: (plan) => labelOf(BASIS_SHORT_LABELS, plan.version.basis) },
    { id: 'version', header: 'Current version', cell: (plan) => <CurrentVersionCell plan={plan} /> },
    { id: 'periods', header: 'Period accounting', cell: (plan) => <PeriodsLink plan={plan} /> },
  ];
}

/** Below 640 px: name; unit · window; basis; version and badge; the version in force; "Periods ↗" (ruling 10). */
function stackedColumn({ refs, prefetch }: PlanListColumnsInput): DataTableColumn<PlanView> {
  return {
    id: 'plan',
    header: 'Plan',
    cell: (plan) => (
      <StackedCell
        lines={[
          { parts: [<PlanName key="name" plan={plan} prefetch={prefetch} />], tone: 'strong' },
          { parts: [refs.unitName(plan.version.unitId), windowOf(plan, refs)] },
          { parts: [labelOf(BASIS_SHORT_LABELS, plan.version.basis)], tone: 'muted' },
          { parts: [`Version ${latestVersionOf(plan)}`], badge: <VersionStateBadge state={plan.version.approvalState} /> },
          { parts: inForceText(plan) ? [inForceText(plan)] : [], tone: 'muted' },
        ]}
        action={<PeriodsLink plan={plan} />}
      />
    ),
  };
}

/** The plan list's columns (page 33 rulings 6–8, 10): every fact of the wide row is in the stacked one. */
export function planListColumns(input: PlanListColumnsInput): DataTableColumn<PlanView>[] {
  return input.wide ? wideColumns(input) : [stackedColumn(input)];
}
