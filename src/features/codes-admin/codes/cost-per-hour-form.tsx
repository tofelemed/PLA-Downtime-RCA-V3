import { useState } from 'react';
import { useCreateValuationRate } from '@/api/v2/queries/profile-commands';
import { Button } from '@/features/ux-kit/controls/button';
import { DateTimeInput } from '@/features/ux-kit/date-inputs';
import { DecimalInput } from '@/features/ux-kit/decimal-input';
import { FormField } from '@/features/ux-kit/form-field';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { useCodesSaveFeedback } from '../hooks/use-codes-save-feedback';
import { REPORTING_CURRENCY } from '@/features/ux-kit/format/money-format';
import { hourlyRateBody, hourlyRateErrors, type CostPerHourErrors, type CostPerHourValues } from './cost-per-hour-model';

/**
 * A new cost per hour of a cost code (6.5 c1, decision 23): a draft valuation rate the cost code owns, in USD per
 * hour, that a second person approves before it values any loss. Refusals show at the top; a save closes the form.
 */
export function CostPerHourForm({ impactCodeId, onDone }: { impactCodeId: string; onDone: () => void }) {
  const { timezone } = usePlantTimezone();
  const [values, setValues] = useState<CostPerHourValues>({ value: null, effectiveFrom: null });
  const [errors, setErrors] = useState<CostPerHourErrors>({});
  const create = useCreateValuationRate();
  const feedback = useCodesSaveFeedback();
  const save = async () => {
    const found = hourlyRateErrors(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const saved = await feedback.run(() => create.submit(hourlyRateBody(impactCodeId, values)), 'Cost per hour sent for approval').catch(() => null);
    if (saved) onDone();
  };
  return (
    <div className="space-y-3" data-testid="cost-per-hour-form">
      {feedback.alert}
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField id="cost-per-hour-value" label={`Cost per hour (${REPORTING_CURRENCY}/h)`} required error={errors.value}>
          <DecimalInput id="cost-per-hour-value" value={values.value} onChange={(value) => setValues((prev) => ({ ...prev, value }))} />
        </FormField>
        <DateTimeInput
          label="Effective from"
          required
          value={values.effectiveFrom}
          timeZone={timezone}
          error={errors.effectiveFrom ?? null}
          onChange={(effectiveFrom) => setValues((prev) => ({ ...prev, effectiveFrom }))}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button size="sm" onClick={() => void save()} disabled={create.isPending} data-testid="cost-per-hour-save">
          Send for approval
        </Button>
      </div>
    </div>
  );
}
