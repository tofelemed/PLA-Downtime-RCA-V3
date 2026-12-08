import { useEffect } from 'react';
import { useWaterfall } from '@/api/v2/queries/period-overview';
import { useAllCodes } from '@/api/v2/queries/reference-data';
import type { LedgerKind, RevisionSelector } from '@/api/v2/types/period-overview';

const loadWaterfallPanel = () => import('../components/waterfall-panel');
const ALL_CODES = { includeRetired: true } as const;

export interface PeriodReadsAhead {
  periodId: string;
  ledger: LedgerKind;
  view: RevisionSelector;
  /** the Reconciliation tab, the only one that shows the waterfall */
  onReconciliation: boolean;
}

/**
 * The period page's reads that need no earlier answer, started with the reconciliation instead of after it (P7 perf B,
 * profiling 8 Dec: 7 serial hops). Same query keys as the components that show them, so those read the cache: both
 * code libraries (the loss lines' names) and, on the Reconciliation tab, the waterfall and its panel's code chunk.
 * The accounting read stays behind the reconciliation: it is pinned to the revision the reconciliation answers.
 */
export function usePeriodReadsAhead({ periodId, ledger, view, onReconciliation }: PeriodReadsAhead): void {
  useAllCodes('reason-codes', ALL_CODES);
  useAllCodes('impact-codes', ALL_CODES);
  useWaterfall(onReconciliation && periodId ? [periodId] : [], ledger, view);
  useEffect(() => {
    if (onReconciliation) void loadWaterfallPanel();
  }, [onReconciliation]);
}
