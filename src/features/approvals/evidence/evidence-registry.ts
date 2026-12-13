import { lazy, type ComponentType } from 'react';
import type { ApprovalItem } from '@/api/v2/types/approvals';

type EvidencePart = ComponentType<{ item: ApprovalItem }>;

/** What a decision rests on: `Lead` beside the decision card, `Details` under both. */
export interface Evidence {
  Lead: EvidencePart;
  Details: EvidencePart;
}

/** The statement, loss lines and month figures are heavy: loaded only on the pages that show them. */
const PeriodLead = lazy(() => import('./period-review-evidence').then((m) => ({ default: m.PeriodReviewLead })));
const PeriodDetails = lazy(() => import('./period-review-evidence').then((m) => ({ default: m.PeriodReviewDetails })));
const MonthLead = lazy(() => import('./month-close-evidence').then((m) => ({ default: m.MonthCloseLead })));
const MonthDetails = lazy(() => import('./month-close-evidence').then((m) => ({ default: m.MonthCloseDetails })));

const PERIOD: Evidence = { Lead: PeriodLead, Details: PeriodDetails };
const MONTH: Evidence = { Lead: MonthLead, Details: MonthDetails };

/** Reviews decided on the figures of another workspace: the approval page shows those figures itself (owner 13 Dec, decision 3). */
const EVIDENCE: Readonly<Record<string, Evidence>> = {
  'period-review': PERIOD,
  'month-materiality': MONTH,
  'month-finance': MONTH,
  'month-lock': MONTH,
};

/** The evidence of a pending record, or null: a decided record keeps its outcome layout (today's figures are not the decided ones). */
export function evidenceOf(item: ApprovalItem): Evidence | null {
  if (item.outcome) return null;
  return EVIDENCE[item.kind] ?? null;
}
