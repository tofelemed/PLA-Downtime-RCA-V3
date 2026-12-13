import { lazy, type ComponentType } from 'react';
import type { ApprovalItem } from '@/api/v2/types/approvals';

type EvidencePart = ComponentType<{ item: ApprovalItem }>;

/** What a decision rests on: `Lead` beside the decision card, `Details` under both. */
export interface Evidence {
  Lead: EvidencePart;
  Details: EvidencePart;
}

/** The month figures are heavy: loaded only on the pages that show them. */
const MonthLead = lazy(() => import('./month-close-evidence').then((m) => ({ default: m.MonthCloseLead })));
const MonthDetails = lazy(() => import('./month-close-evidence').then((m) => ({ default: m.MonthCloseDetails })));

const MONTH: Evidence = { Lead: MonthLead, Details: MonthDetails };

/**
 * Reviews decided on the figures of another workspace: the approval page shows those figures itself (owner 13 Dec,
 * decision 3). A period review has its own page body, the period page's Accounting composition (`PeriodReviewBody`).
 */
const EVIDENCE: Readonly<Record<string, Evidence>> = {
  'month-materiality': MONTH,
  'month-finance': MONTH,
  'month-lock': MONTH,
};

/** The evidence of a pending record, or null: a decided record keeps its outcome layout (today's figures are not the decided ones). */
export function evidenceOf(item: ApprovalItem): Evidence | null {
  if (item.outcome) return null;
  return EVIDENCE[item.kind] ?? null;
}
