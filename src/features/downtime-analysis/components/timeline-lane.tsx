import type { ProductionEventView } from '@/api/v2/types/events';
import { cn } from '@/lib/utils';
import type { TimelineRow } from '../model/timeline';
import { TIMELINE_LOOK } from '../model/timeline-look';

/** What every lane shares: the bar words, the axis grid, the load boundary and the bar's target. */
export interface LaneScale {
  /** a bar's tooltip and accessible name (ruling 20) */
  describe: (event: ProductionEventView) => string;
  /** the axis ticks' places, drawn as faint grid lines (ruling 18) */
  grid: readonly number[];
  /**
   * while older stops are not loaded (ruling 17, F1): where the drawing starts, the marker's words and the words of the
   * hatched span before it
   */
  boundary: { left: number; title: string; undrawn: string } | null;
  onOpen: (event: ProductionEventView) => void;
}

/**
 * One unit's row of the stop timeline: its name (cut at the column, in full on hover, ruling 19) and its stops as bars
 * placed on the window, coloured by class, Not classified hatched, ongoing outlined; a bar opens its stop. While older
 * stops are not loaded, the span before the drawn-from time is hatched "Not drawn yet" (screenshot check F1), so it
 * never reads as time without a stop.
 */
export function TimelineLane({ row, unitName, scale }: { row: TimelineRow; unitName: string; scale: LaneScale }) {
  return (
    <div className="flex items-center gap-2" style={{ height: TIMELINE_LOOK.rowHeight }} data-testid="timeline-lane" data-unit-id={row.unitId}>
      <span className={cn(TIMELINE_LOOK.nameClass, 'truncate text-[13px] text-foreground')} title={unitName} data-testid="timeline-lane-name">
        {unitName}
      </span>
      <div className="relative h-4 flex-1 rounded-sm bg-muted/60">
        {scale.boundary && (
          <span
            role="img"
            aria-label={scale.boundary.undrawn}
            title={scale.boundary.undrawn}
            className="bg-hatch-undrawn absolute inset-y-0 left-0 rounded-l"
            style={{ width: `${scale.boundary.left}%` }}
            data-testid="timeline-undrawn"
          />
        )}
        {scale.grid.map((left) => (
          <span key={left} aria-hidden="true" className="absolute -bottom-2 -top-2 border-l border-chart-grid" style={{ left: `${left}%` }} />
        ))}
        {scale.boundary && (
          <span title={scale.boundary.title} className="absolute -bottom-2 -top-2 z-[1] border-l-2 border-dashed border-status-warning-fg" style={{ left: `${scale.boundary.left}%` }} />
        )}
        {row.segments.map(({ event, left, width, open }) => {
          const label = scale.describe(event);
          return (
            <button
              key={event.id}
              type="button"
              title={label}
              aria-label={label}
              data-testid="timeline-segment"
              className={cn('absolute top-0 h-4 cursor-pointer rounded-sm', TIMELINE_LOOK.fillOf(event.classification.scheduleClass), open && TIMELINE_LOOK.ongoingClass)}
              style={{ left: `${left}%`, width: `${width}%` }}
              onClick={() => scale.onOpen(event)}
            />
          );
        })}
      </div>
    </div>
  );
}
