import { Input } from '@/features/ux-kit/controls/input';
import { Textarea } from '@/components/ui/textarea';
import { usePlanScenarios } from '@/api/v2/queries/plans';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import { DISTRIBUTIONS, PLAN_BASES, type Distribution, type PlanBasis } from '@/api/v2/types/plans';
import { DecimalInput } from '@/features/ux-kit/decimal-input';
import { FormPart } from '@/features/ux-kit/form-part';
import { BASIS_LABELS, DISTRIBUTION_LABELS } from '@/features/ux-kit/labels';
import { FormField } from '../components/form-field';
import { NativeSelect } from '../components/native-select';
import { PlantDateTimeField } from '../components/plant-date-time-field';
import type { PlanFormMode, usePlanForm } from '../hooks/use-plan-form';
import type { PlanningRefs } from '../hooks/use-planning-refs';
import { scenarioLabel } from '../model/plan-labels';

type Form = ReturnType<typeof usePlanForm>;

interface PartProps {
  form: Form;
  mode: PlanFormMode;
  refs: PlanningRefs;
}

/** From version 2 on the unit is the plan's: a new version and the draft of a later version keep it (35.4, 35.11). */
const keepsPlanUnit = (mode: PlanFormMode) => mode.kind === 'new-version' || (mode.kind === 'edit' && mode.version.version > 1);

/**
 * "Plan": Name and Scenario when the plan is created, and the Unit, editable on a new plan and a version 1 draft. From
 * version 2 on (a new version, a later draft) the plan keeps its unit, name and scenario, so the part leaves the form
 * and the read-only band names them (ruling 2; UI review 35.4, refining ruling 9; 35.11, owner D28). The stored unit
 * stays in the form values and the payload.
 */
export function PlanPart({ form, mode, refs }: PartProps) {
  if (keepsPlanUnit(mode)) return null;
  return <PlanFields form={form} creating={mode.kind === 'create'} refs={refs} />;
}

function PlanFields({ form, creating, refs }: { form: Form; creating: boolean; refs: PlanningRefs }) {
  const scenarios = flattenPages(usePlanScenarios().data?.pages).map((s) => ({ value: s.id, label: scenarioLabel(s) }));
  const { values, set, errors } = form;
  return (
    <FormPart title="Plan">
      {creating && (
        <FormField id="planName" label="Name" error={errors.name} required>
          <Input id="planName" value={values.name} onChange={(e) => set('name', e.target.value)} />
        </FormField>
      )}
      <FormField id="planUnit" label="Unit" error={errors.unitId} required>
        <NativeSelect id="planUnit" size="form" value={values.unitId} options={refs.unitOptions} placeholder="Choose a unit" invalid={!!errors.unitId} onChange={(v) => set('unitId', v)} />
      </FormField>
      {creating && (
        <FormField id="planScenario" label="Scenario" error={errors.scenarioId} hint="Default: the accounting baseline">
          <NativeSelect id="planScenario" size="form" value={values.scenarioId} options={scenarios} placeholder="Accounting baseline" onChange={(v) => set('scenarioId', v)} />
        </FormField>
      )}
    </FormPart>
  );
}

/** "Window": its start and end on the plant clock, the end excluded (said in the hint, ruling 5). */
export function WindowPart({ form, refs }: Omit<PartProps, 'mode'>) {
  const { values, set, errors } = form;
  return (
    <FormPart title="Window">
      <PlantDateTimeField id="planFrom" label="Window start" required value={values.validFrom} timezone={refs.timezone} error={errors.validFrom} onChange={(v) => set('validFrom', v)} />
      <PlantDateTimeField id="planTo" label="Window end" required value={values.validTo} timezone={refs.timezone} error={errors.validTo} hint="The window ends just before this time." onChange={(v) => set('validTo', v)} />
    </FormPart>
  );
}

/** "Targets": Basis and Distribution, then the Plan target (disabled on a time basis, its hint says why). */
export function TargetsPart({ form }: { form: Form }) {
  const { values, set, errors } = form;
  const timeBased = values.basis === 'time';
  return (
    <FormPart title="Targets">
      <FormField id="planBasis" label="Basis">
        <NativeSelect id="planBasis" size="form" value={values.basis} options={PLAN_BASES.map((b) => ({ value: b, label: BASIS_LABELS[b] }))} onChange={(v) => set('basis', v as PlanBasis)} />
      </FormField>
      <FormField id="planDistribution" label="Distribution">
        <NativeSelect id="planDistribution" size="form" value={values.distribution} options={DISTRIBUTIONS.map((d) => ({ value: d, label: DISTRIBUTION_LABELS[d] }))} onChange={(v) => set('distribution', v as Distribution)} />
      </FormField>
      <FormField id="headerTarget" label="Plan target" error={errors.headerTarget} required={values.basis === 'quantity'} hint={timeBased ? 'Calculated from the schedule and the planning rate' : 'Quantity in the product profile unit'}>
        <DecimalInput id="headerTarget" value={timeBased ? null : values.headerTarget} disabled={timeBased} onChange={(v) => set('headerTarget', v)} />
      </FormField>
    </FormPart>
  );
}

/**
 * The change reason: required on a new version and on the drafts of version 2 and later (QA P-3, Ask 35.3). Its part
 * keeps the rule but no title, since the field's label says "Change reason" with its marker and hint (UI review 35.3).
 * A text area of three rows, as the approval and return reasons are, so a long reason reads whole (UI review 35.12).
 */
export function ChangeReasonPart({ form, required }: { form: Form; required: boolean }) {
  const { values, set, errors } = form;
  return (
    <FormPart testId="plan-change-reason">
      <FormField id="changeReason" label="Change reason" error={errors.changeReason} required={required} hint={required ? 'Why this version changes the approved plan' : undefined} className="sm:col-span-2">
        <Textarea id="changeReason" rows={3} value={values.changeReason} onChange={(e) => set('changeReason', e.target.value)} />
      </FormField>
    </FormPart>
  );
}
