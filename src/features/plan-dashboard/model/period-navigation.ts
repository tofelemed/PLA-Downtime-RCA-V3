import type { LedgerKind, RevisionSelector } from '@/api/v2/types/period-overview';

/**
 * The period page's tabs (owner P02 D2, 13 Dec 2026): Accounting (the statement, the close checks, the loss value and the
 * loss lines: the one decision page), Actuals & quality, History.
 */
export const PERIOD_SECTIONS = [
  { path: '', label: 'Accounting' },
  { path: 'actuals', label: 'Actuals & quality' },
  { path: 'history', label: 'History' },
] as const;

export type PeriodSection = (typeof PERIOD_SECTIONS)[number]['path'];

/** Tabs folded into Accounting (owner P02 D2): their old addresses still open the page, on Accounting. */
export const FOLDED_SECTIONS = ['review', 'value'] as const;

/** A section an address may still carry: a tab, or a folded one (stored links, notifications, queue rows). */
export type PeriodAddressSection = PeriodSection | (typeof FOLDED_SECTIONS)[number];

/**
 * The tab a folded or unknown section opens: Accounting, except an old Review & close link to the restatement
 * (`#restatement`, the finance posting), which now sits on History.
 */
export function sectionOfAddress(section: string, hash: string): PeriodSection {
  if (isPeriodSection(section)) return section;
  return section === 'review' && hash === '#restatement' ? 'history' : '';
}

/** A select of the band's second line. */
export type BandChoice = 'view' | 'ledger';

/**
 * The header selects per tab: only those that change what the tab shows. Accounting reads the revision and the ledger;
 * History the revision; Actuals & quality the period itself. The choices stay in the address for the next tab.
 */
export const BAND_CHOICES: Readonly<Record<PeriodSection, readonly BandChoice[]>> = {
  '': ['view', 'ledger'],
  actuals: [],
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
export function periodPath(planId: string | null | undefined, periodId: string, section: PeriodAddressSection = ''): string {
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
