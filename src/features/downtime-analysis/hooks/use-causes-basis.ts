import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import { REVISION_OPTIONS } from '@/features/pla-analytics/reports/revision-options';
import { useSnapshotBasis } from './use-snapshot-basis';

type Snapshot = AnalyticsResponse<{ calculationRunIds: string[] }>;

/**
 * The data basis of a Causes & Pareto card's help (page 15 ruling 7; also the Trends & comparisons cards, page 16 ruling
 * 6): the ledger where the card has one, the revision, then the runs, policy, coverage and as-of — "Plan ledger · Include
 * drafts · 42 calculation runs · OEE policy v2 · 98 % of periods calculated · as of 10 Nov 23:40". Null without a response.
 */
export function useCausesBasis(response: Snapshot | undefined, approvedOnly: boolean, ledger?: string): string | null {
  const basis = useSnapshotBasis(response, approvedOnly);
  if (!basis) return null;
  const revision = approvedOnly ? REVISION_OPTIONS.approved : REVISION_OPTIONS.shown;
  return [ledger, revision, basis].filter(Boolean).join(' · ');
}
