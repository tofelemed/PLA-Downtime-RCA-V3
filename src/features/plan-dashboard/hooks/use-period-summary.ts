import type { QueryParams } from '@/api/v2/request-url';
import type { PeriodSummaryView, ResidualState, RevisionSelector } from '@/api/v2/types/period-overview';
import type { ReconciliationView } from '@/api/v2/types/reconciliation';
import { useV2InfiniteList } from '@/api/v2/queries/use-v2-list';

/** The shown period and the state of its revision (a save or a recompute reads the summary again). */
export type SummaryPeriod = Pick<ReconciliationView, 'periodId' | 'unitId' | 'utcStart' | 'utcEnd' | 'rowVersion' | 'contentHash'> & {
  revision: Pick<ReconciliationView['revision'], 'id'>;
};

export interface PeriodSummary {
  summary: PeriodSummaryView | null;
  /** the period grid's residual state of the shown revision; null while unknown */
  residualState: ResidualState | null;
}

/** Rows that can overlap the period's own window: the period itself, and any other period of the unit across it. */
const ROWS = 10;

/** The shown revision's state: a save or a recompute changes it, so the summary is read again (a partial view reads none). */
const versionOf = (period: SummaryPeriod) => `${period.revision?.id ?? ''}:${period.rowVersion ?? ''}:${period.contentHash ?? ''}`;

/**
 * The shown period's row of `GET /period-summaries` (UI review 10.1, X22): the unit's periods overlapping the period's
 * own window on the band's revision choice, the row of this period picked by its id. Its `plan.residualState` is the
 * grid's own field, so the period page, its approve dialog and the grid say the same word for the same period — the
 * browser compares nothing. While the list refreshes nothing is said rather than an earlier state.
 */
export function usePeriodSummary(period: SummaryPeriod, view: RevisionSelector): PeriodSummary {
  const query = useV2InfiniteList<PeriodSummaryView>({
    resource: 'period-accounting',
    path: '/period-summaries',
    query: { unitIds: [period.unitId], from: period.utcStart, to: period.utcEnd, view, limit: ROWS } as unknown as QueryParams,
    key: { scope: { unitIds: [period.unitId] }, window: { from: period.utcStart, to: period.utcEnd }, filters: { kind: 'period-summary', periodId: period.periodId, view, version: versionOf(period) } },
  });
  const pages = query.isPlaceholderData ? [] : (query.data?.pages ?? []);
  const summary = pages.flatMap((page) => page.items ?? []).find((row) => row.periodId === period.periodId) ?? null;
  return { summary, residualState: summary?.plan?.residualState ?? null };
}
