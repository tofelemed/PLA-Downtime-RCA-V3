import { WarningNote } from '@/features/ux-kit/report-look';
import { RefusalNotice } from '../components/refusal-notice';
import { needsChangeReason, type PlanFormMode, type usePlanForm } from '../hooks/use-plan-form';
import type { PlanningRefs } from '../hooks/use-planning-refs';
import type { PlanFormValues } from '../model/plan-form';
import { CopyFromPlan } from './copy-from-plan';
import { ManualTargetsEditor } from './manual-targets-editor';
import { ChangeReasonPart, PlanPart, WindowPart } from './plan-form-parts';
import { PlanFormReview } from './plan-form-review';
import { SlicesEditor } from './slices-editor';

type Form = ReturnType<typeof usePlanForm>;

export interface PlanStepProps {
  form: Form;
  mode: PlanFormMode;
  refs: PlanningRefs;
}

/** Ruling 12: saving a draft whose periods are generated clears them. */
function GeneratedDraftNote({ mode }: { mode: PlanFormMode }) {
  if (mode.kind !== 'edit' || !mode.version.periodsGeneratedAt) return null;
  return (
    <WarningNote lead="Saving clears the generated periods:" testId="plan-generated-note">
      generate them again before approval.
    </WarningNote>
  );
}

export function PlanStep({ form, mode, refs }: PlanStepProps) {
  return (
    <div className="space-y-4">
      {mode.kind === 'create' && <CopyFromPlan onCopy={form.merge} />}
      <PlanPart form={form} mode={mode} refs={refs} />
      <WindowPart form={form} refs={refs} />
    </div>
  );
}

export function ProductsStep({ form, refs }: Omit<PlanStepProps, 'mode'>) {
  const { values, errors } = form;
  // adding or removing a product clears the manual targets, which point at products by position
  const changeSlices = (rows: PlanFormValues['slices']) => form.merge({ slices: rows, ...(rows.length !== values.slices.length ? { manualTargets: [] } : {}) });
  return (
    <div className="space-y-4">
      <SlicesEditor rows={values.slices} productOptions={refs.productOptions} errors={errors} timezone={refs.timezone} distribution={values.distribution} onChange={changeSlices} />
      {values.basis === 'manual' && <ManualTargetsEditor rows={values.manualTargets ?? []} slices={values.slices} timezone={refs.timezone} errors={errors} productName={refs.productName} onChange={(rows) => form.set('manualTargets', rows)} />}
    </div>
  );
}

export function ReviewStep({ form, mode, refs }: PlanStepProps) {
  return (
    <div className="space-y-4">
      <PlanFormReview values={form.values} mode={mode} refs={refs} />
      <ChangeReasonPart form={form} required={needsChangeReason(mode)} />
      <RefusalNotice error={form.error} timezone={refs.timezone} />
      <GeneratedDraftNote mode={mode} />
    </div>
  );
}
