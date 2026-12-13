import { useState } from 'react';
import type { LossTreeView } from '@/api/v2/types/pla-analytics';
import { REPORTING_CURRENCY, usdOrNotValued } from '@/features/ux-kit/format/money-format';

export interface LossUnitChoice {
  /** the units (quantity) or currencies (value) the server totals come in; null = unknown unit / not valued */
  units: Array<string | null>;
  /** the one shown: the reader's choice, else US dollars, else the first */
  unit: string | null;
  choose: (unit: string | null) => void;
}

/**
 * The unit or currency a loss tree shows (units are never mixed, pla-sme invariant 13): a value view offers US dollars
 * and the not-valued lines only, never a legacy currency (owner decision 9).
 */
export function useLossUnit(data: LossTreeView | undefined): LossUnitChoice {
  const [chosen, choose] = useState<string | null | undefined>(undefined);
  const totals = !data ? [] : data.metric === 'qty' ? data.totals : usdOrNotValued(data.totals, (total) => total.unit);
  // US dollars first, then the server's order (the not-valued lines last on a value view)
  const units = totals.map((total) => total.unit).sort((a, b) => Number(b === REPORTING_CURRENCY) - Number(a === REPORTING_CURRENCY));
  const fallback = units.includes(REPORTING_CURRENCY) ? REPORTING_CURRENCY : (units[0] ?? null);
  const unit = chosen !== undefined && units.includes(chosen) ? chosen : fallback;
  return { units, unit, choose };
}
