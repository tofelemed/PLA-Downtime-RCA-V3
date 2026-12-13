import { useUnits } from '@/api/v2/queries/units';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { NewBudgetForm } from './components/new-budget-form';
import { budgetListOf } from './model/budget-paths';
import { useUnitParam } from './model/use-unit-param';

function NewBudgetScreen() {
  const units = useUnits();
  const options = flattenPages(units.data?.pages);
  const { unitId } = useUnitParam(options[0]?.id ?? '');
  const { timezone } = usePlantTimezone();
  const { canWriteUncertaintyBudgets } = useCapabilities();
  const listTo = budgetListOf(unitId);
  const unitName = options.find((unit) => unit.id === unitId)?.name;
  const aside = unitName ? <StatusBadge tone="neutral" data-testid="budget-form-unit">{unitName}</StatusBadge> : undefined;
  return (
    <Page>
      <PageHeader parent={{ to: listTo, label: 'Measurement uncertainty' }} title="New budget" titleAside={aside} />
      {!canWriteUncertaintyBudgets ? (
        <DataState state="no-permission" detail="Your role cannot propose uncertainty budgets." />
      ) : unitId ? (
        <NewBudgetForm key={unitId} unitId={unitId} timezone={timezone} listTo={listTo} />
      ) : (
        <DataState state={dataStateOf(units)} error={units.error} />
      )}
    </Page>
  );
}

/**
 * `/measurement-uncertainty/new?unitId=` (owner 13 Dec 2026): "Measurement uncertainty › New budget", the budget of
 * one measurement boundary of the unit as a step form. Writers only; the route refuses other roles first.
 */
export function NewBudgetPage() {
  const tenantId = useV2TenantId();
  if (!tenantId) return <DataState state="no-permission" detail="Choose a plant to propose an uncertainty budget." />;
  return <NewBudgetScreen />;
}
