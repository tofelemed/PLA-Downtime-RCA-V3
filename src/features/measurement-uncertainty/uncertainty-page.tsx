import { useCallback, useState } from 'react';
import { useUnits } from '@/api/v2/queries/units';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { BudgetForm } from './components/budget-form';
import { UnitBand } from '@/features/ux-kit/band/unit-band';
import { UnitBudgets } from './components/unit-budgets';
import { useUnitParam } from './model/use-unit-param';

/** The draft and its guard (page 38 ruling 15): leaving the page or choosing another unit with typed values asks first. */
function useDraft() {
  const [drafting, setDrafting] = useState(false);
  const [dirty, setDirty] = useState(false);
  const { confirmLeave } = useUnsavedChangesGuard(drafting && dirty);
  const onDirtyChange = useCallback((next: boolean) => setDirty(next), []);
  return { drafting, start: () => setDrafting(true), stop: () => setDrafting(false), onDirtyChange, confirmLeave };
}

function UncertaintyScreen() {
  const units = useUnits();
  const unitOptions = flattenPages(units.data?.pages).map((unit) => ({ value: unit.id, label: unit.name }));
  const { unitId, setUnitId } = useUnitParam(unitOptions[0]?.value ?? '');
  const draft = useDraft();
  const { timezone } = usePlantTimezone();
  const { canWriteUncertaintyBudgets } = useCapabilities();
  const choose = async (next: string) => {
    if (next === unitId || !(await draft.confirmLeave())) return;
    draft.stop();
    setUnitId(next);
  };
  return (
    <Page width="wide">
      <div className="space-y-5" data-testid="measurement-uncertainty">
        <PageHeader eyebrow="Daily operations" title="Measurement uncertainty" />
        <UnitBand label="Measurement uncertainty scope" testId="budget-unit" units={unitOptions} unitId={unitId} onSelect={(next) => void choose(next)} />
        {draft.drafting && unitId && <BudgetForm key={unitId} unitId={unitId} timezone={timezone} onDone={draft.stop} onDirtyChange={draft.onDirtyChange} confirmLeave={draft.confirmLeave} />}
        {/* UI review 38.9: no second way into the form while it is open, so "New budget" leaves until it closes */}
        {unitId ? <UnitBudgets unitId={unitId} timezone={timezone} onNew={canWriteUncertaintyBudgets && !draft.drafting ? draft.start : undefined} /> : <DataState state={dataStateOf(units)} error={units.error} />}
      </div>
    </Page>
  );
}

/**
 * SME E4 measurement uncertainty at `/measurement-uncertainty?unitId=` (page 38): the unit's tolerance in force, the
 * budgets of its measurement boundaries with their server-computed combined and expanded uncertainty, evidence and
 * review, maker-checker by the metrology approver, and the explicit adoption of a budget as the unit's absolute tolerance.
 */
export function UncertaintyPage() {
  const tenantId = useV2TenantId();
  if (!tenantId) return <DataState state="no-permission" detail="Choose a plant to see its measurement uncertainty." />;
  return <UncertaintyScreen />;
}
