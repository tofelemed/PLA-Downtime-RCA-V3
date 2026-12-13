import { useMemo } from 'react';
import { useUnits } from '@/api/v2/queries/units';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import type { GridWorkflowState, RevisionSelector } from '@/api/v2/types/period-overview';
import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { GRID_STATES, RESIDUAL_FILTERS, type ResidualFilter } from '@/features/plan-dashboard/model/period-grid-params';
import { VIEW_LABELS } from '@/features/plan-dashboard/model/grid-filter-labels';
import { ObjectSearchSelect } from '@/features/ux-kit/band';
import { GRID_WORKFLOW_LABELS } from '@/features/ux-kit/labels';
import { ActionIcon } from '@/lib/icons';
import type { RegisterScope } from './use-register-scope';

const STATES: readonly (GridWorkflowState | '')[] = ['', ...GRID_STATES];
const RESIDUALS: readonly (ResidualFilter | '')[] = ['', ...(Object.keys(RESIDUAL_FILTERS) as ResidualFilter[])];
const VIEWS: readonly RevisionSelector[] = ['current', 'approved'];

const stateLabel = (state: GridWorkflowState | '') => (state ? GRID_WORKFLOW_LABELS[state] : 'All states');
const residualLabel = (filter: ResidualFilter | '') => (filter ? RESIDUAL_FILTERS[filter].label : 'All Unaccounted states');

/** "Plan: <name> ×": the register shows one plan's unit and validity window (from `/plans/:planId`); × drops it. */
function PlanChip({ name, onClear }: { name: string; onClear: () => void }) {
  return (
    <button
      type="button"
      onClick={onClear}
      className="inline-flex h-7 items-center gap-1 rounded-full border bg-muted px-2.5 text-xs font-medium hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      aria-label={`Remove the plan filter ${name}: use the header units and window`}
      data-testid="register-plan-chip"
    >
      Plan: {name}
      <ActionIcon.close className="h-3.5 w-3.5" aria-hidden />
    </button>
  );
}

/**
 * The register's filters, top right in the page header (owner 13 Dec 2026): Units (following the header unit), State,
 * Unaccounted and Revision, plus the plan chip while a plan scopes the list. The window is the header's.
 */
export function RegisterFilters({ scope }: { scope: RegisterScope }) {
  const units = useUnits();
  const options = useMemo(() => flattenPages(units.data?.pages).map((unit) => ({ value: unit.id, label: unit.name })), [units.data]);
  const { params, onParam, plan } = scope;
  return (
    <div className="flex flex-wrap items-center justify-end gap-2" role="group" aria-label="Period filters" data-testid="register-filters">
      {plan && <PlanChip name={plan.name} onClear={() => onParam('plan', '')} />}
      <ObjectSearchSelect
        label="Units"
        allLabel="All units"
        manyLabel={(count) => `${count} units`}
        testId="register-units"
        options={options}
        selected={scope.unitIds}
        onChange={(unitIds) => onParam('units', [...unitIds].sort().join(','))}
      />
      <BandSelect id="register-state" label="State" value={params.workflow} options={STATES} labelOf={stateLabel} onChange={(value) => onParam('state', value)} />
      <BandSelect id="register-residual" label="Unaccounted" value={params.residual} options={RESIDUALS} labelOf={residualLabel} onChange={(value) => onParam('residual', value)} />
      <BandSelect id="register-view" label="Revision" value={params.view} options={VIEWS} labelOf={(view) => VIEW_LABELS[view]} onChange={(value) => onParam('view', value === 'approved' ? value : '')} />
    </div>
  );
}
