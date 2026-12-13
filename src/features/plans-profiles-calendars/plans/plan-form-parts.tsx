import type { ReactNode } from 'react';
import { Input } from '@/features/ux-kit/controls/input';
import { Textarea } from '@/components/ui/textarea';
import { usePlanScenarios } from '@/api/v2/queries/plans';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import { DISTRIBUTIONS, PLAN_BASES, type Distribution, type PlanBasis } from '@/api/v2/types/plans';
import { DecimalInput } from '@/features/ux-kit/decimal-input';
import { BASIS_LABELS, DISTRIBUTION_LABELS } from '@/features/ux-kit/labels';
import { cn } from '@/lib/utils';
import { FormField } from '../components/form-field';
import { NativeSelect } from '../components/native-select';
import { PlantDateTimeField } from '../components/plant-date-time-field';
import type { PlanFormMode, usePlanForm } from '../hooks/use-plan-form';
import type { PlanningRefs } from '../hooks/use-planning-refs';
import { scenarioLabel } from '../model/plan-labels';
import { FIELD_WIDTH, keepsPlanUnit } from './plan-form-layout';

type Form = ReturnType<typeof usePlanForm>;

interface PartProps {
  form: Form;
  mode: PlanFormMode;
  refs: PlanningRefs;
}

/** One line of fields that wraps, each at its own width (the global form styling of the step forms). */
export function FieldRow({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('flex flex-wrap items-start gap-x-4 gap-y-3', className)}>{children}</div>;
}

/**
 * Name and Scenario when the plan is created, and the Unit, editable on a new plan and a version 1 draft. From version
 * 2 on (a new version, a later draft) the plan keeps its unit, name and scenario, so the fields leave the form and the
 * read-only band names them (ruling 2; UI review 35.4, 35.11, owner D28). The stored unit stays in the payload.
 */
export function PlanPart({ form, mode, refs }: PartProps) {
  if (keepsPlanUnit(mode)) return null;
  return <PlanFields form={form} creating={mode.kind === 'create'} refs={refs} />;
}

function PlanFields({ form, creating, refs }: { form: Form; creating: boolean; refs: PlanningRefs }) {
  const scenarios = flattenPages(usePlanScenarios().data?.pages).map((s) => ({ value: s.id, label: scenarioLabel(s) }));
  const { values, set, errors } = form;
  return (
    <FieldRow>
      {creating && (
        <FormField id="planName" label="Name" error={errors.name} required className={FIELD_WIDTH.name}>
          <Input id="planName" value={values.name} onChange={(e) => set('name', e.target.value)} />
        </FormField>
      )}
      <FormField id="planUnit" label="Unit" error={errors.unitId} required className={FIELD_WIDTH.select}>
        <NativeSelect id="planUnit" size="form" value={values.unitId} options={refs.unitOptions} placeholder="Choose a unit" invalid={!!errors.unitId} onChange={(v) => set('unitId', v)} />
      </FormField>
      {creating && (
        <FormField id="planScenario" label="Scenario" error={errors.scenarioId} className={FIELD_WIDTH.select}>
          <NativeSelect id="planScenario" size="form" value={values.scenarioId} options={scenarios} placeholder="Accounting baseline" onChange={(v) => set('scenarioId', v)} />
        </FormField>
      )}
    </FieldRow>
  );
}

/** The window: its start and end on the plant clock. */
export function WindowPart({ form, refs }: Omit<PartProps, 'mode'>) {
  const { values, set, errors } = form;
  return (
    <FieldRow>
      <div className={FIELD_WIDTH.dateTime}>
        <PlantDateTimeField id="planFrom" label="Window start" required value={values.validFrom} timezone={refs.timezone} error={errors.validFrom} onChange={(v) => set('validFrom', v)} />
      </div>
      <div className={FIELD_WIDTH.dateTime}>
        <PlantDateTimeField id="planTo" label="Window end" required value={values.validTo} timezone={refs.timezone} error={errors.validTo} onChange={(v) => set('validTo', v)} />
      </div>
    </FieldRow>
  );
}

/** Basis and Distribution, then the Plan target; a time basis calculates its target, so the field is not shown. */
export function TargetsPart({ form }: { form: Form }) {
  const { values, set, errors } = form;
  return (
    <FieldRow>
      <FormField id="planBasis" label="Basis" className={FIELD_WIDTH.select}>
        <NativeSelect id="planBasis" size="form" value={values.basis} options={PLAN_BASES.map((b) => ({ value: b, label: BASIS_LABELS[b] }))} onChange={(v) => set('basis', v as PlanBasis)} />
      </FormField>
      <FormField id="planDistribution" label="Distribution" className={FIELD_WIDTH.wide}>
        <NativeSelect id="planDistribution" size="form" value={values.distribution} options={DISTRIBUTIONS.map((d) => ({ value: d, label: DISTRIBUTION_LABELS[d] }))} onChange={(v) => set('distribution', v as Distribution)} />
      </FormField>
      {values.basis !== 'time' && (
        <FormField id="headerTarget" label="Plan target" error={errors.headerTarget} required={values.basis === 'quantity'} className={FIELD_WIDTH.number}>
          <DecimalInput id="headerTarget" value={values.headerTarget} onChange={(v) => set('headerTarget', v)} />
        </FormField>
      )}
    </FieldRow>
  );
}

/**
 * The change reason: required on a new version and on the drafts of version 2 and later (QA P-3, Ask 35.3). A text
 * area of three rows, as the approval and return reasons are, so a long reason reads whole (UI review 35.12).
 */
export function ChangeReasonPart({ form, required }: { form: Form; required: boolean }) {
  const { values, set, errors } = form;
  return (
    <div data-testid="plan-change-reason" className="border-t border-border-subtle pt-4">
      <FormField id="changeReason" label="Change reason" error={errors.changeReason} required={required} className="max-w-xl">
        <Textarea id="changeReason" rows={3} value={values.changeReason} onChange={(e) => set('changeReason', e.target.value)} />
      </FormField>
    </div>
  );
}
