import type { LedgerKind, RevisionSelector } from '@/api/v2/types/period-overview';

export const PERIOD_SECTIONS = [
  { path: '', label: 'Reconciliation' },
  { path: 'actuals', label: 'Actuals & quality' },
  { path: 'review', label: 'Review & close' },
  { path: 'value', label: 'Value' },
  { path: 'history', label: 'History & exports' },
] as const;

export type PeriodSection = (typeof PERIOD_SECTIONS)[number]['path'];

/** A select of the band's second line. */
export type BandChoice = 'view' | 'ledger';

/**
 * The band's second line per section (UI review 10.7): only the selects that change what the tab shows. Reconciliation
 * and Value read the revision and the ledger; Review & close and History & exports the revision; Actuals & quality reads
 * the period itself, so its band is one line. The choices stay in the address for the next tab.
 */
export const BAND_CHOICES: Readonly<Record<PeriodSection, readonly BandChoice[]>> = {
  '': ['view', 'ledger'],
  actuals: [],
  review: ['view'],
  value: ['view', 'ledger'],
  history: ['view'],
};

/** The only section of a disposition writer without the analysis screens (an operator records dispositions there). */
export const QUALITY_ONLY_SECTION: PeriodSection = 'actuals';

/** The sections the user reaches: all of them with the analysis screens, otherwise Actuals & quality only. */
export function sectionsFor(canViewAnalysis: boolean) {
  return canViewAnalysis ? PERIOD_SECTIONS : PERIOD_SECTIONS.filter((section) => section.path === QUALITY_ONLY_SECTION);
}

export function isPeriodSection(value: string): value is PeriodSection {
  return PERIOD_SECTIONS.some((section) => section.path === value);
}

export function periodSelection(search: URLSearchParams): { view: RevisionSelector; ledger: LedgerKind } {
  return { view: search.get('view') === 'approved' ? 'approved' : 'current', ledger: search.get('ledger') === 'capacity' ? 'capacity' : 'plan' };
}

/** Preserve unrelated context, including deep-link filters, when changing one selection. */
export function withPeriodSelection(search: URLSearchParams, key: 'view' | 'ledger', value: string): URLSearchParams {
  const next = new URLSearchParams(search);
  next.set(key, value);
  return next;
}

/**
 * A period page's address: `/plans/:planId/periods/:periodId` for a period with a plan, `/periods/:periodId` for one
 * without (a declared day whose target comes from the OT feed; owner, 8 Dec 2026), with the section after it.
 */
export function periodPath(planId: string | null | undefined, periodId: string, section: PeriodSection = ''): string {
  const base = planId ? `/plans/${planId}/periods/${periodId}` : `/periods/${periodId}`;
  return `${base}${section ? `/${section}` : ''}`;
}

/** What a period's own address needs of its detail: its id and its plan (`planId` absent on older servers). */
export interface OwnPlanSource {
  id: string;
  planId?: string | null;
}

/**
 * The plan of a period's own address when the route's differs (null = the period has no plan, so `/periods/:id`);
 * undefined while the route is right or the period's plan is not known yet (not loaded, another period's data still
 * shown, or an older server). Repairs `/periods/:id` of a period with a plan, a stored link under another plan and an
 * old bookmark; on the own address it is undefined, so a redirect cannot loop.
 */
export function ownPlanOf(routePlanId: string | null, periodId: string, detail: OwnPlanSource | undefined): string | null | undefined {
  if (!detail || detail.id !== periodId || detail.planId === undefined) return undefined;
  return detail.planId === routePlanId ? undefined : detail.planId;
}
