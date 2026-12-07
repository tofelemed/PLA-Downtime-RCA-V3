import type { CapacityGapQuery, CapacityGapReason, CapacityGapRowView, CapacityGapStepView, CapacityKindView } from '@/api/v2/types/capacity-gap';
import type { RateKind } from '@/api/v2/types/profiles';
import { type DateDisplayOptions, formatShortDateTime } from '@/lib/dates';
import { RATE_KIND_LABELS } from '@/features/ux-kit/labels';
import { operatingModeLabel } from '@/features/plans-profiles-calendars/model/plan-labels';

/** The capability chain whose steps the server reports gaps for, then the imported references. */
export const CHAIN_KINDS = ['nameplate', 'demonstrated', 'sustained', 'planning'] as const satisfies readonly RateKind[];
export const REFERENCE_KINDS = ['budget', 'forecast'] as const satisfies readonly RateKind[];

/** D-T1 (guide, SME Q16): what each stored kind means; the "Figures" part of the card's help (page 8 ruling 8). */
export const KIND_DEFINITIONS: Readonly<Record<RateKind, string>> = {
  nameplate: 'Design reference of the unit.',
  demonstrated: 'Proven achievable rate.',
  sustained: 'Approved sustainable capability. The capacity ledger counts this rate over scheduled time (“Sustained capacity” on the Overview), and OEE measures performance against it.',
  planning: 'Time-specific planned rate, used by the plan ledger: a plan splits its target over shift time at this rate.',
  budget: 'Imported budget reference.',
  forecast: 'Imported forecast reference.',
};

export const NOT_SET = 'not set';

/** A step or ratio without a figure (ruling 16): "—" when a kind is not set (its own cell says so), else why. */
const DERIVED_REASON_TEXT: Readonly<Record<CapacityGapReason, string>> = {
  not_set: '—',
  uom_mismatch: 'different units (not converted)',
  timebase_mismatch: 'different timebases (not converted)',
  zero_base: 'zero base',
};

export const kindLabel = (kind: RateKind) => RATE_KIND_LABELS[kind];

/** `t/h`, the profile page's format (ruling 13); null when the kind is not set. */
export function rateUnit(view: CapacityKindView): string | null {
  if (view.value === null || !view.uom || !view.timebase) return null;
  return `${view.uom}/${view.timebase}`;
}

/** A step is a rate of its upper kind (ruling 14): the unit comes from the row, never computed. */
export function stepUnit(row: CapacityGapRowView, step: CapacityGapStepView): string | null {
  return rateUnit(row.rates[step.upper]);
}

export function derivedReasonText(reason: CapacityGapReason | null): string {
  return reason ? DERIVED_REASON_TEXT[reason] : DERIVED_REASON_TEXT.not_set;
}

/** The product, and its operating mode by label when it is not the normal one (ruling 12). */
export function productLabel(row: Pick<CapacityGapRowView, 'productName' | 'operatingMode'>): string {
  return row.operatingMode === 'normal' ? row.productName : `${row.productName} (${operatingModeLabel(row.operatingMode)})`;
}

/** The Unit column is constant while the scope holds one unit: one ticked, or a plant with one unit (ruling 10). */
export function showUnitColumn(unitIds: readonly string[], unitCount: number): boolean {
  return unitIds.length !== 1 && unitCount !== 1;
}

/**
 * The kinds no row shown has a rate for, in chain order then the references (UI review 8.1, X6): they fold into one
 * note above the table, and their columns and the steps and ratios that need them drop out until a row has one.
 */
export function unsetKinds(rows: readonly CapacityGapRowView[]): RateKind[] {
  if (rows.length === 0) return [];
  return [...CHAIN_KINDS, ...REFERENCE_KINDS].filter((kind) => rows.every((row) => row.rates[kind].value === null));
}

/** The card header's basis line (ruling 6, UI review 8.4): the instant the rates were read, on the plant clock, with the year. */
export function inForceText(at: string, opts: DateDisplayOptions): string {
  return `Approved rates in force at ${formatShortDateTime(at, opts, true)}`;
}

/** A step or ratio heading broken after its sign (ruling 22); `label` is the column's accessible name. */
export interface StepHeading {
  index: number;
  upper: RateKind;
  lower: RateKind;
  lines: readonly [string, string];
  /** the whole the share under each step is a percentage of (ruling 14) */
  whole: string;
  label: string;
}

export interface RatioHeading {
  numerator: RateKind;
  denominator: RateKind;
  lines: readonly [string, string];
  label: string;
}

export const STEP_HEADINGS: readonly StepHeading[] = CHAIN_KINDS.slice(0, -1).map((upper, index) => {
  const lower = CHAIN_KINDS[index + 1];
  return { index, upper, lower, lines: [`${kindLabel(upper)} −`, kindLabel(lower)], whole: `% of ${kindLabel(upper)}`, label: `${kindLabel(upper)} − ${kindLabel(lower)}` };
});

const RATIO_PAIRS: readonly (readonly [RateKind, RateKind])[] = [
  ['sustained', 'nameplate'],
  ['planning', 'sustained'],
];

export const RATIO_HEADINGS: readonly RatioHeading[] = RATIO_PAIRS.map(([numerator, denominator]) => ({
  numerator,
  denominator,
  lines: [`${kindLabel(numerator)} ÷`, kindLabel(denominator)],
  label: `${kindLabel(numerator)} ÷ ${kindLabel(denominator)}`,
}));

/** The page's own filters, from the URL (`products=a,b`, `asOf=YYYY-MM-DD`). */
export interface CapacityGapFilters {
  productIds: string[];
  /** plant date; '' = now */
  asOf: string;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function parseCapacityFilters(params: URLSearchParams): CapacityGapFilters {
  const asOf = params.get('asOf') ?? '';
  return {
    productIds: (params.get('products') ?? '').split(',').filter(Boolean).sort(),
    asOf: ISO_DATE.test(asOf) ? asOf : '',
  };
}

/**
 * The request: rates in force at `at`, the server's start of the chosen production day (`GET /v2/plant-clock`, Task
 * 1.8b; null = now), units and products. The page sends nothing while a chosen date's start is still loading.
 */
export function capacityGapQueryOf(unitIds: readonly string[], filters: CapacityGapFilters, at: string | null): CapacityGapQuery {
  const query: CapacityGapQuery = {};
  if (filters.asOf && at) query.at = at;
  if (unitIds.length > 0) query.unitIds = [...unitIds].sort();
  if (filters.productIds.length > 0) query.productIds = filters.productIds;
  return query;
}
