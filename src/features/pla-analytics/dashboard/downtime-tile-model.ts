import type { KpiAggregateView } from '@/api/v2/types/reports';
import { findMetric, SUMMARY_TILES, type TileSpec } from '@/features/downtime-analysis/model/kpi-display';
import { SCHEDULED_AVAILABILITY_CAPTION } from './availability-captions';
import type { AssetFigures } from './downtime-series-model';
import { unavailableReason } from './kpi-unavailable';

export const NOT_FOR_ASSET = 'Not available for a single asset';
export const NO_ASSET_STOPS = 'No stops recorded for this asset in this window.';

const SHOWN = ['downtime_total', 'downtime_planned', 'downtime_unplanned', 'stop_count', 'scheduled_availability'];

/** The five headline tiles in display order; scheduled availability says in the card's help that it is not the OEE availability. */
export const DOWNTIME_TILES: readonly TileSpec[] = SUMMARY_TILES.filter((tile) => SHOWN.includes(tile.metric)).map((tile) =>
  tile.metric === 'scheduled_availability' ? { ...tile, note: SCHEDULED_AVAILABILITY_CAPTION } : tile,
);

export interface TileFigure {
  /** the server's value, or null when there is none */
  value: string | null;
  /** why there is no value (the tile's caption, page 39 ruling 11); null when it has one */
  reason: string | null;
}

function assetFigure(spec: TileSpec, asset: AssetFigures): TileFigure {
  const row = spec.metric === 'downtime_total' ? asset.duration : spec.metric === 'stop_count' ? asset.stops : null;
  if (row === null) return { value: null, reason: NOT_FOR_ASSET };
  return row ? { value: row.value, reason: null } : { value: null, reason: NO_ASSET_STOPS };
}

/** One tile's figure: the unit's summary KPI, or — with an asset selected — the asset's own row (or "—" with the reason). */
export function tileFigure(spec: TileSpec, summary: readonly KpiAggregateView[] | undefined, asset: AssetFigures | null): TileFigure {
  if (asset) return assetFigure(spec, asset);
  const view = findMetric(summary, spec.metric);
  const reason = unavailableReason(view);
  return { value: reason === null ? (view?.value ?? null) : null, reason };
}

/** The one reason every tile of the row shares (said once under the row), or null when they differ or any has a value. */
export function sharedTileReason(figures: readonly TileFigure[]): string | null {
  if (figures.length < 2) return null;
  const first = figures[0].reason;
  return first !== null && figures.every((figure) => figure.value === null && figure.reason === first) ? first : null;
}
