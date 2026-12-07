import type { ValuationRateCreateBody } from '@/api/v2/queries/profile-commands';

/** Money values are entered in USD only (owner decision 9): the currency is shown, not chosen. */
export const COST_PER_HOUR_CURRENCY = 'USD';

export interface CostPerHourValues {
  /** the decimal text the user entered (DecimalInput), or null */
  value: string | null;
  /** ISO UTC instant on the plant clock, or null */
  effectiveFrom: string | null;
}

export type CostPerHourErrors = Partial<Record<keyof CostPerHourValues, string>>;

/** What the client checks before sending; the server checks the rest (ownership, overlap, currency). */
export function costPerHourErrors(values: CostPerHourValues): CostPerHourErrors {
  const errors: CostPerHourErrors = {};
  if (!values.value) errors.value = 'Enter the cost per hour';
  else if (!(Number(values.value) > 0)) errors.value = 'Enter a cost above 0';
  if (!values.effectiveFrom) errors.effectiveFrom = 'Enter the start';
  return errors;
}

/** A draft valuation rate owned by the cost code (decision 23): basis cost_per_hour, per hour, open-ended. */
export function costPerHourBody(impactCodeId: string, values: CostPerHourValues): ValuationRateCreateBody {
  return {
    impactCodeId,
    basis: 'cost_per_hour',
    value: values.value as string,
    currency: COST_PER_HOUR_CURRENCY,
    perUom: 'h',
    effectiveFrom: values.effectiveFrom as string,
  };
}
