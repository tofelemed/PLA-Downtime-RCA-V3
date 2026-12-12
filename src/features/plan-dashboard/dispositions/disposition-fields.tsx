import { Input } from '@/features/ux-kit/controls/input';
import { Textarea } from '@/components/ui/textarea';
import type { PeriodDetailView } from '@/api/v2/types/periods';
import { DateTimeInput } from '@/features/ux-kit/date-inputs';
import { DecimalInput } from '@/features/ux-kit/decimal-input';
import { DISPOSITION_CLASS_LABELS, LOT_DISPOSITION_CLASSES } from '@/features/ux-kit/disposition-labels';
import { FormField } from '@/features/ux-kit/form-field';
import { FORM_SELECT_CLASS, FormPart } from '@/features/ux-kit/form-part';
import { useProductNames } from '@/features/ux-kit/labels';
import { REMEASURED_LABEL } from '../model/disposition-help';
import { noProductReason, productOptions } from '../model/disposition-form';
import { RecoveryFields } from './recovery-fields';
import type { DispositionFormState } from './use-disposition-form';

export interface DispositionFieldsProps {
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

/** A box on its own line across both columns, so the rows of fields around it stay aligned (dispatch ruling 6). */
function CheckField({ id, label, checked, onChange }: CheckFieldProps) {
  return (
    <label className="flex items-center gap-2 text-sm sm:col-span-2" htmlFor={id}>
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

/** Each product of the period once (ruling 11); disabled with its reason on a correction or without a product (ruling 9). */
function ProductField({ form, slices }: { form: DispositionFormState; slices: PeriodDetailView['slices'] }) {
  const products = useProductNames();
  const correction = Boolean(form.values.supersedesId);
  const options = productOptions(slices);
  return (
    <FormField id="dispProduct" label="Product" required error={form.errors.productId} hint={correction ? 'A correction keeps the product.' : noProductReason(slices)}>
      <select id="dispProduct" className={FORM_SELECT_CLASS} value={form.values.productId} disabled={correction || options.length === 0} onChange={(e) => form.set('productId', e.target.value)}>
        {options.map((s) => (
          <option key={s.id} value={s.productId}>
            {products.nameOf(s.productId)}
          </option>
        ))}
      </select>
    </FormField>
  );
}

function ClassField({ form }: { form: DispositionFormState }) {
  return (
    <FormField id="dispClass" label="Disposition" required>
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

/** "Lot": Product · Lot number; Recovered from rework; Disposition or Recovers · Quantity; Reprocessed… on a recovery. */
function LotPart({ form, period, uom }: Omit<DispositionFieldsProps, 'timezone'>) {
  const { values, errors, set } = form;
  return (
    <FormPart title="Lot">
      <ProductField form={form} slices={period.slices} />
      <FormField id="dispLot" label="Lot number" required error={errors.lotCode}>
        <Input id="dispLot" value={values.lotCode} maxLength={64} onChange={(e) => set('lotCode', e.target.value)} />
      </FormField>
      <CheckField id="dispRecovery" label="Recovered from rework" checked={values.recovery} onChange={(v) => set('recovery', v)} />
      {values.recovery ? <RecoveryFields unitId={period.unitId} before={period.utcEnd} form={form} /> : <ClassField form={form} />}
      <FormField id="dispQuantity" label={`Quantity (${uom})`} required error={errors.quantity}>
        <DecimalInput id="dispQuantity" value={values.quantity} onChange={(v) => set('quantity', v)} />
      </FormField>
      {values.recovery && <CheckField id="dispRemeasured" label={REMEASURED_LABEL} checked={values.remeasured} onChange={(v) => set('remeasured', v)} />}
    </FormPart>
  );
}

/** "Production interval": the pair on one row in every mode, on the plant clock (ruling 6). */
function IntervalPart({ form, timezone }: { form: DispositionFormState; timezone: string }) {
  const { values, errors, set } = form;
  return (
    <FormPart title="Production interval">
      <DateTimeInput label="Produced from" required value={values.productionStart} timeZone={timezone} error={errors.productionStart ?? null} onChange={(v) => set('productionStart', v)} />
      <DateTimeInput label="Produced to" required value={values.productionEnd} timeZone={timezone} error={errors.productionEnd ?? null} onChange={(v) => set('productionEnd', v)} />
    </FormPart>
  );
}

/** "Evidence (optional)": Lab released · Evidence (its example as placeholder); Note across both columns. */
function EvidencePart({ form, timezone }: { form: DispositionFormState; timezone: string }) {
  const { values, set } = form;
  return (
    <FormPart title="Evidence (optional)">
      <DateTimeInput label="Lab released" value={values.labReleasedAt} timeZone={timezone} onChange={(v) => set('labReleasedAt', v)} />
      <FormField id="dispEvidence" label="Evidence">
        <Input id="dispEvidence" placeholder="Lab certificate or sample number" value={values.evidenceRef} onChange={(e) => set('evidenceRef', e.target.value)} />
      </FormField>
      <FormField id="dispReason" label="Note" className="sm:col-span-2">
        <Textarea id="dispReason" rows={2} value={values.reason} onChange={(e) => set('reason', e.target.value)} />
      </FormField>
    </FormPart>
  );
}

/** The disposition form's three titled parts with two aligned columns (page 12 rulings 6–9). */
export function DispositionFields({ form, period, timezone, uom }: DispositionFieldsProps) {
  return (
    <div className="space-y-4">
      <LotPart form={form} period={period} uom={uom} />
      <IntervalPart form={form} timezone={timezone} />
      <EvidencePart form={form} timezone={timezone} />
    </div>
  );
}
