import type { KpiAggregateView } from '@/api/v2/types/reports';
import { KpiTile, type KpiDrill } from '@/features/pla-analytics/dashboard/kpi-tile';
import { unavailableReason } from '@/features/pla-analytics/dashboard/kpi-unavailable';
import { DurationText } from '@/features/ux-kit/duration-text';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { useCalendarPreference } from '@/lib/dates';
import { formatCount, formatRatio, tileInfo, type TileSpec } from '../model/kpi-display';

function TileValue({ spec, value }: { spec: TileSpec; value: string }) {
  const { digits } = useCalendarPreference();
  if (spec.kind === 'duration') return <DurationText seconds={value} />;
  if (spec.kind === 'ratio') return <>{formatRatio(value, 1, digits)}</>;
  return <>{formatCount(value, digits)}</>;
}

export interface FigureTileProps {
  spec: TileSpec;
  view: KpiAggregateView | undefined;
  /** the stops behind the figure (page 13 ruling 16); none where no list holds them */
  drill?: KpiDrill | null;
  /** the row states the reason of its "—" tiles once, so the tile says only "Not available" */
  reasonInRow?: boolean;
  /** opt-in, cards not yet on card help (the previous-period comparison): definition and quality behind an ⓘ, no caption */
  info?: boolean;
  /** the tile's id prefix (default `kpi-`); a second set of the same figures on a card takes its own (`kpi-calendar-`) */
  idPrefix?: string;
}

/** Under a "—": "Not available" and, unless the row says it, why; an exception's danger badge. Provisional stays quiet (ruling 15). */
function Caption({ view, reasonInRow }: Pick<FigureTileProps, 'view' | 'reasonInRow'>) {
  if (!view || view.value === null) {
    return (
      <>
        <span className="block">Not available</span>
        {!reasonInRow && <span className="block" data-testid="kpi-reason">{unavailableReason(view)}</span>}
      </>
    );
  }
  if (view.quality !== 'exception') return null;
  return (
    <StatusBadge tone="danger" icon={toneIcon('danger')}>
      Above 100 %
    </StatusBadge>
  );
}

/** The tile's caption: under a "—" or beside an exception; nothing for a plain figure or an ⓘ tile. */
function captionOf({ view, reasonInRow, info }: FigureTileProps) {
  if (info) return null;
  const missing = !view || view.value === null;
  return missing || view.quality === 'exception' ? <Caption view={view} reasonInRow={reasonInRow} /> : null;
}

/**
 * One period figure in the dashboard tile (uppercase label, value, its drill): "—" with "Not available" and the
 * reason on screen (page 13 ruling 14), "Above 100 %" as a danger badge. Definitions are in the card's help.
 */
export function FigureTile(props: FigureTileProps) {
  const { spec, view, drill, info = false, idPrefix = 'kpi-' } = props;
  const value = view?.value ?? null;
  return (
    // the cell takes the row's height and the tile fills it; the drill sits under the value (page 13 F3)
    <div className="h-full min-w-0" data-testid={`${idPrefix}${spec.metric}`} data-value={value ?? ''}>
      <KpiTile
        spec={{ title: spec.title, info: info ? tileInfo(spec, view) : undefined }}
        value={value === null ? null : <span data-testid="kpi-value"><TileValue spec={spec} value={value} /></span>}
        testId={`${idPrefix}${spec.metric}-tile`}
        drill={value === null || !drill ? undefined : drill}
        caption={captionOf(props)}
        stacked
      />
    </div>
  );
}
