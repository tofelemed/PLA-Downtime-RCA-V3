import { Dec, formatDec } from '../actuals/decimal';
import { provisionalMark } from './currency-amounts';
import { onlyReported } from './reporting-currency';
import {
  EconomicComponent,
  LineValuation,
  LineViewValuation,
  ValuationPolicySnapshot,
  ValuationView,
} from './valuation.types';

/** How amounts are rounded (VAL03): stored with 8 decimals, rounded to currency minor units only when shown. */
export const ROUNDING_POLICY = 'stored_8dp_presentation_minor_units';

export interface StoredComponent {
  rateVersionId: string;
  rateVersion: number;
  from: string;
  to: string;
  currency: string;
  unitValue: string;
  quantity: string | null;
  seconds: string | null;
  amount: string;
  /** economic view only (SME V2) */
  component?: EconomicComponent;
}

export interface StoredAmount {
  currency: string;
  amount: string | null;
  reason: string | null;
  fxRateIds: string[];
  native: boolean;
  /** stored history only (SME V7, before valuation 2.9.0): converted with a provisional FX rate */
  provisional?: true;
}

export interface StoredView {
  view: ValuationView;
  status: 'valued' | 'unvalued';
  reason: string | null;
  components: StoredComponent[];
  amounts: StoredAmount[];
  /** economic view only (SME V3 / V2): demand status applied, assumptions shown with the value */
  demandStatusId?: string;
  notes?: string[];
  /** economic view only (owner D30): why a valued view is exactly zero */
  zeroReason?: string;
}

/**
 * `loss_lines.valuation` (VAL03 snapshot): policy, valuation date, rates, amounts, rounding. Snapshots stored before
 * valuation 2.9.0 may also list IRR amounts; readers take them through `loadLineValuation` / `reportedLineValuation`.
 */
export interface StoredLineValuation {
  engineVersion: string;
  policyId: string | null;
  policyVersion: number | null;
  valuationDate: string;
  seconds: string | null;
  roundingPolicy: string;
  views: StoredView[];
}

const str = (value: Dec | null) => (value === null ? null : formatDec(value));
const dec = (value: string | null) => (value === null ? null : new Dec(value));

export function storeView(view: LineViewValuation): StoredView {
  return {
    view: view.view,
    status: view.status,
    reason: view.reason,
    components: view.components.map((c) => ({
      rateVersionId: c.rateVersionId,
      rateVersion: c.rateVersion,
      from: c.from.toISOString(),
      to: c.to.toISOString(),
      currency: c.currency,
      unitValue: formatDec(new Dec(c.unitValue)),
      quantity: str(c.quantity),
      seconds: str(c.seconds),
      amount: formatDec(c.amount),
      ...(c.component ? { component: c.component } : {}),
    })),
    amounts: view.amounts.map((a) => ({
      currency: a.currency,
      amount: str(a.amount),
      reason: a.reason,
      fxRateIds: a.fxRateIds,
      native: a.native,
      ...provisionalMark(a.provisional === true),
    })),
    ...extrasOf(view),
  };
}

/** Economic-view fields, written only when present so older snapshots keep their exact shape. */
function extrasOf(
  view: Pick<LineViewValuation, 'demandStatusId' | 'notes' | 'zeroReason'>,
): Pick<StoredView, 'demandStatusId' | 'notes' | 'zeroReason'> {
  return {
    ...(view.demandStatusId ? { demandStatusId: view.demandStatusId } : {}),
    ...(view.notes ? { notes: [...view.notes] } : {}),
    ...(view.zeroReason ? { zeroReason: view.zeroReason } : {}),
  };
}

export function storeLineValuation(
  valuation: LineValuation,
  policy: ValuationPolicySnapshot,
  engineVersion: string,
): StoredLineValuation {
  return {
    engineVersion,
    policyId: policy.id,
    policyVersion: policy.version,
    valuationDate: valuation.valuationDate.toISOString(),
    seconds: str(valuation.seconds),
    roundingPolicy: ROUNDING_POLICY,
    views: valuation.views.map(storeView),
  };
}

function loadView(view: StoredView): LineViewValuation {
  return {
    view: view.view,
    status: view.status,
    reason: view.reason,
    components: view.components.map((c) => ({
      rateVersionId: c.rateVersionId,
      rateVersion: c.rateVersion,
      from: new Date(c.from),
      to: new Date(c.to),
      currency: c.currency,
      unitValue: c.unitValue,
      quantity: dec(c.quantity),
      seconds: dec(c.seconds),
      amount: new Dec(c.amount),
      ...(c.component ? { component: c.component } : {}),
    })),
    amounts: onlyReported(view.amounts).map((a) => ({
      currency: a.currency,
      amount: dec(a.amount),
      reason: a.reason,
      fxRateIds: a.fxRateIds,
      native: a.native,
      ...provisionalMark(a.provisional === true),
    })),
    ...extrasOf(view),
  };
}

/**
 * Reads a stored snapshot back (null for lines of runs before plan 2.6 or of an unexpected shape), in USD only
 * (D-P2-6): each view keeps its USD amounts in their stored order, as `runValuationContext` keeps the policy's
 * currencies, so `amounts[i]` stays paired with `policy.currencies[i]` (review focus 1).
 */
export function loadLineValuation(stored: unknown): LineValuation | null {
  if (typeof stored !== 'object' || stored === null) return null;
  const value = stored as Partial<StoredLineValuation>;
  if (!Array.isArray(value.views) || typeof value.valuationDate !== 'string')
    return null;
  return {
    valuationDate: new Date(value.valuationDate),
    seconds: dec(value.seconds ?? null),
    views: value.views.map(loadView),
  };
}

/** A stored snapshot as the API shows it (D-P2-6): every view's amounts in USD only, every other field as stored. */
export function reportedLineValuation(
  stored: StoredLineValuation | null,
): StoredLineValuation | null {
  if (!stored || !Array.isArray(stored.views)) return stored;
  return {
    ...stored,
    views: stored.views.map((view) => ({
      ...view,
      amounts: onlyReported(view.amounts),
    })),
  };
}
