import { EntityManager } from 'typeorm';
import { PeriodProductSlice } from './entities/period-product-slice.entity';
import { PeriodWarning } from './entities/production-period.entity';

/** Warning of a period whose re-slicing left stored signal summaries behind on a retired slice. */
export const SIGNAL_SUMMARIES_NOT_CARRIED = 'signal_summaries_not_carried';

interface SliceWindow {
  id: string;
  productId: string;
  windowFrom: Date;
  windowTo: Date;
}

/**
 * Signal summaries (3.8b) describe a slice window, so on re-slicing they follow only a new slice of the same
 * product AND the same window (P3 fix wave); a retired slice with summaries and no such successor gives the
 * period a `signal_summaries_not_carried` warning (its figures cannot be recomputed past the sample horizon).
 */
export async function carrySignalSummaries(
  manager: EntityManager,
  stale: readonly PeriodProductSlice[],
  inserted: ReadonlyMap<string, SliceWindow>,
): Promise<PeriodWarning[]> {
  const left: string[] = [];
  for (const slice of stale) {
    const successor = inserted.get(slice.productId);
    if (successor && sameWindow(slice, successor)) {
      await manager.query(
        `UPDATE "period_signal_summaries" SET "slice_id" = $2 WHERE "slice_id" = $1`,
        [slice.id, successor.id],
      );
    } else if (await hasSummaries(manager, slice.id)) {
      left.push(slice.id);
    }
  }
  if (left.length === 0) return [];
  return [
    {
      code: SIGNAL_SUMMARIES_NOT_CARRIED,
      message:
        'The period was re-sliced with new windows; signal summaries of the retired slices stay with them, so its actuals can no longer be recomputed once the samples expire.',
      detail: { sliceIds: left },
    },
  ];
}

function sameWindow(a: SliceWindow, b: SliceWindow): boolean {
  return (
    a.windowFrom.getTime() === b.windowFrom.getTime() &&
    a.windowTo.getTime() === b.windowTo.getTime()
  );
}

async function hasSummaries(
  manager: EntityManager,
  sliceId: string,
): Promise<boolean> {
  const rows: unknown[] = await manager.query(
    `SELECT 1 FROM "period_signal_summaries" WHERE "slice_id" = $1 LIMIT 1`,
    [sliceId],
  );
  return rows.length > 0;
}
