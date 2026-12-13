import type { ReactNode } from 'react';
import { useLotDispositions } from '@/api/v2/queries/lot-dispositions';
import type { PeriodDetailView } from '@/api/v2/types/periods';
import { DISPOSITION_CLASS_LABELS } from '@/features/ux-kit/disposition-labels';
import { labelOf, useProductNames } from '@/features/ux-kit/labels';
import { PlantTime } from '@/features/ux-kit/plant-time';
import { Quantity } from '@/features/ux-kit/quantity';
import type { FormStep } from '@/features/ux-kit/step-form';
import { FormFacts, type FormFactItem } from '@/features/event-hub/components/form-facts';
import { StepSection } from '@/features/event-hub/components/step-section';
import { REMEASURED_LABEL } from '../model/disposition-help';
import { noProductReason, type DispositionFormValues } from '../model/disposition-form';
import type { PeriodFormStep } from '../model/form-steps';
import { EvidenceStep, IntervalStep, LotStep, type DispositionStepProps } from './disposition-fields';

/** The four steps (owner P02): Lot · Production interval · Evidence (optional) · Review. */
export const DISPOSITION_STEPS: ReadonlyArray<PeriodFormStep<keyof DispositionFormValues>> = [
  { key: 'lot', label: 'Lot', fields: ['productId', 'lotCode', 'dispositionClass', 'quantity', 'recovery', 'recoveryOfId', 'remeasured'] },
  { key: 'interval', label: 'Production interval', fields: ['productionStart', 'productionEnd'] },
  { key: 'evidence', label: 'Evidence', fields: ['labReleasedAt', 'evidenceRef', 'reason'] },
  { key: 'review', label: 'Review', fields: [] },
];

/** The recovered disposition's lot, from the same approved list the Recovers choice reads (cached). */
function useRecoveredLot(period: PeriodDetailView, values: DispositionFormValues): string {
  const sources = useLotDispositions(values.recovery ? { unitId: period.unitId, to: period.utcEnd, state: 'approved' } : null);
  return sources.data?.items.find((d) => d.id === values.recoveryOfId)?.lotCode ?? '—';
}

const at = (iso: string | null, timezone: string): ReactNode => (iso ? <PlantTime iso={iso} tz={timezone} short /> : '—');

/** Step 4 "Review": the record once, as the form holds it (the optional evidence only when entered). */
function ReviewPart({ form, period, timezone, uom }: DispositionStepProps) {
  const { values } = form;
  const products = useProductNames();
  const recovered = useRecoveredLot(period, values);
  const kind: FormFactItem[] = values.recovery
    ? [{ term: 'Recovers', value: recovered }, { term: 'Reprocessed', value: values.remeasured ? REMEASURED_LABEL : 'No' }]
    : [{ term: 'Disposition', value: labelOf(DISPOSITION_CLASS_LABELS, values.dispositionClass) }];
  const optional: FormFactItem[] = [
    ...(values.labReleasedAt ? [{ term: 'Lab released', value: at(values.labReleasedAt, timezone) }] : []),
    ...(values.evidenceRef.trim() ? [{ term: 'Evidence', value: values.evidenceRef.trim() }] : []),
    ...(values.reason.trim() ? [{ term: 'Note', value: values.reason.trim() }] : []),
  ];
  const items: FormFactItem[] = [
    { term: 'Product', value: products.nameOf(values.productId) },
    { term: 'Lot number', value: values.lotCode.trim() || '—' },
    ...kind,
    { term: 'Quantity', value: <Quantity value={values.quantity} uom={uom} /> },
    { term: 'Produced from', value: at(values.productionStart, timezone) },
    { term: 'Produced to', value: at(values.productionEnd, timezone) },
    ...optional,
  ];
  return (
    <StepSection title="Review" testId="disposition-part-review">
      <FormFacts items={items} testId="disposition-review" />
    </StepSection>
  );
}

/** The disposition form's steps; a period without a product closes Next on the lot and the save, saying why. */
export function dispositionSteps(input: DispositionStepProps): FormStep[] {
  const blocked = noProductReason(input.period.slices);
  const content: Record<string, ReactNode> = {
    lot: <LotStep form={input.form} period={input.period} uom={input.uom} />,
    interval: <IntervalStep form={input.form} timezone={input.timezone} />,
    evidence: <EvidenceStep form={input.form} timezone={input.timezone} />,
    review: <ReviewPart {...input} />,
  };
  return DISPOSITION_STEPS.map((step) => ({ key: step.key, label: step.label, content: content[step.key], blockedReason: step.key === 'lot' || step.key === 'review' ? blocked : null }));
}
