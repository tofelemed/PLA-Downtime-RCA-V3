import { Link } from 'react-router-dom';
import { useUnits } from '@/api/v2/queries/units';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { ObjectSearchSelect } from '@/features/ux-kit/band';
import { Button } from '@/features/ux-kit/controls/button';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { ActionIcon } from '@/lib/icons';
import { UnitBudgets } from './components/unit-budgets';
import { newBudgetOf } from './model/budget-paths';
import { useUnitParam } from './model/use-unit-param';

interface HeaderActionsProps {
  units: ReadonlyArray<{ value: string; label: string }>;
  unitId: string;
  onSelect: (unitId: string) => void;
}

/** Top right (owner 13 Dec 2026): the Unit dropdown and, for writers, "New budget" opening its sub page for this unit. */
function HeaderActions({ units, unitId, onSelect }: HeaderActionsProps) {
  const { canWriteUncertaintyBudgets } = useCapabilities();
  return (
    <>
      <ObjectSearchSelect
        mode="single"
        label="Unit"
        widthClass="sm:w-56"
        testId="budget-unit"
        options={units}
        selected={unitId ? [unitId] : []}
        onChange={(next) => next[0] && onSelect(next[0])}
      />
      {canWriteUncertaintyBudgets && unitId && (
        <Button asChild data-testid="budget-new">
          <Link to={newBudgetOf(unitId)}>
            <ActionIcon.add aria-hidden="true" className="h-4 w-4" />
            New budget
          </Link>
        </Button>
      )}
    </>
  );
}

function UncertaintyScreen() {
  const units = useUnits();
  const unitOptions = flattenPages(units.data?.pages).map((unit) => ({ value: unit.id, label: unit.name }));
  const { unitId, setUnitId } = useUnitParam(unitOptions[0]?.value ?? '');
  const { timezone } = usePlantTimezone();
  const choose = (next: string) => {
    if (next !== unitId) setUnitId(next);
  };
  return (
    <Page width="wide">
      <div className="space-y-5" data-testid="measurement-uncertainty">
        <PageHeader eyebrow="Daily operations" title="Measurement uncertainty" actions={<HeaderActions units={unitOptions} unitId={unitId} onSelect={choose} />} />
        {unitId ? <UnitBudgets unitId={unitId} timezone={timezone} /> : <DataState state={dataStateOf(units)} error={units.error} />}
      </div>
    </Page>
  );
}

/**
 * SME E4 measurement uncertainty at `/measurement-uncertainty?unitId=` (page 38, reshaped 13 Dec 2026): the unit's
 * tolerance in force, the budgets of its measurement boundaries with their server-computed combined and expanded
 * uncertainty, evidence and review, maker-checker by the metrology approver, and the explicit adoption of a budget as
 * the unit's absolute tolerance. A new budget is its own sub page (`/measurement-uncertainty/new`).
 */
export function UncertaintyPage() {
  const tenantId = useV2TenantId();
  if (!tenantId) return <DataState state="no-permission" detail="Choose a plant to see its measurement uncertainty." />;
  return <UncertaintyScreen />;
}
