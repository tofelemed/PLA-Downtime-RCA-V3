import { useLotDispositions } from '@/api/v2/queries/lot-dispositions';
import type { LotDispositionView, PeriodDetailView } from '@/api/v2/types/periods';
import { canCorrect } from '../model/disposition-form';

/** none: a new record; blocked: the named disposition cannot be corrected; error: the period's dispositions failed. */
export type CorrectedStatus = 'none' | 'loading' | 'error' | 'blocked' | 'ready';

export interface CorrectedDisposition {
  status: CorrectedStatus;
  /** the approved disposition being corrected, once `ready` */
  row: LotDispositionView | null;
  error: unknown;
  refetch: () => void;
}

/**
 * The approved disposition named by `?supersedes=`, among the period's (page 12 ruling 12): a failed read is an error
 * with Retry, never an endless load; a row that is not approved, already corrected or has a correction waiting is
 * blocked. Reads nothing without a period or without `supersedesId`.
 */
export function useCorrectedDisposition(detail: Pick<PeriodDetailView, 'unitId' | 'utcStart' | 'utcEnd'> | undefined, supersedesId: string | null): CorrectedDisposition {
  const list = useLotDispositions(detail && supersedesId ? { unitId: detail.unitId, from: detail.utcStart, to: detail.utcEnd } : null);
  const result = (status: CorrectedStatus, row: LotDispositionView | null = null): CorrectedDisposition => ({ status, row, error: list.error, refetch: () => void list.refetch() });
  if (!supersedesId) return result('none');
  if (list.isError) return result('error');
  if (!list.data) return result('loading');
  const row = list.data.items.find((d) => d.id === supersedesId);
  return row && canCorrect(row, list.data.items) ? result('ready', row) : result('blocked');
}
