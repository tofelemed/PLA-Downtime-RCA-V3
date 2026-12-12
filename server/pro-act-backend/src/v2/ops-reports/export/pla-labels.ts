/**
 * The words the Reports page shows for the PLA report states (`src/features/ux-kit/labels`,
 * `plan-dashboard/model/display.ts`), so an export reads like the page it was taken from.
 */
export const WORKFLOW_LABELS: Readonly<Record<string, string>> = {
  none: 'Not calculated',
  draft: 'Draft',
  in_review: 'In review',
  stale: 'In review (inputs changed)',
  approved: 'Approved',
};

export const RESIDUAL_LABELS: Readonly<Record<string, string>> = {
  not_computable: 'Not computable',
  balanced: 'Balanced',
  within_tolerance: 'Within tolerance',
  unaccounted: 'Unaccounted',
  over_accounted: 'Over-accounted',
  overproduction: 'Overproduction',
  conflict: 'Conflict (loss on overproduction)',
};

export const COMPONENT_LABELS: Readonly<Record<string, string>> = {
  lost_contribution: 'Lost contribution (sales forgone)',
  variable_cost: 'Variable cost already spent (scrap)',
  salvage: 'Salvage recovered (scrap)',
  disposal: 'Disposal / handling',
  price_difference: 'Downgrade price difference',
  rework_cost: 'Rework cost',
  yield_loss_contribution: 'Yield loss · lost contribution',
  yield_loss_variable_cost: 'Yield loss · variable cost',
  yield_loss_salvage: 'Yield loss · salvage',
  yield_loss_disposal: 'Yield loss · disposal',
  displaced_contribution: 'Displaced output at a sold-out unit',
  not_broken_down: 'Not broken down (valued before the breakdown existed)',
  unvalued: 'Not valued',
};

const VALUATION_REASON_LABELS: Readonly<Record<string, string>> = {
  policy_unapproved: 'Valuation policy not approved by finance',
  currency_not_usd: 'Priced in a currency other than USD',
  rate_missing: 'No approved valuation rate',
  uom_mismatch: 'Rate unit differs from the loss unit',
  demand_status_missing:
    'No approved demand status for the product (lost sale unknown)',
  disposition_missing:
    'Quality loss has no disposition (scrap, downgrade, rework)',
  variable_cost_missing:
    'No approved variable cost for scrap or rework yield loss',
  downgrade_price_difference_missing: 'No approved downgrade price difference',
  rework_cost_missing: 'No approved rework cost',
  planned_rate_missing:
    'No approved planning rate to turn recorded rework time into displaced output',
  hours_unverified: 'Manual downtime without evidenced event hours',
  reversed_line_unvalued:
    'The reversed line has no approved value (a reversal is never re-priced)',
  reversed_line_currency_missing:
    'The reversed line was not valued in this currency at its approval',
};

/** `snake_case` → "Snake case" for a key without a label. */
export function humanize(key: string): string {
  const words = key.replace(/_/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export const labelOf = (
  labels: Readonly<Record<string, string>>,
  key: string,
): string => labels[key] ?? humanize(key);

const VALUE_STATUS_LABELS: Readonly<Record<string, string>> = {
  mixed: 'Partly valued',
  unvalued: 'Not valued',
};

/** A value's status and the reasons it is missing, as the page's notes write them ("partly valued · …"). */
export function valuationNotes(value: {
  status: string;
  reasons: readonly string[];
}): string {
  const status = VALUE_STATUS_LABELS[value.status] ?? null;
  const reasons = value.reasons.map((r) => labelOf(VALUATION_REASON_LABELS, r));
  return [status, ...new Set(reasons)].filter(Boolean).join(' · ');
}
