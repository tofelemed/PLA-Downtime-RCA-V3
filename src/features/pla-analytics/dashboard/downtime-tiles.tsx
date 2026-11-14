import type { KpiAggregateView } from '@/api/v2/types/reports';
import { CONTROLLABLE_TILE, formatCount, formatRatio, type TileSpec } from '@/features/downtime-analysis/model/kpi-display';
import { DurationText } from '@/features/ux-kit/duration-text';
import { useCalendarPreference } from '@/lib/dates';
import type { AnalyticsScope } from '../model/analytics-scope';
import { downtimeTileDrill } from './dashboard-drills';
import type { AssetFigures } from './downtime-series-model';
import { DOWNTIME_TILES, sharedTileReason, tileFigure } from './downtime-tile-model';
import { sharedReasonLine } from './kpi-unavailable';
import { KpiTile, KpiTileRow } from './kpi-tile';

function FigureText({ spec, value }: { spec: TileSpec; value: string }) {
  const { digits } = useCalendarPreference();
  if (spec.kind === 'duration') return <DurationText seconds={value} />;
  return <>{spec.kind === 'ratio' ? formatRatio(value, 1, digits) : formatCount(value, digits)}</>;
}

export interface DowntimeTilesProps {
  scope: AnalyticsScope;
  summary: readonly KpiAggregateView[] | undefined;
  asset: AssetFigures | null;
  controllable: boolean;
}

/**
 * Total, planned and unplanned downtime, stops and scheduled availability (server figures; the controllable view adds its
 * own tile), each drilling to its stop records (page 39 ruling 8). A missing figure's reason is its caption, once under
 * the row when every tile shares it (ruling 11); no tile is highlighted (ruling 12).
 */
export function DowntimeTiles({ scope, summary, asset, controllable }: DowntimeTilesProps) {
  const tiles = controllable ? [...DOWNTIME_TILES, CONTROLLABLE_TILE] : DOWNTIME_TILES;
  const figures = tiles.map((spec) => tileFigure(spec, summary, asset));
  const shared = sharedTileReason(figures);
  const line = sharedReasonLine(shared);
  return (
    <div className="space-y-2">
      <KpiTileRow>
        {tiles.map((spec, i) => {
          const figure = figures[i];
          const value =
            figure.value === null ? null : (
              <span data-testid="downtime-tile-value">
                <FigureText spec={spec} value={figure.value} />
              </span>
            );
          const caption = shared ? undefined : (figure.reason ?? undefined);
          return <KpiTile key={spec.metric} spec={{ title: spec.title }} value={value} caption={caption} drill={downtimeTileDrill(scope, spec.metric)} stacked testId={`dashboard-downtime-${spec.metric}-tile`} />;
        })}
      </KpiTileRow>
      {line && (
        <p className="text-xs font-medium text-muted-foreground" data-testid="kpi-shared-reason">
          {line}
        </p>
      )}
    </div>
  );
}
