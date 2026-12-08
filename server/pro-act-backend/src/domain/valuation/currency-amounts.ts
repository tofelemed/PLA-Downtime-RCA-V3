import { Dec } from '../actuals/decimal';
import { convert } from './fx';
import {
  CurrencyAmount,
  LineViewValuation,
  ValuationComponent,
  ValuationContext,
  ValuationView,
} from './valuation.types';

/**
 * The line in one reporting currency: Σ components priced in it. USD only (owner decision 9): nothing is converted, so
 * a component priced in another currency leaves the amount null with its reason (`currency_not_usd`).
 */
export function inCurrency(
  components: readonly ValuationComponent[],
  currency: string,
): CurrencyAmount {
  let total = new Dec(0);
  for (const c of components) {
    const converted = convert(c.amount, { from: c.currency, to: currency });
    if (converted.amount === null) {
      return { currency, amount: null, reason: converted.reason };
    }
    total = total.plus(converted.amount);
  }
  return { currency, amount: total, reason: null };
}

/** A view that cannot be valued: the reason in every currency, amounts null (never a zero). */
export function unvaluedView(
  view: ValuationView,
  reason: string,
  currencies: readonly string[],
): LineViewValuation {
  return {
    view,
    status: 'unvalued',
    reason,
    components: [],
    amounts: currencies.map((currency) => ({ currency, amount: null, reason })),
  };
}

/** A valued view: its components in every reporting currency of the policy. */
export function valuedView(
  view: ValuationView,
  components: ValuationComponent[],
  context: ValuationContext,
): LineViewValuation {
  return {
    view,
    status: 'valued',
    reason: null,
    components,
    amounts: context.policy.currencies.map((c) => inCurrency(components, c)),
  };
}
