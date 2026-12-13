import type { ReactNode } from 'react';
import { Input } from '@/features/ux-kit/controls/input';
import { Textarea } from '@/components/ui/textarea';
import type { PeriodDetailView } from '@/api/v2/types/periods';
import { FormField } from '@/features/ux-kit/form-field';
import { labelOf } from '@/features/ux-kit/labels';
import { PlantTime } from '@/features/ux-kit/plant-time';
import { Quantity } from '@/features/ux-kit/quantity';
import type { FormStep } from '@/features/ux-kit/step-form';
import { FIELD_WIDTH } from '@/features/event-hub/components/field-width';
import { FormFacts, type FormFactItem } from '@/features/event-hub/components/form-facts';
import { StepSection } from '@/features/event-hub/components/step-section';
import { ADJUSTMENT_BASIS_LABELS, ADJUSTMENT_KIND_LABELS } from '../model/actuals-labels';
import { noProductReason, type AdjustmentFormValues, type ProductOption } from '../model/adjustment-form';
import type { PeriodFormStep } from '../model/form-steps';
import { AdjustmentCorrectionPart } from './adjustment-correction-part';
import { AdjustmentWindowPart } from './adjustment-window-part';
import type { AdjustmentFormState } from './use-adjustment-form';

/** The four steps (owner P02): Correction · Reason & evidence · Measurement window (optional) · Review. */
export const ADJUSTMENT_STEPS: ReadonlyArray<PeriodFormStep<keyof AdjustmentFormValues>> = [
  { key: 'correction', label: 'Correction', fields: ['sliceId', 'kind', 'quantity', 'basis'] },
  { key: 'reason', label: 'Reason & evidence', fields: ['reason', 'evidenceRef'] },
  { key: 'window', label: 'Measurement window', fields: ['windowFrom', 'windowTo'] },
  { key: 'review', label: 'Review', fields: [] },
];

export interface AdjustmentStepsInput {
  form: AdjustmentFormState;
  period: PeriodDetailView;
  options: readonly ProductOption[];
  timezone: string;
}

/** Step 2 "Reason & evidence": the reason as a note-wide field, the evidence with its example as placeholder. */
function ReasonPart({ form }: { form: AdjustmentFormState }) {
  const { values, errors, set } = form;
  return (
    <StepSection title="Reason & evidence" testId="adjustment-part-reason">
      <FormField id="adjReason" label="Reason" required error={errors.reason} className={`${FIELD_WIDTH.text} sm:w-full`}>
        <Textarea id="adjReason" rows={2} value={values.reason} onChange={(e) => set('reason', e.target.value)} />
      </FormField>
      <FormField id="adjEvidence" label="Evidence" required error={errors.evidenceRef} className={FIELD_WIDTH.wide}>
        <Input id="adjEvidence" placeholder="Ticket, report or sample number" value={values.evidenceRef} onChange={(e) => set('evidenceRef', e.target.value)} />
      </FormField>
    </StepSection>
  );
}

/** Step 4 "Review": the proposal once, as the form holds it (the window only when entered). */
function ReviewPart({ form, options, timezone, uom }: Omit<AdjustmentStepsInput, 'period'> & { uom: string | null }) {
  const { values } = form;
  const items: FormFactItem[] = [
    { term: 'Product', value: options.find((option) => option.value === values.sliceId)?.label ?? '—' },
    { term: 'Corrects', value: labelOf(ADJUSTMENT_KIND_LABELS, values.kind) },
    { term: 'Change', value: <Quantity value={values.quantity} uom={uom} /> },
    { term: 'Basis', value: labelOf(ADJUSTMENT_BASIS_LABELS, values.basis) },
    { term: 'Reason', value: values.reason.trim() || '—' },
    { term: 'Evidence', value: values.evidenceRef.trim() || '—' },
    ...(values.windowFrom && values.windowTo
      ? [
          { term: 'Measured from', value: <PlantTime iso={values.windowFrom} tz={timezone} short /> },
          { term: 'Measured to', value: <PlantTime iso={values.windowTo} tz={timezone} short /> },
        ]
      : []),
  ];
  return (
    <StepSection title="Review" testId="adjustment-part-review">
      <FormFacts items={items} testId="adjustment-review" />
    </StepSection>
  );
}

/** The adjustment form's steps; a period without a product closes Next and the save, saying why. */
export function adjustmentSteps({ form, period, options, timezone }: AdjustmentStepsInput): FormStep[] {
  const blocked = noProductReason(period.slices);
  const uom = period.slices.find((s) => s.id === form.values.sliceId)?.quantityUom ?? null;
  const content: Record<string, ReactNode> = {
    correction: <AdjustmentCorrectionPart form={form} options={options} uom={uom} />,
    reason: <ReasonPart form={form} />,
    window: <AdjustmentWindowPart form={form} timezone={timezone} />,
    review: <ReviewPart form={form} options={options} timezone={timezone} uom={uom} />,
  };
  return ADJUSTMENT_STEPS.map((step) => ({ key: step.key, label: step.label, content: content[step.key], blockedReason: step.key === 'correction' || step.key === 'review' ? blocked : null }));
}
