import { Input } from '@/features/ux-kit/controls/input';
import { Textarea } from '@/components/ui/textarea';
import type { PeriodDetailView } from '@/api/v2/types/periods';
import { DateTimeInput } from '@/features/ux-kit/date-inputs';
import { DecimalInput } from '@/features/ux-kit/decimal-input';
import { DISPOSITION_CLASS_LABELS, LOT_DISPOSITION_CLASSES } from '@/features/ux-kit/disposition-labels';
import { FormField } from '@/features/ux-kit/form-field';
import { FORM_SELECT_CLASS } from '@/features/ux-kit/form-part';
import { useProductNames } from '@/features/ux-kit/labels';
import { FIELD_WIDTH } from '@/features/event-hub/components/field-width';
import { StepSection } from '@/features/event-hub/components/step-section';
import { REMEASURED_LABEL } from '../model/disposition-help';
import { noProductReason, productOptions } from '../model/disposition-form';
import { RecoveryFields } from './recovery-fields';
import type { DispositionFormState } from './use-disposition-form';

export interface DispositionStepProps {
  form: DispositionFormState;
  period: PeriodDetailView;
  timezone: string;
  /** the chosen product's unit, said once in "Quantity (t)" */
  uom: string;
}

interface CheckFieldProps {
  id: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

const PRODUCT_REASON_ID = 'dispProduct-reason';

/** A box on its own line, so the fields around it keep their rows (dispatch ruling 6). */
function CheckField({ id, label, checked, onChange }: CheckFieldProps) {
  return (
    <label className="flex w-full items-center gap-2 text-sm" htmlFor={id}>
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

/** Each product of the period once (ruling 11); disabled with its reason on hover on a correction or without a product (owner P02: no hint under it). */
function ProductField({ form, slices }: { form: DispositionFormState; slices: PeriodDetailView['slices'] }) {
  const products = useProductNames();
  const options = productOptions(slices);
  const reason = form.values.supersedesId ? 'A correction keeps the product.' : noProductReason(slices);
  return (
    <>
      <FormField id="dispProduct" label="Product" required error={form.errors.productId} className={FIELD_WIDTH.select}>
        <select
          id="dispProduct"
          className={FORM_SELECT_CLASS}
          value={form.values.productId}
          disabled={reason !== null}
          title={reason ?? undefined}
          aria-describedby={reason ? PRODUCT_REASON_ID : undefined}
          onChange={(e) => form.set('productId', e.target.value)}
        >
          {options.map((s) => (
            <option key={s.id} value={s.productId}>
              {products.nameOf(s.productId)}
            </option>
          ))}
        </select>
      </FormField>
      {reason && (
        <span id={PRODUCT_REASON_ID} className="sr-only">
          {reason}
        </span>
      )}
    </>
  );
}

function ClassField({ form }: { form: DispositionFormState }) {
  return (
    <FormField id="dispClass" label="Disposition" required className={FIELD_WIDTH.wide}>
      <select id="dispClass" className={FORM_SELECT_CLASS} value={form.values.dispositionClass} onChange={(e) => form.set('dispositionClass', e.target.value)}>
        {LOT_DISPOSITION_CLASSES.map((value) => (
          <option key={value} value={value}>
            {DISPOSITION_CLASS_LABELS[value]}
          </option>
        ))}
      </select>
    </FormField>
  );
}

/** Step 1 "Lot": Product · Lot number; Recovered from rework; Disposition or Recovers · Quantity; Reprocessed… on a recovery. */
export function LotStep({ form, period, uom }: Omit<DispositionStepProps, 'timezone'>) {
  const { values, errors, set } = form;
  return (
    <StepSection title="Lot" testId="disposition-part-lot">
      <ProductField form={form} slices={period.slices} />
      <FormField id="dispLot" label="Lot number" required error={errors.lotCode} className={FIELD_WIDTH.select}>
        <Input id="dispLot" value={values.lotCode} maxLength={64} onChange={(e) => set('lotCode', e.target.value)} />
      </FormField>
      <CheckField id="dispRecovery" label="Recovered from rework" checked={values.recovery} onChange={(v) => set('recovery', v)} />
      {values.recovery ? <RecoveryFields unitId={period.unitId} before={period.utcEnd} form={form} /> : <ClassField form={form} />}
      <FormField id="dispQuantity" label={`Quantity (${uom})`} required error={errors.quantity} className={FIELD_WIDTH.short}>
        <DecimalInput id="dispQuantity" value={values.quantity} onChange={(v) => set('quantity', v)} />
      </FormField>
      {values.recovery && <CheckField id="dispRemeasured" label={REMEASURED_LABEL} checked={values.remeasured} onChange={(v) => set('remeasured', v)} />}
    </StepSection>
  );
}

/** Step 2 "Production interval": the pair side by side in every mode, from the calendar, on the plant clock (ruling 6). */
export function IntervalStep({ form, timezone }: Pick<DispositionStepProps, 'form' | 'timezone'>) {
  const { values, errors, set } = form;
  return (
    <StepSection title="Production interval" testId="disposition-part-interval">
      <DateTimeInput label="Produced from" required compact value={values.productionStart} timeZone={timezone} error={errors.productionStart ?? null} onChange={(v) => set('productionStart', v)} />
      <DateTimeInput label="Produced to" required compact value={values.productionEnd} timeZone={timezone} error={errors.productionEnd ?? null} onChange={(v) => set('productionEnd', v)} />
    </StepSection>
  );
}

/** Step 3 "Evidence" (optional, said once beside the title): Lab released · Evidence (its example as placeholder); Note. */
export function EvidenceStep({ form, timezone }: Pick<DispositionStepProps, 'form' | 'timezone'>) {
  const { values, set } = form;
  return (
    <StepSection title="Evidence" aside="optional" testId="disposition-part-evidence">
      <DateTimeInput label="Lab released" compact value={values.labReleasedAt} timeZone={timezone} onChange={(v) => set('labReleasedAt', v)} />
      <FormField id="dispEvidence" label="Evidence" className={FIELD_WIDTH.wide}>
        <Input id="dispEvidence" placeholder="Lab certificate or sample number" value={values.evidenceRef} onChange={(e) => set('evidenceRef', e.target.value)} />
      </FormField>
      <FormField id="dispReason" label="Note" className={`${FIELD_WIDTH.text} sm:w-full`}>
        <Textarea id="dispReason" rows={2} value={values.reason} onChange={(e) => set('reason', e.target.value)} />
      </FormField>
    </StepSection>
  );
}
