import type { ReconciliationTrendBucketView } from '@/api/v2/types/pla-analytics';

/** The window totals of the units of measure that have a unit stated (a null-uom row covers excluded periods only). */
export function totalsByUom(totals: readonly ReconciliationTrendBucketView[]): ReconciliationTrendBucketView[] {
  return totals.filter((row) => row.uom !== null);
}

/** The unit of measure whose total plan is largest, chosen by comparing the server's figures; the first when none has a plan. */
export function defaultUom(totals: readonly ReconciliationTrendBucketView[]): string | null {
  let best: ReconciliationTrendBucketView | undefined;
  for (const row of totalsByUom(totals)) {
    if (!best || Number(row.plan ?? Number.NEGATIVE_INFINITY) > Number(best.plan ?? Number.NEGATIVE_INFINITY)) best = row;
  }
  return best?.uom ?? null;
}

export type QuantityField = 'plan' | 'actual' | 'shortfall' | 'explained' | 'unexplained';

export interface PlanTileDef {
  id: QuantityField;
  title: string;
  /** what the figure is: said in the card's help (page 39 ruling 18), not on the tile */
  info: string;
}

/** The five plan tiles (owner D22, page 39 Ask 1): the dashboard's own sums under their own names, not the statement's words. */
export const PLAN_TILES: readonly PlanTileDef[] = [
  { id: 'plan', title: 'Plan', info: 'Planned output of the approved plans over the calculated periods, in the selected unit.' },
  { id: 'actual', title: 'Actual', info: 'Output actually recorded over the same periods.' },
  { id: 'shortfall', title: 'Below plan', info: 'Planned output that was not produced.' },
  { id: 'explained', title: 'Explained by causes', info: 'Part of Below plan attributed to coded causes (stops, slow running, quality).' },
  { id: 'unexplained', title: 'Not explained by a cause', info: 'Part of Below plan no cause has been given for yet. Explained by causes + Not explained by a cause = Below plan.' },
];
