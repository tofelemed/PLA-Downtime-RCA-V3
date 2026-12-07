import {
  onlyReported,
  REPORTING_CURRENCY,
} from '../../domain/valuation/reporting-currency';
import { ReviewedValuation } from '../../reconciliation/reviewed-valuation';
import { NO_VALUE, plantMoney } from './plant-format';
import { DigitSystem } from '../../tenant/tenant-display-settings';

const NOT_VALUED = 'Not valued';

/**
 * The slice's USD loss value in the default view of the approved valuation. A snapshot approved before USD
 * only may list IRR first; only its USD total is printed (D-P2-6), nothing is converted; one listing IRR only
 * prints "Not valued".
 */
export function sliceValue(
  valuation: ReviewedValuation | undefined,
  sliceId: string,
  digits: DigitSystem,
): string {
  if (!valuation) return NOT_VALUED;
  const stored = valuation.slices.filter(
    (s) => s.sliceId === sliceId && s.view === valuation.defaultView,
  );
  const [total] = onlyReported(stored);
  // an IRR-only snapshot approved before USD only is not valued (the CSV: unvalued, not_valued)
  if (!total) return stored.length > 0 ? NOT_VALUED : NO_VALUE;
  if (total.amount === null || total.status === 'unvalued') return NOT_VALUED;
  const text = plantMoney(total.amount, REPORTING_CURRENCY, digits);
  return total.status === 'valued' ? text : `${text} (partly valued)`;
}

/** A loss line's USD value (candidate or own line) in the default view. */
export function lineValue(
  valuation: ReviewedValuation | undefined,
  line: { source: 'candidate' | 'line'; id: string },
  digits: DigitSystem,
): string {
  if (!valuation) return NOT_VALUED;
  const view = valuation.lines
    .find((l) => l.source === line.source && l.id === line.id)
    ?.views.find((v) => v.view === valuation.defaultView);
  const [amount] = onlyReported(view?.amounts ?? []);
  if (!amount || amount.amount === null) return NOT_VALUED;
  return plantMoney(amount.amount, REPORTING_CURRENCY, digits);
}
