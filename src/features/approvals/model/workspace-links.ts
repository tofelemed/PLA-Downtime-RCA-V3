import type { ApprovalItem } from '@/api/v2/types/approvals';

/** The record's own page, named by its destination (page 41 ruling 11), one name per workflow. */
export const WORKSPACE_LABELS: Readonly<Record<string, string>> = {
  profile: 'Profile',
  rate: 'Profile',
  'valuation-rate': 'Profile',
  'transition-standard': 'Transition standards',
  'unit-stream': 'Unit streams',
  'flow-route': 'Plant flow',
  'unit-impact-rule': 'Unit impact rules',
  'unit-plant-total': 'Unit',
  plan: 'Plan',
  'valuation-policy': 'Valuation policy',
  'demand-status': 'Demand statuses',
  'loss-accounting': 'Loss accounting rules',
  'unit-cadence': 'Loss accounting rules',
  'month-close-policy': 'Loss accounting rules',
  'reconciliation-sla-policy': 'Loss accounting rules',
  'coverage-gate-policy': 'Loss accounting rules',
  'tolerance-policy': 'Loss accounting rules',
  'oee-policy': 'Stop policy',
  'rca-policy': 'RCA triggers',
  'work-reminder-policy': 'Loss accounting rules',
  adjustment: 'Period actuals',
  disposition: 'Period actuals',
  'uncertainty-budget': 'Measurement uncertainty',
  rule: 'Rule',
  'period-review': 'Period accounting',
  'finance-posting': 'Period history',
  'change-proposal': 'Period history',
  'rca-closure': 'Investigation',
  'month-materiality': 'Month close',
  'month-finance': 'Month close',
  'month-lock': 'Month close',
  'stop-merge': 'Event',
};

/** The server's fallback addresses when a record has no page of its own yet (no plan for the period, no profile). */
const FALLBACK_LABELS: Readonly<Record<string, string>> = {
  '/my-queue': 'My work',
  '/planning': 'Planning',
  '/planning?tab=profiles': 'Profiles',
};

export interface WorkspaceLink {
  label: string;
  /** null: the reader may not open the page, so the label (the unit's name) stands as plain text */
  href: string | null;
}

/** What the reader may open among the record pages the server links (the pages' own access gates). */
export interface WorkspaceAccess {
  /** the Production unit page (`MasterDataGate`: master-data administrators) */
  canOpenUnits: boolean;
}

const UNIT_PAGES = '/master-data/units/';
/** Kinds whose record page was removed (Source priority, owner 12 Dec 2026): the row has no record link. */
const NO_PAGE_KINDS: ReadonlySet<string> = new Set(['source-authority']);

type LinkedItem = Pick<ApprovalItem, 'kind' | 'reviewHref'> & Partial<Pick<ApprovalItem, 'unitName'>>;

/**
 * Where a record's own page is (the server's `reviewHref`, anchor kept) and its name. None when the server's link is
 * the approval page itself (loss accounting), so no link leads back to where the reader already is, or the record has
 * no page any more (source priority). A unit page the
 * reader may not open (a Manager deciding a unit plant total) names the unit without a link (P5 follow-up).
 */
export function workspaceLinkOf(item: LinkedItem, access: WorkspaceAccess): WorkspaceLink | null {
  const href = item.reviewHref;
  if (!href || href.startsWith('/approvals/') || NO_PAGE_KINDS.has(item.kind)) return null;
  const label = FALLBACK_LABELS[href] ?? WORKSPACE_LABELS[item.kind] ?? 'Record';
  if (href.startsWith(UNIT_PAGES) && !access.canOpenUnits) return { label: item.unitName ?? label, href: null };
  return { label, href };
}
