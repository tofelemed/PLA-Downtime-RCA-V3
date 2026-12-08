import { Dec, formatDec } from '../domain/actuals/decimal';
import { RevisionState } from './revision-state';
import { reviewedValuation, ReviewedValueTotal } from './reviewed-valuation';

/** The period's loss value in one currency of the policy's default view (sum of its slices). */
export interface ProposalValue {
  currency: string;
  /** null when a slice is not (fully) valued in this currency */
  amount: string | null;
  status: 'valued' | 'unvalued' | 'mixed';
}

/** One view's loss value in one currency (sum of that view's slices). */
export interface ProposalViewValue extends ProposalValue {
  view: string;
}

/** Approved loss value of a change proposal's "before" side: default view, one entry per currency. */
export interface ProposalValues {
  view: string;
  policyVersion: number | null;
  amounts: ProposalValue[];
  /**
   * Ruling 8 Dec (money-only restatement): every view's loss value per currency (view, then currency order), so a
   * change in a view other than the default (a retired cost per hour) is a restatement too. Absent on proposals
   * written before the ruling.
   */
  views?: ProposalViewValue[];
}

/** One slice total, as the reviewed content holds it (decimal string amount). */
type ValueTotal = Pick<
  ReviewedValueTotal,
  'view' | 'currency' | 'amount' | 'status'
>;

function statusOf(totals: readonly ValueTotal[]): ProposalValue['status'] {
  if (totals.every((t) => t.status === 'valued')) return 'valued';
  if (totals.every((t) => t.status === 'unvalued')) return 'unvalued';
  return 'mixed';
}

function amountOf(totals: readonly ValueTotal[]): string | null {
  if (totals.some((t) => t.amount === null)) return null;
  return formatDec(
    totals.reduce((sum, t) => sum.add(new Dec(t.amount ?? '0')), new Dec(0)),
  );
}

/**
 * The approved revision's loss value in the default view of its frozen valuation, per currency — the same
 * reconciled totals its approval snapshot holds (`reviewedValuation`), added over the slices. Empty for
 * runs without a valuation context (before plan 2.6).
 */
export function approvedValuesPart(state: RevisionState): {
  values?: ProposalValues;
} {
  const valuation = reviewedValuation(state);
  if (!valuation) return {};
  return {
    values: valuesOf(
      {
        view: valuation.defaultView,
        policyVersion: valuation.policyVersion,
        currencies: valuation.currencies,
      },
      valuation.slices,
    ),
  };
}

function valueIn(
  totals: readonly ValueTotal[],
  currency: string,
): ProposalValue {
  const shown = totals.filter((t) => t.currency === currency);
  return { currency, amount: amountOf(shown), status: statusOf(shown) };
}

/**
 * The loss value per currency of a policy's default view, and of every view, from the slice totals of all views
 * (both proposal sides).
 */
export function valuesOf(
  policy: { view: string; policyVersion: number | null; currencies: string[] },
  totals: readonly ValueTotal[],
): ProposalValues {
  const ofView = (view: string) => totals.filter((t) => t.view === view);
  const views = [...new Set(totals.map((t) => t.view))].sort();
  return {
    view: policy.view,
    policyVersion: policy.policyVersion,
    amounts: policy.currencies.map((c) => valueIn(ofView(policy.view), c)),
    views: views.flatMap((view) =>
      policy.currencies.map((c) => ({ view, ...valueIn(ofView(view), c) })),
    ),
  };
}
