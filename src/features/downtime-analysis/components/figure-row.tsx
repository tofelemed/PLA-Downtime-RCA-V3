import type { KpiAggregateView } from '@/api/v2/types/reports';
import { KpiTileRow, type KpiDrill } from '@/features/pla-analytics/dashboard/kpi-tile';
import { sharedUnavailableReason } from '@/features/pla-analytics/dashboard/kpi-unavailable';
import { findMetric, type TileSpec } from '../model/kpi-display';
import { FigureTile } from './figure-tile';

export interface FigureRowProps {
  /** the row's small heading ("Stop time split"); none for the headline row */
  heading?: string;
  tiles: readonly TileSpec[];
  views: readonly KpiAggregateView[] | undefined;
  /** the drill of a tile with a value (null: no list holds its stops) */
  drillOf: (metric: string) => KpiDrill | null;
  testId?: string;
  /** the tiles' id prefix (default `kpi-`): the calendar-basis row uses `kpi-calendar-` so no id repeats on the card */
  tileIdPrefix?: string;
}

/** Columns per row size (page 13 ruling 12): two on phones; four, or three then five / six from 1024 px. */
const COLUMNS: Readonly<Record<number, string>> = {
  4: 'sm:grid-cols-4 xl:grid-cols-4',
  5: 'sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-5',
  6: 'sm:grid-cols-3 lg:grid-cols-6 xl:grid-cols-6',
};

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/**
 * One row of figures on a card (page 13 rulings 12 and 14): an optional small heading, the tiles, and — when two or
 * more of its "—" tiles share one reason — "Not available: <reason>." once under the row instead of on each tile.
 */
export function FigureRow({ heading, tiles, views, drillOf, testId, tileIdPrefix }: FigureRowProps) {
  const shown = tiles.map((spec) => ({ spec, view: findMetric(views, spec.metric) }));
  const missing = shown.filter(({ view }) => !view || view.value === null).map(({ view }) => view);
  const shared = sharedUnavailableReason(missing);
  return (
    <div className="space-y-2" data-testid={testId}>
      {heading && <h3 className="pt-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{heading}</h3>}
      <KpiTileRow className={COLUMNS[tiles.length]}>
        {shown.map(({ spec, view }) => (
          <FigureTile key={spec.metric} spec={spec} view={view} drill={drillOf(spec.metric)} reasonInRow={shared !== null} idPrefix={tileIdPrefix} />
        ))}
      </KpiTileRow>
      {shared && <p className="text-xs text-muted-foreground">Not available: {lowerFirst(shared)}.</p>}
    </div>
  );
}
