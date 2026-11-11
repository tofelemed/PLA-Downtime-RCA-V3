/** What each PLA page can show: one URL parameter per page (`breakdown`, `series`, `inspection`, `valuation`), first option = default. */
export interface ViewMode {
  value: string;
  label: string;
}

export const BREAKDOWN_MODES: readonly ViewMode[] = [
  { value: 'tree', label: 'Loss tree' },
  { value: 'opportunities', label: 'Top opportunities' },
  { value: 'repeat-causes', label: 'Repeat causes' },
  { value: 'loss-events', label: 'Loss events' },
];

export const SERIES_MODES: readonly ViewMode[] = [
  { value: 'oee', label: 'OEE over time' },
  { value: 'residual', label: 'Unaccounted over time' },
  { value: 'units', label: 'OEE by unit' },
  { value: 'products', label: 'OEE by product' },
];

export const INSPECTION_MODES: readonly ViewMode[] = [
  { value: 'status', label: 'Reconciliation status' },
  { value: 'quality', label: 'Actuals quality coverage' },
];

export const VALUATION_MODES: readonly ViewMode[] = [
  { value: 'margin', label: 'Contribution margin' },
  { value: 'standard_cost', label: 'Standard cost' },
  { value: 'operational_cost', label: 'Operational cost' },
  { value: 'economic_impact', label: 'Economic impact components' },
];

/** The OEE policies a trend can show, named without "Operational" or "(ISO 22400)" (owner, 24 Oct 2026). */
export const TREND_POLICY_LABELS = { operational: 'OEE', reconciled: 'Reconciled PLA OEE' } as const;

/** The Trends views a plant gets: a declared plant has no capacity ledger, so no OEE view (page 4 ruling 2, as the OEE tab). */
export function trendViewsFor(isDeclared: boolean): ViewMode[] {
  return isDeclared ? SERIES_MODES.filter((mode) => mode.value === 'residual') : [...SERIES_MODES];
}

/** The view a page shows: the asked one when it is offered, else the first (an unknown or hidden view falls back). */
export function resolveView(options: readonly ViewMode[], asked: string | null): string {
  return options.find((option) => option.value === asked)?.value ?? options[0].value;
}

/** The view after the current one (`null` or unknown = the first), for the foot strip; null after the last. */
export function nextViewMode<T extends ViewMode>(options: readonly T[], current: string | null): T | null {
  const index = Math.max(0, options.findIndex((option) => option.value === current));
  return options[index + 1] ?? null;
}

/** The page's URL with one view chosen, the rest of the scope kept. */
export function viewHref(location: { pathname: string; search: string }, param: string, value: string, first: string): string {
  const params = new URLSearchParams(location.search);
  if (value === first) params.delete(param);
  else params.set(param, value);
  const search = params.toString();
  return search ? `${location.pathname}?${search}` : location.pathname;
}
